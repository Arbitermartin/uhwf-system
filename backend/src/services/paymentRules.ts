// import { z } from 'zod'
// import { dayToDate, isRealDay, todayInTanzania } from './lecturerRules'
// import { membershipEnd } from './members'

// // Rules for payments and donations. Nothing here touches the database, so it can be tested alone.

// export const PAYMENT_METHODS = [
//     { value: 'mpesa', label: 'M-Pesa' },
//     { value: 'tigopesa', label: 'Tigo Pesa (Mixx by Yas)' },
//     { value: 'airtelmoney', label: 'Airtel Money' },
//     { value: 'halopesa', label: 'HaloPesa' },
//     { value: 'bank', label: 'Bank transfer' },
//     { value: 'cash', label: 'Cash' },
//     { value: 'other', label: 'Other' },
// ] as const
// export const METHOD_VALUES = PAYMENT_METHODS.map((m) => m.value) as [string, ...string[]]

// export const MIN_AMOUNT = 1000
// export const MAX_AMOUNT = 1_000_000_000

// // Staff who manage payments: administrators, and employees
// export const FINANCE_ROLES = ['admin', 'employee'] as const
// export const canManagePayments = (role: string) => (FINANCE_ROLES as readonly string[]).includes(role)

// // A transaction reference as one clean piece of text: no spaces, capital letters.
// // "ab 12 cd" and "AB12CD" are the same payment, so they cannot both be submitted.
// export const normalizeReference = (v: string) => v.replace(/\s+/g, '').toUpperCase()
// const REFERENCE = /^[A-Z0-9][A-Z0-9\-_/.]{2,39}$/

// const referenceField = z
//     .string()
//     .transform(normalizeReference)
//     .refine((v) => REFERENCE.test(v), 'Enter the transaction reference exactly as on your receipt or message (3 to 40 letters and numbers).')

// const amountField = z
//     .number({ invalid_type_error: 'Enter the amount as a number.' })
//     .int('Use a whole number of shillings.')
//     .min(MIN_AMOUNT, `The smallest amount is TZS ${MIN_AMOUNT.toLocaleString('en-US')}.`)
//     .max(MAX_AMOUNT, 'That amount is too large.')

// const methodField = z.enum(METHOD_VALUES, { errorMap: () => ({ message: 'Choose how you paid.' }) })

// // The day of the payment: a real day, not in the future, not more than a year back
// const paidOnField = z.string().superRefine((v, ctx) => {
//     const today = todayInTanzania()
//     if (!isRealDay(v)) return ctx.addIssue({ code: 'custom', message: 'Choose the date you paid.' })
//     if (v > today) return ctx.addIssue({ code: 'custom', message: 'The payment date cannot be in the future.' })
//     if (dayToDate(v).getTime() < dayToDate(today).getTime() - 365 * 86_400_000) {
//         ctx.addIssue({ code: 'custom', message: 'That date is more than a year ago. Please contact us.' })
//     }
// })

// const phone = z
//     .string()
//     .trim()
//     .regex(/^[+\d\s-]{9,16}$/, 'Enter a valid phone number.')
//     .or(z.literal(''))
//     .transform((v) => v || null)

// const optionalText = (max: number, message: string) =>
//     z.string().trim().max(max, message).default('').transform((v) => v || null)

// // A person who gives, who has no account. They send their details after paying.
// export const donationSchema = z.object({
//     donorName: z.string().trim().min(2, 'Enter your name.').max(100, 'The name is too long.'),
//     email: z.string().trim().toLowerCase().email('Enter a valid email address.').max(254),
//     phone,
//     amount: amountField,
//     method: methodField,
//     reference: referenceField,
//     paidOn: paidOnField,
//     message: optionalText(500, 'The message is too long (500 characters at most).'),
//     anonymous: z.boolean().default(false),
//     // A hidden field that real visitors never see or fill in. Bots fill in every field.
//     website: z.string().max(200).optional(),
// })

// // A signed-in member or student who tells us they paid
// export const myPaymentSchema = z.object({
//     amount: amountField,
//     method: methodField,
//     reference: referenceField,
//     paidOn: paidOnField,
//     purpose: z.string().trim().max(100, 'That is too long.').default(''),
//     message: optionalText(500, 'The message is too long (500 characters at most).'),
// })

