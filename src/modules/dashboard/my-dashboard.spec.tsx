import type { ReactNode } from 'react'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { CalendarEvent } from '@/api/calendar'
import type { MyDashboard } from '@/api/dashboard'
import type { Leave } from '@/api/leaves'
import type { Actor } from '@/api/session'
import { addDays } from '@/lib/dates'
import { MyDashboardPage } from './my-dashboard'
import { contestsSay, leavesSay, pointsSay, type MyContest } from './my-insights'

const api = vi.hoisted(() => ({ getMyDashboard: vi.fn(), getContest: vi.fn() }))
vi.mock('@/api/dashboard', () => ({ getMyDashboard: api.getMyDashboard }))
vi.mock('@/api/contests', () => ({ getContest: api.getContest }))
vi.mock('@/lib/toast', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))
vi.mock('@tanstack/react-router', () => ({
  Link: ({ to, children, ...rest }: { to: string; children: ReactNode }) => <a href={to} {...rest}>{children}</a>,
}))

const TODAY = '2026-12-21'
const at = (days: number, time: string) => `${addDays(TODAY, days)}T${time}:00+05:30`
const actor: Actor = { id: 'st1', name: 'Nisha Babu', role: 'staff', salonIds: ['s1'], clusterSalonIds: [], menus: ['calendar', 'notices', 'reports', 'contests', 'leaves', 'deepclean'] }
const event = (over: Partial<CalendarEvent>): CalendarEvent => ({
  id: 'e', type: 'task', title: 'Wash and fold towels', description: null, status: 'assigned', startsAt: at(0, '09:00'), endsAt: at(0, '18:00'),
  createdBy: { id: 'm1', name: 'Anjali', role: 'manager' }, assignee: { id: 'st1', name: 'Nisha Babu', role: 'staff' }, salon: null, priority: 'normal', rejectCount: 0,
  hold: null, cancelReason: null, remarks: null, extension: null, phase: null, kind: null, badge: null, location: null, members: null, group: null, audience: null, image: null,
  acknowledgement: null, createdAt: at(-1, '10:00'), updatedAt: at(-1, '10:00'), permissions: { canEdit: false, canDelete: false, actions: [] }, ...over,
})
const contest = (over: Partial<MyContest>): MyContest => ({
  id: 'k1', title: 'Argan shampoo week', kind: 'product', tasks: ['a', 'b', 'c', 'd'].map((id) => ({ id, title: id, targetQty: 2, image: null, mine: null })),
  startDate: addDays(TODAY, -3), endDate: addDays(TODAY, 4), startTime: '09:00', endTime: '21:00', joinBy: addDays(TODAY, 1), joinTime: '21:00', description: '',
  status: 'live', points: 50, ownPoints: null, salonIds: [], salonNames: [], createdBy: 'Head Office', canManage: false, waiting: 0, canCheck: false, joined: 9, me: 'joined',
  contestants: ['staff'], canJoin: false, canLeave: false, mine: { total: 4, count: 3, state: null }, place: 2, ...over,
})
const leave = (over: Partial<Leave>): Leave => ({
  id: 'l1', person: { id: 'st1', name: 'Nisha Babu', role: 'staff' }, appliedBy: { id: 'st1', name: 'Nisha Babu' }, salon: null, type: 'casual', from: addDays(TODAY, 4), to: addDays(TODAY, 5),
  half: 'full', days: 2, reason: null, status: 'approved', waitingForDocument: false, waitingForWorkedDay: false, attendance: null, ...over,
} as Leave)
const data: MyDashboard = {
  menus: actor.menus,
  today: TODAY,
  salon: { id: 's1', name: 'Hair Studio, Kakkattil' },
  points: {
    month: '2026-12',
    total: 185,
    sources: [{ label: 'Hygiene', points: 90 }, { label: 'Contest: Festive colour', points: 50 }, { label: 'Deep clean', points: 40 }, { label: 'Opening', points: 5 }],
    latest: [
      { id: 'a1', source: 'checklist', label: 'Hygiene', points: 10, earnedOn: addDays(TODAY, -1), salonName: null },
      { id: 'a2', source: 'deepclean', label: 'Deep clean', points: 40, earnedOn: addDays(TODAY, -2), salonName: null },
      { id: 'a3', source: 'checklist', label: 'Opening', points: 5, earnedOn: addDays(TODAY, -2), salonName: null },
    ],
    star: { needed: 500, progress: 320, stars: 2 },
  },
  report: { filed: null, dueTime: '23:59', lateClosed: false, dayOff: false },
  deepCleans: [{
    id: 'd', salonId: 's1', salonName: 'Hair Studio, Kakkattil', date: addDays(TODAY, 6), status: 'upcoming', waitingFor: null, points: 40, done: 0, total: 12, createdBy: 'Rahul',
    completedAt: null, completedBy: null, late: false, needsCluster: true, needsAdmin: true, clusterApprovedAt: null, clusterApprovedBy: null, adminApprovedAt: null, adminApprovedBy: null,
    redoNote: null, redoBy: null, canDelete: false,
  }],
  events: {
    toAnswer: 0,
    failed: 0,
    soon: [
      event({}),
      event({ id: 'e2', type: 'meeting', title: 'Festival week plan', status: 'scheduled', phase: 'upcoming', startsAt: at(1, '16:00'), endsAt: at(1, '16:45'), location: 'Kakkattil', assignee: null }),
      event({ id: 'e3', title: 'Learn the new colour range', status: 'in_progress', endsAt: at(3, '17:00'), createdBy: { id: 'st1', name: 'Nisha Babu', role: 'staff' } }),
    ],
  },
  contests: { items: [contest({}), contest({ id: 'k2', title: 'Spa Sunday', kind: 'service', me: null, mine: null, canJoin: true, place: null, points: null })], more: 0 },
  leaves: { daysOff: 1.5, waiting: 1, coming: [leave({}), leave({ id: 'l2', type: 'sick', status: 'pending', from: addDays(TODAY, 12), to: addDays(TODAY, 12), days: 1 })] },
  notices: [
    event({ id: 'n1', type: 'announcement', kind: 'notice', title: 'New year opening hours', description: 'Salons open at 9 am from 1 January. Tell every client who books.', status: 'published', createdBy: { id: 'u', name: 'Head Office', role: 'admin' }, acknowledgement: { mine: null, canAcknowledge: true, tracking: null } }),
  ],
}
afterEach(() => vi.clearAllMocks())

