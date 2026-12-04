import { useEffect, useState } from 'react'
import { FaDownload, FaPlus, FaSearch } from 'react-icons/fa'
import { getErrorMessage } from '../../../services/api'
import { dayLabel, exportLink, kindLabel, listPayments, statusLabel, statusTag, tzs } from '../../../services/finance'
import type { LedgerStatus, PaymentKind, StaffPayment, StaffPaymentList } from '../../../services/finance'
import PaymentDetailModal from './PaymentDetailModal'
import RecordPaymentModal from './RecordPaymentModal'

const PAGE_SIZE = 15

type Tab = LedgerStatus | 'all'
const tabs: { key: Tab; label: string }[] = [
    { key: 'pending', label: 'Waiting' },
    { key: 'confirmed', label: 'Confirmed' },
    { key: 'rejected', label: 'Not confirmed' },
    { key: 'all', label: 'All' },
]

const PaymentsTab = () => {
    const [tab, setTab] = useState<Tab>('pending')
    const [kind, setKind] = useState('')
    const [from, setFrom] = useState('')
    const [to, setTo] = useState('')
    const [searchInput, setSearchInput] = useState('')
    const [search, setSearch] = useState('')
    const [page, setPage] = useState(1)
    const [reloadKey, setReloadKey] = useState(0)

    const [data, setData] = useState<StaffPaymentList | null>(null)
    const [error, setError] = useState('')
    const [notice, setNotice] = useState('')
    const [open, setOpen] = useState<StaffPayment | null>(null)
    const [recording, setRecording] = useState(false)

    useEffect(() => {
        const t = window.setTimeout(() => {
            setSearch(searchInput.trim())
            setPage(1)
        }, 300)
        return () => window.clearTimeout(t)
    }, [searchInput])

    const filters = {
        kind: (kind || undefined) as PaymentKind | undefined,
        status: tab === 'all' ? undefined : tab,
        search: search || undefined,
        from: from || undefined,
        to: to || undefined,
    }

    useEffect(() => {
        let cancelled = false
        listPayments({ ...filters, page, pageSize: PAGE_SIZE })
            .then((res) => {
                if (!cancelled) {
                    setData(res)
                    setError('')
                }
            })
            .catch((err) => {
                if (!cancelled) setError(getErrorMessage(err, 'Could not load the payments.'))
            })
        return () => {
            cancelled = true
        }
        // the filters object is rebuilt on every render, so its parts are listed instead
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [tab, kind, from, to, search, page, reloadKey])

    useEffect(() => {
        if (data && data.payments.length === 0 && page > 1) setPage(page - 1)
    }, [data, page])

    const refresh = () => setReloadKey((k) => k + 1)
    const totalPages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1

    return (
        <div className="space-y-4">
            {notice && (
                <p role="status" className="rounded-lg bg-green-50 px-4 py-2.5 text-sm text-green-800">
                    {notice}
                </p>
            )}

            <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
                <div className="flex flex-wrap items-center gap-2">
                    {tabs.map((t) => (
                        <button
                            key={t.key}
                            type="button"
                            aria-pressed={tab === t.key}
                            onClick={() => {
                                setTab(t.key)
                                setPage(1)
                                setNotice('')
                            }}
                            className={`rounded-full border px-4 py-1.5 text-sm font-medium ${tab === t.key ? 'border-green-900 bg-green-900 text-white' : 'border-green-200 text-green-900 hover:bg-green-50'
                                }`}
                        >
                            {t.label}
                            {data && t.key !== 'all' && <span className="ml-1.5 text-xs opacity-80">{data.counts[t.key]}</span>}
                        </button>
                    ))}
                    <button
                        type="button"
                        onClick={() => {
                            setNotice('')
                            setRecording(true)
                        }}
                        className="ml-auto inline-flex items-center gap-2 rounded-lg bg-amber-400 px-4 py-1.5 text-sm font-semibold text-green-950 hover:bg-amber-300"
                    >
                        <FaPlus className="h-3 w-3" /> Record a payment
                    </button>
                </div>

                <div className="mt-4 flex flex-wrap items-end gap-3">
                    <div className="flex min-w-[14rem] max-w-xs flex-1 items-center gap-2 rounded-lg bg-green-50 px-3">
                        <FaSearch className="h-3.5 w-3.5 text-gray-400" />
                        <input
                            type="text"
                            value={searchInput}
                            onChange={(e) => setSearchInput(e.target.value)}
                            placeholder="Name, email, reference or receipt"
                            aria-label="Search payments"
                            className="w-full bg-transparent py-2 text-sm outline-none placeholder:text-gray-400"
                        />
                    </div>
                    <select
                        value={kind}
                        onChange={(e) => {
                            setKind(e.target.value)
                            setPage(1)
                        }}
                        aria-label="Filter by type"
                        className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-700"
                    >
                        <option value="">All types</option>
                        {(Object.keys(kindLabel) as PaymentKind[]).map((k) => (
                            <option key={k} value={k}>
                                {kindLabel[k]}
                            </option>
                        ))}
                    </select>
                    <label className="text-xs text-gray-600">
                        Paid from
                        <input type="date" value={from} onChange={(e) => (setFrom(e.target.value), setPage(1))} className="mt-1 block rounded-lg border border-gray-200 px-3 py-1.5 text-sm" />
                    </label>
                    <label className="text-xs text-gray-600">
                        to
                        <input type="date" value={to} min={from || undefined} onChange={(e) => (setTo(e.target.value), setPage(1))} className="mt-1 block rounded-lg border border-gray-200 px-3 py-1.5 text-sm" />
                    </label>
                    <a
                        href={exportLink(filters)}
                        className="ml-auto inline-flex items-center gap-2 rounded-lg border border-green-900 px-4 py-2 text-sm font-medium text-green-900 hover:bg-green-50"
                    >
                        <FaDownload className="h-3.5 w-3.5" /> Export to Excel (CSV)
                    </a>
                </div>

                {error && (
                    <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
                        {error}
                    </p>
                )}
                {data && <p className="mt-3 text-sm text-gray-600">Confirmed in this view: <strong className="text-green-950">{tzs(data.confirmedTotal)}</strong></p>}

                <div className="mt-2 overflow-x-auto">
                    <table className="w-full min-w-[46rem] text-left text-sm">
                        <thead>
                            <tr className="text-xs text-gray-500">
                                <th className="py-2 font-normal">Payer</th>
                                <th className="py-2 font-normal">Amount</th>
                                <th className="py-2 font-normal">Paid by</th>
                                <th className="py-2 font-normal">Date</th>
                                <th className="py-2 font-normal">Status</th>
                                <th className="py-2 text-right font-normal" />
                            </tr>
                        </thead>
                        <tbody>
                            {!data && !error && (
                                <tr>
                                    <td colSpan={6} className="border-t border-gray-100 py-8 text-center text-gray-500">
                                        Loading...
                                    </td>
                                </tr>
                            )}
                            {data && data.payments.length === 0 && (
                                <tr>
                                    <td colSpan={6} className="border-t border-gray-100 py-8 text-center text-gray-500">
                                        {tab === 'pending' ? 'No payments are waiting. You are up to date.' : 'No payments found.'}
                                    </td>
                                </tr>
                            )}
                            {data?.payments.map((p) => (
                                <tr key={p.id} className="border-t border-gray-100">
                                    <td className="py-3">
                                        <p className="font-medium text-green-950">{p.payerName}</p>
                                        <p className="text-xs text-gray-500">{kindLabel[p.kind]}{p.purpose ? ` · ${p.purpose}` : ''}</p>
                                    </td>
                                    <td className="py-3 font-semibold text-green-950">{tzs(p.amount)}</td>
                                    <td className="py-3 text-gray-700">
                                        {p.methodLabel}
                                        <span className="block break-all text-xs text-gray-500">{p.reference}</span>
                                    </td>
                                    <td className="py-3 text-gray-600">{dayLabel(p.paidOn)}</td>
                                    <td className="py-3">
                                        <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${statusTag[p.status]}`}>{statusLabel[p.status]}</span>
                                        {p.receiptNo && <span className="mt-0.5 block text-xs text-gray-500">{p.receiptNo}</span>}
                                    </td>
                                    <td className="py-3 text-right">
                                        <button
                                            type="button"
                                            onClick={() => setOpen(p)}
                                            className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${p.status === 'pending' ? 'bg-amber-400 text-green-950 hover:bg-amber-300' : 'border border-green-900 text-green-900 hover:bg-green-50'
                                                }`}
                                        >
                                            {p.status === 'pending' ? 'Check' : 'Open'}
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                {data && data.total > PAGE_SIZE && (
                    <div className="mt-4 flex items-center justify-between text-sm text-gray-600">
                        <span>
                            Page {page} of {totalPages}
                        </span>
                        <div className="flex gap-2">
                            <button type="button" onClick={() => setPage(page - 1)} disabled={page <= 1} className="rounded-md border border-green-200 px-4 py-1.5 text-green-900 hover:bg-green-50 disabled:opacity-40">
                                Previous
                            </button>
                            <button type="button" onClick={() => setPage(page + 1)} disabled={page >= totalPages} className="rounded-md border border-green-200 px-4 py-1.5 text-green-900 hover:bg-green-50 disabled:opacity-40">
                                Next
                            </button>
                        </div>
                    </div>
                )}
            </section>

            {open && (
                <PaymentDetailModal
                    payment={open}
                    onClose={() => setOpen(null)}
                    onDone={(message) => {
                        setOpen(null)
                        setNotice(message)
                        refresh()
                    }}
                />
            )}
            {recording && (
                <RecordPaymentModal
                    onClose={() => setRecording(false)}
                    onDone={(message) => {
                        setRecording(false)
                        setNotice(message)
                        refresh()
                    }}
                />
            )}
        </div>
    )
}

export default PaymentsTab
