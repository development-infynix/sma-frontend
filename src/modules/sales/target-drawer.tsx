import { useState } from 'react'
import { Button } from '@ui-sdk/react/button'
import { Drawer, DrawerBackdrop, DrawerClose, DrawerContent, DrawerTitle } from '@ui-sdk/react/drawer'
import { Field, FieldLabel } from '@ui-sdk/react/field'
import { Input } from '@ui-sdk/react/input'
import { Download, Pencil, X } from 'lucide-react'
import { getRoles, getTargets, rupees, saveTarget, type Amounts, type SalonRoles, type TargetSalon, type TargetsView } from '@/api/sales'
import { ApiError } from '@/api/session'
import { Loader } from '@/defaultcomponents/loader'
import { toast } from '@/lib/toast'
import { useLoad } from '@/lib/use-load'
import { monthLabel, previousMonth, shortDay } from './labels'

/** Whole rupees only: digits, no leading zeros, at most 9 figures. */
const rupeeDigits = (text: string) => text.replace(/[^\d]/g, '').replace(/^0+(?=\d)/, '').slice(0, 9)
const digits = (value: number) => (value ? String(value) : '')
const totalOf = (amounts: Amounts) => amounts.service + amounts.product
const staffWord = (count: number) => `${count} staff`

function Row({ label, children }: { label: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="drawer-row">
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  )
}

/** A whole-rupee field with the ₹ sign inside; grouped (₹6,00,000) except while it is being typed in. */
function MoneyField({ name, label, value, disabled, onChange }: { name: string; label: string; value: string; disabled: boolean; onChange: (value: string) => void }) {
  const [focused, setFocused] = useState(false)
  return (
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
          value={focused || !value ? value : Number(value).toLocaleString('en-IN')}
          disabled={disabled}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onValueChange={(next) => onChange(rupeeDigits(next))}
        />
      </span>
    </Field>
  )
}

/**
 * One salon's target for the month (sales-module.md §2.2, S19). Once the salon has a target the
 * drawer opens in **view** mode: the salon's progress, then the salon manager's and each staff
 * member's (paid sales they recorded against their role's target). Admin, while the month is open,
 * switches to **edit** mode to change the salon manager's target and the one every staff member is to
 * reach; a salon with no target yet opens straight in edit mode.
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

type BodyProps = {
  salon: TargetSalon
  view: TargetsView
  canEdit: boolean
  onBusyChange: (busy: boolean) => void
  onCancel: () => void
  onSaved: () => void
}

type Shared = {
  month: string
  before: string
  lastSalon: TargetSalon | undefined
  lastError?: string
  roles: SalonRoles
}

/** Loads last month's salon targets and this salon's role targets and people, then shows view or edit mode. */
function TargetBody(props: BodyProps) {
  const { salon, view, canEdit } = props
  const month = view.month.slice(0, 7)
  const before = previousMonth(month)
  const last = useLoad(`targets:${before}`, () => getTargets(before))
  const roles = useLoad(`roles:${salon.id}:${month}`, () => getRoles(salon.id, month))
  const hasTarget = totalOf(salon) > 0
  const [editing, setEditing] = useState(canEdit && !hasTarget)

  if ((!last.data && !last.error) || (!roles.data && !roles.error)) {
    return (
      <div className="user-drawer__body">
        <Loader label="Loading target…" />
      </div>
    )
  }
  if (!roles.data) {
    return (
      <div className="user-drawer__body">
        <p className="user-form__error" role="alert">
          {roles.error}
        </p>
      </div>
    )
  }

  const lastSalon = last.data?.salons.find((item) => item.id === salon.id)
  const shared = { month, before, lastSalon, lastError: last.error, roles: roles.data }
  if (canEdit && editing) {
    // Cancel goes back to view mode when there is a target to view, else closes the drawer.
    return <TargetForm {...props} {...shared} onCancel={hasTarget ? () => setEditing(false) : props.onCancel} />
  }
  return <TargetView {...props} {...shared} onEdit={canEdit ? () => setEditing(true) : undefined} />
}

/** Sales against a target: the bar stops at full, the percentage does not; green once reached. */
function Progress({ achieved, target }: { achieved: number; target: number }) {
  const percent = target > 0 ? Math.round((achieved / target) * 100) : 0
  return (
    <span className="target-progress">
      <span className="sales-card__bar" data-done={(target > 0 && percent >= 100) || undefined} aria-hidden="true">
        <span style={{ width: `${Math.min(percent, 100)}%` }} />
      </span>
      <span className="target-progress__figures">
        <span>
          <strong>{rupees(achieved)}</strong>
          {target > 0 ? ` of ${rupees(target)}` : ' · no target'}
        </span>
        {target > 0 && <span className="target-progress__percent">{percent}%</span>}
      </span>
    </span>
  )
}

