import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { PointAward } from '@/api/points'
import { ApiError, type Actor, type Role } from '@/api/session'
import { Toaster } from '@/defaultcomponents/toast'
import { indiaMonth } from '@/modules/sales/labels'
import { UsersTable } from '@/modules/settings/users-table'
import { RewardsPage } from './rewards-page'

const api = vi.hoisted(() => ({ getMyPoints: vi.fn(), getPointsInsights: vi.fn(), getPointsHistory: vi.fn(), savePointsApplications: vi.fn(), getPointsRules: vi.fn() }))
const lists = vi.hoisted(() => ({ saveChecklist: vi.fn(), editChecklists: { deleteList: vi.fn() } }))
vi.mock('@/api/checklists', async (importOriginal) => ({ ...(await importOriginal<typeof import('@/api/checklists')>()), ...lists }))
vi.mock('@/api/points', async (importOriginal) => ({ ...(await importOriginal<typeof import('@/api/points')>()), ...api }))

const month = indiaMonth()
const DEEP_OFF = { on: false, points: null, custom: false }
const NO_REJECTION = { on: false, use: 'checklist' as const, points: null }
const actor = (role: Role): Actor => ({ id: 'me', name: 'Me', role, salonIds: ['s1', 's2'], clusterSalonIds: [], menus: [] })
const award = (id: string, label: string, points: number, day: string): PointAward => ({ id, source: 'checklist', label, points, earnedOn: `${month}-${day}`, salonName: 'Kakkattil' })
const awards = [award('1', 'Grooming', 90, '17'), award('2', 'Hygiene', 10, '17'), award('3', 'Grooming', 90, '16')]
const insights = {
  month, total: 1220, previousTotal: 1000, earning: 3, people: 4,
  waiting: { points: 150, cluster: 2, admin: 1 }, missed: { points: 80, rejected: 1, unfinished: 2, expired: 0 },
  days: [{ date: `${month}-16`, points: 500 }, { date: `${month}-17`, points: 720 }],
  salons: [{ id: 's1', name: 'Kakkattil', points: 1220, people: 4 }, { id: 's2', name: 'Vatakara', points: 0, people: 0 }],
  sources: [{ source: 'checklist', label: 'Grooming', points: 900 }, { source: 'checklist', label: 'Hygiene', points: 320 }],
  top: [{ id: 'a', name: 'Akhil Raj', role: 'manager', points: 600 }, { id: 's', name: 'Soumya Haridas', role: 'staff', points: 400 }],
}

beforeEach(() => {
  vi.clearAllMocks()
  localStorage.clear()
  api.getMyPoints.mockResolvedValue({ month, total: 190, awards })
  api.getPointsInsights.mockResolvedValue(insights)
  api.getPointsRules.mockResolvedValue({
    applications: { approval: { on: false, points: null, rejection: NO_REJECTION }, target: { on: true, points: 200 }, deepClean: DEEP_OFF },
    checklists: [
      { id: 'l1', name: 'Grooming', points: 90, items: [{ id: 'i1', text: 'Clean uniform', points: 90 }, { id: 'i2', text: 'Name badge', points: null }] },
      { id: 'l2', name: 'Closing checklist', points: null, items: [{ id: 'i3', text: 'Lights off', points: null }] },
    ],
  })
})

