// import { Router } from 'express'
// import path from 'node:path'
// import { Prisma } from '@prisma/client'
// import { z } from 'zod'
// import { prisma } from '../prisma'
// import { requireAuth, requireRole } from '../middleware/auth'
// import { HttpError } from '../utils/httpError'
// import { cleanFileName, resolveUpload } from '../services/files'
// import { dayToDate, isRealDay, todayInTanzania } from '../services/lecturerRules'
// import { nextReceiptSeq, receiptEmail, rejectionEmail, renewMembership, sendQuietly } from '../services/ledger'
// import {
//     csvCell,
//     decisionSchema,
//     methodLabel,
//     monthsBetween,
//     PAYMENT_METHODS,
//     receiptNumber,
//     recordSchema,
//     whyCannotDecide,
// } from '../services/paymentRules'

// const router = Router()

// // Payments are managed by administrators and employees. Checked on the server.
// router.use(requireAuth, requireRole('admin', 'employee'))

// const idSchema = z.coerce
//     .number({ invalid_type_error: 'Invalid id.' })
//     .int('Invalid id.')
//     .positive('Invalid id.')

// const dayText = (d: Date) => d.toISOString().slice(0, 10)
// const dayField = z.string().refine(isRealDay, 'Choose a real date.')

// const filterQuery = z.object({
//     kind: z.enum(['donation', 'membership', 'student']).optional(),
//     status: z.enum(['pending', 'confirmed', 'rejected']).optional(),
//     search: z.string().trim().max(100).optional(),
//     from: dayField.optional(),
//     to: dayField.optional(),
// })

// const listQuery = filterQuery.extend({
//     page: z.coerce.number().int().min(1).default(1),
//     pageSize: z.coerce.number().int().min(1).max(50).default(15),
// })

// // The same filters for the list and for the export
// function whereFrom(q: z.infer<typeof filterQuery>, withStatus = true): Prisma.PaymentRecordWhereInput {
//     return {
//         ...(q.kind && { kind: q.kind }),
//         ...(withStatus && q.status && { status: q.status }),
//         ...((q.from || q.to) && {
//             paidOn: { ...(q.from && { gte: dayToDate(q.from) }), ...(q.to && { lte: dayToDate(q.to) }) },
//         }),
//         ...(q.search && {
//             OR: [
//                 { payerName: { contains: q.search, mode: 'insensitive' } },
//                 { payerEmail: { contains: q.search, mode: 'insensitive' } },
//                 { reference: { contains: q.search.replace(/\s+/g, ''), mode: 'insensitive' } },
//                 { receiptNo: { contains: q.search, mode: 'insensitive' } },
//             ],
//         }),
//     }
// }

// const rowSelect = {
//     id: true,
//     kind: true,
//     payerName: true,
//     payerEmail: true,
//     payerPhone: true,
//     amount: true,
//     method: true,
//     reference: true,
//     paidOn: true,
//     purpose: true,
//     message: true,
//     anonymous: true,
//     proofPath: true,
//     proofName: true,
//     status: true,
//     receiptNo: true,
//     decisionNote: true,
//     decidedAt: true,
//     createdAt: true,
//     decidedBy: { select: { fullName: true } },
// } satisfies Prisma.PaymentRecordSelect

// type Row = Prisma.PaymentRecordGetPayload<{ select: typeof rowSelect }>

// const toRow = (r: Row) => ({
//     id: r.id,
//     kind: r.kind,
//     payerName: r.payerName,
//     payerEmail: r.payerEmail,
//     payerPhone: r.payerPhone,
//     amount: r.amount,
//     method: r.method,
//     methodLabel: methodLabel(r.method),
//     reference: r.reference,
//     paidOn: dayText(r.paidOn),
//     purpose: r.purpose,
//     message: r.message,
//     anonymous: r.anonymous,
//     hasProof: r.proofPath !== null,
//     proofName: r.proofName,
//     status: r.status,
//     receiptNo: r.receiptNo,
//     decisionNote: r.decisionNote,
//     decidedBy: r.decidedBy?.fullName ?? null,
//     decidedAt: r.decidedAt,
//     createdAt: r.createdAt,
// })

// // ---------- List ----------
// router.get('/', async (req, res) => {
//     const q = listQuery.parse(req.query)
//     const where = whereFrom(q)

