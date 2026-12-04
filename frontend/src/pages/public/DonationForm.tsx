import { useState } from 'react'
import type { ChangeEvent, FormEvent } from 'react'
import { FaCheckCircle, FaPaperclip } from 'react-icons/fa'
import { getErrorMessage, getFieldErrors } from '../../services/api'
import { PROOF_MAX, paymentMethods, sendDonation, tzs } from '../../services/finance'

type Form = { donorName: string; email: string; phone: string; amount: string; method: string; reference: string; paidOn: string; message: string }
type Errors = Partial<Record<keyof Form | 'proof', string>>

const today = () => new Date(Date.now() + 3 * 3600_000).toISOString().slice(0, 10)
const empty = (): Form => ({ donorName: '', email: '', phone: '', amount: '', method: 'mpesa', reference: '', paidOn: today(), message: '' })
const quick = [5000, 10000, 25000, 50000, 100000]
const inputBase = 'w-full rounded-lg border bg-white px-4 py-2.5 text-gray-900 placeholder-gray-400 outline-none focus:ring-2 focus:ring-green-500'

// "I have given: here are the details of my payment". Put it on the Donate page, under the payment instructions.
// People pay first (by mobile money or bank), then send these details so the foundation can check the payment and send a receipt.
const DonationForm = () => {
    const [form, setForm] = useState<Form>(empty)
    const [anonymous, setAnonymous] = useState(false)
    const [proof, setProof] = useState<File | null>(null)
    const [website, setWebsite] = useState('') // the hidden field for bots
    const [errors, setErrors] = useState<Errors>({})
    const [serverError, setServerError] = useState('')
    const [sending, setSending] = useState(false)
    const [thanks, setThanks] = useState('')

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
        if (form.donorName.trim().length < 2) found.donorName = 'Enter your name.'
        if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) found.email = 'Enter a valid email address, so we can send your receipt.'
        if (!Number.isInteger(amountNumber) || amountNumber < 1000) found.amount = 'Enter the amount in shillings (at least TZS 1,000).'
        if (form.reference.replace(/\s+/g, '').length < 3) found.reference = 'Enter the transaction reference from your payment message or receipt.'
        if (!form.paidOn) found.paidOn = 'Choose the date you paid.'
        setErrors(found)
        if (Object.keys(found).length > 0) return

        const body = new FormData()
        body.append('donorName', form.donorName.trim())
        body.append('email', form.email.trim())
        body.append('phone', form.phone.trim())
        body.append('amount', String(amountNumber))
        body.append('method', form.method)
        body.append('reference', form.reference.trim())
        body.append('paidOn', form.paidOn)
        body.append('message', form.message.trim())
        body.append('anonymous', String(anonymous))
        body.append('website', website)
        if (proof) body.append('proof', proof)

        setSending(true)
        setServerError('')
        try {
            setThanks(await sendDonation(body))
            setForm(empty())
            setProof(null)
            setAnonymous(false)
        } catch (err) {
            setErrors(getFieldErrors(err) as Errors)
            setServerError(getErrorMessage(err, 'Could not send your details. Please try again.'))
        } finally {
            setSending(false)
        }
    }

    const cls = (k: keyof Errors) => `${inputBase} ${errors[k] ? 'border-red-400' : 'border-gray-200'}`

    if (thanks) {
        return (
            <div className="rounded-2xl border border-green-200 bg-green-50 p-8 text-center">
                <FaCheckCircle className="mx-auto h-14 w-14 text-green-600" />
                <h3 className="mt-3 text-xl font-bold text-green-950">Thank you for your gift</h3>
                <p className="mt-2 text-gray-700">{thanks}</p>
                <button type="button" onClick={() => setThanks('')} className="mt-5 rounded-lg border border-green-900 px-5 py-2 text-sm font-medium text-green-900 hover:bg-white">
                    Send another gift
                </button>
            </div>
        )
    }

    return (
        <form onSubmit={(e) => void submit(e)} noValidate className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm sm:p-8">
            <h3 className="text-xl font-bold text-green-800">I have given: send my payment details</h3>
            <p className="mt-1 text-sm text-gray-500">First pay using the details above. Then send us the details of your payment, so we can check it and send you a receipt.</p>

            {serverError && (
                <div role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                    {serverError}
                </div>
            )}

            {/* Hidden from people, but bots fill it in. Real visitors never see or reach it. */}
            <div aria-hidden="true" className="absolute left-[-9999px] h-0 w-0 overflow-hidden">
                <label htmlFor="website">Website</label>
                <input id="website" name="website" type="text" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
            </div>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <div>
                    <label htmlFor="donorName" className="mb-1 block text-sm font-medium text-gray-700">
                        Your name *
                    </label>
                    <input id="donorName" name="donorName" autoComplete="name" value={form.donorName} onChange={change} className={cls('donorName')} />
                    {errors.donorName && <p className="mt-1 text-xs text-red-600">{errors.donorName}</p>}
                </div>
                <div>
                    <label htmlFor="email" className="mb-1 block text-sm font-medium text-gray-700">
                        Email *
                    </label>
                    <input id="email" name="email" type="email" autoComplete="email" value={form.email} onChange={change} className={cls('email')} />
                    {errors.email && <p className="mt-1 text-xs text-red-600">{errors.email}</p>}
                </div>
            </div>

            <div className="mt-4">
                <label htmlFor="amount" className="mb-1 block text-sm font-medium text-gray-700">
                    Amount you gave (TZS) *
                </label>
                <input id="amount" name="amount" inputMode="numeric" value={form.amount} onChange={change} placeholder="50000" className={cls('amount')} />
                <div className="mt-2 flex flex-wrap gap-2">
                    {quick.map((q) => (
                        <button
                            key={q}
                            type="button"
                            onClick={() => {
                                setForm((p) => ({ ...p, amount: String(q) }))
                                setErrors((p) => ({ ...p, amount: undefined }))
                            }}
                            className="rounded-full border border-green-200 px-3 py-1 text-xs font-medium text-green-900 hover:bg-green-50"
                        >
                            {tzs(q)}
                        </button>
                    ))}
                </div>
                {errors.amount && <p className="mt-1 text-xs text-red-600">{errors.amount}</p>}
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-3">
                <div>
                    <label htmlFor="method" className="mb-1 block text-sm font-medium text-gray-700">
                        How you paid *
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
                    <label htmlFor="reference" className="mb-1 block text-sm font-medium text-gray-700">
                        Transaction reference *
                    </label>
                    <input id="reference" name="reference" value={form.reference} onChange={change} placeholder="From your SMS" className={cls('reference')} />
                    {errors.reference && <p className="mt-1 text-xs text-red-600">{errors.reference}</p>}
                </div>
                <div>
                    <label htmlFor="paidOn" className="mb-1 block text-sm font-medium text-gray-700">
                        Date you paid *
                    </label>
                    <input id="paidOn" name="paidOn" type="date" max={today()} value={form.paidOn} onChange={change} className={cls('paidOn')} />
                    {errors.paidOn && <p className="mt-1 text-xs text-red-600">{errors.paidOn}</p>}
                </div>
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div>
                    <label htmlFor="phone" className="mb-1 block text-sm font-medium text-gray-700">
                        Phone (optional)
                    </label>
                    <input id="phone" name="phone" type="tel" autoComplete="tel" value={form.phone} onChange={change} placeholder="+255 ..." className={cls('phone')} />
                    {errors.phone && <p className="mt-1 text-xs text-red-600">{errors.phone}</p>}
                </div>
                <div>
                    <p className="mb-1 text-sm font-medium text-gray-700">Receipt or screenshot (optional)</p>
                    <label className={`flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-dashed px-4 py-2.5 text-sm hover:bg-green-50 ${errors.proof ? 'border-red-400' : 'border-green-300'}`}>
                        <span className="flex min-w-0 items-center gap-2 text-gray-700">
                            <FaPaperclip className="h-3.5 w-3.5 shrink-0 text-gray-400" />
                            <span className="truncate">{proof ? proof.name : 'PDF, JPG or PNG'}</span>
                        </span>
                        <span className="shrink-0 font-medium text-green-800">{proof ? 'Change' : 'Browse'}</span>
                        <input type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" className="hidden" onChange={pickProof} />
                    </label>
                    {errors.proof && <p className="mt-1 text-xs text-red-600">{errors.proof}</p>}
                </div>
            </div>

            <div className="mt-4">
                <label htmlFor="message" className="mb-1 block text-sm font-medium text-gray-700">
                    A message (optional)
                </label>
                <textarea id="message" name="message" rows={2} maxLength={500} value={form.message} onChange={change} className={`${cls('message')} resize-none`} />
            </div>

            <label className="mt-4 flex items-start gap-3 text-sm text-gray-700">
                <input type="checkbox" checked={anonymous} onChange={(e) => setAnonymous(e.target.checked)} className="mt-0.5 h-4 w-4 accent-green-700" />
                Keep my name private: do not show it in any public thank-you list.
            </label>

            <button
                type="submit"
                disabled={sending}
                className="mt-6 w-full rounded-lg bg-amber-400 px-6 py-3 font-semibold text-green-950 transition-colors hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
            >
                {sending ? 'Sending...' : 'Send my payment details'}
            </button>
        </form>
    )
}

export default DonationForm
