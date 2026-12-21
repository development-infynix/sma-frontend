import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Day, DaySummary } from '@/api/checklists'
import { ApiError, type SalonSummary } from '@/api/session'
import { Toaster } from '@/defaultcomponents/toast'
import { weekdayInKolkata } from '@/lib/dates'
import { ChecklistsPage } from './checklists-page'

const api = vi.hoisted(() => ({
  listDayPage: vi.fn(),
  DAY_PAGE_CARDS: 100,
  getDay: vi.fn(),
  tickItem: vi.fn(),
  tickItems: vi.fn(),
  submitList: vi.fn(),
  approveDay: vi.fn(),
  rejectDay: vi.fn(),
  uploadRejectionPhoto: vi.fn(),
  getDeadlines: vi.fn(),
  saveDeadlines: vi.fn(),
  listChecklists: vi.fn(),
  editChecklists: { addItem: vi.fn(), deleteItem: vi.fn(), createList: vi.fn(), renameList: vi.fn(), renameItem: vi.fn(), deleteList: vi.fn(), orderLists: vi.fn(), orderItems: vi.fn(), setItemPoints: vi.fn() },
}))
vi.mock('@/api/checklists', () => api)
afterEach(() => vi.clearAllMocks())
beforeEach(() => {
  // Admin opens on the Checklists tab (the lists load); the chosen tab is remembered, so start fresh.
  localStorage.clear()
  api.listChecklists.mockResolvedValue([])
})

/** Admin, on the Approvals tab (the salon days). */
async function openApprovals(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('tab', { name: 'Approvals' }))
}

const salon: SalonSummary = { id: 's1', name: 'Edappally', code: 'EDP', location: 'Kochi', managerId: 'm1', clusterId: null, managerName: 'Anjali', clusterName: null }
const approvals = { approval: null, submitBy: null, approveBy: null, approvalOpen: true, needsCluster: true, needsAdmin: true, clusterApprovedAt: null, clusterApprovedBy: null, adminApprovedAt: null, adminApprovedBy: null, rejectedAt: null, rejectedBy: null, rejectionNote: null } as const
const day = (checked: boolean[], status: Day['status'] = 'in_progress'): Day => ({
  ...approvals,
  fillClosed: status === 'submitted',
  salonId: 's1', salonName: 'Edappally', date: '2026-12-03', status, managerName: 'Anjali', submittedAt: status === 'submitted' ? '2026-12-03T04:12:00Z' : null,
  submittedByName: status === 'submitted' ? 'Anjali' : null, done: checked.filter(Boolean).length, total: checked.length,
  rejectionPhotos: [],
  lists: [{ id: 'l1', name: 'Hygiene', points: null, submittedAt: status === 'submitted' ? '2026-12-03T04:12:00Z' : null, submittedByName: status === 'submitted' ? 'Anjali' : null, items: checked.map((c, i) => ({ id: `i${i}`, text: `Item ${i}`, checked: c, points: null })) }],
})
const summary = (status: DaySummary['status'], date = '2026-12-03'): DaySummary => ({
  ...approvals,
  salonId: 's1', salonName: 'Edappally', date, status, managerName: null, submittedAt: null, done: 0, total: 0,
})
const weekdayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

