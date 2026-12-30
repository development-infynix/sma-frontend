import type { ReactNode } from 'react'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { CalendarEvent } from '@/api/calendar'
import type { Day } from '@/api/checklists'
import type { DayState, SalonDashboard } from '@/api/dashboard'
import type { DeepCleanSummary } from '@/api/deepclean'
import { addDays } from '@/lib/dates'
import { SalonDashboardPage } from './salon-dashboard'
import { checklistSays, cleanSays, eventsSay, reportSays, teamSays } from './salon-insights'

const api = vi.hoisted(() => ({ getSalonDashboard: vi.fn(), tickItems: vi.fn(), submitList: vi.fn() }))
vi.mock('@/api/dashboard', () => ({ getSalonDashboard: api.getSalonDashboard }))
vi.mock('@/api/checklists', () => ({ tickItems: api.tickItems, submitList: api.submitList }))
vi.mock('@/lib/toast', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))
vi.mock('@tanstack/react-router', () => ({
  Link: ({ to, children, ...rest }: { to: string; children: ReactNode }) => <a href={to} {...rest}>{children}</a>,
}))

const TODAY = '2026-12-19'
const at = (days: number, time: string) => `${addDays(TODAY, days)}T${time}:00+05:30`
const list = (id: string, name: string, items: number, ticked: number, sent = false): Day['lists'][number] => ({
  id, name, points: 10, submittedAt: sent ? at(0, '09:40') : null, submittedByName: sent ? 'Anjali' : null,
  items: Array.from({ length: items }, (_, index) => ({ id: `${id}${index}`, text: `${name} item ${index + 1}`, checked: index < ticked, points: null })),
})
const day: Day = {
  salonId: 's1', salonName: 'Hair Studio, Kakkattil', date: TODAY, status: 'in_progress', managerName: 'Anjali', submittedAt: null, submittedByName: null, done: 9, total: 17,
  approval: null, submitBy: '20:00', approveBy: null, approvalOpen: true, needsCluster: true, needsAdmin: true,
  clusterApprovedAt: null, clusterApprovedBy: null, adminApprovedAt: null, adminApprovedBy: null,
  rejectedAt: null, rejectedBy: null, rejectionNote: null, rejectionPhotos: [], fillClosed: false,
  lists: [list('a', 'Opening', 6, 6, true), list('b', 'Hygiene', 5, 3), list('c', 'Closing', 6, 0)],
}
const states: DayState[] = ['approved', 'approved', 'missed', 'approved', 'off', 'approved', 'approved', 'approved', 'rejected', 'approved', 'approved', 'off', 'waiting', 'open']
const event = (over: Partial<CalendarEvent>): CalendarEvent => ({
  id: 'e', type: 'task', title: 'Stock count', description: null, status: 'assigned', startsAt: at(0, '09:00'), endsAt: at(0, '18:00'),
  createdBy: { id: 'm1', name: 'Anjali', role: 'manager' }, assignee: { id: 'st1', name: 'Nisha Babu', role: 'staff' }, salon: null, priority: 'normal', rejectCount: 0,
  hold: null, cancelReason: null, remarks: null, extension: null, phase: null, kind: null, badge: null, location: null, members: null, group: null, audience: null, image: null,
  acknowledgement: null, createdAt: at(-1, '10:00'), updatedAt: at(-1, '10:00'), permissions: { canEdit: false, canDelete: false, actions: [] }, ...over,
})
const clean: DeepCleanSummary = {
  id: 'd', salonId: 's1', salonName: 'Hair Studio, Kakkattil', date: TODAY, status: 'due', waitingFor: null, points: 40, done: 4, total: 12, createdBy: 'Rahul Menon',
  completedAt: null, completedBy: null, late: false, needsCluster: true, needsAdmin: true, clusterApprovedAt: null, clusterApprovedBy: null, adminApprovedAt: null, adminApprovedBy: null,
  redoNote: null, redoBy: null, canDelete: false,
}
const data: SalonDashboard = {
  menus: ['sales', 'sales:targets', 'sales:payments', 'checklists', 'reports', 'calendar', 'notices', 'deepclean', 'leaves'],
  today: TODAY,
  salon: { id: 's1', name: 'Hair Studio, Kakkattil' },
  checklist: { day, days: states.map((state, index) => ({ date: addDays(TODAY, index - 13), state })) },
  report: { filed: null, dueTime: '23:59', lateClosed: false, dayOff: false },
  deepCleans: [clean, { ...clean, id: 'd2', status: 'upcoming', date: addDays(TODAY, 9) }],
  team: [
    { id: 'st1', name: 'Nisha Babu', reported: true, leave: null },
    { id: 'st2', name: 'Arun Das', reported: false, leave: { from: TODAY, to: addDays(TODAY, 2), half: 'full' } },
    { id: 'st3', name: 'Devi Raj', reported: false, leave: { from: addDays(TODAY, 4), to: addDays(TODAY, 4), half: 'full' } },
    { id: 'st4', name: 'Fathima Rahman', reported: true, leave: null },
    { id: 'st5', name: 'Kiran Joseph', reported: false, leave: null },
    { id: 'st6', name: 'Meera Suresh', reported: true, leave: null },
    { id: 'st7', name: 'Vishnu Prasad', reported: false, leave: null },
  ],
  reportsToApprove: 2,
  events: {
    toAnswer: 1,
    failed: 1,
    soon: [
      event({ id: 'e1' }),
      event({ id: 'e2', type: 'meeting', title: 'Festival week plan', status: 'scheduled', phase: 'upcoming', startsAt: at(1, '16:00'), endsAt: at(1, '16:45'), location: 'Kakkattil', assignee: null }),
      event({ id: 'e3', title: 'Learn the new colour range', status: 'in_progress', endsAt: at(3, '17:00'), group: { id: 'g', total: 4, done: 1, tasks: [] } }),
    ],
  },
  notices: [
    event({ id: 'n1', type: 'announcement', kind: 'notice', title: 'New year opening hours', description: 'Salons open at 9 am from 1 January. Tell every client who books.', status: 'published', createdBy: { id: 'u', name: 'Head Office', role: 'admin' }, acknowledgement: { mine: null, canAcknowledge: true, tracking: null } }),
    event({ id: 'n2', type: 'announcement', kind: 'notice', title: 'Uniform on Mondays', description: 'Black shirt, name badge on.', status: 'published', createdAt: at(-3, '10:00'), acknowledgement: { mine: null, canAcknowledge: false, tracking: { done: 5, total: 7, people: [] } } }),
  ],
  sales: { month: '2026-12', target: 180000, total: 98500, today: 7400 },
}
afterEach(() => vi.clearAllMocks())

