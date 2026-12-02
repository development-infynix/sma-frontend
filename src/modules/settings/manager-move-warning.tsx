import type { UserRow } from '@/api/users'
import { leavingSalon } from './manager-move'

/** Warns, before saving, that choosing this manager leaves their current salon without one. */
export function ManagerMoveWarning({
  users,
  managerId,
  salonId,
}: {
  users: UserRow[]
  managerId: string
  salonId?: string
}) {
  const user = users.find((candidate) => candidate.id === managerId)
  const old = user && leavingSalon(user, salonId)
  if (!user || !old) return null
  return (
    <p className="user-form__warning" role="status">
      {user.name} runs {old.name}. Saving moves them here and leaves {old.name} without a salon manager.
    </p>
  )
}
