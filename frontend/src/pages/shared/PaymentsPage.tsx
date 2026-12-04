// import { useCallback, useEffect, useState } from 'react'
// import type { ChangeEvent, FormEvent } from 'react'
// import { FaPaperclip, FaPrint, FaReceipt } from 'react-icons/fa'
// import { useAuth } from '../../hooks/useAuth'
// import { getErrorMessage, getFieldErrors } from '../../services/api'
// import {
//     PROOF_MAX,
//     dayLabel,
//     getReceipt,
//     kindLabel,
//     listMyPayments,
//     paymentMethods,
//     printReceipt,
//     sendMyPayment,
//     statusLabel,
//     statusTag,
//     tzs,
// } from '../../services/finance'
// import type { MyPayment, Receipt } from '../../services/finance'
// import ModalShell from '../admin/users/ModalShell'

// type Form = { amount: string; method: string; reference: string; paidOn: string; purpose: string; message: string }
// type Errors = Partial<Record<keyof Form | 'proof', string>>

// const today = () => new Date(Date.now() + 3 * 3600_000).toISOString().slice(0, 10)
// const inputBase = 'w-full rounded-lg border bg-white px-3 py-2 text-sm text-gray-900 outline-none focus:ring-2 focus:ring-green-500'

// const ReceiptModal = ({ receipt, onClose }: { receipt: Receipt; onClose: () => void }) => (
//     <ModalShell title="Receipt" subtitle={receipt.receiptNo ?? undefined} onClose={onClose}>
//         <dl className="space-y-2 rounded-lg bg-green-50 p-4 text-sm">
//             {(
//                 [
//                     ['Received from', receipt.payerName],
//                     ['Amount', tzs(receipt.amount)],
//                     ['Paid by', receipt.methodLabel],
//                     ['Reference', receipt.reference],
//                     ['Date of payment', dayLabel(receipt.paidOn)],
//                     ...(receipt.purpose ? [['For', receipt.purpose]] : []),
//                 ] as [string, string][]
//             ).map(([k, v]) => (
//                 <div key={k} className="flex justify-between gap-3">
//                     <dt className="text-gray-500">{k}</dt>
//                     <dd className="break-all text-right font-medium text-green-950">{v}</dd>
//                 </div>
//             ))}
//         </dl>
//         <div className="mt-5 flex justify-end gap-3">
//             <button type="button" onClick={onClose} className="rounded-lg border border-gray-200 px-5 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50">
//                 Close
//             </button>
//             <button
//                 type="button"
//                 onClick={() => printReceipt(receipt)}
//                 className="inline-flex items-center gap-2 rounded-lg bg-amber-400 px-5 py-2 text-sm font-semibold text-green-950 hover:bg-amber-300"
//             >
//                 <FaPrint className="h-3.5 w-3.5" /> Print
//             </button>
//         </div>
//     </ModalShell>
// )

// // For members (membership payments) and students (course fees and other payments): tell us what you paid,
// // and follow it until staff confirm it. A confirmed payment has a receipt.
// const PaymentsPage = () => {
//     const { user } = useAuth()
//     const isMember = user?.role === 'member'

//     const [form, setForm] = useState<Form>({ amount: '', method: 'mpesa', reference: '', paidOn: today(), purpose: '', message: '' })
//     const [proof, setProof] = useState<File | null>(null)
//     const [errors, setErrors] = useState<Errors>({})
//     const [serverError, setServerError] = useState('')
//     const [sending, setSending] = useState(false)
//     const [notice, setNotice] = useState('')

//     const [list, setList] = useState<MyPayment[] | null>(null)
//     const [listError, setListError] = useState('')
//     const [receipt, setReceipt] = useState<Receipt | null>(null)

//     const load = useCallback(async () => {
//         try {
//             setList(await listMyPayments())
//             setListError('')
//         } catch (err) {
//             setListError(getErrorMessage(err, 'Could not load your payments.'))
//         }
//     }, [])

