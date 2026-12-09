import { useState, type ReactNode } from 'react'
import { Button } from '@ui-sdk/react/button'
import { Drawer, DrawerBackdrop, DrawerClose, DrawerContent, DrawerTitle } from '@ui-sdk/react/drawer'
import { Tabs, TabsList, TabsPanel, TabsTab } from '@ui-sdk/react/tabs'
import { X } from 'lucide-react'
import { clientHistory, countClientPayments, deleteClient, formatPhone, type Client, type ClientHistoryEntry } from '@/api/clients'
import { ApiError, type Role } from '@/api/session'
import { Alert } from '@/defaultcomponents/alert'
import { EmptyState } from '@/defaultcomponents/empty-state'
import { HistoryTimeline } from '@/defaultcomponents/history-timeline'
import { Loader } from '@/defaultcomponents/loader'
import { useLoad } from '@/lib/use-load'
import { toast } from '@/lib/toast'
import { ClientForm } from './client-form'
import { formatMoment, historyLabel, mayDelete, mayEdit, plural } from './labels'

/** Adds a client by hand (every role with the menu). */
export function AddClientDrawer({ open, onOpenChange, onAdded }: { open: boolean; onOpenChange: (open: boolean) => void; onAdded: (client: Client) => void }) {
  const [busy, setBusy] = useState(false)
  return (
    <Drawer side="right" open={open} onOpenChange={(next) => { if (!busy) onOpenChange(next) }}>
      <DrawerBackdrop className="shell-drawer__backdrop" />
      <DrawerContent className="user-drawer">
        <div className="user-drawer__head">
          <DrawerTitle className="user-drawer__title">Add client</DrawerTitle>
          <DrawerClose className="shell-icon-button" aria-label="Close" title="Close" disabled={busy}>
            <X aria-hidden="true" size={20} />
          </DrawerClose>
        </div>
        {/* Remounted on every open, so the form always starts empty. */}
        {open && (
          <ClientForm
            onCancel={() => onOpenChange(false)}
            onBusyChange={setBusy}
            onSaved={(client) => {
              toast.success('Client added', { description: client.name })
              onAdded(client)
            }}
          />
        )}
      </DrawerContent>
    </Drawer>
  )
}

/**
 * One client: **Details** and **History** tabs (clients-module.md §2.3, §2.7). Edit swaps the body for
 * the form in place; Delete (admin) asks first.
 */
