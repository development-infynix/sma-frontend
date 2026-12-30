import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { DashboardData, DayState } from '@/api/dashboard'
import { ApiError } from '@/api/session'
import { addDays } from '@/lib/dates'
import { axisStep, short } from './collection-chart'
import { DashboardPage } from './dashboard-page'
import { checklistFinding, collectionFinding, collectionOf, mixFinding, needsOf, rankSalons, salonsFinding, share } from './insights'

const api = vi.hoisted(() => ({ getDashboard: vi.fn() }))
vi.mock('@/api/dashboard', () => api)
vi.mock('@tanstack/react-router', () => ({
  Link: ({ to, children, ...rest }: { to: string; children: ReactNode }) => <a href={to} {...rest}>{children}</a>,
}))

const TODAY = '2026-12-19'
const salon = (id: string, name: string, target: number, service: number, product: number, staff: number) => ({
  id, name, target, service, product, staff, managerName: null, payments: service + product ? 4 : 0,
})
const salons = [
  salon('a', 'Edappal', 100000, 60000, 20000, 9),
  salon('b', 'Kakkattil', 150000, 30000, 5000, 7),
  salon('c', 'Pattambi', 60000, 0, 0, 6),
  salon('d', 'East Fort', 0, 12000, 3000, 8),
]
const pattern: Record<string, DayState> = { a: 'approved', b: 'waiting', c: 'missed', d: 'approved' }

const data: DashboardData = {
  role: 'admin',
  menus: ['sales', 'clients', 'calendar', 'notices', 'deepclean', 'contests', 'checklists', 'reports', 'leaves', 'sales:targets', 'sales:payments'],
  today: TODAY,
  month: '2026-12',
  targetsOpen: true,
  salons,
  targets: { service: 220000, product: 90000 },
  days: [
    { date: '2026-12-02', service: 30000, product: 8000, payments: 5 },
    { date: '2026-12-09', service: 42000, product: 0, payments: 4 },
    { date: '2026-12-17', service: 30000, product: 20000, payments: 3 },
  ],
  lastMonth: [{ date: '2026-11-05', total: 50000 }, { date: '2026-11-18', total: 54000 }, { date: '2026-11-28', total: 90000 }],
  methods: [{ method: 'cash', total: 40000, payments: 4 }, { method: 'upi', total: 90000, payments: 8 }],
  clients: { total: 1502, added: 12 },
  team: { cluster: 3, manager: 7, staff: 30, hr: 1 },
  checklists: {
    toApprove: 2,
    days: salons.flatMap(({ id }) => Array.from({ length: 14 }, (_, index) => ({
      salonId: id,
      date: addDays(TODAY, -index),
      state: index === 0 && id === 'c' ? ('open' as const) : index === 6 ? ('off' as const) : pattern[id]!,
    }))),
  },
  reports: { filed: 21, expected: 40, toApprove: 2 },
  contests: [
    { id: 'x', title: 'Argan shampoo push', kind: 'product', status: 'live', startDate: '2026-12-10', endDate: '2027-01-18', joinBy: '2026-12-15', joined: 4, waiting: 1, canCheck: true, tasks: 3, done: 7 },
    { id: 'y', title: 'New year facials', kind: 'service', status: 'upcoming', startDate: '2027-01-01', endDate: '2027-01-31', joinBy: '2026-12-31', joined: 0, waiting: 0, canCheck: true, tasks: 2, done: 0 },
  ],
  deepCleans: {
    approved: 2,
    open: [
      { id: 'k', salonName: 'Pattambi', date: '2026-12-15', status: 'overdue', waitingFor: null },
      { id: 'l', salonName: 'Edappal', date: '2026-12-18', status: 'submitted', waitingFor: 'admin' },
    ],
  },
  leaves: {
    away: [{ id: 'v', name: 'Nisha Babu', role: 'staff', salonName: 'Edappal', type: 'casual', from: TODAY, to: TODAY, half: 'full', reason: null }],
    waiting: [],
    forAdmin: 1,
    forHr: 1,
  },
  tasks: { toAnswer: 0, failed: 2, open: 6 },
}