//     useEffect(() => {
//         void load()
//     }, [load])

//     const change = (e: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
//         const { name, value } = e.target
//         setForm((p) => ({ ...p, [name]: value }))
//         if (errors[name as keyof Errors]) setErrors((p) => ({ ...p, [name]: undefined }))
//         setServerError('')
//     }

//     const pickProof = (e: ChangeEvent<HTMLInputElement>) => {
//         const f = e.target.files?.[0] ?? null
//         e.target.value = ''
//         if (!f) return
//         if (!['application/pdf', 'image/jpeg', 'image/png'].includes(f.type)) return setErrors((p) => ({ ...p, proof: 'Attach a PDF, JPG or PNG file.' }))
//         if (f.size > PROOF_MAX) return setErrors((p) => ({ ...p, proof: 'The file is larger than 5 MB.' }))
//         setProof(f)
//         setErrors((p) => ({ ...p, proof: undefined }))
//     }

//     const amountNumber = Number(form.amount.replace(/[,\s]/g, ''))

//     const submit = async (e: FormEvent) => {
//         e.preventDefault()
//         const found: Errors = {}
//         if (!Number.isInteger(amountNumber) || amountNumber < 1000) found.amount = 'Enter the amount in shillings (at least TZS 1,000).'
//         if (form.reference.replace(/\s+/g, '').length < 3) found.reference = 'Enter the transaction reference from your payment message or receipt.'
//         if (!form.paidOn) found.paidOn = 'Choose the date you paid.'
//         if (!isMember && form.purpose.trim().length < 3) found.purpose = 'Say what the payment is for, for example "Course fee".'
//         setErrors(found)
//         if (Object.keys(found).length > 0) return

//         const body = new FormData()
//         body.append('amount', String(amountNumber))
//         body.append('method', form.method)
//         body.append('reference', form.reference.trim())
//         body.append('paidOn', form.paidOn)
//         body.append('purpose', isMember ? 'Membership fee' : form.purpose.trim())
//         body.append('message', form.message.trim())
//         if (proof) body.append('proof', proof)

//         setSending(true)
//         setServerError('')
//         setNotice('')
//         try {
//             setNotice(await sendMyPayment(body))
//             setForm({ amount: '', method: 'mpesa', reference: '', paidOn: today(), purpose: '', message: '' })
//             setProof(null)
//             await load()
//         } catch (err) {
//             setErrors(getFieldErrors(err) as Errors)
//             setServerError(getErrorMessage(err, 'Could not send your payment details.'))
//         } finally {
//             setSending(false)
//         }
//     }

//     const openReceipt = async (id: number) => {
//         try {
//             setReceipt(await getReceipt(id))
//         } catch (err) {
//             setListError(getErrorMessage(err, 'Could not open the receipt.'))
//         }
//     }

//     const cls = (k: keyof Errors) => `${inputBase} ${errors[k] ? 'border-red-400' : 'border-gray-200'}`

//     return (
//         <div className="mx-auto max-w-3xl space-y-4">
//             <div>
//                 <h1 className="text-2xl font-bold text-green-950">My payments</h1>
//                 <p className="text-sm text-gray-500">
//                     {isMember
//                         ? 'Paid your membership fee? Send the details here. When staff confirm it, one year is added to your membership.'
//                         : 'Paid a fee? Send the details here, and follow it until staff confirm it.'}
//                 </p>
//             </div>

//             <form onSubmit={(e) => void submit(e)} noValidate className="space-y-4 rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
//                 <h2 className="font-semibold text-green-950">I have paid</h2>
//                 {notice && (
//                     <p role="status" className="rounded-lg bg-green-50 px-3 py-2.5 text-sm text-green-800">
//                         {notice}
//                     </p>
//                 )}
//                 {serverError && (
//                     <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
//                         {serverError}
//                     </p>
//                 )}