describe('Rewards', () => {
  it.each([
    ['admin', ['Analytics', 'Allocation']],
    ['cluster', ['My points', 'Analytics', 'Allocation']],
    ['manager', ['My points', 'Analytics', 'Allocation']],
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
    const tile = (label: string) => screen.getByText(label).parentElement!.textContent
    expect(tile('Waiting for approval')).toBe('Waiting for approval1502 days with cluster, 1 day with admin')
    expect(tile('Points missed')).toBe('Points missed801 rejected, 2 unfinished')
    expect(tile('People with no points')).toBe('People with no points1Out of 4')
    const salons = within(screen.getByRole('region', { name: 'By salon' }))
    expect(salons.getAllByRole('listitem').map((row) => row.textContent)).toEqual(['Kakkattil 305 a person1,220', 'Vatakara0'])
    const days = within(screen.getByRole('region', { name: 'Points by day' }))
    expect(days.getAllByRole('listitem').map((row) => row.textContent)).toEqual([expect.stringMatching(/500 pts$/), expect.stringMatching(/720 pts$/)])
    const top = within(screen.getByRole('region', { name: 'Top five people' }))
    expect(top.getAllByRole('listitem').map((row) => row.textContent)).toEqual(['Akhil Raj Salon manager600', 'Soumya Haridas Staff400'])
  })

  it('leaves out By salon for one salon, and says when a month has no points', async () => {
    const user = userEvent.setup()
    api.getPointsInsights.mockResolvedValueOnce({ ...insights, salons: insights.salons.slice(0, 1) })
    const view = render(<RewardsPage actor={actor('manager')} />)
    await user.click(screen.getByRole('tab', { name: 'Analytics' }))
    expect(await screen.findByRole('region', { name: 'What gave points' })).toBeTruthy()
    expect(screen.queryByRole('region', { name: 'By salon' })).toBeNull()
    view.unmount()
    const nothing = { ...insights, total: 0, days: [], sources: [], top: [] }
    api.getPointsInsights.mockResolvedValueOnce(nothing)
    const waiting = render(<RewardsPage actor={actor('admin')} />)
    expect(await screen.findByText(/^No points in /)).toBeTruthy()
    expect(screen.getByText('Waiting for approval')).toBeTruthy() // none given, but some are on their way
    waiting.unmount()
    api.getPointsInsights.mockResolvedValueOnce({ ...nothing, waiting: { points: 0, cluster: 0, admin: 0 }, missed: { points: 0, rejected: 0, unfinished: 0, expired: 0 } })
    render(<RewardsPage actor={actor('admin')} />)
    expect(await screen.findByText(/^No points in /)).toBeTruthy()
    expect(screen.queryByText('Waiting for approval')).toBeNull()
  })

  it('has six allocation cards; Checklists opens its points, and only admin sees those without', async () => {
    const user = userEvent.setup()
    const view = render(<RewardsPage actor={actor('admin')} />)
    await user.click(screen.getByRole('tab', { name: 'Allocation' }))
    expect(await screen.findByText('90 pts a day')).toBeTruthy()
    const cards = within(screen.getByRole('list', { name: 'Allocation' })).getAllByRole('listitem')
    expect(cards.map((card) => card.querySelector('.reward-alloc__name')?.textContent)).toEqual([
      'Checklists', 'Applications', 'Contests', 'Points to stars', 'Star of the month',
    ])
    expect(screen.getAllByText('Not set up yet')).toHaveLength(3)
    await user.click(screen.getByRole('button', { name: /90 pts a day/ }))
    const drawer = within(await screen.findByRole('dialog'))
    expect(drawer.getByText('Clean uniform')).toBeTruthy()
    expect(within(drawer.getByRole('region', { name: 'Closing checklist' })).getByText(/no points/)).toBeTruthy()
    view.unmount()
    render(<RewardsPage actor={actor('staff')} />)
    await user.click(screen.getByRole('tab', { name: 'Allocation' }))
    await user.click(await screen.findByRole('button', { name: /90 pts a day/ }))
    expect(await screen.findByText('Clean uniform')).toBeTruthy()
    expect(screen.queryByText('Name badge')).toBeNull()
    expect(screen.queryByRole('region', { name: 'Closing checklist' })).toBeNull()
    expect(screen.queryByRole('button', { name: /^(Edit|Add)/ })).toBeNull()
  })
})

