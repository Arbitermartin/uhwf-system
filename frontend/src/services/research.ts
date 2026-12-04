import { api } from './api'

export type ResearchStatus = 'draft' | 'submitted' | 'in_review' | 'changes_needed' | 'scored' | 'implementation' | 'completed'

export type TopicRow = {
    id: number
    title: string
    description: string
    course: { code: string; title: string } | null
    deadline: string | null
    maxScore: number
    open: boolean
    createdBy: string
    researchCount: number
    taken: number | null
    canManage: boolean
}
export type TopicInput = { title: string; description: string; courseId: string; deadline: string; maxScore: number }

export type ResearchRow = {
    id: number
    title: string
    status: ResearchStatus
    student: string
    supervisor: string | null
    topic: string | null
    finalScore: number | null
    maxScore: number
    versions: number
    updatedAt: string
}

export type VersionInfo = {
    id: number
    number: number
    note: string | null
    createdAt: string
    report: { name: string } | null
    dataset: { name: string; size: number; sha256: string; note: string | null } | null
}
export type FeedbackInfo = {
    id: number
    body: string
    decision: 'changes_needed' | 'accepted' | null
    createdAt: string
    version: number | null
    author: { name: string; role: string }
}
export type UpdateInfo = { id: number; body: string; progress: number; createdAt: string; author: { name: string; role: string } }

export type ResearchDetailData = {
    id: number
    title: string
    abstract: string
    status: ResearchStatus
    finalScore: number | null
    maxScore: number
    scoredAt: string | null
    scoredBy: string | null
    createdAt: string
    updatedAt: string
    topic: { id: number; title: string; deadline: string | null } | null
    student: { id: number; name: string; email: string; regNumber: string | null }
    supervisor: { id: number; name: string } | null
    implementation: { owner: string | null; plan: string; progress: number; startedAt: string; doneAt: string | null } | null
    versions: VersionInfo[]
    feedback: FeedbackInfo[]
    updates: UpdateInfo[]
    limits: { datasetMaxMb: number; reportMaxMb: number; datasetTypes: string[]; implementationMinPercent: number }
    can: {
        upload: boolean
        claim: boolean
        feedback: boolean
        decide: boolean
        score: boolean
        startImplementation: boolean
        updateImplementation: boolean
    }
}

type Wrapped = { research: ResearchDetailData | null }

export const listTopics = async (params: { status?: 'open' | 'closed'; page: number }) =>
    (await api.get<{ topics: TopicRow[]; total: number; page: number; pageSize: number }>('/research/topics', { params })).data

export const listCourses = async () =>
    (await api.get<{ courses: { id: number; code: string; title: string }[] }>('/research/courses')).data.courses

export const createTopic = async (d: TopicInput) => (await api.post<{ id: number }>('/research/topics', d)).data

export const toggleTopic = async (id: number) => (await api.post<{ open: boolean }>(`/research/topics/${id}/toggle`)).data

export const listResearch = async (params: { status?: ResearchStatus; search?: string; page: number }) =>
    (await api.get<{ research: ResearchRow[]; total: number; page: number; pageSize: number; counts: Record<string, number> }>('/research', { params })).data

export const startResearch = async (d: { topicId?: number; title: string; abstract: string }) =>
    (await api.post<{ id: number }>('/research', d)).data

export const getResearch = async (id: number) => (await api.get<Wrapped>(`/research/${id}`)).data.research as ResearchDetailData

export const claimResearch = async (id: number) => (await api.post<Wrapped>(`/research/${id}/claim`)).data.research as ResearchDetailData

export type VersionInput = { note: string; datasetNote: string; report: File | null; dataset: File | null; dataConsent: boolean }

export const uploadVersion = async (id: number, d: VersionInput, onProgress: (percent: number) => void) => {
    const form = new FormData()
    form.append('note', d.note)
    form.append('datasetNote', d.datasetNote)
    form.append('dataConsent', String(d.dataConsent))
    if (d.report) form.append('report', d.report)
    if (d.dataset) form.append('dataset', d.dataset)
    const r = await api.post<Wrapped>(`/research/${id}/versions`, form, {
        onUploadProgress: (e) => onProgress(e.total ? Math.round((e.loaded / e.total) * 100) : 0),
    })
    return r.data.research as ResearchDetailData
}

export const sendFeedback = async (id: number, body: string, decision: '' | 'changes_needed' | 'accepted') =>
    (await api.post<Wrapped>(`/research/${id}/feedback`, { body, decision })).data.research as ResearchDetailData

export const scoreResearch = async (id: number, score: number, comment: string) =>
    (await api.post<Wrapped>(`/research/${id}/score`, { score, comment })).data.research as ResearchDetailData

export const startImplementation = async (id: number, plan: string) =>
    (await api.post<Wrapped>(`/research/${id}/implementation/start`, { plan })).data.research as ResearchDetailData

export const addImplementationUpdate = async (id: number, body: string, progress: number) =>
    (await api.post<Wrapped>(`/research/${id}/implementation/update`, { body, progress })).data.research as ResearchDetailData

export const downloadUrl = (id: number, versionId: number, kind: 'report' | 'dataset') => `/api/research/${id}/versions/${versionId}/${kind}`