import { requestData, type Role } from './session'

export type UserRow = {
  id: string
  name: string
  role: Role
  username: string
  email: string | null
  phone: string | null
  active: boolean
  /** Salons they manage (manager) or supervise (cluster). */
  salons: Array<{ id: string; name: string }>
}

export type CreateUserInput = {
  name: string
  role: Role
  username: string
  email?: string
  phone?: string
  password: string
}

/** POST /users (admin). 409 CONFLICT with details.field when the username or email is taken. */
export function createUser(input: CreateUserInput): Promise<UserRow> {
  return requestData<UserRow>('/users', { method: 'POST', body: JSON.stringify(input) })
}

/** GET /users — admin: everyone; cluster manager: their own salon managers. */
export function listUsers(): Promise<UserRow[]> {
  return requestData<UserRow[]>('/users')
}
