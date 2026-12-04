import { Router } from 'express'
import type { NextFunction, Request, Response } from 'express'
import { randomUUID } from 'node:crypto'
import * as fs from 'node:fs'
import * as path from 'node:path'
import multer from 'multer'
import { z } from 'zod'
import { Prisma } from '@prisma/client'
import { prisma } from '../prisma'
import { requireAuth } from '../middleware/auth'
import { HttpError } from '../utils/httpError'
import { WORK_MAX_BYTES, detectWorkDocument } from '../services/workFiles'
import {
    DATASET_EXTENSIONS,
    DATASET_MAX_BYTES,
    DATASET_MAX_MB,
    IMPLEMENTATION_MIN_PERCENT,
    RESEARCH_DIR,
    RESEARCH_TMP_DIR,
    datasetExtOf,
    isResearchRole,
    looksLikeDataset,
    readHead,
    resolveInside,
    safeName,
    scanFile,
} from '../services/researchRules'
import type { ResearchRole } from '../services/researchRules'

const router = Router()

const TZ = 'Africa/Dar_es_Salaam'
const STATUSES = ['draft', 'submitted', 'in_review', 'changes_needed', 'scored', 'implementation', 'completed'] as const
const REVIEW_STATES = ['submitted', 'in_review', 'changes_needed']

/* ---------- who may enter ---------- */

router.use(requireAuth, (req: Request, res: Response, next: NextFunction) => {
    const role = req.user!.role
    if (!isResearchRole(role)) return res.status(403).json({ message: 'You do not have access to the Research Center.' })
    if (role !== 'student') return next()
    prisma.studentProfile
        .findUnique({ where: { userId: req.user!.id }, select: { id: true } })
        .then((p) => (p ? next() : res.status(403).json({ message: 'The Research Center opens after your application is approved.' })))
        .catch(next)
})

const me = (req: Request) => ({ id: req.user!.id, role: req.user!.role as ResearchRole })
type Me = ReturnType<typeof me>

const idSchema = z.coerce.number({ invalid_type_error: 'Not found.' }).int('Not found.').positive('Not found.')
const emptyToUndef = (v: unknown) => (v === '' || v === null ? undefined : v)
const today = () => new Date().toLocaleDateString('en-CA', { timeZone: TZ })

/* ---------- loading and permissions ---------- */

const fullInclude = {
    student: { select: { id: true, fullName: true, email: true, studentProfile: { select: { regNumber: true } } } },
    supervisor: { select: { id: true, fullName: true } },
    topic: { select: { id: true, title: true, deadline: true, maxScore: true, createdById: true } },
    versions: { orderBy: { number: 'asc' } },
    feedback: {
        orderBy: { createdAt: 'asc' },
        include: { author: { select: { fullName: true, role: true } }, version: { select: { number: true } } },
    },
    updates: { orderBy: { createdAt: 'asc' }, include: { author: { select: { fullName: true, role: true } } } },
} satisfies Prisma.ResearchInclude
type Full = Prisma.ResearchGetPayload<{ include: typeof fullInclude }>

const loadFull = (id: number) => prisma.research.findUnique({ where: { id }, include: fullInclude })

type Access = { studentId: number; supervisorId: number | null; topic: { createdById: number } | null }

const canView = (m: Me, r: Access) => {
    if (m.role === 'admin' || m.role === 'ict') return true
    if (m.role === 'student') return r.studentId === m.id
    return r.supervisorId === m.id || r.topic?.createdById === m.id || r.supervisorId === null // lecturer
}
const canReview = (m: Me, r: Access) =>
    m.role === 'admin' || m.role === 'ict' || (m.role === 'lecturer' && (r.supervisorId === m.id || r.topic?.createdById === m.id))

const scopeWhere = (m: Me): Prisma.ResearchWhereInput => {
    if (m.role === 'student') return { studentId: m.id }
    if (m.role === 'lecturer') return { OR: [{ supervisorId: m.id }, { topic: { createdById: m.id } }, { supervisorId: null }] }
    return {}
}