// // Staff record a payment they received themselves (cash, or a bank transfer): it is checked already
// export const recordSchema = z.object({
//     kind: z.enum(['donation', 'membership', 'student']),
//     payerName: z.string().trim().min(2, 'Enter the name of the person who paid.').max(100),
//     payerEmail: z
//         .string()
//         .trim()
//         .toLowerCase()
//         .max(254)
//         .refine((v) => v === '' || /^\S+@\S+\.\S+$/.test(v), 'Enter a valid email address, or leave it empty.')
//         .transform((v) => v || null),
//     payerPhone: phone,
//     amount: amountField,
//     method: methodField,
//     reference: referenceField,
//     paidOn: paidOnField,
//     purpose: z.string().trim().max(100).default(''),
//     message: optionalText(500, 'The note is too long (500 characters at most).'),
//     // the member number (UHWF-M-0001) or the student registration number, when the payer has an account
//     accountRef: z.string().trim().max(40).default(''),
// })

// export const decisionSchema = z.object({
//     decision: z.enum(['confirm', 'reject']),
//     note: z.string().trim().max(300, 'The note is too long.').default(''),
// })

// // Returns a message when this person may NOT decide this payment, or null when they may.
// export function whyCannotDecide(decider: { id: number }, payment: { status: string; userId: number | null }): string | null {
//     if (payment.status !== 'pending') return `This payment was already ${payment.status}.`
//     if (payment.userId !== null && payment.userId === decider.id) return 'You cannot confirm your own payment. Another staff member must.'
//     return null
// }

// // UHWF-R-2026-0001
// export const receiptNumber = (year: number, n: number) => `UHWF-R-${year}-${String(n).padStart(4, '0')}`

// // A membership paid for adds a year. If it still has time left, the year is added after that time, so nothing is lost.
// export function renewedUntil(validUntil: Date, now: Date = new Date()) {
//     return membershipEnd(validUntil > now ? validUntil : now)
// }

// // A cell that starts with = + - or @ would be run as a formula by Excel, so it gets a ' in front.
// export const csvCell = (v: string) => `"${(/^[=+\-@\t\r]/.test(v) ? `'${v}` : v).replace(/"/g, '""')}"`

// // "2026-11" for a moment in time, in Tanzania time (UTC+3)
// export const monthKey = (d: Date) => new Date(d.getTime() + 3 * 3600_000).toISOString().slice(0, 7)

// // Every month from the first day to the last, as "2026-01", "2026-02", ... (also the months without any payment)
// export function monthsBetween(from: string, to: string): string[] {
//     const months: string[] = []
//     for (let t = dayToDate(`${from.slice(0, 7)}-01`); t <= dayToDate(to); t = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 1))) {
//         months.push(t.toISOString().slice(0, 7))
//     }
//     return months
// }

// export const methodLabel = (value: string) => PAYMENT_METHODS.find((m) => m.value === value)?.label ?? value

import { z } from 'zod'
import { dayToDate, isRealDay, todayInTanzania } from './lecturerRules'
import { membershipEnd } from './members'

// Rules for payments and donations. Nothing here touches the database, so it can be tested alone.

export const PAYMENT_METHODS = [
    { value: 'mpesa', label: 'M-Pesa' },
    { value: 'tigopesa', label: 'Tigo Pesa (Mixx by Yas)' },
    { value: 'airtelmoney', label: 'Airtel Money' },
    { value: 'halopesa', label: 'HaloPesa' },
    { value: 'bank', label: 'Bank transfer' },
    { value: 'cash', label: 'Cash' },
    { value: 'other', label: 'Other' },
] as const
export const METHOD_VALUES = PAYMENT_METHODS.map((m) => m.value) as [string, ...string[]]

export const MIN_AMOUNT = 1000
export const MAX_AMOUNT = 1_000_000_000

// Staff who manage payments: administrators, and employees
export const FINANCE_ROLES = ['admin', 'employee'] as const
export const canManagePayments = (role: string) => (FINANCE_ROLES as readonly string[]).includes(role)

// A transaction reference as one clean piece of text: no spaces, capital letters.
// "ab 12 cd" and "AB12CD" are the same payment, so they cannot both be submitted.
export const normalizeReference = (v: string) => v.replace(/\s+/g, '').toUpperCase()
const REFERENCE = /^[A-Z0-9][A-Z0-9\-_/.]{2,39}$/

const referenceField = z
    .string()
    .transform(normalizeReference)
    .refine((v) => REFERENCE.test(v), 'Enter the transaction reference exactly as on your receipt or message (3 to 40 letters and numbers).')

const amountField = z
    .number({ invalid_type_error: 'Enter the amount as a number.' })
    .int('Use a whole number of shillings.')
    .min(MIN_AMOUNT, `The smallest amount is TZS ${MIN_AMOUNT.toLocaleString('en-US')}.`)
    .max(MAX_AMOUNT, 'That amount is too large.')

const methodField = z.enum(METHOD_VALUES, { errorMap: () => ({ message: 'Choose how you paid.' }) })

