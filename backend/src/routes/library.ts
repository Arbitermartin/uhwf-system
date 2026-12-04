import { Router } from 'express'
import multer from 'multer'
import path from 'node:path'
import { readFile } from 'node:fs/promises'
import type { Prisma } from '@prisma/client'
import { z } from 'zod'
import { prisma } from '../prisma'
import { requireAuth } from '../middleware/auth'
import { HttpError } from '../utils/httpError'
import { cleanFileName, removeUpload, resolveUpload, saveUpload } from '../services/files'
import { WORK_MAX_BYTES, detectWorkDocument, workContentType } from '../services/workFiles'
import { makeExcerpt } from '../services/content'
import { sendQuietly } from '../services/ledger'
import { libraryEmail } from '../services/libaryMail'
import { parseCsv } from '../services/csv'
import {
    DOC_KINDS,
    DOC_STAGES,
    allowedFileHint,
    canDeleteDocument,
    canHandInVersion,
    canSeeDocument,
    createSchema,
    isDocReviewer,
    reviewComment,
    reviewOutcome,
    reviewSchema,
    stageAfterNewVersion,
    versionNoteSchema,
    whyCannotReview,
} from '../services/libraryRules'
import type { DocKind } from '../services/libraryRules'

const router = Router()

// The library. What each person may see and do is decided below, on the server, for every request.
router.use(requireAuth)

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: WORK_MAX_BYTES, files: 1 } })

const idSchema = z.coerce
    .number({ invalid_type_error: 'Invalid id.' })
    .int('Invalid id.')
    .positive('Invalid id.')

type Viewer = { id: number; role: string }

// The real contents are checked, not the name. A dataset must be a readable CSV.
function checkFile(kind: DocKind, buffer: Buffer): 'pdf' | 'docx' | 'csv' {
    if (kind === 'dataset') {
        const parsed = parseCsv(buffer)
        if (!parsed.ok) throw new HttpError(400, parsed.message)
        return 'csv'
    }
    const found = detectWorkDocument(buffer)
    if (!found) throw new HttpError(400, `Hand in ${allowedFileHint[kind]}. An old .doc file must be saved as .docx first.`)
    return found.ext
}

const storedName = (original: string, ext: string) => `${cleanFileName(original).replace(/\.(docx?|pdf|csv)$/i, '')}.${ext}`

// The reviewers (ICT and administrators) are told in the portal, and by email
const notifyReviewers = async (
    title: string,
    body: string,
    docId: number,
    mail: { kind: 'needs_review' | 'new_version_needs_review'; docKind: DocKind; docTitle: string; authorName: string },
    only?: number[],
    exceptUserId?: number,
) => {
    const people = await prisma.user.findMany({
        where: { role: { in: ['ict', 'admin'] }, status: 'active', ...(exceptUserId && { id: { not: exceptUserId } }), ...(only && only.length > 0 && { id: { in: only } }) },
        select: { id: true, role: true, fullName: true, email: true },
    })
    if (people.length === 0) return
    await prisma.notification.createMany({
        data: people.map((u) => ({ userId: u.id, type: 'library', title, body, linkUrl: `/${u.role}/library?doc=${docId}` })),
    })
    for (const u of people) {
        sendQuietly(
            u.email,
            libraryEmail({ kind: mail.kind, docKind: mail.docKind, title: mail.docTitle, to: { name: u.fullName, role: u.role }, docId, authorName: mail.authorName }),
            'Library',
        )
    }
}

// ---------- List ----------
const listQuery = z.object({
    scope: z.enum(['library', 'mine', 'review']).default('library'),
    kind: z.enum(DOC_KINDS).optional(),
    stage: z.enum(DOC_STAGES).optional(),
    search: z.string().trim().max(100).optional(),
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(30).default(12),
})

