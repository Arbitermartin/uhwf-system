import { useState } from 'react'
import type { ChangeEvent } from 'react'
import { getErrorMessage, getFieldErrors } from '../../../services/api'
import { kindLabel, paymentMethods, recordPayment } from '../../../services/finance'
import type { PaymentKind } from '../../../services/finance'
import ModalShell from '../users/ModalShell'

type Form = {
    kind: PaymentKind
    payerName: string
    payerEmail: string
    payerPhone: string
    amount: string
    method: string
    reference: string
    paidOn: string
    purpose: string
    message: string
    accountRef: string
}
type Errors = Partial<Record<keyof Form, string>>

const today = () => new Date(Date.now() + 3 * 3600_000).toISOString().slice(0, 10)
const inputBase = 'w-full rounded-lg border bg-white px-3 py-2 text-sm text-gray-900 outline-none focus:ring-2 focus:ring-green-500'

// For money staff received themselves (cash, or a bank transfer they checked). It is confirmed at once and gets a receipt.
const RecordPaymentModal = ({ onClose, onDone }: { onClose: () => void; onDone: (message: string) => void }) => {
    const [form, setForm] = useState<Form>({
        kind: 'donation',
        payerName: '',
        payerEmail: '',
        payerPhone: '',
        amount: '',
        method: 'cash',
        reference: '',
        paidOn: today(),
        purpose: '',
        message: '',
        accountRef: '',
    })
    const [errors, setErrors] = useState<Errors>({})
    const [serverError, setServerError] = useState('')
    const [saving, setSaving] = useState(false)

    const change = (e: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
        const { name, value } = e.target
        setForm((p) => ({ ...p, [name]: value }))
        if (errors[name as keyof Form]) setErrors((p) => ({ ...p, [name]: undefined }))
        setServerError('')
    }

    const amountNumber = Number(form.amount.replace(/[,\s]/g, ''))

    const save = async () => {
        const found: Errors = {}
        if (form.payerName.trim().length < 2) found.payerName = 'Enter the name of the person who paid.'
        if (form.payerEmail.trim() && !/^\S+@\S+\.\S+$/.test(form.payerEmail.trim())) found.payerEmail = 'Enter a valid email address, or leave it empty.'
        if (!Number.isInteger(amountNumber) || amountNumber < 1000) found.amount = 'Enter the amount in shillings (at least TZS 1,000).'
        if (form.reference.replace(/\s+/g, '').length < 3) found.reference = 'Enter the receipt number or the transaction reference.'
        if (!form.paidOn) found.paidOn = 'Choose the date of the payment.'
        setErrors(found)
        if (Object.keys(found).length > 0) return

        setSaving(true)
        setServerError('')
        try {
            const r = await recordPayment({
                kind: form.kind,
                payerName: form.payerName.trim(),
                payerEmail: form.payerEmail.trim(),
                payerPhone: form.payerPhone.trim(),
                amount: amountNumber,
                method: form.method,
                reference: form.reference.trim(),
                paidOn: form.paidOn,
                purpose: form.purpose.trim(),
                message: form.message.trim(),
                accountRef: form.accountRef.trim(),
            })
            onDone(`Recorded. Receipt ${r.receiptNo} was issued${form.payerEmail.trim() ? ' and emailed to the payer' : ''}.`)
        } catch (err) {
            setErrors(getFieldErrors(err) as Errors)
            setServerError(getErrorMessage(err, 'Could not record the payment.'))
            setSaving(false)
        }
    }

    const cls = (k: keyof Form) => `${inputBase} ${errors[k] ? 'border-red-400' : 'border-gray-200'}`

    return (
        <ModalShell title="Record a payment" subtitle="Money you received yourself. It is confirmed at once and gets a receipt number." onClose={onClose} wide>
            <div className="space-y-4">
                {serverError && (
                    <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                        {serverError}
                    </p>
                )}

                <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                        <label htmlFor="kind" className="mb-1 block text-xs font-medium text-gray-600">
                            Type
                        </label>
                        <select id="kind" name="kind" value={form.kind} onChange={change} className={cls('kind')}>
                            {(Object.keys(kindLabel) as PaymentKind[]).map((k) => (
                                <option key={k} value={k}>
                                    {kindLabel[k]}
                                </option>
                            ))}
                        </select>
                    </div>
                    <div>
                        <label htmlFor="payerName" className="mb-1 block text-xs font-medium text-gray-600">
                            Name of the person who paid
                        </label>
                        <input id="payerName" name="payerName" value={form.payerName} onChange={change} className={cls('payerName')} />
                        {errors.payerName && <p className="mt-1 text-xs text-red-600">{errors.payerName}</p>}
                    </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                        <label htmlFor="payerEmail" className="mb-1 block text-xs font-medium text-gray-600">
                            Email (optional, the receipt is emailed to it)
                        </label>
                        <input id="payerEmail" name="payerEmail" type="email" value={form.payerEmail} onChange={change} className={cls('payerEmail')} />
                        {errors.payerEmail && <p className="mt-1 text-xs text-red-600">{errors.payerEmail}</p>}
                    </div>
                    <div>
                        <label htmlFor="payerPhone" className="mb-1 block text-xs font-medium text-gray-600">
                            Phone (optional)
                        </label>
                        <input id="payerPhone" name="payerPhone" type="tel" value={form.payerPhone} onChange={change} className={cls('payerPhone')} />
                        {errors.payerPhone && <p className="mt-1 text-xs text-red-600">{errors.payerPhone}</p>}
                    </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-3">
                    <div>
                        <label htmlFor="amount" className="mb-1 block text-xs font-medium text-gray-600">
                            Amount (TZS)
                        </label>
                        <input id="amount" name="amount" inputMode="numeric" value={form.amount} onChange={change} className={cls('amount')} />
                        {errors.amount && <p className="mt-1 text-xs text-red-600">{errors.amount}</p>}
                    </div>
                    <div>
                        <label htmlFor="method" className="mb-1 block text-xs font-medium text-gray-600">
                            Paid by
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
                            Date
                        </label>
                        <input id="paidOn" name="paidOn" type="date" max={today()} value={form.paidOn} onChange={change} className={cls('paidOn')} />
                        {errors.paidOn && <p className="mt-1 text-xs text-red-600">{errors.paidOn}</p>}
                    </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                        <label htmlFor="reference" className="mb-1 block text-xs font-medium text-gray-600">
                            Reference (receipt book number, or transaction ID)
                        </label>
                        <input id="reference" name="reference" value={form.reference} onChange={change} placeholder="CASH-0007" className={cls('reference')} />
                        {errors.reference && <p className="mt-1 text-xs text-red-600">{errors.reference}</p>}
                    </div>
                    <div>
                        <label htmlFor="purpose" className="mb-1 block text-xs font-medium text-gray-600">
                            For (optional)
                        </label>
                        <input id="purpose" name="purpose" value={form.purpose} onChange={change} className={cls('purpose')} />
                    </div>
                </div>

                {form.kind !== 'donation' && (
                    <div>
                        <label htmlFor="accountRef" className="mb-1 block text-xs font-medium text-gray-600">
                            {form.kind === 'membership' ? 'Member number (optional): a membership payment then renews that membership' : 'Student registration number (optional)'}
                        </label>
                        <input id="accountRef" name="accountRef" value={form.accountRef} onChange={change} placeholder={form.kind === 'membership' ? 'UHWF-M-0042' : 'UHWF/2026/0001'} className={cls('accountRef')} />
                        {errors.accountRef && <p className="mt-1 text-xs text-red-600">{errors.accountRef}</p>}
                    </div>
                )}

                <div>
                    <label htmlFor="message" className="mb-1 block text-xs font-medium text-gray-600">
                        Note (optional)
                    </label>
                    <textarea id="message" name="message" rows={2} maxLength={500} value={form.message} onChange={change} className={`${cls('message')} resize-none`} />
                </div>

                <div className="flex justify-end gap-3">
                    <button type="button" onClick={onClose} className="rounded-lg border border-gray-200 px-5 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50">
                        Cancel
                    </button>
                    <button
                        type="button"
                        onClick={() => void save()}
                        disabled={saving}
                        className="rounded-lg bg-amber-400 px-5 py-2 text-sm font-semibold text-green-950 hover:bg-amber-300 disabled:opacity-60"
                    >
                        {saving ? 'Recording...' : 'Record and issue a receipt'}
                    </button>
                </div>
            </div>
        </ModalShell>
    )
}

export default RecordPaymentModal
