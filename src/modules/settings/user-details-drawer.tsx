import { useState } from 'react'
import {
  Drawer,
  DrawerBackdrop,
  DrawerClose,
  DrawerContent,
  DrawerTitle,
} from '@ui-sdk/react/drawer'
import { X } from 'lucide-react'
import type { Role } from '@/api/session'
import type { UserRow } from '@/api/users'

const roleLabel: Record<Role, string> = {
  admin: 'Admin',
  cluster: 'Cluster manager',
  manager: 'Salon manager',
}

const scopeLabel: Record<Role, string> = {
  admin: 'Every salon',
  cluster: 'Salons in their cluster',
  manager: 'Their own salon',
}

type UserDetailsDrawerProps = {
  /** The user to show; null closes the drawer. */
  user: UserRow | null
  onClose: () => void
}

/** Read-only details for one user, opened from a row (desktop) or card (phone). */
export function UserDetailsDrawer({ user, onClose }: UserDetailsDrawerProps) {
  // Keep showing the last user while the drawer animates closed
  // (adjusting state while rendering, per React's "storing previous props" pattern).
  const [shown, setShown] = useState<UserRow | null>(user)
  if (user && user !== shown) setShown(user)

  return (
    <Drawer side="right" open={user !== null} onOpenChange={(open) => { if (!open) onClose() }}>
      <DrawerBackdrop className="shell-drawer__backdrop" />
      <DrawerContent className="user-drawer">
        {shown && (
          <>
            <div className="user-drawer__head">
              <DrawerTitle className="user-drawer__title">{shown.name}</DrawerTitle>
              <DrawerClose className="shell-icon-button" aria-label="Close details" title="Close">
                <X aria-hidden="true" size={20} />
              </DrawerClose>
            </div>

            <div className="user-drawer__body">
              <dl className="user-drawer__facts">
                <dt>Role</dt>
                <dd>{roleLabel[shown.role]}</dd>
                <dt>Username</dt>
                <dd>{shown.username}</dd>
                <dt>Email</dt>
                <dd className="data-table__email">{shown.email ?? '—'}</dd>
                <dt>Phone</dt>
                <dd className="data-table__num">{shown.phone ?? '—'}</dd>
                <dt>Status</dt>
                <dd>
                  {shown.active ? (
                    <span className="pill pill--ok">Active</span>
                  ) : (
                    <span className="pill pill--none">Disabled</span>
                  )}
                </dd>
                <dt>Sees</dt>
                <dd>{scopeLabel[shown.role]}</dd>
              </dl>

              {shown.role !== 'admin' && (
                <section className="user-drawer__section" aria-labelledby="user-drawer-salons">
                  <h3 id="user-drawer-salons">
                    {shown.role === 'cluster' ? 'Supervises' : 'Manages'}
                  </h3>
                  {shown.salons.length === 0 ? (
                    <p className="muted">Not allocated to a salon yet.</p>
                  ) : (
                    <ul className="user-drawer__salons">
                      {shown.salons.map((salon) => (
                        <li key={salon.id}>{salon.name}</li>
                      ))}
                    </ul>
                  )}
                </section>
              )}
            </div>
          </>
        )}
      </DrawerContent>
    </Drawer>
  )
}