describe('what each part says', () => {
  it('the checklist, until and after it is submitted', () => {
    const says = (over: Partial<Day>) => checklistSays({ day: { ...day, ...over }, days: [] })
    expect(says({}).text).toBe('1 of 3 lists submitted. Submit by 8:00 pm.')
    expect(says({ fillClosed: true })).toEqual({ tone: 'bad', text: 'Closed at 8:00 pm without being submitted.' })
    expect(says({ status: 'submitted', approval: 'waiting_admin' }).text).toBe('Submitted. Waiting for admin to approve.')
    expect(says({ status: 'submitted', approval: 'rejected', rejectedBy: 'Rahul', rejectionNote: 'Floor not mopped' })).toEqual({ tone: 'bad', text: 'Rejected by Rahul: Floor not mopped' })
  })

  it('their report, before, after and past its time', () => {
    const report = { filed: null, dueTime: '20:00', lateClosed: false, dayOff: false }
    const noon = new Date(at(0, '12:00'))
    const night = new Date(at(0, '21:00'))
    expect(reportSays(report, noon)).toMatchObject({ text: 'Not filed yet. Due by 8:00 pm.', open: true })
    expect(reportSays(report, night)).toMatchObject({ tone: 'warn', open: true })
    expect(reportSays({ ...report, lateClosed: true }, night)).toMatchObject({ tone: 'bad', open: false })
    expect(reportSays({ ...report, dayOff: true }, noon)).toMatchObject({ open: false })
    const filed = { submittedAt: at(0, '18:12'), chain: [{ level: 'cluster' as const, skipped: false, approvedAt: null }] }
    expect(reportSays({ ...report, filed }).text).toBe('Filed at 6:12 pm. Waiting for the cluster manager to approve.')
    expect(reportSays({ ...report, filed: { ...filed, chain: [] } }).text).toBe('Filed at 6:12 pm.')
  })

  it('the deep clean, the team and what is coming', () => {
    expect(cleanSays({ ...clean, status: 'redo', redoBy: 'Rahul', redoNote: 'AC vents are dusty' })).toEqual({ tone: 'bad', text: 'Rahul asked for a redo: AC vents are dusty' })
    expect(cleanSays({ ...clean, status: 'submitted', waitingFor: 'cluster' }).text).toBe('Submitted. Waiting for the cluster manager to approve.')
    expect(teamSays(data)).toEqual({ tone: 'warn', text: '7 staff, 1 on leave. 3 of 7 reports filed. 2 reports to approve.' })
    expect(eventsSay(data.events!)).toEqual({ tone: 'bad', text: '1 task past its deadline. 1 task waiting for your answer.' })
    expect(eventsSay({ soon: [], toAnswer: 0, failed: 0 }).text).toBe('Nothing in the next 7 days.')
  })
})