router.get('/', async (req, res) => {
    const me = req.user!
    const q = listQuery.parse(req.query)
    if (q.scope === 'review' && !isDocReviewer(me.role)) throw new HttpError(403, 'Only ICT and administrators review documents.')

    const base: Prisma.LibraryDocumentWhereInput = {
        ...(q.scope === 'library' && { stage: 'approved' }),
        ...(q.scope === 'mine' && { authorId: me.id }),
        ...(q.kind && { kind: q.kind }),
        ...(q.search && { OR: [{ title: { contains: q.search, mode: 'insensitive' } }, { summary: { contains: q.search, mode: 'insensitive' } }] }),
    }
    const where: Prisma.LibraryDocumentWhereInput = { ...base, ...(q.scope !== 'library' && q.stage && { stage: q.stage }) }
    // the oldest document waiting for a reviewer comes first
    const waiting = q.scope === 'review' && (q.stage === 'submitted' || q.stage === 'in_review')

    const [rows, total, grouped] = await Promise.all([
        prisma.libraryDocument.findMany({
            where,
            orderBy: waiting ? [{ updatedAt: 'asc' }] : [{ updatedAt: 'desc' }, { id: 'desc' }],
            skip: (q.page - 1) * q.pageSize,
            take: q.pageSize,
            select: {
                id: true,
                kind: true,
                title: true,
                summary: true,
                stage: true,
                createdAt: true,
                updatedAt: true,
                approvedAt: true,
                authorId: true,
                author: { select: { fullName: true, role: true } },
                _count: { select: { versions: true } },
            },
        }),
        prisma.libraryDocument.count({ where }),
        // the numbers on the stage tabs follow the other filters, but not the stage tab itself
        prisma.libraryDocument.groupBy({ by: ['stage'], where: base, _count: { _all: true } }),
    ])

    const counts: Record<string, number> = { submitted: 0, in_review: 0, changes_requested: 0, approved: 0, rejected: 0 }
    for (const g of grouped) counts[g.stage] = g._count._all

    res.json({
        documents: rows.map((d) => ({
            id: d.id,
            kind: d.kind,
            title: d.title,
            excerpt: makeExcerpt(d.summary, 200),
            stage: d.stage,
            author: d.author.fullName,
            authorRole: d.author.role,
            mine: d.authorId === me.id,
            versions: d._count.versions,
            createdAt: d.createdAt,
            updatedAt: d.updatedAt,
            approvedAt: d.approvedAt,
        })),
        total,
        page: q.page,
        pageSize: q.pageSize,
        counts,
    })
})

// ---------- One document ----------
const detailSelect = {
    id: true,
    kind: true,
    title: true,
    summary: true,
    stage: true,
    authorId: true,
    approvedAt: true,
    createdAt: true,
    updatedAt: true,
    author: { select: { fullName: true, role: true, email: true } },
    versions: {
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        select: { id: true, fileName: true, ext: true, sizeBytes: true, note: true, createdAt: true },
    },
    reviews: {
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        select: { id: true, comment: true, decision: true, createdAt: true, author: { select: { fullName: true, role: true } } },
    },
} satisfies Prisma.LibraryDocumentSelect

type Detail = Prisma.LibraryDocumentGetPayload<{ select: typeof detailSelect }>

async function openDocument(id: number, viewer: Viewer): Promise<Detail> {
    const doc = await prisma.libraryDocument.findUnique({ where: { id }, select: detailSelect })
    // a document the person may not see looks like it does not exist
    if (!doc || !canSeeDocument(viewer, doc)) throw new HttpError(404, 'Document not found.')
    return doc
}

function toDetail(d: Detail, viewer: Viewer) {
    const mine = d.authorId === viewer.id
    const insider = mine || isDocReviewer(viewer.role)
    return {
        id: d.id,
        kind: d.kind,
        title: d.title,
        summary: d.summary,
        stage: d.stage,
        author: { name: d.author.fullName, role: d.author.role },
        mine,
        createdAt: d.createdAt,
        updatedAt: d.updatedAt,
        approvedAt: d.approvedAt,
        // everybody reads the current version of an approved document. The history and the review belong to the author and the reviewers.
        versions: insider ? d.versions : d.versions.slice(0, 1),
        reviews: insider ? d.reviews.map((r) => ({ id: r.id, comment: r.comment, decision: r.decision, createdAt: r.createdAt, reviewer: r.author.fullName, reviewerRole: r.author.role })) : [],
        canReview: whyCannotReview(viewer, d.authorId) === null,
        canHandIn: mine && canHandInVersion(d.stage),
        canDelete: canDeleteDocument(viewer, d),
    }
}

router.get('/:id', async (req, res) => {
    const doc = await openDocument(idSchema.parse(req.params.id), req.user!)
    res.json({ document: toDetail(doc, req.user!) })
})

