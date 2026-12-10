import type { PermissionKey } from '@/lib/menus'

export type Role = 'admin' | 'cluster' | 'manager' | 'staff' | 'hr'

export type Actor = {
  id: string
  name: string
  role: Role
  salonIds: string[]
  clusterSalonIds: string[]
  /** The menus and tabs their role has (BR-42); empty for admin, who has them all. */
  menus: PermissionKey[]
}

export type LoginCredentials = {
  username: string
  password: string
}

/** A salon in the signed-in user's scope, as returned by GET /bootstrap. */
export type SalonSummary = {
  id: string
  name: string
  code: string
  location: string
  managerId: string | null
  clusterId: string | null
  managerName: string | null
  clusterName: string | null
  /** Opening hours, HH:MM; null or missing until set. */
  openTime?: string | null
  closeTime?: string | null
}

export type BootstrapData = {
  user: Actor
  salons: SalonSummary[]
  settings: Record<string, string | number>
  checklists: Record<string, unknown>
  unreadCount: number
}

type ApiEnvelope<T> = { data: T }
type ApiErrorBody = { error?: { code?: string; message?: string; details?: unknown } }

export class ApiError extends Error {
  readonly status: number
  readonly code?: string
  /** The server's error details, e.g. `{ field: 'username' }` on a 409. */
  readonly details?: unknown

  constructor(
    message: string,
    status: number,
    code?: string,
    details?: unknown,
  ) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.details = details
  }
}

/**
 * Backend origin, e.g. https://api.example.com. Built into the bundle at build time.
 * Empty (the local default) means same-origin requests, which the Vite dev server
 * forwards to API_PROXY_TARGET.
 */
export function apiBaseUrl(): string {
  return (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '')
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

export async function requestData<T>(
  path: string,
  init: RequestInit = {},
  redirectOnUnauthorized = true,
): Promise<T> {
  const headers = new Headers(init.headers)
  if (init.body !== undefined && !(init.body instanceof FormData) && !headers.has('content-type')) {
    headers.set('content-type', 'application/json')
  }

  let response: Response
  try {
    response = await fetch(`${apiBaseUrl()}/api/v1${path}`, {
      ...init,
      credentials: 'include',
      headers,
    })
  } catch (error) {
    if (error instanceof Error) {
      throw new ApiError('Unable to connect to the server. Try again shortly.', 0)
    }
    throw error
  }

  const responseText = await response.text()
  let body: unknown
  if (!responseText && response.ok) {
    throw new Error('The server returned an invalid response.')
  }
  if (!responseText && !response.ok) {
    if (response.status === 401 && redirectOnUnauthorized) {
      window.dispatchEvent(new Event('session:unauthorized'))
    }
    throw new ApiError(
      response.status >= 500
        ? 'The server is temporarily unavailable. Try again shortly.'
        : 'The request could not be completed.',
      response.status,
    )
  }
  try {
    body = JSON.parse(responseText)
  } catch {
    if (response.status === 401 && redirectOnUnauthorized) {
      window.dispatchEvent(new Event('session:unauthorized'))
    }
    throw new ApiError(
      response.status >= 500
        ? 'The server is temporarily unavailable. Try again shortly.'
        : 'The server returned an invalid response.',
      response.status,
    )
  }

  if (!response.ok) {
    const errorBody = isRecord(body) ? (body as ApiErrorBody) : undefined
    const error = errorBody?.error
    if (response.status === 401 && redirectOnUnauthorized) {
      window.dispatchEvent(new Event('session:unauthorized'))
    }
    throw new ApiError(
      error?.message ??
        (response.status >= 500
          ? 'The server is temporarily unavailable. Try again shortly.'
          : 'The request could not be completed.'),
      response.status,
      error?.code,
      error?.details,
    )
  }

  if (!isRecord(body) || !('data' in body)) {
    throw new Error('The server returned an invalid response.')
  }
  return (body as ApiEnvelope<T>).data
}

export async function login(credentials: LoginCredentials): Promise<Actor> {
  const result = await requestData<{ user: Actor }>(
    '/auth/login',
    {
      method: 'POST',
      body: JSON.stringify(credentials),
    },
    false,
  )
  return result.user
}

export async function sessionQuery(): Promise<Actor | null> {
  try {
    return await requestData<Actor>('/auth/me', {}, false)
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return null
    throw error
  }
}

export function bootstrapQuery(): Promise<BootstrapData> {
  return requestData<BootstrapData>('/bootstrap')
}

export function logout(): Promise<{ ok: true }> {
  return requestData('/auth/logout', {
    method: 'POST',
    body: JSON.stringify({}),
  })
}

/** The signed-in person changes their own password; their other sessions end. */
export function changeOwnPassword(currentPassword: string, newPassword: string): Promise<{ ok: true }> {
  return requestData('/auth/password', {
    method: 'POST',
    body: JSON.stringify({ currentPassword, newPassword }),
  })
}
