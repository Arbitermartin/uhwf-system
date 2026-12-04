import { useEffect, useState } from 'react'
import { FaCheckCircle, FaMapMarkerAlt } from 'react-icons/fa'
import { getErrorMessage } from '../../services/api'
import { badgeParts, eventWhen } from '../../services/content'
import { cancelRegistration, listPortalEvents, registerForEvent } from '../../services/portal'
import type { PortalEvent, PortalEventList } from '../../services/portal'

type Tab = 'upcoming' | 'mine' | 'past'

const tabs: { key: Tab; label: string }[] = [
    { key: 'upcoming', label: 'Upcoming' },
    { key: 'mine', label: 'My registrations' },
    { key: 'past', label: 'Past' },
]

// Events inside the dashboard. A member registers here, without leaving.
const MemberEvents = () => {
    const [tab, setTab] = useState<Tab>('upcoming')
    const [page, setPage] = useState(1)
    const [reloadKey, setReloadKey] = useState(0)
    const [data, setData] = useState<PortalEventList | null>(null)
    const [error, setError] = useState('')
    const [notice, setNotice] = useState('')
    const [busyId, setBusyId] = useState<number | null>(null)
    const [armedId, setArmedId] = useState<number | null>(null)

    useEffect(() => {
        let cancelled = false
        listPortalEvents(tab, page)
            .then((res) => {
                if (!cancelled) {
                    setData(res)
                    setError('')
                }
            })
            .catch((err) => {
                if (!cancelled) setError(getErrorMessage(err, 'Could not load the events.'))
            })
        return () => {
            cancelled = true
        }
    }, [tab, page, reloadKey])

    useEffect(() => {
        if (data && data.events.length === 0 && page > 1) setPage(page - 1)
    }, [data, page])

    const register = async (e: PortalEvent) => {
        setBusyId(e.id)
        setError('')
        setNotice('')
        try {
            await registerForEvent(e.id)
            setNotice(`You are registered for "${e.title}".`)
            setReloadKey((k) => k + 1)
        } catch (err) {
            setError(getErrorMessage(err, 'Could not register you.'))
            setReloadKey((k) => k + 1) // the list may be out of date (for example, already registered in another tab)
        } finally {
            setBusyId(null)
        }
    }

    const cancel = async (e: PortalEvent) => {
        if (armedId !== e.id) {
            setArmedId(e.id)
            window.setTimeout(() => setArmedId((cur) => (cur === e.id ? null : cur)), 4000)
            return
        }
        setArmedId(null)
        setBusyId(e.id)
        setError('')
        setNotice('')
        try {
            await cancelRegistration(e.id)
            setNotice(`Your registration for "${e.title}" was cancelled.`)
            setReloadKey((k) => k + 1)
        } catch (err) {
            setError(getErrorMessage(err, 'Could not cancel your registration.'))
            setReloadKey((k) => k + 1)
        } finally {
            setBusyId(null)
        }
    }

    const totalPages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1

    return (
        <div className="mx-auto max-w-3xl space-y-4">
            <div>
                <h1 className="text-2xl font-bold text-green-950">Events</h1>
                <p className="text-sm text-gray-500">See what is coming and register with one click. You stay in your dashboard.</p>
            </div>

            <div className="flex flex-wrap gap-2 border-b border-gray-200" role="tablist" aria-label="Events">
                {tabs.map((t) => (
                    <button
                        key={t.key}
                        type="button"
                        role="tab"
                        aria-selected={tab === t.key}
                        onClick={() => {
                            setTab(t.key)
                            setPage(1)
                            setNotice('')
                        }}
                        className={`-mb-px border-b-2 px-4 py-2.5 text-sm font-semibold ${tab === t.key ? 'border-amber-400 text-green-950' : 'border-transparent text-gray-500 hover:text-green-900'
                            }`}
                    >
                        {t.label}
                        {data && t.key !== 'past' && <span className="ml-1.5 rounded-full bg-green-100 px-1.5 text-xs text-green-800">{data.counts[t.key]}</span>}
                    </button>
                ))}
            </div>

            {notice && (
                <p role="status" className="rounded-lg bg-green-50 px-4 py-2.5 text-sm text-green-800">
                    {notice}
                </p>
            )}
            {error && (
                <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
                    {error}
                </p>
            )}

            {!data && !error && <p className="py-10 text-center text-sm text-gray-500">Loading...</p>}
            {data && data.events.length === 0 && (
                <p className="rounded-xl border border-dashed border-green-200 bg-green-50 p-10 text-center text-gray-600">
                    {tab === 'mine' ? 'You have not registered for an event yet.' : tab === 'past' ? 'No past events.' : 'There are no upcoming events right now.'}
                </p>
            )}

            <ul className="space-y-3">
                {data?.events.map((e) => {
                    const badge = badgeParts(e.date)
                    return (
                        <li key={e.id} className="flex flex-wrap gap-4 rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
                            <span className={`flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-lg text-white ${e.upcoming ? 'bg-green-800' : 'bg-gray-400'}`}>
                                <span className="text-xl font-bold leading-none">{badge.day}</span>
                                <span className="text-xs tracking-wide">{badge.month}</span>
                            </span>
                            <div className="min-w-0 flex-1">
                                <h2 className="font-semibold text-green-950">{e.title}</h2>
                                <p className="text-sm text-gray-600">{eventWhen(e)}</p>
                                <p className="mt-0.5 flex items-center gap-1.5 text-sm text-gray-500">
                                    <FaMapMarkerAlt className="h-3 w-3" /> {e.location}
                                </p>
                                {e.description && <p className="mt-2 whitespace-pre-line text-sm text-gray-700">{e.description}</p>}
                                <p className="mt-2 text-xs text-gray-500">
                                    {e.registrationCount} {e.registrationCount === 1 ? 'person' : 'people'} registered
                                </p>
                            </div>
                            {e.upcoming && (
                                <div className="flex shrink-0 flex-col items-stretch justify-center gap-2 sm:items-end">
                                    {e.registered ? (
                                        <>
                                            <span className="inline-flex items-center gap-2 text-sm font-semibold text-green-700">
                                                <FaCheckCircle className="h-4 w-4" /> You are registered
                                            </span>
                                            <button
                                                type="button"
                                                disabled={busyId === e.id}
                                                onClick={() => void cancel(e)}
                                                className={`rounded-lg border px-3 py-1.5 text-xs font-medium disabled:opacity-60 ${armedId === e.id ? 'border-red-700 bg-red-700 text-white' : 'border-red-600 text-red-700 hover:bg-red-50'
                                                    }`}
                                            >
                                                {armedId === e.id ? 'Confirm: cancel' : 'Cancel registration'}
                                            </button>
                                        </>
                                    ) : (
                                        <button
                                            type="button"
                                            disabled={busyId === e.id}
                                            onClick={() => void register(e)}
                                            className="rounded-lg bg-amber-400 px-5 py-2 text-sm font-semibold text-green-950 hover:bg-amber-300 disabled:opacity-60"
                                        >
                                            {busyId === e.id ? 'Registering...' : 'Register'}
                                        </button>
                                    )}
                                </div>
                            )}
                        </li>
                    )
                })}
            </ul>

            {data && data.total > data.pageSize && (
                <div className="flex items-center justify-between text-sm text-gray-600">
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
        </div>
    )
}

export default MemberEvents