// ---------- Hand in a document ----------
router.post('/', upload.single('file'), async (req, res) => {
    const me = req.user!
    const body = createSchema.parse(req.body)

    const lastHour = await prisma.libraryDocument.count({ where: { authorId: me.id, createdAt: { gte: new Date(Date.now() - 3600_000) } } })
    if (lastHour >= 10) throw new HttpError(429, 'You handed in many documents in the last hour. Please wait a little.')

    const file = req.file
    if (!file) throw new HttpError(400, 'Choose your file first.')
    const ext = checkFile(body.kind, file.buffer)

    const stored = await saveUpload('library', 'doc', file.buffer, ext)
    let id: number
    try {
        const created = await prisma.libraryDocument.create({
            data: {
                authorId: me.id,
                kind: body.kind,
                title: body.title,
                summary: body.summary,
                versions: { create: { filePath: stored, fileName: storedName(file.originalname, ext), ext, sizeBytes: file.size } },
            },
            select: { id: true },
        })
        id = created.id
    } catch (err) {
        await removeUpload(stored) // never keep a file nobody points to
        throw err
    }

    await notifyReviewers(
        'A document needs review',
        `${me.fullName}: ${body.title}`,
        id,
        { kind: 'needs_review', docKind: body.kind, docTitle: body.title, authorName: me.fullName },
        undefined,
        me.id,
    )
    // the author gets an email too: it is the proof that the document arrived
    sendQuietly(me.email, libraryEmail({ kind: 'received', docKind: body.kind, title: body.title, to: { name: me.fullName, role: me.role }, docId: id }), 'Library')
    res.status(201).json({ id })
})

// ---------- A new version, by the author ----------
router.post('/:id/versions', upload.single('file'), async (req, res) => {
    const me = req.user!
    const id = idSchema.parse(req.params.id)
    const note = versionNoteSchema.parse(req.body?.note ?? '')

    const doc = await prisma.libraryDocument.findUnique({
        where: { id },
        select: { authorId: true, kind: true, stage: true, title: true, reviews: { select: { authorId: true } } },
    })
    if (!doc || doc.authorId !== me.id) throw new HttpError(404, 'Document not found.')
    if (!canHandInVersion(doc.stage)) {
        throw new HttpError(409, doc.stage === 'in_review' ? 'A reviewer is reading this document now. Wait for the answer.' : 'This document is closed, so no new version can be handed in.')
    }

    const file = req.file
    if (!file) throw new HttpError(400, 'Choose your file first.')
    const ext = checkFile(doc.kind, file.buffer)

    const stored = await saveUpload('library', 'doc', file.buffer, ext)
    try {
        await prisma.$transaction([
            prisma.documentVersion.create({
                data: { documentId: id, filePath: stored, fileName: storedName(file.originalname, ext), ext, sizeBytes: file.size, note: note || null },
            }),
            prisma.libraryDocument.update({ where: { id }, data: { stage: stageAfterNewVersion(doc.stage) } }),
        ])
    } catch (err) {
        await removeUpload(stored)
        throw err
    }

    // the reviewers who already looked at it are told. If nobody did yet, every reviewer is.
    await notifyReviewers(
        'A new version needs review',
        `${me.fullName}: ${doc.title}`,
        id,
        { kind: 'new_version_needs_review', docKind: doc.kind, docTitle: doc.title, authorName: me.fullName },
        [...new Set(doc.reviews.map((r) => r.authorId))],
        me.id,
    )
    sendQuietly(me.email, libraryEmail({ kind: 'new_version', docKind: doc.kind, title: doc.title, to: { name: me.fullName, role: me.role }, docId: id }), 'Library')
    res.status(201).json({ stage: stageAfterNewVersion(doc.stage) })
})

