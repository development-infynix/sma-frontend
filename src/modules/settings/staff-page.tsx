import { useState } from 'react'
import { Button } from '@ui-sdk/react/button'
import { FaUserPlus } from 'react-icons/fa'
import type { UserRow } from '@/api/users'
import { CreateUserDrawer } from './create-user-drawer'
import { LogButton } from './log-button'
import type { Actor } from '@/api/session'
import { UsersTable } from './users-table'

type StaffPageProps = {
  /** The signed-in salon manager: a staff member's drawer shows their off days. */
  actor?: Actor
  staff: UserRow[]
  /** What the list covers: the manager's salon. */
  salonName: string
  onStaffCreated?: (user: UserRow) => void
  onStaffUpdated?: (user: UserRow) => void
}

/** A manager's own staff: create, edit, deactivate, reset password (BR-39). */
export function StaffPage({ actor, staff, salonName, onStaffCreated, onStaffUpdated }: StaffPageProps) {
  const [creating, setCreating] = useState(false)

  return (
    <section className="settings-tabs" aria-label="Staff">
      <div className="settings-tabs__bar">
        <p className="muted">{salonName}</p>
        <div className="settings-tabs__actions">
          <Button
            className="btn settings-tabs__action"
            data-variant="primary"
            aria-label="Create staff"
            title="Create staff"
            onClick={() => setCreating(true)}
          >
            <FaUserPlus aria-hidden="true" size={16} />
            <span className="settings-tabs__action-label">Create staff</span>
          </Button>
          <LogButton />
        </div>
      </div>
      <UsersTable actor={actor} viewer="manager" staffOnly users={staff} salons={[]} onUserUpdated={onStaffUpdated} />
      <CreateUserDrawer
        viewer="manager"
        salons={[]}
        open={creating}
        onOpenChange={setCreating}
        onCreated={(user) => {
          setCreating(false)
          onStaffCreated?.(user)
        }}
      />
    </section>
  )
}
