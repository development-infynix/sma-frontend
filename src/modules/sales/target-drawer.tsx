import { useState } from 'react'
import { Button } from '@ui-sdk/react/button'
import { Drawer, DrawerBackdrop, DrawerClose, DrawerContent, DrawerTitle } from '@ui-sdk/react/drawer'
import { Field, FieldLabel } from '@ui-sdk/react/field'
import { Input } from '@ui-sdk/react/input'
import { Download, X } from 'lucide-react'
import { getTargets, rupees, saveTarget, type TargetSalon, type TargetsView } from '@/api/sales'
import { ApiError } from '@/api/session'
import { Loader } from '@/defaultcomponents/loader'
import { toast } from '@/lib/toast'
import { useLoad } from '@/lib/use-load'
import { monthLabel, previousMonth, previousMonthName, shortDay } from './labels'

const MAX_AMOUNT = 999_999_999

/** Whole rupees only: digits, no leading zeros, at most 9 figures. */
const rupeeDigits = (text: string) => text.replace(/[^\d]/g, '').replace(/^0+(?=\d)/, '').slice(0, 9)

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="drawer-row">
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  )
}

/**
 * One salon's target for the month (sales-module.md §2.2): admin sets it here while the month is
 * open, or imports the salon's target from the month before; everyone else reads it. Last month's
 * target is shown under it for comparison.
 */
export function TargetDrawer({
  salon,
  view,
  canEdit,
  onClose,
  onSaved,
}: {
  salon: TargetSalon | null
  view: TargetsView
  canEdit: boolean
  onClose: () => void
  onSaved: () => void
}) {
  const [busy, setBusy] = useState(false)
  return (
    <Drawer side="right" open={salon !== null} onOpenChange={(open) => !open && !busy && onClose()}>
      <DrawerBackdrop className="shell-drawer__backdrop" />
      <DrawerContent className="user-drawer">
        {salon && (
          <>
            <div className="user-drawer__head user-drawer__head--compact">
              <DrawerTitle className="user-drawer__title">{salon.name}</DrawerTitle>
              <DrawerClose className="shell-icon-button" aria-label="Close target" title="Close" disabled={busy}>
                <X aria-hidden="true" size={20} />
              </DrawerClose>
            </div>
            <TargetBody key={`${salon.id}:${view.month}`} salon={salon} view={view} canEdit={canEdit} onBusyChange={setBusy} onCancel={onClose} onSaved={onSaved} />
          </>
        )}
      </DrawerContent>
    </Drawer>
  )
}

