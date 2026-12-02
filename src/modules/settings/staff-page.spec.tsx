import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { UserRow } from '@/api/users'
import { StaffPage } from './staff-page'

const api = vi.hoisted(() => ({ createUser: vi.fn(), updateUser: vi.fn(), setUserPassword: vi.fn() }))
vi.mock('@/api/users', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/api/users')>()),
  ...api,
}))
afterEach(() => vi.clearAllMocks())

const nisha: UserRow = { id: 'st1', name: 'Nisha Babu', role: 'staff', username: 'nisha', email: null, phone: null, active: true, salons: [{ id: 's1', name: 'Edappally' }] }

function setup(staff = [nisha]) {
  const onStaffCreated = vi.fn()
  const user = userEvent.setup({ delay: null })
  render(<StaffPage staff={staff} salonName="Edappally" onStaffCreated={onStaffCreated} />)
  return { user, onStaffCreated }
}

describe('BR-39 Staff for a salon manager', () => {
  it('lists their staff under the salon name', () => {
    setup()
    expect(screen.getByText('Edappally')).toBeTruthy()
    expect(screen.getByText('1 staff')).toBeTruthy()
  })

  it('creates staff without choosing a role or salon', async () => {
    api.createUser.mockResolvedValue(nisha)
    const { user, onStaffCreated } = setup([])
    expect(screen.getByText('No staff yet.')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Create staff' }))
    const drawer = within(screen.getByRole('dialog'))
    expect(drawer.queryByRole('radio')).toBeNull()
    expect(drawer.queryByLabelText(/Salon/)).toBeNull()

    await user.type(drawer.getByLabelText('Full name'), 'New Staff')
    await user.type(drawer.getByLabelText('Username'), 'newstaff')
    await user.type(drawer.getByLabelText('Password'), 'Staff@1234')
    await user.click(drawer.getByRole('button', { name: 'Create staff' }))
    expect(api.createUser).toHaveBeenCalledWith({
      name: 'New Staff', role: 'staff', username: 'newstaff', email: undefined, phone: undefined, password: 'Staff@1234',
    })
    expect(onStaffCreated).toHaveBeenCalledWith(nisha)
  })

  it('edits staff and resets their password, without moving them', async () => {
    api.updateUser.mockResolvedValue(nisha)
    api.setUserPassword.mockResolvedValue({ id: 'st1' })
    const { user } = setup()
    await user.click(screen.getByRole('button', { name: 'Nisha Babu' }))
    expect(screen.getByRole('button', { name: 'Deactivate' })).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Edit' }))
    expect(screen.queryByRole('radio')).toBeNull()
    expect(screen.queryByLabelText(/Salon/)).toBeNull()

    await user.type(screen.getByLabelText('New password (optional)'), 'Nisha@2026!')
    await user.click(screen.getByRole('button', { name: 'Save changes' }))
    expect(api.updateUser).toHaveBeenCalledWith('st1', {})
    expect(api.setUserPassword).toHaveBeenCalledWith('st1', 'Nisha@2026!')
  })
})