// ---------- A reviewer decides ----------
router.post('/:id/review', async (req, res) => {
    const me = req.user!
    const id = idSchema.parse(req.params.id)
    const { decision, comment } = reviewSchema.parse(req.body)

    const doc = await openDocument(id, me)
    const problem = whyCannotReview(me, doc.authorId)
    if (problem) throw new HttpError(403, problem)

    const needs = reviewComment(decision, comment)
    if (needs) throw new HttpError(400, needs)

    const outcome = reviewOutcome(decision, doc.stage)
    if (!outcome.ok) throw new HttpError(409, outcome.message)

    const changed = outcome.stage !== doc.stage
    const text = comment || (decision === 'approve' ? 'Approved.' : decision === 'start_review' ? 'Review started.' : '')

    await prisma.$transaction([
        prisma.documentReview.create({ data: { documentId: id, authorId: me.id, comment: text, decision: changed ? outcome.stage : null } }),
        ...(changed
            ? [prisma.libraryDocument.update({ where: { id }, data: { stage: outcome.stage, ...(outcome.stage === 'approved' && { approvedAt: new Date() }) } })]
            : []),
    ])

    const titles = {
        start_review: 'Your document is being reviewed',
        request_changes: 'Changes were requested on your document',
        approve: 'Your document was approved',
        reject: 'Your document was not accepted',
        comment: 'New comment on your document',
    } as const
    await prisma.notification.create({
        data: {
            userId: doc.authorId,
            type: 'library',
            title: titles[decision],
            body: comment ? `${doc.title}: ${comment.length > 100 ? `${comment.slice(0, 100)}...` : comment}` : doc.title,
            linkUrl: `/${doc.author.role}/library?doc=${id}`,
        },
    })
    await prisma.activityLog.create({ data: { userId: me.id, level: 'info', message: `Document #${id} reviewed: ${decision}` } })

    // an email at every stage a reviewer passes. A plain comment only goes to the bell, so the inbox does not fill up.
    if (decision !== 'comment') {
        sendQuietly(
            doc.author.email,
            libraryEmail({ kind: decision, docKind: doc.kind, title: doc.title, to: { name: doc.author.fullName, role: doc.author.role }, docId: id, comment }),
            'Library',
        )
    }

    res.json({ stage: outcome.stage })
})

// ---------- Files ----------
router.get('/:id/versions/:vid/file', async (req, res) => {
    const me = req.user!
    const doc = await openDocument(idSchema.parse(req.params.id), me)
    const vid = idSchema.parse(req.params.vid)

    // outsiders get the current version only
    const allowed = isDocReviewer(me.role) || doc.authorId === me.id ? doc.versions : doc.versions.slice(0, 1)
    if (!allowed.some((v) => v.id === vid)) throw new HttpError(404, 'File not found.')

    const version = await prisma.documentVersion.findUnique({ where: { id: vid }, select: { filePath: true, fileName: true, ext: true } })
    if (!version) throw new HttpError(404, 'File not found.')

    const file = resolveUpload(version.filePath)
    res.setHeader('Content-Type', version.ext === 'csv' ? 'text/csv; charset=utf-8' : workContentType(path.extname(file).slice(1)))
    res.setHeader('Content-Disposition', `attachment; filename="${cleanFileName(version.fileName)}"`)
    res.setHeader('Cache-Control', 'private, no-store')
    res.sendFile(file, (err) => {
        if (err && !res.headersSent) res.status(404).json({ message: 'The file is missing on the server.' })
    })
})

// The rows of a dataset, for the table and the chart. The same people who may open the document may read them.
router.get('/:id/data', async (req, res) => {
    const doc = await openDocument(idSchema.parse(req.params.id), req.user!)
    if (doc.kind !== 'dataset') throw new HttpError(400, 'Only a dataset has data to show.')
    const latest = doc.versions[0]
    if (!latest) throw new HttpError(404, 'This dataset has no file.')

    const version = await prisma.documentVersion.findUnique({ where: { id: latest.id }, select: { filePath: true } })
    if (!version) throw new HttpError(404, 'This dataset has no file.')

    let buffer: Buffer
    try {
        buffer = await readFile(resolveUpload(version.filePath))
    } catch {
        throw new HttpError(404, 'The file is missing on the server.')
    }
    const parsed = parseCsv(buffer)
    if (!parsed.ok) throw new HttpError(422, parsed.message)
    res.json({ title: doc.title, columns: parsed.data.columns, rows: parsed.data.rows, numeric: parsed.data.numeric })
})

// ---------- Delete ----------
router.delete('/:id', async (req, res) => {
    const me = req.user!
    const id = idSchema.parse(req.params.id)
    const doc = await openDocument(id, me)
    if (!canDeleteDocument(me, doc)) throw new HttpError(403, doc.stage === 'in_review' ? 'A reviewer is reading this document now.' : 'You cannot delete this document.')

    const files = await prisma.documentVersion.findMany({ where: { documentId: id }, select: { filePath: true } })
    await prisma.libraryDocument.delete({ where: { id } })
    await Promise.all(files.map((f) => removeUpload(f.filePath)))
    if (me.id !== doc.authorId) {
        await prisma.activityLog.create({ data: { userId: me.id, level: 'warning', message: `Document "${doc.title.slice(0, 60)}" deleted by an administrator` } })
    }
    res.json({ message: 'Document deleted.' })
})

export default router
