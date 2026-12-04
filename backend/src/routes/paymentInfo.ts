import { Router } from 'express'
import { prisma } from '../prisma'

const router = Router()

export const INSTRUCTIONS_KEY = 'payments.instructions'

export const DEFAULT_INSTRUCTIONS =
    'The payment details are not set yet. Please write to info@uhwf.or.tz and we will send you the account or mobile money number.'

// How to pay UHWF (the mobile money numbers and the bank account). Open to everyone, because the Donate page needs it.
// Staff change it under Payments, in one place, and every page shows the same text.
router.get('/', async (_req, res) => {
    const row = await prisma.setting.findUnique({ where: { key: INSTRUCTIONS_KEY } })
    res.json({ instructions: row?.value.trim() ? row.value : DEFAULT_INSTRUCTIONS })
})

export default router
