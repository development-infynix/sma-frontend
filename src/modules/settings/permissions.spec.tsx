import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '@/api/session'
import type { UserRow } from '@/api/users'
import { changeText } from './log-text'
import { SettingsPage } from './settings-page'

const api = vi.hoisted(() => ({ listPermissions: vi.fn(), savePermissions: vi.fn() }))
vi.mock('@/api/permissions', () => api)
afterEach(() => vi.clearAllMocks())

const person = (id: string, role: UserRow['role']): UserRow => ({
  id, name: id, role, username: id, email: null, phone: null, active: true, salons: [],
})
const loaded = { cluster: ['calendar'], manager: ['sales', 'sales:targets', 'sales:payments', 'reports'], staff: ['reports', 'calendar'], hr: ['leaves'] }

async function openTab() {
  const user = userEvent.setup()
  render(<SettingsPage users={[person('c1', 'cluster'), person('st1', 'staff'), person('st2', 'staff')]} salons={[]} />)
  await user.click(screen.getByRole('tab', { name: 'Permissions' }))
  return user
}
async function openRole(name: RegExp) {
  api.listPermissions.mockResolvedValue(loaded)
  const user = await openTab()
  await user.click(await screen.findByRole('button', { name }))
  return { user, drawer: within(screen.getByRole('dialog')) }
}

describe('BR-42 Permissions tab', () => {
  it('is last in admin Settings, with a card per role', async () => {
    api.listPermissions.mockResolvedValue(loaded)
    await openTab()
    expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual(['Users', 'Salons', 'Permissions'])
    expect((await screen.findByRole('button', { name: /Cluster manager/ })).textContent).toContain('1 cluster manager1 of 7 menus on')
    expect(screen.getByRole('button', { name: /^Salon manager/ }).textContent).toContain('0 salon managers')
    expect(screen.getByRole('button', { name: /^Staff/ }).textContent).toContain('2 staff members')
    expect(screen.queryByRole('button', { name: /Create/ })).toBeNull()
  })

  it.each(['cluster', 'manager'] as const)('is not there for a %s', (viewer) => {
    render(<SettingsPage viewer={viewer} users={[]} salons={[{ id: 's1', name: 'E', code: 'EE', location: 'K', managerId: null, clusterId: null, managerName: null, clusterName: null }]} />)
    expect(screen.queryByRole('tab', { name: 'Permissions' })).toBeNull()
  })

  it('saves the menus turned on and updates the card', async () => {
    api.savePermissions.mockResolvedValue(['sales', 'clients', 'reports'])
    const { user, drawer } = await openRole(/^Salon manager/)
    expect(drawer.getAllByRole('switch')).toHaveLength(13)
    expect(drawer.getByRole('switch', { name: 'Sales & targets' }).getAttribute('aria-checked')).toBe('true')
    expect(drawer.getByRole('switch', { name: 'Targets' }).getAttribute('aria-checked')).toBe('true')
    expect(drawer.getByRole('button', { name: 'Save' }).hasAttribute('disabled')).toBe(true)

    await user.click(drawer.getByRole('switch', { name: 'Clients' }))
    await user.click(drawer.getByRole('button', { name: 'Save' }))
    expect(api.savePermissions).toHaveBeenCalledWith('manager', ['sales', 'clients', 'reports', 'sales:targets', 'sales:payments'])
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(screen.getByRole('button', { name: /^Salon manager/ }).textContent).toContain('3 of 7 menus on')
  })

  it('cannot save with nothing on', async () => {
    const { user, drawer } = await openRole(/^Salon manager/)
    await user.click(drawer.getByRole('switch', { name: 'Reports' }))
    await user.click(drawer.getByRole('switch', { name: 'Sales & targets' }))
    expect(drawer.getByRole('status').textContent).toBe('Leave at least one menu on.')
    expect(drawer.getByRole('button', { name: 'Save' }).hasAttribute('disabled')).toBe(true)
  })

  it('greys out menus not built yet, shown off, and keeps their saved setting', async () => {
    api.listPermissions.mockResolvedValue({ ...loaded, staff: ['contests', 'calendar'] })
    api.savePermissions.mockResolvedValue(['contests', 'clients', 'calendar'])
    const user = await openTab()
    const card = await screen.findByRole('button', { name: /^Staff/ })
    expect(card.textContent).toContain('1 of 7 menus on')
    await user.click(card)
    const drawer = within(screen.getByRole('dialog'))
    for (const name of ['Dashboard', 'Deep clean', 'Contests', 'Incentives']) {
      const unbuilt = drawer.getByRole('switch', { name })
      await user.click(unbuilt)
      expect(unbuilt.getAttribute('aria-checked')).toBe('false')
    }
    expect(drawer.getAllByText('Not available yet.')).toHaveLength(4)
    for (const name of ['Approvals', 'Staff']) expect(drawer.queryByRole('switch', { name })).toBeNull()
    await user.click(drawer.getByRole('switch', { name: 'Tasks & meetings' }))
    expect(drawer.getByRole('status').textContent).toBe('Leave at least one menu on.')
    await user.click(drawer.getByRole('switch', { name: 'Tasks & meetings' }))
    await user.click(drawer.getByRole('switch', { name: 'Clients' }))
    await user.click(drawer.getByRole('button', { name: 'Save' }))
    expect(api.savePermissions).toHaveBeenCalledWith('staff', ['clients', 'calendar', 'contests'])
  })

  it('locks the checklist for staff', async () => {
    const { user, drawer } = await openRole(/^Staff/)
    const locked = drawer.getByRole('switch', { name: 'Checklists' })
    await user.click(locked)
    expect(locked.getAttribute('aria-checked')).toBe('false')
    expect(drawer.getByText('The salon manager fills in the checklist.')).toBeTruthy()
  })

  it('shows a failed save and keeps the choices', async () => {
    api.savePermissions.mockRejectedValue(new ApiError('Server is down.', 503))
    const { user, drawer } = await openRole(/^Staff/)
    await user.click(drawer.getByRole('switch', { name: 'Clients' }))
    await user.click(drawer.getByRole('button', { name: 'Save' }))
    expect((await drawer.findByRole('alert')).textContent).toBe('Server is down.')
    expect(drawer.getByRole('switch', { name: 'Clients' }).getAttribute('aria-checked')).toBe('true')
  })

  it('cancel forgets the choices', async () => {
    const { user, drawer } = await openRole(/^Staff/)
    await user.click(drawer.getByRole('switch', { name: 'Clients' }))
    await user.click(drawer.getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    await user.click(screen.getByRole('button', { name: /^Staff/ }))
    expect(screen.getByRole('switch', { name: 'Clients' }).getAttribute('aria-checked')).toBe('false')
    expect(api.savePermissions).not.toHaveBeenCalled()
  })

  it('says why it could not load, and tries again', async () => {
    api.listPermissions.mockRejectedValueOnce(new ApiError('Server is down.', 503)).mockResolvedValueOnce(loaded)
    const user = await openTab()
    expect((await screen.findByRole('alert')).textContent).toContain('Server is down.')
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('button', { name: /^Staff/ })).toBeTruthy()
  })

  it('names menus in the log', () => {
    expect(changeText({ field: 'menusOn', to: 'contests,reports' })).toBe('Turned on: Contests, Reports')
  })
})
