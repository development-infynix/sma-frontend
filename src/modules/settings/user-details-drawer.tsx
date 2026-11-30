import { useState } from 'react'
import {
  Drawer,
  DrawerBackdrop,
  DrawerClose,
  DrawerContent,
  DrawerTitle,
} from '@ui-sdk/react/drawer'
import { Button } from '@ui-sdk/react/button'
import { X } from 'lucide-react'
import type { Role } from '@/api/session'
import { setUserActive, type UserRow } from '@/api/users'
import { Alert } from '@/defaultcomponents/alert'
import { UserEditForm } from './user-edit-form'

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
  /** Called after an edit is saved, so the list can reload. */
  onUserUpdated?: (user: UserRow) => void
}

function Status({ active }: { active: boolean }) {
  return active ? (
    <span className="pill pill--ok">Active</span>
  ) : (
    <span className="pill pill--none">Disabled</span>
  )
}

/**
 * One drawer per user, with two modes: read-only details, and an in-place edit form
 * (the Edit button in the footer swaps the body; saving returns to the details).
 */
export function UserDetailsDrawer({ user, onClose, onUserUpdated }: UserDetailsDrawerProps) {
  // Keep showing the last user while the drawer animates closed
  // (adjusting state while rendering, per React's "storing previous props" pattern).
  // Follows the prop only when the prop itself changes, so a just-saved user set by
  // onSaved is not overwritten by the stale row until the list reloads.
  const [shown, setShown] = useState<UserRow | null>(user)
  const [prevUser, setPrevUser] = useState(user)
  if (user !== prevUser) {
    setPrevUser(user)
    if (user) setShown(user)
  }

  const [editing, setEditing] = useState(false)
  // Opening a different person always starts in the read-only view.
  const [editingId, setEditingId] = useState<string | null>(null)
  if (user && user.id !== editingId) {
    setEditingId(user.id)
    setEditing(false)
  }

  const [confirming, setConfirming] = useState(false)

  function close() {
    setEditing(false)
    onClose()
  }

  return (
    <>
      <Drawer side="right" open={user !== null} onOpenChange={(open) => { if (!open) close() }}>
        <DrawerBackdrop className="shell-drawer__backdrop" />
        <DrawerContent className="user-drawer">
          {shown && (
            <>
              <div className="user-drawer__head user-drawer__head--compact">
                <DrawerTitle className="user-drawer__title">
                  {editing ? 'Edit user' : shown.name}
                </DrawerTitle>
                <DrawerClose className="shell-icon-button" aria-label="Close details" title="Close">
                  <X aria-hidden="true" size={20} />
                </DrawerClose>
              </div>

              {editing ? (
                <UserEditForm
                  user={shown}
                  onCancel={() => setEditing(false)}
                  onSaved={(updated) => {
                    setEditing(false)
                    setShown(updated)
                    onUserUpdated?.(updated)
                  }}
                />
              ) : (
                <>
                  <div className="user-drawer__body">
                    <section className="drawer-card" aria-labelledby="user-card-account">
                      <h3 id="user-card-account" className="drawer-card__title">Account</h3>
                      <dl className="drawer-card__rows">
                        <div className="drawer-row">
                          <dt>Role</dt>
                          <dd>{roleLabel[shown.role]}</dd>
                        </div>
                        <div className="drawer-row">
                          <dt>Username</dt>
                          <dd>{shown.username}</dd>
                        </div>
                        <div className="drawer-row">
                          <dt>Status</dt>
                          <dd>
                            <Status active={shown.active} />
                          </dd>
                        </div>
                      </dl>
                    </section>

                    <section className="drawer-card" aria-labelledby="user-card-contact">
                      <h3 id="user-card-contact" className="drawer-card__title">Contact</h3>
                      <dl className="drawer-card__rows">
                        <div className="drawer-row">
                          <dt>Email</dt>
                          <dd className="data-table__email">{shown.email ?? '—'}</dd>
                        </div>
                        <div className="drawer-row">
                          <dt>Phone</dt>
                          <dd className="data-table__num">{shown.phone ?? '—'}</dd>
                        </div>
                      </dl>
                    </section>

                    <section className="drawer-card" aria-labelledby="user-card-access">
                      <h3 id="user-card-access" className="drawer-card__title">Access</h3>
                      <dl className="drawer-card__rows">
                        <div className="drawer-row">
                          <dt>Sees</dt>
                          <dd>{scopeLabel[shown.role]}</dd>
                        </div>
                        {shown.role !== 'admin' && (
                          <div className="drawer-row">
                            <dt>{shown.role === 'cluster' ? 'Supervises' : 'Manages'}</dt>
                            <dd>
                              {shown.salons.length === 0 ? (
                                <span className="muted">Not allocated to a salon yet.</span>
                              ) : (
                                <ul className="drawer-tags">
                                  {shown.salons.map((salon) => (
                                    <li key={salon.id}>{salon.name}</li>
                                  ))}
                                </ul>
                              )}
                            </dd>
                          </div>
                        )}
                      </dl>
                    </section>
                  </div>

                  {/* Footer actions. The one admin account cannot be deactivated. */}
                  <div className="user-drawer__foot">
                    <Button
                      className="btn drawer-action"
                      data-variant="primary"
                      type="button"
                      onClick={() => setEditing(true)}
                    >
                      Edit
                    </Button>
                    {shown.role !== 'admin' && (
                      <Button
                        className="btn drawer-action"
                        data-variant={shown.active ? 'danger' : 'neutral'}
                        type="button"
                        onClick={() => setConfirming(true)}
                      >
                        {shown.active ? 'Deactivate' : 'Activate'}
                      </Button>
                    )}
                  </div>
                </>
              )}
            </>
          )}
        </DrawerContent>
      </Drawer>

      {/* Outside the drawer so it stacks above it. */}
      {shown && (
        <Alert
          open={confirming}
          onOpenChange={setConfirming}
          title={shown.active ? `Deactivate ${shown.name}?` : `Activate ${shown.name}?`}
          description={
            shown.active
              ? 'They are signed out now and cannot sign in until you activate them again. Any salon they run or supervise is left without them.'
              : 'They can sign in again. Their salons are not given back automatically; allocate them from the Salons tab.'
          }
          confirmLabel={shown.active ? 'Deactivate' : 'Activate'}
          pendingLabel={shown.active ? 'Deactivating…' : 'Activating…'}
          tone={shown.active ? 'danger' : 'primary'}
          onConfirm={async () => {
            const updated = await setUserActive(shown.id, !shown.active)
            setShown(updated)
            onUserUpdated?.(updated)
          }}
        />
      )}
    </>
  )
}
