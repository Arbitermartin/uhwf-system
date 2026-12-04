import { useEffect, useState } from 'react'
import { getErrorMessage } from '../../../services/api'
import { listEventRegistrations } from '../../../services/portal'
import type { Registrant } from '../../../services/portal'
import { dateOnly } from '../../../services/staff'
import { roleLabel } from '../users/userLabels'
import ModalShell from '../users/ModalShell'
import type { Role } from '../../../context/auth-context'

// The people who registered for one event, so the organisers know who is coming.
const EventRegistrationsModal = ({ eventId, onClose }: { eventId: number; onClose: () => void }) => {
    const [data, setData] = useState<{ title: string; registrations: Registrant[] } | null>(null)
    const [error, setError] = useState('')

    useEffect(() => {
        let cancelled = false
        listEventRegistrations(eventId)
            .then((res) => {
                if (!cancelled) setData(res)
            })
            .catch((err) => {
                if (!cancelled) setError(getErrorMessage(err, 'Could not load the registrations.'))
            })
        return () => {
            cancelled = true
        }
    }, [eventId])

    return (
        <ModalShell title="Who registered" subtitle={data ? `${data.title} · ${data.registrations.length} registered` : undefined} onClose={onClose} wide>
            {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
            {!data && !error && <p className="py-6 text-center text-sm text-gray-500">Loading...</p>}
            {data && data.registrations.length === 0 && <p className="rounded-lg bg-gray-50 p-4 text-center text-sm text-gray-600">Nobody has registered yet.</p>}
            {data && data.registrations.length > 0 && (
                <div className="overflow-x-auto">
                    <table className="w-full min-w-[30rem] text-left text-sm">
                        <thead>
                            <tr className="text-xs text-gray-500">
                                <th className="py-2 font-normal">Name</th>
                                <th className="py-2 font-normal">Email</th>
                                <th className="py-2 font-normal">Phone</th>
                                <th className="py-2 font-normal">Registered</th>
                            </tr>
                        </thead>
                        <tbody>
                            {data.registrations.map((r) => (
                                <tr key={r.email} className="border-t border-gray-100">
                                    <td className="py-2.5">
                                        <p className="font-medium text-green-950">{r.name}</p>
                                        <p className="text-xs text-gray-500">{roleLabel[r.role as Role] ?? r.role}</p>
                                    </td>
                                    <td className="py-2.5 break-all text-gray-700">{r.email}</td>
                                    <td className="py-2.5 text-gray-700">{r.phone ?? '-'}</td>
                                    <td className="py-2.5 text-gray-500">{dateOnly(r.registeredAt)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </ModalShell>
    )
}

export default EventRegistrationsModal