describe('Allocation: admin edits a checklist in its own container', () => {
  async function openDrawer() {
    const user = userEvent.setup()
    render(<><RewardsPage actor={actor('admin')} /><Toaster /></>)
    await user.click(screen.getByRole('tab', { name: 'Allocation' }))
    await user.click(await screen.findByRole('button', { name: /90 pts a day/ }))
    return { user, drawer: within(await screen.findByRole('dialog')) }
  }

  it('its pencil turns its name, items and points into fields, saved in one go', async () => {
    const { user, drawer } = await openDrawer()
    await user.click(drawer.getByRole('button', { name: 'Edit Grooming' }))
    const card = within(drawer.getByRole('form', { name: 'Edit Grooming' }))
    // The other stays as it was, and waits its turn.
    expect(drawer.getByRole('button', { name: 'Edit Closing checklist' }).hasAttribute('disabled')).toBe(true)
    const save = card.getByRole('button', { name: 'Save' })
    expect(save.hasAttribute('disabled')).toBe(true)
    const points = card.getByRole('textbox', { name: 'Points for item 2' })
    await user.type(points, '0')
    expect(card.getByRole('alert').textContent).toMatch(/whole number from 1 to 1000/)
    expect(save.hasAttribute('disabled')).toBe(true)
    await user.clear(points)
    await user.type(points, '5')
    expect(card.getByText('95 pts a day')).toBeTruthy()
    await user.click(card.getByRole('button', { name: 'Delete item 1' }))
    await user.type(card.getByRole('textbox', { name: 'Checklist name' }), ' daily')
    await user.click(card.getByRole('button', { name: 'Add item' }))
    await user.type(card.getByRole('textbox', { name: 'Item 2' }), 'Shoes clean')
    await user.click(card.getByRole('button', { name: 'Add item' })) // left empty: not sent
    lists.saveChecklist.mockResolvedValue([{ id: 'l1', name: 'Grooming daily', points: 5, items: [{ id: 'i2', text: 'Name badge', points: 5 }] }])
    await user.click(save)
    expect(lists.saveChecklist).toHaveBeenCalledWith({
      id: 'l1',
      name: 'Grooming daily',
      items: [{ id: 'i2', text: 'Name badge', points: 5 }, { id: undefined, text: 'Shoes clean', points: null }],
      removed: ['i1'],
    })
    expect(await drawer.findByRole('region', { name: 'Grooming daily' })).toBeTruthy()
    expect(drawer.queryByRole('form')).toBeNull()
  })

  it('adds a checklist from the footer, and says why a save failed', async () => {
    const { user, drawer } = await openDrawer()
    const buttons = drawer.getAllByRole('button')
    expect(buttons.at(-1)!.textContent).toContain('Add checklist')
    await user.click(buttons.at(-1)!)
    const card = within(drawer.getByRole('form', { name: 'New checklist' }))
    await user.type(card.getByRole('textbox', { name: 'Checklist name' }), 'Retail')
    await user.type(card.getByRole('textbox', { name: 'Item 1' }), 'Shelf faced')
    lists.saveChecklist.mockRejectedValueOnce(new ApiError('No luck.', 409))
    await user.click(card.getByRole('button', { name: 'Save' }))
    expect(lists.saveChecklist).toHaveBeenCalledWith({ id: undefined, name: 'Retail', items: [{ id: undefined, text: 'Shelf faced', points: null }], removed: [] })
    expect((await card.findByRole('alert')).textContent).toBe('No luck.')
  })

  it('asks before deleting, and before closing with changes', async () => {
    const { user, drawer } = await openDrawer()
    await user.click(drawer.getByRole('button', { name: 'Edit Grooming' }))
    await user.type(drawer.getByRole('textbox', { name: 'Item 1' }), ' and pressed')
    await user.click(drawer.getByRole('button', { name: 'Close checklists' }))
    await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Cancel' }))
    expect((drawer.getByRole('textbox', { name: 'Item 1' }) as HTMLInputElement).value).toBe('Clean uniform and pressed')
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
    await user.click(drawer.getByRole('button', { name: 'Cancel' }))
    expect(drawer.getByText('Clean uniform')).toBeTruthy()

    await user.click(drawer.getByRole('button', { name: 'Delete Closing checklist' }))
    const ask = within(await screen.findByRole('alertdialog'))
    expect(lists.editChecklists.deleteList).not.toHaveBeenCalled()
    lists.editChecklists.deleteList.mockResolvedValue([{ id: 'l1', name: 'Grooming', points: 90, items: [{ id: 'i1', text: 'Clean uniform', points: 90 }] }])
    await user.click(ask.getByRole('button', { name: 'Delete' }))
    expect(lists.editChecklists.deleteList).toHaveBeenCalledWith('l2')
    await waitFor(() => expect(drawer.queryByText('Closing checklist')).toBeNull())
    // The only one left cannot be deleted.
    expect(drawer.getByRole('button', { name: 'Delete Grooming' }).hasAttribute('disabled')).toBe(true)
  })
})

