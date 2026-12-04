import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Day, DaySummary } from '@/api/checklists'
import { ApiError, type SalonSummary } from '@/api/session'
import { Toaster } from '@/defaultcomponents/toast'
import { ChecklistsPage } from './checklists-page'

const api = vi.hoisted(() => ({
  listDayPage: vi.fn(),
  DAY_PAGE_CARDS: 100,
  getDay: vi.fn(),
  tickItem: vi.fn(),
  tickItems: vi.fn(),
  submitList: vi.fn(),
  listChecklists: vi.fn(),
  editChecklists: { addItem: vi.fn(), deleteItem: vi.fn(), createList: vi.fn(), renameList: vi.fn(), renameItem: vi.fn(), deleteList: vi.fn(), orderLists: vi.fn(), orderItems: vi.fn() },
}))
vi.mock('@/api/checklists', () => api)
afterEach(() => vi.clearAllMocks())

const salon: SalonSummary = { id: 's1', name: 'Edappally', code: 'EDP', location: 'Kochi', managerId: 'm1', clusterId: null, managerName: 'Anjali', clusterName: null }
const day = (checked: boolean[], status: Day['status'] = 'in_progress'): Day => ({
  salonId: 's1', salonName: 'Edappally', date: '2026-12-03', status, managerName: 'Anjali', submittedAt: status === 'submitted' ? '2026-12-03T04:12:00Z' : null,
  submittedByName: status === 'submitted' ? 'Anjali' : null, done: checked.filter(Boolean).length, total: checked.length,
  lists: [{ id: 'l1', name: 'Hygiene', submittedAt: status === 'submitted' ? '2026-12-03T04:12:00Z' : null, submittedByName: status === 'submitted' ? 'Anjali' : null, items: checked.map((c, i) => ({ id: `i${i}`, text: `Item ${i}`, checked: c })) }],
})
const summary = (status: DaySummary['status'], date = '2026-12-03'): DaySummary => ({
  salonId: 's1', salonName: 'Edappally', date, status, managerName: null, submittedAt: null, done: 0, total: 0,
})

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
    expect(screen.getByRole('button', { name: 'Edit checklists' })).toBeTruthy()
  })

  it('admin adds an item in the editor', async () => {
    const user = userEvent.setup()
    api.listChecklists.mockResolvedValue([{ id: 'l1', name: 'Hygiene', items: [{ id: 'a', text: 'Floor cleaned' }] }])
    api.editChecklists.addItem.mockResolvedValue([{ id: 'l1', name: 'Hygiene', items: [{ id: 'a', text: 'Floor cleaned' }, { id: 'b', text: 'Bins emptied' }] }])
    render(<ChecklistsPage role="admin" salons={[salon]} days={{ items: [], nextBefore: null }} />)
    await user.click(screen.getByRole('button', { name: 'Edit checklists' }))
    const drawer = within(await screen.findByRole('dialog'))
    expect(await drawer.findByText('Floor cleaned')).toBeTruthy()
    expect(drawer.getByRole('button', { name: 'Delete "Floor cleaned"' }).hasAttribute('disabled')).toBe(true)
    await user.click(drawer.getByRole('button', { name: /Add item/ }))
    await user.type(drawer.getByRole('textbox', { name: 'New item for Hygiene' }), 'Bins emptied')
    await user.click(drawer.getByRole('button', { name: 'Add' }))
    expect(api.editChecklists.addItem).toHaveBeenCalledWith('l1', 'Bins emptied')
    expect(await drawer.findByText('Bins emptied')).toBeTruthy()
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
    expect(await drawer.findByText(/Submitted at .* by Anjali/)).toBeTruthy()
    expect(drawer.getByText('Not submitted yet')).toBeTruthy()
  })

  it('says when a salon-less manager has nothing', () => {
    render(<ChecklistsPage role="cluster" salons={[]} />)
    expect(screen.getByRole('heading', { name: 'No salons assigned' })).toBeTruthy()
  })

  it('Load earlier days adds the page before; the end says so', async () => {
    const user = userEvent.setup()
    api.listDayPage.mockResolvedValueOnce({ items: [summary('missed', '2026-11-19')], nextBefore: null })
    render(<ChecklistsPage role="admin" salons={[salon]} days={{ items: [summary('submitted')], nextBefore: '2026-11-20' }} />)
    await user.click(screen.getByRole('button', { name: 'Load earlier days' }))
    expect(api.listDayPage).toHaveBeenCalledWith({ salonIds: undefined, before: '2026-11-20' })
    expect(await screen.findByText('Missed', { selector: '.pill' })).toBeTruthy()
    expect(screen.getByText('Submitted', { selector: '.pill' })).toBeTruthy()
    expect(screen.getByText('No earlier days.')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Previous month' })).toBeNull()
  })


})
