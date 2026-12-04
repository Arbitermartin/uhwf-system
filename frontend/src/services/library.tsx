import { api } from './api'

export type DocKind = 'research' | 'dataset' | 'report'
export type DocStage = 'submitted' | 'in_review' | 'changes_requested' | 'approved' | 'rejected'
export type ReviewDecision = 'start_review' | 'request_changes' | 'approve' | 'reject' | 'comment'

export const kindLabel: Record<DocKind, string> = { research: 'Research', dataset: 'Dataset', report: 'Report' }
export const kindTag: Record<DocKind, string> = {
    research: 'bg-sky-100 text-sky-900',
    dataset: 'bg-purple-100 text-purple-900',
    report: 'bg-green-100 text-green-800',
}
export const kindHelp: Record<DocKind, string> = {
    research: 'A research paper or study. PDF or Word (.docx).',
    dataset: 'Data others can look at in a table and a chart. A CSV file.',
    report: 'A report on your work or a project. PDF or Word (.docx).',
}
export const fileHint: Record<DocKind, string> = {
    research: 'a PDF or Word (.docx) file',
    report: 'a PDF or Word (.docx) file',
    dataset: 'a CSV file (in Excel: Save as "CSV UTF-8")',
}

export const stageLabel: Record<DocStage, string> = {
    submitted: 'Submitted',
    in_review: 'In review',
    changes_requested: 'Changes requested',
    approved: 'Approved',
    rejected: 'Not accepted',
}
export const stageTag: Record<DocStage, string> = {
    submitted: 'bg-sky-100 text-sky-900',
    in_review: 'bg-purple-100 text-purple-900',
    changes_requested: 'bg-amber-100 text-amber-900',
    approved: 'bg-green-100 text-green-800',
    rejected: 'bg-red-100 text-red-800',
}

export const DOC_FILE_MAX = 10 * 1024 * 1024

export type DocCard = {
    id: number
    kind: DocKind
    title: string
    excerpt: string
    stage: DocStage
    author: string
    authorRole: string
    mine: boolean
    versions: number
    createdAt: string
    updatedAt: string
    approvedAt: string | null
}

export type DocList = { documents: DocCard[]; total: number; page: number; pageSize: number; counts: Record<DocStage, number> }

export type DocVersion = { id: number; fileName: string; ext: string; sizeBytes: number; note: string | null; createdAt: string }

export type DocReview = { id: number; comment: string; decision: DocStage | null; createdAt: string; reviewer: string; reviewerRole: string }

export type DocDetail = {
    id: number
    kind: DocKind
    title: string
    summary: string
    stage: DocStage
    author: { name: string; role: string }
    mine: boolean
    createdAt: string
    updatedAt: string
    approvedAt: string | null
    versions: DocVersion[]
    reviews: DocReview[]
    canReview: boolean
    canHandIn: boolean
    canDelete: boolean
}

export type DatasetData = { title: string; columns: string[]; rows: string[][]; numeric: boolean[] }

export const listDocs = async (params: { scope: 'library' | 'mine' | 'review'; kind?: DocKind; stage?: DocStage; search?: string; page: number; pageSize: number }) =>
    (await api.get<DocList>('/library', { params })).data

export const getDoc = async (id: number) => (await api.get<{ document: DocDetail }>(`/library/${id}`)).data.document

export const handInDoc = async (form: FormData) => (await api.post<{ id: number }>('/library', form, { timeout: 120_000 })).data.id

export const handInVersion = async (id: number, file: File, note: string) => {
    const form = new FormData()
    form.append('file', file)
    if (note.trim()) form.append('note', note.trim())
    await api.post(`/library/${id}/versions`, form, { timeout: 120_000 })
}

export const reviewDoc = async (id: number, decision: ReviewDecision, comment: string) =>
    (await api.post<{ stage: DocStage }>(`/library/${id}/review`, { decision, comment })).data.stage

export const deleteDoc = async (id: number) => {
    await api.delete(`/library/${id}`)
}

export const getDocData = async (id: number) => (await api.get<DatasetData>(`/library/${id}/data`)).data

// A normal link: the browser downloads the file, and the login cookie proves who is asking.
export const docFileLink = (id: number, versionId: number) => `/api/library/${id}/versions/${versionId}/file`

export const sizeText = (bytes: number) => (bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`)
export const when = (iso: string) =>
    new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Africa/Dar_es_Salaam' })
export const roleName: Record<string, string> = { admin: 'Administrator', ict: 'ICT', member: 'Member', employee: 'Employee', lecturer: 'Lecturer', student: 'Student' }
