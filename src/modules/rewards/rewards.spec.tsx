import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { PointAward } from '@/api/points'
import { ApiError, type Actor, type Role } from '@/api/session'
import { Toaster } from '@/defaultcomponents/toast'
import { indiaMonth } from '@/modules/sales/labels'
import { UsersTable } from '@/modules/settings/users-table'
import { RewardsPage } from './rewards-page'

const api = vi.hoisted(() => ({ getMyPoints: vi.fn(), getPointsHistory: vi.fn(), savePointsApplications: vi.fn(), getStars: vi.fn(), saveStarRule: vi.fn(), getPointsRules: vi.fn() }))
const lists = vi.hoisted(() => ({ saveChecklist: vi.fn(), editChecklists: { deleteList: vi.fn() } }))
vi.mock('@/api/checklists', async (importOriginal) => ({ ...(await importOriginal<typeof import('@/api/checklists')>()), ...lists }))
vi.mock('@/api/points', async (importOriginal) => ({ ...(await importOriginal<typeof import('@/api/points')>()), ...api }))

const month = indiaMonth()
const DEEP_OFF = { on: false, points: null, custom: false }
const OFF = { on: false, points: null }
const NO_REJECTION = { on: false, use: 'checklist' as const, points: null }
const actor = (role: Role): Actor => ({ id: 'me', name: 'Me', role, salonIds: ['s1', 's2'], clusterSalonIds: [], menus: [] })
const award = (id: string, label: string, points: number, day: string): PointAward => ({ id, source: 'checklist', label, points, earnedOn: `${month}-${day}`, salonName: 'Kakkattil' })
const awards = [award('1', 'Grooming', 90, '17'), award('2', 'Hygiene', 10, '17'), award('3', 'Grooming', 90, '16')]

const stars = {
  rule: { points: 500, hike: { on: true, stars: 3 } },
  people: [
    { id: 'a', name: 'Akhil Raj', role: 'manager', salonName: 'Kakkattil', progress: 120, stars: 3, recent: [3, 2, 1].map((each) => ({ number: each, points: each === 3 ? 500 : 400, earnedOn: `${month}-0${each}` })) },
    { id: 's', name: 'Soumya Haridas', role: 'staff', salonName: 'Vatakara', progress: 450, stars: 0, recent: [] },
  ],
}

/** Admin has no tabs: the allocation is the page. */
async function openAllocation(user: ReturnType<typeof userEvent.setup>) {
  const tab = screen.queryByRole('tab', { name: 'Allocation' })
  if (tab) await user.click(tab)
}

beforeEach(() => {
  vi.clearAllMocks()
  localStorage.clear()
  api.getMyPoints.mockResolvedValue({ month, total: 190, awards })
  api.getStars.mockResolvedValue(stars)
  api.getPointsRules.mockResolvedValue({
    stars: stars.rule,
    applications: { approval: { on: false, points: null, rejection: NO_REJECTION }, target: { on: true, points: 200 }, deepClean: DEEP_OFF, contests: OFF },
    checklists: [
      { id: 'l1', name: 'Grooming', points: 90, items: [{ id: 'i1', text: 'Clean uniform', points: 90 }, { id: 'i2', text: 'Name badge', points: null }] },
      { id: 'l2', name: 'Closing checklist', points: null, items: [{ id: 'i3', text: 'Lights off', points: null }] },
    ],
  })
})