describe('what each part says', () => {
  it('points, contests and days off', () => {
    expect(pointsSay(data.points)?.text).toBe('180 more points for your next star.')
    expect(pointsSay({ ...data.points, star: { needed: null, progress: 0, stars: 0 } })).toBeUndefined()
    expect(contestsSay(data.contests!).text).toBe('You are in 1. 1 open to join.')
    expect(contestsSay({ items: [contest({ mine: { total: 4, count: 4, state: null } })], more: 0 })).toMatchObject({ tone: 'warn' })
    expect(contestsSay({ items: [contest({ mine: { total: 4, count: 3, state: 'rejected' } })], more: 0 })).toMatchObject({ tone: 'bad' })
    expect(contestsSay({ items: [], more: 0 }).text).toBe('No contests running.')
    expect(leavesSay(data.leaves!).text).toBe('1.5 days off this month. 1 request waiting for an answer.')
  })
})

describe("A staff member's dashboard", () => {
  it('shows their own points, work and days off', async () => {
    api.getMyDashboard.mockResolvedValue(data)
    render(<MyDashboardPage actor={actor} salons={[]} />)
    const points = await screen.findByRole('region', { name: 'Your points' })
    expect(points.textContent).toContain('320of 500 to a star')
    expect(points.textContent).toContain('2 stars earned so far')
    expect(within(screen.getByRole('region', { name: 'Your report' })).getByRole('link', { name: "Write today's report" })).toBeTruthy()
    const tasks = screen.getByRole('region', { name: 'Tasks and meetings' }).textContent
    expect(tasks).toContain('Task due 6:00 pm, from Anjali')
    expect(tasks).not.toContain('from Nisha')
    const contests = screen.getByRole('region', { name: 'Your contests' }).textContent
    expect(contests).toContain('#2of 9')
    expect(contests).toContain('3 of 4 tasks done')
    expect(screen.getByRole('region', { name: 'Your leave' }).textContent).toContain('Waiting for HR')
  })

  it('opens a contest, a new task and a leave request here', async () => {
    api.getMyDashboard.mockResolvedValue(data)
    api.getContest.mockReturnValue(new Promise(() => {}))
    const user = userEvent.setup()
    render(<MyDashboardPage actor={actor} salons={[]} />)
    await user.click(await screen.findByRole('button', { name: /Argan shampoo week/ }))
    expect(api.getContest).toHaveBeenCalledWith('k1')
    await user.click(screen.getByRole('button', { name: /Close/ }))
    await user.click(await screen.findByRole('button', { name: 'Create' }))
    await user.click(await screen.findByRole('menuitem', { name: 'New task' }))
    expect(await screen.findByRole('dialog', { name: 'New task' })).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Close' }))
    await user.click(await screen.findByRole('button', { name: 'Create' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Apply for leave' }))
    expect(await screen.findByRole('dialog')).toBeTruthy()
  })

  it('leaves out the menus they do not have', async () => {
    api.getMyDashboard.mockResolvedValue({ ...data, report: null, deepCleans: null, events: null, contests: null, leaves: null, notices: null })
    render(<MyDashboardPage actor={actor} salons={[]} />)
    await screen.findByRole('region', { name: 'Your points' })
    expect(screen.getAllByRole('region', { name: /./ })).toHaveLength(2) // the page and the points
    expect(screen.queryByRole('button', { name: /New task|Apply|Create/ })).toBeNull()
  })
})
