import { useEffect, useMemo, useState } from 'react'
import { getErrorMessage } from '../../../services/api'
import { getDocData } from '../../../services/library'
import type { DatasetData } from '../../../services/library'

const ROWS = '__rows__'
const TOP = 12

const toNumber = (v: string) => {
    const n = Number(v.replace(/[,\s]/g, ''))
    return v.trim() !== '' && Number.isFinite(n) ? n : null
}

const format = (n: number) => (Math.abs(n) >= 100 ? Math.round(n).toLocaleString('en-US') : String(Math.round(n * 100) / 100))

// A dataset as a table and a chart: group by one column, and count the rows or add up (or average) a number column.
const DatasetViewer = ({ docId }: { docId: number }) => {
    const [data, setData] = useState<DatasetData | null>(null)
    const [error, setError] = useState('')
    const [groupBy, setGroupBy] = useState(0)
    const [value, setValue] = useState<string>(ROWS)
    const [how, setHow] = useState<'sum' | 'avg'>('sum')

    useEffect(() => {
        let cancelled = false
        getDocData(docId)
            .then((d) => {
                if (cancelled) return
                setData(d)
                // a sensible start: group by the first text column, and add up the first number column
                const text = d.numeric.findIndex((n) => !n)
                const num = d.numeric.findIndex((n) => n)
                setGroupBy(text === -1 ? 0 : text)
                setValue(num === -1 ? ROWS : String(num))
            })
            .catch((err) => {
                if (!cancelled) setError(getErrorMessage(err, 'Could not load the data.'))
            })
        return () => {
            cancelled = true
        }
    }, [docId])

    const bars = useMemo(() => {
        if (!data) return []
        const groups = new Map<string, { total: number; count: number }>()
        for (const row of data.rows) {
            const key = row[groupBy] === '' ? '(empty)' : row[groupBy]
            const g = groups.get(key) ?? { total: 0, count: 0 }
            if (value === ROWS) {
                g.total += 1
                g.count += 1
            } else {
                const n = toNumber(row[Number(value)] ?? '')
                if (n !== null) {
                    g.total += n
                    g.count += 1
                }
            }
            groups.set(key, g)
        }
        return [...groups.entries()]
            .map(([label, g]) => ({ label, amount: value === ROWS || how === 'sum' ? g.total : g.count === 0 ? 0 : g.total / g.count }))
            .sort((a, b) => b.amount - a.amount)
            .slice(0, TOP)
    }, [data, groupBy, value, how])

    if (error) return <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>
    if (!data) return <p className="py-4 text-center text-sm text-gray-500">Loading the data...</p>

    const max = Math.max(1, ...bars.map((b) => b.amount))
    const numericColumns = data.columns.map((c, i) => ({ c, i })).filter((x) => data.numeric[x.i])
    const valueName = value === ROWS ? 'Number of rows' : `${how === 'sum' ? 'Total' : 'Average'} of ${data.columns[Number(value)]}`

    return (
        <div className="space-y-5">
            <p className="text-sm text-gray-600">
                {data.rows.length} row{data.rows.length === 1 ? '' : 's'} and {data.columns.length} column{data.columns.length === 1 ? '' : 's'}.
            </p>

            <div>
                <h4 className="mb-2 text-sm font-semibold text-green-900">Chart</h4>
                <div className="flex flex-wrap items-end gap-3">
                    <label className="text-xs text-gray-600">
                        Group by
                        <select value={groupBy} onChange={(e) => setGroupBy(Number(e.target.value))} className="mt-1 block rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-sm">
                            {data.columns.map((c, i) => (
                                <option key={c} value={i}>
                                    {c}
                                </option>
                            ))}
                        </select>
                    </label>
                    <label className="text-xs text-gray-600">
                        Show
                        <select value={value} onChange={(e) => setValue(e.target.value)} className="mt-1 block rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-sm">
                            <option value={ROWS}>Number of rows</option>
                            {numericColumns.map((x) => (
                                <option key={x.c} value={x.i}>
                                    {x.c}
                                </option>
                            ))}
                        </select>
                    </label>
                    {value !== ROWS && (
                        <label className="text-xs text-gray-600">
                            As
                            <select value={how} onChange={(e) => setHow(e.target.value as 'sum' | 'avg')} className="mt-1 block rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-sm">
                                <option value="sum">Total</option>
                                <option value="avg">Average</option>
                            </select>
                        </label>
                    )}
                </div>

                <div className="mt-4 space-y-2" role="img" aria-label={`${valueName} by ${data.columns[groupBy]}`}>
                    {bars.map((b) => (
                        <div key={b.label} className="flex items-center gap-3 text-sm">
                            <span className="w-32 shrink-0 truncate text-right text-gray-700 sm:w-44" title={b.label}>
                                {b.label}
                            </span>
                            <div className="h-6 flex-1 rounded bg-gray-100">
                                <div className="h-6 rounded bg-green-700" style={{ width: `${Math.max((b.amount / max) * 100, b.amount > 0 ? 1.5 : 0)}%` }} />
                            </div>
                            <span className="w-20 shrink-0 text-right font-medium text-green-950">{format(b.amount)}</span>
                        </div>
                    ))}
                </div>
                <p className="mt-2 text-xs text-gray-500">
                    {valueName}, by {data.columns[groupBy]}. The {TOP} biggest are shown.
                </p>
            </div>

            <div>
                <h4 className="mb-2 text-sm font-semibold text-green-900">First rows</h4>
                <div className="max-h-72 overflow-auto rounded-lg border border-gray-200">
                    <table className="w-full min-w-max text-left text-xs">
                        <thead className="sticky top-0 bg-green-50 text-gray-600">
                            <tr>
                                {data.columns.map((c) => (
                                    <th key={c} className="px-3 py-2 font-semibold">
                                        {c}
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {data.rows.slice(0, 20).map((r, i) => (
                                <tr key={i} className="border-t border-gray-100">
                                    {r.map((cell, j) => (
                                        <td key={j} className="max-w-[16rem] truncate px-3 py-1.5 text-gray-800" title={cell}>
                                            {cell}
                                        </td>
                                    ))}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
                {data.rows.length > 20 && <p className="mt-1 text-xs text-gray-500">Showing 20 of {data.rows.length} rows. Download the file to see them all.</p>}
            </div>
        </div>
    )
}

export default DatasetViewer
