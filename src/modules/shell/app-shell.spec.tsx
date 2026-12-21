import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createRouter, RouterProvider } from '@tanstack/react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { clearAuthContext } from '@/api/auth-context'
import {
  ApiError,
  type Actor,
  type Role,
} from '@/api/session'
import { landingRoute, type MenuKey } from '@/lib/menus'
import { routeTree } from '@/routeTree.gen'

const apiMocks = vi.hoisted(() => ({
  sessionQuery: vi.fn(),
  bootstrapQuery: vi.fn(),
  logout: vi.fn(),
}))

const usersApi = vi.hoisted(() => ({ listUsers: vi.fn() }))
vi.mock('@/api/users', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/api/users')>()),
  ...usersApi,
}))

// The dashboard has its own tests; here it only has to open.
vi.mock('@/api/dashboard', () => ({ getDashboard: () => new Promise(() => {}), getSalonDashboard: () => new Promise(() => {}), getMyDashboard: () => new Promise(() => {}) }))

vi.mock('@/api/session', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/api/session')>()
  return { ...actual, ...apiMocks }
})

const expectedNavigation: Record<Role, string[]> = {
  hr: ['Leaves'],
  staff: ['Dashboard', 'Tasks & meetings', 'Rewards'],
  manager: [
    'Dashboard',
    'Sales & targets',
    'Tasks & meetings',
    'Deep clean',
    'Contests',
    'Rewards',
    'Staff',
  ],
  cluster: [
    'Dashboard',
    'Sales & targets',
    'Tasks & meetings',
    'Deep clean',
    'Contests',
    'Rewards',
    'Salons & Staffs',
  ],
  admin: [
    'Dashboard',
    'Sales & targets',
    'Clients',
    'Tasks & meetings',
    'Notices',
    'Checklists',
    'Deep clean',
    'Contests',
    'Reports',
    'Leaves',
    'Rewards',
    'Settings',
  ],
}

const defaultMenus: Record<Role, MenuKey[]> = {
  admin: [],
  hr: ['leaves'],
  staff: ['calendar'],
  manager: ['sales', 'calendar', 'deepclean', 'contests'],
  cluster: ['sales', 'calendar', 'deepclean', 'contests'],
}

function actor(role: Role, salonIds: string[] = ['salon-1'], menus = defaultMenus[role]): Actor {
  return {
    id: `${role}-1`,
    name: 'Test User',
    role,
    salonIds,
    clusterSalonIds: role === 'cluster' ? salonIds : [],
    // Sales shows only with one of its tabs (sales-module.md §2.4); grant both with the menu.
    menus: menus.includes('sales') ? [...menus, 'sales:targets', 'sales:payments'] : menus,
  }
}

async function openRole(role: Role, salonIds?: string[], menus?: MenuKey[]) {
  const currentActor = actor(role, salonIds, menus)
  apiMocks.sessionQuery.mockResolvedValue(currentActor)
  apiMocks.bootstrapQuery.mockResolvedValue({
    user: currentActor,
    salons: [],
    settings: {},
    checklists: {},
    unreadCount: 0,
  })

  const router = createRouter({ routeTree })
  await router.navigate({ to: landingRoute(currentActor) })
  render(<RouterProvider router={router} />)
  return router
}

// The signed-in context is cached per tab; each test signs in afresh.
beforeEach(() => clearAuthContext())

afterEach(() => {
  vi.clearAllMocks()
})

