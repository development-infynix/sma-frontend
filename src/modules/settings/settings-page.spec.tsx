import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import type { UserRow } from '@/api/users'
import { SettingsPage } from './settings-page'

const users: UserRow[] = [
  { id: 'u_admin', name: 'Head Office Admin', role: 'admin', username: 'admin', email: 'admin@example.com', phone: null, active: true, salons: [] },
]

describe('SettingsPage', () => {
  it('opens on the Users tab with the users table', () => {
    render(<SettingsPage users={users} />)
    expect(screen.getByRole('tab', { name: 'Users' }).getAttribute('aria-selected')).toBe('true')
    expect(screen.getByRole('table')).toBeTruthy()
    expect(screen.getByText('Head Office Admin')).toBeTruthy()
  })

  it('switches to an empty Allocations tab', async () => {
    const user = userEvent.setup()
    render(<SettingsPage users={users} />)

    await user.click(screen.getByRole('tab', { name: 'Allocations' }))

    expect(screen.getByRole('tab', { name: 'Allocations' }).getAttribute('aria-selected')).toBe('true')
    expect(screen.queryByRole('table')).toBeNull()
    expect(screen.getByRole('tabpanel').textContent).toBe('')
  })
})