const maxScoreOf = (r: { topic: { maxScore: number } | null }) => r.topic?.maxScore ?? 100

async function notify(userIds: number[], title: string, body: string, researchId: number) {
    const ids = Array.from(new Set(userIds))
    if (ids.length === 0) return
    const users = await prisma.user.findMany({ where: { id: { in: ids }, status: 'active' }, select: { id: true, role: true } })
    if (users.length === 0) return
    await prisma.notification
        .createMany({
            data: users.map((u) => ({ userId: u.id, type: 'research', title, body, linkUrl: `/${u.role}/research?open=${researchId}` })),
        })
        .catch(() => undefined) // a failed notification must never break the action itself
}

async function reviewerIds(r: { supervisorId: number | null; topic: { createdById: number } | null }) {
    const direct = [r.supervisorId, r.topic?.createdById].filter((v): v is number => typeof v === 'number')
    if (direct.length > 0) return direct
    const pool = await prisma.user.findMany({ where: { role: { in: ['lecturer', 'admin'] }, status: 'active' }, select: { id: true } })
    return pool.map((u) => u.id)
}

async function detailOf(r: Full, m: Me) {
    const ids = [r.scoredById, r.implOwnerId].filter((v): v is number => typeof v === 'number')
    const named = ids.length ? await prisma.user.findMany({ where: { id: { in: ids } }, select: { id: true, fullName: true } }) : []
    const nameOf = (id: number | null) => named.find((u) => u.id === id)?.fullName ?? null

    const max = maxScoreOf(r)
    const review = canReview(m, r)
    const staffImpl = m.role === 'admin' || m.role === 'ict'
    const passes = r.finalScore !== null && (r.finalScore / max) * 100 >= IMPLEMENTATION_MIN_PERCENT

    return {
        id: r.id,
        title: r.title,
        abstract: r.abstract,
        status: r.status,
        finalScore: r.finalScore,
        maxScore: max,
        scoredAt: r.scoredAt,
        scoredBy: nameOf(r.scoredById),
        createdAt: r.createdAt,
        updatedAt: r.updatedAt,
        topic: r.topic ? { id: r.topic.id, title: r.topic.title, deadline: r.topic.deadline } : null,
        student: { id: r.student.id, name: r.student.fullName, email: r.student.email, regNumber: r.student.studentProfile?.regNumber ?? null },
        supervisor: r.supervisor ? { id: r.supervisor.id, name: r.supervisor.fullName } : null,
        implementation: r.implStartedAt
            ? { owner: nameOf(r.implOwnerId), plan: r.implPlan ?? '', progress: r.implProgress, startedAt: r.implStartedAt, doneAt: r.implDoneAt }
            : null,
        versions: r.versions.map((v) => ({
            id: v.id,
            number: v.number,
            note: v.note,
            createdAt: v.createdAt,
            report: v.reportPath ? { name: v.reportName ?? 'report' } : null,
            dataset: v.datasetPath
                ? { name: v.datasetName ?? 'dataset', size: v.datasetSize ?? 0, sha256: v.datasetSha256 ?? '', note: v.datasetNote }
                : null,
        })),
        feedback: r.feedback.map((f) => ({
            id: f.id,
            body: f.body,
            decision: f.decision,
            createdAt: f.createdAt,
            version: f.version?.number ?? null,
            author: { name: f.author.fullName, role: f.author.role },
        })),
        updates: r.updates.map((u) => ({
            id: u.id,
            body: u.body,
            progress: u.progress,
            createdAt: u.createdAt,
            author: { name: u.author.fullName, role: u.author.role },
        })),
        limits: {
            datasetMaxMb: DATASET_MAX_MB,
            reportMaxMb: Math.round(WORK_MAX_BYTES / (1024 * 1024)),
            datasetTypes: DATASET_EXTENSIONS,
            implementationMinPercent: IMPLEMENTATION_MIN_PERCENT,
        },
        can: {
            upload: m.role === 'student' && r.studentId === m.id && (r.status === 'draft' || r.status === 'changes_needed'),
            claim: m.role === 'lecturer' && r.supervisorId === null && r.status !== 'draft',
            feedback: review && r.status !== 'draft',
            decide: review && REVIEW_STATES.includes(r.status),
            score: (m.role === 'admin' || (m.role === 'lecturer' && review)) && (r.status === 'submitted' || r.status === 'in_review') && r.versions.length > 0,
            startImplementation: staffImpl && r.status === 'scored' && passes,
            updateImplementation: staffImpl && r.status === 'implementation',
        },
    }
}

