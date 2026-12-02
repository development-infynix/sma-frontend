import type { UserRow } from '@/api/users'

/** The salon this manager would leave by being given `salonId` (BR-02: one salon each). */
export function leavingSalon(user: UserRow, salonId?: string) {
  return user.salons.find((salon) => salon.id !== salonId)
}

/** Only active people can be allocated; the salon's current one stays listed regardless (BR-03). */
function selectable(users: UserRow[], role: UserRow['role'], currentId?: string | null) {
  return users.filter((user) => user.role === role && (user.active || user.id === currentId))
}

function nameOf(user: UserRow) {
  return user.active ? user.name : `${user.name} (deactivated)`
}

/** Salon managers as dropdown options; those running another salon say which. */
export function managerOptions(users: UserRow[], salonId?: string, currentId?: string | null) {
  return selectable(users, 'manager', currentId).map((user) => {
    const old = leavingSalon(user, salonId)
    return { value: user.id, label: old ? `${nameOf(user)} (runs ${old.name})` : nameOf(user) }
  })
}

/** Cluster managers as dropdown options. */
export function clusterOptions(users: UserRow[], currentId?: string | null) {
  return selectable(users, 'cluster', currentId).map((user) => ({ value: user.id, label: nameOf(user) }))
}
