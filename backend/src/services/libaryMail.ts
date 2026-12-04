import { env } from '../config'
import type { DocKind } from './libraryRules'

// The emails of the library: what the author reads at every step, and what the reviewers read when a document waits for them.
// Nothing here touches the database, so it can be tested alone.

const kindName: Record<DocKind, string> = { research: 'research', dataset: 'dataset', report: 'report' }

const escapeHtml = (v: string) =>
    v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;')

// A title as one clean line, safe to put in a subject
const oneLine = (v: string) => v.replace(/\s+/g, ' ').trim().slice(0, 120)

// The page of the document inside the person's own dashboard
export const documentLink = (role: string, docId: number) => `${env.CLIENT_ORIGIN.replace(/\/$/, '')}/${role}/library?doc=${docId}`

export type MailKind = 'received' | 'new_version' | 'start_review' | 'request_changes' | 'approve' | 'reject' | 'needs_review' | 'new_version_needs_review'

export type MailData = {
    kind: MailKind
    docKind: DocKind
    title: string
    to: { name: string; role: string }
    docId: number
    comment?: string // what the reviewer wrote
    authorName?: string // for the reviewers: who handed it in
}

type Piece = { subject: string; lead: string; next: string; button: string; accent: string }

function piece(d: MailData): Piece {
    const what = kindName[d.docKind]
    const title = oneLine(d.title)
    switch (d.kind) {
        case 'received':
            return {
                subject: `We received your ${what}: ${title}`,
                lead: `We received your ${what} "${title}".`,
                next: 'ICT and the administrators will review it. We will email you at every step: when the review starts, if changes are needed, and when it is approved.',
                button: 'View your document',
                accent: '#0b3d1e',
            }
        case 'new_version':
            return {
                subject: `Your new version of "${title}" was received`,
                lead: `We received the new version of your ${what} "${title}".`,
                next: 'The reviewers were told. We will email you again when they answer.',
                button: 'View your document',
                accent: '#0b3d1e',
            }
        case 'start_review':
            return {
                subject: `Your ${what} "${title}" is now in review`,
                lead: `A reviewer started reading your ${what} "${title}".`,
                next: 'You do not need to do anything now. We will email you when the reviewer has decided.',
                button: 'View your document',
                accent: '#6b21a8',
            }
        case 'request_changes':
            return {
                subject: `Changes are needed on your ${what} "${title}"`,
                lead: `A reviewer read your ${what} "${title}" and asked for changes.`,
                next: 'Please make the changes, then hand in a new version. It goes back to the reviewers, and you get an email again.',
                button: 'Read the comment and hand in a new version',
                accent: '#b45309',
            }
        case 'approve':
            return {
                subject: `Your ${what} "${title}" was approved`,
                lead: `Good news: your ${what} "${title}" was approved.`,
                next: 'It is now in the library, and everybody who uses the portal can read it. Thank you for sharing your work.',
                button: 'View it in the library',
                accent: '#166534',
            }
        case 'reject':
            return {
                subject: `Your ${what} "${title}" was not accepted`,
                lead: `Your ${what} "${title}" was not accepted.`,
                next: 'The reason is below. If you think this is a mistake, please write to info@uhwf.or.tz.',
                button: 'View your document',
                accent: '#b91c1c',
            }
        case 'needs_review':
            return {
                subject: `A ${what} needs review: ${title}`,
                lead: `${d.authorName ?? 'A user'} handed in a ${what}: "${title}".`,
                next: 'Please open it and review it. You can start the review, ask for changes, approve it, or reject it.',
                button: 'Review the document',
                accent: '#0b3d1e',
            }
        case 'new_version_needs_review':
            return {
                subject: `A new version needs review: ${title}`,
                lead: `${d.authorName ?? 'The author'} handed in a new version of the ${what} "${title}".`,
                next: 'Please open it and continue the review.',
                button: 'Review the document',
                accent: '#0b3d1e',
            }
    }
}

export function libraryEmail(d: MailData) {
    const p = piece(d)
    const first = d.to.name.split(' ')[0] || d.to.name
    const link = documentLink(d.to.role, d.docId)
    const comment = d.comment?.trim()

    const text = `Dear ${first},

${p.lead}
${comment ? `\nThe reviewer wrote:\n${comment}\n` : ''}
${p.next}

${p.button}: ${link}

UHWF Tanzania
Automated notification - please do not reply.`

    const html = `<div style="font-family:Arial,sans-serif;max-width:520px;margin:0 auto;color:#1f2d1f">
<h2 style="color:${p.accent};margin-bottom:4px">UHWF Tanzania</h2>
<p>Dear ${escapeHtml(first)},</p>
<p style="font-size:16px"><strong>${escapeHtml(p.lead)}</strong></p>
${comment ? `<p style="background:#f0f7f1;border-left:4px solid ${p.accent};padding:10px 14px;white-space:pre-line"><span style="color:#555;font-size:12px">The reviewer wrote:</span><br>${escapeHtml(comment)}</p>` : ''}
<p>${escapeHtml(p.next)}</p>
<p><a href="${escapeHtml(link)}" style="display:inline-block;background:#f5b800;color:#0b3d1e;padding:12px 22px;border-radius:8px;text-decoration:none;font-weight:bold">${escapeHtml(p.button)}</a></p>
<p style="font-size:12px;color:#777">If the button does not work, copy this address into your browser:<br>${escapeHtml(link)}</p>
<p style="font-size:13px;color:#555">UHWF Tanzania<br>Automated notification - please do not reply.</p></div>`

    return { subject: p.subject, text, html }
}