describe('authenticated routes', () => {
  it.each(['staff', 'manager', 'cluster', 'admin'] as const)(
    'shows only the %s navigation',
    async (role) => {
      await openRole(role)
      const nav = screen.getByRole('navigation', { name: 'Primary navigation' })
      const links = Array.from(nav.querySelectorAll('a')).map((link) =>
        link.textContent?.trim(),
      )
      expect(links).toEqual(expectedNavigation[role])
    },
  )

  it.each(['manager', 'staff'] as const)('shows the empty allocation state for an unallocated %s', async (role) => {
    await openRole(role, [])
    expect(screen.getByRole('heading', { name: 'No salon allocated' })).toBeTruthy()
    expect(
      screen.getByText('You are not allocated to a salon yet. Ask your admin.'),
    ).toBeTruthy()
  })

  it('gives a cluster manager their salons and users, without admin controls', async () => {
    usersApi.listUsers.mockResolvedValue([
      { id: 'st1', name: 'Nisha Babu', role: 'staff', username: 'nisha', email: null, phone: null, active: true, salons: [] },
    ])
    const router = await openRole('cluster')
    apiMocks.bootstrapQuery.mockResolvedValue({
      user: actor('cluster'),
      salons: [{ id: 's1', name: 'Edappally', code: 'EDP', location: 'Kochi', managerId: null, clusterId: 'cluster-1', managerName: null, clusterName: 'Test User' }],
      settings: {},
      checklists: {},
      unreadCount: 0,
    })
    await router.navigate({ to: '/settings' })
    expect(await screen.findByText('Nisha Babu')).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Salons & Staffs' })).toBeTruthy()
  })

  it.each(['manager', 'staff'] as const)('sends a %s away from /salons', async (role) => {
    const router = await openRole(role)
    await router.navigate({ to: '/salons' })
    expect(router.state.location.pathname).toBe(landingRoute(actor(role)))
    expect(usersApi.listUsers).not.toHaveBeenCalled()
  })

  it('gives a salon manager their staff', async () => {
    usersApi.listUsers.mockResolvedValue([
      { id: 'st1', name: 'Nisha Babu', role: 'staff', username: 'nisha', email: null, phone: null, active: true, salons: [] },
    ])
    const router = await openRole('manager')
    await router.navigate({ to: '/staff' })
    expect(await screen.findByText('Nisha Babu')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Create staff' })).toBeTruthy()
  })

  it.each(['admin', 'cluster', 'manager', 'staff'] as const)('sends a %s from the old /staff to their Settings screen', async (role) => {
    const router = await openRole(role)
    await router.navigate({ to: '/staff' })
    expect(router.state.location.pathname).toBe(role === 'staff' ? landingRoute(actor(role)) : '/settings')
  })

  it('shows only the menus turned on, and sends other screens away', async () => {
    const router = await openRole('manager', ['salon-1'], ['sales'])
    expect(router.state.location.pathname).toBe('/dashboard')
    const links = Array.from(screen.getByRole('navigation', { name: 'Primary navigation' }).querySelectorAll('a'))
    expect(links.map((link) => link.textContent)).toEqual(['Dashboard', 'Sales & targets', 'Rewards', 'Staff'])
    for (const to of ['/calendar', '/contests'] as const) {
      await router.navigate({ to })
      expect(router.state.location.pathname).toBe('/dashboard')
    }
  })

  it('a menu turned off while signed in is gone on the next screen', async () => {
    const router = await openRole('manager')
    apiMocks.sessionQuery.mockResolvedValue(actor('manager', ['salon-1'], ['calendar']))
    await router.navigate({ to: '/sales' })
    // The cached context opens /sales; the background check finds the menu gone and moves them on.
    await waitFor(() => expect(router.state.location.pathname).toBe('/dashboard'))
  })

  it('says so when no menu is on', async () => {
    await openRole('staff', ['salon-1'], [])
    expect(screen.getByRole('heading', { name: 'No menus' })).toBeTruthy()
  })

  it.each([
    ['manager', '/settings', 'Create staff'],
    ['cluster', '/settings', 'Create staff'],
  ] as const)('gives a %s %s whatever menus they have', async (role, to, action) => {
    usersApi.listUsers.mockResolvedValue([
      { id: 'st1', name: 'Nisha Babu', role: 'staff', username: 'nisha', email: null, phone: null, active: true, salons: [] },
    ])
    const router = await openRole(role, ['salon-1'], ['calendar'])
    apiMocks.bootstrapQuery.mockResolvedValue({
      user: actor(role), settings: {}, checklists: {}, unreadCount: 0,
      salons: [{ id: 's1', name: 'Edappally', code: 'EDP', location: 'Kochi', managerId: null, clusterId: null, managerName: null, clusterName: null }],
    })
    await router.navigate({ to })
    expect(await screen.findByText('Nisha Babu')).toBeTruthy()
    expect(screen.getByRole('button', { name: action })).toBeTruthy()
    expect(screen.queryByRole('tab', { name: 'Permissions' })).toBeNull()
  })

  it.each(['staff', 'manager', 'cluster', 'admin'] as const)('lets a %s change their own password', async (role) => {
    await openRole(role)
    await userEvent.setup().click(screen.getByRole('button', { name: 'Change password' }))
    expect(screen.getByRole('dialog', { name: 'Change password' })).toBeTruthy()
  })

  it('names a collapsed-rail icon in a tooltip, and drops the tips once expanded', async () => {
    const user = userEvent.setup()
    await openRole('manager')
    await user.click(screen.getByRole('button', { name: 'Collapse sidebar' }))
    const rail = screen.getByRole('navigation', { name: 'Primary navigation' })

    await user.hover(within(rail).getByRole('link', { name: 'Sales & targets' }))
    expect((await screen.findByRole('tooltip')).textContent).toBe('Sales & targets')

    await user.click(screen.getByRole('button', { name: 'Expand sidebar' }))
    await waitFor(() => expect(screen.queryByRole('tooltip')).toBeNull())
  })

  it('asks before signing out, and Cancel keeps the session', async () => {
    const user = userEvent.setup()
    const router = await openRole('manager')
    await user.click(screen.getByRole('button', { name: 'Sign out' }))
    const alert = within(screen.getByRole('alertdialog', { name: 'Sign out?' }))
    expect(apiMocks.logout).not.toHaveBeenCalled()
    await user.click(alert.getByRole('button', { name: 'Cancel' }))
    expect(apiMocks.logout).not.toHaveBeenCalled()
    expect(router.state.location.pathname).toBe('/dashboard')
  })

  it('shows a failed sign-out in the confirmation, then signs out', async () => {
    apiMocks.logout.mockRejectedValueOnce(new ApiError('Server is down.', 503)).mockResolvedValueOnce({ ok: true })
    const user = userEvent.setup()
    const router = await openRole('manager')
    await user.click(screen.getByRole('button', { name: 'Sign out' }))
    const alert = within(screen.getByRole('alertdialog'))
    await user.click(alert.getByRole('button', { name: 'Sign out' }))
    expect((await alert.findByRole('alert')).textContent).toBe('Server is down.')
    expect(router.state.location.pathname).toBe('/dashboard')

    apiMocks.sessionQuery.mockResolvedValue(null)
    await user.click(alert.getByRole('button', { name: 'Sign out' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/login'))
    expect(apiMocks.logout).toHaveBeenCalledTimes(2)
  })

  it('redirects protected routes without an authenticated actor', async () => {
    apiMocks.sessionQuery.mockResolvedValue(null)
    const router = createRouter({ routeTree })
    await router.navigate({ to: '/sales' })
    expect(router.state.location.pathname).toBe('/login')
  })

  it('keeps the login screen available while the API is unavailable', async () => {
    apiMocks.sessionQuery.mockRejectedValue(
      new ApiError('The server is temporarily unavailable.', 502),
    )
    const router = createRouter({ routeTree })
    await router.navigate({ to: '/login' })
    render(<RouterProvider router={router} />)

    expect(screen.getByRole('heading', { name: 'Sign in' })).toBeTruthy()
  })
})