//     const [rows, total, grouped, confirmed] = await Promise.all([
//         prisma.paymentRecord.findMany({
//             where,
//             // waiting payments first (the oldest has waited longest), then the newest
//             orderBy: q.status === 'pending' ? [{ createdAt: 'asc' }] : [{ createdAt: 'desc' }, { id: 'desc' }],
//             skip: (q.page - 1) * q.pageSize,
//             take: q.pageSize,
//             select: rowSelect,
//         }),
//         prisma.paymentRecord.count({ where }),
//         // the numbers on the status tabs follow the other filters, but not the status tab itself
//         prisma.paymentRecord.groupBy({ by: ['status'], where: whereFrom(q, false), _count: { _all: true } }),
//         prisma.paymentRecord.aggregate({ where: { ...whereFrom(q, false), status: 'confirmed' }, _sum: { amount: true } }),
//     ])

//     const counts: Record<string, number> = { pending: 0, confirmed: 0, rejected: 0 }
//     for (const g of grouped) counts[g.status] = g._count._all

//     res.json({
//         payments: rows.map(toRow),
//         total,
//         page: q.page,
//         pageSize: q.pageSize,
//         counts,
//         confirmedTotal: confirmed._sum.amount ?? 0,
//     })
// })

// // ---------- The proof a payer attached: a picture or a PDF ----------
// router.get('/:id/proof', async (req, res) => {
//     const r = await prisma.paymentRecord.findUnique({ where: { id: idSchema.parse(req.params.id) }, select: { proofPath: true, proofName: true } })
//     if (!r?.proofPath) throw new HttpError(404, 'No proof was attached.')

//     const file = resolveUpload(r.proofPath)
//     const ext = path.extname(file).slice(1)
//     const type = ext === 'pdf' ? 'application/pdf' : ext === 'png' ? 'image/png' : 'image/jpeg'
//     res.setHeader('Content-Type', type)
//     res.setHeader('Content-Disposition', `${req.query.download === '1' ? 'attachment' : 'inline'}; filename="${cleanFileName(r.proofName ?? `proof.${ext}`)}"`)
//     res.setHeader('Cache-Control', 'private, no-store')
//     res.sendFile(file, (err) => {
//         if (err && !res.headersSent) res.status(404).json({ message: 'The file is missing on the server.' })
//     })
// })

// // ---------- Confirm or reject ----------
// router.post('/:id/decide', async (req, res) => {
//     const id = idSchema.parse(req.params.id)
//     const me = req.user!
//     const { decision, note } = decisionSchema.parse(req.body)

//     if (decision === 'reject' && note.length < 5) throw new HttpError(400, 'Tell the person why it was not confirmed (at least 5 characters).')

//     const rec = await prisma.paymentRecord.findUnique({
//         where: { id },
//         select: { kind: true, userId: true, status: true, payerName: true, payerEmail: true, amount: true, method: true, reference: true, paidOn: true },
//     })
//     if (!rec) throw new HttpError(404, 'Payment not found.')
//     const problem = whyCannotDecide(me, rec)
//     if (problem) throw new HttpError(rec.status === 'pending' ? 403 : 409, problem)

//     const year = Number(todayInTanzania().slice(0, 4))
//     const result = await prisma.$transaction(async (tx) => {
//         // only one decision wins, even if two staff members click at the same moment
//         const claimed = await tx.paymentRecord.updateMany({
//             where: { id, status: 'pending' },
//             data: { status: decision === 'confirm' ? 'confirmed' : 'rejected', decidedById: me.id, decidedAt: new Date(), decisionNote: note || null },
//         })
//         if (claimed.count === 0) throw new HttpError(409, 'This payment was just decided by someone else.')

//         let receiptNo: string | null = null
//         let until: Date | null = null
//         if (decision === 'confirm') {
//             receiptNo = receiptNumber(year, await nextReceiptSeq(tx, year))
//             await tx.paymentRecord.update({ where: { id }, data: { receiptNo } })
//             // a confirmed membership payment adds a year to the membership
//             if (rec.kind === 'membership' && rec.userId) until = await renewMembership(tx, rec.userId)
//         }
//         return { receiptNo, until }
//     })

