import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { FaFlask, FaPlus } from 'react-icons/fa'
import { useAuth } from '../../hooks/useAuth'
import { getErrorMessage } from '../../services/api'
import { listResearch, listTopics, toggleTopic } from '../../services/research'
import type { ResearchRow, ResearchStatus, TopicRow } from '../../services/research'
import Pager from '../../components/pager'
import ResearchDetail from './research/ResearchDetail'
import StartResearchModal from './research/StartResearchModal'
import TopicFormModal from './research/TopicFormModal'
import { fmtDate, statusLabel, statusTag } from './research/researchLabels'

type Tab = 'research' | 'topics'
const STATUS_TABS: { id: '' | ResearchStatus; label: string }[] = [
    { id: '', label: 'All' },
    { id: 'submitted', label: 'Submitted' },
    { id: 'in_review', label: 'In review' },
    { id: 'changes_needed', label: 'Changes needed' },
    { id: 'scored', label: 'Scored' },
    { id: 'implementation', label: 'Implementation' },
    { id: 'completed', label: 'Completed' },
]

const ResearchPage = () => {
    const { user } = useAuth()
    const isStudent = user?.role === 'student'
    const [params, setParams] = useSearchParams()

    const [tab, setTab] = useState<Tab>('research')
    const [openId, setOpenId] = useState<number | null>(() => {
        const n = Number(params.get('open'))
        return Number.isInteger(n) && n > 0 ? n : null
    })

    const [status, setStatus] = useState<'' | ResearchStatus>('')
    const [q, setQ] = useState('')
    const [search, setSearch] = useState('')
    const [page, setPage] = useState(1)
    const [rows, setRows] = useState<ResearchRow[]>([])
    const [total, setTotal] = useState(0)
    const [pageSize, setPageSize] = useState(10)
    const [counts, setCounts] = useState<Record<string, number>>({})

    const [topicPage, setTopicPage] = useState(1)
    const [topics, setTopics] = useState<TopicRow[]>([])
    const [topicTotal, setTopicTotal] = useState(0)

    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')
    const [note, setNote] = useState('')
    const [topicForm, setTopicForm] = useState(false)
    const [starting, setStarting] = useState<{ topic: TopicRow | null } | null>(null)

    const loadResearch = useCallback(async () => {
        try {
            const r = await listResearch({ status: status || undefined, search: search || undefined, page })
            setRows(r.research); setTotal(r.total); setPageSize(r.pageSize); setCounts(r.counts); setError('')
        } catch (err) {
            setError(getErrorMessage(err, 'Could not load the research.'))
        } finally {
            setLoading(false)
        }
    }, [status, search, page])

    const loadTopics = useCallback(async () => {
        try {
            const r = await listTopics({ page: topicPage })
            setTopics(r.topics); setTopicTotal(r.total); setError('')
        } catch (err) {
            setError(getErrorMessage(err, 'Could not load the topics.'))
        } finally {
            setLoading(false)
        }
    }, [topicPage])

    useEffect(() => { void loadResearch() }, [loadResearch])
    useEffect(() => { if (tab === 'topics') void loadTopics() }, [tab, loadTopics])

    const closeDetail = () => {
        setOpenId(null)
        if (params.has('open')) { params.delete('open'); setParams(params, { replace: true }) }
    }

    const toggle = async (t: TopicRow) => {
        try { await toggleTopic(t.id); void loadTopics() } catch (err) { setError(getErrorMessage(err, 'Could not change the topic.')) }
    }

    const btn = 'rounded-lg border px-4 py-2 text-sm font-medium'

    return (
        <div className="mx-auto max-w-5xl space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h1 className="flex items-center gap-2 text-2xl font-bold text-green-950"><FaFlask className="h-5 w-5" /> Research Center</h1>
                    <p className="text-sm text-gray-500">
                        {isStudent ? 'Take a topic or propose your own, upload your research and dataset, and improve it with feedback until it is scored.' : 'Post topics, review research, give feedback and the final score, and follow implementation.'}
                    </p>
                </div>
                <div className="flex gap-2">
                    {isStudent ? (
                        <button type="button" onClick={() => setStarting({ topic: null })} className="inline-flex items-center gap-2 rounded-lg bg-amber-400 px-4 py-2 text-sm font-semibold text-green-950 hover:bg-amber-300">
                            <FaPlus className="h-3.5 w-3.5" /> Propose research
                        </button>
                    ) : (
                        <button type="button" onClick={() => setTopicForm(true)} className="inline-flex items-center gap-2 rounded-lg bg-amber-400 px-4 py-2 text-sm font-semibold text-green-950 hover:bg-amber-300">
                            <FaPlus className="h-3.5 w-3.5" /> Post a topic
                        </button>
                    )}
                </div>
            </div>

            <div className="flex gap-2">
                {(['research', 'topics'] as Tab[]).map((t) => (
                    <button key={t} type="button" aria-pressed={tab === t} onClick={() => setTab(t)}
                        className={`${btn} ${tab === t ? 'border-green-900 bg-green-900 text-white' : 'border-green-200 bg-white text-green-900 hover:bg-green-50'}`}>
                        {t === 'research' ? (isStudent ? 'My research' : 'Research') : 'Topics'}
                    </button>
                ))}
            </div>

            {note && <p role="status" className="rounded-lg bg-green-50 px-3 py-2 text-sm text-green-800">{note}</p>}
            {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}

            {tab === 'research' && (
                <>
                    <div className="flex flex-wrap gap-2">
                        {STATUS_TABS.map((s) => (
                            <button key={s.id || 'all'} type="button" aria-pressed={status === s.id} onClick={() => { setStatus(s.id); setPage(1) }}
                                className={`rounded-full border px-3 py-1 text-xs font-medium ${status === s.id ? 'border-green-900 bg-green-900 text-white' : 'border-green-200 bg-white text-green-900 hover:bg-green-50'}`}>
                                {s.label} ({counts[s.id || 'all'] ?? 0})
                            </button>
                        ))}
                    </div>
                    <form onSubmit={(e) => { e.preventDefault(); setPage(1); setSearch(q.trim()) }} className="flex gap-2">
                        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={isStudent ? 'Search my research' : 'Search by title or student'} className="min-w-0 flex-1 rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-green-500" />
                        <button type="submit" className={`${btn} border-green-900 text-green-900 hover:bg-green-50`}>Search</button>
                    </form>

                    <section className="rounded-xl border border-gray-200 bg-white shadow-sm">
                        {loading ? <p className="p-6 text-center text-sm text-gray-500">Loading...</p>
                            : total === 0 ? <p className="p-6 text-center text-sm text-gray-500">{isStudent ? 'You have no research yet. Take a topic or propose your own.' : 'No research here yet.'}</p>
                                : (
                                    <ul className="divide-y divide-gray-100">
                                        {rows.map((r) => (
                                            <li key={r.id} className="flex flex-wrap items-center gap-3 p-4">
                                                <div className="min-w-0 flex-1">
                                                    <p className="truncate font-medium text-green-950">{r.title}</p>
                                                    <p className="truncate text-xs text-gray-500">
                                                        {isStudent ? `Supervisor: ${r.supervisor ?? 'not yet'}` : `${r.student} · Supervisor: ${r.supervisor ?? 'not yet'}`}
                                                        {r.topic ? ` · ${r.topic}` : ' · Own proposal'} · {r.versions} upload{r.versions === 1 ? '' : 's'} · {fmtDate(r.updatedAt)}
                                                    </p>
                                                </div>
                                                {r.finalScore !== null && <span className="text-sm font-semibold text-green-900">{r.finalScore}/{r.maxScore}</span>}
                                                <span className={`rounded px-2 py-0.5 text-xs font-medium ${statusTag[r.status]}`}>{statusLabel[r.status]}</span>
                                                <button type="button" onClick={() => setOpenId(r.id)} aria-label={`Open ${r.title}`} className="rounded-md border border-green-900 px-3 py-1.5 text-xs font-medium text-green-900 hover:bg-green-50">Open</button>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                    </section>
                    <Pager page={page} total={total} pageSize={pageSize} onChange={setPage} />
                </>
            )}

            {tab === 'topics' && (
                <>
                    <section className="space-y-3">
                        {topics.length === 0 && !loading && <p className="rounded-xl border border-gray-200 bg-white p-6 text-center text-sm text-gray-500">No topics have been posted yet.</p>}
                        {topics.map((t) => (
                            <article key={t.id} className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
                                <div className="flex flex-wrap items-start justify-between gap-3">
                                    <div className="min-w-0 flex-1">
                                        <h2 className="font-semibold text-green-950">{t.title}</h2>
                                        <p className="mt-1 text-xs text-gray-500">
                                            Posted by {t.createdBy}{t.course ? ` · ${t.course.code} ${t.course.title}` : ''}{t.deadline ? ` · Deadline ${fmtDate(t.deadline)}` : ''} · Max score {t.maxScore}
                                            {!isStudent ? ` · ${t.researchCount} taken` : ''}
                                        </p>
                                    </div>
                                    {!t.open && <span className="rounded bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-600">Closed</span>}
                                </div>
                                <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-gray-700">{t.description}</p>
                                <div className="mt-4 flex flex-wrap gap-2">
                                    {isStudent && (t.taken ? (
                                        <button type="button" onClick={() => setOpenId(t.taken)} className={`${btn} border-green-900 text-green-900 hover:bg-green-50`}>Open my research</button>
                                    ) : (
                                        <button type="button" onClick={() => setStarting({ topic: t })} className="rounded-lg bg-amber-400 px-4 py-2 text-sm font-semibold text-green-950 hover:bg-amber-300">Take this topic</button>
                                    ))}
                                    {t.canManage && (
                                        <button type="button" onClick={() => void toggle(t)} className={`${btn} border-gray-300 text-gray-700 hover:bg-gray-50`}>{t.open ? 'Close topic' : 'Open topic again'}</button>
                                    )}
                                </div>
                            </article>
                        ))}
                    </section>
                    <Pager page={topicPage} total={topicTotal} pageSize={10} onChange={setTopicPage} />
                </>
            )}

            {openId !== null && <ResearchDetail id={openId} onClose={closeDetail} onChanged={() => { void loadResearch(); if (tab === 'topics') void loadTopics() }} />}
            {topicForm && <TopicFormModal onClose={() => setTopicForm(false)} onSaved={(m) => { setTopicForm(false); setNote(m); setTab('topics'); void loadTopics() }} />}
            {starting && (
                <StartResearchModal
                    topic={starting.topic}
                    onClose={() => setStarting(null)}
                    onStarted={(id) => { setStarting(null); setTab('research'); void loadResearch(); void loadTopics(); setOpenId(id) }}
                />
            )}
        </div>
    )
}

export default ResearchPage