import { afterEach, describe, expect, it, vi } from 'vitest'
import { landingRoute, login, sessionQuery } from './session'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('session API', () => {
  it('lands each role on its intended starting screen', () => {
    expect(landingRoute('admin')).toBe('/dashboard')
    expect(landingRoute('cluster')).toBe('/dashboard')
    expect(landingRoute('manager')).toBe('/today')
  })

  it('sends credentials to the login endpoint and unwraps the actor', async () => {
    const actor = {
      id: 'manager-1',
      name: 'Anjali',
      role: 'manager' as const,
      salonIds: ['salon-1'],
      clusterSalonIds: [],
    }
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ data: { user: actor } }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
    )
    vi.stubGlobal('fetch', fetchMock)

    await expect(
      login({ username: 'anjali', password: 'Anjali@1234' }),
    ).resolves.toEqual(actor)
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/v1/auth/login',
      expect.objectContaining({ credentials: 'include', method: 'POST' }),
    )
  })

  it('prefixes requests with VITE_API_BASE_URL when it is set', async () => {
    vi.stubEnv('VITE_API_BASE_URL', 'https://api.example.com/')
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ data: null }), { status: 200 }),
    )
    vi.stubGlobal('fetch', fetchMock)

    await sessionQuery()
    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.example.com/api/v1/auth/me',
      expect.objectContaining({ credentials: 'include' }),
    )
    vi.unstubAllEnvs()
  })

  it('returns no actor for an expired session without triggering global navigation', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          error: { code: 'UNAUTHORIZED', message: 'Unauthorized' },
        }),
        { status: 401, headers: { 'content-type': 'application/json' } },
      ),
    )
    const unauthorized = vi.fn()
    window.addEventListener('session:unauthorized', unauthorized)
    vi.stubGlobal('fetch', fetchMock)

    await expect(sessionQuery()).resolves.toBeNull()
    expect(unauthorized).not.toHaveBeenCalled()
    window.removeEventListener('session:unauthorized', unauthorized)
  })

  it('preserves API errors for the login form', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            error: { code: 'UNAUTHORIZED', message: 'Username or password is incorrect.' },
          }),
          { status: 401, headers: { 'content-type': 'application/json' } },
        ),
      ),
    )

    await expect(
      login({ username: 'unknown', password: 'wrong' }),
    ).rejects.toMatchObject({
      status: 401,
      code: 'UNAUTHORIZED',
      message: 'Username or password is incorrect.',
    })
  })

  it('reports a readable error when the API proxy returns an empty 502', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response('', { status: 502 })),
    )

    await expect(sessionQuery()).rejects.toMatchObject({
      status: 502,
      message: 'The server is temporarily unavailable. Try again shortly.',
    })
  })
})