export function ClientDrawer({
  role,
  client,
  onClose,
  onChanged,
  onDeleted,
}: {
  role: Role
  /** The client to show; null closes the drawer. */
  client: Client | null
  onClose: () => void
  onChanged: (client: Client) => void
  onDeleted: (client: Client) => void
}) {
  // Keep showing the last client while the drawer animates closed.
  const [shown, setShown] = useState<Client | null>(client)
  const [prev, setPrev] = useState(client)
  const [editing, setEditing] = useState(false)
  const [tab, setTab] = useState('details')
  const [busy, setBusy] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [payments, setPayments] = useState<number | null>(null)
  if (client !== prev) {
    setPrev(client)
    if (client) {
      if (client.id !== shown?.id) {
        setEditing(false)
        setTab('details')
      }
      setShown(client)
    }
  }

  const canEdit = mayEdit(role)
  const canDelete = mayDelete(role)

  return (
    <>
      <Drawer side="right" open={client !== null} onOpenChange={(open) => { if (!open && !busy) { setEditing(false); onClose() } }}>
        <DrawerBackdrop className="shell-drawer__backdrop" />
        <DrawerContent className="user-drawer event-drawer">
          {shown && (
            <>
              <div className="user-drawer__head user-drawer__head--compact">
                <DrawerTitle className="user-drawer__title">{editing ? 'Edit client' : shown.name}</DrawerTitle>
                <DrawerClose className="shell-icon-button" aria-label="Close details" title="Close" disabled={busy}>
                  <X aria-hidden="true" size={20} />
                </DrawerClose>
              </div>
              {editing ? (
                <ClientForm
                  compact
                  client={shown}
                  onCancel={() => setEditing(false)}
                  onBusyChange={setBusy}
                  onSaved={(saved) => {
                    setShown(saved)
                    setEditing(false)
                    toast.success('Saved')
                    onChanged(saved)
                  }}
                />
              ) : (
                <>
                  <Tabs className="event-drawer__tabs" value={tab} onValueChange={(value) => setTab(String(value))}>
                    <TabsList aria-label="Client sections" className="day-drawer__tabs">
                      <TabsTab value="details">Details</TabsTab>
                      <TabsTab value="history">History</TabsTab>
                    </TabsList>
                    <TabsPanel value="details" className="user-drawer__body event-drawer__body">
                      <ClientDetails client={shown} />
                    </TabsPanel>
                    <TabsPanel value="history" className="user-drawer__body">
                      {tab === 'history' && <ClientHistory key={shown.updatedAt} client={shown} />}
                    </TabsPanel>
                  </Tabs>
                  {(canEdit || canDelete) && (
                    <div className="user-drawer__foot">
                      {canEdit && (
                        <Button className="btn drawer-action" data-variant="primary" type="button" onClick={() => setEditing(true)}>
                          Edit
                        </Button>
                      )}
                      {canDelete && (
                        <Button
                          className="btn drawer-action"
                          data-variant="danger"
                          type="button"
                          onClick={() => {
                            setPayments(null)
                            setConfirming(true)
                            countClientPayments([shown.id]).then(setPayments, () => setPayments(0))
                          }}
                        >
                          Delete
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

      {shown && canDelete && (
        <Alert
          open={confirming}
          onOpenChange={setConfirming}
          title={`Delete ${shown.name}?`}
          description={
            payments
              ? `${plural(payments, 'payment')} ${payments === 1 ? 'is' : 'are'} recorded for this client. Deleting the client deletes ${payments === 1 ? 'it' : 'them'} too, with the history. This can’t be undone.`
              : 'They are removed from the client directory with their history. This can’t be undone.'
          }
          confirmLabel="Delete"
          pendingLabel="Deleting…"
          tone="danger"
          onConfirm={async () => {
            await deleteClient(shown.id)
            toast.success('Client deleted', { description: shown.name })
            onDeleted(shown)
          }}
        />
      )}
    </>
  )
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="drawer-row">
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  )
}

function ClientDetails({ client }: { client: Client }) {
  const fields = Object.entries(client.customFields)
  return (
    <>
      <section className="drawer-card" aria-labelledby="client-card-contact">
        <h3 id="client-card-contact" className="drawer-card__title">Contact</h3>
        <dl className="drawer-card__rows">
          <Row label="Phone">
            {client.phone ? <a className="client-link data-table__num" href={`tel:${client.phone}`}>{formatPhone(client.phone)}</a> : '—'}
          </Row>
          <Row label="Email">
            {client.email ? <a className="client-link data-table__email" href={`mailto:${client.email}`}>{client.email}</a> : '—'}
          </Row>
        </dl>
      </section>

      <section className="drawer-card" aria-labelledby="client-card-fields">
        <h3 id="client-card-fields" className="drawer-card__title">Custom fields</h3>
        {fields.length ? (
          <dl className="drawer-card__rows">
            {fields.map(([key, value]) => (
              <Row key={key} label={key}>
                <span className="client-value">{value}</span>
              </Row>
            ))}
          </dl>
        ) : (
          <p className="drawer-card__empty">None yet.</p>
        )}
      </section>

      <section className="drawer-card" aria-labelledby="client-card-added">
        <h3 id="client-card-added" className="drawer-card__title">Added</h3>
        <dl className="drawer-card__rows">
          <Row label="When">{formatMoment(client.createdAt)}</Row>
          <Row label="By">{client.createdBy?.name ?? '—'}</Row>
          {client.salon && <Row label="At">{client.salon.name}</Row>}
          <Row label="Source">{client.source === 'imported' ? `Imported: ${client.import?.name ?? 'a deleted import'}` : 'Added by hand'}</Row>
        </dl>
      </section>
    </>
  )
}

function ClientHistory({ client }: { client: Client }) {
  const [pages, setPages] = useState<ClientHistoryEntry[][]>([])
  const [hasMore, setHasMore] = useState(false)
  const [moreError, setMoreError] = useState<string | null>(null)
  const first = useLoad(`${client.id}:${client.updatedAt}`, () => clientHistory(client.id, 1))
  const entries = [...(first.data?.items ?? []), ...pages.flat()]

  async function more() {
    try {
      const next = await clientHistory(client.id, pages.length + 2)
      setPages((current) => [...current, next.items])
      setHasMore(next.hasMore)
    } catch (caught) {
      setMoreError(caught instanceof ApiError ? caught.message : 'Could not load more.')
    }
  }

  if (first.error) return <p className="user-form__error" role="alert">{first.error}</p>
  if (!first.data) return <Loader fill label="Loading history…" />
  if (!entries.length) return <EmptyState message="No history yet" />
  return (
    <>
      <HistoryTimeline
        items={entries.map((entry) => ({
          id: entry.id,
          action: entry.action === 'created' && entry.meta.source === 'imported' ? 'imported' : entry.action,
          title: historyLabel(entry),
          actor: entry.actor?.name ?? null,
          at: formatMoment(entry.createdAt),
        }))}
      />
      {(pages.length ? hasMore : first.data.hasMore) && (
        <Button className="btn drawer-action" data-variant="secondary" type="button" onClick={() => void more()}>
          Load older
        </Button>
      )}
      {moreError && <p className="user-form__error" role="alert">{moreError}</p>}
    </>
  )
}
