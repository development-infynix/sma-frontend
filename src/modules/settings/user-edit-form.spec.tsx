import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '@/api/session'
import type { UserRow } from '@/api/users'
import { UserEditForm } from './user-edit-form'

const api = vi.hoisted(() => ({ updateUser: vi.fn(), setUserPassword: vi.fn() }))
vi.mock('@/api/users', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/api/users')>()),
  updateUser: api.updateUser,
  setUserPassword: api.setUserPassword,
}))

afterEach(() => vi.clearAllMocks())

const manager: UserRow = {
  id: 'm6',
  name: 'Sneha Varghese',
  role: 'manager',
  username: 'sneha',
  email: 'sneha@example.com',
  phone: '98950 22006',
  active: true,
  salons: [],
}

const admin: UserRow = {
  id: 'u_admin',
  name: 'Head Office Admin',
  role: 'admin',
  username: 'admin',
  email: 'admin@example.com',
  phone: null,
  active: true,
  salons: [],
}

function setup(user: UserRow) {
  const onSaved = vi.fn()
  const onCancel = vi.fn()
  const userEventSetup = userEvent.setup()
  render(<UserEditForm user={user} onCancel={onCancel} onSaved={onSaved} />)
  return { user: userEventSetup, onSaved, onCancel }
}

describe('UserEditForm', () => {
  it('starts from the user’s current details', () => {
    setup(manager)

    expect((screen.getByLabelText('Full name') as HTMLInputElement).value).toBe('Sneha Varghese')
    expect((screen.getByLabelText('Username') as HTMLInputElement).value).toBe('sneha')
    expect((screen.getByLabelText('Email (optional)') as HTMLInputElement).value).toBe(
      'sneha@example.com',
    )
    expect((screen.getByLabelText('Phone (optional)') as HTMLInputElement).value).toBe('98950 22006')
    expect(screen.getByRole('radio', { name: /Salon manager/ }).getAttribute('aria-checked')).toBe(
      'true',
    )
    // No password field on an edit.
    expect(screen.queryByLabelText('Password')).toBeNull()
  })

  it('saves the changed details and reports the updated user', async () => {
    const updated = { ...manager, name: 'Sneha V.', username: 'sneha.v', phone: null }
    api.updateUser.mockResolvedValue(updated)
    const { user, onSaved } = setup(manager)

    const name = screen.getByLabelText('Full name')
    await user.clear(name)
    await user.type(name, 'Sneha V.')
    const username = screen.getByLabelText('Username')
    await user.clear(username)
    await user.type(username, 'Sneha.V')
    const phone = screen.getByLabelText('Phone (optional)')
    await user.clear(phone)
    await user.click(screen.getByRole('button', { name: 'Save changes' }))

    expect(api.updateUser).toHaveBeenCalledWith('m6', {
      name: 'Sneha V.',
      username: 'sneha.v',
      phone: '',
    })
    expect(onSaved).toHaveBeenCalledWith(updated, { passwordChanged: false })
    expect(api.setUserPassword).not.toHaveBeenCalled()
  })

  it('sends the chosen role', async () => {
    api.updateUser.mockResolvedValue({ ...manager, role: 'cluster' })
    const { user } = setup(manager)

    await user.click(screen.getByRole('radio', { name: /Cluster manager/ }))
    await user.click(screen.getByRole('button', { name: 'Save changes' }))

    expect(api.updateUser).toHaveBeenCalledWith('m6', expect.objectContaining({ role: 'cluster' }))
  })

  describe('staff', () => {
    const salonList = [
      { id: 's1', name: 'Edappally', code: 'EDP', location: 'Kochi', managerId: null, clusterId: null, managerName: null, clusterName: null },
      { id: 's2', name: 'Kakkanad', code: 'KKD', location: 'Kochi', managerId: null, clusterId: null, managerName: null, clusterName: null },
    ]
    const nisha: UserRow = { ...manager, id: 'st1', name: 'Nisha Babu', role: 'staff', salons: [{ id: 's1', name: 'Edappally' }] }

    it('moves them to another salon, sending only that', async () => {
      api.updateUser.mockResolvedValue(nisha)
      const user = userEvent.setup()
      render(<UserEditForm user={nisha} salons={salonList} onCancel={vi.fn()} onSaved={vi.fn()} />)
      expect(screen.getByLabelText('Salon (optional)').textContent).toContain('Edappally')

      await user.click(screen.getByLabelText('Salon (optional)'))
      await user.click(screen.getByRole('option', { name: 'Kakkanad' }))
      await user.click(screen.getByRole('button', { name: 'Save changes' }))
      expect(api.updateUser).toHaveBeenCalledWith('st1', { salonId: 's2' })
    })

    it('sends no salon when staff become a manager', async () => {
      api.updateUser.mockResolvedValue(nisha)
      const user = userEvent.setup()
      render(<UserEditForm user={nisha} salons={salonList} onCancel={vi.fn()} onSaved={vi.fn()} />)
      await user.click(screen.getByRole('radio', { name: /Salon manager/ }))
      expect(screen.queryByLabelText('Salon (optional)')).toBeNull()
      await user.click(screen.getByRole('button', { name: 'Save changes' }))
      expect(api.updateUser).toHaveBeenCalledWith('st1', { role: 'manager' })
    })
  })

  it('shows a taken email under the email field', async () => {
    api.updateUser.mockRejectedValue(
      new ApiError('That email is already in use.', 409, 'CONFLICT', { field: 'email' }),
    )
    const { user, onSaved } = setup(manager)

    await user.click(screen.getByRole('button', { name: 'Save changes' }))

    expect(await screen.findByText('That email is already in use.')).toBeTruthy()
    expect(onSaved).not.toHaveBeenCalled()
  })

  it('shows the one-admin message when the role is refused', async () => {
    api.updateUser.mockRejectedValue(
      new ApiError('There is only one admin account.', 400, 'VALIDATION', {
        message: ['There is only one admin account.'],
      }),
    )
    const { user } = setup(manager)

    await user.click(screen.getByRole('button', { name: 'Save changes' }))

    expect((await screen.findByRole('alert')).textContent).toContain('only one admin account')
  })

  it('locks the role on the admin account', async () => {
    const { user } = setup(admin)

    expect(screen.getByRole('radio', { name: /Admin/ }).getAttribute('aria-checked')).toBe('true')
    for (const label of [/Salon manager/, /Cluster manager/]) {
      const radio = screen.getByRole('radio', { name: label })
      expect(radio.getAttribute('aria-disabled') === 'true' || radio.hasAttribute('disabled')).toBe(
        true,
      )
    }
    await user.click(screen.getByRole('radio', { name: /Salon manager/ }))
    expect(screen.getByRole('radio', { name: /Admin/ }).getAttribute('aria-checked')).toBe('true')
    expect(screen.getByText(/their role cannot change/)).toBeTruthy()
  })

  it('goes back without saving from Cancel', async () => {
    const { user, onCancel } = setup(manager)
    await user.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(onCancel).toHaveBeenCalled()
    expect(api.updateUser).not.toHaveBeenCalled()
  })

  describe('new password', () => {
    it('sets a new password after saving the details, and reports it', async () => {
      api.updateUser.mockResolvedValue(manager)
      api.setUserPassword.mockResolvedValue({ id: 'm6' })
      const { user, onSaved } = setup(manager)

      await user.type(screen.getByLabelText('New password (optional)'), 'Sneha@2026!')
      await user.click(screen.getByRole('button', { name: 'Save changes' }))

      expect(api.updateUser).toHaveBeenCalled()
      expect(api.setUserPassword).toHaveBeenCalledWith('m6', 'Sneha@2026!')
      expect(onSaved).toHaveBeenCalledWith(manager, { passwordChanged: true })
    })

    it('shows the rule checklist while typing and blocks a weak password before any request', async () => {
      const { user, onSaved } = setup(manager)
      expect(screen.queryByRole('list', { name: 'Password rules' })).toBeNull()

      await user.type(screen.getByLabelText('New password (optional)'), 'sneha')
      expect(screen.getByRole('list', { name: 'Password rules' })).toBeTruthy()
      await user.click(screen.getByRole('button', { name: 'Save changes' }))

      expect(screen.getByRole('alert').textContent).toContain('does not meet every rule')
      expect(api.updateUser).not.toHaveBeenCalled()
      expect(api.setUserPassword).not.toHaveBeenCalled()
      expect(onSaved).not.toHaveBeenCalled()
    })

    it('refuses a password longer than bcrypt can use', async () => {
      const { user } = setup(manager)
      await user.click(screen.getByLabelText('New password (optional)'))
      await user.paste('Aa1@' + 'x'.repeat(69))
      await user.click(screen.getByRole('button', { name: 'Save changes' }))
      expect(screen.getByRole('alert').textContent).toContain('72 characters or fewer')
      expect(api.updateUser).not.toHaveBeenCalled()
    })

    it('says the details saved but the password did not, and stays open', async () => {
      api.updateUser.mockResolvedValue(manager)
      api.setUserPassword.mockRejectedValue(new ApiError('Network down.', 0, 'NETWORK'))
      const { user, onSaved } = setup(manager)

      await user.type(screen.getByLabelText('New password (optional)'), 'Sneha@2026!')
      await user.click(screen.getByRole('button', { name: 'Save changes' }))

      expect((await screen.findByRole('alert')).textContent).toBe(
        'Details saved, but the password was not changed. Network down.',
      )
      expect(onSaved).not.toHaveBeenCalled()
    })
  })
})