//     const amountText = `TZS ${rec.amount.toLocaleString('en-US')}`
//     if (rec.userId) {
//         await prisma.notification.create({
//             data: {
//                 userId: rec.userId,
//                 type: 'payment_decision',
//                 title: decision === 'confirm' ? 'Your payment was confirmed' : 'Your payment was not confirmed',
//                 body:
//                     decision === 'confirm'
//                         ? `${amountText}. Receipt ${result.receiptNo}.${result.until ? ` Your membership now runs until ${dayText(result.until)}.` : ''}`
//                         : `${amountText}${note ? `. ${note}` : ''}`,
//                 linkUrl: `/${rec.kind === 'membership' ? 'member' : 'student'}/payments`,
//             },
//         })
//     }
//     // an email to the payer, with the receipt (donors have no account, so the email is how they hear)
//     if (decision === 'confirm' && result.receiptNo) {
//         sendQuietly(
//             rec.payerEmail,
//             receiptEmail({ name: rec.payerName, receiptNo: result.receiptNo, amount: rec.amount, method: rec.method, reference: rec.reference, paidOn: dayText(rec.paidOn), kind: rec.kind }),
//             'Receipt',
//         )
//     } else if (decision === 'reject') {
//         sendQuietly(rec.payerEmail, rejectionEmail({ name: rec.payerName, amount: rec.amount, reference: rec.reference, note }), 'Payment decision')
//     }
//     await prisma.activityLog.create({
//         data: { userId: me.id, level: 'info', message: `Payment #${id} (${amountText}) ${decision === 'confirm' ? `confirmed, receipt ${result.receiptNo}` : 'rejected'}` },
//     })

//     res.json({ status: decision === 'confirm' ? 'confirmed' : 'rejected', receiptNo: result.receiptNo })
// })

// // ---------- Record a payment staff received themselves (cash, or a transfer they checked) ----------
// router.post('/', async (req, res) => {
//     const me = req.user!
//     const body = recordSchema.parse({
//         ...req.body,
//         amount: typeof req.body?.amount === 'string' ? Number(req.body.amount) : req.body?.amount,
//     })

//     // when the payer has an account, the payment is tied to it (a membership payment then renews the membership)
//     let userId: number | null = null
//     if (body.accountRef) {
//         if (body.kind === 'membership') {
//             const member = await prisma.memberProfile.findUnique({ where: { memberNumber: body.accountRef.toUpperCase() }, select: { userId: true } })
//             if (!member) throw new HttpError(400, `No member has the number ${body.accountRef.toUpperCase()}.`)
//             userId = member.userId
//         } else if (body.kind === 'student') {
//             const student = await prisma.studentProfile.findUnique({ where: { regNumber: body.accountRef }, select: { userId: true } })
//             if (!student) throw new HttpError(400, `No student has the registration number ${body.accountRef}.`)
//             userId = student.userId
//         }
//     }
//     if (userId === me.id) throw new HttpError(403, 'You cannot record your own payment. Another staff member must.')

//     const year = Number(todayInTanzania().slice(0, 4))
//     let created: { id: number; receiptNo: string }
//     try {
//         created = await prisma.$transaction(async (tx) => {
//             const receiptNo = receiptNumber(year, await nextReceiptSeq(tx, year))
//             const row = await tx.paymentRecord.create({
//                 data: {
//                     kind: body.kind,
//                     userId,
//                     payerName: body.payerName,
//                     payerEmail: body.payerEmail,
//                     payerPhone: body.payerPhone,
//                     amount: body.amount,
//                     method: body.method,
//                     reference: body.reference,
//                     paidOn: new Date(`${body.paidOn}T00:00:00.000Z`),
//                     purpose: body.purpose || null,
//                     message: body.message,
//                     status: 'confirmed',
//                     receiptNo,
//                     decidedById: me.id,
//                     decidedAt: new Date(),
//                     decisionNote: 'Recorded by staff',
//                 },
//                 select: { id: true },
//             })
//             if (body.kind === 'membership' && userId) await renewMembership(tx, userId)
//             return { id: row.id, receiptNo }
//         })
//     } catch (err) {
//         if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
//             throw new HttpError(409, 'A payment with this method and reference was already recorded.')
//         }
//         throw err
//     }

//     sendQuietly(
//         body.payerEmail,
//         receiptEmail({ name: body.payerName, receiptNo: created.receiptNo, amount: body.amount, method: body.method, reference: body.reference, paidOn: body.paidOn, kind: body.kind }),
//         'Receipt',
//     )
//     await prisma.activityLog.create({
//         data: { userId: me.id, level: 'info', message: `Payment recorded: TZS ${body.amount.toLocaleString('en-US')}, receipt ${created.receiptNo}` },
//     })
//     res.status(201).json({ id: created.id, receiptNo: created.receiptNo })
// })

// // ---------- The financial report ----------
// const reportQuery = z.object({ from: dayField.optional(), to: dayField.optional() })

// router.get('/report', async (req, res) => {
//     const today = todayInTanzania()
//     const q = reportQuery.parse(req.query)
//     const from = q.from ?? `${today.slice(0, 4)}-01-01`
//     const to = q.to ?? today
//     if (from > to) throw new HttpError(400, 'The first day cannot be after the last day.')
//     if (dayToDate(to).getTime() - dayToDate(from).getTime() > 5 * 366 * 86_400_000) throw new HttpError(400, 'Choose a period of at most 5 years.')

