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

function Person({ name }: { name: string | null }) {
  return name ? <>{name}</> : <span className="pill pill--warn">Not allocated</span>
}

type SalonDetailsDrawerProps = {
  /** The salon to show; null closes the drawer. */
  salon: SalonSummary | null
  /** Everyone in the admin's scope, for the edit form's manager dropdowns. */
  users?: UserRow[]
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
  // Opening a different salon always starts in the read-only view.
  const [editingId, setEditingId] = useState<string | null>(null)
  if (salon && salon.id !== editingId) {
    setEditingId(salon.id)
    setEditing(false)
  }

  const [confirming, setConfirming] = useState(false)

  function close() {
    setEditing(false)
    onClose()
  }

  return (
    <>
      <Drawer side="right" open={salon !== null} onOpenChange={(open) => { if (!open) close() }}>
        <DrawerBackdrop className="shell-drawer__backdrop" />
        <DrawerContent className="user-drawer">
          {shown && (
            <>
              <div className="user-drawer__head user-drawer__head--compact">
                <DrawerTitle className="user-drawer__title">
                  {editing ? 'Edit salon' : shown.name}
                </DrawerTitle>
                <DrawerClose className="shell-icon-button" aria-label="Close details" title="Close">
                  <X aria-hidden="true" size={20} />
                </DrawerClose>
              </div>

              {editing ? (
                <SalonEditForm
                  salon={shown}
                  users={users}
                  onCancel={() => setEditing(false)}
                  onSaved={(updated) => {
                    setEditing(false)
                    setShown(updated)
                    onSalonUpdated?.(updated)
                  }}
                />
              ) : (
                <>
                  <div className="user-drawer__body">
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
                      </dl>
                    </section>

                    <section className="drawer-card" aria-labelledby="salon-card-allocation">
                      <h3 id="salon-card-allocation" className="drawer-card__title">Allocation</h3>
                      <dl className="drawer-card__rows">
                        <div className="drawer-row">
                          <dt>Salon manager</dt>
                          <dd>
                            <Person name={shown.managerName} />
                          </dd>
                        </div>
                        <div className="drawer-row">
                          <dt>Cluster manager</dt>
                          <dd>
                            <Person name={shown.clusterName} />
                          </dd>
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
          description="It disappears from the Salons list and from everyone's view, and its manager and cluster manager are freed. Its records and history are kept."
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