//                 <div className="grid gap-4 sm:grid-cols-3">
//                     <div>
//                         <label htmlFor="amount" className="mb-1 block text-xs font-medium text-gray-600">
//                             Amount (TZS)
//                         </label>
//                         <input id="amount" name="amount" inputMode="numeric" value={form.amount} onChange={change} placeholder="50000" className={cls('amount')} />
//                         {errors.amount && <p className="mt-1 text-xs text-red-600">{errors.amount}</p>}
//                     </div>
//                     <div>
//                         <label htmlFor="method" className="mb-1 block text-xs font-medium text-gray-600">
//                             How you paid
//                         </label>
//                         <select id="method" name="method" value={form.method} onChange={change} className={cls('method')}>
//                             {paymentMethods.map((m) => (
//                                 <option key={m.value} value={m.value}>
//                                     {m.label}
//                                 </option>
//                             ))}
//                         </select>
//                     </div>
//                     <div>
//                         <label htmlFor="paidOn" className="mb-1 block text-xs font-medium text-gray-600">
//                             Date you paid
//                         </label>
//                         <input id="paidOn" name="paidOn" type="date" max={today()} value={form.paidOn} onChange={change} className={cls('paidOn')} />
//                         {errors.paidOn && <p className="mt-1 text-xs text-red-600">{errors.paidOn}</p>}
//                     </div>
//                 </div>

//                 <div className="grid gap-4 sm:grid-cols-2">
//                     <div>
//                         <label htmlFor="reference" className="mb-1 block text-xs font-medium text-gray-600">
//                             Transaction reference
//                         </label>
//                         <input id="reference" name="reference" value={form.reference} onChange={change} placeholder="From your payment message" className={cls('reference')} />
//                         {errors.reference && <p className="mt-1 text-xs text-red-600">{errors.reference}</p>}
//                     </div>
//                     {!isMember && (
//                         <div>
//                             <label htmlFor="purpose" className="mb-1 block text-xs font-medium text-gray-600">
//                                 What is it for?
//                             </label>
//                             <input id="purpose" name="purpose" list="purposes" value={form.purpose} onChange={change} placeholder="Course fee" className={cls('purpose')} />
//                             <datalist id="purposes">
//                                 <option value="Course fee" />
//                                 <option value="Registration fee" />
//                                 <option value="Exam fee" />
//                             </datalist>
//                             {errors.purpose && <p className="mt-1 text-xs text-red-600">{errors.purpose}</p>}
//                         </div>
//                     )}
//                 </div>

//                 <div>
//                     <p className="mb-1 text-xs font-medium text-gray-600">Receipt or screenshot (optional)</p>
//                     <label className={`flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-dashed px-4 py-2.5 text-sm hover:bg-green-50 ${errors.proof ? 'border-red-400' : 'border-green-300'}`}>
//                         <span className="flex min-w-0 items-center gap-2 text-gray-700">
//                             <FaPaperclip className="h-3.5 w-3.5 shrink-0 text-gray-400" />
//                             <span className="truncate">{proof ? proof.name : 'PDF, JPG or PNG, up to 5 MB'}</span>
//                         </span>
//                         <span className="shrink-0 font-medium text-green-800">{proof ? 'Change' : 'Browse'}</span>
//                         <input type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" className="hidden" onChange={pickProof} />
//                     </label>
//                     {errors.proof && <p className="mt-1 text-xs text-red-600">{errors.proof}</p>}
//                 </div>

//                 <button
//                     type="submit"
//                     disabled={sending}
//                     className="rounded-lg bg-amber-400 px-6 py-2.5 text-sm font-semibold text-green-950 hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-60"
//                 >
//                     {sending ? 'Sending...' : 'Send my payment details'}
//                 </button>
//             </form>

