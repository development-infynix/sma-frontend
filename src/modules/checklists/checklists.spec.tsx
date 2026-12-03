import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Day, DaySummary } from '@/api/checklists'
import { ApiError, type SalonSummary } from '@/api/session'
import { Toaster } from '@/defaultcomponents/toast'
import { ChecklistsPage } from './checklists-page'

const api = vi.hoisted(() => ({
  listDays: vi.fn(),
  getDay: vi.fn(),
  tickItem: vi.fn(),
  tickItems: vi.fn(),
  submitDay: vi.fn(),
  listChecklists: vi.fn(),
  editChecklists: { addItem: vi.fn(), deleteItem: vi.fn(), createList: vi.fn(), renameList: vi.fn(), renameItem: vi.fn(), deleteList: vi.fn(), orderLists: vi.fn(), orderItems: vi.fn() },
}))
vi.mock('@/api/checklists', () => api)
afterEach(() => vi.clearAllMocks())

const salon: SalonSummary = { id: 's1', name: 'Edappally', code: 'EDP', location: 'Kochi', managerId: 'm1', clusterId: null, managerName: 'Anjali', clusterName: null }
const day = (checked: boolean[], status: Day['status'] = 'in_progress'): Day => ({
  salonId: 's1', salonName: 'Edappally', date: '2026-12-03', status, managerName: 'Anjali', submittedAt: status === 'submitted' ? '2026-12-03T04:12:00Z' : null,
  submittedByName: status === 'submitted' ? 'Anjali' : null, done: checked.filter(Boolean).length, total: checked.length,
  lists: [{ id: 'l1', name: 'Hygiene', items: checked.map((c, i) => ({ id: `i${i}`, text: `Item ${i}`, checked: c })) }],
})
const summary = (status: DaySummary['status'], date = '2026-12-03'): DaySummary => ({
  salonId: 's1', salonName: 'Edappally', date, status, managerName: null, submittedAt: null, done: 0, total: 0,
})