function TargetView({ salon, view, month, before, lastSalon, lastError, roles, onEdit }: BodyProps & Shared & { onEdit?: () => void }) {
  const salonTarget = totalOf(salon)
  const targetOf = (role: 'manager' | 'staff') => totalOf(roles[role])
  return (
    <>
      <div className="user-drawer__body">
        <section className="drawer-card" aria-labelledby="target-card-month">
          <h3 id="target-card-month" className="drawer-card__title">
            {monthLabel(month)}: salon
          </h3>
          <div className="target-progress-card">
            <Progress achieved={salon.achieved} target={salonTarget} />
          </div>
          <dl className="drawer-card__rows">
            <Row label="Service target">{rupees(salon.service)}</Row>
            <Row label="Product target">{rupees(salon.product)}</Row>
          </dl>
        </section>

        <section className="drawer-card" aria-labelledby="target-card-people">
          <h3 id="target-card-people" className="drawer-card__title">
            Team
          </h3>
          {roles.people.length === 0 ? (
            <p className="drawer-card__empty">No salon manager or staff at this salon yet.</p>
          ) : (
            <ul className="target-people">
              {roles.people.map((person) => (
                <li key={person.userId} className="target-people__person">
                  <span className="target-people__who">
                    <span className="target-people__name">{person.name}</span>
                    <span className="target-people__role">{person.role === 'manager' ? 'Salon manager' : 'Staff'}</span>
                  </span>
                  <Progress achieved={person.achieved} target={targetOf(person.role)} />
                </li>
              ))}
            </ul>
          )}
          <p className="target-drawer__note">Sales are the paid payments each person recorded at this salon this month.</p>
        </section>

        <section className="drawer-card" aria-labelledby="target-card-roles">
          <h3 id="target-card-roles" className="drawer-card__title">
            Role targets
          </h3>
          <dl className="drawer-card__rows">
            <Row label="Salon manager">{rupees(targetOf('manager'))}</Row>
            <Row label="Each staff member">{rupees(targetOf('staff'))}</Row>
          </dl>
        </section>

        <LastCard before={before} lastSalon={lastSalon} lastError={lastError} />
        <SalonCard salon={salon} view={view} />
      </div>
      {onEdit && (
        <div className="user-form__actions">
          <Button className="btn drawer-action" data-variant="primary" type="button" onClick={onEdit}>
            <Pencil aria-hidden="true" size={14} />
            Edit targets
          </Button>
        </div>
      )}
    </>
  )
}

/** The salon's target: the manager's (when it has one) plus the staff target times its staff (S19). */
function salonSum(roles: SalonRoles, manager: Amounts, staff: Amounts): Amounts {
  const managers = roles.managerName ? 1 : 0
  return {
    service: manager.service * managers + staff.service * roles.staffCount,
    product: manager.product * managers + staff.product * roles.staffCount,
  }
}

/** The salon's target, docked above the drawer's footer: live while admin types (S19). */
function SalonSum({ month, sum }: { month: string; sum: Amounts }) {
  return (
    <div className="target-drawer__sum" aria-live="polite">
      <span className="target-drawer__sum-label">{monthLabel(month)} salon target</span>
      <span className="target-drawer__sum-split">
        {rupees(sum.service)} service · {rupees(sum.product)} product
      </span>
      <strong className="target-drawer__sum-total">{rupees(totalOf(sum))}</strong>
    </div>
  )
}

function RoleHead({ id, title, aside }: { id: string; title: string; aside: string }) {
  return (
    <div className="target-drawer__head">
      <h3 id={id} className="drawer-card__title">
        {title}
      </h3>
      <span className="target-role__aside">{aside}</span>
    </div>
  )
}

type Draft = { service: string; product: string }
const draftOf = (target: Amounts): Draft => ({ service: digits(target.service), product: digits(target.product) })
const amountsOf = (draft: Draft): Amounts => ({ service: Number(draft.service || 0), product: Number(draft.product || 0) })
const same = (a: Amounts, b: Amounts) => a.service === b.service && a.product === b.product

