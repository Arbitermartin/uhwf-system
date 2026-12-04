import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { FaFolderOpen, FaPlus, FaSearch } from 'react-icons/fa'
import { useAuth } from '../../hooks/useAuth'
import { getErrorMessage } from '../../services/api'
import { kindLabel, kindTag, listDocs, roleName, stageLabel, stageTag, when } from '../../services/library'
import type { DocKind, DocList, DocStage } from '../../services/library'
import DocumentView from './library/DocumentView'
import UploadModal from './library/UploadModal'

const PAGE_SIZE = 12

type Scope = 'library' | 'mine' | 'review'

const stageChips: DocStage[] = ['submitted', 'in_review', 'changes_requested', 'approved', 'rejected']

// Research, datasets and reports. Everyone hands in documents. ICT and administrators review them, stage by stage.
// An approved document joins the library that everybody can read.
const LibraryPage = () => {
    const { user } = useAuth()
    const isReviewer = user?.role === 'ict' || user?.role === 'admin'
    const [searchParams, setSearchParams] = useSearchParams()

    const [scope, setScope] = useState<Scope>(isReviewer ? 'review' : 'library')
    const [stage, setStage] = useState<DocStage | ''>(isReviewer ? 'submitted' : '')
    const [kind, setKind] = useState<DocKind | ''>('')
    const [searchInput, setSearchInput] = useState('')
    const [search, setSearch] = useState('')
    const [page, setPage] = useState(1)
    const [reloadKey, setReloadKey] = useState(0)

    // a link in a notification looks like ...?doc=12 and opens that document straight away
    const [openId, setOpenId] = useState<number | null>(() => {
        const n = Number(searchParams.get('doc'))
        return Number.isInteger(n) && n > 0 ? n : null
    })
    const [uploading, setUploading] = useState(false)

    const [data, setData] = useState<DocList | null>(null)
    const [error, setError] = useState('')
    const [notice, setNotice] = useState('')

    useEffect(() => {
        if (searchParams.has('doc')) setSearchParams({}, { replace: true })
        // this must run once, when the page opens
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])

    useEffect(() => {
        const t = window.setTimeout(() => {
            setSearch(searchInput.trim())
            setPage(1)
        }, 300)
        return () => window.clearTimeout(t)
    }, [searchInput])

    useEffect(() => {
        let cancelled = false
        listDocs({ scope, kind: kind || undefined, stage: scope === 'library' ? undefined : stage || undefined, search: search || undefined, page, pageSize: PAGE_SIZE })
            .then((res) => {
                if (!cancelled) {
                    setData(res)
                    setError('')
                }
            })
            .catch((err) => {
                if (!cancelled) setError(getErrorMessage(err, 'Could not load the documents.'))
            })
        return () => {
            cancelled = true
        }
    }, [scope, stage, kind, search, page, reloadKey])

    useEffect(() => {
        if (data && data.documents.length === 0 && page > 1) setPage(page - 1)
    }, [data, page])

    const refresh = () => setReloadKey((k) => k + 1)

    if (openId !== null) {
        return (
            <DocumentView
                id={openId}
                onBack={() => setOpenId(null)}
                onChanged={refresh}
                onDeleted={() => {
                    setOpenId(null)
                    setNotice('The document was deleted.')
                    refresh()
                }}
            />
        )
    }

    const tabs: { key: Scope; label: string }[] = [
        { key: 'library', label: 'Library' },
        { key: 'mine', label: 'My documents' },
        ...(isReviewer ? [{ key: 'review' as const, label: 'To review' }] : []),
    ]
    const totalPages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1

    return (
        <div className="mx-auto max-w-4xl space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                    <h1 className="text-2xl font-bold text-green-950">Library</h1>
                    <p className="text-sm text-gray-500">Research, datasets and reports. Hand in yours: it is reviewed step by step, and then everybody can read it.</p>
                </div>
                <button
                    type="button"
                    onClick={() => {
                        setNotice('')
                        setUploading(true)
                    }}
                    className="inline-flex items-center gap-2 rounded-lg bg-amber-400 px-4 py-2 text-sm font-semibold text-green-950 hover:bg-amber-300"
                >
                    <FaPlus className="h-3 w-3" /> Hand in a document
                </button>
            </div>

            <div className="flex gap-2 border-b border-gray-200" role="tablist" aria-label="Documents">
                {tabs.map((t) => (
                    <button
                        key={t.key}
                        type="button"
                        role="tab"
                        aria-selected={scope === t.key}
                        onClick={() => {
                            setScope(t.key)
                            setStage(t.key === 'review' ? 'submitted' : '')
                            setPage(1)
                            setNotice('')
                        }}
                        className={`-mb-px border-b-2 px-5 py-2.5 text-sm font-semibold ${scope === t.key ? 'border-amber-400 text-green-950' : 'border-transparent text-gray-500 hover:text-green-900'}`}
                    >
                        {t.label}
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

            <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
                {scope !== 'library' && (
                    <div className="mb-4 flex flex-wrap gap-2">
                        <button
                            type="button"
                            aria-pressed={stage === ''}
                            onClick={() => {
                                setStage('')
                                setPage(1)
                            }}
                            className={`rounded-full border px-3 py-1 text-xs font-medium ${stage === '' ? 'border-green-900 bg-green-900 text-white' : 'border-green-200 text-green-900 hover:bg-green-50'}`}
                        >
                            All
                        </button>
                        {stageChips.map((s) => (
                            <button
                                key={s}
                                type="button"
                                aria-pressed={stage === s}
                                onClick={() => {
                                    setStage(s)
                                    setPage(1)
                                }}
                                className={`rounded-full border px-3 py-1 text-xs font-medium ${stage === s ? 'border-green-900 bg-green-900 text-white' : 'border-green-200 text-green-900 hover:bg-green-50'}`}
                            >
                                {stageLabel[s]}
                                {data && <span className="ml-1 opacity-80">{data.counts[s]}</span>}
                            </button>
                        ))}
                    </div>
                )}

                <div className="flex flex-wrap items-center gap-3">
                    <div className="flex min-w-[14rem] max-w-sm flex-1 items-center gap-2 rounded-lg bg-green-50 px-3">
                        <FaSearch className="h-3.5 w-3.5 text-gray-400" />
                        <input type="text" value={searchInput} onChange={(e) => setSearchInput(e.target.value)} placeholder="Search by title or topic" aria-label="Search documents" className="w-full bg-transparent py-2 text-sm outline-none placeholder:text-gray-400" />
                    </div>
                    <select
                        value={kind}
                        onChange={(e) => {
                            setKind(e.target.value as DocKind | '')
                            setPage(1)
                        }}
                        aria-label="Filter by kind"
                        className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-700"
                    >
                        <option value="">All kinds</option>
                        {(Object.keys(kindLabel) as DocKind[]).map((k) => (
                            <option key={k} value={k}>
                                {kindLabel[k]}
                            </option>
                        ))}
                    </select>
                </div>

                {!data && !error && <p className="py-10 text-center text-sm text-gray-500">Loading...</p>}
                {data && data.documents.length === 0 && (
                    <div className="mt-4 rounded-xl border border-dashed border-green-200 bg-green-50 p-10 text-center">
                        <FaFolderOpen className="mx-auto h-8 w-8 text-green-300" />
                        <p className="mt-3 text-gray-600">
                            {search || kind ? 'No document matches.' : scope === 'library' ? 'Nothing has been approved yet.' : scope === 'mine' ? 'You have not handed in a document yet.' : 'No documents here. You are up to date.'}
                        </p>
                    </div>
                )}

                <ul className="mt-3 divide-y divide-gray-100">
                    {data?.documents.map((d) => (
                        <li key={d.id}>
                            <button
                                type="button"
                                onClick={() => {
                                    setNotice('')
                                    setOpenId(d.id)
                                }}
                                className="flex w-full flex-wrap items-start gap-3 px-1 py-3 text-left hover:bg-green-50"
                            >
                                <span className={`mt-0.5 rounded px-2 py-0.5 text-xs font-semibold ${kindTag[d.kind]}`}>{kindLabel[d.kind]}</span>
                                <span className="min-w-0 flex-1">
                                    <span className="block font-medium text-green-950">{d.title}</span>
                                    <span className="block truncate text-sm text-gray-600">{d.excerpt}</span>
                                    <span className="block text-xs text-gray-500">
                                        {d.mine ? 'You' : `${d.author} (${roleName[d.authorRole] ?? d.authorRole})`} · {when(d.updatedAt)}
                                        {d.versions > 1 ? ` · ${d.versions} versions` : ''}
                                    </span>
                                </span>
                                {scope !== 'library' && <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${stageTag[d.stage]}`}>{stageLabel[d.stage]}</span>}
                            </button>
                        </li>
                    ))}
                </ul>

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

            {uploading && (
                <UploadModal
                    onClose={() => setUploading(false)}
                    onDone={(id) => {
                        setUploading(false)
                        setNotice('Your document was handed in. ICT and the administrators were told. You get an email now, and again at every step.')
                        setScope('mine')
                        setStage('')
                        refresh()
                        setOpenId(id)
                    }}
                />
            )}
        </div>
    )
}

export default LibraryPage
