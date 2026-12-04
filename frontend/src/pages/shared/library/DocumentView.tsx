import { useCallback, useEffect, useRef, useState } from 'react'
import type { ChangeEvent } from 'react'
import { FaArrowLeft, FaCheck, FaDownload, FaPaperclip, FaTrash } from 'react-icons/fa'
import { getErrorMessage } from '../../../services/api'
import {
    DOC_FILE_MAX,
    deleteDoc,
    docFileLink,
    fileHint,
    getDoc,
    handInVersion,
    kindLabel,
    kindTag,
    reviewDoc,
    roleName,
    sizeText,
    stageLabel,
    stageTag,
    when,
} from '../../../services/library'
import type { DocDetail, DocStage, ReviewDecision } from '../../../services/library'
import DatasetViewer from './DatasetViewer'

const steps = ['Submitted', 'In review', 'Approved']
const reached: Record<DocStage, number> = { submitted: 0, in_review: 1, changes_requested: 1, approved: 2, rejected: -1 }

const banner: Record<DocStage, { mine: string; other: string; cls: string }> = {
    submitted: { mine: 'Your document is waiting for a reviewer.', other: 'Waiting for a reviewer.', cls: 'bg-sky-50 text-sky-900' },
    in_review: { mine: 'A reviewer is reading your document now.', other: 'A reviewer is reading this document.', cls: 'bg-purple-50 text-purple-900' },
    changes_requested: {
        mine: 'The reviewer asked for changes. Read the comment below, change your document, and hand in a new version.',
        other: 'The author is making the changes the reviewer asked for.',
        cls: 'border border-amber-300 bg-amber-50 text-amber-900',
    },
    approved: { mine: 'Approved. Your document is in the library, and everybody can read it.', other: 'Approved.', cls: 'bg-green-50 text-green-800' },
    rejected: { mine: 'This document was not accepted. Read the comment below.', other: 'This document was not accepted.', cls: 'bg-red-50 text-red-800' },
}

// What a reviewer can do at each stage
const actionsFor: Record<DocStage, { decision: ReviewDecision; label: string; cls: string }[]> = {
    submitted: [
        { decision: 'start_review', label: 'Start review', cls: 'border border-purple-700 text-purple-900 hover:bg-purple-50' },
        { decision: 'request_changes', label: 'Request changes', cls: 'border border-amber-600 text-amber-800 hover:bg-amber-50' },
        { decision: 'approve', label: 'Approve', cls: 'bg-green-800 text-white hover:bg-green-900' },
        { decision: 'reject', label: 'Reject', cls: 'border border-red-600 text-red-700 hover:bg-red-50' },
    ],
    in_review: [
        { decision: 'request_changes', label: 'Request changes', cls: 'border border-amber-600 text-amber-800 hover:bg-amber-50' },
        { decision: 'approve', label: 'Approve', cls: 'bg-green-800 text-white hover:bg-green-900' },
        { decision: 'reject', label: 'Reject', cls: 'border border-red-600 text-red-700 hover:bg-red-50' },
    ],
    changes_requested: [{ decision: 'reject', label: 'Reject', cls: 'border border-red-600 text-red-700 hover:bg-red-50' }],
    approved: [],
    rejected: [],
}

const done: Record<ReviewDecision, string> = {
    start_review: 'Review started. The author was told.',
    request_changes: 'Changes requested. The author was told.',
    approve: 'Approved. The document is now in the library.',
    reject: 'Rejected. The author was told.',
    comment: 'Comment sent.',
}