describe('Allocation: Applications', () => {
  async function openApplications(role: Role) {
    const user = userEvent.setup()
    render(<><RewardsPage actor={actor(role)} /><Toaster /></>)
    await user.click(screen.getByRole('tab', { name: 'Allocation' }))
    await user.click(await screen.findByRole('button', { name: /1 of 3 on/ }))
    return { user, drawer: within(await screen.findByRole('dialog')) }
  }

  it('admin switches one on, must give it points, and saves both', async () => {
    const { user, drawer } = await openApplications('admin')
    const save = drawer.getByRole('button', { name: 'Save' })
    const approval = drawer.getByRole('switch', { name: 'Cluster manager checklist approval' })
    expect(drawer.getByRole('switch', { name: 'Target completion' }).getAttribute('aria-checked')).toBe('true')
    expect(drawer.queryByRole('textbox', { name: 'Points for each approved day' })).toBeNull() // off: no points field
    await user.click(approval)
    const points = drawer.getByRole('textbox', { name: 'Points for each approved day' })
    expect(save.hasAttribute('disabled')).toBe(true)
    await user.type(points, '0')
    expect(drawer.getByRole('alert').textContent).toMatch(/from 1 to 10000/)
    await user.clear(points)
    await user.type(points, '5')
    const saved = { approval: { on: true, points: 5, rejection: NO_REJECTION }, target: { on: true, points: 200 }, deepClean: DEEP_OFF }
    api.savePointsApplications.mockResolvedValue(saved)
    await user.click(save)
    expect(api.savePointsApplications).toHaveBeenCalledWith(saved)
    expect(await screen.findByText('2 of 3 on')).toBeTruthy()
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('switching one off keeps its points, and closing with changes asks first', async () => {
    const { user, drawer } = await openApplications('admin')
    await user.click(drawer.getByRole('switch', { name: 'Target completion' }))
    await user.click(drawer.getByRole('button', { name: 'Close applications' }))
    expect(within(await screen.findByRole('alertdialog')).getByText('Discard your changes?')).toBeTruthy()
    await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
    api.savePointsApplications.mockRejectedValueOnce(new ApiError('No luck.', 500))
    await user.click(drawer.getByRole('button', { name: 'Save' }))
    expect(api.savePointsApplications).toHaveBeenCalledWith({ approval: { on: false, points: null, rejection: NO_REJECTION }, target: { on: false, points: 200 }, deepClean: DEEP_OFF })
    expect((await drawer.findByRole('alert')).textContent).toBe('No luck.')
  })

  it('inside the approval, rejection points are the rejected checklist\'s or custom ones', async () => {
    const { user, drawer } = await openApplications('admin')
    expect(drawer.queryByRole('switch', { name: 'Rejection points' })).toBeNull() // only once the approval is on
    await user.click(drawer.getByRole('switch', { name: 'Cluster manager checklist approval' }))
    await user.type(drawer.getByRole('textbox', { name: 'Points for each approved day' }), '5')
    expect(drawer.queryByRole('radio')).toBeNull()
    await user.click(drawer.getByRole('switch', { name: 'Rejection points' }))
    expect(drawer.getByRole('radio', { name: /Credit rejected checklist points/ }).getAttribute('aria-checked')).toBe('true')
    const save = drawer.getByRole('button', { name: 'Save' })
    expect(save.hasAttribute('disabled')).toBe(false)
    await user.click(drawer.getByRole('radio', { name: /Custom points/ }))
    expect(save.hasAttribute('disabled')).toBe(true)
    await user.type(drawer.getByRole('textbox', { name: 'Points for each rejected day' }), '12')
    const saved = { approval: { on: true, points: 5, rejection: { on: true, use: 'custom', points: 12 } }, target: { on: true, points: 200 }, deepClean: DEEP_OFF }
    api.savePointsApplications.mockResolvedValue(saved)
    await user.click(save)
    expect(api.savePointsApplications).toHaveBeenCalledWith(saved)
  })

  it('deep clean: points for every event, and or custom points per event, which disables them', async () => {
    const { user, drawer } = await openApplications('admin')
    expect(drawer.queryByRole('switch', { name: 'Custom points per event' })).toBeNull()
    await user.click(drawer.getByRole('switch', { name: 'Deep clean' }))
    const save = drawer.getByRole('button', { name: 'Save' })
    const points = drawer.getByRole('textbox', { name: 'Points for each completed deep clean' })
    const custom = drawer.getByRole('switch', { name: 'Custom points per event' })
    expect(save.hasAttribute('disabled')).toBe(true) // on needs points
    await user.click(custom) // each event has its own: not needed, and disabled
    expect(points.hasAttribute('disabled')).toBe(true)
    expect(save.hasAttribute('disabled')).toBe(false)
    await user.click(custom)
    await user.type(points, '30')
    await user.click(custom)
    expect((points as HTMLInputElement).value).toBe('30') // kept for when it is switched off
    const saved = { approval: { on: false, points: null, rejection: NO_REJECTION }, target: { on: true, points: 200 }, deepClean: { on: true, points: 30, custom: true } }
    api.savePointsApplications.mockResolvedValue(saved)
    await user.click(save)
    expect(api.savePointsApplications).toHaveBeenCalledWith(saved)
  })

  it('shows everyone else only what is on', async () => {
    const { drawer } = await openApplications('staff')
    expect(drawer.getByText('200 pts a month')).toBeTruthy()
    expect(drawer.queryByText('Cluster manager checklist approval')).toBeNull()
    expect(drawer.queryByRole('switch')).toBeNull()
  })
})

describe('Settings: the Points tab of a user drawer', () => {
  it('opens on this month, with every month a choice, page by page', async () => {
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
    expect(await drawer.findByText(/^No points in /)).toBeTruthy()
    expect(api.getPointsHistory).toHaveBeenCalledWith('s', 1, month)
    await user.click(drawer.getByRole('combobox', { name: /^Month: / }))
    await user.click(await screen.findByRole('option', { name: 'All months' }))
    expect(await drawer.findByText('190 pts')).toBeTruthy()
    expect(api.getPointsHistory).toHaveBeenLastCalledWith('s', 1, null)
    await user.click(drawer.getByRole('button', { name: 'Load more' }))
    expect(await drawer.findByText('100 pts')).toBeTruthy() // the 17th, from both pages
    expect(drawer.queryByRole('button', { name: 'Load more' })).toBeNull()
  })
})