function TargetForm({ salon, view, onBusyChange, onCancel, onSaved, month, before, lastSalon, lastError, roles }: BodyProps & Shared) {
  const [manager, setManager] = useState<Draft>(() => draftOf(roles.manager))
  const [staff, setStaff] = useState<Draft>(() => draftOf(roles.staff))
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const next = { manager: amountsOf(manager), staff: amountsOf(staff) }
  const sum = salonSum(roles, next.manager, next.staff)
  const changed = !same(next.manager, roles.manager) || !same(next.staff, roles.staff)
  const lastManager = { service: roles.manager.lastService, product: roles.manager.lastProduct }
  const lastStaff = { service: roles.staff.lastService, product: roles.staff.lastProduct }
  const hasLast = totalOf(lastManager) + totalOf(lastStaff) > 0
  const imported = hasLast && same(next.manager, lastManager) && same(next.staff, lastStaff)

  function importLast() {
    setManager(draftOf(lastManager))
    setStaff(draftOf(lastStaff))
    setError(null)
  }

  async function save() {
    setPending(true)
    onBusyChange(true)
    setError(null)
    try {
      await saveTarget(salon.id, month, next)
      toast.success('Targets saved', { description: `${salon.name}, ${monthLabel(month)}: ${rupees(totalOf(sum))}` })
      onSaved()
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Could not save the targets.')
    } finally {
      setPending(false)
      onBusyChange(false)
    }
  }

  const fields = (role: string, draft: Draft, set: (draft: Draft) => void) => (
    <div className="sales-form__pair">
      <MoneyField name={`${role}-service`} label="Service" value={draft.service} disabled={pending} onChange={(value) => set({ ...draft, service: value })} />
      <MoneyField name={`${role}-product`} label="Product" value={draft.product} disabled={pending} onChange={(value) => set({ ...draft, product: value })} />
    </div>
  )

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
        <section className="drawer-card" aria-labelledby="target-role-manager">
          <RoleHead id="target-role-manager" title="Salon manager" aside={roles.managerName ?? 'Not assigned'} />
          <div className="target-drawer__fields" role="group" aria-labelledby="target-role-manager">
            {fields('manager', manager, setManager)}
          </div>
        </section>

        <section className="drawer-card" aria-labelledby="target-role-staff">
          <RoleHead id="target-role-staff" title="Staff" aside={staffWord(roles.staffCount)} />
          <div className="target-drawer__fields" role="group" aria-labelledby="target-role-staff">
            {fields('staff', staff, setStaff)}
            <p className="sales-form__total" aria-live="polite">
              <span>Total for {staffWord(roles.staffCount)}</span>
              <strong>{rupees(totalOf(next.staff) * roles.staffCount)}</strong>
            </p>
          </div>
        </section>

        <LastCard
          before={before}
          lastSalon={lastSalon}
          lastError={lastError}
          action={
            hasLast && (
              <Button className="btn drawer-action target-drawer__import" data-variant="neutral" type="button" disabled={pending || imported} onClick={importLast}>
                <Download aria-hidden="true" size={14} />
                {imported ? 'Imported' : 'Import'}
              </Button>
            )
          }
        />
        <SalonCard salon={salon} view={view} />
      </div>
      <SalonSum month={month} sum={sum} />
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

function LastCard({ before, lastSalon, lastError, action }: { before: string; lastSalon: TargetSalon | undefined; lastError?: string; action?: React.ReactNode }) {
  const lastTotal = lastSalon ? totalOf(lastSalon) : 0
  return (
    <section className="drawer-card" aria-labelledby="target-card-last">
      <div className="target-drawer__head">
        <h3 id="target-card-last" className="drawer-card__title">
          {monthLabel(before)}
        </h3>
        {action}
      </div>
      {lastError ? (
        <p className="drawer-card__empty">{lastError}</p>
      ) : lastSalon && lastTotal > 0 ? (
        <dl className="drawer-card__rows">
          <Row label="Service">{rupees(lastSalon.service)}</Row>
          <Row label="Product">{rupees(lastSalon.product)}</Row>
          <Row label="Total">{rupees(lastTotal)}</Row>
        </dl>
      ) : (
        <p className="drawer-card__empty">No salon target was set for {monthLabel(before)}.</p>
      )}
    </section>
  )
}

function SalonCard({ salon, view }: { salon: TargetSalon; view: TargetsView }) {
  return (
    <section className="drawer-card" aria-labelledby="target-card-salon">
      <h3 id="target-card-salon" className="drawer-card__title">
        Salon
      </h3>
      <dl className="drawer-card__rows">
        <Row label="Manager">{salon.managerName ?? 'No manager yet'}</Row>
        <Row label="Cluster">{salon.clusterName ?? 'No cluster'}</Row>
        <Row label="Targets">{view.open ? `Open until ${shortDay(view.closesOn)}` : `Closed on ${shortDay(view.closesOn)}`}</Row>
      </dl>
    </section>
  )
}