/* ============================ Courses (for the topic form) ============================ */

router.get('/courses', async (req, res) => {
    const m = me(req)
    if (m.role === 'student') throw new HttpError(403, 'Only staff post topics.')
    const courses = await prisma.course.findMany({
        where: { isActive: true, ...(m.role === 'lecturer' ? { lecturer: { userId: m.id } } : {}) },
        orderBy: { code: 'asc' },
        select: { id: true, code: true, title: true },
    })
    res.json({ courses })
})

/* ============================ Topics ============================ */

const topicSchema = z.object({
    title: z.string().trim().min(5, 'Enter a title (at least 5 characters).').max(150, 'The title is too long.'),
    description: z.string().trim().min(20, 'Describe the topic (at least 20 characters).').max(3000, 'The description is too long.'),
    courseId: z.preprocess(emptyToUndef, z.coerce.number().int().positive().optional()),
    deadline: z.string().trim().regex(/^(\d{4}-\d{2}-\d{2})?$/, 'Choose a valid date.').optional().default(''),
    maxScore: z.coerce.number({ invalid_type_error: 'Enter the maximum score.' }).int().min(10, 'At least 10.').max(1000, 'At most 1000.').default(100),
})

router.get('/topics', async (req, res) => {
    const m = me(req)
    const q = z
        .object({ status: z.enum(['open', 'closed']).optional(), page: z.coerce.number().int().min(1).default(1) })
        .parse(req.query)
    const pageSize = 10
    const where: Prisma.ResearchTopicWhereInput =
        m.role === 'student' ? { open: true } : q.status ? { open: q.status === 'open' } : {}

    const [rows, total] = await Promise.all([
        prisma.researchTopic.findMany({
            where,
            orderBy: { createdAt: 'desc' },
            skip: (q.page - 1) * pageSize,
            take: pageSize,
            include: { createdBy: { select: { fullName: true } }, course: { select: { code: true, title: true } }, _count: { select: { research: true } } },
        }),
        prisma.researchTopic.count({ where }),
    ])

    const mine =
        m.role === 'student' && rows.length
            ? await prisma.research.findMany({ where: { studentId: m.id, topicId: { in: rows.map((t) => t.id) } }, select: { id: true, topicId: true } })
            : []

    res.json({
        topics: rows.map((t) => ({
            id: t.id,
            title: t.title,
            description: t.description,
            course: t.course,
            deadline: t.deadline ? t.deadline.toISOString().slice(0, 10) : null,
            maxScore: t.maxScore,
            open: t.open,
            createdBy: t.createdBy.fullName,
            researchCount: t._count.research,
            taken: mine.find((x) => x.topicId === t.id)?.id ?? null,
            canManage: m.role === 'admin' || t.createdById === m.id,
        })),
        total,
        page: q.page,
        pageSize,
    })
})