describe('Rewards', () => {
  it.each([
    ['admin', []],
    ['cluster', ['My points', 'Allocation']],
    ['manager', ['My points', 'Allocation']],
    ['staff', ['My points', 'Allocation']],
  ] as const)('gives %s their tabs', (role, tabs) => {
    render(<RewardsPage actor={actor(role)} />)
    expect(screen.queryAllByRole('tab').map((tab) => tab.textContent)).toEqual(tabs)
  })

  it('shows staff their total, what gave it, and the awards by day', async () => {
    render(<RewardsPage actor={actor('staff')} />)
    expect(await screen.findByText('190')).toBeTruthy()
    expect(api.getMyPoints).toHaveBeenCalledWith(month)
    expect(screen.getByText('Earned on 2 days')).toBeTruthy()
    const sources = within(screen.getByRole('region', { name: 'Where they came from' }))
    expect(sources.getAllByRole('listitem').map((row) => row.textContent)).toEqual(['Grooming180', 'Hygiene10'])
    expect(screen.getByText('100 pts')).toBeTruthy() // the 17th's two awards
  })

  it('has four allocation cards; Checklists opens its points, and only admin sees those without', async () => {
    const user = userEvent.setup()
    const view = render(<RewardsPage actor={actor('admin')} />)
    await openAllocation(user)
    expect(await screen.findByText('90 pts a day')).toBeTruthy()
    const cards = within(screen.getByRole('list', { name: 'Allocation' })).getAllByRole('listitem')
    expect(cards.map((card) => card.querySelector('.reward-alloc__name')?.textContent)).toEqual([
      'Checklists', 'Applications', 'Points to stars', 'Star of the month',
    ])
    expect(screen.getAllByText('Not set up yet')).toHaveLength(1)
    await user.click(screen.getByRole('button', { name: /90 pts a day/ }))
    const drawer = within(await screen.findByRole('dialog'))
    expect(drawer.getByText('Clean uniform')).toBeTruthy()
    expect(within(drawer.getByRole('region', { name: 'Closing checklist' })).getByText(/no points/)).toBeTruthy()
    view.unmount()
    render(<RewardsPage actor={actor('staff')} />)
    await openAllocation(user)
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
    await openAllocation(user)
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
    await openAllocation(user)
    await user.click(await screen.findByRole('button', { name: /1 of 4 on/ }))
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
    const saved = { approval: { on: true, points: 5, rejection: NO_REJECTION }, target: { on: true, points: 200 }, deepClean: DEEP_OFF, contests: OFF }
    api.savePointsApplications.mockResolvedValue(saved)
    await user.click(save)
    expect(api.savePointsApplications).toHaveBeenCalledWith(saved)
    expect(await screen.findByText('2 of 4 on')).toBeTruthy()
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
    expect(api.savePointsApplications).toHaveBeenCalledWith({ approval: { on: false, points: null, rejection: NO_REJECTION }, target: { on: false, points: 200 }, deepClean: DEEP_OFF, contests: OFF })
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
    const saved = { approval: { on: true, points: 5, rejection: { on: true, use: 'custom', points: 12 } }, target: { on: true, points: 200 }, deepClean: DEEP_OFF, contests: OFF }
    api.savePointsApplications.mockResolvedValue(saved)
    await user.click(save)
    expect(api.savePointsApplications).toHaveBeenCalledWith(saved)
  })

  it('deep clean: points for every event, and which custom points per event leave in use', async () => {
    const { user, drawer } = await openApplications('admin')
    expect(drawer.queryByRole('switch', { name: 'Custom points per event' })).toBeNull()
    await user.click(drawer.getByRole('switch', { name: 'Deep clean' }))
    const save = drawer.getByRole('button', { name: 'Save' })
    const points = drawer.getByRole('textbox', { name: 'Default points for each completed deep clean' })
    const custom = drawer.getByRole('switch', { name: 'Custom points per event' })
    expect(save.hasAttribute('disabled')).toBe(true) // on needs points
    await user.click(custom)
    expect(points.hasAttribute('disabled')).toBe(false) // a deep clean may still use the default
    expect(save.hasAttribute('disabled')).toBe(true)
    await user.type(points, '30')
    const saved = { approval: { on: false, points: null, rejection: NO_REJECTION }, target: { on: true, points: 200 }, deepClean: { on: true, points: 30, custom: true }, contests: OFF }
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

describe('Allocation: Points to stars', () => {
  async function openStars(role: Role) {
    const user = userEvent.setup()
    render(<><RewardsPage actor={actor(role)} /><Toaster /></>)
    await openAllocation(user)
    await user.click(await screen.findByRole('button', { name: /500 pts a star/ }))
    return { user, drawer: within(await screen.findByRole('dialog')) }
  }

  it('shows each person their way to the next star, and opens the stars of those who have any', async () => {
    const { user, drawer } = await openStars('admin')
    await user.click(drawer.getByRole('tab', { name: 'Progress' }))
    expect(await drawer.findByText('450 of 500 pts')).toBeTruthy()
    expect(drawer.getByText('50 to go')).toBeTruthy()
    expect(drawer.getByText('0 of 3 stars for a hike')).toBeTruthy()
    expect(drawer.getByText('Hike reached: 3 stars')).toBeTruthy()
    expect(drawer.queryByRole('button', { name: /Soumya/ })).toBeNull()
    await user.click(drawer.getByRole('button', { name: /Akhil Raj/ }))
    const list = within(drawer.getByRole('list', { name: 'Stars of Akhil Raj' })).getAllByRole('listitem')
    expect(list.map((row) => row.textContent)).toEqual([expect.stringMatching(/^Star 3.*500 pts$/), expect.stringMatching(/^Star 2.*400 pts$/), expect.stringMatching(/^Star 1.*400 pts$/)])
  })

  it('searches people on the server once typing pauses', async () => {
    const { user, drawer } = await openStars('admin')
    await user.click(drawer.getByRole('tab', { name: 'Progress' }))
    const search = await drawer.findByRole('textbox', { name: 'Search people' })
    expect(search.closest('.user-drawer__body')).toBeNull() // outside what scrolls
    api.getStars.mockClear()
    api.getStars.mockResolvedValue({ ...stars, people: stars.people.slice(1) })
    await user.type(search, 'vata')
    expect(drawer.getByText('Akhil Raj')).toBeTruthy() // the last list, until the answer
    await waitFor(() => expect(drawer.queryByText('Akhil Raj')).toBeNull())
    expect(api.getStars.mock.calls).toEqual([['vata']]) // once, not for each letter
    expect(drawer.getByText('Soumya Haridas')).toBeTruthy()
    api.getStars.mockResolvedValue({ ...stars, people: [] })
    await user.type(search, 'x')
    expect(await drawer.findByText('Nobody matches “vatax”.')).toBeTruthy()
    await user.click(drawer.getByRole('button', { name: 'Clear search' }))
    expect(drawer.getByText('Akhil Raj')).toBeTruthy()
    expect(api.getStars).toHaveBeenCalledTimes(2)
  })

  it('admin changes the rule; stars that come at once are asked about first', async () => {
    const { user, drawer } = await openStars('admin')
    const points = await drawer.findByRole('textbox', { name: 'Points for one star' })
    await user.clear(points)
    await user.type(points, '0')
    expect(drawer.getByRole('alert').textContent).toMatch(/from 1 to 100000/)
    await user.clear(points)
    await user.type(points, '200')
    await user.click(drawer.getByRole('button', { name: 'Save' }))
    const question = within(await screen.findByRole('alertdialog'))
    expect(question.getByText('Give 2 stars now?')).toBeTruthy()
    expect(question.getByText(/1 person already has enough points/)).toBeTruthy()
    expect(api.saveStarRule).not.toHaveBeenCalled()
    const rule = { points: 200, hike: { on: true, stars: 3 } }
    api.saveStarRule.mockResolvedValue({ ...stars, rule })
    await user.click(question.getByRole('button', { name: 'Save and give' }))
    expect(api.saveStarRule).toHaveBeenCalledWith(rule)
    expect(await screen.findByText('200 pts a star')).toBeTruthy()
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
  })

  it('a dearer star is saved without asking; the hike needs its stars', async () => {
    const { user, drawer } = await openStars('admin')
    const points = await drawer.findByRole('textbox', { name: 'Points for one star' })
    await user.clear(points)
    await user.type(points, '900')
    const save = drawer.getByRole('button', { name: 'Save' })
    await user.clear(drawer.getByRole('textbox', { name: 'Stars for a hike' }))
    expect(save.hasAttribute('disabled')).toBe(true)
    await user.click(drawer.getByRole('switch', { name: 'Hike' }))
    api.saveStarRule.mockResolvedValue(stars)
    await user.click(save)
    expect(api.saveStarRule).toHaveBeenCalledWith({ points: 900, hike: { on: false, stars: 3 } })
  })

  it('shows staff only their progress', async () => {
    api.getStars.mockResolvedValue({ ...stars, people: stars.people.slice(1) })
    const { drawer } = await openStars('staff')
    expect(await drawer.findByText('450 of 500 pts')).toBeTruthy()
    expect(drawer.queryByRole('tab')).toBeNull()
    expect(drawer.queryByRole('textbox')).toBeNull()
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
    // The whole total sits in the drawer's fixed footer, not in the list.
    expect((await drawer.findByText('190 pts')).closest('.user-drawer__points-foot')).toBeTruthy()
    expect(api.getPointsHistory).toHaveBeenLastCalledWith('s', 1, null)
    await user.click(drawer.getByRole('button', { name: 'Load more' }))
    expect(await drawer.findByText('100 pts')).toBeTruthy() // the 17th, from both pages
    expect(drawer.queryByRole('button', { name: 'Load more' })).toBeNull()
  })
})