describe('salon manager', () => {
  it('ticks save as they are made; Submit locks the list', async () => {
    const user = userEvent.setup()
    api.tickItems.mockResolvedValueOnce(day([true, false])).mockResolvedValueOnce(day([true, true]))
    api.submitList.mockResolvedValue(day([true, true], 'submitted'))
    render(
      <>
        <ChecklistsPage role="manager" salons={[salon]} today={day([false, false])} />
        <Toaster />
      </>,
    )
    const card = screen.getByRole('button', { name: /Hygiene/ })
    expect(card.textContent).toContain('0 of 2 ticked')
    await user.click(card)
    const drawer = within(await screen.findByRole('dialog'))
    expect(drawer.queryByRole('button', { name: 'Save' })).toBeNull()
    expect(drawer.getByRole('button', { name: 'Submit' }).hasAttribute('disabled')).toBe(true)
    await user.click(drawer.getByRole('checkbox', { name: 'Item 0' }))
    await waitFor(() => expect(api.tickItems).toHaveBeenCalledWith('s1', '2026-12-03', [{ id: 'i0', checked: true }]))
    await user.click(drawer.getByRole('checkbox', { name: 'Item 1' }))
    await waitFor(() => expect(api.tickItems).toHaveBeenLastCalledWith('s1', '2026-12-03', [{ id: 'i1', checked: true }]))
    await waitFor(() => expect(drawer.getByRole('button', { name: 'Submit' }).hasAttribute('disabled')).toBe(false))

    await user.click(drawer.getByRole('button', { name: 'Submit' }))
    await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Submit' }))
    expect(api.submitList).toHaveBeenCalledWith('s1', '2026-12-03', 'l1')
    expect(await screen.findByText('Checklist submitted')).toBeTruthy()
    expect(screen.getByRole('button', { name: /Hygiene/ }).textContent).toContain('Submitted')
  })

  it('a tick that fails to save goes back and says why', async () => {
    const user = userEvent.setup()
    api.tickItems.mockRejectedValue(new ApiError("Only today's checklist can be changed.", 409))
    render(<ChecklistsPage role="manager" salons={[salon]} today={day([false, false])} />)
    await user.click(screen.getByRole('button', { name: /Hygiene/ }))
    const drawer = within(await screen.findByRole('dialog'))
    await user.click(drawer.getByRole('checkbox', { name: 'Tick all' }))
    expect((await drawer.findByRole('alert')).textContent).toBe("Only today's checklist can be changed.")
    expect(drawer.getByRole('checkbox', { name: 'Item 0' }).getAttribute('aria-checked')).toBe('false')
    expect(api.tickItems).toHaveBeenCalledWith('s1', '2026-12-03', [{ id: 'i0', checked: true }, { id: 'i1', checked: true }])
  })

  it('a submitted list opens read only', async () => {
    const user = userEvent.setup()
    const today = day([true, true])
    today.lists[0]!.submittedAt = '2026-12-03T04:12:00Z'
    today.lists[0]!.submittedByName = 'Anjali'
    render(<ChecklistsPage role="manager" salons={[salon]} today={today} />)
    await user.click(screen.getByRole('button', { name: /Hygiene/ }))
    const drawer = within(await screen.findByRole('dialog'))
    expect(drawer.getByText(/Submitted .* by Anjali/)).toBeTruthy()
    expect(drawer.queryByRole('button', { name: 'Submit' })).toBeNull()
    expect(drawer.queryByRole('checkbox', { name: 'Tick all' })).toBeNull()
  })

  it('past days load only when opened', async () => {
    const user = userEvent.setup()
    api.listDayPage.mockResolvedValue({ items: [summary('missed', '2026-12-02')], nextBefore: null })
    render(<ChecklistsPage role="manager" salons={[salon]} today={day([false])} />)
    expect(api.listDayPage).not.toHaveBeenCalled()
    await user.click(screen.getByRole('tab', { name: 'Past days' }))
    expect(await screen.findByText('Missed')).toBeTruthy()
    expect(api.listDayPage).toHaveBeenCalledWith({ salonIds: undefined })
    expect(screen.getByRole('button', { name: /^Days from: / })).toBeTruthy()
    expect(screen.queryByRole('columnheader', { name: 'Salon' })).toBeNull()
  })
})

