import { useState } from 'react'
import { FaDownload } from 'react-icons/fa'
import { getErrorMessage } from '../../../services/api'
import { dayLabel, decidePayment, kindLabel, proofLink, statusLabel, statusTag, tzs, when } from '../../../services/finance'
import type { StaffPayment } from '../../../services/finance'
import ModalShell from '../users/ModalShell'

const isImage = (name: string | null) => !!name && /\.(png|jpe?g)$/i.test(name)

const Item = ({ label, value }: { label: string; value: string | null | undefined }) => (
    <div>
        <dt className="text-xs text-gray-500">{label}</dt>
        <dd className="break-words text-sm font-medium text-green-950">{value ? value : '-'}</dd>
    </div>
)

// One payment: all its details, the proof the payer attached, and the decision.
const PaymentDetailModal = ({ payment: p, onClose, onDone }: { payment: StaffPayment; onClose: () => void; onDone: (message: string) => void }) => {
    const [note, setNote] = useState('')
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState('')

    const decide = async (decision: 'confirm' | 'reject') => {
        if (decision === 'reject' && note.trim().length < 5) return setError('Tell the person why it was not confirmed (at least 5 characters).')
        setBusy(true)
        setError('')
        try {
            const result = await decidePayment(p.id, decision, note.trim())
            onDone(decision === 'confirm' ? `Confirmed. Receipt ${result.receiptNo} was issued.` : 'Not confirmed. The payer was told.')
        } catch (err) {
            setError(getErrorMessage(err, 'That did not work. Please try again.'))
            setBusy(false)
        }
    }

    return (
        <ModalShell title={`${tzs(p.amount)} from ${p.payerName}`} subtitle={`${kindLabel[p.kind]} · ${p.methodLabel}`} onClose={onClose} wide>
            <div className="space-y-5">
                <div className="flex flex-wrap items-center gap-2">
                    <span className={`rounded-full px-3 py-1 text-xs font-semibold ${statusTag[p.status]}`}>{statusLabel[p.status]}</span>
                    {p.receiptNo && <span className="rounded bg-green-100 px-2 py-0.5 text-xs font-semibold text-green-800">Receipt {p.receiptNo}</span>}
                    {p.anonymous && <span className="rounded bg-gray-100 px-2 py-0.5 text-xs text-gray-700">Asked to stay anonymous</span>}
                </div>

                <dl className="grid gap-3 rounded-lg bg-green-50 p-4 sm:grid-cols-2">
                    <Item label="Name" value={p.payerName} />
                    <Item label="Email" value={p.payerEmail} />
                    <Item label="Phone" value={p.payerPhone} />
                    <Item label="Amount" value={tzs(p.amount)} />
                    <Item label="Paid by" value={p.methodLabel} />
                    <Item label="Transaction reference" value={p.reference} />
                    <Item label="Date of payment" value={dayLabel(p.paidOn)} />
                    <Item label="Sent on" value={when(p.createdAt)} />
                    {p.purpose && <Item label="For" value={p.purpose} />}
                </dl>

                {p.message && <p className="whitespace-pre-line rounded-lg border border-gray-200 p-3 text-sm text-gray-700">{p.message}</p>}

                <section>
                    <h3 className="mb-2 text-sm font-semibold text-green-900">Proof</h3>
                    {!p.hasProof ? (
                        <p className="text-sm text-gray-500">The payer did not attach a receipt. Check the payment in your mobile money or bank statement.</p>
                    ) : (
                        <div className="space-y-2">
                            {isImage(p.proofName) && <img src={proofLink(p.id)} alt="The receipt the payer attached" className="max-h-80 rounded-lg border border-gray-200" />}
                            <p className="flex flex-wrap items-center gap-3 text-sm">
                                <a href={proofLink(p.id)} target="_blank" rel="noreferrer" className="font-medium text-green-800 hover:underline">
                                    Open {p.proofName ?? 'the file'}
                                </a>
                                <a href={proofLink(p.id, true)} className="inline-flex items-center gap-1 text-green-800 hover:underline">
                                    <FaDownload className="h-3 w-3" /> Download
                                </a>
                            </p>
                        </div>
                    )}
                </section>

                {p.status !== 'pending' && (
                    <p className="rounded-lg bg-gray-50 p-3 text-sm text-gray-700">
                        {statusLabel[p.status]} by {p.decidedBy ?? 'staff'} {p.decidedAt ? `on ${when(p.decidedAt)}` : ''}
                        {p.decisionNote ? `. Note: ${p.decisionNote}` : ''}
                    </p>
                )}

                {p.status === 'pending' && (
                    <section className="rounded-xl border border-gray-200 bg-green-50/50 p-4">
                        <h3 className="text-sm font-semibold text-green-950">Check and decide</h3>
                        <p className="mt-0.5 text-xs text-gray-500">Check that the money really arrived, with this reference and this amount. Then confirm or reject.</p>
                        <label htmlFor="note" className="mb-1 mt-3 block text-xs font-medium text-gray-600">
                            Note (required if you reject)
                        </label>
                        <textarea
                            id="note"
                            rows={2}
                            maxLength={300}
                            value={note}
                            onChange={(e) => {
                                setNote(e.target.value)
                                setError('')
                            }}
                            className="w-full resize-none rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-green-500"
                        />
                        {error && (
                            <p role="alert" className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                                {error}
                            </p>
                        )}
                        <div className="mt-3 flex flex-wrap gap-2">
                            <button
                                type="button"
                                disabled={busy}
                                onClick={() => void decide('confirm')}
                                className="rounded-lg bg-green-800 px-5 py-2 text-sm font-semibold text-white hover:bg-green-900 disabled:opacity-50"
                            >
                                Confirm and issue a receipt
                            </button>
                            <button
                                type="button"
                                disabled={busy}
                                onClick={() => void decide('reject')}
                                className="rounded-lg border border-red-600 px-5 py-2 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-50"
                            >
                                Reject
                            </button>
                        </div>
                    </section>
                )}
            </div>
        </ModalShell>
    )
}

export default PaymentDetailModal
