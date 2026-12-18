import { useState, type FormEvent } from 'react'
import { Button } from '@ui-sdk/react/button'
import { Drawer, DrawerBackdrop, DrawerClose, DrawerContent, DrawerTitle } from '@ui-sdk/react/drawer'
import { Field, FieldLabel } from '@ui-sdk/react/field'
import { Input } from '@ui-sdk/react/input'
import { Radio, RadioGroup, RadioIndicator } from '@ui-sdk/react/radio'
import { X } from 'lucide-react'
import { createDeepCleans, type DeepCleanSummary } from '@/api/deepclean'
import { getPointsRules, pointsLabel, type PointsApplications } from '@/api/points'
import { ApiError, type SalonSummary } from '@/api/session'
import { Loader } from '@/defaultcomponents/loader'
import { formatDay, todayInKolkata } from '@/lib/dates'
import { toast } from '@/lib/toast'
import { useLoad } from '@/lib/use-load'
import { filledRows, ItemRows, newRow, type ItemRow } from './item-rows'

type Props = { salons: SalonSummary[]; onClose: () => void; onCreated: (made: DeepCleanSummary[]) => void }

/** Admin and cluster managers: a deep clean for each salon chosen, on one date. */
export function CreateDrawer({ open, ...props }: Props & { open: boolean }) {
  const [busy, setBusy] = useState(false)
  // Read each time it opens: the points may have just been changed in Rewards.
  const rules = useLoad(open ? 'rules' : null, getPointsRules)
  return (
    <Drawer side="right" open={open} onOpenChange={(next, details) => {
      if (next) return
      if (busy) details.cancel()
      else props.onClose()
    }}>
      <DrawerBackdrop className="shell-drawer__backdrop" />
      <DrawerContent className="user-drawer">
        <div className="user-drawer__head user-drawer__head--compact">
          <DrawerTitle className="user-drawer__title">New deep clean</DrawerTitle>
          <DrawerClose className="shell-icon-button" aria-label="Close new deep clean" title="Close" disabled={busy}>
            <X aria-hidden="true" size={20} />
          </DrawerClose>
        </div>
        {rules.data ? (
          <CreateForm {...props} rule={rules.data.applications.deepClean} onBusyChange={setBusy} />
        ) : (
          <div className="user-drawer__body">
            {rules.error ? <p className="user-form__error" role="alert">{rules.error}</p> : <Loader label="Loading…" />}
          </div>
        )}
      </DrawerContent>
    </Drawer>
  )
}