//     const range = { gte: dayToDate(from), lte: dayToDate(to) }
//     const confirmed: Prisma.PaymentRecordWhereInput = { status: 'confirmed', paidOn: range }

//     const [byKind, byMethod, monthly, pending, rejected, fees] = await Promise.all([
//         prisma.paymentRecord.groupBy({ by: ['kind'], where: confirmed, _sum: { amount: true }, _count: { _all: true } }),
//         prisma.paymentRecord.groupBy({ by: ['method'], where: confirmed, _sum: { amount: true }, _count: { _all: true } }),
//         prisma.paymentRecord.findMany({ where: confirmed, select: { paidOn: true, amount: true } }),
//         prisma.paymentRecord.aggregate({ where: { status: 'pending' }, _sum: { amount: true }, _count: { _all: true } }),
//         prisma.paymentRecord.count({ where: { status: 'rejected', paidOn: range } }),
//         // the application fees students paid when they applied (a separate, older record)
//         prisma.payment.aggregate({
//             where: { status: 'paid', paidAt: { gte: dayToDate(from), lte: new Date(dayToDate(to).getTime() + 86_399_999) } },
//             _sum: { amount: true },
//             _count: { _all: true },
//         }),
//     ])

//     // every month of the period appears, also the ones without money
//     const buckets = new Map<string, number>(monthsBetween(from, to).map((m) => [m, 0]))
//     for (const m of monthly) {
//         const key = m.paidOn.toISOString().slice(0, 7)
//         buckets.set(key, (buckets.get(key) ?? 0) + m.amount)
//     }

//     const sum = (rows: { _sum: { amount: number | null } }[]) => rows.reduce((n, r) => n + (r._sum.amount ?? 0), 0)

//     res.json({
//         range: { from, to },
//         total: { amount: sum(byKind), count: byKind.reduce((n, r) => n + r._count._all, 0) },
//         byKind: byKind.map((r) => ({ kind: r.kind, amount: r._sum.amount ?? 0, count: r._count._all })),
//         byMethod: byMethod
//             .map((r) => ({ method: r.method, label: methodLabel(r.method), amount: r._sum.amount ?? 0, count: r._count._all }))
//             .sort((a, b) => b.amount - a.amount),
//         byMonth: [...buckets.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([month, amount]) => ({ month, amount })),
//         pending: { count: pending._count._all, amount: pending._sum.amount ?? 0 },
//         rejectedCount: rejected,
//         applicationFees: { amount: fees._sum.amount ?? 0, count: fees._count._all },
//         methods: PAYMENT_METHODS.map((m) => m.value),
//     })
// })

// // ---------- Export to a spreadsheet (CSV) ----------
// router.get('/export', async (req, res) => {
//     const q = filterQuery.parse(req.query)
//     const rows = await prisma.paymentRecord.findMany({
//         where: whereFrom(q),
//         orderBy: [{ paidOn: 'desc' }, { id: 'desc' }],
//         take: 5000,
//         select: rowSelect,
//     })

//     const header = ['Receipt', 'Date paid', 'Type', 'Name', 'Anonymous', 'Email', 'Phone', 'Amount (TZS)', 'Method', 'Reference', 'Purpose', 'Status', 'Decided by', 'Decided on']
//     const lines = rows.map((r) => [
//         r.receiptNo ?? '',
//         dayText(r.paidOn),
//         r.kind,
//         r.payerName,
//         r.anonymous ? 'yes' : 'no',
//         r.payerEmail ?? '',
//         r.payerPhone ?? '',
//         String(r.amount),
//         methodLabel(r.method),
//         r.reference,
//         r.purpose ?? '',
//         r.status,
//         r.decidedBy?.fullName ?? '',
//         r.decidedAt ? r.decidedAt.toISOString() : '',
//     ])
//     // the first character is a byte-order mark, so Excel reads the file as UTF-8
//     const csv = '\uFEFF' + [header, ...lines].map((l) => l.map(csvCell).join(',')).join('\r\n')

//     res.setHeader('Content-Type', 'text/csv; charset=utf-8')
//     res.setHeader('Content-Disposition', 'attachment; filename="uhwf-payments.csv"')
//     res.setHeader('Cache-Control', 'private, no-store')
//     res.send(csv)
// })

// // ---------- One payment ----------
// router.get('/:id', async (req, res) => {
//     const r = await prisma.paymentRecord.findUnique({ where: { id: idSchema.parse(req.params.id) }, select: rowSelect })
//     if (!r) throw new HttpError(404, 'Payment not found.')
//     res.json({ payment: toRow(r) })
// })

// export default router