describe('salon manager', () => {
  it('a card per list opens a drawer; Save sends the ticks; then submit', async () => {
    const user = userEvent.setup()
    api.tickItems.mockResolvedValue(day([true, true]))
    api.submitDay.mockResolvedValue(day([true, true], 'submitted'))
    render(
      <>
        <ChecklistsPage role="manager" salons={[salon]} today={day([true, false])} />
        <Toaster />
      </>,
    )

    const submit = screen.getByRole('button', { name: 'Submit checklist' })
    expect(submit.hasAttribute('disabled')).toBe(true)
    const card = screen.getByRole('button', { name: /Hygiene/ })
    expect(card.textContent).toContain('1 of 2 ticked')
    await user.click(card)
    const drawer = within(await screen.findByRole('dialog'))
    expect(drawer.getByRole('button', { name: 'Save' }).hasAttribute('disabled')).toBe(true)
    await user.click(drawer.getByRole('checkbox', { name: 'Item 1' }))
    await user.click(drawer.getByRole('button', { name: 'Save' }))
    expect(api.tickItems).toHaveBeenCalledWith('s1', '2026-12-03', [{ id: 'i1', checked: true }])
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(screen.getByRole('button', { name: /Hygiene/ }).textContent).toContain('All ticked')

    await user.click(submit)
    await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Submit' }))
    expect(await screen.findByText('Checklist submitted')).toBeTruthy()
    expect(screen.getByText(/Submitted at .* by Anjali\. It can no longer be changed\./)).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Submit checklist' })).toBeNull()
  })

  it('a failed save keeps the drawer and the ticks; cancel forgets them', async () => {
    const user = userEvent.setup()
    api.tickItems.mockRejectedValue(new ApiError("Only today's checklist can be changed.", 409))
    render(<ChecklistsPage role="manager" salons={[salon]} today={day([false, false])} />)
    await user.click(screen.getByRole('button', { name: /Hygiene/ }))
    let drawer = within(await screen.findByRole('dialog'))
    await user.click(drawer.getByRole('checkbox', { name: 'Tick all' }))
    expect(drawer.getByRole('checkbox', { name: 'Item 1' }).getAttribute('aria-checked')).toBe('true')
    await user.click(drawer.getByRole('button', { name: 'Save' }))
    expect((await drawer.findByRole('alert')).textContent).toBe("Only today's checklist can be changed.")
    expect(drawer.getByRole('checkbox', { name: 'Item 0' }).getAttribute('aria-checked')).toBe('true')
    await user.click(drawer.getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    await user.click(screen.getByRole('button', { name: /Hygiene/ }))
    drawer = within(await screen.findByRole('dialog'))
    expect(drawer.getByRole('checkbox', { name: 'Item 0' }).getAttribute('aria-checked')).toBe('false')
  })

  it('past days load only when opened', async () => {
    const user = userEvent.setup()
    api.listDays.mockResolvedValue([summary('missed', '2026-12-02')])
    render(<ChecklistsPage role="manager" salons={[salon]} today={day([false])} />)
    expect(api.listDays).not.toHaveBeenCalled()
    await user.click(screen.getByRole('tab', { name: 'Past days' }))
    expect(await screen.findByText('Missed')).toBeTruthy()
    expect(api.listDays).toHaveBeenCalledWith(expect.objectContaining({ month: expect.any(String) }))
    expect(screen.getByRole('button', { name: /^Days: / })).toBeTruthy()
    expect(screen.queryByRole('columnheader', { name: 'Salon' })).toBeNull()
  })
})

describe('cluster manager and admin', () => {
  it('lists salon days; only admin can edit the lists', async () => {
    const days = [summary('submitted'), summary('missed', '2026-12-02')]
    const { unmount } = render(<ChecklistsPage role="cluster" salons={[salon]} days={days} />)
    expect(screen.getByText('Submitted', { selector: '.pill' })).toBeTruthy()
    expect(screen.getByText('2 salon days')).toBeTruthy()
    expect(screen.queryByText(/submitted$/)).toBeNull()
    expect(screen.queryByRole('button', { name: 'Edit checklists' })).toBeNull()
    expect(screen.getByRole('button', { name: /^Days: / })).toBeTruthy()
    expect(api.listDays).not.toHaveBeenCalled()
    unmount()

    render(<ChecklistsPage role="admin" salons={[salon]} days={days} />)
    expect(screen.getByRole('button', { name: 'Edit checklists' })).toBeTruthy()
  })

  it('admin adds an item in the editor', async () => {
    const user = userEvent.setup()
    api.listChecklists.mockResolvedValue([{ id: 'l1', name: 'Hygiene', items: [{ id: 'a', text: 'Floor cleaned' }] }])
    api.editChecklists.addItem.mockResolvedValue([{ id: 'l1', name: 'Hygiene', items: [{ id: 'a', text: 'Floor cleaned' }, { id: 'b', text: 'Bins emptied' }] }])
    render(<ChecklistsPage role="admin" salons={[salon]} days={[]} />)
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
    api.listDays.mockResolvedValue([summary('submitted')])
    render(<ChecklistsPage role="cluster" salons={[salon, other]} days={[summary('submitted')]} />)
    const trigger = screen.getByRole('combobox', { name: 'Salons (2) chosen' })
    expect(trigger.textContent).toBe('Salons (2)')
    await user.click(trigger)
    await user.click(await screen.findByRole('option', { name: 'Kakkanad' }))
    await waitFor(() => expect(api.listDays).toHaveBeenCalledWith(expect.objectContaining({ salonIds: ['s1'] })))
    expect(screen.getByRole('combobox', { name: 'Salons (1) chosen' })).toBeTruthy()
  })

  it('says when a salon-less manager has nothing', () => {
    render(<ChecklistsPage role="cluster" salons={[]} />)
    expect(screen.getByRole('heading', { name: 'No salons assigned' })).toBeTruthy()
  })

  it('pages by month in the footer; next is off on this month', async () => {
    const user = userEvent.setup()
    api.listDays.mockResolvedValue([summary('missed', '2026-11-30')])
    render(<ChecklistsPage role="admin" salons={[salon]} days={[summary('submitted')]} />)
    expect(screen.getByRole('button', { name: 'Next month' }).hasAttribute('disabled')).toBe(true)
    await user.click(screen.getByRole('button', { name: 'Previous month' }))
    await waitFor(() => expect(api.listDays).toHaveBeenCalledWith(expect.objectContaining({ month: expect.any(String), from: undefined, to: undefined })))
    expect(await screen.findByText('Missed', { selector: '.pill' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Next month' }).hasAttribute('disabled')).toBe(false)
  })
})
