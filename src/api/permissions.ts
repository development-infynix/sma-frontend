import type { MenuKey, MenuRole } from '@/lib/menus'
import { requestData } from './session'

export type Permissions = Record<MenuRole, MenuKey[]>

/** GET /permissions (admin): the menus each role has (BR-42). */
export function listPermissions(): Promise<Permissions> {
  return requestData<Permissions>('/permissions')
}

/** PUT /permissions/:role (admin): the whole list of menus the role has from now on. */
export function savePermissions(role: MenuRole, menus: MenuKey[]): Promise<MenuKey[]> {
  return requestData<MenuKey[]>(`/permissions/${role}`, { method: 'PUT', body: JSON.stringify({ menus }) })
}
