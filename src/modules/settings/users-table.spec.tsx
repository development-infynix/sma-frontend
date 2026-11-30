import { render, screen, within } from '@testing-library/react'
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

  it('says so when there are no users', () => {
    render(<UsersTable users={[]} />)
    expect(screen.getByText('No users yet.')).toBeTruthy()
  })
})