/** A cluster manager of two of the salons. */
const cluster: DashboardData = {
  ...data,
  role: 'cluster',
  salons: salons.slice(0, 2),
  targets: { service: 170000, product: 80000 },
  clients: { total: 214, added: 9 },
  team: { cluster: 0, manager: 2, staff: 16, hr: 0 },
  checklists: { toApprove: 3, days: data.checklists.days.filter((day) => day.salonId < 'c') },
  reports: { filed: 11, expected: 18, toApprove: 0 },
  deepCleans: { approved: 1, open: [
    { id: 'l', salonName: 'Edappal', date: '2026-12-18', status: 'submitted', waitingFor: 'cluster' },
    { id: 'm', salonName: 'Kakkattil', date: '2026-12-17', status: 'submitted', waitingFor: 'admin' },
  ] },
  leaves: {
    away: [{ ...data.leaves.away[0]!, reason: 'Fever since last night' }],
    waiting: [{ ...data.leaves.away[0]!, id: 'w', name: 'Arun Das', from: '2026-12-22', to: '2026-12-23', reason: 'Sister’s wedding in Thrissur', waitingFor: 'hr' }],
    forAdmin: 0,
    forHr: 1,
  },
}

afterEach(() => vi.clearAllMocks())

describe('Dashboard findings', () => {
  it('sets the month against an even pace and last month by the same day', () => {
    const collection = collectionOf(data)
    expect(collection).toMatchObject({ total: 130000, target: 310000, daysGone: 19, daysLeft: 12, before: 104000 })
    expect(collection.points).toHaveLength(31)
    expect(collection.points[18]!.total).toBe(130000)
    expect(collection.points[19]!.total).toBeNull()
    // 3,10,000 × 19 ÷ 31 is 1,90,000; 1,80,000 to go over 12 days.
    expect(collectionFinding(collection)).toEqual({
      tone: 'bad',
      text: '₹60,000 behind an even pace to the target. The 12 days left must bring ₹15,000 a day to reach it.',
    })
  })

  it('reads a finished month as a whole, and a month with no target', () => {
    const past = collectionOf({ ...data, today: '2027-01-04' })
    expect(past).toMatchObject({ daysGone: 31, daysLeft: 0, before: 194000 })
    expect(collectionFinding(past).text).toBe('₹1,80,000 short of the target.')
    expect(collectionFinding({ ...past, target: 130000 })).toEqual({ tone: 'ok', text: 'Target reached.' })
    expect(collectionFinding({ ...past, target: 0 }).text).toContain('No target is set')
    expect(collectionOf({ ...data, lastMonth: [] }).before).toBeNull()
  })

  it('names what matters among the salons, the mix and the checklists', () => {
    expect(rankSalons(salons).map(({ id }) => id)).toEqual(['a', 'b', 'c', 'd'])
    expect(salonsFinding(data).text).toBe('1 of 4 salons has recorded no payment this month.')
    expect(salonsFinding({ ...data, salons: salons.filter(({ id }) => id !== 'c') }).text).toBe('Kakkattil is furthest from its target, at 23%.')
    expect(mixFinding(data.targets, 102000, 28000)).toEqual({ tone: 'warn', text: 'Products bring 22% of the collection; the targets count on 29%.' })
    expect(checklistFinding(data).text).toBe('12 of 51 checklist days missed. Pattambi missed the most (12).')
    expect(share(3, 10000)).toBe('under 1%')
  })

  it('lists only what needs admin', () => {
    expect(needsOf(data).map(({ count, text }) => `${count} ${text}`)).toEqual([
      '1 leave to decide',
      '2 checklists to approve',
      '2 reports to approve',
      '1 deep clean to approve',
      '1 contest entry to check',
      '1 deep clean overdue',
      '2 tasks past their deadline',
      '1 salon without a target',
    ])
    // Targets can no longer be set: nothing to do about it.
    expect(needsOf({ ...data, targetsOpen: false }).some(({ key }) => key === 'targets')).toBe(false)
  })

  it('asks a cluster manager only for what they decide', () => {
    expect(needsOf({ ...cluster, salons, leaves: { ...cluster.leaves, forAdmin: 4 } }).map(({ count, text }) => `${count} ${text}`)).toEqual([
      '3 checklists to approve',
      '1 deep clean to approve',
      '1 contest entry to check',
      '2 tasks past their deadline',
    ])
  })

  it('asks nothing of a cluster manager who can only view', () => {
    const view = { ...cluster, salons, checklists: { ...cluster.checklists, toApprove: 0 }, deepCleans: { ...cluster.deepCleans, open: cluster.deepCleans.open.map((clean) => ({ ...clean, waitingFor: 'admin' as const })) }, contests: cluster.contests.map((contest) => ({ ...contest, canCheck: false })) }
    expect(needsOf(view).map(({ key }) => key)).toEqual(['late-tasks'])
  })

  it('keeps the axis round', () => {
    expect([0, 3, 900, 310000].map(axisStep)).toEqual([1, 1, 250, 100000])
    expect([0, 2500, 150000, 12500000].map(short)).toEqual(['₹0', '₹2.5K', '₹1.5L', '₹1.25Cr'])
  })
})

