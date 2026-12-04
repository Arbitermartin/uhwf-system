import { useState } from 'react'
import { getErrorMessage, getFieldErrors } from '../../../services/api'
import { startResearch } from '../../../services/research'
import type { TopicRow } from '../../../services/research'
import ModalShell from '../../admin/users/ModalShell'

const base = 'w-full rounded-lg border bg-white px-3 py-2 text-sm text-gray-900 outline-none focus:ring-2 focus:ring-green-500'

// A student takes a posted topic (topic is set) or proposes their own research (topic is null).
const StartResearchModal = ({
    topic,
    onClose,
    onStarted,
}: {
    topic: TopicRow | null
    onClose: () => void
    onStarted: (id: number) => void
}) => {
    const [title, setTitle] = useState('')
    const [abstract, setAbstract] = useState('')
    const [errors, setErrors] = useState<{ title?: string; abstract?: string }>({})
    const [serverError, setServerError] = useState('')
    const [saving, setSaving] = useState(false)

    const save = async () => {
        const found: { title?: string; abstract?: string } = {}
        if (!topic && title.trim().length < 5) found.title = 'Enter a title for your research (at least 5 characters).'
        if (abstract.trim().length < 20) found.abstract = 'Explain how you will approach the research (at least 20 characters).'
        setErrors(found)
        if (Object.keys(found).length > 0) return

        setSaving(true)
        setServerError('')
        try {
            const r = await startResearch({ topicId: topic?.id, title: title.trim(), abstract: abstract.trim() })
            onStarted(r.id)
        } catch (err) {
            setErrors(getFieldErrors(err))
            setServerError(getErrorMessage(err, 'Could not start the research.'))
            setSaving(false)
        }
    }

    return (
        <ModalShell title={topic ? 'Take this topic' : 'Propose your own research'} onClose={onClose}>
            <div className="space-y-4">
                {serverError && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{serverError}</p>}

                {topic ? (
                    <div className="rounded-lg bg-green-50 p-3 text-sm">
                        <p className="font-semibold text-green-950">{topic.title}</p>
                        <p className="mt-1 text-gray-600">{topic.description}</p>
                    </div>
                ) : (
                    <div>
                        <label htmlFor="title" className="mb-1 block text-xs font-medium text-gray-600">Title of your research</label>
                        <input id="title" value={title} maxLength={150} onChange={(e) => { setTitle(e.target.value); setErrors((p) => ({ ...p, title: undefined })) }} className={`${base} ${errors.title ? 'border-red-400' : 'border-gray-200'}`} />
                        {errors.title && <p className="mt-1 text-xs text-red-600">{errors.title}</p>}
                    </div>
                )}

                <div>
                    <label htmlFor="abstract" className="mb-1 block text-xs font-medium text-gray-600">How will you do the research?</label>
                    <textarea id="abstract" rows={6} value={abstract} maxLength={3000} onChange={(e) => { setAbstract(e.target.value); setErrors((p) => ({ ...p, abstract: undefined })) }} className={`${base} resize-y ${errors.abstract ? 'border-red-400' : 'border-gray-200'}`} />
                    <p className="mt-1 text-xs text-gray-500">The question, the data you will use and your plan. A lecturer will supervise it.</p>
                    {errors.abstract && <p className="mt-1 text-xs text-red-600">{errors.abstract}</p>}
                </div>

                <div className="flex justify-end gap-3 pt-1">
                    <button type="button" onClick={onClose} className="rounded-lg border border-gray-200 px-5 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50">Cancel</button>
                    <button type="button" onClick={() => void save()} disabled={saving} className="rounded-lg bg-amber-400 px-5 py-2 text-sm font-semibold text-green-950 hover:bg-amber-300 disabled:opacity-60">
                        {saving ? 'Starting...' : 'Start research'}
                    </button>
                </div>
            </div>
        </ModalShell>
    )
}

export default StartResearchModal