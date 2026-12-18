import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Leave } from '@/api/leaves'
import type { Actor, SalonSummary } from '@/api/session'
import type { UserRow } from '@/api/users'
import { indiaMonth, monthLabel } from '@/modules/sales/labels'
import { UsersTable } from '@/modules/settings/users-table'
import { LeavesPage } from './leaves-page'

const api = vi.hoisted(() => ({
  listLeaves: vi.fn(),
  personLeaves: vi.fn(),
  getLeavePolicies: vi.fn(),
  listLeavePeople: vi.fn(),
}))
vi.mock('@/api/leaves', async (importOriginal) => ({ ...(await importOriginal<typeof import('@/api/leaves')>()), ...api }))

const salons: SalonSummary[] = [{ id: 's1', name: 'Edappally' } as SalonSummary, { id: 's2', name: 'Kakkanad' } as SalonSummary]
const actor = (role: Actor['role']): Actor => ({ id: 'me', name: 'Me', role, salonIds: ['s1', 's2'], clusterSalonIds: [], menus: ['leaves'] })

function leave(over: Partial<Leave> = {}): Leave {
  return {
    id: 'l1', person: { id: 'st1', name: 'Nisha', role: 'staff' }, appliedBy: { id: 'm1', name: 'Anjali' }, salon: { id: 's1', name: 'Edappally' },
    type: 'casual', from: '2099-01-02', to: '2099-01-03', half: 'full', days: 2, reason: 'Family function', attachment: null, status: 'pending',
    decidedBy: null, decidedAt: null, decisionNote: null, hrDecidedBy: null, hrDecidedAt: null, hrNote: null, createdAt: '2098-12-20T10:00:00Z',
    waitingForDocument: false, workedOn: null, waitingForWorkedDay: false, attendance: null, attendanceBy: null, attendanceAt: null,
    canMarkAttendance: false, attendanceOpensOn: null, canDecide: false, canCancel: false, ...over,
  }
}

beforeEach(() => {
  localStorage.clear()
  api.listLeaves.mockImplementation(async (filters: { status?: string; from?: string }) => {
    if (filters.status === 'pending') return { items: [], page: 1, total: 3, hasMore: false }
    if (filters.from) return { items: [], page: 1, total: 0, hasMore: false }
    return { items: [leave()], page: 1, total: 1, hasMore: false }
  })
  api.getLeavePolicies.mockResolvedValue(null)
})
afterEach(() => vi.clearAllMocks())

describe('Leaves (the reference board)', () => {
  it('admin: Policies, Salon, then the status filter rightmost; counts and the week; no month, no Staffs tab', async () => {
    render(<LeavesPage actor={actor('admin')} salons={salons} />)
    const bar = document.querySelector('.leaves-bar') as HTMLElement
    const buttons = within(bar).getAllByRole('button').map((b) => b.getAttribute('aria-label'))
    expect(buttons[0]).toBe('Off day policies')
    expect(buttons[1]).toBe('Salon: All salons')
    expect(buttons.at(-1)).toMatch(/^Filter by status/)
    expect(screen.queryByRole('tab', { name: 'Staffs' })).toBeNull()
    expect(within(bar).queryByRole('button', { name: /month/i })).toBeNull()
    const waiting = await screen.findByRole('button', { name: /Waiting for HR/ })
    await waitFor(() => expect(waiting.textContent).toContain('3'))
    expect(screen.getByRole('heading', { name: 'On leave this week' })).toBeTruthy()
    expect(await screen.findByText('Nisha')).toBeTruthy()
    expect(screen.queryByText('Family function')).toBeNull()
    // A tile narrows the list.
    await userEvent.setup().click(waiting)
    await waitFor(() => expect(api.listLeaves).toHaveBeenCalledWith({ status: 'pending', salonId: undefined, page: 1 }))
  })

  it('HR keeps the Staffs tab', () => {
    render(<LeavesPage actor={actor('hr')} salons={salons} />)
    expect(screen.getByRole('tab', { name: 'Off days' })).toBeTruthy()
    expect(screen.getByRole('tab', { name: 'Staffs' })).toBeTruthy()
  })
})

describe('Settings: a user drawer has Details and Off days', () => {
  it('opens Off days on this month, with every month a choice', async () => {
    const user = userEvent.setup()
    api.personLeaves.mockResolvedValue({
      person: { id: 'st1', name: 'Nisha', role: 'staff', active: true, salon: { id: 's1', name: 'Edappally' }, summary: { month: '2099-01', days: 0, waiting: 1, approved: 0, unapproved: 0, total: 1 } },
      items: [leave()], page: 1, total: 1, hasMore: false,
    })
    const users: UserRow[] = [{ id: 'st1', name: 'Nisha', role: 'staff', username: 'nisha', email: null, phone: null, active: true, salons: [{ id: 's1', name: 'Edappally' }] }]
    render(<UsersTable actor={actor('admin')} users={users} />)
    await user.click(screen.getByRole('button', { name: 'Nisha' }))
    const drawer = within(await screen.findByRole('dialog'))
    expect(drawer.getByRole('tab', { name: 'Details', selected: true })).toBeTruthy()
    await user.click(drawer.getByRole('tab', { name: 'Off days' }))
    // The count is behind the info icon, not in the bar.
    await user.click(await drawer.findByRole('button', { name: 'About Nisha' }))
    expect((await screen.findByText(`Off days in ${monthLabel(indiaMonth())}`)).parentElement!.textContent).toMatch(/1$/)
    expect(drawer.queryByText('1 off day')).toBeNull()
    await user.keyboard('{Escape}')
    expect(api.personLeaves).toHaveBeenCalledWith('st1', 1, indiaMonth())
    // Every month, from the server.
    await user.click(drawer.getByRole('combobox', { name: /^Month: / }))
    await user.click(await screen.findByRole('option', { name: 'All months' }))
    await waitFor(() => expect(api.personLeaves).toHaveBeenLastCalledWith('st1', 1, null))
  })
})
