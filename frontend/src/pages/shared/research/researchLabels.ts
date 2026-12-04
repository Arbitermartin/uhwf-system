import type { ResearchStatus } from '../../../services/research'

export const statusLabel: Record<ResearchStatus, string> = {
    draft: 'Draft',
    submitted: 'Submitted',
    in_review: 'In review',
    changes_needed: 'Changes needed',
    scored: 'Scored',
    implementation: 'Implementation',
    completed: 'Completed',
}

export const statusTag: Record<ResearchStatus, string> = {
    draft: 'bg-gray-100 text-gray-600',
    submitted: 'bg-amber-100 text-amber-900',
    in_review: 'bg-sky-100 text-sky-900',
    changes_needed: 'bg-red-100 text-red-800',
    scored: 'bg-green-100 text-green-800',
    implementation: 'bg-violet-100 text-violet-800',
    completed: 'bg-green-900 text-white',
}

export const roleName: Record<string, string> = {
    student: 'Student',
    lecturer: 'Lecturer',
    ict: 'ICT',
    admin: 'Administrator',
}

const TZ = 'Africa/Dar_es_Salaam'

export const fmtDate = (iso: string) =>
    new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: TZ })

export const fmtDateTime = (iso: string) =>
    new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: TZ })

export const fmtSize = (n: number) => {
    if (n >= 1024 ** 3) return `${(n / 1024 ** 3).toFixed(2)} GB`
    if (n >= 1024 ** 2) return `${(n / 1024 ** 2).toFixed(1)} MB`
    if (n >= 1024) return `${Math.round(n / 1024)} KB`
    return `${n} B`
}