// The day of the payment: a real day, not in the future, not more than a year back
const paidOnField = z.string().superRefine((v, ctx) => {
    const today = todayInTanzania()
    if (!isRealDay(v)) return ctx.addIssue({ code: 'custom', message: 'Choose the date you paid.' })
    if (v > today) return ctx.addIssue({ code: 'custom', message: 'The payment date cannot be in the future.' })
    if (dayToDate(v).getTime() < dayToDate(today).getTime() - 365 * 86_400_000) {
        ctx.addIssue({ code: 'custom', message: 'That date is more than a year ago. Please contact us.' })
    }
})

const phone = z
    .string()
    .trim()
    .regex(/^[+\d\s-]{9,16}$/, 'Enter a valid phone number.')
    .or(z.literal(''))
    .transform((v) => v || null)

const optionalText = (max: number, message: string) =>
    z.string().trim().max(max, message).default('').transform((v) => v || null)

// A person who gives, who has no account. They send their details after paying.
export const donationSchema = z.object({
    donorName: z.string().trim().min(2, 'Enter your name.').max(100, 'The name is too long.'),
    email: z.string().trim().toLowerCase().email('Enter a valid email address.').max(254),
    phone,
    amount: amountField,
    method: methodField,
    reference: referenceField,
    paidOn: paidOnField,
    message: optionalText(500, 'The message is too long (500 characters at most).'),
    anonymous: z.boolean().default(false),
    // A hidden field that real visitors never see or fill in. Bots fill in every field.
    website: z.string().max(200).optional(),
})

// A signed-in member or student who tells us they paid
export const myPaymentSchema = z.object({
    // left out = the usual payment of this person (a member's membership fee, a student's fee). "donation" = a gift.
    kind: z.enum(['membership', 'student', 'donation']).optional(),
    amount: amountField,
    method: methodField,
    reference: referenceField,
    paidOn: paidOnField,
    purpose: z.string().trim().max(100, 'That is too long.').default(''),
    message: optionalText(500, 'The message is too long (500 characters at most).'),
})

// Staff record a payment they received themselves (cash, or a bank transfer): it is checked already
export const recordSchema = z.object({
    kind: z.enum(['donation', 'membership', 'student']),
    payerName: z.string().trim().min(2, 'Enter the name of the person who paid.').max(100),
    payerEmail: z
        .string()
        .trim()
        .toLowerCase()
        .max(254)
        .refine((v) => v === '' || /^\S+@\S+\.\S+$/.test(v), 'Enter a valid email address, or leave it empty.')
        .transform((v) => v || null),
    payerPhone: phone,
    amount: amountField,
    method: methodField,
    reference: referenceField,
    paidOn: paidOnField,
    purpose: z.string().trim().max(100).default(''),
    message: optionalText(500, 'The note is too long (500 characters at most).'),
    // the member number (UHWF-M-0001) or the student registration number, when the payer has an account
    accountRef: z.string().trim().max(40).default(''),
})

export const decisionSchema = z.object({
    decision: z.enum(['confirm', 'reject']),
    note: z.string().trim().max(300, 'The note is too long.').default(''),
})

// Returns a message when this person may NOT decide this payment, or null when they may.
export function whyCannotDecide(decider: { id: number }, payment: { status: string; userId: number | null }): string | null {
    if (payment.status !== 'pending') return `This payment was already ${payment.status}.`
    if (payment.userId !== null && payment.userId === decider.id) return 'You cannot confirm your own payment. Another staff member must.'
    return null
}

// UHWF-R-2026-0001
export const receiptNumber = (year: number, n: number) => `UHWF-R-${year}-${String(n).padStart(4, '0')}`

// A membership paid for adds a year. If it still has time left, the year is added after that time, so nothing is lost.
export function renewedUntil(validUntil: Date, now: Date = new Date()) {
    return membershipEnd(validUntil > now ? validUntil : now)
}

// A cell that starts with = + - or @ would be run as a formula by Excel, so it gets a ' in front.
export const csvCell = (v: string) => `"${(/^[=+\-@\t\r]/.test(v) ? `'${v}` : v).replace(/"/g, '""')}"`

// "2026-11" for a moment in time, in Tanzania time (UTC+3)
export const monthKey = (d: Date) => new Date(d.getTime() + 3 * 3600_000).toISOString().slice(0, 7)

// Every month from the first day to the last, as "2026-01", "2026-02", ... (also the months without any payment)
export function monthsBetween(from: string, to: string): string[] {
    const months: string[] = []
    for (let t = dayToDate(`${from.slice(0, 7)}-01`); t <= dayToDate(to); t = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 1))) {
        months.push(t.toISOString().slice(0, 7))
    }
    return months
}

export const methodLabel = (value: string) => PAYMENT_METHODS.find((m) => m.value === value)?.label ?? value
