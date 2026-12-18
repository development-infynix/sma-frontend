import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { PointAward } from '@/api/points'
import type { Actor, Role } from '@/api/session'
import { indiaMonth } from '@/modules/sales/labels'
import { UsersTable } from '@/modules/settings/users-table'
import { RewardsPage } from './rewards-page'

const api = vi.hoisted(() => ({ getMyPoints: vi.fn(), getPointsInsights: vi.fn(), getPointsHistory: vi.fn(), getPointsRules: vi.fn() }))
vi.mock('@/api/points', async (importOriginal) => ({ ...(await importOriginal<typeof import('@/api/points')>()), ...api }))

const month = indiaMonth()
const actor = (role: Role): Actor => ({ id: 'me', name: 'Me', role, salonIds: ['s1', 's2'], clusterSalonIds: [], menus: [] })
const award = (id: string, label: string, points: number, day: string): PointAward => ({ id, source: 'checklist', label, points, earnedOn: `${month}-${day}`, salonName: 'Kakkattil' })
const awards = [award('1', 'Grooming', 90, '17'), award('2', 'Hygiene', 10, '17'), award('3', 'Grooming', 90, '16')]
const insights = {
  month, total: 1220, previousTotal: 1000, earning: 3, people: 4,
  days: [{ date: `${month}-16`, points: 500 }, { date: `${month}-17`, points: 720 }],
  salons: [{ id: 's1', name: 'Kakkattil', points: 1220 }, { id: 's2', name: 'Vatakara', points: 0 }],
  sources: [{ source: 'checklist', label: 'Grooming', points: 900 }, { source: 'checklist', label: 'Hygiene', points: 320 }],
  top: [{ id: 'a', name: 'Akhil Raj', role: 'manager', points: 600 }, { id: 's', name: 'Soumya Haridas', role: 'staff', points: 400 }],
}

beforeEach(() => {
  vi.clearAllMocks()
  localStorage.clear()
  api.getMyPoints.mockResolvedValue({ month, total: 190, awards })
  api.getPointsInsights.mockResolvedValue(insights)
  api.getPointsRules.mockResolvedValue({
    checklists: [
      { id: 'l1', name: 'Grooming', points: 90, items: [{ id: 'i1', text: 'Clean uniform', points: 90 }, { id: 'i2', text: 'Name badge', points: null }] },
      { id: 'l2', name: 'Closing checklist', points: null, items: [{ id: 'i3', text: 'Lights off', points: null }] },
    ],
  })
})