function CreateForm({ salons, rule, onClose, onCreated, onBusyChange }: Props & {
  rule: PointsApplications['deepClean']
  onBusyChange: (busy: boolean) => void
}) {
  const today = todayInKolkata()
  const [chosen, setChosen] = useState<string[]>(salons.length === 1 ? [salons[0]!.id] : [])
  const [date, setDate] = useState(today)
  // With no default set, only custom points are possible.
  const [use, setUse] = useState<'default' | 'custom'>(rule.custom && !rule.points ? 'custom' : 'default')
  const [points, setPoints] = useState('')
  const [rows, setRows] = useState<ItemRow[]>(() => [newRow()])
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const custom = rule.on && rule.custom && use === 'custom'
  const own = /^\d{1,5}$/.test(points.trim()) && Number(points) >= 1 && Number(points) <= 10_000 ? Number(points) : null
  const noDefault = rule.on && !rule.custom && !rule.points
  const items = filledRows(rows)
  const ready = chosen.length > 0 && items.length > 0 && date >= today && (!custom || own !== null) && !noDefault

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!ready || pending) return
    setPending(true)
    onBusyChange(true)
    setError(null)
    try {
      const made = await createDeepCleans({ salonIds: chosen, date, points: custom ? own : null, items })
      toast.success(made.length === 1 ? 'Deep clean created' : `${made.length} deep cleans created`, { description: formatDay(date) })
      onBusyChange(false)
      onCreated(made)
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Could not create it. Try again.')
      setPending(false)
      onBusyChange(false)
    }
  }

  return (
    <form className="user-form deep-clean-form" onSubmit={(event) => void submit(event)} noValidate>
      <div className="user-form__body">
        {error && <p className="user-form__error" role="alert">{error}</p>}
        <fieldset className="deep-clean-form__salons" disabled={pending}>
          <legend>Salons</legend>
          {salons.length > 1 && (
            <label className="event-form__check salon-list__all">
              <input
                type="checkbox"
                checked={chosen.length === salons.length}
                onChange={(event) => setChosen(event.target.checked ? salons.map((salon) => salon.id) : [])}
              />
              All salons
            </label>
          )}
          {salons.map((salon) => (
            <label className="event-form__check" key={salon.id}>
              <input
                type="checkbox"
                checked={chosen.includes(salon.id)}
                onChange={(event) => setChosen(event.target.checked ? [...chosen, salon.id] : chosen.filter((id) => id !== salon.id))}
              />
              {salon.name}
            </label>
          ))}
        </fieldset>
        <Field name="date">
          <FieldLabel>Date</FieldLabel>
          <Input type="date" min={today} value={date} disabled={pending} onValueChange={(value) => setDate(String(value))} />
        </Field>
        <section className="deep-clean-form__part" aria-labelledby="deep-clean-tasks">
          <h3 id="deep-clean-tasks">Items to tick</h3>
          <p className="event-form__hint">What to make sure is covered. The salon manager ticks each one.</p>
          <ItemRows rows={rows} disabled={pending} onChange={setRows} />
        </section>
        <div className="deep-clean-form__part">
          <h3 id="deep-clean-points">Points</h3>
          {!rule.on ? (
            <p className="event-form__hint">Deep clean points are switched off in Rewards, so it gives none.</p>
          ) : noDefault ? (
            <p className="user-form__error" role="alert">No default points are set. Admin sets them in Rewards, Applications.</p>
          ) : !rule.custom ? (
            <p className="event-form__hint">{pointsLabel(rule.points!)} each for the salon's staff and manager, once approved.</p>
          ) : (
            <>
              <RadioGroup
                className="report-settings__chain-options"
                aria-labelledby="deep-clean-points"
                value={use}
                disabled={pending}
                onValueChange={(next) => { if (next === 'default' || next === 'custom') setUse(next) }}
              >
                <label className="report-settings__chain-option" data-selected={use === 'default' || undefined}>
                  <Radio value="default" disabled={!rule.points}><RadioIndicator /></Radio>
                  <span>
                    <strong>Use default points</strong>
                    <span className="menu-switch__why">
                      {rule.points ? `${pointsLabel(rule.points)} for each person` : 'Not set yet. Admin sets it in Rewards, Applications.'}
                    </span>
                  </span>
                </label>
                <label className="report-settings__chain-option" data-selected={use === 'custom' || undefined}>
                  <Radio value="custom"><RadioIndicator /></Radio>
                  <span>
                    <strong>Custom points</strong>
                    <span className="menu-switch__why">Your own total for this deep clean, for example more for extra work.</span>
                  </span>
                </label>
              </RadioGroup>
              {custom && (
                <Field name="points">
                  <FieldLabel>Points for each person</FieldLabel>
                  <Input
                    inputMode="numeric"
                    maxLength={5}
                    placeholder="For example: 50"
                    aria-invalid={(points.trim() !== '' && own === null) || undefined}
                    value={points}
                    disabled={pending}
                    onValueChange={(value) => setPoints(String(value))}
                  />
                </Field>
              )}
              {custom && points.trim() !== '' && own === null && (
                <p className="user-form__error" role="alert">Points are a whole number from 1 to 10000.</p>
              )}
            </>
          )}
        </div>
      </div>
      <div className="user-drawer__foot">
        <Button className="btn drawer-action" data-variant="neutral" type="button" disabled={pending} onClick={onClose}>Cancel</Button>
        <Button className="btn drawer-action" data-variant="primary" type="submit" disabled={pending || !ready}>
          {pending ? 'Creating…' : 'Create'}
        </Button>
      </div>
    </form>
  )
}
