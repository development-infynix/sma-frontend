import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Contest, ContestEntry, ContestParticipant, ContestTask, Progress } from '@/api/contests'
import type { Actor, Role, SalonSummary } from '@/api/session'
import { addDays, todayInKolkata } from '@/lib/dates'
import { ContestsPage } from './contests-page'

const api = vi.hoisted(() => ({
  listContests: vi.fn(),
  getContest: vi.fn(),
  getContestSettings: vi.fn(),
  saveContestSettings: vi.fn(),
  saveContest: vi.fn(),
  saveTaskImage: vi.fn(),
  removeTaskImage: vi.fn(),
  joinContest: vi.fn(),
  leaveContest: vi.fn(),
  removeParticipant: vi.fn(),
  addParticipantBack: vi.fn(),
  endContest: vi.fn(),
  deleteContest: vi.fn(),
  submitTask: vi.fn(),
  deleteEntry: vi.fn(),
  submitContest: vi.fn(),
  verifyContest: vi.fn(),
  rejectContest: vi.fn(),
  verifyAll: vi.fn(),
  getPointsRules: vi.fn(),
}))
vi.mock('@/api/contests', () => api)
vi.mock('@/api/points', async (original) => ({ ...(await original<typeof import('@/api/points')>()), getPointsRules: api.getPointsRules }))
vi.mock('@/lib/toast', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

const today = todayInKolkata()
const salons = [{ id: 's1', name: 'Edappally' }, { id: 's2', name: 'Kakkanad' }] as SalonSummary[]
const actor = (role: Role): Actor => ({ id: 'me', name: 'Me', role, salonIds: ['s1', 's2'], clusterSalonIds: [], menus: ['contests'] })
const progress = (count: number, state: Progress['state'] = null): Progress => ({ total: 3, count, state })
const blank = { earned: null, reason: null, decidedBy: null, submittedAt: null, canCheck: false }
const nisha: ContestParticipant = { userId: 'st1', name: 'Nisha Babu', role: 'staff', salonId: 's1', salonName: 'Edappally', ...blank, progress: progress(3, 'sent'), submittedAt: new Date().toISOString(), canCheck: true }
const arun: ContestParticipant = { userId: 'st2', name: 'Arun Das', role: 'staff', salonId: 's2', salonName: 'Kakkanad', ...blank, progress: progress(3, 'verified'), earned: 50, decidedBy: 'Rahul Menon' }
const entry = (id: string, changes: Partial<ContestEntry> = {}): ContestEntry => ({
  id, userId: 'st1', userName: 'Nisha Babu', salonName: 'Edappally', taskId: 't1', taskTitle: 'Keratin treatment', date: today, note: 'B-104', status: 'pending',
  verifiedBy: null, verifiedAt: null, files: [{ url: `/api/v1/files/${id}.png`, name: `${id}.png`, image: true }], canDelete: false, ...changes,
})
const task = (id: string, title: string, targetQty: number, changes: Partial<ContestTask> = {}): ContestTask => ({ id, title, targetQty, image: null, mine: null, ...changes })
const SHAMPOO = { url: '/api/v1/files/p.png', name: 'p.png' }
const contest: Contest = {
  id: 'k1', title: 'Keratin month', kind: 'service',
  tasks: [task('t1', 'Keratin treatment', 10), task('t2', 'Hair spa', 20), task('t3', 'Facial', 5)],
  startDate: addDays(today, -5), endDate: addDays(today, 20), startTime: '10:00', endTime: '18:30', joinBy: addDays(today, 3), joinTime: '12:00', description: '', status: 'live', points: 50, ownPoints: 50, salonIds: [], salonNames: [],
  createdBy: 'Rahul Menon', canManage: true, waiting: 1, canCheck: true, mine: null, joined: 2, me: null, contestants: ['staff'], canJoin: false, canLeave: false, removed: [],
  board: true, participants: [nisha, arun], entries: [entry('e1'), entry('e2', { taskId: 't2', taskTitle: 'Hair spa', files: [{ url: '/api/v1/files/bill.pdf', name: 'bill.pdf', image: false }] }), entry('e3', { userId: 'st2', userName: 'Arun Das', status: 'verified', verifiedBy: 'Rahul Menon' })],
  submit: { open: false, proofRequired: true },
}
const me: ContestParticipant = { userId: 'me', name: 'Me', role: 'staff', salonId: 's1', salonName: 'Edappally', ...blank, progress: progress(1) }
const mine: Contest = {
  ...contest, canManage: false, waiting: 0, canCheck: false, mine: progress(1), me: 'joined', joined: 2, participants: [nisha, me],
  entries: [entry('e9', { userId: 'me', userName: 'Me', canDelete: true })], submit: { ...contest.submit, open: true },
  tasks: [{ ...contest.tasks[0]!, mine: 'pending' }, contest.tasks[1]!, { ...contest.tasks[2]!, mine: 'rejected' }],
}

async function open(role: Role, item: Contest) {
  api.listContests.mockResolvedValue({ items: [item], hasMore: false, canCreate: true })
  api.getContest.mockResolvedValue(item)
  const user = userEvent.setup()
  render(<ContestsPage actor={actor(role)} salons={salons} />)
  await user.click(await screen.findByRole('button', { name: /Keratin month/ }))
  await screen.findByText('Who can participate')
  return { user, drawer: within(screen.getByRole('dialog')) }
}
const confirm = async (user: ReturnType<typeof userEvent.setup>, name: string) =>
  user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name }))