router.post('/topics', async (req, res) => {
    const m = me(req)
    if (m.role === 'student') throw new HttpError(403, 'Only lecturers, ICT and administrators post topics.')
    const body = topicSchema.parse(req.body)

    let topic
    try {
        topic = await prisma.researchTopic.create({
            data: {
                title: body.title,
                description: body.description,
                maxScore: body.maxScore,
                createdById: m.id,
                ...(body.courseId ? { courseId: body.courseId } : {}),
                ...(body.deadline ? { deadline: new Date(`${body.deadline}T00:00:00Z`) } : {}),
            },
        })
    } catch (err) {
        if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2003') throw new HttpError(400, 'The selected course does not exist.')
        throw err
    }

    await prisma.activityLog.create({ data: { userId: m.id, level: 'info', message: `Posted research topic "${topic.title}" (#${topic.id})` } })

    if (topic.courseId) {
        const enrolled = await prisma.enrollment.findMany({
            where: { courseId: topic.courseId, status: 'active' },
            select: { student: { select: { userId: true } } },
        })
        const ids = enrolled.map((e) => e.student.userId)
        if (ids.length > 0) {
            await prisma.notification
                .createMany({
                    data: ids.map((userId) => ({ userId, type: 'research', title: 'New research topic', body: topic.title, linkUrl: '/student/research' })),
                })
                .catch(() => undefined)
        }
    }
    res.status(201).json({ id: topic.id })
})

router.post('/topics/:id/toggle', async (req, res) => {
    const m = me(req)
    const id = idSchema.parse(req.params.id)
    const topic = await prisma.researchTopic.findUnique({ where: { id } })
    if (!topic) throw new HttpError(404, 'Topic not found.')
    if (!(m.role === 'admin' || topic.createdById === m.id)) throw new HttpError(403, 'Only the person who posted the topic, or an administrator, can change it.')
    const updated = await prisma.researchTopic.update({ where: { id }, data: { open: !topic.open } })
    res.json({ open: updated.open })
})

/* ============================ Research: list, start, view ============================ */

router.get('/', async (req, res) => {
    const m = me(req)
    const q = z
        .object({
            status: z.enum(STATUSES).optional(),
            search: z.string().trim().max(100).optional(),
            page: z.coerce.number().int().min(1).default(1),
        })
        .parse(req.query)
    const pageSize = 10

    const base: Prisma.ResearchWhereInput = {
        AND: [scopeWhere(m), ...(m.role !== 'student' ? [{ status: { not: 'draft' as const } }] : [])],
    }
    const where: Prisma.ResearchWhereInput = {
        AND: [
            base,
            q.status ? { status: q.status } : {},
            q.search
                ? { OR: [{ title: { contains: q.search, mode: 'insensitive' } }, { student: { fullName: { contains: q.search, mode: 'insensitive' } } }] }
                : {},
        ],
    }

    const [rows, total, grouped] = await Promise.all([
        prisma.research.findMany({
            where,
            orderBy: { updatedAt: 'desc' },
            skip: (q.page - 1) * pageSize,
            take: pageSize,
            include: {
                student: { select: { fullName: true } },
                supervisor: { select: { fullName: true } },
                topic: { select: { title: true, maxScore: true } },
                _count: { select: { versions: true } },
            },
        }),
        prisma.research.count({ where }),
        prisma.research.groupBy({ by: ['status'], where: base, _count: { _all: true } }),
    ])

    const counts: Record<string, number> = { all: 0 }
    for (const g of grouped) {
        counts[g.status] = g._count._all
        counts.all += g._count._all
    }

    res.json({
        research: rows.map((r) => ({
            id: r.id,
            title: r.title,
            status: r.status,
            student: r.student.fullName,
            supervisor: r.supervisor?.fullName ?? null,
            topic: r.topic?.title ?? null,
            finalScore: r.finalScore,
            maxScore: r.topic?.maxScore ?? 100,
            versions: r._count.versions,
            updatedAt: r.updatedAt,
        })),
        total,
        page: q.page,
        pageSize,
        counts,
    })
})

const startSchema = z.object({
    topicId: z.preprocess(emptyToUndef, z.coerce.number().int().positive().optional()),
    title: z.string().trim().max(150, 'The title is too long.').optional().default(''),
    abstract: z.string().trim().min(20, 'Explain how you will approach the research (at least 20 characters).').max(3000, 'The text is too long.'),
})

