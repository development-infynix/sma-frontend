import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import type { UserRow } from '@/api/users'
import { UsersTable } from './users-table'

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
    expect(within(sneha!).getByText('Disabled')).toBeTruthy()
  })

  it('summarises the list in a footer: total, active, disabled', () => {
    render(<UsersTable users={users} />)
    const foot = within(screen.getAllByRole('rowgroup')[2]!)
    expect(foot.getByText('3 users')).toBeTruthy()
    expect(foot.getByText('2 active')).toBeTruthy()
    expect(foot.getByText('1 disabled')).toBeTruthy()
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

  it('opens the details from the keyboard via the name button', async () => {
    const user = userEvent.setup()
    render(<UsersTable users={users} />)
    within(bodyRows()[2]!).getByRole('button', { name: 'Sneha Varghese' }).focus()
    await user.keyboard('{Enter}')

    const drawer = await screen.findByRole('dialog')
    expect(within(drawer).getByText('Not allocated to a salon yet.')).toBeTruthy()
    expect(within(drawer).getByText('Disabled')).toBeTruthy()
  })

  it('says so when there are no users', () => {
    render(<UsersTable users={[]} />)
    expect(screen.getByText('No users yet.')).toBeTruthy()
  })
})