describe("A salon manager's dashboard", () => {
  it('shows their day, their team and what is coming', async () => {
    api.getSalonDashboard.mockResolvedValue(data)
    render(<SalonDashboardPage salons={[]} />)
    const checklist = await screen.findByRole('region', { name: "Today's checklist" })
    expect(within(checklist).getByRole('button', { name: /Hygiene/ }).textContent).toContain('3 of 5 ticked')
    expect(checklist.textContent).toContain('10 of 11 submitted')
    expect(within(screen.getByRole('region', { name: 'Your report' })).getByRole('link', { name: "Write today's report" }).getAttribute('href')).toBe('/reports')
    expect(screen.getByRole('region', { name: 'Deep clean' }).textContent).toContain('4 of 12 ticked1 more open')
    const team = within(await screen.findByRole('region', { name: 'Your team today' })).getAllByRole('listitem').map((item) => item.textContent)
    expect(team.at(-1)).toContain('Arun DasOn leave until Mon, 21 Dec')
    expect(screen.getByRole('region', { name: 'Sales' }).textContent).toContain('₹7,400 today')
    expect(screen.getByRole('region', { name: 'Tasks and meetings' }).textContent).toContain('1 of 4 done')
    expect(screen.getByRole('region', { name: 'Notices' }).textContent).toContain('1 to acknowledge.')
  })

  it('ticks and submits a list without leaving', async () => {
    api.getSalonDashboard.mockResolvedValue({ ...data, checklist: { ...data.checklist!, day: { ...day, lists: [list('b', 'Hygiene', 2, 1)] } } })
    const after = { ...day, lists: [list('b', 'Hygiene', 2, 2)] }
    api.tickItems.mockResolvedValue(after)
    const user = userEvent.setup()
    render(<SalonDashboardPage salons={[]} />)
    await user.click(await screen.findByRole('button', { name: /Hygiene/ }))
    await user.click(await screen.findByRole('checkbox', { name: /Hygiene item 2/ }))
    expect(api.tickItems).toHaveBeenCalledWith('s1', TODAY, [{ id: 'b1', checked: true }])
    await waitFor(() => expect(screen.getByRole('button', { name: 'Submit' }).hasAttribute('disabled')).toBe(false))
    expect(api.getSalonDashboard).toHaveBeenCalledTimes(1)
  })

  it('starts a task, a meeting or a notice, and opens one', async () => {
    api.getSalonDashboard.mockResolvedValue(data)
    const user = userEvent.setup()
    render(<SalonDashboardPage salons={[]} />)
    await user.click(await screen.findByRole('button', { name: 'Create' }))
    for (const name of ['New task', 'New meeting', 'Post notice']) {
      expect(await screen.findByRole('menuitem', { name })).toBeTruthy()
    }
    await user.click(await screen.findByRole('menuitem', { name: 'New meeting' }))
    expect(await screen.findByRole('dialog', { name: 'New meeting' })).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Close' }))
    await user.click(screen.getByRole('button', { name: /New year opening hours/ }))
    expect(await screen.findByRole('dialog', { name: 'New year opening hours' })).toBeTruthy()
  })

  it('leaves out the menus they do not have', async () => {
    api.getSalonDashboard.mockResolvedValue({
      ...data, checklist: null, report: null, deepCleans: null, events: null, notices: null, sales: null, reportsToApprove: 0,
      team: data.team.map((person) => ({ ...person, reported: null, leave: null })),
    })
    render(<SalonDashboardPage salons={[]} />)
    expect((await screen.findByRole('region', { name: 'Your team today' })).textContent).toContain('7 staff.')
    expect(screen.getAllByRole('region', { name: /./ })).toHaveLength(2) // the page and the team
    expect(screen.queryByRole('button', { name: /New|Post|Create/ })).toBeNull()
  })
})
