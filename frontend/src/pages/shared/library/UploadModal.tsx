import { useState } from 'react'
import type { ChangeEvent } from 'react'
import { FaPaperclip } from 'react-icons/fa'
import { getErrorMessage, getFieldErrors } from '../../../services/api'
import { DOC_FILE_MAX, fileHint, handInDoc, kindHelp, kindLabel } from '../../../services/library'
import type { DocKind } from '../../../services/library'
import ModalShell from '../../admin/users/ModalShell'

type Errors = { title?: string; summary?: string; file?: string }

const extensionOk = (kind: DocKind, name: string) => {
    const n = name.toLowerCase()
    return kind === 'dataset' ? n.endsWith('.csv') : n.endsWith('.pdf') || n.endsWith('.docx')
}

const UploadModal = ({ onClose, onDone }: { onClose: () => void; onDone: (id: number) => void }) => {
    const [kind, setKind] = useState<DocKind>('research')
    const [title, setTitle] = useState('')
    const [summary, setSummary] = useState('')
    const [file, setFile] = useState<File | null>(null)
    const [errors, setErrors] = useState<Errors>({})
    const [serverError, setServerError] = useState('')
    const [sending, setSending] = useState(false)

    const pick = (e: ChangeEvent<HTMLInputElement>) => {
        const picked = e.target.files?.[0] ?? null
        e.target.value = ''
        if (!picked) return
        if (!extensionOk(kind, picked.name)) {
            setFile(null)
            return setErrors((p) => ({ ...p, file: `A ${kindLabel[kind].toLowerCase()} must be ${fileHint[kind]}.` }))
        }
        if (picked.size > DOC_FILE_MAX) {
            setFile(null)
            return setErrors((p) => ({ ...p, file: 'The file is larger than 10 MB.' }))
        }
        setFile(picked)
        setErrors((p) => ({ ...p, file: undefined }))
    }

    const changeKind = (k: DocKind) => {
        setKind(k)
        // a file chosen for another kind may not fit this one
        if (file && !extensionOk(k, file.name)) {
            setFile(null)
            setErrors((p) => ({ ...p, file: undefined }))
        }
    }

    const send = async () => {
        const found: Errors = {}
        if (title.trim().length < 3) found.title = 'Enter a title (at least 3 characters).'
        if (summary.trim().length < 20) found.summary = 'Describe it in at least 20 characters.'
        if (!file) found.file = 'Choose your file.'
        setErrors(found)
        if (Object.keys(found).length > 0 || !file) return

        const form = new FormData()
        form.append('kind', kind)
        form.append('title', title.trim())
        form.append('summary', summary.trim())
        form.append('file', file)

        setSending(true)
        setServerError('')
        try {
            onDone(await handInDoc(form))
        } catch (err) {
            setErrors(getFieldErrors(err) as Errors)
            setServerError(getErrorMessage(err, 'Could not hand in your document.'))
            setSending(false)
        }
    }

    const cls = (k: keyof Errors) => `w-full rounded-lg border bg-white px-3 py-2 text-sm text-gray-900 outline-none focus:ring-2 focus:ring-green-500 ${errors[k] ? 'border-red-400' : 'border-gray-200'}`

    return (
        <ModalShell title="Hand in a document" subtitle="ICT and the administrators review it, step by step, until it is approved." onClose={onClose} wide>
            <div className="space-y-4">
                {serverError && (
                    <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                        {serverError}
                    </p>
                )}

                <fieldset>
                    <legend className="mb-1 text-xs font-medium text-gray-600">What are you handing in?</legend>
                    <div className="grid gap-2 sm:grid-cols-3">
                        {(Object.keys(kindLabel) as DocKind[]).map((k) => (
                            <label
                                key={k}
                                className={`cursor-pointer rounded-lg border p-3 text-sm ${kind === k ? 'border-green-700 bg-green-50' : 'border-gray-200 hover:bg-green-50/50'}`}
                            >
                                <input type="radio" name="kind" value={k} checked={kind === k} onChange={() => changeKind(k)} className="sr-only" />
                                <span className="block font-semibold text-green-950">{kindLabel[k]}</span>
                                <span className="mt-0.5 block text-xs text-gray-600">{kindHelp[k]}</span>
                            </label>
                        ))}
                    </div>
                </fieldset>

                <div>
                    <label htmlFor="doc-title" className="mb-1 block text-xs font-medium text-gray-600">
                        Title
                    </label>
                    <input id="doc-title" value={title} maxLength={150} onChange={(e) => setTitle(e.target.value)} className={cls('title')} />
                    {errors.title && <p className="mt-1 text-xs text-red-600">{errors.title}</p>}
                </div>

                <div>
                    <label htmlFor="doc-summary" className="mb-1 block text-xs font-medium text-gray-600">
                        What is it about?
                    </label>
                    <textarea id="doc-summary" rows={4} maxLength={2000} value={summary} onChange={(e) => setSummary(e.target.value)} className={`${cls('summary')} resize-y`} />
                    {errors.summary && <p className="mt-1 text-xs text-red-600">{errors.summary}</p>}
                </div>

                <div>
                    <p className="mb-1 text-xs font-medium text-gray-600">File: {fileHint[kind]}, up to 10 MB</p>
                    <label className={`flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-dashed px-4 py-3 text-sm hover:bg-green-50 ${errors.file ? 'border-red-400' : 'border-green-300'}`}>
                        <span className="flex min-w-0 items-center gap-2 text-gray-700">
                            <FaPaperclip className="h-3.5 w-3.5 shrink-0 text-gray-400" />
                            <span className="truncate">{file ? file.name : 'Choose a file'}</span>
                        </span>
                        <span className="shrink-0 font-medium text-green-800">{file ? 'Change' : 'Browse'}</span>
                        <input
                            type="file"
                            accept={kind === 'dataset' ? '.csv,text/csv' : '.pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document'}
                            className="hidden"
                            onChange={pick}
                        />
                    </label>
                    {errors.file && <p className="mt-1 text-xs text-red-600">{errors.file}</p>}
                </div>

                <div className="flex justify-end gap-3">
                    <button type="button" onClick={onClose} className="rounded-lg border border-gray-200 px-5 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50">
                        Cancel
                    </button>
                    <button
                        type="button"
                        onClick={() => void send()}
                        disabled={sending}
                        className="rounded-lg bg-amber-400 px-5 py-2 text-sm font-semibold text-green-950 hover:bg-amber-300 disabled:opacity-60"
                    >
                        {sending ? 'Handing in...' : 'Hand in for review'}
                    </button>
                </div>
            </div>
        </ModalShell>
    )
}

export default UploadModal
