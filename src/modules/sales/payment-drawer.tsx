import { useState } from 'react'
import { Button } from '@ui-sdk/react/button'
import { Drawer, DrawerBackdrop, DrawerClose, DrawerContent, DrawerTitle } from '@ui-sdk/react/drawer'
import { Field, FieldLabel } from '@ui-sdk/react/field'
import { Input } from '@ui-sdk/react/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@ui-sdk/react/select'
import { Tabs, TabsList, TabsPanel, TabsTab } from '@ui-sdk/react/tabs'
import { X } from 'lucide-react'
import { formatPhone } from '@/api/clients'
import {
  cancelPayment,
  methodLabel,
  paymentHistory,
  recordPayment,
  updatePayment,
  type Payment,
  type PaymentEdit,
  type PaymentHistoryEntry,
  type PaymentMethod,
} from '@/api/sales'
import { ApiError, type Actor, type SalonSummary } from '@/api/session'
import { Alert } from '@/defaultcomponents/alert'
import { EmptyState } from '@/defaultcomponents/empty-state'
import { HistoryTimeline } from '@/defaultcomponents/history-timeline'
import { Loader } from '@/defaultcomponents/loader'
import { toast } from '@/lib/toast'
import { useLoad } from '@/lib/use-load'
import { ClientPicker } from './client-picker'

const METHODS: Array<{ value: PaymentMethod; label: string }> = [
  { value: 'cash', label: 'Cash' },
  { value: 'upi', label: 'UPI' },
  { value: 'card', label: 'Card' },
]

function todayIndia(): string {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })
}

function indiaDay(iso: string): string {
  return new Date(iso).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })
}

function shiftDay(date: string, days: number): string {
  const day = new Date(`${date}T00:00:00Z`)
  day.setUTCDate(day.getUTCDate() + days)
  return day.toISOString().slice(0, 10)
}

function day(date: string): string {
  const [year, month, dateOfMonth] = date.split('-').map(Number) as [number, number, number]
  return new Date(year, month - 1, dateOfMonth).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
}

function moment(iso: string | null): string {
  if (!iso) return ''
  return new Date(iso).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'Asia/Kolkata',
  })
}

function rupees(amount: number): string {
  return `₹${amount.toLocaleString('en-IN')}`
}

/** S8: the recorder until the end of the India day they recorded it; admin always. */
function mayChange(actor: Actor, payment: Payment): boolean {
  if (actor.role === 'admin') return true
  if (payment.status !== 'paid') return false
  if (payment.recordedBy?.id !== actor.id) return false
  return indiaDay(payment.createdAt) === todayIndia()
}

/** Records a payment (S5, S13): a picked client or a new one, the salon, date, amounts and method. */
export function RecordPaymentDrawer({
  open,
  actor,
  salons,
  onOpenChange,
  onRecorded,
}: {
  open: boolean
  actor: Actor
  salons: SalonSummary[]
  onOpenChange: (open: boolean) => void
  onRecorded: (payment: Payment) => void
}) {
  const [busy, setBusy] = useState(false)
  return (
    <Drawer side="right" open={open} onOpenChange={(next) => { if (!busy) onOpenChange(next) }}>
      <DrawerBackdrop className="shell-drawer__backdrop" />
      <DrawerContent className="user-drawer">
        <div className="user-drawer__head user-drawer__head--compact">
          <DrawerTitle className="user-drawer__title">Record payment</DrawerTitle>
          <DrawerClose className="shell-icon-button" aria-label="Close" title="Close" disabled={busy}>
            <X aria-hidden="true" size={20} />
          </DrawerClose>
        </div>
        {open && (
          <RecordForm
            actor={actor}
            salons={salons}
            onCancel={() => onOpenChange(false)}
            onBusyChange={setBusy}
            onRecorded={(payment) => {
              toast.success('Payment recorded', { description: `${payment.client.name} · ${rupees(payment.total)}` })
              onRecorded(payment)
            }}
          />
        )}
      </DrawerContent>
    </Drawer>
  )
}

/** Whole rupees only: digits, no leading zeros, at most 9 figures. */
const rupeeDigits = (text: string) => text.replace(/[^\d]/g, '').replace(/^0+(?=\d)/, '').slice(0, 9)

/**
 * The fields a payment shares between Record and Edit: date and method side by side, the two
 * amounts side by side as rupee fields with the running total under them, then the note.
 */
