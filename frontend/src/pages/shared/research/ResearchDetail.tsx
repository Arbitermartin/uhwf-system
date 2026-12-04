import { useEffect, useRef, useState } from 'react'
import type { ChangeEvent, ReactNode } from 'react'
import { FaDatabase, FaFileAlt } from 'react-icons/fa'
import { getErrorMessage } from '../../../services/api'
import {
    addImplementationUpdate,
    claimResearch,
    downloadUrl,
    getResearch,
    scoreResearch,
    sendFeedback,
    startImplementation,
    uploadVersion,
} from '../../../services/research'
import type { ResearchDetailData } from '../../../services/research'
import ModalShell from '../../admin/users/ModalShell'
import { fmtDate, fmtDateTime, fmtSize, roleName, statusLabel, statusTag } from './researchLabels'

const field = 'w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-900 outline-none focus:ring-2 focus:ring-green-500'
const primary = 'rounded-lg bg-amber-400 px-4 py-2 text-sm font-semibold text-green-950 hover:bg-amber-300 disabled:opacity-60'

const Section = ({ title, children }: { title: string; children: ReactNode }) => (
    <section className="rounded-xl border border-gray-200 p-4">
        <h4 className="text-sm font-semibold text-green-950">{title}</h4>
        <div className="mt-3">{children}</div>
    </section>
)