describe('Dashboard', () => {
  it('shows every card, each opening its screen', async () => {
    api.getDashboard.mockResolvedValue(data)
    render(<DashboardPage role="admin" salons={[]} />)
    const collection = await screen.findByRole('region', { name: 'Collection' })
    expect(collection.textContent).toContain('₹1,30,000')
    expect(collection.textContent).toContain('42%of ₹3,10,000')
    expect(collection.textContent).toContain('Even pace today: 61%')
    expect(collection.textContent).toContain('25% more than November by this day')
    const totals = screen.getByRole('list', { name: 'Totals' })
    expect(totals.textContent).toContain('Clients1,502')
    expect(totals.textContent).toContain('Away today1Nisha Babu')
    const now = screen.getByRole('region', { name: 'Today' })
    expect(now.textContent).toContain('Checklists today3 of 4 submitted')
    expect(now.textContent).toContain('Reports today21 of 40 filed')
    expect(screen.getByRole('link', { name: 'Open Contests' }).getAttribute('href')).toBe('/contests')
    expect(screen.getByRole('region', { name: 'Contests' }).textContent).toContain('1 live, 1 upcoming.')
    expect(screen.getByRole('region', { name: 'Contests' }).textContent).toContain('7 of 12 tasks done')
    expect(screen.getByRole('region', { name: 'Leaves' }).textContent).toContain('1 away today. 2 waiting for a decision.')
  })

  it('shows a cluster manager the reasons for leave, to read only', async () => {
    api.getDashboard.mockResolvedValue(cluster)
    render(<DashboardPage role="admin" salons={[]} />)
    const leaves = await screen.findByRole('region', { name: 'Leaves' })
    expect(leaves.textContent).toContain('Fever since last night')
    expect(leaves.textContent).toContain('Waiting for HR')
    expect(leaves.textContent).toContain('Sister’s wedding in Thrissur')
    expect(within(leaves).queryByRole('button')).toBeNull()
    expect(screen.getByRole('list', { name: 'Totals' }).textContent).toContain('2149 new in December')
    expect(screen.getByRole('region', { name: 'Deep clean' }).textContent).toContain('waiting for admin')
  })

  it('leaves out the cards of menus they do not have', async () => {
    api.getDashboard.mockResolvedValue({ ...cluster, menus: ['calendar', 'contests'] } satisfies DashboardData)
    render(<DashboardPage role="admin" salons={[]} />)
    await screen.findByRole('region', { name: 'Contests' })
    expect(screen.getAllByRole('region').map((card) => card.getAttribute('aria-label'))).toEqual(['Dashboard', 'Needs you', 'Contests', 'Staff by salon'])
    expect(screen.getByRole('list', { name: 'Totals' }).textContent).not.toMatch(/Clients|Away/)
  })

  it('reads a day with the arrow keys, and has every figure in a table', async () => {
    api.getDashboard.mockResolvedValue(data)
    const user = userEvent.setup()
    render(<DashboardPage role="admin" salons={[]} />)
    const plot = await screen.findByRole('group', { name: /^Running total/ })
    fireEvent.keyDown(plot, { key: 'ArrowLeft' })
    expect(within(plot).getByRole('status').textContent).toContain('₹1,30,000 so far')
    await user.click(screen.getByRole('button', { name: 'By day' }))
    expect(screen.getByRole('group', { name: /^Collection by day/ })).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Table' }))
    expect(within(screen.getByRole('region', { name: 'Collection by day' })).getAllByRole('row')).toHaveLength(4)
  })

  it('says so when there is nothing yet', async () => {
    api.getDashboard.mockResolvedValue({
      ...data,
      salons: salons.map((each) => ({ ...each, target: 0, service: 0, product: 0, payments: 0 })),
      targets: { service: 0, product: 0 },
      targetsOpen: false,
      days: [], lastMonth: [], methods: [], contests: [],
      clients: { total: 0, added: 0 },
      checklists: { days: [], toApprove: 0 },
      reports: { filed: 0, expected: 0, toApprove: 0 },
      deepCleans: { open: [], approved: 0 },
      leaves: { away: [], waiting: [], forAdmin: 0, forHr: 0 },
      tasks: { toAnswer: 0, failed: 0, open: 0 },
    } satisfies DashboardData)
    render(<DashboardPage role="admin" salons={[]} />)
    expect(await screen.findByText('Nothing is waiting for you, and nothing is late.')).toBeTruthy()
    for (const text of ['No contests scheduled.', 'None scheduled. 0 approved in December.', 'Nobody is away today.', 'Nothing collected yet this month.']) {
      expect(screen.getByText(text)).toBeTruthy()
    }
  })

  it('offers another try when it cannot load', async () => {
    api.getDashboard.mockRejectedValueOnce(new ApiError('Server is down.', 503)).mockResolvedValueOnce(data)
    render(<DashboardPage role="admin" salons={[]} />)
    expect((await screen.findByRole('alert')).textContent).toContain('Server is down.')
    await userEvent.setup().click(screen.getByRole('button', { name: 'Try again' }))
    await waitFor(() => expect(screen.getByRole('region', { name: 'Collection' })).toBeTruthy())
  })

  it('starts a task, a meeting or a notice, of the menus they have', async () => {
    const user = userEvent.setup()
    api.getDashboard.mockResolvedValue({ ...data, menus: [...new Set([...data.menus, 'calendar', 'notices'])] })
    const { unmount } = render(<DashboardPage role="admin" salons={[]} />)
    await user.click(await screen.findByRole('button', { name: 'Create' }))
    for (const name of ['New task', 'New meeting', 'Post notice']) {
      expect(await screen.findByRole('menuitem', { name })).toBeTruthy()
    }
    for (const [item, title] of [['New task', 'New task'], ['New meeting', 'New meeting'], ['Post notice', /notice|announcement/i]] as const) {
      // The menu is open from the enumeration above (and reopens after each choice).
      await user.click(await screen.findByRole('menuitem', { name: item }))
      expect(await screen.findByRole('dialog', { name: title })).toBeTruthy()
      await user.click(screen.getByRole('button', { name: 'Close' }))
      await user.click(await screen.findByRole('button', { name: 'Create' }))
    }
    await user.keyboard('{Escape}')
    unmount()
    // One thing to make is the button itself, with no menu.
    api.getDashboard.mockResolvedValue({ ...cluster, menus: ['notices'] })
    render(<DashboardPage role="cluster" salons={[]} />)
    expect(await screen.findByRole('button', { name: 'Post notice' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: /^New/ })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Create' })).toBeNull()
  })
})