const DocumentView = ({ id, onBack, onChanged, onDeleted }: { id: number; onBack: () => void; onChanged: () => void; onDeleted: () => void }) => {
    const [doc, setDoc] = useState<DocDetail | null>(null)
    const [loadError, setLoadError] = useState('')
    const [comment, setComment] = useState('')
    const [file, setFile] = useState<File | null>(null)
    const [note, setNote] = useState('')
    const [fileError, setFileError] = useState('')
    const [error, setError] = useState('')
    const [notice, setNotice] = useState('')
    const [busy, setBusy] = useState(false)
    const [armed, setArmed] = useState(false)
    const armTimer = useRef<number | undefined>(undefined)

    const load = useCallback(async () => {
        try {
            setDoc(await getDoc(id))
            setLoadError('')
        } catch (err) {
            setLoadError(getErrorMessage(err, 'Could not open this document.'))
        }
    }, [id])

    useEffect(() => {
        void load()
        return () => window.clearTimeout(armTimer.current)
    }, [load])

    const decide = async (decision: ReviewDecision) => {
        setBusy(true)
        setError('')
        setNotice('')
        try {
            await reviewDoc(id, decision, comment.trim())
            setComment('')
            setNotice(done[decision])
            await load()
            onChanged()
        } catch (err) {
            setError(getErrorMessage(err, 'That did not work. Please try again.'))
        } finally {
            setBusy(false)
        }
    }

    const pick = (e: ChangeEvent<HTMLInputElement>) => {
        const picked = e.target.files?.[0] ?? null
        e.target.value = ''
        if (!picked || !doc) return
        const name = picked.name.toLowerCase()
        const fine = doc.kind === 'dataset' ? name.endsWith('.csv') : name.endsWith('.pdf') || name.endsWith('.docx')
        if (!fine) {
            setFile(null)
            return setFileError(`A ${kindLabel[doc.kind].toLowerCase()} must be ${fileHint[doc.kind]}.`)
        }
        if (picked.size > DOC_FILE_MAX) {
            setFile(null)
            return setFileError('The file is larger than 10 MB.')
        }
        setFile(picked)
        setFileError('')
    }

    const newVersion = async () => {
        if (!file) return setFileError('Choose your file first.')
        setBusy(true)
        setError('')
        setNotice('')
        try {
            await handInVersion(id, file, note)
            setFile(null)
            setNote('')
            setNotice('Your new version was handed in. The reviewers were told.')
            await load()
            onChanged()
        } catch (err) {
            setError(getErrorMessage(err, 'Could not hand in the new version.'))
        } finally {
            setBusy(false)
        }
    }

    const remove = async () => {
        if (!armed) {
            setArmed(true)
            window.clearTimeout(armTimer.current)
            armTimer.current = window.setTimeout(() => setArmed(false), 4000)
            return
        }
        setBusy(true)
        try {
            await deleteDoc(id)
            onDeleted()
        } catch (err) {
            setError(getErrorMessage(err, 'Could not delete the document.'))
            setArmed(false)
            setBusy(false)
        }
    }

    return (
        <div className="mx-auto max-w-3xl space-y-4">
            <button type="button" onClick={onBack} className="inline-flex items-center gap-2 text-sm text-gray-500 hover:text-green-700">
                <FaArrowLeft className="h-3 w-3" /> Back to the list
            </button>

            {loadError && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{loadError}</p>}
            {!doc && !loadError && <p className="py-8 text-center text-sm text-gray-500">Loading...</p>}

            {doc && (
                <>
                    <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
                        <div className="flex flex-wrap items-center gap-2">
                            <span className={`rounded px-2.5 py-0.5 text-xs font-semibold ${kindTag[doc.kind]}`}>{kindLabel[doc.kind]}</span>
                            <span className={`rounded-full px-3 py-0.5 text-xs font-semibold ${stageTag[doc.stage]}`}>{stageLabel[doc.stage]}</span>
                        </div>
                        <h1 className="mt-2 text-2xl font-bold text-green-950">{doc.title}</h1>
                        <p className="mt-1 text-sm text-gray-500">
                            {doc.mine ? 'Handed in by you' : `${doc.author.name} (${roleName[doc.author.role] ?? doc.author.role})`} · {when(doc.createdAt)}
                            {doc.approvedAt && ` · approved ${when(doc.approvedAt)}`}
                        </p>
                        <p className="mt-4 whitespace-pre-line text-base leading-relaxed text-gray-800">{doc.summary}</p>

                        {/* the stages */}
                        {doc.stage !== 'rejected' && (
                            <ol className="mt-6 flex items-start" aria-label="Stage of this document">
                                {steps.map((name, i) => {
                                    const on = i <= reached[doc.stage]
                                    return (
                                        <li key={name} className="flex min-w-0 flex-1 flex-col items-center">
                                            <span className={`flex h-7 w-7 items-center justify-center rounded-full text-xs ${on ? 'bg-green-800 text-white' : 'bg-gray-100 text-gray-500'}`}>
                                                {on ? <FaCheck className="h-3 w-3" /> : i + 1}
                                            </span>
                                            <span className="mt-1 text-center text-xs text-gray-600">{name}</span>
                                        </li>
                                    )
                                })}
                            </ol>
                        )}
                    </div>

                    <p role="status" className={`rounded-lg p-3 text-sm ${banner[doc.stage].cls}`}>
                        {doc.mine ? banner[doc.stage].mine : banner[doc.stage].other}
                    </p>
                    {notice && (
                        <p role="status" className="rounded-lg bg-green-50 px-4 py-2.5 text-sm text-green-800">
                            {notice}
                        </p>
                    )}
                    {error && (
                        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                            {error}
                        </p>
                    )}

                    <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
                        <h2 className="text-sm font-semibold text-green-900">{doc.versions.length > 1 ? `Files (${doc.versions.length} versions)` : 'File'}</h2>
                        <ul className="mt-2 divide-y divide-gray-100">
                            {doc.versions.map((v, i) => (
                                <li key={v.id} className="flex flex-wrap items-center gap-3 py-2.5 text-sm">
                                    <div className="min-w-0 flex-1">
                                        <p className="break-all font-medium text-green-950">
                                            {v.fileName} {i === 0 && <span className="ml-1 rounded bg-green-100 px-1.5 py-0.5 text-xs font-semibold text-green-800">Current</span>}
                                        </p>
                                        <p className="text-xs text-gray-500">
                                            {when(v.createdAt)} · {sizeText(v.sizeBytes)}
                                            {v.note ? ` · ${v.note}` : ''}
                                        </p>
                                    </div>
                                    <a href={docFileLink(doc.id, v.id)} className="inline-flex items-center gap-2 rounded-lg border border-green-900 px-3 py-1.5 text-xs font-medium text-green-900 hover:bg-green-50">
                                        <FaDownload className="h-3 w-3" /> Download
                                    </a>
                                </li>
                            ))}
                        </ul>
                    </section>

                    {doc.kind === 'dataset' && (
                        <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
                            <h2 className="mb-3 text-sm font-semibold text-green-900">Data</h2>
                            <DatasetViewer key={doc.versions[0]?.id} docId={doc.id} />
                        </section>
                    )}

                    {doc.reviews.length > 0 && (
                        <section>
                            <h2 className="mb-2 text-sm font-semibold text-green-900">Review ({doc.reviews.length})</h2>
                            <ul className="space-y-2">
                                {doc.reviews.map((r) => (
                                    <li key={r.id} className="rounded-lg border border-gray-200 bg-white p-3">
                                        <div className="flex flex-wrap items-center gap-2 text-xs text-gray-500">
                                            <span className="font-semibold text-green-950">{r.reviewer}</span>
                                            <span>{roleName[r.reviewerRole] ?? r.reviewerRole}</span>
                                            {r.decision && <span className={`rounded-full px-2 py-0.5 font-semibold ${stageTag[r.decision]}`}>{stageLabel[r.decision]}</span>}
                                            <span className="ml-auto">{when(r.createdAt)}</span>
                                        </div>
                                        <p className="mt-1.5 whitespace-pre-line text-sm text-gray-800">{r.comment}</p>
                                    </li>
                                ))}
                            </ul>
                        </section>
                    )}

                    {doc.canHandIn && (
                        <section className="rounded-xl border border-gray-200 bg-green-50/50 p-4">
                            <h2 className="text-sm font-semibold text-green-950">Hand in a new version</h2>
                            <p className="mt-0.5 text-xs text-gray-500">
                                {doc.stage === 'changes_requested' ? 'After you change your document, it goes back to the reviewers.' : 'It replaces the current file while you wait. The old file stays in the history.'} A file must be {fileHint[doc.kind]}, up to 10 MB.
                            </p>
                            <label className={`mt-3 flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-dashed bg-white px-4 py-3 text-sm hover:bg-green-50 ${fileError ? 'border-red-400' : 'border-green-300'}`}>
                                <span className="flex min-w-0 items-center gap-2 text-gray-700">
                                    <FaPaperclip className="h-3.5 w-3.5 shrink-0 text-gray-400" />
                                    <span className="truncate">{file ? file.name : 'Choose a file'}</span>
                                </span>
                                <span className="shrink-0 font-medium text-green-800">{file ? 'Change' : 'Browse'}</span>
                                <input
                                    type="file"
                                    accept={doc.kind === 'dataset' ? '.csv,text/csv' : '.pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document'}
                                    className="hidden"
                                    onChange={pick}
                                />
                            </label>
                            {fileError && <p className="mt-1 text-xs text-red-600">{fileError}</p>}
                            <textarea
                                rows={2}
                                maxLength={500}
                                value={note}
                                onChange={(e) => setNote(e.target.value)}
                                placeholder="What did you change? (optional)"
                                aria-label="What did you change"
                                className="mt-3 w-full resize-none rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-green-500"
                            />
                            <button
                                type="button"
                                onClick={() => void newVersion()}
                                disabled={busy}
                                className="mt-3 rounded-lg bg-amber-400 px-5 py-2 text-sm font-semibold text-green-950 hover:bg-amber-300 disabled:opacity-60"
                            >
                                {busy ? 'Handing in...' : 'Hand in new version'}
                            </button>
                        </section>
                    )}

                    {doc.canReview && (
                        <section className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
                            <h2 className="text-sm font-semibold text-green-950">Review this document</h2>
                            <label htmlFor="review-comment" className="mb-1 mt-2 block text-xs font-medium text-gray-600">
                                Comment for {doc.author.name} (needed when you request changes or reject)
                            </label>
                            <textarea
                                id="review-comment"
                                rows={3}
                                maxLength={2000}
                                value={comment}
                                onChange={(e) => {
                                    setComment(e.target.value)
                                    setError('')
                                }}
                                className="w-full resize-none rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-green-500"
                            />
                            <div className="mt-3 flex flex-wrap gap-2">
                                {actionsFor[doc.stage].map((a) => (
                                    <button key={a.decision} type="button" disabled={busy} onClick={() => void decide(a.decision)} className={`rounded-lg px-4 py-2 text-sm font-semibold disabled:opacity-50 ${a.cls}`}>
                                        {a.label}
                                    </button>
                                ))}
                                <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => void decide('comment')}
                                    className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                                >
                                    Comment only
                                </button>
                            </div>
                            {doc.stage === 'changes_requested' && <p className="mt-2 text-xs text-gray-500">You cannot approve until the author hands in a new version.</p>}
                        </section>
                    )}
                    {doc.mine && !doc.canReview && doc.stage !== 'approved' && doc.stage !== 'rejected' && (
                        <p className="text-xs text-gray-500">A reviewer decides on this document, one step at a time. You are told at each step.</p>
                    )}

                    {doc.canDelete && (
                        <div>
                            <button
                                type="button"
                                disabled={busy}
                                onClick={() => void remove()}
                                className={`inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-sm font-medium disabled:opacity-60 ${armed ? 'border-red-700 bg-red-700 text-white' : 'border-red-600 text-red-700 hover:bg-red-50'
                                    }`}
                            >
                                <FaTrash className="h-3.5 w-3.5" /> {armed ? 'Confirm: delete this document' : 'Delete this document'}
                            </button>
                        </div>
                    )}
                </>
            )}
        </div>
    )
}

export default DocumentView