router.post('/', async (req, res) => {
    const m = me(req)
    if (m.role !== 'student') throw new HttpError(403, 'Only students start research.')
    const body = startSchema.parse(req.body)

    let title = body.title
    let supervisorId: number | null = null

    if (body.topicId) {
        const topic = await prisma.researchTopic.findUnique({ where: { id: body.topicId }, include: { createdBy: { select: { role: true } } } })
        if (!topic || !topic.open) throw new HttpError(404, 'This topic is not open.')
        if (topic.deadline && topic.deadline.toISOString().slice(0, 10) < today()) throw new HttpError(409, 'The deadline of this topic has passed.')
        if (await prisma.research.findFirst({ where: { studentId: m.id, topicId: topic.id }, select: { id: true } })) {
            throw new HttpError(409, 'You already took this topic.')
        }
        title = title || topic.title
        supervisorId = topic.createdBy.role === 'lecturer' ? topic.createdById : null
    } else if (title.length < 5) {
        throw new HttpError(400, 'Enter a title for your research (at least 5 characters).')
    }

    try {
        const created = await prisma.research.create({
            data: { studentId: m.id, title, abstract: body.abstract, supervisorId, ...(body.topicId ? { topicId: body.topicId } : {}) },
            select: { id: true },
        })
        res.status(201).json({ id: created.id })
    } catch (err) {
        if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') throw new HttpError(409, 'You already took this topic.')
        throw err
    }
})

router.get('/:id', async (req, res) => {
    const m = me(req)
    const r = await loadFull(idSchema.parse(req.params.id))
    if (!r || !canView(m, r) || (m.role !== 'student' && r.status === 'draft')) throw new HttpError(404, 'Research not found.')
    res.json({ research: await detailOf(r, m) })
})

router.post('/:id/claim', async (req, res) => {
    const m = me(req)
    if (m.role !== 'lecturer') throw new HttpError(403, 'Only lecturers can supervise research.')
    const id = idSchema.parse(req.params.id)
    const taken = await prisma.research.updateMany({ where: { id, supervisorId: null, status: { not: 'draft' } }, data: { supervisorId: m.id } })
    if (taken.count === 0) throw new HttpError(409, 'This research already has a supervisor.')
    const r = await loadFull(id)
    if (r) await notify([r.studentId], 'Your research has a supervisor', `${r.title}`, id)
    res.json({ research: r ? await detailOf(r, m) : null })
})

/* ============================ Uploading a version (report and dataset) ============================ */

const upload = multer({
    storage: multer.diskStorage({
        destination: RESEARCH_TMP_DIR,
        filename: (_req, _file, cb) => cb(null, `${randomUUID()}.part`),
    }),
    limits: { fileSize: DATASET_MAX_BYTES, files: 2 },
})

const versionUpload = (req: Request, res: Response, next: NextFunction) => {
    upload.fields([{ name: 'report', maxCount: 1 }, { name: 'dataset', maxCount: 1 }])(req, res, (err: unknown) => {
        if (!err) return next()
        const code = (err as { code?: string }).code
        const message =
            code === 'LIMIT_FILE_SIZE' ? `A file is larger than the limit of ${DATASET_MAX_MB} MB.` : 'The files could not be read. Please try again.'
        res.status(400).json({ message })
    })
}

const versionBody = z.object({
    note: z.string().trim().max(1000, 'The note is too long.').optional().default(''),
    datasetNote: z.string().trim().max(1000, 'The dataset description is too long.').optional().default(''),
    dataConsent: z.enum(['true', 'false']).optional().default('false'),
})