describe('Rewards', () => {
  it.each([
    ['admin', ['People', 'Allocation']],
    ['cluster', ['My points', 'People', 'Allocation']],
    ['manager', ['My points', 'People', 'Allocation']],
    ['staff', ['My points', 'Allocation']],
  ] as const)('gives %s their tabs', (role, tabs) => {
    render(<RewardsPage actor={actor(role)} />)
    expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual(tabs)
  })

  it('shows staff their total, what gave it, and the awards by day', async () => {
    render(<RewardsPage actor={actor('staff')} />)
    expect(await screen.findByText('190')).toBeTruthy()
    expect(api.getMyPoints).toHaveBeenCalledWith(month)
    expect(screen.getByText('Earned on 2 days')).toBeTruthy()
    const sources = within(screen.getByRole('region', { name: 'Where they came from' }))
    expect(sources.getAllByRole('listitem').map((row) => row.textContent)).toEqual(['Grooming180', 'Hygiene10'])
    expect(screen.getByText('100 pts')).toBeTruthy() // the 17th's two awards
    expect(api.getPointsInsights).not.toHaveBeenCalled()
  })

  it('shows the month of the people as figures and charts', async () => {
    render(<RewardsPage actor={actor('admin')} />)
    const given = await screen.findByText('Points given')
    expect(given.parentElement!.textContent).toMatch(/^Points given1,22022% more than /)
    expect(api.getPointsInsights).toHaveBeenCalledWith(month)
    expect(screen.getByText('3 of 4')).toBeTruthy()
    expect(screen.getByText('1 with no points yet')).toBeTruthy()
    expect(screen.getByText('305')).toBeTruthy()
    expect(screen.getByText('720 pts given')).toBeTruthy()
    const days = within(screen.getByRole('region', { name: 'Points by day' }))
    expect(days.getAllByRole('listitem').map((row) => row.textContent)).toEqual([expect.stringMatching(/500 pts$/), expect.stringMatching(/720 pts$/)])
    const top = within(screen.getByRole('region', { name: 'Top five people' }))
    expect(top.getAllByRole('listitem').map((row) => row.textContent)).toEqual(['Akhil Raj Salon manager600', 'Soumya Haridas Staff400'])
  })

  it('leaves out By salon for one salon, and says when a month has no points', async () => {
    const user = userEvent.setup()
    api.getPointsInsights.mockResolvedValueOnce({ ...insights, salons: insights.salons.slice(0, 1) })
    const view = render(<RewardsPage actor={actor('manager')} />)
    await user.click(screen.getByRole('tab', { name: 'People' }))
    expect(await screen.findByRole('region', { name: 'What gave points' })).toBeTruthy()
    expect(screen.queryByRole('region', { name: 'By salon' })).toBeNull()
    view.unmount()
    api.getPointsInsights.mockResolvedValueOnce({ ...insights, total: 0, days: [], sources: [], top: [] })
    render(<RewardsPage actor={actor('admin')} />)
    expect(await screen.findByText(/^No points in /)).toBeTruthy()
  })

  it('has six allocation cards; Checklists opens its points, and only admin sees which have none', async () => {
    const user = userEvent.setup()
    const view = render(<RewardsPage actor={actor('admin')} />)
    await user.click(screen.getByRole('tab', { name: 'Allocation' }))
    expect(await screen.findByText('90 pts a day')).toBeTruthy()
    const cards = within(screen.getByRole('list', { name: 'Allocation' })).getAllByRole('listitem')
    expect(cards.map((card) => card.querySelector('.reward-alloc__name')?.textContent)).toEqual([
      'Checklists', 'Cross verifications', 'Contests', 'Deep clean', 'Points to stars', 'Star of the month',
    ])
    expect(screen.getAllByText('Not set up yet')).toHaveLength(5)
    await user.click(screen.getByRole('button', { name: /90 pts a day/ }))
    const drawer = within(await screen.findByRole('dialog'))
    expect(drawer.getByText('Clean uniform')).toBeTruthy()
    expect(drawer.queryByText('Name badge')).toBeNull()
    expect(drawer.getByText(/No points set: Closing checklist/)).toBeTruthy()
    view.unmount()
    render(<RewardsPage actor={actor('staff')} />)
    await user.click(screen.getByRole('tab', { name: 'Allocation' }))
    await user.click(await screen.findByRole('button', { name: /90 pts a day/ }))
    expect(await screen.findByText('Clean uniform')).toBeTruthy()
    expect(screen.queryByText(/No points set/)).toBeNull()
  })
})

describe('Settings: the Points tab of a user drawer', () => {
  it('shows every month, page by page, or one month', async () => {
    const user = userEvent.setup()
    api.getPointsHistory.mockImplementation((_id: string, page: number, only: string | null) => Promise.resolve(
      only ? { total: 0, awards: [], hasMore: false }
      : page === 1 ? { total: 190, awards: awards.slice(0, 1), hasMore: true }
      : { total: 190, awards: awards.slice(1), hasMore: false },
    ))
    render(<UsersTable actor={actor('admin')} users={[{ id: 's', name: 'Soumya Haridas', role: 'staff', username: 'soumya', email: null, phone: null, active: true, salons: [] }]} />)
    await user.click(screen.getByRole('button', { name: 'Soumya Haridas' }))
    const drawer = within(await screen.findByRole('dialog'))
    await user.click(drawer.getByRole('tab', { name: 'Points' }))
    expect(await drawer.findByText('190 pts')).toBeTruthy()
    expect(api.getPointsHistory).toHaveBeenCalledWith('s', 1, null)
    await user.click(drawer.getByRole('button', { name: 'Load more' }))
    expect(await drawer.findByText('100 pts')).toBeTruthy() // the 17th, from both pages
    expect(drawer.queryByRole('button', { name: 'Load more' })).toBeNull()
    await user.click(drawer.getByRole('combobox', { name: 'Month: All months' }))
    await user.click((await screen.findAllByRole('option'))[1]!)
    expect(await drawer.findByText(/^No points in /)).toBeTruthy()
    expect(api.getPointsHistory).toHaveBeenLastCalledWith('s', 1, expect.stringMatching(/^\d{4}-\d{2}$/))
  })
})