describe('cluster manager and admin', () => {
  it('lists salon days; only admin can edit the lists', async () => {
    const days = [summary('submitted'), summary('missed', '2026-12-02')]
    const { unmount } = render(<ChecklistsPage role="cluster" salons={[salon]} days={{ items: days, nextBefore: null }} />)
    expect(screen.getByText('Submitted', { selector: '.pill' })).toBeTruthy()
    expect(screen.queryByText('2 salon days')).toBeNull()
    expect(screen.queryByText(/submitted$/)).toBeNull()
    expect(screen.queryByRole('button', { name: 'Edit checklists' })).toBeNull()
    expect(screen.getByRole('button', { name: /^Days from: / })).toBeTruthy()
    unmount()

    render(<ChecklistsPage role="admin" salons={[salon]} days={{ items: days, nextBefore: null }} />)
    // Admin: the lists first, the days under Approvals; the gear has only the settings.
    expect(screen.getByRole('tab', { name: 'Checklists', selected: true })).toBeTruthy()
    expect(screen.getByRole('tab', { name: 'Approvals' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Checklist settings' })).toBeTruthy()
  })

  it('admin adds an item in the editor', async () => {
    const user = userEvent.setup()
    api.listChecklists.mockResolvedValue([{ id: 'l1', name: 'Hygiene', items: [{ id: 'a', text: 'Floor cleaned' }] }])
    api.editChecklists.addItem.mockResolvedValue([{ id: 'l1', name: 'Hygiene', items: [{ id: 'a', text: 'Floor cleaned' }, { id: 'b', text: 'Bins emptied' }] }])
    render(<ChecklistsPage role="admin" salons={[salon]} days={{ items: [], nextBefore: null }} />)
    // The card shows the items, view only; View opens the drawer that edits them.
    expect(await screen.findByText('Floor cleaned')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Delete "Floor cleaned"' })).toBeNull()
    await user.click(screen.getByRole('button', { name: 'View Hygiene' }))
    const drawer = within(await screen.findByRole('dialog'))
    expect(drawer.getByRole('button', { name: 'Delete "Floor cleaned"' }).hasAttribute('disabled')).toBe(true)
    await user.type(drawer.getByRole('textbox', { name: 'New item for Hygiene' }), 'Bins emptied')
    await user.click(drawer.getByRole('button', { name: 'Add' }))
    expect(api.editChecklists.addItem).toHaveBeenCalledWith('l1', 'Bins emptied')
    expect(await drawer.findByText('Bins emptied')).toBeTruthy()
    expect((drawer.getByRole('textbox', { name: 'New item for Hygiene' }) as HTMLInputElement).value).toBe('')
  })

  it('admin gives an item points, takes them off, and is told when they are not a whole number; the checklist shows the sum', async () => {
    const user = userEvent.setup()
    const list = { id: 'l1', name: 'Hygiene', points: null, items: [{ id: 'a', text: 'Floor cleaned', points: null }, { id: 'b', text: 'Bins emptied', points: 4 }] }
    const pointed = { ...list, points: 14, items: [{ ...list.items[0]!, points: 10 }, list.items[1]!] }
    api.listChecklists.mockResolvedValue([{ ...list, points: 4 }])
    api.editChecklists.setItemPoints.mockResolvedValueOnce([pointed]).mockResolvedValueOnce([{ ...list, points: 4 }])
    render(<ChecklistsPage role="admin" salons={[salon]} days={{ items: [], nextBefore: null }} />)
    const preview = within(await screen.findByRole('region', { name: 'Hygiene' }))
    expect(preview.getAllByText('4 pts')).toHaveLength(1) // the card shows only the checklist's sum
    await user.click(preview.getByRole('button', { name: 'View Hygiene' }))
    const card = within(await screen.findByRole('dialog'))

    // Points are read only until the item is edited.
    expect(card.queryByRole('textbox', { name: 'Points for "Floor cleaned"' })).toBeNull()
    await user.click(card.getByRole('button', { name: 'Edit "Floor cleaned"' }))
    const field = card.getByRole('textbox', { name: 'Points for "Floor cleaned"' })
    await user.type(field, '2.5')
    await user.click(card.getByRole('button', { name: 'Save item' }))
    expect(await screen.findByText(/whole number from 1 to 1000/)).toBeTruthy()
    expect(api.editChecklists.setItemPoints).not.toHaveBeenCalled()
    await user.clear(field)
    await user.type(field, '10{Enter}')
    expect(api.editChecklists.setItemPoints).toHaveBeenCalledWith('a', 10)
    expect(api.editChecklists.renameItem).not.toHaveBeenCalled() // the text did not change
    expect(await card.findByText('2 items · 14 pts')).toBeTruthy()
    expect(card.queryByRole('textbox', { name: 'Points for "Floor cleaned"' })).toBeNull()

    await user.click(card.getByRole('button', { name: 'Edit "Floor cleaned"' }))
    await user.clear(card.getByRole('textbox', { name: 'Points for "Floor cleaned"' }))
    await user.click(card.getByRole('button', { name: 'Save item' }))
    expect(api.editChecklists.setItemPoints).toHaveBeenLastCalledWith('a', null)
    expect(await card.findByText('2 items · 4 pts')).toBeTruthy()
  })

  it('a new checklist is made in a drawer: a name and its items, one row each with its points', async () => {
    const user = userEvent.setup()
    api.editChecklists.createList.mockResolvedValue([{ id: 'n1', name: 'Retail display', points: 5, items: [{ id: 'r1', text: 'Shelves dusted', points: 5 }, { id: 'r2', text: 'Prices labelled', points: null }] }])
    render(<ChecklistsPage role="admin" salons={[salon]} days={{ items: [], nextBefore: null }} />)
    await user.click(await screen.findByRole('button', { name: /New checklist/ }))
    const drawer = within(await screen.findByRole('dialog'))
    const add = drawer.getByRole('button', { name: 'Add checklist' })
    expect(add.hasAttribute('disabled')).toBe(true)
    await user.type(drawer.getByRole('textbox', { name: 'Name' }), 'Retail display')
    // One row to start; + is idle until it has text.
    const addItem = drawer.getByRole('button', { name: 'Add item' })
    expect(addItem.hasAttribute('disabled')).toBe(true)
    await user.type(drawer.getByRole('textbox', { name: 'Item 1' }), 'Shelves dusted')
    await user.type(drawer.getByRole('textbox', { name: 'Points for item 1' }), '5')
    expect(add.hasAttribute('disabled')).toBe(false)
    await user.click(addItem)
    // The first row's + turns into −, and the new row has the +.
    expect(drawer.queryByRole('button', { name: 'Add item' })).toBeTruthy()
    expect(drawer.getByRole('button', { name: 'Remove item 1' })).toBeTruthy()
    expect(drawer.getAllByRole('textbox', { name: /^Item / })).toHaveLength(2)
    await user.type(drawer.getByRole('textbox', { name: 'Item 2' }), 'Prices labelled')
    expect(drawer.getByText(/2 items, worth 5 pts\./)).toBeTruthy()
    await user.click(add)
    expect(api.editChecklists.createList).toHaveBeenCalledWith('Retail display', [
      { text: 'Shelves dusted', points: 5 },
      { text: 'Prices labelled', points: null },
    ])
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(await screen.findByRole('region', { name: 'Retail display' })).toBeTruthy()
  })

  it('points in a new row must be a whole number 1 to 1000, or left empty', async () => {
    const user = userEvent.setup()
    render(<ChecklistsPage role="admin" salons={[salon]} days={{ items: [], nextBefore: null }} />)
    await user.click(await screen.findByRole('button', { name: /New checklist/ }))
    const drawer = within(await screen.findByRole('dialog'))
    await user.type(drawer.getByRole('textbox', { name: 'Name' }), 'Retail display')
    await user.type(drawer.getByRole('textbox', { name: 'Item 1' }), 'Shelves dusted')
    const add = drawer.getByRole('button', { name: 'Add checklist' })
    expect(add.hasAttribute('disabled')).toBe(false)
    await user.type(drawer.getByRole('textbox', { name: 'Points for item 1' }), '0')
    expect(add.hasAttribute('disabled')).toBe(true)
    expect(drawer.getByRole('alert').textContent).toContain('Points are a whole number from 1 to 1000. Leave it empty for no points.')
    await user.clear(drawer.getByRole('textbox', { name: 'Points for item 1' }))
    await user.type(drawer.getByRole('textbox', { name: 'Points for item 1' }), '1001')
    expect(add.hasAttribute('disabled')).toBe(true)
    await user.clear(drawer.getByRole('textbox', { name: 'Points for item 1' }))
    expect(add.hasAttribute('disabled')).toBe(false)
  })

  it('an item row: − takes it out, Enter on the last row adds the next', async () => {
    const user = userEvent.setup()
    render(<ChecklistsPage role="admin" salons={[salon]} days={{ items: [], nextBefore: null }} />)
    await user.click(await screen.findByRole('button', { name: /New checklist/ }))
    const drawer = within(await screen.findByRole('dialog'))
    await user.type(drawer.getByRole('textbox', { name: 'Item 1' }), 'Shelves dusted{Enter}')
    expect(drawer.getAllByRole('textbox', { name: /^Item / })).toHaveLength(2)
    await user.type(drawer.getByRole('textbox', { name: 'Item 2' }), 'Prices labelled')
    // Removing the first row keeps the second one's text.
    await user.click(drawer.getByRole('button', { name: 'Remove item 1' }))
    expect(drawer.getAllByRole('textbox', { name: /^Item / })).toHaveLength(1)
    expect((drawer.getByRole('textbox', { name: 'Item 1' }) as HTMLInputElement).value).toBe('Prices labelled')
    // The only row is the last: it has + again.
    expect(drawer.getByRole('button', { name: 'Add item' })).toBeTruthy()
  })

  it('a checklist card shows five items at most and says how many more', async () => {
    const items = Array.from({ length: 7 }, (_, i) => ({ id: `x${i}`, text: `Step ${i + 1}`, points: null }))
    api.listChecklists.mockResolvedValue([{ id: 'l1', name: 'Opening', points: null, items }])
    render(<ChecklistsPage role="admin" salons={[salon]} days={{ items: [], nextBefore: null }} />)
    const card = within(await screen.findByRole('region', { name: 'Opening' }))
    expect(card.getAllByRole('listitem')).toHaveLength(5)
    expect(card.queryByText('Step 6')).toBeNull()
    expect(card.getByText('+2 more')).toBeTruthy()
  })

  it('the manager sees what each checklist is worth', () => {
    const worth = day([false, false])
    worth.lists[0]!.points = 10
    render(<ChecklistsPage role="manager" salons={[salon]} today={worth} />)
    expect(screen.getByRole('button', { name: /Hygiene/ }).textContent).toContain('+10 pts')
  })

  it('salons can be chosen together; the button shows only the count', async () => {
    const user = userEvent.setup()
    const other: SalonSummary = { ...salon, id: 's2', name: 'Kakkanad' }
    api.listDayPage.mockResolvedValue({ items: [summary('submitted')], nextBefore: null })
    render(<ChecklistsPage role="cluster" salons={[salon, other]} days={{ items: [summary('submitted')], nextBefore: null }} />)
    const trigger = screen.getByRole('combobox', { name: 'Salons (2) chosen' })
    expect(trigger.textContent).toBe('Salons (2)')
    await user.click(trigger)
    await user.click(await screen.findByRole('option', { name: 'Kakkanad' }))
    await waitFor(() => expect(api.listDayPage).toHaveBeenCalledWith({ salonIds: ['s1'] }))
    expect(screen.getByRole('combobox', { name: 'Salons (1) chosen' })).toBeTruthy()
  })

  it('a date picked in the calendar loads from that day back', async () => {
    const user = userEvent.setup()
    api.listDayPage.mockResolvedValue({ items: [summary('missed', '2026-11-15')], nextBefore: '2026-11-02' })
    render(<ChecklistsPage role="admin" salons={[salon]} days={{ items: [summary('submitted')], nextBefore: null }} />)
    await openApprovals(user)
    await user.click(screen.getByRole('button', { name: /^Days from: / }))
    await user.click(await screen.findByRole('button', { name: 'Previous month' }))
    await user.click(screen.getByRole('gridcell', { name: /15/ }).querySelector('[data-slot="calendar-day"]') ?? screen.getByRole('gridcell', { name: /15/ }))
    await waitFor(() => expect(api.listDayPage).toHaveBeenCalledWith({ salonIds: undefined, before: expect.stringMatching(/-16$/) }))
    expect(await screen.findByText('Missed', { selector: '.pill' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Load earlier days' })).toBeTruthy()

    // Reset in the calendar's footer goes back to today.
    await user.click(screen.getByRole('button', { name: /^Days from: / }))
    await user.click(await screen.findByRole('button', { name: /Reset/ }))
    await waitFor(() => expect(api.listDayPage).toHaveBeenLastCalledWith({ salonIds: undefined, before: undefined }))
  })

  it('the day drawer says when each list was submitted and by whom', async () => {
    const user = userEvent.setup()
    const opened = day([true, true])
    opened.lists = [
      { ...opened.lists[0]!, id: 'l1', name: 'Hygiene', submittedAt: '2026-12-03T04:12:00Z', submittedByName: 'Anjali' },
      { ...opened.lists[0]!, id: 'l2', name: 'Opening', submittedAt: null, submittedByName: null },
    ]
    api.getDay.mockResolvedValue(opened)
    render(<ChecklistsPage role="cluster" salons={[salon]} days={{ items: [summary('in_progress')], nextBefore: null }} />)
    await user.click(screen.getByRole('button', { name: /Edappally/ }))
    const drawer = within(await screen.findByRole('dialog'))
    expect(drawer.getByRole('tab', { name: 'Checklists' })).toBeTruthy()
    expect(await drawer.findByText(/Submitted at .* by Anjali/)).toBeTruthy()
    expect(drawer.getByText('Not submitted yet')).toBeTruthy()
  })

  it('the Approval tab: the cluster manager approves when it is their turn, then admin', async () => {
    const user = userEvent.setup()
    const waiting = { ...day([true], 'submitted'), approval: 'waiting_cluster' as const, submittedByName: 'Anjali' }
    api.getDay.mockResolvedValue(waiting)
    api.approveDay.mockResolvedValue({ ...waiting, approval: 'waiting_admin', clusterApprovedAt: '2026-12-03T05:00:00Z', clusterApprovedBy: 'Rahul' })
    render(
      <>
        <ChecklistsPage role="cluster" salons={[salon]} days={{ items: [{ ...summary('submitted'), approval: 'waiting_cluster' }], nextBefore: null }} />
        <Toaster />
      </>,
    )
    expect(screen.getByRole('button', { name: /Edappally/ }).textContent).toContain('Waiting for you to approve')
    await user.click(screen.getByRole('button', { name: /Edappally/ }))
    const drawer = within(await screen.findByRole('dialog'))
    await user.click(drawer.getByRole('tab', { name: 'Approval' }))
    await user.click(await drawer.findByRole('button', { name: 'Approve' }))
    await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Approve' }))
    expect(api.approveDay).toHaveBeenCalledWith('s1', '2026-12-03')
    expect(await drawer.findByText(/Approved by Rahul/)).toBeTruthy()
    expect(drawer.getByText('Waiting for admin.')).toBeTruthy()
    expect(drawer.queryByRole('button', { name: 'Approve' })).toBeNull()
    expect(screen.getByText('Checklist approved')).toBeTruthy()
    expect(screen.getByRole('button', { name: /Edappally/ }).textContent).toContain('You approved · waiting for admin')
  })

  it('the Approval tab: the cluster manager rejects with a note and photos; final', async () => {
    const user = userEvent.setup()
    globalThis.URL.createObjectURL = vi.fn(() => 'blob:photo')
    const waiting = { ...day([true], 'submitted'), approval: 'waiting_cluster' as const, submittedByName: 'Anjali' }
    api.getDay.mockResolvedValue(waiting)
    api.uploadRejectionPhoto.mockResolvedValue({ key: 'records/c1/a.png', name: 'floor.png' })
    api.rejectDay.mockResolvedValue({
      ...waiting,
      approval: 'rejected',
      rejectedAt: '2026-12-03T05:00:00Z',
      rejectedBy: 'Rahul',
      rejectionNote: 'Floor not mopped',
      rejectionPhotos: [{ url: '/api/v1/files/a.png', name: 'floor.png' }],
    })
    render(
      <>
        <ChecklistsPage role="cluster" salons={[salon]} days={{ items: [{ ...summary('submitted'), approval: 'waiting_cluster' }], nextBefore: null }} />
        <Toaster />
      </>,
    )
    await user.click(screen.getByRole('button', { name: /Edappally/ }))
    const drawer = within(await screen.findByRole('dialog'))
    await user.click(drawer.getByRole('tab', { name: 'Approval' }))
    await user.click(await drawer.findByRole('button', { name: 'Reject' }))
    const confirm = drawer.getByRole('button', { name: 'Reject checklist' }) as HTMLButtonElement
    expect(confirm.disabled).toBe(true) // a note is required
    await user.type(drawer.getByLabelText('Why is it rejected?'), 'Floor not mopped')
    await user.upload(drawer.getByLabelText('Add photos'), new File(['x'], 'floor.png', { type: 'image/png' }))
    expect(drawer.getByAltText('floor.png')).toBeTruthy()
    await user.click(confirm)
    expect(api.uploadRejectionPhoto).toHaveBeenCalledTimes(1)
    expect(api.rejectDay).toHaveBeenCalledWith('s1', '2026-12-03', 'Floor not mopped', ['records/c1/a.png'])
    expect(await drawer.findByText(/Rejected by Rahul/)).toBeTruthy()
    expect(drawer.getByText('Floor not mopped')).toBeTruthy()
    expect(drawer.getByRole('list', { name: 'Rejection photos' })).toBeTruthy()
    expect(drawer.queryByRole('button', { name: 'Approve' })).toBeNull()
    expect(drawer.queryByRole('button', { name: 'Reject' })).toBeNull()
    expect(screen.getByText('Checklist rejected')).toBeTruthy()
    expect(screen.getByRole('button', { name: /Edappally/ }).textContent).toContain('Rejected by Rahul')
  })

  it('admin sets deadlines in the editor; approvals must close after checklists', async () => {
    const user = userEvent.setup()
    const todayWeekday = weekdayInKolkata()
    const nextWeekday = (todayWeekday + 1) % 7
    api.listChecklists.mockResolvedValue([])
    api.getDeadlines.mockResolvedValue({ submitBy: null, approveBy: null, exemptDays: [], adminApproval: true, clusterApproval: true })
    api.saveDeadlines.mockResolvedValue({ submitBy: '16:00', approveBy: '18:00', exemptDays: [0] })
    render(<><ChecklistsPage role="admin" salons={[salon]} days={{ items: [], nextBefore: null }} /><Toaster /></>)
    await user.click(screen.getByRole('button', { name: 'Checklist settings' }))
    // The drawer has only the settings: no tabs.
    const drawer = within(await screen.findByRole('dialog'))
    expect(drawer.queryByRole('tab')).toBeNull()
    const todayName = weekdayNames[todayWeekday] ?? 'Sunday'
    const nextName = weekdayNames[nextWeekday] ?? 'Monday'
    expect(drawer.getByRole('checkbox', { name: `${todayName} (today)` }).hasAttribute('disabled')).toBe(true)
    await user.hover(drawer.getByText(`${todayName} (today)`))
    expect((await screen.findByRole('tooltip')).textContent).toBe('Today cannot be an off day.')
    await user.click(await drawer.findByRole('checkbox', { name: nextName }))
    const close = await drawer.findByLabelText('Checklists close at')
    const approve = drawer.getByLabelText('Approvals close at')
    await user.type(close, '18:00')
    await user.type(approve, '16:00')
    expect(drawer.getByRole('alert').textContent).toBe('Approvals must close after the checklists close.')
    await user.clear(close)
    await user.type(close, '16:00')
    await user.clear(approve)
    await user.type(approve, '18:00')
    // One of the two always stays on.
    const byAdmin = drawer.getByRole('switch', { name: 'Admin approval' })
    const byCluster = drawer.getByRole('switch', { name: 'Cluster manager approval' })
    await user.click(byAdmin)
    await user.click(byCluster)
    expect(byCluster.getAttribute('aria-checked')).toBe('true')
    await user.click(byAdmin)
    await user.click(byCluster)
    await user.click(byAdmin)
    expect(byAdmin.getAttribute('aria-checked')).toBe('true')
    await user.click(drawer.getByRole('button', { name: 'Save' }))
    expect(api.saveDeadlines).toHaveBeenCalledWith({ submitBy: '16:00', approveBy: '18:00', exemptDays: [nextWeekday], adminApproval: true, clusterApproval: false })
  })

  it('after the deadline the lists are closed for the salon manager', async () => {
    const user = userEvent.setup()
    render(<ChecklistsPage role="manager" salons={[salon]} today={{ ...day([true, false]), submitBy: '16:00', fillClosed: true, status: 'missed' }} />)
    expect(screen.getByText('Closed at 4:00 pm')).toBeTruthy()
    expect(screen.getByRole('button', { name: /Hygiene/ }).textContent).toContain('Closed, not submitted')
    await user.click(screen.getByRole('button', { name: /Hygiene/ }))
    const drawer = within(await screen.findByRole('dialog'))
    expect(drawer.queryByRole('button', { name: 'Submit' })).toBeNull()
  })

  it('a day off shows an off-day screen instead of lists', () => {
    render(<ChecklistsPage role="manager" salons={[salon]} today={{ ...day([false]), status: 'exempt', fillClosed: true }} />)
    expect(screen.getByText("It's an off day")).toBeTruthy()
    expect(screen.getByText('No checklists today. Enjoy the break.')).toBeTruthy()
    expect(screen.queryByRole('button', { name: /Hygiene/ })).toBeNull()
  })

  it('an off day keeps its card; its drawer shows the off-day picture', async () => {
    const user = userEvent.setup()
    const off = { ...summary('exempt', '2026-12-04'), status: 'exempt' as const }
    api.getDay.mockResolvedValue({ ...day([false]), date: '2026-12-04', status: 'exempt', fillClosed: true })
    render(<ChecklistsPage role="cluster" salons={[salon]} days={{ items: [off], nextBefore: null }} />)
    expect(screen.getByText('Off day', { selector: '.pill' })).toBeTruthy()
    await user.click(screen.getByRole('button', { name: /Edappally/ }))
    const drawer = within(await screen.findByRole('dialog'))
    expect(drawer.getByText("It's an off day")).toBeTruthy()
    expect(drawer.getByText(/No checklists and nothing to approve for Edappally on/)).toBeTruthy()
    expect(drawer.queryByRole('tab')).toBeNull()
    expect(drawer.getByRole('heading', { name: /Edappally · / })).toBeTruthy()
  })

  it('the Approval tab is off until the checklists close', async () => {
    const user = userEvent.setup()
    const waiting = { ...day([true], 'submitted'), approval: 'waiting_cluster' as const, approvalOpen: false, submitBy: '16:00' }
    api.getDay.mockResolvedValue(waiting)
    render(<ChecklistsPage role="cluster" salons={[salon]} days={{ items: [{ ...summary('submitted'), approval: 'waiting_cluster', approvalOpen: false, submitBy: '16:00' }], nextBefore: null }} />)
    expect(screen.getByRole('button', { name: /Edappally/ }).textContent).toContain('Approval opens at 4:00 pm')
    await user.click(screen.getByRole('button', { name: /Edappally/ }))
    const drawer = within(await screen.findByRole('dialog'))
    const tab = drawer.getByRole('tab', { name: 'Approval' })
    expect(tab.getAttribute('aria-disabled') === 'true' || tab.hasAttribute('disabled') || tab.hasAttribute('data-disabled')).toBe(true)
    await user.click(tab)
    expect(drawer.queryByRole('button', { name: 'Approve' })).toBeNull()
  })

  it('says when a salon-less manager has nothing', () => {
    render(<ChecklistsPage role="cluster" salons={[]} />)
    expect(screen.getByRole('heading', { name: 'No salons assigned' })).toBeTruthy()
  })

  it('Load earlier days adds the page before; the end says so', async () => {
    const user = userEvent.setup()
    api.listDayPage.mockResolvedValueOnce({ items: [summary('missed', '2026-11-19')], nextBefore: null })
    render(<ChecklistsPage role="admin" salons={[salon]} days={{ items: [summary('submitted')], nextBefore: '2026-11-20' }} />)
    await openApprovals(user)
    await user.click(screen.getByRole('button', { name: 'Load earlier days' }))
    expect(api.listDayPage).toHaveBeenCalledWith({ salonIds: undefined, before: '2026-11-20' })
    expect(await screen.findByText('Missed', { selector: '.pill' })).toBeTruthy()
    expect(screen.getByText('Submitted', { selector: '.pill' })).toBeTruthy()
    expect(screen.getByText('No earlier days.')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Previous month' })).toBeNull()
  })


})