import { Router } from 'express'
import path from 'node:path'
import { Prisma } from '@prisma/client'
import { z } from 'zod'
import { prisma } from '../prisma'
import { requireAuth, requireRole } from '../middleware/auth'
import { HttpError } from '../utils/httpError'
import { cleanFileName, resolveUpload } from '../services/files'
import { DEFAULT_INSTRUCTIONS, INSTRUCTIONS_KEY } from './paymentInfo'
import { dayToDate, isRealDay, todayInTanzania } from '../services/lecturerRules'
import { nextReceiptSeq, receiptEmail, rejectionEmail, renewMembership, sendQuietly } from '../services/ledger'
import {
    csvCell,
    decisionSchema,
    methodLabel,
    monthsBetween,
    PAYMENT_METHODS,
    receiptNumber,
    recordSchema,
    whyCannotDecide,
} from '../services/paymentRules'

const router = Router()

// Payments are managed by administrators and employees. Checked on the server.
router.use(requireAuth, requireRole('admin', 'employee'))

const idSchema = z.coerce
    .number({ invalid_type_error: 'Invalid id.' })
    .int('Invalid id.')
    .positive('Invalid id.')

const dayText = (d: Date) => d.toISOString().slice(0, 10)
const dayField = z.string().refine(isRealDay, 'Choose a real date.')

const filterQuery = z.object({
    kind: z.enum(['donation', 'membership', 'student']).optional(),
    status: z.enum(['pending', 'confirmed', 'rejected']).optional(),
    search: z.string().trim().max(100).optional(),
    from: dayField.optional(),
    to: dayField.optional(),
})

const listQuery = filterQuery.extend({
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(50).default(15),
})

// The same filters for the list and for the export
function whereFrom(q: z.infer<typeof filterQuery>, withStatus = true): Prisma.PaymentRecordWhereInput {
    return {
        ...(q.kind && { kind: q.kind }),
        ...(withStatus && q.status && { status: q.status }),
        ...((q.from || q.to) && {
            paidOn: { ...(q.from && { gte: dayToDate(q.from) }), ...(q.to && { lte: dayToDate(q.to) }) },
        }),
        ...(q.search && {
            OR: [
                { payerName: { contains: q.search, mode: 'insensitive' } },
                { payerEmail: { contains: q.search, mode: 'insensitive' } },
                { reference: { contains: q.search.replace(/\s+/g, ''), mode: 'insensitive' } },
                { receiptNo: { contains: q.search, mode: 'insensitive' } },
            ],
        }),
    }
}

const rowSelect = {
    id: true,
    kind: true,
    payerName: true,
    payerEmail: true,
    payerPhone: true,
    amount: true,
    method: true,
    reference: true,
    paidOn: true,
    purpose: true,
    message: true,
    anonymous: true,
    proofPath: true,
    proofName: true,
    status: true,
    receiptNo: true,
    decisionNote: true,
    decidedAt: true,
    createdAt: true,
    decidedBy: { select: { fullName: true } },
} satisfies Prisma.PaymentRecordSelect

type Row = Prisma.PaymentRecordGetPayload<{ select: typeof rowSelect }>

const toRow = (r: Row) => ({
    id: r.id,
    kind: r.kind,
    payerName: r.payerName,
    payerEmail: r.payerEmail,
    payerPhone: r.payerPhone,
    amount: r.amount,
    method: r.method,
    methodLabel: methodLabel(r.method),
    reference: r.reference,
    paidOn: dayText(r.paidOn),
    purpose: r.purpose,
    message: r.message,
    anonymous: r.anonymous,
    hasProof: r.proofPath !== null,
    proofName: r.proofName,
    status: r.status,
    receiptNo: r.receiptNo,
    decisionNote: r.decisionNote,
    decidedBy: r.decidedBy?.fullName ?? null,
    decidedAt: r.decidedAt,
    createdAt: r.createdAt,
})

// ---------- List ----------
router.get('/', async (req, res) => {
    const q = listQuery.parse(req.query)
    const where = whereFrom(q)

    const [rows, total, grouped, confirmed] = await Promise.all([
        prisma.paymentRecord.findMany({
            where,
            // waiting payments first (the oldest has waited longest), then the newest
            orderBy: q.status === 'pending' ? [{ createdAt: 'asc' }] : [{ createdAt: 'desc' }, { id: 'desc' }],
            skip: (q.page - 1) * q.pageSize,
            take: q.pageSize,
            select: rowSelect,
        }),
        prisma.paymentRecord.count({ where }),
        // the numbers on the status tabs follow the other filters, but not the status tab itself
        prisma.paymentRecord.groupBy({ by: ['status'], where: whereFrom(q, false), _count: { _all: true } }),
        prisma.paymentRecord.aggregate({ where: { ...whereFrom(q, false), status: 'confirmed' }, _sum: { amount: true } }),
    ])

    const counts: Record<string, number> = { pending: 0, confirmed: 0, rejected: 0 }
    for (const g of grouped) counts[g.status] = g._count._all

    res.json({
        payments: rows.map(toRow),
        total,
        page: q.page,
        pageSize: q.pageSize,
        counts,
        confirmedTotal: confirmed._sum.amount ?? 0,
    })
})

