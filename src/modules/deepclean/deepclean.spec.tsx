import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { DeepClean } from '@/api/deepclean'
import type { Role, SalonSummary } from '@/api/session'
import { todayInKolkata } from '@/lib/dates'
import { DeepCleanPage } from './deepclean-page'

const api = vi.hoisted(() => ({
  listDeepCleans: vi.fn(),
  getDeepClean: vi.fn(),
  getDeepCleanSettings: vi.fn(),
  saveDeepCleanSettings: vi.fn(),
  createDeepCleans: vi.fn(),
  deleteDeepClean: vi.fn(),
  tickDeepClean: vi.fn(),
  uploadDeepCleanPhoto: vi.fn(),
  removeDeepCleanPair: vi.fn(),
  submitDeepClean: vi.fn(),
  approveDeepClean: vi.fn(),
  redoDeepClean: vi.fn(),
  getPointsRules: vi.fn(),
}))
vi.mock('@/api/deepclean', async (original) => ({ ...(await original<typeof import('@/api/deepclean')>()), ...api }))
vi.mock('@/api/points', async (original) => ({ ...(await original<typeof import('@/api/points')>()), getPointsRules: api.getPointsRules }))
vi.mock('@/lib/toast', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

const today = todayInKolkata()
const salons = [{ id: 's1', name: 'Edappally' }, { id: 's2', name: 'Kakkanad' }] as SalonSummary[]
const photo = (name: string) => ({ url: `/api/v1/files/${name}.png`, name: `${name}.png` })
const clean: DeepClean = {
  id: 'd1', salonId: 's1', salonName: 'Edappally', date: today, status: 'due', waitingFor: null, points: 40, done: 0, total: 2,
  createdBy: 'Rahul Menon', completedAt: null, completedBy: null, late: false, needsCluster: true, needsAdmin: true,
  clusterApprovedAt: null, clusterApprovedBy: null, adminApprovedAt: null, adminApprovedBy: null, redoNote: null, redoBy: null, canDelete: false,
  notes: '', photosRequired: true, photosNeeded: 'Add a before and an after photo.', items: [{ id: 'i1', text: 'Floor scrubbed', checked: false }, { id: 'i2', text: 'Vents cleaned', checked: false }], photos: [],
}
const filled: DeepClean = { ...clean, done: 2, items: clean.items.map((item) => ({ ...item, checked: true })), photosNeeded: null, photos: [{ pair: 1, before: photo('before'), after: photo('after') }] }
const submitted: DeepClean = { ...filled, status: 'submitted', waitingFor: 'cluster', completedAt: `${today}T09:00:00.000Z`, completedBy: 'Anjali Nair' }

const settings = { adminApproval: true, clusterApproval: true, photosRequired: true }

const points = (deepClean: object) => api.getPointsRules.mockResolvedValue({ applications: { deepClean: { on: true, points: 40, custom: true, ...deepClean } } })
async function open(role: Role, item: DeepClean) {
  api.listDeepCleans.mockResolvedValue({ items: [item], hasMore: false })
  api.getDeepClean.mockResolvedValue(item)
  const user = userEvent.setup()
  render(<DeepCleanPage role={role} salons={salons} />)
  await user.click(await screen.findByRole('button', { name: /Edappally/ }))
  await screen.findByText('Floor scrubbed')
  return { user, drawer: within(screen.getByRole('dialog')) }
}
async function openCreate() {
  const user = userEvent.setup()
  render(<DeepCleanPage role="cluster" salons={salons} />)
  await user.click(await screen.findByRole('button', { name: 'New deep clean' }))
  await screen.findByRole('checkbox', { name: 'Edappally' })
  return { user, create: screen.getByRole('button', { name: 'Create' }) }
}

beforeEach(() => {
  vi.resetAllMocks()
  localStorage.clear()
  // Most tests look at the open ones; the default (All) has its own test.
  localStorage.setItem('deepclean:view', 'open')
  api.listDeepCleans.mockResolvedValue({ items: [], hasMore: false })
  points({})
  api.getDeepCleanSettings.mockResolvedValue(settings)
})

describe('Deep clean', () => {
  it('lets only admin and cluster managers create', async () => {
    for (const [role, may] of [['admin', true], ['cluster', true], ['manager', false], ['staff', false]] as const) {
      const view = render(<DeepCleanPage role={role} salons={salons} />)
      await screen.findByText(/No deep cleans planned/)
      expect(Boolean(screen.queryByRole('button', { name: 'New deep clean' }))).toBe(may)
      view.unmount()
    }
  })

  it('shows all of them until another filter is chosen', async () => {
    localStorage.clear()
    render(<DeepCleanPage role="admin" salons={salons} />)
    expect(await screen.findByRole('combobox', { name: 'Show: All' })).toBeTruthy()
    expect(api.listDeepCleans).toHaveBeenLastCalledWith('all')
  })

  it('filters between open, completed and all', async () => {
    api.listDeepCleans.mockImplementation(async (view: string) => ({ items: view === 'open' ? [] : [{ ...submitted, status: 'approved' }, ...(view === 'all' ? [clean] : [])], hasMore: false }))
    const user = userEvent.setup()
    render(<DeepCleanPage role="staff" salons={salons} />)
    await screen.findByText(/No deep cleans planned/)
    await user.click(screen.getByRole('combobox', { name: 'Show: Open' }))
    await user.click(await screen.findByRole('option', { name: 'Completed' }))
    expect(await screen.findByText('Approved')).toBeTruthy()
    await user.click(screen.getByRole('combobox', { name: 'Show: Completed' }))
    await user.click(await screen.findByRole('option', { name: 'All' }))
    await waitFor(() => expect(screen.getAllByRole('button', { name: /Edappally/ })).toHaveLength(2))
    await user.click(screen.getByRole('combobox', { name: 'Show: All' }))
    await user.click(await screen.findByRole('option', { name: 'Open' }))
    await user.click(await screen.findByRole('button', { name: 'View completed' })) // when Open is empty
    expect(await screen.findByText('Approved')).toBeTruthy()
  })

  it('creates with the default points, or custom ones', async () => {
    const { user, create } = await openCreate()
    expect(create.hasAttribute('disabled')).toBe(true)
    await user.click(screen.getByRole('checkbox', { name: 'All salons' }))
    expect(screen.getByText('40 pts for each person')).toBeTruthy()
    expect(create.hasAttribute('disabled')).toBe(true) // nothing to tick yet
    await user.type(screen.getByRole('textbox', { name: 'Item 1' }), 'Change bulbs{Enter}')
    await user.type(screen.getByRole('textbox', { name: 'Item 2' }), 'A mistake')
    await user.click(screen.getByRole('button', { name: 'Add item' }))
    expect(screen.getByRole('button', { name: 'Add item' }).hasAttribute('disabled')).toBe(true) // the last row is empty
    await user.click(screen.getByRole('button', { name: 'Remove item 2' }))
    expect(screen.queryByRole('button', { name: 'Remove item 2' })).toBeNull() // the last row has only +
    await user.type(screen.getByRole('textbox', { name: 'Item 2' }), 'Polish the sign{Enter}') // the third stays empty
    expect(create.hasAttribute('disabled')).toBe(false)
    await user.click(screen.getByRole('radio', { name: /Custom points/ }))
    expect(create.hasAttribute('disabled')).toBe(true)
    await user.type(screen.getByRole('textbox', { name: 'Points for each person' }), '75')
    expect(api.createDeepCleans).not.toHaveBeenCalled()
    api.createDeepCleans.mockResolvedValue([{ ...clean, points: 75 }])
    await user.click(create)
    expect(api.createDeepCleans).toHaveBeenCalledWith({ salonIds: ['s1', 's2'], date: today, points: 75, items: ['Change bulbs', 'Polish the sign'] })
    expect(await screen.findByText('+75 pts')).toBeTruthy()
  })

  it('sends no points of its own with the default', async () => {
    const { user, create } = await openCreate()
    await user.click(screen.getByRole('checkbox', { name: 'Kakkanad' }))
    await user.type(screen.getByRole('textbox', { name: 'Item 1' }), 'Change bulbs')
    api.createDeepCleans.mockResolvedValue([clean])
    await user.click(create)
    expect(api.createDeepCleans).toHaveBeenCalledWith({ salonIds: ['s2'], date: today, points: null, items: ['Change bulbs'] })
  })

  it('takes only custom points while no default is set', async () => {
    points({ points: null })
    await openCreate()
    expect(screen.getByRole('radio', { name: /Custom points/ }).getAttribute('aria-checked')).toBe('true')
    expect(screen.getByText(/Not set yet/)).toBeTruthy()
  })

  it('offers no choice while custom is off', async () => {
    points({ custom: false })
    await openCreate()
    expect(screen.queryByRole('radio')).toBeNull()
    expect(screen.getByText(/^40 pts each/)).toBeTruthy()
  })

  it('the manager ticks, adds both photos and submits', async () => {
    const { user, drawer } = await open('manager', clean)
    expect(drawer.getByRole('status').textContent).toBe('2 items left to tick. Add a before and an after photo.')
    expect(drawer.getByRole('button', { name: 'Submit' }).hasAttribute('disabled')).toBe(true)
    api.tickDeepClean.mockResolvedValue({ ...filled, photos: [], photosNeeded: clean.photosNeeded })
    await user.click(drawer.getByRole('checkbox', { name: 'Tick all' }))
    expect(api.tickDeepClean).toHaveBeenCalledWith('d1', [{ id: 'i1', checked: true }, { id: 'i2', checked: true }])
    api.uploadDeepCleanPhoto.mockResolvedValueOnce({ ...filled, photos: [{ ...filled.photos[0]!, after: null }], photosNeeded: 'Each pair needs both.' }).mockResolvedValueOnce(filled)
    const file = new File(['x'], 'floor.png', { type: 'image/png' })
    await user.upload(drawer.getByLabelText('Before photo'), file)
    await drawer.findByRole('img', { name: 'Before' })
    await user.upload(drawer.getByLabelText('After photo'), file)
    await drawer.findByRole('img', { name: 'After' })
    await user.type(drawer.getByRole('textbox', { name: 'Note (optional)' }), 'Drain loose')
    await waitFor(() => expect(drawer.getByRole('button', { name: 'Submit' }).hasAttribute('disabled')).toBe(false))
    await user.click(drawer.getByRole('button', { name: 'Submit' }))
    api.submitDeepClean.mockResolvedValue(submitted)
    await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Submit' }))
    expect(api.submitDeepClean).toHaveBeenCalledWith('d1', 'Drain loose')
    expect(await drawer.findByText('Waiting for the cluster manager.')).toBeTruthy()
  })

  it('adds before and after pairs, and takes one out again', async () => {
    const { user, drawer } = await open('manager', filled)
    const file = new File(['x'], 'basin.png', { type: 'image/png' })
    expect(drawer.queryByRole('button', { name: /^Remove photos/ })).toBeNull() // the only pair stays
    await user.click(drawer.getByRole('button', { name: 'Add before and after' }))
    const two: DeepClean = { ...filled, photosNeeded: 'Each pair needs both.', photos: [...filled.photos, { pair: 2, before: photo('basin'), after: null }] }
    api.uploadDeepCleanPhoto.mockResolvedValue(two)
    await user.upload(drawer.getByLabelText('Before 2 photo'), file)
    expect(api.uploadDeepCleanPhoto).toHaveBeenCalledWith('d1', 2, 'before', file)
    await drawer.findByRole('img', { name: 'Before 2' })
    await user.click(drawer.getByRole('button', { name: 'Add before and after' }))
    expect(drawer.getAllByRole('group')).toHaveLength(3)
    await user.click(drawer.getByRole('button', { name: 'Remove photos 3' })) // empty: nothing to save
    expect(api.removeDeepCleanPair).not.toHaveBeenCalled()
    api.removeDeepCleanPair.mockResolvedValue(filled)
    await user.click(drawer.getByRole('button', { name: 'Remove photos 2' }))
    expect(api.removeDeepCleanPair).toHaveBeenCalledWith('d1', 2)
    await waitFor(() => expect(drawer.getAllByRole('group')).toHaveLength(1))
  })

  it('puts a tick back when it was not saved', async () => {
    const { user, drawer } = await open('manager', clean)
    api.tickDeepClean.mockRejectedValue(new Error('offline'))
    await user.click(drawer.getByRole('checkbox', { name: 'Floor scrubbed' }))
    expect((await drawer.findByRole('alert')).textContent).toBe('That tick was not saved. Try again.')
    expect(drawer.getByRole('checkbox', { name: 'Floor scrubbed' }).getAttribute('aria-checked')).toBe('false')
  })

  it('needs no photos while they are optional', async () => {
    const { drawer } = await open('manager', { ...filled, photos: [], photosRequired: false })
    expect(drawer.getByRole('button', { name: 'Submit' }).hasAttribute('disabled')).toBe(false)
    expect(drawer.getByLabelText('Before photo')).toBeTruthy()
  })

  it('admin alone sets the approval and the photos', async () => {
    const cluster = render(<DeepCleanPage role="cluster" salons={salons} />)
    await screen.findByText(/No deep cleans planned/)
    expect(screen.queryByRole('button', { name: 'Deep clean settings' })).toBeNull()
    cluster.unmount()
    const user = userEvent.setup()
    render(<DeepCleanPage role="admin" salons={salons} />)
    await user.click(screen.getByRole('button', { name: 'Deep clean settings' }))
    const save = await screen.findByRole('button', { name: 'Save' })
    expect(save.hasAttribute('disabled')).toBe(true)
    await user.click(screen.getByRole('radio', { name: /Admin only/ }))
    expect(screen.queryByRole('status')).toBeNull()
    await user.click(screen.getByRole('radio', { name: /Cluster manager only/ }))
    expect(screen.getByRole('status').textContent).toContain('waiting for admin are approved')
    await user.click(screen.getByRole('switch', { name: 'Photos required' }))
    api.saveDeepCleanSettings.mockResolvedValue(settings)
    await user.click(save)
    expect(api.saveDeepCleanSettings).toHaveBeenCalledWith({ adminApproval: false, clusterApproval: true, photosRequired: false })
    await waitFor(() => expect(api.listDeepCleans).toHaveBeenCalledTimes(3)) // the list again
  })

  it('staff only look', async () => {
    const { drawer } = await open('staff', clean)
    expect(drawer.queryByRole('button', { name: 'Submit' })).toBeNull()
    expect(drawer.queryByLabelText('Before photo')).toBeNull()
    expect(drawer.getAllByText('No photo yet')).toHaveLength(2)
  })

  it('whoever is next approves, and it leaves Open once done', async () => {
    const waiting: DeepClean = { ...submitted, waitingFor: 'admin', clusterApprovedAt: submitted.completedAt, clusterApprovedBy: 'Rahul Menon' }
    const { user, drawer } = await open('admin', waiting)
    await user.click(drawer.getByRole('button', { name: 'Approve' }))
    api.approveDeepClean.mockResolvedValue({ ...waiting, status: 'approved', waitingFor: null, adminApprovedAt: submitted.completedAt, adminApprovedBy: 'Admin' })
    await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Approve' }))
    expect(await drawer.findByText(/^Approved by Admin/)).toBeTruthy()
    expect(screen.getByText(/No deep cleans planned/)).toBeTruthy()
  })

  it('a redo needs a note; the manager sees it', async () => {
    const { user, drawer } = await open('cluster', submitted)
    await user.click(drawer.getByRole('button', { name: 'Ask for a redo' }))
    const send = drawer.getByRole('button', { name: 'Send back' })
    expect(send.hasAttribute('disabled')).toBe(true)
    await user.type(drawer.getByRole('textbox', { name: 'What needs to be redone?' }), 'Vents are dusty')
    api.redoDeepClean.mockResolvedValue({ ...filled, status: 'redo', redoNote: 'Vents are dusty', redoBy: 'Rahul Menon' })
    await user.click(send)
    expect(api.redoDeepClean).toHaveBeenCalledWith('d1', 'Vents are dusty')
    expect(await drawer.findByText('Rahul Menon asked for a redo')).toBeTruthy()
  })

  it('shows no approve button before someone\'s turn', async () => {
    const { drawer } = await open('admin', submitted)
    expect(drawer.queryByRole('button', { name: 'Approve' })).toBeNull()
  })

  it('deletes one that may be deleted', async () => {
    const { user, drawer } = await open('cluster', { ...clean, canDelete: true })
    await user.click(drawer.getByRole('button', { name: 'Delete' }))
    api.deleteDeepClean.mockResolvedValue({ id: 'd1' })
    await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Delete' }))
    expect(api.deleteDeepClean).toHaveBeenCalledWith('d1')
    expect(await screen.findByText(/No deep cleans planned/)).toBeTruthy()
  })
})
