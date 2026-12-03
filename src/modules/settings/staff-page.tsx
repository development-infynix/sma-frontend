import { useState } from 'react'
import { Button } from '@ui-sdk/react/button'
import { FaUserPlus } from 'react-icons/fa'
import type { SalonSummary } from '@/api/session'
import type { UserRow } from '@/api/users'
import { CreateUserDrawer } from './create-user-drawer'
import { NoSalons } from './no-salons'
import { LogButton } from './log-button'
import { UsersTable } from './users-table'

type StaffPageProps = {
  viewer?: 'cluster' | 'manager'
  /** For a cluster manager's salon choice. */
  salons?: SalonSummary[]
  staff: UserRow[]
  /** What the list covers: the manager's salon. */
  salonName: string
  onStaffCreated?: (user: UserRow) => void
  onStaffUpdated?: (user: UserRow) => void
}

/** A manager's own staff: create, edit, deactivate, reset password (BR-39). */
export function StaffPage({ viewer = 'manager', salons = [], staff, salonName, onStaffCreated, onStaffUpdated }: StaffPageProps) {
  const [creating, setCreating] = useState(false)

  if (viewer === 'cluster' && salons.length === 0) return <NoSalons />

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
      <UsersTable viewer={viewer} staffOnly users={staff} salons={salons} onUserUpdated={onStaffUpdated} />
      <CreateUserDrawer
        viewer={viewer}
        salons={salons}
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
