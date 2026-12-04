// import { Router } from 'express'
// import multer from 'multer'
// import path from 'node:path'
// import { Prisma } from '@prisma/client'
// import { z } from 'zod'
// import { prisma } from '../prisma'
// import { requireAuth, requireRole } from '../middleware/auth'
// import { HttpError } from '../utils/httpError'
// import { cleanFileName, detectFileType, removeUpload, resolveUpload, saveUpload } from '../services/files'
// import { notifyFinanceStaff } from '../services/ledger'
// import { methodLabel, myPaymentSchema } from '../services/paymentRules'

// const router = Router()

// // Members and students tell us about payments they made. Each person only ever sees their own.
// router.use(requireAuth, requireRole('member', 'student'))

// const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024, files: 1 } })

// const idSchema = z.coerce
//     .number({ invalid_type_error: 'Invalid id.' })
//     .int('Invalid id.')
//     .positive('Invalid id.')

// const dayText = (d: Date) => d.toISOString().slice(0, 10)

// router.post('/', upload.single('proof'), async (req, res) => {
//     const me = req.user!
//     const body = myPaymentSchema.parse({
//         ...req.body,
//         amount: typeof req.body?.amount === 'string' ? Number(req.body.amount) : req.body?.amount,
//     })

//     const kind = me.role === 'member' ? 'membership' : 'student'
//     const purpose = body.purpose || (kind === 'membership' ? 'Membership fee' : '')
//     if (kind === 'student' && purpose.length < 3) throw new HttpError(400, 'Say what the payment is for, for example "Course fee".')

//     const waiting = await prisma.paymentRecord.count({ where: { userId: me.id, status: 'pending' } })
//     if (waiting >= 10) throw new HttpError(429, 'You already have 10 payments waiting to be checked. Please wait until some are confirmed.')

//     const file = req.file
//     const detected = file ? detectFileType(file.buffer) : null
//     if (file && !detected) throw new HttpError(400, 'The proof must be a PDF, JPG or PNG file.')
//     const stored = file && detected ? await saveUpload('payments', `pay${me.id}`, file.buffer, detected.ext) : null

//     const user = await prisma.user.findUniqueOrThrow({ where: { id: me.id }, select: { phone: true } })

//     try {
//         await prisma.paymentRecord.create({
//             data: {
//                 kind,
//                 userId: me.id,
//                 payerName: me.fullName,
//                 payerEmail: me.email,
//                 payerPhone: user.phone,
//                 amount: body.amount,
//                 method: body.method,
//                 reference: body.reference,
//                 paidOn: new Date(`${body.paidOn}T00:00:00.000Z`),
//                 purpose,
//                 message: body.message,
//                 proofPath: stored,
//                 proofName: file ? file.originalname.slice(0, 100) : null,
//             },
//         })
//     } catch (err) {
//         if (stored) await removeUpload(stored)
//         if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
//             throw new HttpError(409, 'This transaction reference was already sent. If it is yours, please write to info@uhwf.or.tz.')
//         }
//         throw err
//     }

//     await notifyFinanceStaff('New payment to confirm', `${me.fullName}: TZS ${body.amount.toLocaleString('en-US')} (${purpose})`)
//     res.status(201).json({ message: 'Your payment details were sent. Staff will check them and confirm.' })
// })

// router.get('/mine', async (req, res) => {
//     const rows = await prisma.paymentRecord.findMany({
//         where: { userId: req.user!.id },
//         orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
//         take: 100,
//         select: {
//             id: true,
//             kind: true,
//             amount: true,
//             method: true,
//             reference: true,
//             paidOn: true,
//             purpose: true,
//             status: true,
//             receiptNo: true,
//             decisionNote: true,
//             decidedAt: true,
//             createdAt: true,
//         },
//     })
//     res.json({ payments: rows.map((r) => ({ ...r, paidOn: dayText(r.paidOn), methodLabel: methodLabel(r.method) })) })
// })

// // The receipt of a payment that was confirmed
// router.get('/:id/receipt', async (req, res) => {
//     const r = await prisma.paymentRecord.findFirst({
//         where: { id: idSchema.parse(req.params.id), userId: req.user!.id, status: 'confirmed' },
//         select: { receiptNo: true, payerName: true, amount: true, method: true, reference: true, paidOn: true, kind: true, purpose: true, decidedAt: true },
//     })
//     if (!r) throw new HttpError(404, 'Receipt not found. Only confirmed payments have a receipt.')
//     res.json({ receipt: { ...r, paidOn: dayText(r.paidOn), methodLabel: methodLabel(r.method) } })
// })

// // The person's own proof file
// router.get('/:id/proof', async (req, res) => {
//     const r = await prisma.paymentRecord.findFirst({
//         where: { id: idSchema.parse(req.params.id), userId: req.user!.id },
//         select: { proofPath: true, proofName: true },
//     })
//     if (!r?.proofPath) throw new HttpError(404, 'No proof was attached.')

//     const file = resolveUpload(r.proofPath)
//     res.setHeader('Content-Disposition', `attachment; filename="${cleanFileName(r.proofName ?? `proof${path.extname(file)}`)}"`)
//     res.setHeader('Cache-Control', 'private, no-store')
//     res.sendFile(file, (err) => {
//         if (err && !res.headersSent) res.status(404).json({ message: 'The file is missing on the server.' })
//     })
// })

// export default router

