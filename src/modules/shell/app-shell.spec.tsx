import { render, screen } from '@testing-library/react'
import { createRouter, RouterProvider } from '@tanstack/react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  ApiError,
  landingRoute,
  type Actor,
  type Role,
} from '@/api/session'
import { routeTree } from '@/routeTree.gen'

const apiMocks = vi.hoisted(() => ({
  sessionQuery: vi.fn(),
  bootstrapQuery: vi.fn(),
}))

const usersApi = vi.hoisted(() => ({ listUsers: vi.fn() }))
vi.mock('@/api/users', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/api/users')>()),
  ...usersApi,
}))

vi.mock('@/api/session', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/api/session')>()
  return { ...actual, ...apiMocks }
})

const expectedNavigation: Record<Role, string[]> = {
  staff: ['Tasks', 'Notifications'],
  manager: [
    'Today',
    'Sales',
    'Notifications',
    'Tasks',
    'Deep clean',
    'Contests',
    'History',
    'Staff',
  ],
  cluster: [
    'Dashboard',
    'Sales',
    'Notifications',
    'Approvals',
    'Tasks',
    'Deep clean',
    'Notices',
    'Records',
    'Contests',
    'Incentives',
    'Salons & Users',
  ],
  admin: [
    'Dashboard',
    'Sales',
    'Approvals',
    'Records',
    'Tasks',
    'Notices',
    'Deep clean',
    'Contests',
    'Incentives',
    'Salons',
    'Checklists',
    'Settings',
  ],
}

function actor(role: Role, salonIds: string[] = ['salon-1']): Actor {
  return {
    id: `${role}-1`,
    name: 'Test User',
    role,
    salonIds,
    clusterSalonIds: role === 'cluster' ? salonIds : [],
  }
}

async function openRole(role: Role, salonIds?: string[]) {
  const currentActor = actor(role, salonIds)
  apiMocks.sessionQuery.mockResolvedValue(currentActor)
  apiMocks.bootstrapQuery.mockResolvedValue({
    user: currentActor,
    salons: [],
    settings: {},
    checklists: {},
    unreadCount: 0,
  })

  const router = createRouter({ routeTree })
  await router.navigate({ to: landingRoute(role) })
  render(<RouterProvider router={router} />)
  return router
}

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
    await router.navigate({ to: '/salons' })
    expect(await screen.findByText('Nisha Babu')).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Salons & Users' })).toBeTruthy()
  })

  it.each(['manager', 'staff'] as const)('sends a %s away from /salons', async (role) => {
    const router = await openRole(role)
    await router.navigate({ to: '/salons' })
    expect(router.state.location.pathname).toBe(landingRoute(role))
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

  it.each(['admin', 'cluster', 'staff'] as const)('sends %s away from /staff', async (role) => {
    const router = await openRole(role)
    await router.navigate({ to: '/staff' })
    expect(router.state.location.pathname).toBe(landingRoute(role))
  })

  it('redirects protected routes without an authenticated actor', async () => {
    apiMocks.sessionQuery.mockResolvedValue(null)
    const router = createRouter({ routeTree })
    await router.navigate({ to: '/today' })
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
