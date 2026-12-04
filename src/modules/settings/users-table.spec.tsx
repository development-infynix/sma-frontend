import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { UserRow } from '@/api/users'
import { UsersTable } from './users-table'

const api = vi.hoisted(() => ({ updateUser: vi.fn(), setUserActive: vi.fn(), setUserPassword: vi.fn() }))
vi.mock('@/api/users', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/api/users')>()),
  updateUser: api.updateUser,
  setUserActive: api.setUserActive,
  setUserPassword: api.setUserPassword,
}))

afterEach(() => vi.clearAllMocks())

const users: UserRow[] = [
  { id: 'u_admin', name: 'Head Office Admin', role: 'admin', username: 'admin', email: 'admin@example.com', phone: null, active: true, salons: [] },
  { id: 'c1', name: 'Rahul Menon', role: 'cluster', username: 'rahul', email: 'rahul@example.com', phone: '98470 11001', active: true,
    salons: [{ id: 's1', name: 'Edappally' }, { id: 's2', name: 'Kakkanad' }] },
  { id: 'm6', name: 'Sneha Varghese', role: 'manager', username: 'sneha', email: null, phone: '98950 22006', active: false, salons: [] },
]

const bodyRows = () => within(screen.getAllByRole('rowgroup')[1]!).getAllByRole('row')

