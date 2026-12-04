import { useEffect, useState } from 'react'
import { getErrorMessage } from '../../../services/api'
import { getInstructions, saveInstructions } from '../../../services/finance'

// "How to pay": the mobile money numbers and the bank account. One text, shown on the Donate page and in the
// dashboards of members and students. Change it here, and every page changes.
const InstructionsTab = () => {
    const [text, setText] = useState('')
    const [fallback, setFallback] = useState('')
    const [loaded, setLoaded] = useState(false)
    const [error, setError] = useState('')
    const [notice, setNotice] = useState('')
    const [saving, setSaving] = useState(false)

    useEffect(() => {
        let cancelled = false
        getInstructions()
            .then((r) => {
                if (cancelled) return
                setText(r.instructions)
                setFallback(r.fallback)
                setLoaded(true)
            })
            .catch((err) => {
                if (!cancelled) setError(getErrorMessage(err, 'Could not load the text.'))
            })
        return () => {
            cancelled = true
        }
    }, [])

    const save = async () => {
        setSaving(true)
        setError('')
        setNotice('')
        try {
            setNotice(await saveInstructions(text))
        } catch (err) {
            setError(getErrorMessage(err, 'Could not save the text.'))
        } finally {
            setSaving(false)
        }
    }

    return (
        <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
            <h2 className="font-semibold text-green-950">How to pay</h2>
            <p className="mt-1 text-sm text-gray-500">
                Write where people should send their money: the mobile money numbers (with the name on the account) and the bank account. This text is shown on the Donate page and in the dashboards of members and students.
            </p>

            {error && (
                <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
                    {error}
                </p>
            )}
            {notice && (
                <p role="status" className="mt-4 rounded-lg bg-green-50 p-3 text-sm text-green-800">
                    {notice}
                </p>
            )}

            <label htmlFor="instructions" className="mb-1 mt-4 block text-xs font-medium text-gray-600">
                Payment details
            </label>
            <textarea
                id="instructions"
                rows={9}
                maxLength={2000}
                value={text}
                disabled={!loaded}
                onChange={(e) => {
                    setText(e.target.value)
                    setNotice('')
                }}
                placeholder={'M-Pesa: 255 7XX XXX XXX (UHWF Tanzania)\nAirtel Money: 255 6XX XXX XXX\nBank: CRDB, account 0150XXXXXXXX, UHWF Tanzania'}
                className="w-full resize-y rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-green-500"
            />
            <p className="mt-1 text-xs text-gray-500">{text.length} of 2000 characters. Press Enter for a new line.</p>

            <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-amber-800">What people see</p>
                <p className="mt-1 whitespace-pre-line text-sm text-gray-800">{text.trim() || fallback}</p>
            </div>

            <button
                type="button"
                onClick={() => void save()}
                disabled={saving || !loaded}
                className="mt-4 rounded-lg bg-amber-400 px-6 py-2.5 text-sm font-semibold text-green-950 hover:bg-amber-300 disabled:opacity-60"
            >
                {saving ? 'Saving...' : 'Save'}
            </button>
        </section>
    )
}

export default InstructionsTab
