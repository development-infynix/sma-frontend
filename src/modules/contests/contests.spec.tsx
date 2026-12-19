import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Contest, ContestEntry, ContestParticipant } from '@/api/contests'
import type { Actor, Role, SalonSummary } from '@/api/session'
import { addDays, todayInKolkata } from '@/lib/dates'
import { ContestsPage } from './contests-page'

const api = vi.hoisted(() => ({
  listContests: vi.fn(),
  getContest: vi.fn(),
  getMyContests: vi.fn(),
  getContestSettings: vi.fn(),
  saveContestSettings: vi.fn(),
  saveContest: vi.fn(),
  endContest: vi.fn(),
  deleteContest: vi.fn(),
  submitWork: vi.fn(),
  deleteEntry: vi.fn(),
  decideEntry: vi.fn(),
  verifyAllEntries: vi.fn(),
  getPointsRules: vi.fn(),
}))
vi.mock('@/api/contests', () => api)
vi.mock('@/api/points', async (original) => ({ ...(await original<typeof import('@/api/points')>()), getPointsRules: api.getPointsRules }))
vi.mock('@/lib/toast', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

const today = todayInKolkata()
const salons = [{ id: 's1', name: 'Edappally' }, { id: 's2', name: 'Kakkanad' }] as SalonSummary[]
const actor = (role: Role): Actor => ({ id: 'me', name: 'Me', role, salonIds: ['s1', 's2'], clusterSalonIds: [], menus: ['contests'] })
const pocket = (count: number, verified: number, target = 3) => ({
  key: 'all', count, verified, pending: count - verified, last: null, achieved: count >= target, confirmed: verified >= target, earned: verified >= target ? 50 : null,
})
const nisha: ContestParticipant = { userId: 'st1', name: 'Nisha Babu', role: 'staff', salonId: 's1', salonName: 'Edappally', pockets: [pocket(3, 1)] }
const arun: ContestParticipant = { userId: 'st2', name: 'Arun Das', role: 'staff', salonId: 's2', salonName: 'Kakkanad', pockets: [pocket(3, 3)] }
const entry = (id: string, changes: Partial<ContestEntry> = {}): ContestEntry => ({
  id, userId: 'st1', userName: 'Nisha Babu', salonName: 'Edappally', date: today, qty: 1, note: 'B-104', status: 'pending',
  verifiedBy: null, verifiedAt: null, photos: [{ url: `/api/v1/files/${id}.png`, name: `${id}.png` }], canDelete: false, ...changes,
})
const contest: Contest = {
  id: 'k1', title: 'Keratin month', kind: 'service', item: 'Keratin treatment', targetQty: 3, period: 'contest', days: [5, 6, 0],
  startDate: addDays(today, -5), endDate: addDays(today, 20), description: '', status: 'live', points: 50, ownPoints: 50, salonIds: [], salonNames: [],
  createdBy: 'Rahul Menon', canManage: true, waiting: 2, mine: null,
  participants: [nisha, arun], entries: [entry('e1'), entry('e2', { qty: 2 }), entry('e3', { userId: 'st2', userName: 'Arun Das', status: 'verified', verifiedBy: 'Rahul Menon' })],
  submit: { open: false, days: [today], photoRequired: true, billRequired: true },
}
const me: ContestParticipant = { userId: 'me', name: 'Me', role: 'staff', salonId: 's1', salonName: 'Edappally', pockets: [pocket(1, 0)] }
const mine: Contest = {
  ...contest, canManage: false, waiting: 1, mine: pocket(1, 0), participants: [me],
  entries: [entry('e9', { userId: 'me', userName: 'Me', canDelete: true })], submit: { ...contest.submit, open: true, days: [today, addDays(today, -1)] },
}

async function open(role: Role, item: Contest) {
  api.listContests.mockResolvedValue({ items: [item], hasMore: false, canCreate: true })
  api.getContest.mockResolvedValue(item)
  const user = userEvent.setup()
  render(<ContestsPage actor={actor(role)} salons={salons} />)
  await user.click(await screen.findByRole('button', { name: /Keratin month/ }))
  await screen.findByText('Days that count')
  return { user, drawer: within(screen.getByRole('dialog')) }
}
const confirm = async (user: ReturnType<typeof userEvent.setup>, name: string) =>
  user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name }))

beforeEach(() => {
  vi.clearAllMocks()
  localStorage.clear()
  api.listContests.mockResolvedValue({ items: [], hasMore: false, canCreate: true })
  api.getMyContests.mockResolvedValue({ month: today.slice(0, 7), points: 120, hits: 2, waiting: 1 })
  api.getPointsRules.mockResolvedValue({ applications: { contests: { on: true, points: 40 } } })
  api.getContestSettings.mockResolvedValue({ clusterHost: false, managersHost: false, photoRequired: true, billRequired: true })
  URL.createObjectURL = vi.fn(() => 'blob:shot')
  URL.revokeObjectURL = vi.fn()
})

