import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Contest, ContestEntry, ContestParticipant, ContestTask } from '@/api/contests'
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
const progress = (count: number, verified: number) => ({ total: 3, count, verified, pending: count - verified, reached: verified >= 3 })
const nisha: ContestParticipant = { userId: 'st1', name: 'Nisha Babu', role: 'staff', salonId: 's1', salonName: 'Edappally', progress: progress(3, 1), earned: null }
const arun: ContestParticipant = { userId: 'st2', name: 'Arun Das', role: 'staff', salonId: 's2', salonName: 'Kakkanad', progress: progress(3, 3), earned: 50 }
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
  createdBy: 'Rahul Menon', canManage: true, waiting: 2, mine: null, joined: 2, me: null, contestants: ['staff'], canJoin: false, canLeave: false, removed: [],
  participants: [nisha, arun], entries: [entry('e1'), entry('e2', { taskId: 't2', taskTitle: 'Hair spa', files: [{ url: '/api/v1/files/bill.pdf', name: 'bill.pdf', image: false }] }), entry('e3', { userId: 'st2', userName: 'Arun Das', status: 'verified', verifiedBy: 'Rahul Menon' })],
  submit: { open: false, proofRequired: true },
}
const me: ContestParticipant = { userId: 'me', name: 'Me', role: 'staff', salonId: 's1', salonName: 'Edappally', progress: progress(1, 0), earned: null }
const mine: Contest = {
  ...contest, canManage: false, waiting: 1, mine: progress(1, 0), me: 'joined', joined: 2, participants: [nisha, me],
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
  api.listContests.mockResolvedValue({ items: [], hasMore: false, canCreate: true })
  api.getPointsRules.mockResolvedValue({ applications: { contests: { on: true, points: 40 } } })
  api.getContestSettings.mockResolvedValue({ clusterHost: false, managersHost: false, staffJoin: true, managersJoin: true, proofRequired: true })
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
    expect(drawer.queryByRole('button', { name: /^Submit/ })).toBeNull()
    cleanup()
    const { user, drawer: host } = await open('admin', { ...contest, status: 'on_hold' })
    await user.click(host.getByRole('button', { name: 'Edit' }))
    expect((await screen.findByRole('radio', { name: /^On hold/ })).getAttribute('aria-checked')).toBe('true')
    await user.click(screen.getByRole('radio', { name: /^Resume/ }))
    api.saveContest.mockResolvedValue(contest)
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(api.saveContest).toHaveBeenCalledWith(expect.objectContaining({ onHold: false }), 'k1')
  })

  it('checks the work one by one or all at once, after asking', async () => {
    const { user, drawer } = await open('cluster', contest)
    const check = within(drawer.getByRole('region', { name: /To check/ }))
    expect(check.getAllByRole('link')).toHaveLength(2)
    expect(check.getByText('bill.pdf')).toBeTruthy() // not a picture, so by its name
    const rest = { ...contest, waiting: 1, entries: contest.entries.slice(1) }
    api.decideEntry.mockResolvedValue(rest)
    await user.click(check.getAllByRole('button', { name: /^Reject Nisha/ })[0]!)
    expect(api.decideEntry).not.toHaveBeenCalled()
    await confirm(user, 'Reject')
    expect(api.decideEntry).toHaveBeenCalledWith('e1', 'rejected')
    await waitFor(() => expect(check.getAllByRole('link')).toHaveLength(1))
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
    expect(drawer.getByText(/, 6:30 pm$/)).toBeTruthy() // when it ends
    const people = within(drawer.getByRole('region', { name: /Participants/ })).getAllByRole('listitem')
    expect(people.map((row) => row.textContent)).toEqual([
      'Nisha BabuEdappally3 of 32 waiting to be checked',
      'Arun DasKakkanad3 of 3Every task completed · +50 pts',
    ])
  })

  it('staff join from the drawer, and can leave until they submit work', async () => {
    const fresh: Contest = { ...mine, me: null, mine: null, canJoin: true, joined: 1, participants: [nisha], entries: [], waiting: 0, submit: { ...mine.submit, open: false } }
    const inIt: Contest = { ...fresh, me: 'joined', canJoin: false, canLeave: true, joined: 2, mine: progress(0, 0), participants: [nisha, me], submit: mine.submit }
    api.listContests.mockResolvedValue({ items: [fresh], hasMore: false, canCreate: false })
    api.getContest.mockResolvedValue(fresh)
    api.joinContest.mockResolvedValue(inIt)
    const user = userEvent.setup()
    render(<ContestsPage actor={actor('staff')} salons={salons} />)
    const card = await screen.findByRole('button', { name: /Keratin month/ })
    expect(screen.queryByRole('button', { name: 'Participate' })).toBeNull() // not on the card
    await user.click(card)
    const drawer = within(screen.getByRole('dialog'))
    await user.click(await drawer.findByRole('button', { name: 'Participate' }))
    expect(api.joinContest).toHaveBeenCalledWith('k1')
    const people = within(await drawer.findByRole('region', { name: /Participants/ }))
    expect(await people.findByText('Me (you)')).toBeTruthy()
    expect(people.getByText('Nisha Babu')).toBeTruthy() // the others too
    expect(people.queryByRole('button')).toBeNull()
    api.leaveContest.mockResolvedValue(fresh)
    await user.click(drawer.getByRole('button', { name: 'Leave' }))
    await confirm(user, 'Leave')
    await user.click(await drawer.findByRole('button', { name: 'Participate' }))
    expect(api.joinContest).toHaveBeenCalledTimes(2)
    expect(await drawer.findByRole('button', { name: 'Submit Hair spa' })).toBeTruthy()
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
    const { progress: _, earned: __, ...person } = nisha
    api.removeParticipant.mockResolvedValue({ ...contest, participants: [arun], removed: [person], joined: 1 })
    await user.click(drawer.getByRole('button', { name: 'Remove Nisha Babu from the contest' }))
    expect(api.removeParticipant).not.toHaveBeenCalled()
    await confirm(user, 'Remove')
    expect(api.removeParticipant).toHaveBeenCalledWith('k1', 'st1')
    api.addParticipantBack.mockResolvedValue(contest)
    await user.click(await drawer.findByRole('button', { name: 'Add Nisha Babu back' }))
    expect(api.addParticipantBack).toHaveBeenCalledWith('k1', 'st1')
    await waitFor(() => expect(drawer.queryByText('Removed')).toBeNull())
  })

  it('staff submit each task once it has its proof', async () => {
    const { user, drawer } = await open('staff', mine)
    expect(drawer.getByRole('region', { name: 'My progress' }).textContent).toContain('1 of 3')
    expect(drawer.queryByRole('button', { name: 'Edit' })).toBeNull()
    const tasks = within(drawer.getByRole('region', { name: /Services to do/ }))
    expect(tasks.queryByRole('button', { name: 'Submit Keratin treatment' })).toBeNull() // it waits already
    expect(tasks.getByRole('button', { name: 'Submit Facial' }).textContent).toBe('Submit again') // rejected
    await user.click(tasks.getByRole('button', { name: 'Submit Hair spa' }))
    const send = drawer.getByRole('button', { name: 'Submit' })
    expect(send.hasAttribute('disabled')).toBe(true) // proof is needed
    const bill = new File(['x'], 'bill.pdf', { type: 'application/pdf' })
    const photo = new File(['x'], 'shelf.png', { type: 'image/png' })
    await user.upload(drawer.getByLabelText('Add file'), [bill, photo])
    expect(drawer.getByText('bill.pdf')).toBeTruthy()
    expect(drawer.getByRole('img', { name: 'shelf.png' })).toBeTruthy()
    expect(send.hasAttribute('disabled')).toBe(false) // the note is optional
    api.submitTask.mockResolvedValue({ ...mine, participants: [{ ...me, progress: progress(2, 0) }] })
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

  it('takes back work that still waits', async () => {
    const { user, drawer } = await open('staff', mine)
    api.deleteEntry.mockResolvedValue({ ...mine, entries: [] })
    await user.click(drawer.getByRole('button', { name: 'Remove Keratin treatment, Me' }))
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
    await user.click(screen.getByRole('switch', { name: 'Proof required' }))
    api.saveContestSettings.mockResolvedValue({})
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(api.saveContestSettings).toHaveBeenCalledWith({ clusterHost: false, managersHost: true, staffJoin: false, managersJoin: true, proofRequired: false })
  })
})