// ---------- The proof a payer attached: a picture or a PDF ----------
router.get('/:id/proof', async (req, res) => {
    const r = await prisma.paymentRecord.findUnique({ where: { id: idSchema.parse(req.params.id) }, select: { proofPath: true, proofName: true } })
    if (!r?.proofPath) throw new HttpError(404, 'No proof was attached.')

    const file = resolveUpload(r.proofPath)
    const ext = path.extname(file).slice(1)
    const type = ext === 'pdf' ? 'application/pdf' : ext === 'png' ? 'image/png' : 'image/jpeg'
    res.setHeader('Content-Type', type)
    res.setHeader('Content-Disposition', `${req.query.download === '1' ? 'attachment' : 'inline'}; filename="${cleanFileName(r.proofName ?? `proof.${ext}`)}"`)
    res.setHeader('Cache-Control', 'private, no-store')
    res.sendFile(file, (err) => {
        if (err && !res.headersSent) res.status(404).json({ message: 'The file is missing on the server.' })
    })
})

// ---------- Confirm or reject ----------
router.post('/:id/decide', async (req, res) => {
    const id = idSchema.parse(req.params.id)
    const me = req.user!
    const { decision, note } = decisionSchema.parse(req.body)

    if (decision === 'reject' && note.length < 5) throw new HttpError(400, 'Tell the person why it was not confirmed (at least 5 characters).')

    const rec = await prisma.paymentRecord.findUnique({
        where: { id },
        select: { kind: true, userId: true, status: true, payerName: true, payerEmail: true, amount: true, method: true, reference: true, paidOn: true },
    })
    if (!rec) throw new HttpError(404, 'Payment not found.')
    const problem = whyCannotDecide(me, rec)
    if (problem) throw new HttpError(rec.status === 'pending' ? 403 : 409, problem)

    const year = Number(todayInTanzania().slice(0, 4))
    const result = await prisma.$transaction(async (tx) => {
        // only one decision wins, even if two staff members click at the same moment
        const claimed = await tx.paymentRecord.updateMany({
            where: { id, status: 'pending' },
            data: { status: decision === 'confirm' ? 'confirmed' : 'rejected', decidedById: me.id, decidedAt: new Date(), decisionNote: note || null },
        })
        if (claimed.count === 0) throw new HttpError(409, 'This payment was just decided by someone else.')

        let receiptNo: string | null = null
        let until: Date | null = null
        if (decision === 'confirm') {
            receiptNo = receiptNumber(year, await nextReceiptSeq(tx, year))
            await tx.paymentRecord.update({ where: { id }, data: { receiptNo } })
            // a confirmed membership payment adds a year to the membership
            if (rec.kind === 'membership' && rec.userId) until = await renewMembership(tx, rec.userId)
        }
        return { receiptNo, until }
    })

    const amountText = `TZS ${rec.amount.toLocaleString('en-US')}`
    if (rec.userId) {
        await prisma.notification.create({
            data: {
                userId: rec.userId,
                type: 'payment_decision',
                title: decision === 'confirm' ? 'Your payment was confirmed' : 'Your payment was not confirmed',
                body:
                    decision === 'confirm'
                        ? `${amountText}. Receipt ${result.receiptNo}.${result.until ? ` Your membership now runs until ${dayText(result.until)}.` : ''}`
                        : `${amountText}${note ? `. ${note}` : ''}`,
                linkUrl: `/${rec.kind === 'membership' ? 'member' : 'student'}/payments`,
            },
        })
    }
    // an email to the payer, with the receipt (donors have no account, so the email is how they hear)
    if (decision === 'confirm' && result.receiptNo) {
        sendQuietly(
            rec.payerEmail,
            receiptEmail({ name: rec.payerName, receiptNo: result.receiptNo, amount: rec.amount, method: rec.method, reference: rec.reference, paidOn: dayText(rec.paidOn), kind: rec.kind }),
            'Receipt',
        )
    } else if (decision === 'reject') {
        sendQuietly(rec.payerEmail, rejectionEmail({ name: rec.payerName, amount: rec.amount, reference: rec.reference, note }), 'Payment decision')
    }
    await prisma.activityLog.create({
        data: { userId: me.id, level: 'info', message: `Payment #${id} (${amountText}) ${decision === 'confirm' ? `confirmed, receipt ${result.receiptNo}` : 'rejected'}` },
    })

    res.json({ status: decision === 'confirm' ? 'confirmed' : 'rejected', receiptNo: result.receiptNo })
})

