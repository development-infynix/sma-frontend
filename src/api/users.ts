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

/** GET /users — admin: everyone; cluster manager: their own salon managers. */
export function listUsers(): Promise<UserRow[]> {
  return requestData<UserRow[]>('/users')
}