//             <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
//                 <h2 className="font-semibold text-green-950">My payments</h2>
//                 {listError && <p className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">{listError}</p>}
//                 <ul className="mt-2 divide-y divide-gray-100">
//                     {!list && !listError && <li className="py-6 text-center text-sm text-gray-500">Loading...</li>}
//                     {list && list.length === 0 && <li className="py-6 text-center text-sm text-gray-500">You have not sent any payment yet.</li>}
//                     {list?.map((p) => (
//                         <li key={p.id} className="py-3">
//                             <div className="flex flex-wrap items-center justify-between gap-2">
//                                 <p className="font-medium text-green-950">
//                                     {tzs(p.amount)} <span className="text-sm font-normal text-gray-500">· {p.purpose ?? kindLabel[p.kind]}</span>
//                                 </p>
//                                 <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${statusTag[p.status]}`}>{statusLabel[p.status]}</span>
//                             </div>
//                             <p className="text-xs text-gray-500">
//                                 {p.methodLabel} · {p.reference} · paid {dayLabel(p.paidOn)}
//                             </p>
//                             {p.status === 'rejected' && p.decisionNote && <p className="mt-1 rounded bg-red-50 p-2 text-xs text-red-800">{p.decisionNote}</p>}
//                             {p.status === 'confirmed' && (
//                                 <button
//                                     type="button"
//                                     onClick={() => void openReceipt(p.id)}
//                                     className="mt-1 inline-flex items-center gap-2 text-sm font-medium text-green-800 hover:underline"
//                                 >
//                                     <FaReceipt className="h-3.5 w-3.5" /> Receipt {p.receiptNo}
//                                 </button>
//                             )}
//                         </li>
//                     ))}
//                 </ul>
//             </section>

//             {receipt && <ReceiptModal receipt={receipt} onClose={() => setReceipt(null)} />}
//         </div>
//     )
// }

// export default PaymentsPage

import { useCallback, useEffect, useState } from 'react'
import type { ChangeEvent, FormEvent } from 'react'
import { FaPaperclip, FaPrint, FaReceipt } from 'react-icons/fa'
import { useAuth } from '../../hooks/useAuth'
import { getErrorMessage, getFieldErrors } from '../../services/api'
import {
    PROOF_MAX,
    dayLabel,
    getReceipt,
    kindLabel,
    listMyPayments,
    paymentMethods,
    printReceipt,
    sendMyPayment,
    statusLabel,
    statusTag,
    tzs,
} from '../../services/finance'
import type { MyPayment, Receipt } from '../../services/finance'
import { getPaymentInfo } from '../../services/portal'
import ModalShell from '../admin/users/ModalShell'

type Form = { amount: string; method: string; reference: string; paidOn: string; purpose: string; message: string }
type Errors = Partial<Record<keyof Form | 'proof', string>>

const today = () => new Date(Date.now() + 3 * 3600_000).toISOString().slice(0, 10)
const inputBase = 'w-full rounded-lg border bg-white px-3 py-2 text-sm text-gray-900 outline-none focus:ring-2 focus:ring-green-500'

const ReceiptModal = ({ receipt, onClose }: { receipt: Receipt; onClose: () => void }) => (
    <ModalShell title="Receipt" subtitle={receipt.receiptNo ?? undefined} onClose={onClose}>
        <dl className="space-y-2 rounded-lg bg-green-50 p-4 text-sm">
            {(
                [
                    ['Received from', receipt.payerName],
                    ['Amount', tzs(receipt.amount)],
                    ['Paid by', receipt.methodLabel],
                    ['Reference', receipt.reference],
                    ['Date of payment', dayLabel(receipt.paidOn)],
                    ...(receipt.purpose ? [['For', receipt.purpose]] : []),
                ] as [string, string][]
            ).map(([k, v]) => (
                <div key={k} className="flex justify-between gap-3">
                    <dt className="text-gray-500">{k}</dt>
                    <dd className="break-all text-right font-medium text-green-950">{v}</dd>
                </div>
            ))}
        </dl>
        <div className="mt-5 flex justify-end gap-3">
            <button type="button" onClick={onClose} className="rounded-lg border border-gray-200 px-5 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50">
                Close
            </button>
            <button
                type="button"
                onClick={() => printReceipt(receipt)}
                className="inline-flex items-center gap-2 rounded-lg bg-amber-400 px-5 py-2 text-sm font-semibold text-green-950 hover:bg-amber-300"
            >
                <FaPrint className="h-3.5 w-3.5" /> Print
            </button>
        </div>
    </ModalShell>
)

