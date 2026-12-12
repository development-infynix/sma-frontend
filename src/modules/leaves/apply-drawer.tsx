import { useState } from 'react'
import { Button } from '@ui-sdk/react/button'
import { Drawer, DrawerBackdrop, DrawerClose, DrawerContent, DrawerTitle } from '@ui-sdk/react/drawer'
import { Field, FieldLabel } from '@ui-sdk/react/field'
import { Input } from '@ui-sdk/react/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@ui-sdk/react/select'
import { X } from 'lucide-react'
import { applyLeave, getLeavePolicies, LEAVE_TYPES, leaveTypeLabel, type Half, type LeaveDetail, type LeaveType } from '@/api/leaves'
import { ApiError, type Actor } from '@/api/session'
import { addDays, todayInKolkata } from '@/lib/dates'
import { toast } from '@/lib/toast'
import { useLoad } from '@/lib/use-load'
import { countDays, daysLabel, leaveDates, weekdayDay } from './labels'

const HALVES: Array<{ value: Half; label: string }> = [
  { value: 'full', label: 'Full day' },
  { value: 'first', label: 'First half' },
  { value: 'second', label: 'Second half' },
]

/** Apply for one's own leave (leave-module.md L3); it goes to HR, or straight to admin for HR's own. */
export function ApplyLeaveDrawer({
  actor,
  open,
  onOpenChange,
  onApplied,
}: {
  actor: Actor
  open: boolean
  onOpenChange: (open: boolean) => void
  onApplied: (leave: LeaveDetail) => void
}) {
  const [busy, setBusy] = useState(false)
  const approver = actor.role === 'hr' ? 'admin' : 'HR'
  return (
    <Drawer side="right" open={open} onOpenChange={(next) => { if (!busy) onOpenChange(next) }}>
      <DrawerBackdrop className="shell-drawer__backdrop" />
      <DrawerContent className="user-drawer">
        <div className="user-drawer__head user-drawer__head--compact">
          <DrawerTitle className="user-drawer__title">Apply for an off day</DrawerTitle>
          <DrawerClose className="shell-icon-button" aria-label="Close" title="Close" disabled={busy}>
            <X aria-hidden="true" size={20} />
          </DrawerClose>
        </div>
        {open && (
          <ApplyForm
            approver={approver}
            onCancel={() => onOpenChange(false)}
            onBusyChange={setBusy}
            onApplied={(leave) => {
              toast.success(`Sent to ${approver}`, { description: `${leave.person.name} · ${leaveDates(leave)}` })
              onApplied(leave)
            }}
          />
        )}
      </DrawerContent>
    </Drawer>
  )
}