describe('Contests', () => {
  it('whoever may host creates, and admin alone has settings; those taking part see their month', async () => {
    const view = render(<ContestsPage actor={actor('cluster')} salons={salons} />)
    expect(await screen.findByText('No contests running. Create one to get started.')).toBeTruthy()
    expect(await screen.findByRole('button', { name: 'New contest' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Contest settings' })).toBeNull()
    expect(api.getMyContests).not.toHaveBeenCalled()
    view.unmount()
    api.listContests.mockResolvedValue({ items: [], hasMore: false, canCreate: false })
    render(<ContestsPage actor={actor('staff')} salons={salons} />)
    expect(await screen.findByText('120')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'New contest' })).toBeNull()
  })

  it('admin has New contest even when the list does not say so', async () => {
    api.listContests.mockResolvedValue({ items: [], hasMore: false })
    render(<ContestsPage actor={actor('admin')} salons={salons} />)
    expect(await screen.findByText('No contests running. Create one to get started.')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'New contest' })).toBeTruthy()
  })

  it('the filter switches from live to all', async () => {
    const user = userEvent.setup()
    render(<ContestsPage actor={actor('admin')} salons={salons} />)
    await user.click(await screen.findByRole('button', { name: 'View all' }))
    expect(api.listContests).toHaveBeenLastCalledWith('all')
    expect(await screen.findByText('No contests yet.')).toBeTruthy()
  })

  it('admin creates one for every salon, or some, with the default or its own points', async () => {
    const user = userEvent.setup()
    api.saveContest.mockResolvedValue(contest)
    render(<ContestsPage actor={actor('admin')} salons={salons} />)
    await user.click(screen.getByRole('button', { name: 'New contest' }))
    await user.type(await screen.findByRole('textbox', { name: 'Name' }), 'Shampoo week')
    const create = screen.getByRole('button', { name: 'Create' })
    await user.click(screen.getByRole('radio', { name: /Product/ }))
    await user.type(screen.getByRole('textbox', { name: 'Product' }), 'Argan shampoo')
    await user.type(screen.getByRole('textbox', { name: 'Target for each person' }), '0')
    expect(screen.getByRole('alert').textContent).toMatch(/from 1 to 9999/)
    await user.clear(screen.getByRole('textbox', { name: 'Target for each person' }))
    await user.type(screen.getByRole('textbox', { name: 'Target for each person' }), '10')
    await user.click(screen.getByRole('radio', { name: /Every week/ }))
    await user.click(screen.getByRole('checkbox', { name: 'Monday' }))
    expect(create.hasAttribute('disabled')).toBe(false)
    await user.click(screen.getByRole('checkbox', { name: 'All salons, new ones too' }))
    expect(create.hasAttribute('disabled')).toBe(true)
    await user.click(screen.getByRole('checkbox', { name: 'Kakkanad' }))
    expect(screen.getByText('40 pts for reaching the target')).toBeTruthy()
    await user.click(screen.getByRole('radio', { name: /Custom points/ }))
    expect(create.hasAttribute('disabled')).toBe(true)
    await user.type(screen.getByRole('textbox', { name: 'Points for reaching the target' }), '75')
    await user.click(create)
    expect(api.saveContest).toHaveBeenCalledWith({
      title: 'Shampoo week', kind: 'product', item: 'Argan shampoo', targetQty: 10, period: 'week', days: [2, 3, 4, 5, 6, 0],
      startDate: today, endDate: addDays(today, 30), points: 75, description: '', salonIds: ['s2'],
    }, undefined)
    await waitFor(() => expect(api.listContests).toHaveBeenCalledTimes(2))
  })

  it('edits one with work in it, its kind and period fixed', async () => {
    const { user } = await open('admin', contest)
    await user.click(screen.getByRole('button', { name: 'Edit' }))
    const name = await screen.findByRole('textbox', { name: 'Name' })
    expect(screen.getByRole('radio', { name: /Product/ }).hasAttribute('data-disabled')).toBe(true)
    await user.type(name, ' 2')
    api.saveContest.mockResolvedValue(contest)
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(api.saveContest).toHaveBeenCalledWith(expect.objectContaining({ title: 'Keratin month 2', points: 50, salonIds: [] }), 'k1')
  })

  it('checks the work one by one or all at once, after asking', async () => {
    const { user, drawer } = await open('cluster', contest)
    const check = within(drawer.getByRole('region', { name: /To check/ }))
    expect(check.getAllByRole('img')).toHaveLength(2)
    const rest = { ...contest, waiting: 1, entries: contest.entries.slice(1) }
    api.decideEntry.mockResolvedValue(rest)
    await user.click(check.getAllByRole('button', { name: /^Reject Nisha/ })[0]!)
    expect(api.decideEntry).not.toHaveBeenCalled()
    await confirm(user, 'Reject')
    expect(api.decideEntry).toHaveBeenCalledWith('e1', 'rejected')
    await waitFor(() => expect(check.getAllByRole('img')).toHaveLength(1))
    expect(check.queryByRole('button', { name: /Verify all/ })).toBeNull() // only one left
  })

  it('verifies all of them', async () => {
    const { user, drawer } = await open('admin', contest)
    api.verifyAllEntries.mockResolvedValue({ changed: 2 })
    await user.click(drawer.getByRole('button', { name: 'Verify all 2' }))
    api.getContest.mockResolvedValue({ ...contest, waiting: 0, entries: contest.entries.slice(2) })
    await confirm(user, 'Verify all')
    expect(api.verifyAllEntries).toHaveBeenCalledWith('k1')
    await waitFor(() => expect(drawer.queryByText('To check')).toBeNull())
  })

  it('shows everyone taking part and who has reached the target', async () => {
    const { drawer } = await open('admin', contest)
    const people = within(drawer.getByRole('region', { name: /Taking part/ })).getAllByRole('listitem')
    expect(people.map((row) => row.textContent)).toEqual([
      'Nisha BabuEdappally3 of 32 waiting to be checked',
      'Arun DasKakkanad3 of 3Target reached · +50 pts',
    ])
  })

  it('staff submit their own work once it has its proof', async () => {
    const { user, drawer } = await open('staff', mine)
    expect(drawer.getByRole('region', { name: 'My progress' }).textContent).toContain('1 of 3')
    expect(drawer.queryByRole('button', { name: 'Edit' })).toBeNull()
    await user.click(drawer.getByRole('button', { name: 'Submit work' }))
    expect(drawer.queryByText('Whose work')).toBeNull()
    const send = drawer.getByRole('button', { name: 'Submit' })
    await user.type(drawer.getByRole('textbox', { name: 'Bill number or note' }), 'B-200')
    expect(send.hasAttribute('disabled')).toBe(true) // a photo is needed
    const photo = new File(['x'], 'bill.png', { type: 'image/png' })
    await user.upload(drawer.getByLabelText('Add photo'), photo)
    expect(drawer.getByRole('img', { name: 'Photo 1' })).toBeTruthy()
    const qty = drawer.getByRole('textbox', { name: 'Quantity' })
    await user.clear(qty)
    await user.type(qty, '2')
    api.submitWork.mockResolvedValue({ ...mine, participants: [{ ...me, pockets: [pocket(3, 0)] }] })
    await user.click(send)
    expect(api.submitWork).toHaveBeenCalledWith('k1', { date: today, qty: 2, note: 'B-200', photos: [photo] })
    expect((await drawer.findByRole('region', { name: 'My progress' })).textContent).toContain('3 of 3')
    expect(api.getMyContests).toHaveBeenCalledTimes(2)
  })

  it('a cluster manager admin has not allowed only checks; a salon manager who may host creates', async () => {
    api.listContests.mockResolvedValue({ items: [], hasMore: false, canCreate: false })
    const view = render(<ContestsPage actor={actor('cluster')} salons={salons} />)
    expect(await screen.findByText('No contests running.')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'New contest' })).toBeNull()
    view.unmount()
    api.listContests.mockResolvedValue({ items: [], hasMore: false, canCreate: true })
    const user = userEvent.setup()
    render(<ContestsPage actor={actor('manager')} salons={salons.slice(0, 1)} />)
    await user.click(await screen.findByRole('button', { name: 'New contest' }))
    expect((await screen.findByRole('checkbox', { name: 'Edappally' }) as HTMLInputElement).checked).toBe(true)
    expect(screen.queryByRole('checkbox', { name: /All/ })).toBeNull()
  })

  it('takes back work that still waits', async () => {
    const { user, drawer } = await open('staff', mine)
    api.deleteEntry.mockResolvedValue({ ...mine, entries: [] })
    await user.click(drawer.getByRole('button', { name: /^Remove/ }))
    await confirm(user, 'Remove')
    expect(api.deleteEntry).toHaveBeenCalledWith('e9')
    await waitFor(() => expect(drawer.queryByText('Submitted work')).toBeNull())
  })

  it('ending it takes it off the live list; deleting reads the list again', async () => {
    const { user, drawer } = await open('admin', contest)
    api.endContest.mockResolvedValue({ ...contest, status: 'ended' })
    await user.click(drawer.getByRole('button', { name: 'End now' }))
    await confirm(user, 'End now')
    await waitFor(() => expect(drawer.queryByRole('button', { name: 'End now' })).toBeNull())
    expect(drawer.queryByRole('button', { name: 'Edit' })).toBeNull()
    api.deleteContest.mockResolvedValue({ id: 'k1' })
    api.listContests.mockResolvedValue({ items: [], hasMore: false, canCreate: true })
    await user.click(drawer.getByRole('button', { name: 'Delete' }))
    await confirm(user, 'Delete')
    expect(await screen.findByText('No contests running. Create one to get started.')).toBeTruthy()
    expect(api.listContests).toHaveBeenCalledTimes(2)
  })

  it('admin sets who can host and the proof needed', async () => {
    const user = userEvent.setup()
    render(<ContestsPage actor={actor('admin')} salons={salons} />)
    await user.click(screen.getByRole('button', { name: 'Contest settings' }))
    await user.click(await screen.findByRole('switch', { name: 'Salon managers' }))
    await user.click(screen.getByRole('switch', { name: 'Photo required' }))
    api.saveContestSettings.mockResolvedValue({})
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(api.saveContestSettings).toHaveBeenCalledWith({ clusterHost: false, managersHost: true, photoRequired: false, billRequired: true })
  })
})
