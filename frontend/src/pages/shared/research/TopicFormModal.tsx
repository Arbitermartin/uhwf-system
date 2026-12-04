import { useEffect, useState } from 'react'
import { getErrorMessage, getFieldErrors } from '../../../services/api'
import { createTopic, listCourses } from '../../../services/research'
import ModalShell from '../../admin/users/ModalShell'

type Errors = Partial<Record<'title' | 'description' | 'courseId' | 'deadline' | 'maxScore', string>>

const base = 'w-full rounded-lg border bg-white px-3 py-2 text-sm text-gray-900 outline-none focus:ring-2 focus:ring-green-500'

const TopicFormModal = ({ onClose, onSaved }: { onClose: () => void; onSaved: (message: string) => void }) => {
    const [title, setTitle] = useState('')
    const [description, setDescription] = useState('')
    const [courseId, setCourseId] = useState('')
    const [deadline, setDeadline] = useState('')
    const [maxScore, setMaxScore] = useState(100)
    const [courses, setCourses] = useState<{ id: number; code: string; title: string }[]>([])
    const [errors, setErrors] = useState<Errors>({})
    const [serverError, setServerError] = useState('')
    const [saving, setSaving] = useState(false)

    useEffect(() => {
        let cancelled = false
        listCourses()
            .then((c) => !cancelled && setCourses(c))
            .catch(() => undefined) // the course list just stays empty
        return () => {
            cancelled = true
        }
    }, [])

    const cls = (k: keyof Errors) => `${base} ${errors[k] ? 'border-red-400' : 'border-gray-200'}`

    const save = async () => {
        const found: Errors = {}
        if (title.trim().length < 5) found.title = 'Enter a title (at least 5 characters).'
        if (description.trim().length < 20) found.description = 'Describe the topic (at least 20 characters).'
        if (!Number.isInteger(maxScore) || maxScore < 10 || maxScore > 1000) found.maxScore = 'Enter a number from 10 to 1000.'
        setErrors(found)
        if (Object.keys(found).length > 0) return

        setSaving(true)
        setServerError('')
        try {
            await createTopic({ title: title.trim(), description: description.trim(), courseId, deadline, maxScore })
            onSaved('Topic posted.')
        } catch (err) {
            setErrors(getFieldErrors(err) as Errors)
            setServerError(getErrorMessage(err, 'Could not post the topic.'))
            setSaving(false)
        }
    }

    return (
        <ModalShell title="Post a research topic" onClose={onClose} wide>
            <div className="space-y-4">
                {serverError && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{serverError}</p>}

                <div>
                    <label htmlFor="title" className="mb-1 block text-xs font-medium text-gray-600">Title</label>
                    <input id="title" value={title} maxLength={150} onChange={(e) => { setTitle(e.target.value); setErrors((p) => ({ ...p, title: undefined })) }} className={cls('title')} />
                    {errors.title && <p className="mt-1 text-xs text-red-600">{errors.title}</p>}
                </div>

                <div>
                    <label htmlFor="description" className="mb-1 block text-xs font-medium text-gray-600">What students should research</label>
                    <textarea id="description" rows={6} value={description} maxLength={3000} onChange={(e) => { setDescription(e.target.value); setErrors((p) => ({ ...p, description: undefined })) }} className={`${cls('description')} resize-y`} />
                    {errors.description && <p className="mt-1 text-xs text-red-600">{errors.description}</p>}
                </div>

                <div className="grid gap-4 sm:grid-cols-3">
                    <div>
                        <label htmlFor="course" className="mb-1 block text-xs font-medium text-gray-600">Course (optional)</label>
                        <select id="course" value={courseId} onChange={(e) => setCourseId(e.target.value)} className={cls('courseId')}>
                            <option value="">Any student</option>
                            {courses.map((c) => <option key={c.id} value={c.id}>{c.code} {c.title}</option>)}
                        </select>
                    </div>
                    <div>
                        <label htmlFor="deadline" className="mb-1 block text-xs font-medium text-gray-600">Deadline (optional)</label>
                        <input id="deadline" type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} className={cls('deadline')} />
                        {errors.deadline && <p className="mt-1 text-xs text-red-600">{errors.deadline}</p>}
                    </div>
                    <div>
                        <label htmlFor="max" className="mb-1 block text-xs font-medium text-gray-600">Maximum score</label>
                        <input id="max" type="number" min={10} max={1000} value={maxScore} onChange={(e) => setMaxScore(Number(e.target.value))} className={cls('maxScore')} />
                        {errors.maxScore && <p className="mt-1 text-xs text-red-600">{errors.maxScore}</p>}
                    </div>
                </div>
                <p className="text-xs text-gray-500">If you choose a course, its enrolled students get a notification.</p>

                <div className="flex justify-end gap-3 pt-1">
                    <button type="button" onClick={onClose} className="rounded-lg border border-gray-200 px-5 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50">Cancel</button>
                    <button type="button" onClick={() => void save()} disabled={saving} className="rounded-lg bg-amber-400 px-5 py-2 text-sm font-semibold text-green-950 hover:bg-amber-300 disabled:opacity-60">
                        {saving ? 'Saving...' : 'Post topic'}
                    </button>
                </div>
            </div>
        </ModalShell>
    )
}

export default TopicFormModal