function TargetBody({
  salon,
  view,
  canEdit,
  onBusyChange,
  onCancel,
  onSaved,
}: {
  salon: TargetSalon
  view: TargetsView
  canEdit: boolean
  onBusyChange: (busy: boolean) => void
  onCancel: () => void
  onSaved: () => void
}) {
  const month = view.month.slice(0, 7)
  const before = previousMonth(month)
  const beforeName = previousMonthName(month)
  const last = useLoad(`targets:${before}`, () => getTargets(before))
  const lastSalon = last.data?.salons.find((item) => item.id === salon.id)
  const lastTotal = lastSalon ? lastSalon.service + lastSalon.product : 0

  const [service, setService] = useState(salon.service ? String(salon.service) : '')
  const [product, setProduct] = useState(salon.product ? String(salon.product) : '')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [focused, setFocused] = useState<string | null>(null)
  const nextService = Number(service || 0)
  const nextProduct = Number(product || 0)
  const changed = nextService !== salon.service || nextProduct !== salon.product
  const total = salon.service + salon.product

  function importLast() {
    if (!lastSalon) return
    setService(lastSalon.service ? String(lastSalon.service) : '')
    setProduct(lastSalon.product ? String(lastSalon.product) : '')
    setError(null)
  }

  async function save() {
    if (nextService > MAX_AMOUNT || nextProduct > MAX_AMOUNT) return setError('Targets go up to ₹99,99,99,999.')
    setPending(true)
    onBusyChange(true)
    setError(null)
    try {
      await saveTarget(salon.id, month, { service: nextService, product: nextProduct })
      toast.success(nextService + nextProduct === 0 ? 'Target cleared' : 'Target saved', { description: `${salon.name}, ${monthLabel(month)}` })
      onSaved()
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Could not save the target.')
    } finally {
      setPending(false)
      onBusyChange(false)
    }
  }

  const money = (name: string, label: string, value: string, set: (value: string) => void) => (
    <Field name={name}>
      <FieldLabel>{label}</FieldLabel>
      <span className="sales-money sales-money--full">
        <span className="sales-money__sign" aria-hidden="true">
          ₹
        </span>
        <Input
          className="input sales-money__input"
          inputMode="numeric"
          placeholder="0"
          value={focused === name || !value ? value : Number(value).toLocaleString('en-IN')}
          disabled={pending}
          onFocus={() => setFocused(name)}
          onBlur={() => setFocused(null)}
          onValueChange={(next) => set(rupeeDigits(next))}
        />
      </span>
    </Field>
  )

  const imported = lastSalon !== undefined && lastSalon.service === nextService && lastSalon.product === nextProduct
  const lastCard = (
    <section className="drawer-card" aria-labelledby="target-card-last">
      <div className="target-drawer__head">
        <h3 id="target-card-last" className="drawer-card__title">{monthLabel(before)}</h3>
        {canEdit && lastSalon && lastTotal > 0 && (
          <Button className="btn drawer-action target-drawer__import" data-variant="neutral" type="button" disabled={pending || imported} onClick={importLast}>
            <Download aria-hidden="true" size={14} />
            {imported ? 'Imported' : 'Import'}
          </Button>
        )}
      </div>
      {last.error ? (
        <p className="drawer-card__empty">{last.error}</p>
      ) : lastSalon && lastTotal > 0 ? (
        <dl className="drawer-card__rows">
          <Row label="Service">{rupees(lastSalon.service)}</Row>
          <Row label="Product">{rupees(lastSalon.product)}</Row>
          <Row label="Total">{rupees(lastTotal)}</Row>
        </dl>
      ) : (
        <p className="drawer-card__empty">No target was set for {beforeName}.</p>
      )}
    </section>
  )

  const salonCard = (
    <section className="drawer-card" aria-labelledby="target-card-salon">
      <h3 id="target-card-salon" className="drawer-card__title">Salon</h3>
      <dl className="drawer-card__rows">
        <Row label="Manager">{salon.managerName ?? 'No manager yet'}</Row>
        <Row label="Cluster">{salon.clusterName ?? 'No cluster'}</Row>
        <Row label="Targets">{view.open ? `Open until ${shortDay(view.closesOn)}` : `Closed on ${shortDay(view.closesOn)}`}</Row>
      </dl>
    </section>
  )

  if (!last.data && !last.error) {
    return (
      <div className="user-drawer__body">
        <Loader label="Loading target…" />
      </div>
    )
  }

  if (!canEdit) {
    return (
      <div className="user-drawer__body">
        <section className="drawer-card" aria-labelledby="target-card-month">
          <h3 id="target-card-month" className="drawer-card__title">{monthLabel(month)}</h3>
          {total > 0 ? (
            <dl className="drawer-card__rows">
              <Row label="Service">{rupees(salon.service)}</Row>
              <Row label="Product">{rupees(salon.product)}</Row>
              <Row label="Total">{rupees(total)}</Row>
            </dl>
          ) : (
            <p className="drawer-card__empty">No target set for {monthLabel(month)}.</p>
          )}
        </section>
        {lastCard}
        {salonCard}
      </div>
    )
  }

  return (
    <form
      className="user-form user-form--compact"
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        void save()
      }}
    >
      <div className="user-drawer__body">
        {error && (
          <p className="user-form__error" role="alert">
            {error}
          </p>
        )}
        <section className="drawer-card" aria-labelledby="target-card-month">
          <h3 id="target-card-month" className="drawer-card__title">{monthLabel(month)}</h3>
          <div className="target-drawer__fields">
            <div className="sales-form__pair">
              {money('service', 'Service', service, setService)}
              {money('product', 'Product', product, setProduct)}
            </div>
            <p className="sales-form__total" aria-live="polite">
              <span>Total</span>
              <strong>{rupees(nextService + nextProduct)}</strong>
            </p>
          </div>
        </section>
        {lastCard}
        {salonCard}
      </div>
      <div className="user-form__actions">
        <Button className="btn drawer-action" data-variant="neutral" type="button" disabled={pending} onClick={onCancel}>
          Cancel
        </Button>
        <Button className="btn drawer-action" data-variant="primary" type="submit" disabled={pending || !changed}>
          {pending ? 'Saving…' : 'Save'}
        </Button>
      </div>
    </form>
  )
}