import { Router } from 'express'
import multer from 'multer'
import path from 'node:path'
import { Prisma } from '@prisma/client'
import { z } from 'zod'
import { prisma } from '../prisma'
import { requireAuth, requireRole } from '../middleware/auth'
import { HttpError } from '../utils/httpError'
import { cleanFileName, detectFileType, removeUpload, resolveUpload, saveUpload } from '../services/files'
import { notifyFinanceStaff } from '../services/ledger'
import { methodLabel, myPaymentSchema } from '../services/paymentRules'

const router = Router()

// Members and students tell us about payments they made. Each person only ever sees their own.
router.use(requireAuth, requireRole('member', 'student'))

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024, files: 1 } })

const idSchema = z.coerce
    .number({ invalid_type_error: 'Invalid id.' })
    .int('Invalid id.')
    .positive('Invalid id.')

const dayText = (d: Date) => d.toISOString().slice(0, 10)

router.post('/', upload.single('proof'), async (req, res) => {
    const me = req.user!
    const body = myPaymentSchema.parse({
        ...req.body,
        amount: typeof req.body?.amount === 'string' ? Number(req.body.amount) : req.body?.amount,
    })

    // a member pays a membership fee, a student pays a fee. Both can also give a donation.
    const usual = me.role === 'member' ? 'membership' : 'student'
    const kind = body.kind ?? usual
    if (kind !== usual && kind !== 'donation') throw new HttpError(400, 'You cannot send that kind of payment.')
    const purpose = body.purpose || (kind === 'membership' ? 'Membership fee' : kind === 'donation' ? 'Donation' : '')
    if (kind === 'student' && purpose.length < 3) throw new HttpError(400, 'Say what the payment is for, for example "Course fee".')

    const waiting = await prisma.paymentRecord.count({ where: { userId: me.id, status: 'pending' } })
    if (waiting >= 10) throw new HttpError(429, 'You already have 10 payments waiting to be checked. Please wait until some are confirmed.')

    const file = req.file
    const detected = file ? detectFileType(file.buffer) : null
    if (file && !detected) throw new HttpError(400, 'The proof must be a PDF, JPG or PNG file.')
    const stored = file && detected ? await saveUpload('payments', `pay${me.id}`, file.buffer, detected.ext) : null

    const user = await prisma.user.findUniqueOrThrow({ where: { id: me.id }, select: { phone: true } })

    try {
        await prisma.paymentRecord.create({
            data: {
                kind,
                userId: me.id,
                payerName: me.fullName,
                payerEmail: me.email,
                payerPhone: user.phone,
                amount: body.amount,
                method: body.method,
                reference: body.reference,
                paidOn: new Date(`${body.paidOn}T00:00:00.000Z`),
                purpose,
                message: body.message,
                proofPath: stored,
                proofName: file ? file.originalname.slice(0, 100) : null,
            },
        })
    } catch (err) {
        if (stored) await removeUpload(stored)
        if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
            throw new HttpError(409, 'This transaction reference was already sent. If it is yours, please write to info@uhwf.or.tz.')
        }
        throw err
    }

    await notifyFinanceStaff(kind === 'donation' ? 'New donation to confirm' : 'New payment to confirm', `${me.fullName}: TZS ${body.amount.toLocaleString('en-US')} (${purpose})`)
    res.status(201).json({
        message: kind === 'donation' ? 'Thank you for your gift. Staff will check the payment and confirm it.' : 'Your payment details were sent. Staff will check them and confirm.',
    })
})

router.get('/mine', async (req, res) => {
    const rows = await prisma.paymentRecord.findMany({
        where: { userId: req.user!.id },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: 100,
        select: {
            id: true,
            kind: true,
            amount: true,
            method: true,
            reference: true,
            paidOn: true,
            purpose: true,
            status: true,
            receiptNo: true,
            decisionNote: true,
            decidedAt: true,
            createdAt: true,
        },
    })
    res.json({ payments: rows.map((r) => ({ ...r, paidOn: dayText(r.paidOn), methodLabel: methodLabel(r.method) })) })
})

// The receipt of a payment that was confirmed
router.get('/:id/receipt', async (req, res) => {
    const r = await prisma.paymentRecord.findFirst({
        where: { id: idSchema.parse(req.params.id), userId: req.user!.id, status: 'confirmed' },
        select: { receiptNo: true, payerName: true, amount: true, method: true, reference: true, paidOn: true, kind: true, purpose: true, decidedAt: true },
    })
    if (!r) throw new HttpError(404, 'Receipt not found. Only confirmed payments have a receipt.')
    res.json({ receipt: { ...r, paidOn: dayText(r.paidOn), methodLabel: methodLabel(r.method) } })
})

// The person's own proof file
router.get('/:id/proof', async (req, res) => {
    const r = await prisma.paymentRecord.findFirst({
        where: { id: idSchema.parse(req.params.id), userId: req.user!.id },
        select: { proofPath: true, proofName: true },
    })
    if (!r?.proofPath) throw new HttpError(404, 'No proof was attached.')

    const file = resolveUpload(r.proofPath)
    res.setHeader('Content-Disposition', `attachment; filename="${cleanFileName(r.proofName ?? `proof${path.extname(file)}`)}"`)
    res.setHeader('Cache-Control', 'private, no-store')
    res.sendFile(file, (err) => {
        if (err && !res.headersSent) res.status(404).json({ message: 'The file is missing on the server.' })
    })
})

export default router
