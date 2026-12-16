import type { MenuRole, PermissionKey } from '@/lib/menus'
import { requestData } from './session'

export type Permissions = Record<MenuRole, PermissionKey[]>

/** GET /permissions (admin): the menus and tabs each role has (BR-42). */
export function listPermissions(): Promise<Permissions> {
  return requestData<Permissions>('/permissions')
}

/** PUT /permissions/:role (admin): the whole list of menus and tabs the role has from now on, Notices included. */
export function savePermissions(role: MenuRole, menus: PermissionKey[]): Promise<PermissionKey[]> {
  return requestData<PermissionKey[]>(`/permissions/${role}`, { method: 'PUT', body: JSON.stringify({ menus, withNotices: true }) })
}