// ---------- Record a payment staff received themselves (cash, or a transfer they checked) ----------
router.post('/', async (req, res) => {
    const me = req.user!
    const body = recordSchema.parse({
        ...req.body,
        amount: typeof req.body?.amount === 'string' ? Number(req.body.amount) : req.body?.amount,
    })

    // when the payer has an account, the payment is tied to it (a membership payment then renews the membership)
    let userId: number | null = null
    if (body.accountRef) {
        if (body.kind === 'membership') {
            const member = await prisma.memberProfile.findUnique({ where: { memberNumber: body.accountRef.toUpperCase() }, select: { userId: true } })
            if (!member) throw new HttpError(400, `No member has the number ${body.accountRef.toUpperCase()}.`)
            userId = member.userId
        } else if (body.kind === 'student') {
            const student = await prisma.studentProfile.findUnique({ where: { regNumber: body.accountRef }, select: { userId: true } })
            if (!student) throw new HttpError(400, `No student has the registration number ${body.accountRef}.`)
            userId = student.userId
        }
    }
    if (userId === me.id) throw new HttpError(403, 'You cannot record your own payment. Another staff member must.')

    const year = Number(todayInTanzania().slice(0, 4))
    let created: { id: number; receiptNo: string }
    try {
        created = await prisma.$transaction(async (tx) => {
            const receiptNo = receiptNumber(year, await nextReceiptSeq(tx, year))
            const row = await tx.paymentRecord.create({
                data: {
                    kind: body.kind,
                    userId,
                    payerName: body.payerName,
                    payerEmail: body.payerEmail,
                    payerPhone: body.payerPhone,
                    amount: body.amount,
                    method: body.method,
                    reference: body.reference,
                    paidOn: new Date(`${body.paidOn}T00:00:00.000Z`),
                    purpose: body.purpose || null,
                    message: body.message,
                    status: 'confirmed',
                    receiptNo,
                    decidedById: me.id,
                    decidedAt: new Date(),
                    decisionNote: 'Recorded by staff',
                },
                select: { id: true },
            })
            if (body.kind === 'membership' && userId) await renewMembership(tx, userId)
            return { id: row.id, receiptNo }
        })
    } catch (err) {
        if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
            throw new HttpError(409, 'A payment with this method and reference was already recorded.')
        }
        throw err
    }

    sendQuietly(
        body.payerEmail,
        receiptEmail({ name: body.payerName, receiptNo: created.receiptNo, amount: body.amount, method: body.method, reference: body.reference, paidOn: body.paidOn, kind: body.kind }),
        'Receipt',
    )
    await prisma.activityLog.create({
        data: { userId: me.id, level: 'info', message: `Payment recorded: TZS ${body.amount.toLocaleString('en-US')}, receipt ${created.receiptNo}` },
    })
    res.status(201).json({ id: created.id, receiptNo: created.receiptNo })
})

// ---------- The financial report ----------
const reportQuery = z.object({ from: dayField.optional(), to: dayField.optional() })

