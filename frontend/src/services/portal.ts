import { api } from './api'

// Events inside the dashboard: see them, register, cancel.
export type PortalEvent = {
    id: number
    title: string
    location: string
    description: string | null
    eventDate: string
    date: string // yyyy-mm-dd, Tanzania time
    time: string // HH:MM, Tanzania time. 00:00 means all day
    upcoming: boolean
    registered: boolean
    registrationCount: number
}

export type PortalEventList = {
    events: PortalEvent[]
    total: number
    page: number
    pageSize: number
    counts: { upcoming: number; mine: number }
}

export const listPortalEvents = async (scope: 'upcoming' | 'mine' | 'past', page: number, pageSize = 10) =>
    (await api.get<PortalEventList>('/portal/events', { params: { scope, page, pageSize } })).data

export const registerForEvent = async (id: number) =>
    (await api.post<{ registered: boolean; registrationCount: number }>(`/portal/events/${id}/register`)).data

export const cancelRegistration = async (id: number) =>
    (await api.delete<{ registered: boolean; registrationCount: number }>(`/portal/events/${id}/register`)).data

// How to pay UHWF (shown on the Donate page and in the dashboards)
export const getPaymentInfo = async () => (await api.get<{ instructions: string }>('/payment-info')).data.instructions

// For the administrator: the people who registered for one event
export type Registrant = { name: string; email: string; phone: string | null; role: string; registeredAt: string }

export const listEventRegistrations = async (eventId: number) =>
    (await api.get<{ title: string; registrations: Registrant[] }>(`/admin/events/${eventId}/registrations`)).data
