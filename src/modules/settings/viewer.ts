import type { Role } from '@/api/session'

/**
 * Who is looking at the users and salons lists. Admin manages everything; a cluster manager
 * manages the staff of their salons and views the rest; a salon manager manages their own
 * staff (BR-39). The server enforces it; this only decides which controls to show.
 */
export type Viewer = 'admin' | 'cluster' | 'manager'

export function mayManageUser(viewer: Viewer, role: Role): boolean {
  return viewer === 'admin' || role === 'staff'
}

/** Salon managers never choose a salon: their staff are always in their own. */
export function mayChooseSalon(viewer: Viewer): boolean {
  return viewer !== 'manager'
}
