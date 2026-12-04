import { Router } from 'express'
import multer from 'multer'
import rateLimit from 'express-rate-limit'
import { Prisma } from '@prisma/client'
import { prisma } from '../prisma'
import { HttpError } from '../utils/httpError'
import { detectFileType, removeUpload, saveUpload } from '../services/files'
import { notifyFinanceStaff } from '../services/ledger'
import { donationSchema } from '../services/paymentRules'

const router = Router()

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024, files: 1 } })

// Open to everyone, so it is limited: nobody can fill the list with hundreds of entries.
const limiter = rateLimit({
    windowMs: 60 * 60 * 1000,
    limit: 5,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { message: 'You sent several donation details already. Please try again in an hour, or email us directly.' },
})

// A donor who has paid sends the details of the payment. Staff check them against the real payment.
// It can be sent as a normal form, or with a picture or PDF of the receipt.
router.post('/', limiter, upload.single('proof'), async (req, res) => {
    const body = donationSchema.parse({
        ...req.body,
        // a form sends everything as text
        amount: typeof req.body?.amount === 'string' ? Number(req.body.amount) : req.body?.amount,
        anonymous: req.body?.anonymous === true || req.body?.anonymous === 'true',
    })
    const thanks = {
        message: 'Thank you for your gift. We will check the payment and confirm it. If you gave an email address, we will send you a receipt.',
    }

    // A bot filled the hidden field. Pretend it worked, and store nothing.
    if (body.website && body.website.trim() !== '') {
        res.status(201).json(thanks)
        return
    }

    // an optional receipt: a picture or a PDF. The real contents are checked, not the name.
    const file = req.file
    const detected = file ? detectFileType(file.buffer) : null
    if (file && !detected) throw new HttpError(400, 'The proof must be a PDF, JPG or PNG file.')

    const stored = file && detected ? await saveUpload('payments', 'donation', file.buffer, detected.ext) : null

    try {
        await prisma.paymentRecord.create({
            data: {
                kind: 'donation',
                payerName: body.donorName,
                payerEmail: body.email,
                payerPhone: body.phone,
                amount: body.amount,
                method: body.method,
                reference: body.reference,
                paidOn: new Date(`${body.paidOn}T00:00:00.000Z`),
                message: body.message,
                anonymous: body.anonymous,
                proofPath: stored,
                proofName: file ? file.originalname.slice(0, 100) : null,
            },
        })
    } catch (err) {
        if (stored) await removeUpload(stored) // never keep a file nobody points to
        if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
            // the same transaction can only be claimed once
            throw new HttpError(409, 'This transaction reference was already sent. If it is yours, please write to info@uhwf.or.tz.')
        }
        throw err
    }

    await notifyFinanceStaff('New donation to confirm', `${body.anonymous ? 'Anonymous' : body.donorName}: TZS ${body.amount.toLocaleString('en-US')}`)
    res.status(201).json(thanks)
})

export default router
