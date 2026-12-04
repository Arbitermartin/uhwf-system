// import { api } from './api'

// export type PaymentKind = 'donation' | 'membership' | 'student'
// export type LedgerStatus = 'pending' | 'confirmed' | 'rejected'

// export const paymentMethods = [
//     { value: 'mpesa', label: 'M-Pesa' },
//     { value: 'tigopesa', label: 'Tigo Pesa (Mixx by Yas)' },
//     { value: 'airtelmoney', label: 'Airtel Money' },
//     { value: 'halopesa', label: 'HaloPesa' },
//     { value: 'bank', label: 'Bank transfer' },
//     { value: 'cash', label: 'Cash' },
//     { value: 'other', label: 'Other' },
// ] as const

// export const kindLabel: Record<PaymentKind, string> = { donation: 'Donation', membership: 'Membership', student: 'Student payment' }

// export const statusLabel: Record<LedgerStatus, string> = { pending: 'Waiting to be checked', confirmed: 'Confirmed', rejected: 'Not confirmed' }
// export const statusTag: Record<LedgerStatus, string> = {
//     pending: 'bg-amber-100 text-amber-900',
//     confirmed: 'bg-green-100 text-green-800',
//     rejected: 'bg-red-100 text-red-800',
// }

// export const tzs = (n: number) => `TZS ${n.toLocaleString('en-US')}`
// export const PROOF_MAX = 5 * 1024 * 1024

// export const dayLabel = (d: string) =>
//     new Date(`${d}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
// export const when = (iso: string) =>
//     new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Africa/Dar_es_Salaam' })

// /* ============================ The payer ============================ */
// export type MyPayment = {
//     id: number
//     kind: PaymentKind
//     amount: number
//     method: string
//     methodLabel: string
//     reference: string
//     paidOn: string
//     purpose: string | null
//     status: LedgerStatus
//     receiptNo: string | null
//     decisionNote: string | null
//     createdAt: string
// }

// export type Receipt = {
//     receiptNo: string | null
//     payerName: string
//     amount: number
//     method: string
//     methodLabel: string
//     reference: string
//     paidOn: string
//     kind: PaymentKind
//     purpose: string | null
//     decidedAt: string | null
// }

// // A form with an optional picture or PDF of the receipt. Everything is sent as a normal form.
// export const sendDonation = async (form: FormData) =>
//     (await api.post<{ message: string }>('/donations', form, { timeout: 60_000 })).data.message

// export const sendMyPayment = async (form: FormData) =>
//     (await api.post<{ message: string }>('/payments', form, { timeout: 60_000 })).data.message

// export const listMyPayments = async () => (await api.get<{ payments: MyPayment[] }>('/payments/mine')).data.payments
// export const getReceipt = async (id: number) => (await api.get<{ receipt: Receipt }>(`/payments/${id}/receipt`)).data.receipt

// /* ============================ Staff ============================ */
// export type StaffPayment = {
//     id: number
//     kind: PaymentKind
//     payerName: string
//     payerEmail: string | null
//     payerPhone: string | null
//     amount: number
//     method: string
//     methodLabel: string
//     reference: string
//     paidOn: string
//     purpose: string | null
//     message: string | null
//     anonymous: boolean
//     hasProof: boolean
//     proofName: string | null
//     status: LedgerStatus
//     receiptNo: string | null
//     decisionNote: string | null
//     decidedBy: string | null
//     decidedAt: string | null
//     createdAt: string
// }

// export type StaffPaymentList = {
//     payments: StaffPayment[]
//     total: number
//     page: number
//     pageSize: number
//     counts: Record<LedgerStatus, number>
//     confirmedTotal: number
// }

// export type PaymentFilters = { kind?: PaymentKind; status?: LedgerStatus; search?: string; from?: string; to?: string }

// export type Report = {
//     range: { from: string; to: string }
//     total: { amount: number; count: number }
//     byKind: { kind: PaymentKind; amount: number; count: number }[]
//     byMethod: { method: string; label: string; amount: number; count: number }[]
//     byMonth: { month: string; amount: number }[]
//     pending: { count: number; amount: number }
//     rejectedCount: number
//     applicationFees: { amount: number; count: number }
// }

// export type RecordInput = {
//     kind: PaymentKind
//     payerName: string
//     payerEmail: string
//     payerPhone: string
//     amount: number
//     method: string
//     reference: string
//     paidOn: string
//     purpose: string
//     message: string
//     accountRef: string
// }

// export const listPayments = async (params: PaymentFilters & { page: number; pageSize: number }) =>
//     (await api.get<StaffPaymentList>('/finance', { params })).data

// export const decidePayment = async (id: number, decision: 'confirm' | 'reject', note: string) =>
//     (await api.post<{ status: LedgerStatus; receiptNo: string | null }>(`/finance/${id}/decide`, { decision, note })).data

// export const recordPayment = async (data: RecordInput) => (await api.post<{ id: number; receiptNo: string }>('/finance', data)).data

