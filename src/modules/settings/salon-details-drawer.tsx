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
import type { SalonSummary } from '@/api/session'
import type { UserRow } from '@/api/users'
import { archiveSalon } from '@/api/salons'
import { Alert } from '@/defaultcomponents/alert'
import { SalonEditForm } from './salon-edit-form'
import { SalonHours } from './salon-hours'
import { SalonPerson } from './salon-person'

/** How many staff work at the salon; deactivated ones are still theirs (BR-03). */
function staffSummary(users: UserRow[], salonId: string): string {
  const staff = users.filter(
    (user) => user.role === 'staff' && user.salons.some((salon) => salon.id === salonId),
  )
  if (staff.length === 0) return 'No staff yet'
  const off = staff.filter((user) => !user.active).length
  return off > 0 ? `${staff.length} (${off} deactivated)` : String(staff.length)
}

type SalonDetailsDrawerProps = {
  /** The salon to show; null closes the drawer. */
  salon: SalonSummary | null
  /** Everyone in the admin's scope, for the edit form's manager dropdowns. */
  users?: UserRow[]
  /** View only: no Edit or Delete. */
  readOnly?: boolean
  onClose: () => void
  /** Called after an edit is saved, so the list can reload. */
  onSalonUpdated?: (salon: SalonSummary) => void
  /** Called after the salon is deleted (archived), so the list can reload. */
  onSalonArchived?: (salon: SalonSummary) => void
}

/**
 * One drawer per salon, with two modes: read-only details, and an in-place edit form
 * (the Edit button in the footer swaps the body; saving returns to the details).
 */
export function SalonDetailsDrawer({
  salon,
  users = [],
  readOnly = false,
  onClose,
  onSalonUpdated,
  onSalonArchived,
}: SalonDetailsDrawerProps) {
  // Keep showing the last salon while the drawer animates closed
  // (adjusting state while rendering, per React's "storing previous props" pattern).
  // Follows the prop only when the prop itself changes, so a just-saved salon set by
  // onSaved is not overwritten by the stale row until the list reloads.
  const [shown, setShown] = useState<SalonSummary | null>(salon)
  const [prevSalon, setPrevSalon] = useState(salon)
  if (salon !== prevSalon) {
    setPrevSalon(salon)
    if (salon) setShown(salon)
  }

  const [editing, setEditing] = useState(false)
  // A save is running: the drawer stays open until it settles.
  const [busy, setBusy] = useState(false)
  // Shown in the view after a save that moved the manager off another salon (BR-02).
  const [notice, setNotice] = useState<string | null>(null)
  // Opening a different salon always starts in the read-only view.
  const [editingId, setEditingId] = useState<string | null>(null)
  if (salon && salon.id !== editingId) {
    setEditingId(salon.id)
    setEditing(false)
    setNotice(null)
  }

  const [confirming, setConfirming] = useState(false)

  function close() {
    setEditing(false)
    setNotice(null)
    onClose()
  }

  return (
    <>
      <Drawer side="right" open={salon !== null} onOpenChange={(open) => { if (!open && !busy) close() }}>
        <DrawerBackdrop className="shell-drawer__backdrop" />
        <DrawerContent className="user-drawer">
          {shown && (
            <>
              <div className="user-drawer__head user-drawer__head--compact">
                <DrawerTitle className="user-drawer__title">
                  {editing ? 'Edit salon' : shown.name}
                </DrawerTitle>
                <DrawerClose className="shell-icon-button" aria-label="Close details" title="Close" disabled={busy}>
                  <X aria-hidden="true" size={20} />
                </DrawerClose>
              </div>

              {editing ? (
                <SalonEditForm
                  salon={shown}
                  users={users}
                  onCancel={() => setEditing(false)}
                  onBusyChange={setBusy}
                  onSaved={({ displaced, ...updated }) => {
                    setNotice(
                      displaced
                        ? `Saved. ${updated.managerName} was moved from ${displaced.salonName}, which now has no salon manager.`
                        : null,
                    )
                    setEditing(false)
                    setShown(updated)
                    onSalonUpdated?.(updated)
                  }}
                />
              ) : (
                <>
                  <div className="user-drawer__body">
                    {notice && (
                      <p className="drawer-notice" role="status">
                        {notice}
                      </p>
                    )}
                    <section className="drawer-card" aria-labelledby="salon-card-basics">
                      <h3 id="salon-card-basics" className="drawer-card__title">Salon</h3>
                      <dl className="drawer-card__rows">
                        <div className="drawer-row">
                          <dt>Code</dt>
                          <dd className="data-table__num">{shown.code}</dd>
                        </div>
                        <div className="drawer-row">
                          <dt>Location</dt>
                          <dd>{shown.location}</dd>
                        </div>
                        <div className="drawer-row">
                          <dt>Hours</dt>
                          <dd>
                            <SalonHours openTime={shown.openTime} closeTime={shown.closeTime} />
                          </dd>
                        </div>
                      </dl>
                    </section>

                    <section className="drawer-card" aria-labelledby="salon-card-allocation">
                      <h3 id="salon-card-allocation" className="drawer-card__title">Allocation</h3>
                      <dl className="drawer-card__rows">
                        <div className="drawer-row">
                          <dt>Salon manager</dt>
                          <dd>
                            <SalonPerson id={shown.managerId} name={shown.managerName} users={users} />
                          </dd>
                        </div>
                        <div className="drawer-row">
                          <dt>Cluster manager</dt>
                          <dd>
                            <SalonPerson id={shown.clusterId} name={shown.clusterName} users={users} />
                          </dd>
                        </div>
                        <div className="drawer-row">
                          <dt>Staff</dt>
                          <dd>{staffSummary(users, shown.id)}</dd>
                        </div>
                      </dl>
                    </section>

                    <section className="drawer-card" aria-labelledby="salon-card-access">
                      <h3 id="salon-card-access" className="drawer-card__title">Access</h3>
                      <dl className="drawer-card__rows">
                        <div className="drawer-row">
                          <dt>Visible to</dt>
                          <dd>
                            {shown.managerName || shown.clusterName
                              ? 'Head office and this salon’s allocated managers.'
                              : 'Head office only — nobody is allocated yet.'}
                          </dd>
                        </div>
                      </dl>
                    </section>
                  </div>

                  {/* Footer actions. Delete archives the salon (records are kept). */}
                  {!readOnly && (
                    <div className="user-drawer__foot">
                      <Button
                        className="btn drawer-action"
                        data-variant="primary"
                        type="button"
                        onClick={() => setEditing(true)}
                      >
                        Edit
                      </Button>
                      <Button
                        className="btn drawer-action"
                        data-variant="danger"
                        type="button"
                        onClick={() => setConfirming(true)}
                      >
                        Delete
                      </Button>
                    </div>
                  )}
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
          title={`Delete ${shown.name}?`}
          description="It disappears from the Salons list and from everyone's view, and its manager and cluster manager are freed, and its staff are left without a salon. Its records and history are kept."
          confirmLabel="Delete salon"
          pendingLabel="Deleting…"
          onConfirm={async () => {
            await archiveSalon(shown.id)
            close()
            onSalonArchived?.(shown)
          }}
        />
      )}
    </>
  )
}
