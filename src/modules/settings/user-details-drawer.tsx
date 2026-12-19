import { useState } from 'react'
import {
  Drawer,
  DrawerBackdrop,
  DrawerClose,
  DrawerContent,
  DrawerTitle,
} from '@ui-sdk/react/drawer'
import { Button } from '@ui-sdk/react/button'
import { Tabs, TabsList, TabsPanel, TabsTab } from '@ui-sdk/react/tabs'
import { X } from 'lucide-react'
import type { Actor, Role, SalonSummary } from '@/api/session'
import { pointsLabel } from '@/api/points'
import { setUserActive, type UserRow } from '@/api/users'
import { Alert } from '@/defaultcomponents/alert'
import { PersonOffDays } from '@/modules/leaves/person-off-days'
import { PersonPoints } from '@/modules/rewards/person-points'
import { UserEditForm } from './user-edit-form'
import { mayManageUser, type Viewer } from './viewer'

const roleLabel: Record<Role, string> = {
  admin: 'Admin',
  cluster: 'Cluster manager',
  manager: 'Salon manager',
  staff: 'Staff',
  hr: 'HR',
}

const scopeLabel: Record<Role, string> = {
  admin: 'Every salon',
  cluster: 'Salons in their cluster',
  manager: 'Their own salon',
  staff: 'Their own work',
  hr: 'Leave, for every salon',
}

const allocationLabel: Record<Role, string> = {
  admin: '',
  cluster: 'Supervises',
  manager: 'Manages',
  staff: 'Works at',
  hr: '',
}

type UserDetailsDrawerProps = {
  /** The signed-in person: with it, everyone but admin gets Off days and Points tabs. */
  actor?: Actor
  /** Who is looking; a cluster manager gets fewer controls (BR-39). */
  viewer?: Viewer
  /** The user to show; null closes the drawer. */
  user: UserRow | null
  /** For the edit form's salon dropdown (staff). */
  salons?: SalonSummary[]
  onClose: () => void
  /** Called after an edit is saved, so the list can reload. */
  onUserUpdated?: (user: UserRow) => void
}

function Status({ active }: { active: boolean }) {
  return active ? (
    <span className="pill pill--ok">Active</span>
  ) : (
    <span className="pill pill--none">Deactivated</span>
  )
}

/**
 * One drawer per user, with two modes: read-only details, and an in-place edit form
 * (the Edit button in the footer swaps the body; saving returns to the details).
 */