describe('UsersTable', () => {
  it('lists every user with role, username, email, phone and status', () => {
    render(<UsersTable users={users} />)
    const rows = bodyRows()
    expect(rows).toHaveLength(3)

    const rahul = within(rows[1]!)
    expect(rahul.getByText('Cluster manager')).toBeTruthy()
    expect(rahul.getByText('rahul')).toBeTruthy()
    expect(rahul.getByText('rahul@example.com')).toBeTruthy()
    expect(rahul.getByText('98470 11001')).toBeTruthy()
    expect(rahul.queryByText('Edappally, Kakkanad')).toBeNull()
    expect(rahul.getByText('Active')).toBeTruthy()
  })

  it('shows a dash for a missing email or phone, and disabled users in words', () => {
    render(<UsersTable users={users} />)
    const [admin, , sneha] = bodyRows()
    expect(within(admin!).getByText('admin@example.com')).toBeTruthy()
    expect(within(admin!).getByText('—')).toBeTruthy()
    expect(within(sneha!).getByText('—')).toBeTruthy()
    expect(within(sneha!).getByText('Deactivated')).toBeTruthy()
  })

  it('summarises the list in a footer: total, active, disabled', () => {
    render(<UsersTable users={users} />)
    const foot = within(screen.getAllByRole('rowgroup')[2]!)
    expect(foot.getByText('3 users')).toBeTruthy()
    expect(foot.getByText('2 active')).toBeTruthy()
    expect(foot.getByText('1 deactivated')).toBeTruthy()
    expect(foot.queryByText(/not allocated/)).toBeNull()
  })

  it('opens the user details from a row click', async () => {
    const user = userEvent.setup()
    render(<UsersTable users={users} />)
    await user.click(within(bodyRows()[1]!).getByText('98470 11001'))

    const drawer = await screen.findByRole('dialog')
    expect(within(drawer).getByText('Rahul Menon')).toBeTruthy()
    expect(within(drawer).getByText('rahul@example.com')).toBeTruthy()
    expect(within(drawer).getByText('Supervises')).toBeTruthy()
    expect(within(drawer).getByText('Edappally')).toBeTruthy()
    expect(within(drawer).getByText('Kakkanad')).toBeTruthy()
  })

  it('groups the details into titled containers', async () => {
    const user = userEvent.setup()
    render(<UsersTable users={users} />)
    await user.click(within(bodyRows()[1]!).getByText('98470 11001'))

    const drawer = await screen.findByRole('dialog')
    expect(within(drawer).getByRole('region', { name: 'Account' })).toBeTruthy()
    expect(within(drawer).getByRole('region', { name: 'Contact' })).toBeTruthy()
    expect(within(drawer).getByRole('region', { name: 'Access' })).toBeTruthy()
  })

  it('shows Edit and Deactivate in the details footer', async () => {
    const user = userEvent.setup()
    render(<UsersTable users={users} />)
    await user.click(within(bodyRows()[1]!).getByText('98470 11001'))

    const drawer = within(await screen.findByRole('dialog'))
    expect(drawer.getByRole('button', { name: 'Edit' })).toBeTruthy()
    expect(drawer.getByRole('button', { name: 'Deactivate' })).toBeTruthy()
  })

  it('opens the edit form from the footer, prefilled with that user', async () => {
    const user = userEvent.setup()
    render(<UsersTable users={users} />)
    await user.click(within(bodyRows()[1]!).getByText('98470 11001'))
    await user.click(screen.getByRole('button', { name: 'Edit' }))

    expect(await screen.findByRole('heading', { name: 'Edit user' })).toBeTruthy()
    expect((screen.getByLabelText('Full name') as HTMLInputElement).value).toBe('Rahul Menon')
    expect((screen.getByLabelText('Username') as HTMLInputElement).value).toBe('rahul')
  })

  it('opens the edit form in place and returns to the details on Cancel', async () => {
    const user = userEvent.setup()
    render(<UsersTable users={users} />)
    await user.click(within(bodyRows()[1]!).getByText('98470 11001'))
    await user.click(screen.getByRole('button', { name: 'Edit' }))

    // Same drawer, now in edit mode: the detail cards are gone.
    expect(await screen.findByRole('heading', { name: 'Edit user' })).toBeTruthy()
    expect(screen.queryByRole('region', { name: 'Account' })).toBeNull()
    expect(screen.getAllByRole('dialog')).toHaveLength(1)

    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    const drawer = within(screen.getByRole('dialog'))
    expect(drawer.getByRole('heading', { name: 'Rahul Menon' })).toBeTruthy()
    expect(drawer.getByRole('region', { name: 'Account' })).toBeTruthy()
    expect(drawer.getByRole('button', { name: 'Edit' })).toBeTruthy()
  })

  it('shows the saved values after an edit, not the stale row', async () => {
    api.updateUser.mockResolvedValue({ ...users[1]!, name: 'Rahul K Menon', phone: '90000 00000' })
    const onUserUpdated = vi.fn()
    const user = userEvent.setup()
    render(<UsersTable users={users} onUserUpdated={onUserUpdated} />)
    await user.click(within(bodyRows()[1]!).getByText('98470 11001'))
    await user.click(screen.getByRole('button', { name: 'Edit' }))
    await user.click(screen.getByRole('button', { name: 'Save changes' }))

    const drawer = within(screen.getByRole('dialog'))
    expect(await drawer.findByRole('heading', { name: 'Rahul K Menon' })).toBeTruthy()
    expect(drawer.getByText('90000 00000')).toBeTruthy()
    expect(onUserUpdated).toHaveBeenCalled()
  })

  it('opens the details from the keyboard via the name button', async () => {    const user = userEvent.setup()
    render(<UsersTable users={users} />)
    within(bodyRows()[2]!).getByRole('button', { name: 'Sneha Varghese' }).focus()
    await user.keyboard('{Enter}')

    const drawer = await screen.findByRole('dialog')
    expect(within(drawer).getByText('Not allocated to a salon yet.')).toBeTruthy()
    expect(within(drawer).getByText('Deactivated')).toBeTruthy()
  })

  it('confirms in the drawer when a new password was set', async () => {
    api.updateUser.mockResolvedValue(users[1]!)
    api.setUserPassword.mockResolvedValue({ id: 'c1' })
    const user = userEvent.setup()
    render(<UsersTable users={users} />)
    await user.click(within(bodyRows()[1]!).getByText('98470 11001'))
    await user.click(screen.getByRole('button', { name: 'Edit' }))
    await user.type(screen.getByLabelText('New password (optional)'), 'Rahul@2026!')
    await user.click(screen.getByRole('button', { name: 'Save changes' }))

    const status = await within(screen.getByRole('dialog')).findByRole('status')
    expect(status.textContent).toContain('signed out everywhere')
  })

  it('gap 7: a password reset on a deactivated account says they still cannot sign in', async () => {
    const off = { ...users[1]!, active: false }
    api.updateUser.mockResolvedValue(off)
    api.setUserPassword.mockResolvedValue({ id: off.id })
    const user = userEvent.setup()
    render(<UsersTable users={[users[0]!, off, ...users.slice(2)]} />)
    await user.click(within(bodyRows()[1]!).getByText('98470 11001'))
    await user.click(screen.getByRole('button', { name: 'Edit' }))
    expect(screen.getByText(/they cannot sign in until the account is activated again/)).toBeTruthy()
    await user.type(screen.getByLabelText('New password (optional)'), 'Rahul@2026!')
    await user.click(screen.getByRole('button', { name: 'Save changes' }))
    const status = await within(screen.getByRole('dialog')).findByRole('status')
    expect(status.textContent).toContain('once the account is activated')
  })

  it('gap 15: the admin cannot set their own password here, only through Change password', async () => {
    const user = userEvent.setup()
    render(<UsersTable users={users} />)
    await user.click(within(bodyRows()[0]!).getByText('admin@example.com'))
    await user.click(screen.getByRole('button', { name: 'Edit' }))
    expect(screen.queryByLabelText('New password (optional)')).toBeNull()
    expect(screen.getByText(/use Change password at the bottom of the sidebar/)).toBeTruthy()
  })

  it('shows and reloads saved details even when the password step fails', async () => {
    api.updateUser.mockResolvedValue({ ...users[1]!, name: 'Rahul K Menon' })
    api.setUserPassword.mockRejectedValue(new Error('Network down.'))
    const onUserUpdated = vi.fn()
    const user = userEvent.setup()
    render(<UsersTable users={users} onUserUpdated={onUserUpdated} />)
    await user.click(within(bodyRows()[1]!).getByText('98470 11001'))
    await user.click(screen.getByRole('button', { name: 'Edit' }))
    await user.type(screen.getByLabelText('New password (optional)'), 'Rahul@2026!')
    await user.click(screen.getByRole('button', { name: 'Save changes' }))
    await screen.findByText(/Details saved, but/)

    expect(onUserUpdated).toHaveBeenCalledOnce()
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.getByRole('heading', { name: 'Rahul K Menon' })).toBeTruthy()
  })

  it('cannot be closed while a save runs, so it never reopens by itself', async () => {
    let finish!: (saved: UserRow) => void
    api.updateUser.mockReturnValue(new Promise<UserRow>((resolve) => { finish = resolve }))
    const user = userEvent.setup()
    render(<UsersTable users={users} />)
    await user.click(within(bodyRows()[1]!).getByText('98470 11001'))
    await user.click(screen.getByRole('button', { name: 'Edit' }))
    await user.click(screen.getByRole('button', { name: 'Save changes' }))
    await user.keyboard('{Escape}')
    expect(screen.getByRole('heading', { name: 'Edit user' })).toBeTruthy()

    finish(users[1]!)
    expect(await screen.findByRole('heading', { name: 'Rahul Menon' })).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Close details' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('Deactivate asks first, then disables the account and shows it', async () => {
    api.setUserActive.mockResolvedValue({ ...users[1]!, active: false, salons: [] })
    const onUserUpdated = vi.fn()
    const user = userEvent.setup()
    render(<UsersTable users={users} onUserUpdated={onUserUpdated} />)
    await user.click(within(bodyRows()[1]!).getByText('98470 11001'))
    await user.click(screen.getByRole('button', { name: 'Deactivate' }))

    const alert = within(await screen.findByRole('alertdialog', { name: 'Deactivate Rahul Menon?' }))
    expect(alert.getByText(/cannot sign in/)).toBeTruthy()
    await user.click(alert.getByRole('button', { name: 'Deactivate' }))

    expect(api.setUserActive).toHaveBeenCalledWith('c1', false)
    expect(onUserUpdated).toHaveBeenCalled()
    const drawer = within(screen.getByRole('dialog'))
    expect(drawer.getByText('Deactivated')).toBeTruthy()
    expect(drawer.getByRole('button', { name: 'Activate' })).toBeTruthy()
  })

  it('offers Activate for a disabled user', async () => {
    api.setUserActive.mockResolvedValue({ ...users[2]!, active: true })
    const user = userEvent.setup()
    render(<UsersTable users={users} />)
    await user.click(within(bodyRows()[2]!).getByRole('button', { name: 'Sneha Varghese' }))
    await user.click(screen.getByRole('button', { name: 'Activate' }))
    await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Activate' }))
    expect(api.setUserActive).toHaveBeenCalledWith('m6', true)
  })

  it('never offers to deactivate the admin account', async () => {
    const user = userEvent.setup()
    render(<UsersTable users={users} />)
    await user.click(within(bodyRows()[0]!).getByText('admin@example.com'))
    const drawer = within(await screen.findByRole('dialog'))
    expect(drawer.queryByRole('button', { name: 'Deactivate' })).toBeNull()
  })

  it('says so when there are no users', () => {
    render(<UsersTable users={[]} />)
    expect(screen.getByText('No users yet.')).toBeTruthy()
  })
})