// For members (membership payments) and students (course fees and other payments): tell us what you paid,
// and follow it until staff confirm it. A confirmed payment has a receipt.
const PaymentsPage = ({ mode = 'payments' }: { mode?: 'payments' | 'donate' }) => {
    const { user } = useAuth()
    const isMember = user?.role === 'member'
    const donate = mode === 'donate'
    const [instructions, setInstructions] = useState('')

    const [form, setForm] = useState<Form>({ amount: '', method: 'mpesa', reference: '', paidOn: today(), purpose: '', message: '' })
    const [proof, setProof] = useState<File | null>(null)
    const [errors, setErrors] = useState<Errors>({})
    const [serverError, setServerError] = useState('')
    const [sending, setSending] = useState(false)
    const [notice, setNotice] = useState('')

    const [list, setList] = useState<MyPayment[] | null>(null)
    const [listError, setListError] = useState('')
    const [receipt, setReceipt] = useState<Receipt | null>(null)

    const load = useCallback(async () => {
        try {
            setList(await listMyPayments())
            setListError('')
        } catch (err) {
            setListError(getErrorMessage(err, 'Could not load your payments.'))
        }
    }, [])

    useEffect(() => {
        void load()
    }, [load])

    // how to pay UHWF, the same text as on the Donate page
    useEffect(() => {
        if (!donate) return
        getPaymentInfo()
            .then(setInstructions)
            .catch(() => setInstructions(''))
    }, [donate])

    const change = (e: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
        const { name, value } = e.target
        setForm((p) => ({ ...p, [name]: value }))
        if (errors[name as keyof Errors]) setErrors((p) => ({ ...p, [name]: undefined }))
        setServerError('')
    }

    const pickProof = (e: ChangeEvent<HTMLInputElement>) => {
        const f = e.target.files?.[0] ?? null
        e.target.value = ''
        if (!f) return
        if (!['application/pdf', 'image/jpeg', 'image/png'].includes(f.type)) return setErrors((p) => ({ ...p, proof: 'Attach a PDF, JPG or PNG file.' }))
        if (f.size > PROOF_MAX) return setErrors((p) => ({ ...p, proof: 'The file is larger than 5 MB.' }))
        setProof(f)
        setErrors((p) => ({ ...p, proof: undefined }))
    }

    const amountNumber = Number(form.amount.replace(/[,\s]/g, ''))

    const submit = async (e: FormEvent) => {
        e.preventDefault()
        const found: Errors = {}
        if (!Number.isInteger(amountNumber) || amountNumber < 1000) found.amount = 'Enter the amount in shillings (at least TZS 1,000).'
        if (form.reference.replace(/\s+/g, '').length < 3) found.reference = 'Enter the transaction reference from your payment message or receipt.'
        if (!form.paidOn) found.paidOn = 'Choose the date you paid.'
        if (!isMember && !donate && form.purpose.trim().length < 3) found.purpose = 'Say what the payment is for, for example "Course fee".'
        setErrors(found)
        if (Object.keys(found).length > 0) return

        const body = new FormData()
        body.append('amount', String(amountNumber))
        body.append('method', form.method)
        body.append('reference', form.reference.trim())
        body.append('paidOn', form.paidOn)
        body.append('kind', donate ? 'donation' : isMember ? 'membership' : 'student')
        body.append('purpose', donate ? 'Donation' : isMember ? 'Membership fee' : form.purpose.trim())
        body.append('message', form.message.trim())
        if (proof) body.append('proof', proof)

        setSending(true)
        setServerError('')
        setNotice('')
        try {
            setNotice(await sendMyPayment(body))
            setForm({ amount: '', method: 'mpesa', reference: '', paidOn: today(), purpose: '', message: '' })
            setProof(null)
            await load()
        } catch (err) {
            setErrors(getFieldErrors(err) as Errors)
            setServerError(getErrorMessage(err, 'Could not send your payment details.'))
        } finally {
            setSending(false)
        }
    }

    const openReceipt = async (id: number) => {
        try {
            setReceipt(await getReceipt(id))
        } catch (err) {
            setListError(getErrorMessage(err, 'Could not open the receipt.'))
        }
    }

    // donations and the other payments are shown on their own pages
    const shown = list ? list.filter((p) => (donate ? p.kind === 'donation' : p.kind !== 'donation')) : null

    const cls = (k: keyof Errors) => `${inputBase} ${errors[k] ? 'border-red-400' : 'border-gray-200'}`

    return (
        <div className="mx-auto max-w-3xl space-y-4">
            <div>
                <h1 className="text-2xl font-bold text-green-950">{donate ? 'Donate' : 'My payments'}</h1>
                <p className="text-sm text-gray-500">
                    {donate
                        ? 'Thank you for supporting the foundation. Pay first, then send the details here, so we can check the payment and send you a receipt.'
                        : isMember
                            ? 'Paid your membership fee? Send the details here. When staff confirm it, one year is added to your membership.'
                            : 'Paid a fee? Send the details here, and follow it until staff confirm it.'}
                </p>
            </div>

            {donate && (
                <section className="rounded-xl border border-amber-200 bg-amber-50 p-5">
                    <h2 className="font-semibold text-green-950">How to give</h2>
                    {/* plain text, so nothing typed by staff can run as code */}
                    <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-gray-800">{instructions || 'Loading...'}</p>
                </section>
            )}

            <form onSubmit={(e) => void submit(e)} noValidate className="space-y-4 rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
                <h2 className="font-semibold text-green-950">{donate ? 'I have given' : 'I have paid'}</h2>
                {notice && (
                    <p role="status" className="rounded-lg bg-green-50 px-3 py-2.5 text-sm text-green-800">
                        {notice}
                    </p>
                )}
                {serverError && (
                    <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                        {serverError}
                    </p>
                )}

                <div className="grid gap-4 sm:grid-cols-3">
                    <div>
                        <label htmlFor="amount" className="mb-1 block text-xs font-medium text-gray-600">
                            Amount (TZS)
                        </label>
                        <input id="amount" name="amount" inputMode="numeric" value={form.amount} onChange={change} placeholder="50000" className={cls('amount')} />
                        {errors.amount && <p className="mt-1 text-xs text-red-600">{errors.amount}</p>}
                    </div>
                    <div>
                        <label htmlFor="method" className="mb-1 block text-xs font-medium text-gray-600">
                            How you paid
                        </label>
                        <select id="method" name="method" value={form.method} onChange={change} className={cls('method')}>
                            {paymentMethods.map((m) => (
                                <option key={m.value} value={m.value}>
                                    {m.label}
                                </option>
                            ))}
                        </select>
                    </div>
                    <div>
                        <label htmlFor="paidOn" className="mb-1 block text-xs font-medium text-gray-600">
                            Date you paid
                        </label>
                        <input id="paidOn" name="paidOn" type="date" max={today()} value={form.paidOn} onChange={change} className={cls('paidOn')} />
                        {errors.paidOn && <p className="mt-1 text-xs text-red-600">{errors.paidOn}</p>}
                    </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                        <label htmlFor="reference" className="mb-1 block text-xs font-medium text-gray-600">
                            Transaction reference
                        </label>
                        <input id="reference" name="reference" value={form.reference} onChange={change} placeholder="From your payment message" className={cls('reference')} />
                        {errors.reference && <p className="mt-1 text-xs text-red-600">{errors.reference}</p>}
                    </div>
                    {!isMember && !donate && (
                        <div>
                            <label htmlFor="purpose" className="mb-1 block text-xs font-medium text-gray-600">
                                What is it for?
                            </label>
                            <input id="purpose" name="purpose" list="purposes" value={form.purpose} onChange={change} placeholder="Course fee" className={cls('purpose')} />
                            <datalist id="purposes">
                                <option value="Course fee" />
                                <option value="Registration fee" />
                                <option value="Exam fee" />
                            </datalist>
                            {errors.purpose && <p className="mt-1 text-xs text-red-600">{errors.purpose}</p>}
                        </div>
                    )}
                </div>

                <div>
                    <p className="mb-1 text-xs font-medium text-gray-600">Receipt or screenshot (optional)</p>
                    <label className={`flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-dashed px-4 py-2.5 text-sm hover:bg-green-50 ${errors.proof ? 'border-red-400' : 'border-green-300'}`}>
                        <span className="flex min-w-0 items-center gap-2 text-gray-700">
                            <FaPaperclip className="h-3.5 w-3.5 shrink-0 text-gray-400" />
                            <span className="truncate">{proof ? proof.name : 'PDF, JPG or PNG, up to 5 MB'}</span>
                        </span>
                        <span className="shrink-0 font-medium text-green-800">{proof ? 'Change' : 'Browse'}</span>
                        <input type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" className="hidden" onChange={pickProof} />
                    </label>
                    {errors.proof && <p className="mt-1 text-xs text-red-600">{errors.proof}</p>}
                </div>

                <button
                    type="submit"
                    disabled={sending}
                    className="rounded-lg bg-amber-400 px-6 py-2.5 text-sm font-semibold text-green-950 hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-60"
                >
                    {sending ? 'Sending...' : donate ? 'Send my donation details' : 'Send my payment details'}
                </button>
            </form>

            <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
                <h2 className="font-semibold text-green-950">{donate ? 'My donations' : 'My payments'}</h2>
                {listError && <p className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">{listError}</p>}
                <ul className="mt-2 divide-y divide-gray-100">
                    {!list && !listError && <li className="py-6 text-center text-sm text-gray-500">Loading...</li>}
                    {shown && shown.length === 0 && <li className="py-6 text-center text-sm text-gray-500">{donate ? 'You have not given yet. Thank you for thinking of us.' : 'You have not sent any payment yet.'}</li>}
                    {shown?.map((p) => (
                        <li key={p.id} className="py-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <p className="font-medium text-green-950">
                                    {tzs(p.amount)} <span className="text-sm font-normal text-gray-500">· {p.purpose ?? kindLabel[p.kind]}</span>
                                </p>
                                <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${statusTag[p.status]}`}>{statusLabel[p.status]}</span>
                            </div>
                            <p className="text-xs text-gray-500">
                                {p.methodLabel} · {p.reference} · paid {dayLabel(p.paidOn)}
                            </p>
                            {p.status === 'rejected' && p.decisionNote && <p className="mt-1 rounded bg-red-50 p-2 text-xs text-red-800">{p.decisionNote}</p>}
                            {p.status === 'confirmed' && (
                                <button
                                    type="button"
                                    onClick={() => void openReceipt(p.id)}
                                    className="mt-1 inline-flex items-center gap-2 text-sm font-medium text-green-800 hover:underline"
                                >
                                    <FaReceipt className="h-3.5 w-3.5" /> Receipt {p.receiptNo}
                                </button>
                            )}
                        </li>
                    ))}
                </ul>
            </section>

            {receipt && <ReceiptModal receipt={receipt} onClose={() => setReceipt(null)} />}
        </div>
    )
}

export default PaymentsPage
