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

vi.mock('@/api/session', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/api/session')>()
  return { ...actual, ...apiMocks }
})

const expectedNavigation: Record<Role, string[]> = {
  manager: [
    'Today',
    'Sales',
    'Notifications',
    'Tasks',
    'Deep clean',
    'Contests',
    'History',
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
    'Salons',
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
    'People',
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
  it.each(['manager', 'cluster', 'admin'] as const)(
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

  it('shows the empty allocation state for an unallocated manager', async () => {
    await openRole('manager', [])
    expect(screen.getByRole('heading', { name: 'No salon allocated' })).toBeTruthy()
    expect(
      screen.getByText('You are not allocated to a salon yet. Ask your admin.'),
    ).toBeTruthy()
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
