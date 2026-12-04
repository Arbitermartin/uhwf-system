import { z } from 'zod'

// Rules for the library: who may do what with a document, and how a document moves from stage to stage.
// Nothing here touches the database, so it can be tested alone.

export const DOC_KINDS = ['research', 'dataset', 'report'] as const
export type DocKind = (typeof DOC_KINDS)[number]

export const DOC_STAGES = ['submitted', 'in_review', 'changes_requested', 'approved', 'rejected'] as const
export type DocStage = (typeof DOC_STAGES)[number]

// ICT and administrators review. Everybody who can sign in may hand in a document.
export const DOC_REVIEWERS = ['ict', 'admin'] as const
export const isDocReviewer = (role: string) => (DOC_REVIEWERS as readonly string[]).includes(role)

// Who may open a document: the author, the reviewers, and everybody once it is approved
export const canSeeDocument = (viewer: { id: number; role: string }, doc: { authorId: number; stage: DocStage }) =>
    viewer.id === doc.authorId || isDocReviewer(viewer.role) || doc.stage === 'approved'

// The person who handed a document in never reviews it, even if they are an administrator
export function whyCannotReview(viewer: { id: number; role: string }, authorId: number): string | null {
    if (!isDocReviewer(viewer.role)) return 'Only ICT and administrators review documents.'
    if (viewer.id === authorId) return 'You cannot review your own document. Another reviewer must.'
    return null
}

export type ReviewDecision = 'start_review' | 'request_changes' | 'approve' | 'reject' | 'comment'
export type ReviewOutcome = { ok: true; stage: DocStage } | { ok: false; message: string }

// Where a document goes when a reviewer decides
export function reviewOutcome(decision: ReviewDecision, stage: DocStage): ReviewOutcome {
    if (decision === 'comment') return { ok: true, stage }
    if (stage === 'approved') return { ok: false, message: 'This document is already approved.' }
    if (stage === 'rejected') return { ok: false, message: 'This document was rejected, so it is closed.' }
    if (stage === 'changes_requested') {
        // waiting for the author. Only a rejection is still possible.
        return decision === 'reject'
            ? { ok: true, stage: 'rejected' }
            : { ok: false, message: 'The author is making the changes you asked for. Wait for a new version.' }
    }
    if (decision === 'start_review') return stage === 'submitted' ? { ok: true, stage: 'in_review' } : { ok: false, message: 'This document is already in review.' }
    if (decision === 'request_changes') return { ok: true, stage: 'changes_requested' }
    if (decision === 'approve') return { ok: true, stage: 'approved' }
    return { ok: true, stage: 'rejected' }
}

// Asking for changes and rejecting need an explanation, so the author knows what to do
export function reviewComment(decision: ReviewDecision, comment: string): string | null {
    if ((decision === 'request_changes' || decision === 'reject') && comment.trim().length < 5) {
        return 'Tell the author why (at least 5 characters).'
    }
    if (decision === 'comment' && comment.trim().length < 3) return 'Write a comment first.'
    return null
}

// The author may hand in a newer version while the document waits for the reviewer, or after changes were asked for.
// While a reviewer is reading it (in review), the file does not change under their eyes.
export const canHandInVersion = (stage: DocStage) => stage === 'submitted' || stage === 'changes_requested'

// A new version of a document that needed changes goes back to the reviewers
export const stageAfterNewVersion = (stage: DocStage): DocStage => (stage === 'changes_requested' ? 'submitted' : stage)

// The author may remove a document that is not approved and not being read right now. An administrator may remove any.
export const canDeleteDocument = (viewer: { id: number; role: string }, doc: { authorId: number; stage: DocStage }) =>
    viewer.role === 'admin' || (viewer.id === doc.authorId && doc.stage !== 'approved' && doc.stage !== 'in_review')

// The file type that belongs to each kind: research and reports are PDF or Word, datasets are CSV
export const allowedFileHint: Record<DocKind, string> = {
    research: 'a PDF or a Word (.docx) file',
    report: 'a PDF or a Word (.docx) file',
    dataset: 'a CSV file (in Excel: Save as "CSV UTF-8")',
}

export const createSchema = z.object({
    kind: z.enum(DOC_KINDS, { errorMap: () => ({ message: 'Choose what you are handing in.' }) }),
    title: z.string().trim().min(3, 'Enter a title (at least 3 characters).').max(150, 'The title is too long.'),
    summary: z.string().trim().min(20, 'Describe it in at least 20 characters.').max(2000, 'The description is too long.'),
})

export const versionNoteSchema = z.string().trim().max(500, 'The note is too long (500 characters at most).').default('')

export const reviewSchema = z.object({
    decision: z.enum(['start_review', 'request_changes', 'approve', 'reject', 'comment']),
    comment: z.string().trim().max(2000, 'The comment is too long.').default(''),
})