export function UserDetailsDrawer({ actor, viewer = 'admin', user, salons = [], onClose, onUserUpdated }: UserDetailsDrawerProps) {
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
  // A save is running: the drawer stays open until it settles.
  const [busy, setBusy] = useState(false)
  const [confirming, setConfirming] = useState(false)
  // Who the question is about, as they were when it was asked, so its wording does not
  // flip to the opposite action while it closes.
  const [asked, setAsked] = useState<UserRow | null>(null)
  // Shown in the view after a save that also set a new password.
  const [notice, setNotice] = useState<string | null>(null)
  // Opening a different person always starts in the read-only view.
  const [editingId, setEditingId] = useState<string | null>(null)
  const [tab, setTab] = useState<'details' | 'off-days' | 'points'>('details')
  // The Points tab's whole total, kept for the fixed footer (null while it loads).
  const [pointsTotal, setPointsTotal] = useState<number | null>(null)
  if (user && user.id !== editingId) {
    setEditingId(user.id)
    setEditing(false)
    setNotice(null)
    setTab('details')
    setPointsTotal(null)
  }

  // Everyone but admin takes off days and earns points: a tab each, when the drawer knows who is looking.
  const offDays = actor !== undefined && shown !== null && shown.role !== 'admin'

  function close() {
    setEditing(false)
    setNotice(null)
    onClose()
  }

  return (
    <>
      <Drawer side="right" open={user !== null} onOpenChange={(open) => { if (!open && !busy) close() }}>
        <DrawerBackdrop className="shell-drawer__backdrop" />
        <DrawerContent className="user-drawer">
          {shown && (
            <>
              <div className="user-drawer__head user-drawer__head--compact">
                <DrawerTitle className="user-drawer__title">
                  {editing ? 'Edit user' : shown.name}
                </DrawerTitle>
                <DrawerClose className="shell-icon-button" aria-label="Close details" title="Close" disabled={busy}>
                  <X aria-hidden="true" size={20} />
                </DrawerClose>
              </div>

              {editing ? (
                <UserEditForm
                  viewer={viewer}
                  user={shown}
                  salons={salons}
                  onCancel={() => setEditing(false)}
                  onBusyChange={setBusy}
                  onDetailsSaved={(updated) => {
                    setShown(updated)
                    onUserUpdated?.(updated)
                  }}
                  onSaved={(updated, { passwordChanged }) => {
                    setNotice(
                      passwordChanged
                        ? updated.active
                          ? 'Saved. The new password is set and they have been signed out everywhere.'
                          : 'Saved. The new password is set; they can sign in with it once the account is activated.'
                        : null,
                    )
                    setEditing(false)
                    setShown(updated)
                    onUserUpdated?.(updated)
                  }}
                />
              ) : offDays ? (
                <Tabs className="day-drawer user-drawer__tabs" value={tab} onValueChange={(value) => setTab(value as typeof tab)}>
                  <div className="user-drawer__tabbar">
                    <TabsList aria-label={`${shown.name}: sections`} className="day-drawer__tabs">
                      <TabsTab value="details">Details</TabsTab>
                      <TabsTab value="off-days">Off days</TabsTab>
                      <TabsTab value="points">Points</TabsTab>
                    </TabsList>
                  </div>
                  <TabsPanel value="details" className="day-drawer__panel">
                  <div className="user-drawer__body">
                    {notice && (
                      <p className="drawer-notice" role="status">
                        {notice}
                      </p>
                    )}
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
                            <dt>{allocationLabel[shown.role]}</dt>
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
                  {mayManageUser(viewer, shown.role) && (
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
                          onClick={() => {
                            setAsked(shown)
                            setConfirming(true)
                          }}
                        >
                          {shown.active ? 'Deactivate' : 'Activate'}
                        </Button>
                      )}
                    </div>
                  )}
                  </TabsPanel>
                  <TabsPanel value="off-days" className="user-drawer__body">
                    {tab === 'off-days' && <PersonOffDays personId={shown.id} actor={actor!} onBusyChange={setBusy} />}
                  </TabsPanel>
                  <TabsPanel value="points" className="user-drawer__body">
                    {tab === 'points' && <PersonPoints personId={shown.id} onTotal={setPointsTotal} />}
                  </TabsPanel>
                  {/* The Points tab keeps its whole total here, out of the scrolling list. */}
                  {tab === 'points' && (
                    <div className="user-drawer__foot user-drawer__points-foot">
                      <span className="user-drawer__points-label">Total points</span>
                      <strong className="user-drawer__points-total">
                        {pointsTotal === null ? '…' : pointsLabel(pointsTotal)}
                      </strong>
                    </div>
                  )}
                </Tabs>
              ) : (
                <>
                  <div className="user-drawer__body">
                    {notice && (
                      <p className="drawer-notice" role="status">
                        {notice}
                      </p>
                    )}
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
                            <dt>{allocationLabel[shown.role]}</dt>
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
                  {mayManageUser(viewer, shown.role) && (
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
                          onClick={() => {
                            setAsked(shown)
                            setConfirming(true)
                          }}
                        >
                          {shown.active ? 'Deactivate' : 'Activate'}
                        </Button>
                      )}
                    </div>
                  )}
                </>
              )}
            </>
          )}
        </DrawerContent>
      </Drawer>

      {/* Outside the drawer so it stacks above it. */}
      {asked && (
        <Alert
          open={confirming}
          onOpenChange={setConfirming}
          title={asked.active ? `Deactivate ${asked.name}?` : `Activate ${asked.name}?`}
          description={
            asked.active
              ? 'They are signed out now and cannot sign in until you activate them again. Everything assigned to them stays.' +
                (asked.role === 'staff' ? '' : ' If they are not coming back, give their salons to someone else from the Salons tab.')
              : 'They can sign in again, with everything currently assigned to them.'
          }
          confirmLabel={asked.active ? 'Deactivate' : 'Activate'}
          pendingLabel={asked.active ? 'Deactivating…' : 'Activating…'}
          tone={asked.active ? 'danger' : 'primary'}
          onConfirm={async () => {
            const updated = await setUserActive(asked.id, !asked.active)
            setShown(updated)
            onUserUpdated?.(updated)
          }}
        />
      )}
    </>
  )
}