router.post('/:id/versions', versionUpload, async (req, res) => {
    const files = (req.files ?? {}) as { report?: Express.Multer.File[]; dataset?: Express.Multer.File[] }
    const report = files.report?.[0]
    const dataset = files.dataset?.[0]
    const temp = [report, dataset].filter((f): f is Express.Multer.File => !!f)
    const moved: string[] = []

    try {
        const m = me(req)
        const id = idSchema.parse(req.params.id)
        const body = versionBody.parse(req.body)

        const r = await prisma.research.findUnique({
            where: { id },
            include: { topic: { select: { createdById: true } }, versions: { select: { number: true } } },
        })
        if (!r || m.role !== 'student' || r.studentId !== m.id) throw new HttpError(404, 'Research not found.')
        if (r.status !== 'draft' && r.status !== 'changes_needed') {
            throw new HttpError(409, 'You can upload only while the research is a draft, or when changes are needed.')
        }
        if (!report && !dataset) throw new HttpError(400, 'Choose the research report, the dataset, or both.')

        const number = r.versions.reduce((mx, v) => Math.max(mx, v.number), 0) + 1
        if (number === 1 && !report) throw new HttpError(400, 'The first upload must include the research report.')
        if (dataset && body.dataConsent !== 'true') {
            throw new HttpError(400, 'Please confirm that the dataset has no personal information that people have not agreed to share.')
        }

        let reportInfo: { rel: string; name: string } | null = null
        if (report) {
            if (report.size > WORK_MAX_BYTES) throw new HttpError(400, `The report is larger than ${Math.round(WORK_MAX_BYTES / (1024 * 1024))} MB.`)
            const doc = detectWorkDocument(await fs.promises.readFile(report.path))
            if (!doc) {
                throw new HttpError(400, 'The report must be a Word (.docx), PowerPoint (.pptx), Excel (.xlsx) or PDF file. Old formats and files with macros are not accepted.')
            }
            reportInfo = {
                rel: `${id}/v${number}-report.${doc.ext}`,
                name: `${safeName(report.originalname).replace(/\.(docx?|pptx?|xlsx?|pdf)$/i, '')}.${doc.ext}`,
            }
        }

        let datasetInfo: { rel: string; name: string; size: number; sha256: string } | null = null
        if (dataset) {
            const ext = datasetExtOf(dataset.originalname)
            if (!ext) throw new HttpError(400, `The dataset must be one of: ${DATASET_EXTENSIONS.map((e) => `.${e}`).join(', ')}.`)
            if (!looksLikeDataset(await readHead(dataset.path), ext)) throw new HttpError(400, 'The dataset file does not look like a real data file.')
            const scan = await scanFile(dataset.path)
            if (scan.size === 0) throw new HttpError(400, 'The dataset file is empty.')
            if (scan.hasMacro) throw new HttpError(400, 'Files with macros are not accepted.')
            datasetInfo = { rel: `${id}/v${number}-dataset.${ext}`, name: safeName(dataset.originalname), size: scan.size, sha256: scan.sha256 }
        }

        await fs.promises.mkdir(path.join(RESEARCH_DIR, String(id)), { recursive: true })
        if (report && reportInfo) {
            const dest = path.join(RESEARCH_DIR, reportInfo.rel)
            await fs.promises.rename(report.path, dest)
            moved.push(dest)
        }
        if (dataset && datasetInfo) {
            const dest = path.join(RESEARCH_DIR, datasetInfo.rel)
            await fs.promises.rename(dataset.path, dest)
            moved.push(dest)
        }

        try {
            await prisma.$transaction([
                prisma.researchVersion.create({
                    data: {
                        researchId: id,
                        number,
                        note: body.note || null,
                        reportPath: reportInfo?.rel ?? null,
                        reportName: reportInfo?.name ?? null,
                        datasetPath: datasetInfo?.rel ?? null,
                        datasetName: datasetInfo?.name ?? null,
                        datasetSize: datasetInfo?.size ?? null,
                        datasetSha256: datasetInfo?.sha256 ?? null,
                        datasetNote: dataset ? body.datasetNote || null : null,
                    },
                }),
                prisma.research.update({ where: { id }, data: { status: 'submitted' } }),
            ])
        } catch (err) {
            await Promise.all(moved.map((f) => fs.promises.unlink(f).catch(() => undefined)))
            if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
                throw new HttpError(409, 'Another upload was saved at the same moment. Please open the research again.')
            }
            throw err
        }

        await notify(await reviewerIds(r), number === 1 ? 'New research submitted' : 'New version of a research', r.title, id)
        const fresh = await loadFull(id)
        res.status(201).json({ research: fresh ? await detailOf(fresh, m) : null })
    } finally {
        await Promise.all(temp.map((f) => fs.promises.unlink(f.path).catch(() => undefined)))
    }
})

