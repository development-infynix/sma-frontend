import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import type { SalonSummary } from '@/api/session'
import type { UserRow } from '@/api/users'
import { SettingsPage } from './settings-page'

const users: UserRow[] = [
  { id: 'u_admin', name: 'Head Office Admin', role: 'admin', username: 'admin', email: 'admin@example.com', phone: null, active: true, salons: [] },
]

const salons: SalonSummary[] = [
  { id: 's1', name: 'Edappally', code: 'EDP', location: 'Kochi', managerId: 'm1', clusterId: 'c1', managerName: 'Anjali Krishnan', clusterName: 'Rahul Menon' },
]

describe('SettingsPage', () => {
  it('opens on the Users tab with the users table', () => {
    render(<SettingsPage users={users} salons={salons} />)
    expect(screen.getByRole('tab', { name: 'Users' }).getAttribute('aria-selected')).toBe('true')
    expect(screen.getByRole('table')).toBeTruthy()
    expect(screen.getByText('Head Office Admin')).toBeTruthy()
  })

  it('shows the Create user action on the Users tab only', async () => {
    const user = userEvent.setup()
    render(<SettingsPage users={users} salons={salons} />)
    expect(screen.getByRole('button', { name: 'Create user' })).toBeTruthy()

    await user.click(screen.getByRole('tab', { name: 'Salons' }))
    expect(screen.queryByRole('button', { name: 'Create user' })).toBeNull()
  })

  it('shows the Create salon action on the Salons tab only', async () => {
    const user = userEvent.setup()
    render(<SettingsPage users={users} salons={salons} />)
    expect(screen.queryByRole('button', { name: 'Create salon' })).toBeNull()

    await user.click(screen.getByRole('tab', { name: 'Salons' }))
    const create = screen.getByRole('button', { name: 'Create salon' })
    expect(create).toBeTruthy()
    expect(create.querySelector('img')?.getAttribute('src')).toBe('/store-create.svg')
  })

  it('switches to the Salons tab and lists the salons', async () => {
    const user = userEvent.setup()
    render(<SettingsPage users={users} salons={salons} />)

    await user.click(screen.getByRole('tab', { name: 'Salons' }))

    expect(screen.getByRole('tab', { name: 'Salons' }).getAttribute('aria-selected')).toBe('true')
    expect(screen.getByText('Edappally')).toBeTruthy()
    expect(screen.queryByText('Head Office Admin')).toBeNull()
  })
})
