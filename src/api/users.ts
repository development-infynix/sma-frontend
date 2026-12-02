import { requestData, type Role } from './session'

export type UserRow = {
  id: string
  name: string
  role: Role
  username: string
  email: string | null
  phone: string | null
  active: boolean
  /** Salons they manage (manager), supervise (cluster) or work at (staff). */
  salons: Array<{ id: string; name: string }>
}

export type CreateUserInput = {
  name: string
  role: Role
  username: string
  email?: string
  phone?: string
  /** Staff only. */
  salonId?: string
  password: string
}

/** Every field is optional; a blank email or phone clears it. */
export type UpdateUserInput = {
  name?: string
  role?: Role
  username?: string
  email?: string
  phone?: string
  /** Staff only; null leaves them without a salon. */
  salonId?: string | null
}

/** POST /users (admin). 409 CONFLICT with details.field when the username or email is taken. */
export function createUser(input: CreateUserInput): Promise<UserRow> {
  return requestData<UserRow>('/users', { method: 'POST', body: JSON.stringify(input) })
}

/** PATCH /users/:id (admin). 409 CONFLICT with details.field; 400 with details.field 'role'. */
export function updateUser(id: string, input: UpdateUserInput): Promise<UserRow> {
  return requestData<UserRow>(`/users/${id}`, { method: 'PATCH', body: JSON.stringify(input) })
}

/** GET /users — admin: everyone; cluster manager: their own salon managers. */
export function listUsers(): Promise<UserRow[]> {
  return requestData<UserRow[]>('/users')
}

/**
 * PATCH /users/:id/active (admin). Disabling blocks sign-in and ends their sessions;
 * everything assigned to them stays; the admin account cannot be disabled (400).
 */
export function setUserActive(id: string, active: boolean): Promise<UserRow> {
  return requestData<UserRow>(`/users/${id}/active`, { method: 'PATCH', body: JSON.stringify({ active }) })
}

/**
 * PATCH /users/:id/password (admin). Policy-checked on the server; signs the user out
 * everywhere (the admin keeps their current session when it is their own password).
 */
export function setUserPassword(id: string, password: string): Promise<{ id: string }> {
  return requestData<{ id: string }>(`/users/${id}/password`, {
    method: 'PATCH',
    body: JSON.stringify({ password }),
  })
}