router.get('/:id/versions/:vid/:kind', async (req, res) => {
    const m = me(req)
    const id = idSchema.parse(req.params.id)
    const vid = idSchema.parse(req.params.vid)
    const kind = z.enum(['report', 'dataset']).parse(req.params.kind)

    const r = await prisma.research.findUnique({
        where: { id },
        select: { studentId: true, supervisorId: true, status: true, topic: { select: { createdById: true } } },
    })
    if (!r || !canView(m, r) || (m.role !== 'student' && r.status === 'draft')) throw new HttpError(404, 'File not found.')

    const v = await prisma.researchVersion.findFirst({ where: { id: vid, researchId: id } })
    const rel = kind === 'report' ? v?.reportPath : v?.datasetPath
    const name = kind === 'report' ? v?.reportName : v?.datasetName
    const full = rel ? resolveInside(rel) : null
    if (!v || !full || !fs.existsSync(full)) throw new HttpError(404, 'File not found.')

    res.set({ 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'private, no-store' })
    res.download(full, name ?? path.basename(full), (err) => {
        if (err && !res.headersSent) res.status(404).json({ message: 'File not found.' })
    })
})

/* ============================ Feedback, final score, implementation ============================ */

router.post('/:id/feedback', async (req, res) => {
    const m = me(req)
    const id = idSchema.parse(req.params.id)
    const body = z
        .object({
            body: z.string().trim().min(5, 'Write your feedback (at least 5 characters).').max(3000, 'The feedback is too long.'),
            decision: z.preprocess(emptyToUndef, z.enum(['changes_needed', 'accepted']).optional()),
        })
        .parse(req.body)

    const r = await loadFull(id)
    if (!r || !canView(m, r)) throw new HttpError(404, 'Research not found.')
    if (!canReview(m, r)) {
        throw new HttpError(403, m.role === 'lecturer' ? 'Claim this research first, then you can give feedback.' : 'Only reviewers can give feedback.')
    }
    if (r.status === 'draft') throw new HttpError(409, 'The student has not submitted anything yet.')
    if (body.decision && !REVIEW_STATES.includes(r.status)) throw new HttpError(409, 'A decision can no longer be given, because the research is already scored.')

    const latest = r.versions[r.versions.length - 1]
    const nextStatus = body.decision === 'changes_needed' ? 'changes_needed' : r.status === 'submitted' ? 'in_review' : r.status

    await prisma.$transaction([
        prisma.researchFeedback.create({
            data: { researchId: id, versionId: latest?.id ?? null, authorId: m.id, body: body.body, decision: body.decision ?? null },
        }),
        prisma.research.update({ where: { id }, data: { status: nextStatus } }),
    ])

    await notify([r.studentId], body.decision === 'changes_needed' ? 'Changes needed on your research' : 'New feedback on your research', r.title, id)
    const fresh = await loadFull(id)
    res.json({ research: fresh ? await detailOf(fresh, m) : null })
})