// export const getReport = async (from: string, to: string) => (await api.get<Report>('/finance/report', { params: { from, to } })).data

// // Normal links: the browser opens or downloads the file, and the login cookie proves who is asking.
// export const proofLink = (id: number, download = false) => `/api/finance/${id}/proof${download ? '?download=1' : ''}`
// export const myProofLink = (id: number) => `/api/payments/${id}/proof`
// export const exportLink = (f: PaymentFilters) => {
//     const q = new URLSearchParams()
//     for (const [k, v] of Object.entries(f)) if (v) q.set(k, v)
//     const text = q.toString()
//     return `/api/finance/export${text ? `?${text}` : ''}`
// }

// /* ============================ A printable receipt ============================ */
// const esc = (v: string) => v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

// // Opens the receipt in its own window and offers to print it. Every value is escaped first.
// export const printReceipt = (r: Receipt) => {
//     const win = window.open('', '_blank', 'width=720,height=900')
//     if (!win) return false
//     const rows: [string, string][] = [
//         ['Receipt number', r.receiptNo ?? ''],
//         ['Received from', r.payerName],
//         ['Amount', tzs(r.amount)],
//         ['Paid by', r.methodLabel],
//         ['Transaction reference', r.reference],
//         ['Date of payment', dayLabel(r.paidOn)],
//         ...(r.purpose ? ([['For', r.purpose]] as [string, string][]) : []),
//     ]
//     win.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Receipt ${esc(r.receiptNo ?? '')}</title>
// <style>body{font-family:Arial,sans-serif;max-width:560px;margin:40px auto;color:#1f2d1f}h1{color:#0b3d1e;margin-bottom:0}
// p.s{margin-top:2px;color:#555}table{width:100%;border-collapse:collapse;margin-top:24px}td{padding:10px 12px;border-bottom:1px solid #ddd}
// td:first-child{color:#555;width:42%}.t td{font-size:18px;font-weight:bold}.f{margin-top:32px;font-size:13px;color:#555}</style></head><body>
// <h1>UHWF Tanzania</h1><p class="s">Universal Human-Wildlife Foundation</p><h2>Official receipt</h2>
// <table>${rows.map(([k, v], i) => `<tr class="${i === 2 ? 't' : ''}"><td>${esc(k)}</td><td>${esc(v)}</td></tr>`).join('')}</table>
// <p class="f">Thank you for your support. This receipt was issued by UHWF Tanzania after the payment was checked and confirmed.</p></body></html>`)
//     win.document.close()
//     win.focus()
//     win.print()
//     return true
// }
import { api } from './api'

export type PaymentKind = 'donation' | 'membership' | 'student'
export type LedgerStatus = 'pending' | 'confirmed' | 'rejected'

export const paymentMethods = [
    { value: 'mpesa', label: 'M-Pesa' },
    { value: 'tigopesa', label: 'Tigo Pesa (Mixx by Yas)' },
    { value: 'airtelmoney', label: 'Airtel Money' },
    { value: 'halopesa', label: 'HaloPesa' },
    { value: 'bank', label: 'Bank transfer' },
    { value: 'cash', label: 'Cash' },
    { value: 'other', label: 'Other' },
] as const

export const kindLabel: Record<PaymentKind, string> = { donation: 'Donation', membership: 'Membership', student: 'Student payment' }

export const statusLabel: Record<LedgerStatus, string> = { pending: 'Waiting to be checked', confirmed: 'Confirmed', rejected: 'Not confirmed' }
export const statusTag: Record<LedgerStatus, string> = {
    pending: 'bg-amber-100 text-amber-900',
    confirmed: 'bg-green-100 text-green-800',
    rejected: 'bg-red-100 text-red-800',
}

export const tzs = (n: number) => `TZS ${n.toLocaleString('en-US')}`
export const PROOF_MAX = 5 * 1024 * 1024

