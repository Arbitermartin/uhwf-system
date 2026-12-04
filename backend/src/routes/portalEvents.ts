import { Router } from 'express'
import { Prisma } from '@prisma/client'
import { z } from 'zod'
import { prisma } from '../prisma'
import { requireAuth } from '../middleware/auth'
import { HttpError } from '../utils/httpError'
import { splitEventDate, startOfTodayTz } from '../services/content'

const router = Router()

// Events inside the dashboard: see them, register, and cancel. For any signed-in person, and only for themselves.
router.use(requireAuth)

const idSchema = z.coerce
    .number({ invalid_type_error: 'Invalid id.' })
    .int('Invalid id.')
    .positive('Invalid id.')

const listQuery = z.object({
    scope: z.enum(['upcoming', 'mine', 'past']).default('upcoming'),
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(30).default(10),
})

const dateLabel = (d: Date) => d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Africa/Dar_es_Salaam' })

router.get('/', async (req, res) => {
    const me = req.user!
    const q = listQuery.parse(req.query)
    const today = startOfTodayTz()

    // "mine" = the upcoming events this person registered for
    const where: Prisma.EventWhereInput =
        q.scope === 'past'
            ? { eventDate: { lt: today } }
            : q.scope === 'mine'
                ? { eventDate: { gte: today }, registrations: { some: { userId: me.id } } }
                : { eventDate: { gte: today } }

    const [rows, total, upcoming, mine] = await Promise.all([
        prisma.event.findMany({
            where,
            orderBy: [{ eventDate: q.scope === 'past' ? 'desc' : 'asc' }, { id: 'desc' }],
            skip: (q.page - 1) * q.pageSize,
            take: q.pageSize,
            select: {
                id: true,
                title: true,
                location: true,
                description: true,
                eventDate: true,
                _count: { select: { registrations: true } },
                registrations: { where: { userId: me.id }, select: { id: true } },
            },
        }),
        prisma.event.count({ where }),
        prisma.event.count({ where: { eventDate: { gte: today } } }),
        prisma.event.count({ where: { eventDate: { gte: today }, registrations: { some: { userId: me.id } } } }),
    ])

    res.json({
        events: rows.map((e) => ({
            id: e.id,
            title: e.title,
            location: e.location,
            description: e.description,
            eventDate: e.eventDate,
            ...splitEventDate(e.eventDate),
            upcoming: e.eventDate >= today,
            registered: e.registrations.length > 0,
            registrationCount: e._count.registrations,
        })),
        total,
        page: q.page,
        pageSize: q.pageSize,
        counts: { upcoming, mine },
    })
})

// Register for an event that has not passed yet
router.post('/:id/register', async (req, res) => {
    const me = req.user!
    const id = idSchema.parse(req.params.id)

    const event = await prisma.event.findUnique({ where: { id }, select: { title: true, eventDate: true } })
    if (!event) throw new HttpError(404, 'Event not found.')
    if (event.eventDate < startOfTodayTz()) throw new HttpError(409, 'This event already took place.')

    try {
        await prisma.eventRegistration.create({ data: { eventId: id, userId: me.id } })
    } catch (err) {
        // two clicks at the same moment, or a second tab
        if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
            throw new HttpError(409, 'You are already registered for this event.')
        }
        throw err
    }

    await prisma.notification.create({
        data: {
            userId: me.id,
            type: 'event',
            title: 'You are registered',
            body: `${event.title}, ${dateLabel(event.eventDate)}`,
            linkUrl: `/${me.role}/events`,
        },
    })
    res.status(201).json({ registered: true, registrationCount: await prisma.eventRegistration.count({ where: { eventId: id } }) })
})

// Cancel a registration
router.delete('/:id/register', async (req, res) => {
    const id = idSchema.parse(req.params.id)
    const result = await prisma.eventRegistration.deleteMany({ where: { eventId: id, userId: req.user!.id } })
    if (result.count === 0) throw new HttpError(404, 'You were not registered for this event.')
    res.json({ registered: false, registrationCount: await prisma.eventRegistration.count({ where: { eventId: id } }) })
})

export default router