router.post('/:id/score', async (req, res) => {
    const m = me(req)
    const id = idSchema.parse(req.params.id)
    const body = z
        .object({
            score: z.coerce.number({ invalid_type_error: 'Enter the score.' }).min(0, 'The score cannot be negative.'),
            comment: z.string().trim().max(2000, 'The comment is too long.').optional().default(''),
        })
        .parse(req.body)

    const r = await loadFull(id)
    if (!r || !canView(m, r)) throw new HttpError(404, 'Research not found.')
    if (!(m.role === 'admin' || (m.role === 'lecturer' && canReview(m, r)))) throw new HttpError(403, 'Only the supervising lecturer or an administrator gives the final score.')
    if (!(r.status === 'submitted' || r.status === 'in_review') || r.versions.length === 0) {
        throw new HttpError(409, 'The final score can be given only on submitted work that is not waiting for changes.')
    }

    const max = maxScoreOf(r)
    const score = Math.round(body.score * 10) / 10
    if (score > max) throw new HttpError(400, `The score cannot be more than ${max}.`)

    await prisma.$transaction([
        prisma.research.update({ where: { id }, data: { finalScore: score, scoredById: m.id, scoredAt: new Date(), status: 'scored' } }),
        prisma.researchFeedback.create({
            data: {
                researchId: id,
                versionId: r.versions[r.versions.length - 1]?.id ?? null,
                authorId: m.id,
                decision: 'accepted',
                body: `Final score: ${score} out of ${max}.${body.comment ? ` ${body.comment}` : ''}`,
            },
        }),
    ])
    await prisma.activityLog.create({ data: { userId: m.id, level: 'info', message: `Scored research #${id}: ${score} out of ${max}` } })

    await notify([r.studentId], 'Your research has a final score', `${r.title}: ${score} out of ${max}`, id)
    const fresh = await loadFull(id)
    res.json({ research: fresh ? await detailOf(fresh, m) : null })
})

router.post('/:id/implementation/start', async (req, res) => {
    const m = me(req)
    if (m.role !== 'admin' && m.role !== 'ict') throw new HttpError(403, 'Only administrators and ICT start implementation.')
    const id = idSchema.parse(req.params.id)
    const body = z
        .object({ plan: z.string().trim().min(10, 'Write the implementation plan (at least 10 characters).').max(3000, 'The plan is too long.') })
        .parse(req.body)

    const r = await loadFull(id)
    if (!r) throw new HttpError(404, 'Research not found.')
    const max = maxScoreOf(r)
    if (r.status !== 'scored' || r.finalScore === null) throw new HttpError(409, 'Implementation can start only after the final score.')
    if ((r.finalScore / max) * 100 < IMPLEMENTATION_MIN_PERCENT) {
        throw new HttpError(409, `The final score is below the ${IMPLEMENTATION_MIN_PERCENT}% needed to start implementation.`)
    }

    await prisma.research.update({
        where: { id },
        data: { status: 'implementation', implOwnerId: m.id, implPlan: body.plan, implProgress: 0, implStartedAt: new Date() },
    })
    await prisma.activityLog.create({ data: { userId: m.id, level: 'info', message: `Started implementation of research #${id}` } })

    await notify([r.studentId], 'Implementation of your research has started', r.title, id)
    const fresh = await loadFull(id)
    res.json({ research: fresh ? await detailOf(fresh, m) : null })
})

router.post('/:id/implementation/update', async (req, res) => {
    const m = me(req)
    if (m.role !== 'admin' && m.role !== 'ict') throw new HttpError(403, 'Only administrators and ICT post implementation updates.')
    const id = idSchema.parse(req.params.id)
    const body = z
        .object({
            body: z.string().trim().min(5, 'Write the update (at least 5 characters).').max(2000, 'The update is too long.'),
            progress: z.coerce.number({ invalid_type_error: 'Enter the progress from 0 to 100.' }).int('Use a whole number.').min(0).max(100),
        })
        .parse(req.body)

    const r = await loadFull(id)
    if (!r) throw new HttpError(404, 'Research not found.')
    if (r.status !== 'implementation') throw new HttpError(409, 'This research is not in implementation.')

    const done = body.progress === 100
    await prisma.$transaction([
        prisma.researchUpdate.create({ data: { researchId: id, authorId: m.id, body: body.body, progress: body.progress } }),
        prisma.research.update({
            where: { id },
            data: { implProgress: body.progress, ...(done ? { status: 'completed', implDoneAt: new Date() } : {}) },
        }),
    ])

    await notify([r.studentId], done ? 'Implementation of your research is complete' : 'Progress on your research implementation', `${r.title}: ${body.progress}%`, id)
    const fresh = await loadFull(id)
    res.json({ research: fresh ? await detailOf(fresh, m) : null })
})

export default router