export const dayLabel = (d: string) =>
    new Date(`${d}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
export const when = (iso: string) =>
    new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Africa/Dar_es_Salaam' })

/* ============================ The payer ============================ */
export type MyPayment = {
    id: number
    kind: PaymentKind
    amount: number
    method: string
    methodLabel: string
    reference: string
    paidOn: string
    purpose: string | null
    status: LedgerStatus
    receiptNo: string | null
    decisionNote: string | null
    createdAt: string
}

export type Receipt = {
    receiptNo: string | null
    payerName: string
    amount: number
    method: string
    methodLabel: string
    reference: string
    paidOn: string
    kind: PaymentKind
    purpose: string | null
    decidedAt: string | null
}

// A form with an optional picture or PDF of the receipt. Everything is sent as a normal form.
export const sendDonation = async (form: FormData) =>
    (await api.post<{ message: string }>('/donations', form, { timeout: 60_000 })).data.message

export const sendMyPayment = async (form: FormData) =>
    (await api.post<{ message: string }>('/payments', form, { timeout: 60_000 })).data.message

export const listMyPayments = async () => (await api.get<{ payments: MyPayment[] }>('/payments/mine')).data.payments
export const getReceipt = async (id: number) => (await api.get<{ receipt: Receipt }>(`/payments/${id}/receipt`)).data.receipt

/* ============================ Staff ============================ */
export type StaffPayment = {
    id: number
    kind: PaymentKind
    payerName: string
    payerEmail: string | null
    payerPhone: string | null
    amount: number
    method: string
    methodLabel: string
    reference: string
    paidOn: string
    purpose: string | null
    message: string | null
    anonymous: boolean
    hasProof: boolean
    proofName: string | null
    status: LedgerStatus
    receiptNo: string | null
    decisionNote: string | null
    decidedBy: string | null
    decidedAt: string | null
    createdAt: string
}

export type StaffPaymentList = {
    payments: StaffPayment[]
    total: number
    page: number
    pageSize: number
    counts: Record<LedgerStatus, number>
    confirmedTotal: number
}

export type PaymentFilters = { kind?: PaymentKind; status?: LedgerStatus; search?: string; from?: string; to?: string }

export type Report = {
    range: { from: string; to: string }
    total: { amount: number; count: number }
    byKind: { kind: PaymentKind; amount: number; count: number }[]
    byMethod: { method: string; label: string; amount: number; count: number }[]
    byMonth: { month: string; amount: number }[]
    pending: { count: number; amount: number }
    rejectedCount: number
    applicationFees: { amount: number; count: number }
}

export type RecordInput = {
    kind: PaymentKind
    payerName: string
    payerEmail: string
    payerPhone: string
    amount: number
    method: string
    reference: string
    paidOn: string
    purpose: string
    message: string
    accountRef: string
}

export const listPayments = async (params: PaymentFilters & { page: number; pageSize: number }) =>
    (await api.get<StaffPaymentList>('/finance', { params })).data

export const decidePayment = async (id: number, decision: 'confirm' | 'reject', note: string) =>
    (await api.post<{ status: LedgerStatus; receiptNo: string | null }>(`/finance/${id}/decide`, { decision, note })).data

export const recordPayment = async (data: RecordInput) => (await api.post<{ id: number; receiptNo: string }>('/finance', data)).data

export const getReport = async (from: string, to: string) => (await api.get<Report>('/finance/report', { params: { from, to } })).data

// Normal links: the browser opens or downloads the file, and the login cookie proves who is asking.
export const proofLink = (id: number, download = false) => `/api/finance/${id}/proof${download ? '?download=1' : ''}`
export const myProofLink = (id: number) => `/api/payments/${id}/proof`
export const exportLink = (f: PaymentFilters) => {
    const q = new URLSearchParams()
    for (const [k, v] of Object.entries(f)) if (v) q.set(k, v)
    const text = q.toString()
    return `/api/finance/export${text ? `?${text}` : ''}`
}

/* ============================ A printable receipt ============================ */
const esc = (v: string) => v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

// Opens the receipt in its own window and offers to print it. Every value is escaped first.
export const printReceipt = (r: Receipt) => {
    const win = window.open('', '_blank', 'width=720,height=900')
    if (!win) return false
    const rows: [string, string][] = [
        ['Receipt number', r.receiptNo ?? ''],
        ['Received from', r.payerName],
        ['Amount', tzs(r.amount)],
        ['Paid by', r.methodLabel],
        ['Transaction reference', r.reference],
        ['Date of payment', dayLabel(r.paidOn)],
        ...(r.purpose ? ([['For', r.purpose]] as [string, string][]) : []),
    ]
    win.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Receipt ${esc(r.receiptNo ?? '')}</title>
<style>body{font-family:Arial,sans-serif;max-width:560px;margin:40px auto;color:#1f2d1f}h1{color:#0b3d1e;margin-bottom:0}
p.s{margin-top:2px;color:#555}table{width:100%;border-collapse:collapse;margin-top:24px}td{padding:10px 12px;border-bottom:1px solid #ddd}
td:first-child{color:#555;width:42%}.t td{font-size:18px;font-weight:bold}.f{margin-top:32px;font-size:13px;color:#555}</style></head><body>
<h1>UHWF Tanzania</h1><p class="s">Universal Human-Wildlife Foundation</p><h2>Official receipt</h2>
<table>${rows.map(([k, v], i) => `<tr class="${i === 2 ? 't' : ''}"><td>${esc(k)}</td><td>${esc(v)}</td></tr>`).join('')}</table>
<p class="f">Thank you for your support. This receipt was issued by UHWF Tanzania after the payment was checked and confirmed.</p></body></html>`)
    win.document.close()
    win.focus()
    win.print()
    return true
}

/* ============================ How to pay: the text people see ============================ */
export const getInstructions = async () => (await api.get<{ instructions: string; fallback: string }>('/finance/instructions')).data

export const saveInstructions = async (instructions: string) =>
    (await api.put<{ message: string }>('/finance/instructions', { instructions })).data.message
