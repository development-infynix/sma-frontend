import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '@/api/session'
import type { LogEntry } from '@/api/settings-log'
import { changeText, groupByDay, logText, logTime } from './log-text'
import { SettingsPage } from './settings-page'
import { StaffPage } from './staff-page'

const api = vi.hoisted(() => ({ listSettingsLog: vi.fn() }))
vi.mock('@/api/settings-log', () => api)
afterEach(() => vi.clearAllMocks())

const base: LogEntry = {
  id: '9', at: '2026-12-02T04:00:00.000Z', action: 'signed_in', actorName: 'Rahul Menon', actorRole: 'cluster',
  subjectName: null, subjectRole: null, fromSalon: null, toSalon: null, changes: [], byMe: false, aboutMe: false,
}
const about = { subjectName: 'Nisha Babu', subjectRole: 'staff' as const }

describe('BR-41 log sentences', () => {
  it.each<[Partial<LogEntry>, string]>([
    [{}, 'Rahul Menon signed in'],
    [{ byMe: true, action: 'signed_out' }, 'You signed out'],
    [{ ...about, action: 'user_created', toSalon: 'Edappally' }, 'Rahul Menon created staff Nisha Babu at Edappally'],
    [{ ...about, action: 'user_edited', byMe: true, aboutMe: true }, 'You edited your own account'],
    [{ ...about, action: 'user_deactivated' }, 'Rahul Menon deactivated Nisha Babu'],
    [{ ...about, action: 'user_deactivated', aboutMe: true }, 'Rahul Menon deactivated your account'],
    [{ ...about, action: 'user_activated', aboutMe: true }, 'Rahul Menon activated your account'],
    [{ ...about, action: 'password_changed' }, 'Rahul Menon changed the password of Nisha Babu'],
    [{ ...about, action: 'password_changed', aboutMe: true }, 'Rahul Menon changed your password'],
    [{ ...about, action: 'salon_assigned', fromSalon: 'A', toSalon: 'B' }, 'Rahul Menon transferred staff Nisha Babu from A to B'],
    [{ ...about, action: 'salon_assigned', toSalon: 'B' }, 'Rahul Menon assigned staff Nisha Babu to B'],
    [{ ...about, action: 'salon_assigned', fromSalon: 'A' }, 'Rahul Menon removed staff Nisha Babu from A'],
    [{ ...about, action: 'salon_assigned', aboutMe: true, fromSalon: 'A', toSalon: 'B' }, 'Rahul Menon transferred you from A to B'],
    [{ ...about, action: 'user_created', aboutMe: true, toSalon: 'B' }, 'Rahul Menon created your account at B'],
    [{ action: 'salon_deleted', subjectName: 'Edappally' }, 'Rahul Menon deleted salon Edappally'],
  ])('%j', (part, text) => {
    expect(logText({ ...base, ...part })).toBe(text)
  })

  it('names changed fields, and their values when the log keeps them', () => {
    expect(changeText({ field: 'phone' })).toBe('Phone changed')
    expect(changeText({ field: 'openTime', from: null, to: '09:30' })).toBe('Opening time: not set → 9:30 am')
    expect(changeText({ field: 'role', from: 'staff', to: 'manager' })).toBe('Role: staff → salon manager')
  })

  it('uses India time for the time and the day', () => {
    expect(logTime('2026-12-02T04:00:00.000Z')).toBe('9:30 am')
    const days = groupByDay([
      { ...base, id: '2', at: '2026-12-01T19:00:00.000Z' }, // 2 Dec, 12:30 am
      { ...base, id: '1', at: '2026-12-01T18:00:00.000Z' }, // 1 Dec, 11:30 pm
    ])
    expect(days.map((group) => group.entries.length)).toEqual([1, 1])
  })
})

describe('BR-41 Logs button and drawer', () => {
  const salons = [{ id: 's1', name: 'Edappally', code: 'EDP', location: 'Kochi', managerId: null, clusterId: null, managerName: null, clusterName: null }]

  it.each(['admin', 'cluster'] as const)('sits right of the create action (%s), on both tabs', async (viewer) => {
    const user = userEvent.setup()
    render(<SettingsPage viewer={viewer} users={[]} salons={salons} />)
    const logs = screen.getByRole('button', { name: 'Logs' })
    const create = screen.getByRole('button', { name: viewer === 'admin' ? 'Create user' : 'Create staff' })
    expect(create.compareDocumentPosition(logs) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    await user.click(screen.getByRole('tab', { name: 'Salons' }))
    expect(screen.getByRole('button', { name: 'Logs' })).toBeTruthy()
    expect(api.listSettingsLog).not.toHaveBeenCalled()
  })

  it('opens the log for a salon manager, loads more, and reloads when reopened', async () => {
    api.listSettingsLog
      .mockResolvedValueOnce({ items: [base], nextBefore: '9' })
      .mockResolvedValueOnce({ items: [{ ...base, id: '8', action: 'signed_out' }], nextBefore: null })
      .mockResolvedValueOnce({ items: [], nextBefore: null })
    const user = userEvent.setup()
    render(<StaffPage staff={[]} salonName="Edappally" />)
    await user.click(screen.getByRole('button', { name: 'Logs' }))
    expect(await screen.findByText('Rahul Menon signed in')).toBeTruthy()

    await user.click(screen.getByRole('button', { name: 'Load more' }))
    expect(await screen.findByText('Rahul Menon signed out')).toBeTruthy()
    expect(screen.getByText('Rahul Menon signed in')).toBeTruthy()
    expect(api.listSettingsLog).toHaveBeenLastCalledWith('9')
    expect(screen.queryByRole('button', { name: 'Load more' })).toBeNull()

    await user.click(screen.getByRole('button', { name: 'Close logs' }))
    await user.click(await screen.findByRole('button', { name: 'Logs' }))
    expect(await screen.findByText('No activity yet.')).toBeTruthy()
  })

  it('says why it failed and tries again', async () => {
    api.listSettingsLog
      .mockRejectedValueOnce(new ApiError('Server is down.', 503))
      .mockResolvedValueOnce({ items: [base], nextBefore: null })
    const user = userEvent.setup()
    render(<StaffPage staff={[]} salonName="Edappally" />)
    await user.click(screen.getByRole('button', { name: 'Logs' }))
    expect((await screen.findByRole('alert')).textContent).toBe('Server is down.')
    expect(screen.queryByText('No activity yet.')).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByText('Rahul Menon signed in')).toBeTruthy()
    expect(screen.queryByRole('alert')).toBeNull()
  })
})
