import { useEffect, useState } from 'react'
import { FaDownload } from 'react-icons/fa'
import { getErrorMessage } from '../../../services/api'
import { exportLink, getReport, kindLabel, tzs } from '../../../services/finance'
import type { Report } from '../../../services/finance'

const todayText = () => new Date(Date.now() + 3 * 3600_000).toISOString().slice(0, 10)

const monthName = (m: string) => new Date(`${m}-15T12:00:00`).toLocaleDateString('en-GB', { month: 'short', year: '2-digit' })

const Card = ({ label, value, note }: { label: string; value: string; note?: string }) => (
    <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
        <p className="text-xs text-gray-500">{label}</p>
        <p className="mt-1 text-xl font-bold text-green-950">{value}</p>
        {note && <p className="text-xs text-gray-500">{note}</p>}
    </div>
)

// The money that came in: what is confirmed, by type, by method and by month.
const ReportTab = () => {
    const [from, setFrom] = useState(`${todayText().slice(0, 4)}-01-01`)
    const [to, setTo] = useState(todayText())
    const [data, setData] = useState<Report | null>(null)
    const [error, setError] = useState('')

    useEffect(() => {
        if (!from || !to || from > to) return
        let cancelled = false
        getReport(from, to)
            .then((r) => {
                if (!cancelled) {
                    setData(r)
                    setError('')
                }
            })
            .catch((err) => {
                if (!cancelled) setError(getErrorMessage(err, 'Could not load the report.'))
            })
        return () => {
            cancelled = true
        }
    }, [from, to])

    const max = data ? Math.max(1, ...data.byMonth.map((m) => m.amount)) : 1
    const byKind = (k: 'donation' | 'membership' | 'student') => data?.byKind.find((x) => x.kind === k)

    return (
        <div className="space-y-4">
            <section className="flex flex-wrap items-end gap-3 rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
                <label className="text-xs text-gray-600">
                    From
                    <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="mt-1 block rounded-lg border border-gray-200 px-3 py-1.5 text-sm" />
                </label>
                <label className="text-xs text-gray-600">
                    To
                    <input type="date" value={to} min={from} max={todayText()} onChange={(e) => setTo(e.target.value)} className="mt-1 block rounded-lg border border-gray-200 px-3 py-1.5 text-sm" />
                </label>
                <p className="text-xs text-gray-500">Only confirmed payments count, by the date they were paid.</p>
                <a
                    href={exportLink({ status: 'confirmed', from, to })}
                    className="ml-auto inline-flex items-center gap-2 rounded-lg border border-green-900 px-4 py-2 text-sm font-medium text-green-900 hover:bg-green-50"
                >
                    <FaDownload className="h-3.5 w-3.5" /> Export these payments (CSV)
                </a>
            </section>

            {error && (
                <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
                    {error}
                </p>
            )}
            {from > to && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">The first day cannot be after the last day.</p>}
            {!data && !error && <p className="py-8 text-center text-sm text-gray-500">Loading...</p>}

            {data && (
                <>
                    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                        <Card label="Total confirmed" value={tzs(data.total.amount)} note={`${data.total.count} payment${data.total.count === 1 ? '' : 's'}`} />
                        <Card label="Donations" value={tzs(byKind('donation')?.amount ?? 0)} note={`${byKind('donation')?.count ?? 0} gifts`} />
                        <Card label="Memberships" value={tzs(byKind('membership')?.amount ?? 0)} note={`${byKind('membership')?.count ?? 0} payments`} />
                        <Card label="Student payments" value={tzs(byKind('student')?.amount ?? 0)} note={`${byKind('student')?.count ?? 0} payments`} />
                    </div>
                    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                        <Card label="Application fees" value={tzs(data.applicationFees.amount)} note={`${data.applicationFees.count} paid, counted separately`} />
                        <Card label="Waiting to be checked" value={tzs(data.pending.amount)} note={`${data.pending.count} payment${data.pending.count === 1 ? '' : 's'}, all time`} />
                        <Card label="Not confirmed" value={String(data.rejectedCount)} note="In this period" />
                    </div>

                    <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
                        <h2 className="font-semibold text-green-950">By month</h2>
                        {data.byMonth.every((m) => m.amount === 0) ? (
                            <p className="mt-4 rounded-lg bg-green-50 p-6 text-center text-sm text-gray-500">No confirmed payments in this period.</p>
                        ) : (
                            <>
                                <div className="mt-4 flex h-44 items-end gap-2 border-b border-gray-200">
                                    {data.byMonth.map((m) => (
                                        <div key={m.month} className="flex h-full flex-1 flex-col items-center justify-end" title={`${monthName(m.month)}: ${tzs(m.amount)}`}>
                                            <span className="mb-1 hidden text-[10px] text-gray-600 sm:block">{m.amount > 0 ? Math.round(m.amount / 1000) + 'k' : ''}</span>
                                            <div className="w-full rounded-t bg-green-700" style={{ height: `${m.amount === 0 ? 1 : Math.max((m.amount / max) * 85, 3)}%` }} />
                                        </div>
                                    ))}
                                </div>
                                <div className="mt-1 flex gap-2 text-center text-[11px] text-gray-500">
                                    {data.byMonth.map((m) => (
                                        <span key={m.month} className="flex-1">
                                            {monthName(m.month)}
                                        </span>
                                    ))}
                                </div>
                                <p className="mt-2 text-xs text-gray-500">Bars show thousands of shillings (k).</p>
                            </>
                        )}
                    </section>

                    <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
                        <h2 className="font-semibold text-green-950">By way of paying</h2>
                        {data.byMethod.length === 0 ? (
                            <p className="mt-3 text-sm text-gray-500">Nothing to show.</p>
                        ) : (
                            <ul className="mt-2 divide-y divide-gray-100">
                                {data.byMethod.map((m) => (
                                    <li key={m.method} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                                        <span className="text-gray-800">{m.label}</span>
                                        <span className="text-gray-500">{m.count} payment{m.count === 1 ? '' : 's'}</span>
                                        <span className="w-36 text-right font-semibold text-green-950">{tzs(m.amount)}</span>
                                    </li>
                                ))}
                            </ul>
                        )}
                        <p className="mt-3 text-xs text-gray-500">Types: {Object.values(kindLabel).join(', ')}.</p>
                    </section>
                </>
            )}
        </div>
    )
}

export default ReportTab