router.get('/report', async (req, res) => {
    const today = todayInTanzania()
    const q = reportQuery.parse(req.query)
    const from = q.from ?? `${today.slice(0, 4)}-01-01`
    const to = q.to ?? today
    if (from > to) throw new HttpError(400, 'The first day cannot be after the last day.')
    if (dayToDate(to).getTime() - dayToDate(from).getTime() > 5 * 366 * 86_400_000) throw new HttpError(400, 'Choose a period of at most 5 years.')

    const range = { gte: dayToDate(from), lte: dayToDate(to) }
    const confirmed: Prisma.PaymentRecordWhereInput = { status: 'confirmed', paidOn: range }

    const [byKind, byMethod, monthly, pending, rejected, fees] = await Promise.all([
        prisma.paymentRecord.groupBy({ by: ['kind'], where: confirmed, _sum: { amount: true }, _count: { _all: true } }),
        prisma.paymentRecord.groupBy({ by: ['method'], where: confirmed, _sum: { amount: true }, _count: { _all: true } }),
        prisma.paymentRecord.findMany({ where: confirmed, select: { paidOn: true, amount: true } }),
        prisma.paymentRecord.aggregate({ where: { status: 'pending' }, _sum: { amount: true }, _count: { _all: true } }),
        prisma.paymentRecord.count({ where: { status: 'rejected', paidOn: range } }),
        // the application fees students paid when they applied (a separate, older record)
        prisma.payment.aggregate({
            where: { status: 'paid', paidAt: { gte: dayToDate(from), lte: new Date(dayToDate(to).getTime() + 86_399_999) } },
            _sum: { amount: true },
            _count: { _all: true },
        }),
    ])

    // every month of the period appears, also the ones without money
    const buckets = new Map<string, number>(monthsBetween(from, to).map((m) => [m, 0]))
    for (const m of monthly) {
        const key = m.paidOn.toISOString().slice(0, 7)
        buckets.set(key, (buckets.get(key) ?? 0) + m.amount)
    }

    const sum = (rows: { _sum: { amount: number | null } }[]) => rows.reduce((n, r) => n + (r._sum.amount ?? 0), 0)

    res.json({
        range: { from, to },
        total: { amount: sum(byKind), count: byKind.reduce((n, r) => n + r._count._all, 0) },
        byKind: byKind.map((r) => ({ kind: r.kind, amount: r._sum.amount ?? 0, count: r._count._all })),
        byMethod: byMethod
            .map((r) => ({ method: r.method, label: methodLabel(r.method), amount: r._sum.amount ?? 0, count: r._count._all }))
            .sort((a, b) => b.amount - a.amount),
        byMonth: [...buckets.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([month, amount]) => ({ month, amount })),
        pending: { count: pending._count._all, amount: pending._sum.amount ?? 0 },
        rejectedCount: rejected,
        applicationFees: { amount: fees._sum.amount ?? 0, count: fees._count._all },
        methods: PAYMENT_METHODS.map((m) => m.value),
    })
})

// ---------- Export to a spreadsheet (CSV) ----------
router.get('/export', async (req, res) => {
    const q = filterQuery.parse(req.query)
    const rows = await prisma.paymentRecord.findMany({
        where: whereFrom(q),
        orderBy: [{ paidOn: 'desc' }, { id: 'desc' }],
        take: 5000,
        select: rowSelect,
    })

    const header = ['Receipt', 'Date paid', 'Type', 'Name', 'Anonymous', 'Email', 'Phone', 'Amount (TZS)', 'Method', 'Reference', 'Purpose', 'Status', 'Decided by', 'Decided on']
    const lines = rows.map((r) => [
        r.receiptNo ?? '',
        dayText(r.paidOn),
        r.kind,
        r.payerName,
        r.anonymous ? 'yes' : 'no',
        r.payerEmail ?? '',
        r.payerPhone ?? '',
        String(r.amount),
        methodLabel(r.method),
        r.reference,
        r.purpose ?? '',
        r.status,
        r.decidedBy?.fullName ?? '',
        r.decidedAt ? r.decidedAt.toISOString() : '',
    ])
    // the first character is a byte-order mark, so Excel reads the file as UTF-8
    const csv = '\uFEFF' + [header, ...lines].map((l) => l.map(csvCell).join(',')).join('\r\n')

    res.setHeader('Content-Type', 'text/csv; charset=utf-8')
    res.setHeader('Content-Disposition', 'attachment; filename="uhwf-payments.csv"')
    res.setHeader('Cache-Control', 'private, no-store')
    res.send(csv)
})

// ---------- How to pay: the text people see on the Donate page and in their dashboards ----------
router.get('/instructions', async (_req, res) => {
    const row = await prisma.setting.findUnique({ where: { key: INSTRUCTIONS_KEY } })
    res.json({ instructions: row?.value ?? '', fallback: DEFAULT_INSTRUCTIONS })
})

router.put('/instructions', async (req, res) => {
    const { instructions } = z.object({ instructions: z.string().trim().max(2000, 'The text is too long (2000 characters at most).') }).parse(req.body)
    await prisma.setting.upsert({ where: { key: INSTRUCTIONS_KEY }, update: { value: instructions }, create: { key: INSTRUCTIONS_KEY, value: instructions } })
    await prisma.activityLog.create({ data: { userId: req.user!.id, level: 'info', message: 'Payment instructions changed' } })
    res.json({ message: 'Saved. The new text shows on the Donate page and in the dashboards.' })
})

// ---------- One payment ----------
router.get('/:id', async (req, res) => {
    const r = await prisma.paymentRecord.findUnique({ where: { id: idSchema.parse(req.params.id) }, select: rowSelect })
    if (!r) throw new HttpError(404, 'Payment not found.')
    res.json({ payment: toRow(r) })
})

export default router