function PaymentFields({
  actor,
  paidOn,
  method,
  service,
  product,
  note,
  disabled,
  onPaidOn,
  onMethod,
  onService,
  onProduct,
  onNote,
}: {
  actor: Actor
  paidOn: string
  method: PaymentMethod
  service: string
  product: string
  note: string
  disabled: boolean
  onPaidOn: (value: string) => void
  onMethod: (value: PaymentMethod) => void
  onService: (value: string) => void
  onProduct: (value: string) => void
  onNote: (value: string) => void
}) {
  const today = todayIndia()
  const total = Number(service || 0) + Number(product || 0)
  const money = (name: string, label: string, value: string, set: (value: string) => void) => (
    <Field name={name}>
      <FieldLabel>{label}</FieldLabel>
      <span className="sales-money sales-money--full">
        <span className="sales-money__sign" aria-hidden="true">
          ₹
        </span>
        <Input className="input sales-money__input" inputMode="numeric" placeholder="0" value={value} disabled={disabled} onValueChange={(next) => set(rupeeDigits(next))} />
      </span>
    </Field>
  )

  return (
    <>
      <div className="sales-form__pair">
        <Field name="paid-on">
          <FieldLabel>Date</FieldLabel>
          <Input type="date" value={paidOn} max={today} min={actor.role === 'admin' ? undefined : shiftDay(today, -7)} disabled={disabled} onValueChange={onPaidOn} />
        </Field>
        <Field name="method">
          <FieldLabel>Method</FieldLabel>
          <Select items={METHODS} value={method} onValueChange={(value) => onMethod(value as PaymentMethod)}>
            <SelectTrigger className="input sales-select" aria-label="Method" disabled={disabled}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="clients-filter__menu">
              {METHODS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      </div>
      <div className="sales-form__amounts">
        <div className="sales-form__pair">
          {money('service', 'Service', service, onService)}
          {money('product', 'Product', product, onProduct)}
        </div>
        <p className="sales-form__total" aria-live="polite">
          <span>Total</span>
          <strong>{rupees(total)}</strong>
        </p>
      </div>
      <Field name="note">
        <FieldLabel>Note (optional)</FieldLabel>
        <Input value={note} maxLength={500} disabled={disabled} onValueChange={onNote} />
      </Field>
    </>
  )
}

function RecordForm({
  actor,
  salons,
  onCancel,
  onRecorded,
  onBusyChange,
}: {
  actor: Actor
  salons: SalonSummary[]
  onCancel: () => void
  onRecorded: (payment: Payment) => void
  onBusyChange: (busy: boolean) => void
}) {
  const [mode, setMode] = useState<'pick' | 'new'>('pick')
  const [client, setClient] = useState<{ id: string; name: string; phone: string | null } | null>(null)
  const [newName, setNewName] = useState('')
  const [newPhone, setNewPhone] = useState('')
  const [newEmail, setNewEmail] = useState('')
  const [salonId, setSalonId] = useState(actor.salonIds[0] ?? '')
  const [paidOn, setPaidOn] = useState(todayIndia)
  const [service, setService] = useState('')
  const [product, setProduct] = useState('')
  const [method, setMethod] = useState<PaymentMethod>('cash')
  const [note, setNote] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [duplicate, setDuplicate] = useState<{ clientId: string; clientName: string } | null>(null)

  const choosesSalon = actor.role === 'admin' || actor.role === 'cluster'

  if (!salons.length) {
    return (
      <div className="user-drawer__body">
        <p className="drawer-card__empty">You are not allocated to a salon yet.</p>
      </div>
    )
  }

  async function submit() {
    const serviceAmount = Number(service || 0)
    const productAmount = Number(product || 0)
    if (mode === 'pick' && !client) return setError('Choose a client.')
    if (mode === 'new' && !newName.trim()) return setError('Enter the client’s name.')
    if (!Number.isInteger(serviceAmount) || !Number.isInteger(productAmount) || serviceAmount < 0 || productAmount < 0) {
      return setError('Enter whole rupees for the amounts.')
    }
    if (serviceAmount + productAmount <= 0) return setError('Enter a service or product amount.')
    setPending(true)
    onBusyChange(true)
    setError(null)
    setDuplicate(null)
    try {
      const payment = await recordPayment({
        clientId: mode === 'pick' ? client!.id : undefined,
        newClient: mode === 'new' ? { name: newName.trim(), phone: newPhone.trim(), email: newEmail.trim() } : undefined,
        salonId,
        paidOn,
        service: serviceAmount,
        product: productAmount,
        method,
        note: note.trim() || undefined,
      })
      onRecorded(payment)
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 409) {
        const details = caught.details as { clientId?: string; clientName?: string } | undefined
        if (details?.clientId && details.clientName) setDuplicate({ clientId: details.clientId, clientName: details.clientName })
      }
      setError(caught instanceof ApiError ? caught.message : 'Could not record the payment. Try again.')
    } finally {
      setPending(false)
      onBusyChange(false)
    }
  }

  return (
    <form
      className="user-form user-form--compact"
      onSubmit={(event) => {
        event.preventDefault()
        void submit()
      }}
      noValidate
    >
      <div className="user-drawer__body">
        {error && (
          <div className="user-form__error" role="alert">
            <p>{error}</p>
            {duplicate && (
              <Button
                className="btn"
                data-variant="neutral"
                type="button"
                onClick={() => {
                  setMode('pick')
                  setClient({ id: duplicate.clientId, name: duplicate.clientName, phone: null })
                  setDuplicate(null)
                  setError(null)
                }}
              >
                Pick {duplicate.clientName}
              </Button>
            )}
          </div>
        )}

        <div className="sales-form__client">
          <Tabs className="event-form__kind" value={mode} onValueChange={(value) => setMode(value === 'new' ? 'new' : 'pick')}>
            <TabsList aria-label="Client" className="day-drawer__tabs">
              <TabsTab value="pick" disabled={pending}>
                Pick from clients
              </TabsTab>
              <TabsTab value="new" disabled={pending}>
                Add new client
              </TabsTab>
            </TabsList>
          </Tabs>
          {mode === 'pick' ? (
            <ClientPicker value={client} onChange={setClient} />
          ) : (
            <>
              <Field name="client-name">
                <FieldLabel>Name</FieldLabel>
                <Input value={newName} maxLength={200} disabled={pending} onValueChange={setNewName} />
              </Field>
              <div className="sales-form__pair">
                <Field name="client-phone">
                  <FieldLabel>Phone</FieldLabel>
                  <Input inputMode="tel" value={newPhone} maxLength={40} disabled={pending} onValueChange={setNewPhone} />
                </Field>
                <Field name="client-email">
                  <FieldLabel>Email</FieldLabel>
                  <Input type="email" value={newEmail} maxLength={320} disabled={pending} onValueChange={setNewEmail} />
                </Field>
              </div>
              <p className="client-form__hint">A phone number or an email is needed. The client is added to Clients with the payment.</p>
            </>
          )}
        </div>

        {choosesSalon && salons.length > 1 ? (
          <Field name="salon">
            <FieldLabel>Salon</FieldLabel>
            <Select items={salons.map((salon) => ({ value: salon.id, label: salon.name }))} value={salonId} onValueChange={(value) => setSalonId(String(value))}>
              <SelectTrigger className="input sales-select" aria-label="Salon" disabled={pending}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="clients-filter__menu">
                {salons.map((salon) => (
                  <SelectItem key={salon.id} value={salon.id}>
                    {salon.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
        ) : (
          <div className="sales-form__static">
            <span className="client-fields__legend">Salon</span>
            <span>{salons.find((salon) => salon.id === salonId)?.name ?? salons[0]?.name}</span>
          </div>
        )}

        <PaymentFields
          actor={actor}
          paidOn={paidOn}
          method={method}
          service={service}
          product={product}
          note={note}
          disabled={pending}
          onPaidOn={setPaidOn}
          onMethod={setMethod}
          onService={setService}
          onProduct={setProduct}
          onNote={setNote}
        />
      </div>

      <div className="user-form__actions">
        <Button className="btn drawer-action" data-variant="neutral" type="button" disabled={pending} onClick={onCancel}>
          Cancel
        </Button>
        <Button className="btn drawer-action" data-variant="primary" type="submit" disabled={pending}>
          {pending ? 'Saving…' : 'Record payment'}
        </Button>
      </div>
    </form>
  )
}

/** One payment: **Details** and **History** (S8), Edit and Cancel while allowed. */
export function PaymentDetailsDrawer({
  payment,
  actor,
  onClose,
  onChanged,
}: {
  /** The payment to show; null closes the drawer. */
  payment: Payment | null
  actor: Actor
  onClose: () => void
  onChanged: (payment: Payment) => void
}) {
  // Keep showing the last payment while the drawer animates closed.
  const [shown, setShown] = useState<Payment | null>(payment)
  const [prev, setPrev] = useState(payment)
  const [editing, setEditing] = useState(false)
  const [tab, setTab] = useState('details')
  const [busy, setBusy] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [reason, setReason] = useState('')
  if (payment !== prev) {
    setPrev(payment)
    if (payment) {
      if (payment.id !== shown?.id) {
        setEditing(false)
        setTab('details')
        setReason('')
      }
      setShown(payment)
    }
  }

  const canChange = shown ? mayChange(actor, shown) : false

  return (
    <>
      <Drawer side="right" open={payment !== null} onOpenChange={(open) => { if (!open && !busy) { setEditing(false); onClose() } }}>
        <DrawerBackdrop className="shell-drawer__backdrop" />
        <DrawerContent className="user-drawer event-drawer">
          {shown && (
            <>
              <div className="user-drawer__head user-drawer__head--compact">
                <DrawerTitle className="user-drawer__title">{editing ? 'Edit payment' : shown.client.name}</DrawerTitle>
                <DrawerClose className="shell-icon-button" aria-label="Close details" title="Close" disabled={busy}>
                  <X aria-hidden="true" size={20} />
                </DrawerClose>
              </div>
              {editing ? (
                <EditForm
                  payment={shown}
                  actor={actor}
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
                    <TabsList aria-label="Payment sections" className="day-drawer__tabs">
                      <TabsTab value="details">Details</TabsTab>
                      <TabsTab value="history">History</TabsTab>
                    </TabsList>
                    <TabsPanel value="details" className="user-drawer__body event-drawer__body">
                      <PaymentDetails payment={shown} />
                    </TabsPanel>
                    <TabsPanel value="history" className="user-drawer__body">
                      {tab === 'history' && <PaymentHistory key={shown.updatedAt} payment={shown} />}
                    </TabsPanel>
                  </Tabs>
                  {canChange && (
                    <div className="user-drawer__foot">
                      <Button className="btn drawer-action" data-variant="primary" type="button" onClick={() => setEditing(true)}>
                        Edit
                      </Button>
                      <Button className="btn drawer-action" data-variant="danger" type="button" onClick={() => setConfirming(true)}>
                        Cancel payment
                      </Button>
                    </div>
                  )}
                </>
              )}
            </>
          )}
        </DrawerContent>
      </Drawer>

      {shown && canChange && (
        <Alert
          open={confirming}
          onOpenChange={setConfirming}
          title="Cancel this payment?"
          description={
            <>
              It stays in the table, marked Cancelled, and leaves every total. This can’t be undone.
              <label className="alert__reason">
                Reason (optional)
                <Input value={reason} maxLength={500} onValueChange={setReason} />
              </label>
            </>
          }
          confirmLabel="Cancel payment"
          pendingLabel="Cancelling…"
          cancelLabel="Keep it"
          tone="danger"
          onConfirm={async () => {
            const saved = await cancelPayment(shown.id, reason.trim() || undefined)
            toast.success('Payment cancelled')
            onChanged(saved)
          }}
        />
      )}
    </>
  )
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="drawer-row">
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  )
}

function PaymentDetails({ payment }: { payment: Payment }) {
  return (
    <>
      <section className="drawer-card" aria-labelledby="payment-card-what">
        <h3 id="payment-card-what" className="drawer-card__title">Payment</h3>
        <dl className="drawer-card__rows">
          <Row label="Date">{day(payment.paidOn)}</Row>
          <Row label="Client">
            {payment.client.name}
            {payment.client.phone ? ` · ${formatPhone(payment.client.phone)}` : ''}
          </Row>
          <Row label="Salon">{payment.salon.name}</Row>
          <Row label="Method">{methodLabel(payment.method)}</Row>
          <Row label="Status">{payment.status === 'paid' ? 'Paid' : 'Cancelled'}</Row>
          {payment.note && <Row label="Note">{payment.note}</Row>}
        </dl>
      </section>

      <section className="drawer-card" aria-labelledby="payment-card-amounts">
        <h3 id="payment-card-amounts" className="drawer-card__title">Amounts</h3>
        <dl className="drawer-card__rows">
          <Row label="Service">{rupees(payment.service)}</Row>
          <Row label="Product">{rupees(payment.product)}</Row>
          <Row label="Total">{rupees(payment.total)}</Row>
        </dl>
      </section>

      <section className="drawer-card" aria-labelledby="payment-card-who">
        <h3 id="payment-card-who" className="drawer-card__title">Recorded</h3>
        <dl className="drawer-card__rows">
          <Row label="By">{payment.recordedBy?.name ?? '—'}</Row>
          <Row label="When">{moment(payment.createdAt)}</Row>
        </dl>
      </section>

      {payment.status === 'cancelled' && (
        <section className="drawer-card" aria-labelledby="payment-card-cancelled">
          <h3 id="payment-card-cancelled" className="drawer-card__title">Cancelled</h3>
          <dl className="drawer-card__rows">
            <Row label="By">{payment.cancelledBy?.name ?? '—'}</Row>
            <Row label="When">{moment(payment.cancelledAt)}</Row>
            {payment.cancelReason && <Row label="Reason">{payment.cancelReason}</Row>}
          </dl>
        </section>
      )}
    </>
  )
}

function EditForm({
  payment,
  actor,
  onCancel,
  onSaved,
  onBusyChange,
}: {
  payment: Payment
  actor: Actor
  onCancel: () => void
  onSaved: (payment: Payment) => void
  onBusyChange: (busy: boolean) => void
}) {
  const [paidOn, setPaidOn] = useState(payment.paidOn)
  const [service, setService] = useState(String(payment.service))
  const [product, setProduct] = useState(String(payment.product))
  const [method, setMethod] = useState<PaymentMethod>(payment.method)
  const [note, setNote] = useState(payment.note ?? '')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function save() {
    const changes: PaymentEdit = {}
    const serviceAmount = Number(service || 0)
    const productAmount = Number(product || 0)
    if (paidOn !== payment.paidOn) changes.paidOn = paidOn
    if (serviceAmount !== payment.service) changes.service = serviceAmount
    if (productAmount !== payment.product) changes.product = productAmount
    if (method !== payment.method) changes.method = method
    if ((note.trim() || null) !== payment.note) changes.note = note.trim()
    if (!Object.keys(changes).length) {
      onCancel()
      return
    }
    if (serviceAmount + productAmount <= 0) {
      setError('Enter a service or product amount.')
      return
    }
    setPending(true)
    onBusyChange(true)
    setError(null)
    try {
      onSaved(await updatePayment(payment.id, changes))
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Could not save the payment.')
    } finally {
      setPending(false)
      onBusyChange(false)
    }
  }

  return (
    <form
      className="user-form user-form--compact"
      onSubmit={(event) => {
        event.preventDefault()
        void save()
      }}
      noValidate
    >
      <div className="user-drawer__body">
        {error && (
          <p className="user-form__error" role="alert">
            {error}
          </p>
        )}
        <PaymentFields
          actor={actor}
          paidOn={paidOn}
          method={method}
          service={service}
          product={product}
          note={note}
          disabled={pending}
          onPaidOn={setPaidOn}
          onMethod={setMethod}
          onService={setService}
          onProduct={setProduct}
          onNote={setNote}
        />
      </div>
      <div className="user-form__actions">
        <Button className="btn drawer-action" data-variant="neutral" type="button" disabled={pending} onClick={onCancel}>
          Cancel
        </Button>
        <Button className="btn drawer-action" data-variant="primary" type="submit" disabled={pending}>
          {pending ? 'Saving…' : 'Save'}
        </Button>
      </div>
    </form>
  )
}

function PaymentHistory({ payment }: { payment: Payment }) {
  const [pages, setPages] = useState<PaymentHistoryEntry[][]>([])
  const [hasMore, setHasMore] = useState(false)
  const [moreError, setMoreError] = useState<string | null>(null)
  const first = useLoad(`${payment.id}:${payment.updatedAt}`, () => paymentHistory(payment.id, 1))
  const entries = [...(first.data?.items ?? []), ...pages.flat()]

  async function more() {
    try {
      const next = await paymentHistory(payment.id, pages.length + 2)
      setPages((current) => [...current, next.items])
      setHasMore(next.hasMore)
    } catch (caught) {
      setMoreError(caught instanceof ApiError ? caught.message : 'Could not load more.')
    }
  }

  if (first.error) {
    return (
      <p className="user-form__error" role="alert">
        {first.error}
      </p>
    )
  }
  if (!first.data) return <Loader label="Loading history…" />
  if (!entries.length) return <EmptyState message="No history yet" />
  return (
    <>
      <HistoryTimeline
        items={entries.map((entry) => ({
          id: entry.id ?? `${entry.action}-${entry.createdAt}`,
          action: entry.action,
          title: historyTitle(entry),
          actor: entry.actor?.name ?? null,
          at: moment(entry.createdAt),
        }))}
      />
      {(pages.length ? hasMore : first.data.hasMore) && (
        <Button className="btn drawer-action" data-variant="secondary" type="button" onClick={() => void more()}>
          Load older
        </Button>
      )}
      {moreError && (
        <p className="user-form__error" role="alert">
          {moreError}
        </p>
      )}
    </>
  )
}

function historyTitle(entry: PaymentHistoryEntry): string {
  if (entry.action === 'created') return 'Recorded'
  if (entry.action === 'cancelled') return entry.meta.reason ? `Cancelled: ${entry.meta.reason}` : 'Cancelled'
  const changes = entry.meta.changes ?? []
  return changes.length ? `Changed ${changes.map((change) => change.field).join(', ')}` : 'Changed'
}
