import type { Prisma } from '@prisma/client'
import { prisma } from '../prisma'
import { isMailConfigured, sendMail } from './mailer'
import { methodLabel, renewedUntil } from './paymentRules'

// Shared work for payments and donations.

// The next receipt number of the year. One atomic statement, so two staff members confirming at the same
// moment never get the same number. If the confirmation fails, the transaction rolls the number back.
export async function nextReceiptSeq(tx: Prisma.TransactionClient, year: number) {
    const key = `receiptseq.${year}`
    const rows = await tx.$queryRaw<{ value: string }[]>`
    INSERT INTO settings ("key", "value", "updatedAt")
    VALUES (${key}, '1', now())
    ON CONFLICT ("key") DO UPDATE
      SET "value" = ((settings."value")::int + 1)::text, "updatedAt" = now()
    RETURNING "value"`
    return Number(rows[0].value)
}

// A confirmed membership payment adds a year to the membership
export async function renewMembership(tx: Prisma.TransactionClient, userId: number) {
    const member = await tx.memberProfile.findUnique({ where: { userId }, select: { validUntil: true } })
    if (!member) return null
    const until = renewedUntil(member.validUntil)
    await tx.memberProfile.update({ where: { userId }, data: { validUntil: until } })
    return until
}

// Tell the staff who manage payments (administrators and employees)
export async function notifyFinanceStaff(title: string, body: string, exceptUserId?: number) {
    const staff = await prisma.user.findMany({
        where: { role: { in: ['admin', 'employee'] }, status: 'active', ...(exceptUserId && { id: { not: exceptUserId } }) },
        select: { id: true, role: true },
    })
    if (staff.length === 0) return
    await prisma.notification.createMany({
        data: staff.map((u) => ({ userId: u.id, type: 'payment', title, body, linkUrl: u.role === 'admin' ? '/admin/payments' : '/employee/payments' })),
    })
}

const escapeHtml = (v: string) =>
    v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;')

const tzs = (n: number) => `TZS ${n.toLocaleString('en-US')}`

const kindText = { donation: 'donation', membership: 'membership payment', student: 'payment' } as const

export function receiptEmail(d: { name: string; receiptNo: string; amount: number; method: string; reference: string; paidOn: string; kind: keyof typeof kindText }) {
    const text = `Dear ${d.name},

Thank you. We have confirmed your ${kindText[d.kind]}.

Receipt number: ${d.receiptNo}
Amount: ${tzs(d.amount)}
Paid by: ${methodLabel(d.method)}
Transaction reference: ${d.reference}
Date: ${d.paidOn}

Please keep this email as your receipt.

UHWF Tanzania
Automated notification - please do not reply.`

    const html = `<div style="font-family:Arial,sans-serif;max-width:480px;margin:0 auto;color:#1f2d1f">
<h2 style="color:#0b3d1e">Thank you</h2>
<p>Dear ${escapeHtml(d.name)},</p>
<p>We have confirmed your ${kindText[d.kind]}.</p>
<table style="width:100%;border-collapse:collapse;background:#f0f7f1;margin:14px 0">
<tr><td style="padding:8px 14px;color:#555">Receipt number</td><td style="padding:8px 14px"><strong>${escapeHtml(d.receiptNo)}</strong></td></tr>
<tr><td style="padding:8px 14px;color:#555">Amount</td><td style="padding:8px 14px"><strong>${escapeHtml(tzs(d.amount))}</strong></td></tr>
<tr><td style="padding:8px 14px;color:#555">Paid by</td><td style="padding:8px 14px">${escapeHtml(methodLabel(d.method))}</td></tr>
<tr><td style="padding:8px 14px;color:#555">Reference</td><td style="padding:8px 14px">${escapeHtml(d.reference)}</td></tr>
<tr><td style="padding:8px 14px;color:#555">Date</td><td style="padding:8px 14px">${escapeHtml(d.paidOn)}</td></tr>
</table>
<p style="font-size:13px;color:#555">Please keep this email as your receipt.</p>
<p style="font-size:13px;color:#555">UHWF Tanzania<br>Automated notification - please do not reply.</p></div>`
    return { subject: `Your UHWF receipt ${d.receiptNo}`, text, html }
}

export function rejectionEmail(d: { name: string; amount: number; reference: string; note: string }) {
    const text = `Dear ${d.name},

We could not confirm your payment of ${tzs(d.amount)} (reference ${d.reference}).
${d.note ? `\nReason: ${d.note}\n` : ''}
If you think this is a mistake, please write to info@uhwf.or.tz and include your transaction reference.

UHWF Tanzania
Automated notification - please do not reply.`

    const html = `<div style="font-family:Arial,sans-serif;max-width:480px;margin:0 auto;color:#1f2d1f">
<h2 style="color:#0b3d1e">We could not confirm your payment</h2>
<p>Dear ${escapeHtml(d.name)},</p>
<p>We could not confirm your payment of <strong>${escapeHtml(tzs(d.amount))}</strong> (reference ${escapeHtml(d.reference)}).</p>
${d.note ? `<p style="background:#fff7e0;padding:10px 14px;border-radius:8px">Reason: ${escapeHtml(d.note)}</p>` : ''}
<p>If you think this is a mistake, please write to <a href="mailto:info@uhwf.or.tz">info@uhwf.or.tz</a> and include your transaction reference.</p>
<p style="font-size:13px;color:#555">UHWF Tanzania<br>Automated notification - please do not reply.</p></div>`
    return { subject: 'We could not confirm your UHWF payment', text, html }
}

// An email goes out in the background. If it fails, the decision still stands, and the failure is written to the system log.
export function sendQuietly(to: string | null, message: { subject: string; text: string; html: string }, label: string) {
    if (!to || !isMailConfigured()) return
    void sendMail({ to, ...message }).catch(async (err: unknown) => {
        const reason = err instanceof Error ? err.message.slice(0, 200) : 'unknown error'
        await prisma.activityLog.create({ data: { level: 'error', message: `${label} email could not be sent to ${to}: ${reason}` } }).catch(() => undefined)
    })
}