const ResearchDetail = ({ id, onClose, onChanged }: { id: number; onClose: () => void; onChanged: () => void }) => {
    const [r, setR] = useState<ResearchDetailData | null>(null)
    const [error, setError] = useState('')
    const [busy, setBusy] = useState(false)

    // upload form
    const [report, setReport] = useState<File | null>(null)
    const [dataset, setDataset] = useState<File | null>(null)
    const [note, setNote] = useState('')
    const [datasetNote, setDatasetNote] = useState('')
    const [consent, setConsent] = useState(false)
    const [progress, setProgress] = useState<number | null>(null)
    const reportInput = useRef<HTMLInputElement>(null)
    const datasetInput = useRef<HTMLInputElement>(null)

    // reviewer forms
    const [fbBody, setFbBody] = useState('')
    const [fbDecision, setFbDecision] = useState<'' | 'changes_needed' | 'accepted'>('')
    const [score, setScore] = useState('')
    const [scoreComment, setScoreComment] = useState('')
    const [plan, setPlan] = useState('')
    const [updBody, setUpdBody] = useState('')
    const [updProgress, setUpdProgress] = useState('')

    useEffect(() => {
        let cancelled = false
        getResearch(id)
            .then((x) => !cancelled && setR(x))
            .catch((err) => !cancelled && setError(getErrorMessage(err, 'Could not open this research.')))
        return () => {
            cancelled = true
        }
    }, [id])

    const run = async (action: () => Promise<ResearchDetailData>, after?: () => void) => {
        setBusy(true)
        setError('')
        try {
            const next = await action()
            setR(next)
            after?.()
            onChanged()
        } catch (err) {
            setError(getErrorMessage(err, 'Something went wrong. Please try again.'))
        } finally {
            setBusy(false)
            setProgress(null)
        }
    }

    const pickReport = (e: ChangeEvent<HTMLInputElement>) => setReport(e.target.files?.[0] ?? null)
    const pickDataset = (e: ChangeEvent<HTMLInputElement>) => setDataset(e.target.files?.[0] ?? null)

    const upload = () => {
        if (!r) return
        if (!report && !dataset) return setError('Choose the research report, the dataset, or both.')
        if (r.versions.length === 0 && !report) return setError('The first upload must include the research report.')
        if (dataset && dataset.size > r.limits.datasetMaxMb * 1024 * 1024) return setError(`The dataset is larger than ${r.limits.datasetMaxMb} MB.`)
        if (dataset && !consent) return setError('Please confirm that the dataset has no personal information that people have not agreed to share.')
        void run(
            () => uploadVersion(r.id, { note, datasetNote, report, dataset, dataConsent: consent }, setProgress),
            () => {
                setReport(null); setDataset(null); setNote(''); setDatasetNote(''); setConsent(false)
                if (reportInput.current) reportInput.current.value = ''
                if (datasetInput.current) datasetInput.current.value = ''
            },
        )
    }

    const latestDatasetVersion = r ? [...r.versions].reverse().find((v) => v.dataset) : undefined

    return (
        <ModalShell title="Research" onClose={onClose} wide>
            {!r && !error && <p className="py-6 text-center text-sm text-gray-500">Loading...</p>}
            {error && <p role="alert" className="mb-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}

            {r && (
                <div className="space-y-4">
                    <div>
                        <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-lg font-bold text-green-950">{r.title}</h3>
                            <span className={`rounded px-2 py-0.5 text-xs font-medium ${statusTag[r.status]}`}>{statusLabel[r.status]}</span>
                        </div>
                        <p className="mt-1 text-xs text-gray-500">
                            {r.student.name}{r.student.regNumber ? ` (${r.student.regNumber})` : ''} · Supervisor: {r.supervisor?.name ?? 'not yet'}
                            {r.topic ? ` · Topic: ${r.topic.title}` : ' · Own proposal'}
                            {r.topic?.deadline ? ` · Deadline ${fmtDate(r.topic.deadline)}` : ''}
                        </p>
                        {r.finalScore !== null && (
                            <p className="mt-2 inline-block rounded-lg bg-green-50 px-3 py-1 text-sm font-semibold text-green-900">
                                Final score: {r.finalScore} out of {r.maxScore}{r.scoredBy ? ` (by ${r.scoredBy})` : ''}
                            </p>
                        )}
                    </div>

                    <p className="whitespace-pre-line rounded-lg bg-gray-50 p-3 text-sm leading-relaxed text-gray-800">{r.abstract}</p>

                    {r.can.claim && (
                        <button type="button" disabled={busy} onClick={() => void run(() => claimResearch(r.id))} className={primary}>
                            I will supervise this research
                        </button>
                    )}

                    <Section title={`Uploads (${r.versions.length})`}>
                        {r.versions.length === 0 ? (
                            <p className="text-sm text-gray-500">Nothing uploaded yet.</p>
                        ) : (
                            <ul className="space-y-3">
                                {[...r.versions].reverse().map((v) => (
                                    <li key={v.id} className="rounded-lg border border-gray-100 p-3 text-sm">
                                        <p className="font-medium text-green-950">Version {v.number} <span className="text-xs font-normal text-gray-500">· {fmtDateTime(v.createdAt)}</span></p>
                                        {v.note && <p className="mt-1 whitespace-pre-line text-gray-700">{v.note}</p>}
                                        <div className="mt-2 flex flex-wrap gap-3">
                                            {v.report && (
                                                <a href={downloadUrl(r.id, v.id, 'report')} className="inline-flex items-center gap-2 rounded-md border border-green-900 px-3 py-1.5 text-xs font-medium text-green-900 hover:bg-green-50">
                                                    <FaFileAlt /> Report: {v.report.name}
                                                </a>
                                            )}
                                            {v.dataset && (
                                                <a href={downloadUrl(r.id, v.id, 'dataset')} className="inline-flex items-center gap-2 rounded-md border border-green-900 px-3 py-1.5 text-xs font-medium text-green-900 hover:bg-green-50">
                                                    <FaDatabase /> Dataset: {v.dataset.name} ({fmtSize(v.dataset.size)})
                                                </a>
                                            )}
                                        </div>
                                        {v.dataset && (
                                            <p className="mt-2 break-all text-xs text-gray-500">
                                                SHA-256: {v.dataset.sha256}{v.dataset.note ? ` · ${v.dataset.note}` : ''}
                                            </p>
                                        )}
                                    </li>
                                ))}
                            </ul>
                        )}
                        {latestDatasetVersion && (
                            <p className="mt-2 text-xs text-gray-500">The current dataset is the one in version {latestDatasetVersion.number}.</p>
                        )}
                    </Section>

                    {r.can.upload && (
                        <Section title={r.versions.length === 0 ? 'Upload your research' : 'Upload a new version'}>
                            <div className="space-y-3">
                                <div>
                                    <label className="mb-1 block text-xs font-medium text-gray-600">Research report (Word, PowerPoint, Excel or PDF, up to {r.limits.reportMaxMb} MB)</label>
                                    <input ref={reportInput} type="file" accept=".pdf,.docx,.pptx,.xlsx" onChange={pickReport} className="block w-full text-sm" />
                                </div>
                                <div>
                                    <label className="mb-1 block text-xs font-medium text-gray-600">
                                        Dataset (optional): {r.limits.datasetTypes.map((t) => `.${t}`).join(' ')} · up to {r.limits.datasetMaxMb} MB
                                    </label>
                                    <input ref={datasetInput} type="file" accept={r.limits.datasetTypes.map((t) => `.${t}`).join(',')} onChange={pickDataset} className="block w-full text-sm" />
                                    {dataset && <p className="mt-1 text-xs text-gray-500">{dataset.name}: {fmtSize(dataset.size)}</p>}
                                </div>
                                {dataset && (
                                    <>
                                        <div>
                                            <label htmlFor="dsnote" className="mb-1 block text-xs font-medium text-gray-600">Describe the dataset (what it holds, where it came from)</label>
                                            <textarea id="dsnote" rows={2} value={datasetNote} maxLength={1000} onChange={(e) => setDatasetNote(e.target.value)} className={`${field} resize-none`} />
                                        </div>
                                        <label className="flex items-start gap-3 rounded-lg bg-amber-50 p-3 text-xs text-amber-900">
                                            <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 h-4 w-4 accent-green-700" />
                                            <span>I confirm that this dataset has no personal information (names, phone numbers, photos, exact locations of people) that the people have not agreed to share.</span>
                                        </label>
                                    </>
                                )}
                                <div>
                                    <label htmlFor="note" className="mb-1 block text-xs font-medium text-gray-600">Note for the reviewers (optional)</label>
                                    <textarea id="note" rows={2} value={note} maxLength={1000} onChange={(e) => setNote(e.target.value)} className={`${field} resize-none`} />
                                </div>

                                {progress !== null && (
                                    <div>
                                        <div className="h-2 overflow-hidden rounded-full bg-gray-100">
                                            <div className="h-full bg-green-600 transition-all" style={{ width: `${progress}%` }} />
                                        </div>
                                        <p className="mt-1 text-xs text-gray-500">{progress < 100 ? `Uploading... ${progress}%` : 'Upload finished. Checking the files...'}</p>
                                    </div>
                                )}
                                <button type="button" disabled={busy} onClick={upload} className={primary}>
                                    {busy ? 'Please wait...' : 'Upload for review'}
                                </button>
                            </div>
                        </Section>
                    )}

                    <Section title={`Feedback (${r.feedback.length})`}>
                        {r.feedback.length === 0 ? (
                            <p className="text-sm text-gray-500">No feedback yet.</p>
                        ) : (
                            <ul className="space-y-3">
                                {r.feedback.map((f) => (
                                    <li key={f.id} className="rounded-lg bg-gray-50 p-3 text-sm">
                                        <p className="text-xs text-gray-500">
                                            <span className="font-semibold text-green-950">{f.author.name}</span> ({roleName[f.author.role] ?? f.author.role}) · {fmtDateTime(f.createdAt)}
                                            {f.version ? ` · on version ${f.version}` : ''}
                                        </p>
                                        {f.decision && (
                                            <span className={`mt-1 inline-block rounded px-2 py-0.5 text-xs font-medium ${f.decision === 'changes_needed' ? 'bg-red-100 text-red-800' : 'bg-green-100 text-green-800'}`}>
                                                {f.decision === 'changes_needed' ? 'Changes needed' : 'Looks good'}
                                            </span>
                                        )}
                                        <p className="mt-1 whitespace-pre-line text-gray-800">{f.body}</p>
                                    </li>
                                ))}
                            </ul>
                        )}

                        {r.can.feedback && (
                            <div className="mt-4 space-y-3 border-t border-gray-100 pt-4">
                                <textarea rows={3} value={fbBody} maxLength={3000} onChange={(e) => setFbBody(e.target.value)} placeholder="Your feedback for the student" aria-label="Your feedback" className={`${field} resize-y`} />
                                <div className="flex flex-wrap items-center gap-3">
                                    {r.can.decide && (
                                        <select value={fbDecision} onChange={(e) => setFbDecision(e.target.value as '' | 'changes_needed' | 'accepted')} aria-label="Decision" className={`${field} max-w-xs`}>
                                            <option value="">Comment only</option>
                                            <option value="changes_needed">Ask for changes (student uploads again)</option>
                                            <option value="accepted">Looks good</option>
                                        </select>
                                    )}
                                    <button type="button" disabled={busy} className={primary}
                                        onClick={() => void run(() => sendFeedback(r.id, fbBody, fbDecision), () => { setFbBody(''); setFbDecision('') })}>
                                        Send feedback
                                    </button>
                                </div>
                            </div>
                        )}
                    </Section>

                    {r.can.score && (
                        <Section title="Final score">
                            <div className="flex flex-wrap items-end gap-3">
                                <div>
                                    <label htmlFor="score" className="mb-1 block text-xs font-medium text-gray-600">Score out of {r.maxScore}</label>
                                    <input id="score" type="number" min={0} max={r.maxScore} step="0.5" value={score} onChange={(e) => setScore(e.target.value)} className={`${field} w-32`} />
                                </div>
                                <div className="min-w-[12rem] flex-1">
                                    <label htmlFor="sc" className="mb-1 block text-xs font-medium text-gray-600">Comment (optional)</label>
                                    <input id="sc" value={scoreComment} maxLength={2000} onChange={(e) => setScoreComment(e.target.value)} className={field} />
                                </div>
                                <button type="button" disabled={busy || score === ''} className={primary}
                                    onClick={() => {
                                        if (!window.confirm('The final score ends the review. The student can no longer upload new versions. Continue?')) return
                                        void run(() => scoreResearch(r.id, Number(score), scoreComment), () => { setScore(''); setScoreComment('') })
                                    }}>
                                    Give the final score
                                </button>
                            </div>
                        </Section>
                    )}

                    {(r.implementation || r.can.startImplementation) && (
                        <Section title="Implementation (utekelezaji)">
                            {r.implementation ? (
                                <div className="space-y-3 text-sm">
                                    <p className="text-xs text-gray-500">Started {fmtDate(r.implementation.startedAt)} by {r.implementation.owner ?? 'staff'}{r.implementation.doneAt ? ` · completed ${fmtDate(r.implementation.doneAt)}` : ''}</p>
                                    <p className="whitespace-pre-line rounded-lg bg-violet-50 p-3 text-gray-800">{r.implementation.plan}</p>
                                    <div>
                                        <div className="h-2 overflow-hidden rounded-full bg-gray-100"><div className="h-full bg-violet-600" style={{ width: `${r.implementation.progress}%` }} /></div>
                                        <p className="mt-1 text-xs text-gray-500">Progress: {r.implementation.progress}%</p>
                                    </div>
                                    {r.updates.length > 0 && (
                                        <ul className="space-y-2">
                                            {[...r.updates].reverse().map((u) => (
                                                <li key={u.id} className="rounded-lg bg-gray-50 p-3">
                                                    <p className="text-xs text-gray-500">{u.author.name} ({roleName[u.author.role] ?? u.author.role}) · {fmtDateTime(u.createdAt)} · {u.progress}%</p>
                                                    <p className="mt-1 whitespace-pre-line text-gray-800">{u.body}</p>
                                                </li>
                                            ))}
                                        </ul>
                                    )}
                                    {r.can.updateImplementation && (
                                        <div className="space-y-2 border-t border-gray-100 pt-3">
                                            <textarea rows={2} value={updBody} maxLength={2000} onChange={(e) => setUpdBody(e.target.value)} placeholder="What has been done" aria-label="Update" className={`${field} resize-y`} />
                                            <div className="flex flex-wrap items-center gap-3">
                                                <input type="number" min={0} max={100} value={updProgress} onChange={(e) => setUpdProgress(e.target.value)} placeholder="Progress %" aria-label="Progress percent" className={`${field} w-32`} />
                                                <button type="button" disabled={busy || updProgress === ''} className={primary}
                                                    onClick={() => void run(() => addImplementationUpdate(r.id, updBody, Number(updProgress)), () => { setUpdBody(''); setUpdProgress('') })}>
                                                    Post update
                                                </button>
                                                <span className="text-xs text-gray-500">At 100% the research is marked completed.</span>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            ) : (
                                <div className="space-y-2">
                                    <p className="text-xs text-gray-500">The score is high enough ({r.limits.implementationMinPercent}% or more). Write the plan to start implementation.</p>
                                    <textarea rows={3} value={plan} maxLength={3000} onChange={(e) => setPlan(e.target.value)} placeholder="Implementation plan: who does what, and when" aria-label="Implementation plan" className={`${field} resize-y`} />
                                    <button type="button" disabled={busy} className={primary} onClick={() => void run(() => startImplementation(r.id, plan), () => setPlan(''))}>
                                        Start implementation
                                    </button>
                                </div>
                            )}
                        </Section>
                    )}
                </div>
            )}
        </ModalShell>
    )
}

export default ResearchDetail