function ApplyForm({
  approver,
  onCancel,
  onBusyChange,
  onApplied,
}: {
  /** Who decides first: HR, or admin for HR's own. */
  approver: 'HR' | 'admin'
  onCancel: () => void
  onBusyChange: (busy: boolean) => void
  onApplied: (leave: LeaveDetail) => void
}) {
  const today = todayInKolkata()
  const rules = useLoad('leave-policies:apply', getLeavePolicies)
  const [type, setType] = useState<LeaveType>('casual')
  const [from, setFrom] = useState(() => addDays(today, 1))
  const [to, setTo] = useState(() => addDays(today, 1))
  const [half, setHalf] = useState<Half>('full')
  const [datesPicked, setDatesPicked] = useState(false)
  const [reason, setReason] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // A comp off is one day, for one day worked: it has no To date.
  const compOff = type === 'comp_off'
  const end = compOff ? from : to
  const reasonOptional = type === 'casual' || compOff
  const single = from === end
  const typeOptions = rules.data ? LEAVE_TYPES.filter((option) => rules.data!.leaveTypes.includes(option.value)) : LEAVE_TYPES
  // A type admin has switched off since: fall back to the first one on offer.
  if (rules.data && typeOptions.length && !typeOptions.some((option) => option.value === type)) setType(typeOptions[0]!.value)
  const notice = rules.data && !rules.data.noticeExempt.includes(type) ? rules.data.noticeDays : 0
  // Sick and emergency leave are applied for first; the certificate or proof follows, from the leave.
  const document = type === 'sick' ? 'medical certificate' : type === 'emergency' ? 'proof' : null
  const mandatory = type === 'sick' ? rules.data?.sickReportRequired : type === 'emergency' ? rules.data?.emergencyProofRequired : false
  const tooSoon = notice > 0 && Boolean(from) && from < addDays(today, notice)
  // Until the dates are picked, start on the earliest day the notice allows.
  if (!datesPicked && tooSoon) {
    setFrom(addDays(today, notice))
    setTo(addDays(today, notice))
  }
  const valid = Boolean(from && end && end >= from)
  const busy = pending

  async function submit() {
    if (!valid) return setError('The To date is before the From date.')
    if (!reasonOptional && !reason.trim()) return setError('Write the reason for the off day.')
    setPending(true)
    onBusyChange(true)
    setError(null)
    try {
      onApplied(
        await applyLeave({
          type,
          from,
          to: end,
          half: single ? half : 'full',
          reason: reason.trim() || undefined,
        }),
      )
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Could not send the application.')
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
        {rules.error && (
          <p className="user-form__error" role="alert">
            Could not load the leave policies ({rules.error}). The notice and document rules may not show here.
          </p>
        )}
        {error && (
          <p className="user-form__error" role="alert">
            {error}
          </p>
        )}
        <Field name="type">
          <FieldLabel>Type</FieldLabel>
          <Select items={typeOptions} value={type} onValueChange={(value) => setType(value as LeaveType)}>
            <SelectTrigger className="input sales-select" aria-label="Type" disabled={busy}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="clients-filter__menu">
              {typeOptions.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <div className="sales-form__pair">
          <Field name="from">
            <FieldLabel>{compOff ? 'Day off' : 'From'}</FieldLabel>
            <Input
              type="date"
              value={from}
              min={addDays(today, -7)}
              max={addDays(today, 30)}
              disabled={busy}
              onValueChange={(value) => {
                setDatesPicked(true)
                setFrom(value)
                if (value && (!to || to < value)) setTo(value)
              }}
            />
          </Field>
          {!compOff && (
            <Field name="to">
              <FieldLabel>To</FieldLabel>
              <Input type="date" value={to} min={from || undefined} disabled={busy} onValueChange={(value) => { setDatesPicked(true); setTo(value) }} />
            </Field>
          )}
        </div>
        {single && (
          <Field name="half">
          <FieldLabel>Full or half day</FieldLabel>
          <Select items={HALVES} value={half} onValueChange={(value) => setHalf(value as Half)}>
            <SelectTrigger className="input sales-select" aria-label="Full or half day" disabled={busy}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="clients-filter__menu">
              {HALVES.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        )}
        {notice > 0 && (
          <p className={tooSoon ? 'user-form__error' : 'leaves-days'} role={tooSoon ? 'alert' : undefined}>
            {leaveTypeLabel(type)} needs {notice} day{notice === 1 ? '' : 's'}' notice: start on {weekdayDay(addDays(today, notice))} or later.
          </p>
        )}
        {type === 'casual' && rules.data && rules.data.casualPerMonth > 0 && (
          <p className="leaves-days">
            Casual leave: {rules.data.casualPerMonth} a month. A rejected or cancelled one frees the place.
          </p>
        )}
        <p className="leaves-days" aria-live="polite">
          {valid ? `${daysLabel(countDays(from, end, single ? half : 'full'))} · ${leaveDates({ from, to: end, half: single ? half : 'full' })}` : 'The To date is before the From date.'}
        </p>
        <label className="event-form__textarea">
          {reasonOptional ? 'Reason (optional)' : 'Reason'}
          <textarea value={reason} rows={3} maxLength={1000} disabled={busy} placeholder="e.g. Fever, doctor advised rest" onChange={(event) => setReason(event.target.value)} />
        </label>
        {compOff && (
          <p className="leaves-later">Send this now, then open this off day and pick the day you worked, earlier in the same month. {approver === 'HR' ? 'HR' : 'Admin'} approves a comp off only after that.</p>
        )}
        {document && (
          <p className="leaves-later">
            {mandatory
              ? `Send this now. Once you have the ${document}, open this off day and submit it: ${approver} approves ${type} leave only after that.`
              : `Send this now. If you get a ${document}, open this off day and submit it there.`}
          </p>
        )}
      </div>
      <div className="user-form__actions">
        <Button className="btn drawer-action" data-variant="neutral" type="button" disabled={busy} onClick={onCancel}>
          Cancel
        </Button>
        <Button className="btn drawer-action" data-variant="primary" type="submit" disabled={busy}>
          {pending ? 'Sending…' : `Send to ${approver}`}
        </Button>
      </div>
    </form>
  )
}