beforeEach(() => {
  vi.clearAllMocks()
  localStorage.clear()
  // Most tests look at the live list; the default (All) has its own test.
  localStorage.setItem('contests:view', 'live')
  api.listContests.mockResolvedValue({ items: [], hasMore: false, canCreate: true })
  api.getPointsRules.mockResolvedValue({ applications: { contests: { on: true, points: 40 } } })
  api.getContestSettings.mockResolvedValue({ clusterHost: false, managersHost: false, clusterCheck: true, staffJoin: true, managersJoin: true, proofRequired: true })
  URL.createObjectURL = vi.fn(() => 'blob:shot')
  URL.revokeObjectURL = vi.fn()
})

describe('Contests', () => {
  it('whoever may host creates, and admin alone has settings', async () => {
    const view = render(<ContestsPage actor={actor('cluster')} salons={salons} />)
    expect(await screen.findByText('No contests running. Create one to get started.')).toBeTruthy()
    expect(await screen.findByRole('button', { name: 'New contest' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Contest settings' })).toBeNull()
    view.unmount()
    api.listContests.mockResolvedValue({ items: [], hasMore: false, canCreate: false })
    render(<ContestsPage actor={actor('staff')} salons={salons} />)
    expect(await screen.findByText('No contests running.')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'New contest' })).toBeNull()
  })

  it('admin has New contest even when the list does not say so', async () => {
    api.listContests.mockResolvedValue({ items: [], hasMore: false })
    render(<ContestsPage actor={actor('admin')} salons={salons} />)
    expect(await screen.findByText('No contests running. Create one to get started.')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'New contest' })).toBeTruthy()
  })

  it('an upcoming card shows until when people can join, or that it closed', async () => {
    const coming: Contest = { ...contest, status: 'upcoming' }
    api.listContests.mockResolvedValue({ items: [coming, { ...coming, id: 'k2', joinBy: addDays(today, -1) }, { ...contest, id: 'k3' }], hasMore: false })
    render(<ContestsPage actor={actor('admin')} salons={salons} />)
    const cards = await screen.findAllByRole('button', { name: /Keratin month/ })
    expect(within(cards[0]!).getByText(/^Join by .*, 12:00 pm$/)).toBeTruthy()
    expect(within(cards[1]!).getByText('Participation closed')).toBeTruthy()
    expect(cards[2]!.textContent).not.toMatch(/Join by|Participation/) // live
  })

  it('shows all of them until another filter is chosen', async () => {
    localStorage.clear()
    render(<ContestsPage actor={actor('admin')} salons={salons} />)
    expect(await screen.findByText('No contests yet.')).toBeTruthy()
    expect(api.listContests).toHaveBeenLastCalledWith('all')
    expect(screen.getByRole('combobox', { name: 'Show: All' })).toBeTruthy()
  })

  it('the filter shows live, all or ended ones', async () => {
    const user = userEvent.setup()
    render(<ContestsPage actor={actor('admin')} salons={salons} />)
    await user.click(await screen.findByRole('button', { name: 'View all' }))
    expect(api.listContests).toHaveBeenLastCalledWith('all')
    expect(await screen.findByText('No contests yet.')).toBeTruthy()
    await user.click(screen.getByRole('combobox', { name: 'Show: All' }))
    expect((await screen.findAllByRole('option')).map((option) => option.textContent)).toEqual(['Live', 'All', 'Ended'])
    await user.click(screen.getByRole('option', { name: 'Ended' }))
    expect(api.listContests).toHaveBeenLastCalledWith('ended')
    expect(await screen.findByText('No contests have ended yet.')).toBeTruthy()
  })

  it('admin creates one for every salon, or some, with the default or its own points', async () => {
    const user = userEvent.setup()
    api.saveContest.mockResolvedValue({ ...contest, tasks: [task('n1', 'Argan shampoo', 70), task('n2', 'Hair serum', 80)] })
    api.saveTaskImage.mockResolvedValue(contest)
    render(<ContestsPage actor={actor('admin')} salons={salons} />)
    await user.click(screen.getByRole('button', { name: 'New contest' }))
    await user.type(await screen.findByRole('textbox', { name: 'Name' }), 'Shampoo week')
    const create = screen.getByRole('button', { name: 'Create' })
    const joinBy = screen.getByLabelText('Participation closes')
    await user.click(screen.getByRole('radio', { name: /Product/ }))
    await user.type(screen.getByRole('textbox', { name: 'Product of task 1' }), 'Argan shampoo')
    const count = screen.getByRole('textbox', { name: 'Count of task 1' })
    await user.type(count, '0')
    expect(screen.getByRole('alert').textContent).toMatch(/from 1 to 9999/)
    await user.clear(count)
    await user.type(count, '70')
    expect(create.hasAttribute('disabled')).toBe(true) // the host must choose it
    fireEvent.input(joinBy, { target: { value: `${addDays(today, 31)}T10:00` } })
    expect(screen.getByText('It must be no later than the contest ends.')).toBeTruthy()
    expect(create.hasAttribute('disabled')).toBe(true)
    fireEvent.input(joinBy, { target: { value: `${addDays(today, 7)}T18:00` } })
    expect(create.hasAttribute('disabled')).toBe(false)
    // The end comes after the start, to the minute.
    const ends = screen.getByLabelText('Ends')
    fireEvent.input(screen.getByLabelText('Starts'), { target: { value: `${today}T09:00` } })
    fireEvent.input(ends, { target: { value: '' } })
    expect(create.hasAttribute('disabled')).toBe(true)
    fireEvent.input(ends, { target: { value: `${today}T09:00` } })
    expect(screen.getByText('It must end after it starts.')).toBeTruthy()
    fireEvent.input(ends, { target: { value: `${addDays(today, 30)}T20:00` } })
    expect(create.hasAttribute('disabled')).toBe(false)
    await user.click(screen.getByRole('button', { name: 'Add task' }))
    expect(create.hasAttribute('disabled')).toBe(true)
    await user.type(screen.getByRole('textbox', { name: 'Product of task 2' }), 'Hair serum')
    await user.type(screen.getByRole('textbox', { name: 'Count of task 2' }), '80')
    const image = new File(['x'], 'serum.png', { type: 'image/png' })
    await user.upload(screen.getByLabelText('Image of task 2 (optional)'), image)
    await user.click(screen.getByRole('button', { name: 'Add task' }))
    await user.click(screen.getByRole('button', { name: 'Remove task 3' }))
    expect(create.hasAttribute('disabled')).toBe(false)
    await user.click(screen.getByRole('checkbox', { name: 'All salons, new ones too' }))
    expect(create.hasAttribute('disabled')).toBe(true)
    await user.click(screen.getByRole('checkbox', { name: 'Kakkanad' }))
    expect(screen.getByText('40 pts for completing every task')).toBeTruthy()
    await user.click(screen.getByRole('radio', { name: /Custom points/ }))
    expect(create.hasAttribute('disabled')).toBe(true)
    await user.type(screen.getByRole('textbox', { name: 'Points for completing every task' }), '75')
    await user.click(create)
    expect(api.saveContest).toHaveBeenCalledWith({
      title: 'Shampoo week', kind: 'product',
      tasks: [{ id: undefined, title: 'Argan shampoo', targetQty: 70 }, { id: undefined, title: 'Hair serum', targetQty: 80 }],
      startDate: today, endDate: addDays(today, 30), startTime: '09:00', endTime: '20:00', joinBy: addDays(today, 7), joinTime: '18:00', points: 75, description: '', salonIds: ['s2'],
    }, undefined)
    await waitFor(() => expect(api.saveTaskImage).toHaveBeenCalledWith('k1', 'n2', image))
    expect(api.saveTaskImage).toHaveBeenCalledTimes(1)
    await waitFor(() => expect(api.listContests).toHaveBeenCalledTimes(2))
  })

  it('a product may have an image: added, removed, and never asked for a service', async () => {
    const tasks = [task('t1', 'Argan shampoo', 70, { image: SHAMPOO }), task('t2', 'Hair serum', 80, { image: SHAMPOO }), task('t3', 'Comb', 5, { image: SHAMPOO })]
    const product: Contest = { ...contest, kind: 'product', tasks, entries: [], participants: [], joined: 0 }
    const { user, drawer } = await open('admin', product)
    expect(drawer.getByRole('img', { name: 'Argan shampoo' })).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Edit' }))
    await user.click(await screen.findByRole('button', { name: 'Remove image of task 1' }))
    await user.click(screen.getByRole('radio', { name: /Service/ }))
    expect(screen.queryByLabelText(/^Image of task/)).toBeNull()
    await user.click(screen.getByRole('radio', { name: /^Product/ }))
    await user.click(screen.getByRole('button', { name: 'Remove image of task 2' }))
    const file = new File(['x'], 'new.png', { type: 'image/png' })
    await user.upload(screen.getByLabelText('Image of task 2 (optional)'), file)
    api.saveContest.mockResolvedValue(product)
    api.removeTaskImage.mockResolvedValue(product)
    api.saveTaskImage.mockRejectedValue(new Error('no'))
    await user.click(screen.getByRole('button', { name: 'Save' }))
    // Only what changed is sent, and the contest is saved all the same, so the form closes.
    await waitFor(() => expect(api.listContests).toHaveBeenCalledTimes(2))
    expect(api.removeTaskImage.mock.calls).toEqual([['k1', 't1']])
    expect(api.saveTaskImage.mock.calls).toEqual([['k1', 't2', file]])
  })

  it('edits one with work in it, its kind fixed', async () => {
    const { user } = await open('admin', contest)
    await user.click(screen.getByRole('button', { name: 'Edit' }))
    const name = await screen.findByRole('textbox', { name: 'Name' })
    expect(screen.getByRole('radio', { name: /Product/ }).hasAttribute('data-disabled')).toBe(true)
    await user.type(name, ' 2')
    api.saveContest.mockResolvedValue(contest)
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(api.saveContest).toHaveBeenCalledWith(expect.objectContaining({ title: 'Keratin month 2', points: 50, salonIds: [] }), 'k1')
  })

  it('an edited one is extended, opened for participation or put on hold, with no other times to set', async () => {
    const { user, drawer } = await open('admin', contest)
    await user.click(drawer.getByRole('button', { name: 'Edit' }))
    expect(await screen.findByRole('radiogroup', { name: 'Status' })).toBeTruthy()
    for (const label of ['Starts', 'Ends', 'New end', 'Participation closes']) expect(screen.queryByLabelText(label)).toBeNull()
    const save = screen.getByRole('button', { name: 'Save' })
    const later = addDays(today, 40)

    await user.click(screen.getByRole('radio', { name: /^Extend/ }))
    expect(save.hasAttribute('disabled')).toBe(true) // the same end is no extension
    fireEvent.input(screen.getByLabelText('New end'), { target: { value: `${addDays(today, 10)}T10:00` } })
    expect(screen.getByText('Choose a later end than now set.')).toBeTruthy()
    fireEvent.input(screen.getByLabelText('New end'), { target: { value: `${later}T21:00` } })
    expect(save.hasAttribute('disabled')).toBe(false)

    // Another choice drops the new end.
    await user.click(screen.getByRole('radio', { name: /^Open participation/ }))
    expect(screen.queryByLabelText('New end')).toBeNull()
    fireEvent.input(screen.getByLabelText('Participation closes'), { target: { value: `${later}T10:00` } })
    expect(screen.getByText('It must be no later than the contest ends.')).toBeTruthy()
    fireEvent.input(screen.getByLabelText('Participation closes'), { target: { value: `${addDays(today, 12)}T10:00` } })
    api.saveContest.mockRejectedValueOnce(new Error('no'))
    await user.click(save)
    const times = { startDate: contest.startDate, startTime: '10:00', endDate: contest.endDate, endTime: '18:30' }
    expect(api.saveContest).toHaveBeenLastCalledWith(expect.objectContaining({ ...times, joinBy: addDays(today, 12), joinTime: '10:00', onHold: false }), 'k1')

    await user.click(screen.getByRole('radio', { name: /^On hold/ }))
    api.saveContest.mockResolvedValue({ ...contest, status: 'on_hold' })
    await user.click(save)
    expect(api.saveContest).toHaveBeenLastCalledWith(expect.objectContaining({ ...times, joinBy: contest.joinBy, joinTime: '12:00', onHold: true }), 'k1')
  })

  it('someone admin does not let participate is told so', async () => {
    const { drawer } = await open('staff', { ...contest, kind: 'product', contestants: ['manager'] })
    expect(drawer.getByText('Admin has not allowed staff to participate in contests.')).toBeTruthy()
    expect(drawer.queryByRole('button', { name: 'Participate' })).toBeNull()
  })

  it('on hold, a participant is told and can do nothing; editing offers to resume', async () => {
    const held: Contest = { ...mine, status: 'on_hold', submit: { ...mine.submit, open: false } }
    const { drawer } = await open('staff', held)
    expect(drawer.getByText(/^On hold: nobody can join or submit/)).toBeTruthy()
    expect(drawer.queryByRole('button', { name: /^(Submit|Update)/ })).toBeNull()
    cleanup()
    const { user, drawer: host } = await open('admin', { ...contest, status: 'on_hold' })
    await user.click(host.getByRole('button', { name: 'Edit' }))
    expect((await screen.findByRole('radio', { name: /^On hold/ })).getAttribute('aria-checked')).toBe('true')
    await user.click(screen.getByRole('radio', { name: /^Resume/ }))
    api.saveContest.mockResolvedValue(contest)
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(api.saveContest).toHaveBeenCalledWith(expect.objectContaining({ onHold: false }), 'k1')
  })

  it('checks one whole contest: its tasks together, rejected with a reason and the tasks at fault', async () => {
    const working = { ...nisha, userId: 'st3', name: 'Devi Raj', progress: progress(1), submittedAt: null, canCheck: false }
    const { user, drawer } = await open('cluster', { ...contest, participants: [nisha, arun, working], entries: [...contest.entries, entry('e4', { userId: 'st3', userName: 'Devi Raj' })] })
    const check = within(drawer.getByRole('region', { name: /To check/ }))
    expect(check.getAllByRole('link')).toHaveLength(2)
    expect(check.getByText('bill.pdf')).toBeTruthy() // not a picture, so by its name
    expect(check.queryByText('Devi Raj')).toBeNull() // still working on it
    expect(drawer.getByRole('region', { name: 'Task updates' }).textContent).toContain('Devi Raj')
    expect(check.queryByRole('button', { name: /Verify all/ })).toBeNull() // only one
    await user.click(check.getByRole('button', { name: 'Reject Nisha Babu' }))
    const reject = drawer.getByRole('button', { name: 'Reject' })
    await user.type(drawer.getByRole('textbox', { name: 'Reason' }), 'Bill not clear')
    expect(reject.hasAttribute('disabled')).toBe(true) // which task?
    await user.click(drawer.getByRole('checkbox', { name: 'Task 2: Hair spa' }))
    api.rejectContest.mockResolvedValue({ ...contest, waiting: 0, participants: [arun] })
    await user.click(reject)
    expect(api.rejectContest).toHaveBeenCalledWith('k1', 'st1', { reason: 'Bill not clear', taskIds: ['t2'] })
    await waitFor(() => expect(drawer.queryByText('To check')).toBeNull())
  })

  it('verifies one, after asking', async () => {
    const { user, drawer } = await open('cluster', contest)
    api.verifyContest.mockResolvedValue({ ...contest, waiting: 0, participants: [arun] })
    await user.click(drawer.getByRole('button', { name: 'Verify Nisha Babu' }))
    expect(api.verifyContest).not.toHaveBeenCalled()
    await confirm(user, 'Verify')
    expect(api.verifyContest).toHaveBeenCalledWith('k1', 'st1')
  })

  it('verifies all of them', async () => {
    const { user, drawer } = await open('admin', { ...contest, waiting: 2, participants: [nisha, { ...nisha, userId: 'st4', name: 'Devi Raj' }] })
    api.verifyAll.mockResolvedValue({ changed: 2 })
    await user.click(drawer.getByRole('button', { name: 'Verify all 2' }))
    api.getContest.mockResolvedValue({ ...contest, waiting: 0, participants: [arun] })
    await confirm(user, 'Verify all')
    expect(api.verifyAll).toHaveBeenCalledWith('k1')
    await waitFor(() => expect(drawer.queryByText('To check')).toBeNull())
  })

  it('the leaderboard shows everyone in their places, and who is verified', async () => {
    const idle = { ...nisha, userId: 'st5', name: 'Devi Raj', progress: progress(0), canCheck: false }
    const { user, drawer } = await open('admin', { ...contest, participants: [nisha, arun, idle] })
    expect(drawer.getByText(/, 6:30 pm$/)).toBeTruthy() // when it ends
    expect(drawer.getAllByRole('tab').map((tab) => tab.textContent)).toEqual(['Details', 'Leaderboard'])
    await user.click(drawer.getByRole('tab', { name: 'Leaderboard' }))
    const people = within(drawer.getByRole('region', { name: /Leaderboard/ })).getAllByRole('listitem')
    expect(people.map((row) => row.textContent)).toEqual([
      'Place 1Nisha BabuEdappally3 of 3Submitted, waiting to be checked',
      'Place 2Arun DasKakkanad3 of 3Verified · +50 pts',
      'No place yet–Devi RajEdappally0 of 3Nothing done yet',
    ])
  })

  it('staff join from the drawer, and can leave until they submit work', async () => {
    const fresh: Contest = { ...mine, me: null, mine: null, canJoin: true, joined: 1, board: false, participants: [], entries: [], waiting: 0, submit: { ...mine.submit, open: false } }
    const inIt: Contest = { ...fresh, me: 'joined', canJoin: false, canLeave: true, joined: 2, board: true, mine: progress(0), participants: [nisha, me], submit: mine.submit }
    api.listContests.mockResolvedValue({ items: [fresh], hasMore: false, canCreate: false })
    api.getContest.mockResolvedValue(fresh)
    api.joinContest.mockResolvedValue(inIt)
    const user = userEvent.setup()
    render(<ContestsPage actor={actor('staff')} salons={salons} />)
    const card = await screen.findByRole('button', { name: /Keratin month/ })
    expect(screen.queryByRole('button', { name: 'Participate' })).toBeNull() // not on the card
    await user.click(card)
    const drawer = within(screen.getByRole('dialog'))
    await drawer.findByRole('button', { name: 'Participate' })
    expect(drawer.queryByRole('tab')).toBeNull() // only for staff who joined
    await user.click(drawer.getByRole('button', { name: 'Participate' }))
    expect(api.joinContest).toHaveBeenCalledWith('k1')
    await user.click(await drawer.findByRole('tab', { name: 'Leaderboard' }))
    const people = within(await drawer.findByRole('region', { name: /Leaderboard/ }))
    expect(await people.findByText('Me (you)')).toBeTruthy()
    expect(people.getByText('Nisha Babu')).toBeTruthy() // the others too
    expect(people.queryByRole('button')).toBeNull()
    api.leaveContest.mockResolvedValue(fresh)
    await user.click(drawer.getByRole('button', { name: 'Leave' }))
    await confirm(user, 'Leave')
    await user.click(await drawer.findByRole('button', { name: 'Participate' }))
    expect(api.joinContest).toHaveBeenCalledTimes(2)
    expect(await drawer.findByRole('button', { name: 'Update Hair spa' })).toBeTruthy()
  })

  it('says why someone cannot join', async () => {
    const shut: Contest = { ...mine, me: null, mine: null, participants: [nisha], entries: [], submit: { ...mine.submit, open: false } }
    const { drawer } = await open('staff', shut)
    expect(drawer.getByText(/^Participation closed on .*, 12:00 pm\.$/)).toBeTruthy()
    cleanup()
    const { drawer: removed } = await open('staff', { ...shut, me: 'removed' })
    expect(removed.getByText(/The host removed you/)).toBeTruthy()
  })

  it('the host removes a participant after asking, and adds them back', async () => {
    const { user, drawer } = await open('admin', contest)
    const { userId, name, role, salonId, salonName } = nisha
    const person = { userId, name, role, salonId, salonName }
    api.removeParticipant.mockResolvedValue({ ...contest, participants: [arun], removed: [person], joined: 1 })
    await user.click(drawer.getByRole('tab', { name: 'Leaderboard' }))
    await user.click(drawer.getByRole('button', { name: 'Remove Nisha Babu from the contest' }))
    expect(api.removeParticipant).not.toHaveBeenCalled()
    await confirm(user, 'Remove')
    expect(api.removeParticipant).toHaveBeenCalledWith('k1', 'st1')
    api.addParticipantBack.mockResolvedValue(contest)
    await user.click(await drawer.findByRole('button', { name: 'Add Nisha Babu back' }))
    expect(api.addParticipantBack).toHaveBeenCalledWith('k1', 'st1')
    await waitFor(() => expect(drawer.queryByText('Removed')).toBeNull())
  })

  it('staff update each task once it has its proof; that moves their progress', async () => {
    const { user, drawer } = await open('staff', mine)
    expect(drawer.getByRole('region', { name: 'My progress' }).textContent).toContain('1 of 3')
    expect(drawer.queryByRole('button', { name: 'Edit' })).toBeNull()
    const tasks = within(drawer.getByRole('region', { name: /Services to do/ }))
    expect(tasks.queryByRole('button', { name: 'Update Keratin treatment' })).toBeNull() // done already
    expect(tasks.getByRole('button', { name: 'Update Facial' }).textContent).toBe('Do again') // rejected
    await user.click(tasks.getByRole('button', { name: 'Update Hair spa' }))
    const send = drawer.getByRole('button', { name: 'Update' })
    expect(send.hasAttribute('disabled')).toBe(true) // proof is needed
    const bill = new File(['x'], 'bill.pdf', { type: 'application/pdf' })
    const photo = new File(['x'], 'shelf.png', { type: 'image/png' })
    await user.upload(drawer.getByLabelText('Add file'), [bill, photo])
    expect(drawer.getByText('bill.pdf')).toBeTruthy()
    expect(drawer.getByRole('img', { name: 'shelf.png' })).toBeTruthy()
    expect(send.hasAttribute('disabled')).toBe(false) // the note is optional
    api.submitTask.mockResolvedValue({ ...mine, participants: [{ ...me, progress: progress(2) }] })
    await user.click(send)
    expect(api.submitTask).toHaveBeenCalledWith('k1', 't2', { note: '', files: [bill, photo] })
    expect((await drawer.findByRole('region', { name: 'My progress' })).textContent).toContain('2 of 3')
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

  it('the contest is submitted once every task is done, then nothing can change', async () => {
    const { drawer: early } = await open('staff', mine)
    expect(early.getByRole('button', { name: 'Submit contest' }).hasAttribute('disabled')).toBe(true)
    cleanup()
    const ready: Contest = { ...mine, mine: progress(3), participants: [{ ...me, progress: progress(3) }], tasks: mine.tasks.map((each) => ({ ...each, mine: 'pending' })) }
    const sent: Contest = { ...ready, mine: progress(3, 'sent'), participants: [{ ...me, progress: progress(3, 'sent') }], submit: { ...mine.submit, open: false } }
    const { user, drawer } = await open('staff', ready)
    api.submitContest.mockResolvedValue(sent)
    await user.click(drawer.getByRole('button', { name: 'Submit contest' }))
    expect(api.submitContest).not.toHaveBeenCalled()
    await confirm(user, 'Submit contest')
    expect(api.submitContest).toHaveBeenCalledWith('k1')
    await waitFor(() => expect(drawer.queryByRole('button', { name: 'Submit contest' })).toBeNull())
    expect(drawer.getByRole('region', { name: 'My progress' }).textContent).toContain('Submitted, waiting to be checked')
  })

  it('someone rejected sees why, and submits again after doing those tasks', async () => {
    const back = { ...me, progress: progress(2, 'rejected'), reason: 'The bill in task 3 is not clear', decidedBy: 'Rahul Menon' }
    const { drawer } = await open('staff', { ...mine, mine: progress(2, 'rejected'), participants: [back] })
    const own = drawer.getByRole('region', { name: 'My progress' }).textContent
    expect(own).toContain('Rejected, 1 to do again')
    expect(own).toContain('Rejected by Rahul Menon: The bill in task 3 is not clear')
    expect(drawer.getByRole('button', { name: 'Submit contest' }).hasAttribute('disabled')).toBe(true)
  })

  it('takes back a task until the contest is submitted', async () => {
    const { user, drawer } = await open('staff', mine)
    api.deleteEntry.mockResolvedValue({ ...mine, entries: [] })
    await user.click(drawer.getByRole('button', { name: 'Remove Keratin treatment, Me' }))
    await confirm(user, 'Remove')
    expect(api.deleteEntry).toHaveBeenCalledWith('e9')
    await waitFor(() => expect(drawer.queryByText('My task updates')).toBeNull())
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

  it('admin sets who can host and participate, and the proof needed', async () => {
    const user = userEvent.setup()
    render(<ContestsPage actor={actor('admin')} salons={salons} />)
    await user.click(screen.getByRole('button', { name: 'Contest settings' }))
    const who = within(await screen.findByRole('region', { name: 'Contestants' }))
    const only = 'Salon managers can only participate in product-based contests.'
    expect(who.getByText(only)).toBeTruthy()
    await user.click(who.getByRole('switch', { name: 'Salon managers' }))
    expect(who.queryByText(only)).toBeNull()
    await user.click(who.getByRole('switch', { name: 'Salon managers' }))
    expect(who.getByText(only)).toBeTruthy()
    await user.click(who.getByRole('switch', { name: 'Staff' }))
    await user.click(who.getByRole('switch', { name: 'Cluster managers' })) // locked
    expect(who.getByRole('switch', { name: 'Cluster managers' }).getAttribute('aria-checked')).toBe('false')
    await user.click(within(screen.getByRole('region', { name: 'Who can host contests' })).getByRole('switch', { name: 'Salon managers' }))
    const checks = within(screen.getByRole('region', { name: 'Who checks the work' }))
    await user.click(checks.getByRole('switch', { name: 'Cluster managers' }))
    expect(checks.getByText(/can only view the work/)).toBeTruthy()
    await user.click(screen.getByRole('switch', { name: 'Proof required' }))
    api.saveContestSettings.mockResolvedValue({})
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(api.saveContestSettings).toHaveBeenCalledWith({ clusterHost: false, managersHost: true, clusterCheck: false, staffJoin: false, managersJoin: true, proofRequired: false })
  })
})
