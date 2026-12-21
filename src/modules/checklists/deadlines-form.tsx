import { useState, type FormEvent } from 'react'
import { Button } from '@ui-sdk/react/button'
import { Field, FieldDescription, FieldLabel } from '@ui-sdk/react/field'
import { Checkbox, CheckboxIndicator } from '@ui-sdk/react/checkbox'
import { Input } from '@ui-sdk/react/input'
import { Switch, SwitchThumb } from '@ui-sdk/react/switch'
import { Check } from 'lucide-react'
import { getDeadlines, saveDeadlines, type Deadlines } from '@/api/checklists'
import { ApiError } from '@/api/session'
import { Loader } from '@/defaultcomponents/loader'
import { Tooltip } from '@/defaultcomponents/tooltip'
import { clockLabel, weekdayInKolkata } from '@/lib/dates'
import { toast } from '@/lib/toast'
import { useLoad } from '@/lib/use-load'

/** Monday first, as the week is read here; values are JS weekdays (0 Sunday). */
const WEEK = [
  [1, 'Monday'],
  [2, 'Tuesday'],
  [3, 'Wednesday'],
  [4, 'Thursday'],
  [5, 'Friday'],
  [6, 'Saturday'],
  [0, 'Sunday'],
] as const

/**
 * Admin config: weekdays with no checklist, and when the day's checklist closes for salon managers, and when its approvals close
 * (India time, every day). Empty means no limit; the server enforces both.
 */
export function DeadlinesForm({ active, onCancel }: { active: boolean; onCancel: () => void }) {
  const loaded = useLoad(active ? 'deadlines' : null, getDeadlines)
  return loaded.data ? (
    <DeadlinesFields
      key={`${loaded.data.submitBy}|${loaded.data.approveBy}|${loaded.data.exemptDays.join(',')}|${loaded.data.adminApproval}|${loaded.data.clusterApproval}`}
      saved={loaded.data}
      onSaved={loaded.set}
      onCancel={onCancel}
    />
  ) : loaded.error ? (
    <div className="user-drawer__body">
      <p className="user-form__error" role="alert">
        {loaded.error}
      </p>
    </div>
  ) : (
    <div className="user-drawer__body">
      <Loader fill label="Loading config…" />
    </div>
  )
}

function DeadlinesFields({
  saved,
  onSaved,
  onCancel,
}: {
  saved: Deadlines
  onSaved: (deadlines: Deadlines) => void
  onCancel: () => void
}) {
  const [submitBy, setSubmitBy] = useState(saved.submitBy ?? '')
  const [approveBy, setApproveBy] = useState(saved.approveBy ?? '')
  const [exempt, setExempt] = useState<number[]>(saved.exemptDays)
  const [adminApproval, setAdminApproval] = useState(saved.adminApproval)
  const [clusterApproval, setClusterApproval] = useState(saved.clusterApproval)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const todayWeekday = weekdayInKolkata()
  const changed =
    submitBy !== (saved.submitBy ?? '') ||
    approveBy !== (saved.approveBy ?? '') ||
    adminApproval !== saved.adminApproval ||
    clusterApproval !== saved.clusterApproval ||
    [...exempt].sort((a, b) => a - b).join(',') !== [...saved.exemptDays].sort((a, b) => a - b).join(',')
  const everyDayOff = exempt.length === 7
  const order =
    submitBy && approveBy && approveBy <= submitBy ? 'Approvals must close after the checklists close.' : null

  async function save(event: FormEvent) {
    event.preventDefault()
    if (order || everyDayOff) return
    setPending(true)
    setError(null)
    try {
      const next = await saveDeadlines({
        submitBy: submitBy || null,
        approveBy: approveBy || null,
        exemptDays: exempt,
        adminApproval,
        clusterApproval,
      })
      onSaved(next)
      toast.success('Config saved', {
        description: `Checklists close ${next.submitBy ? `at ${clockLabel(next.submitBy)}` : 'never'}; approvals close ${next.approveBy ? `at ${clockLabel(next.approveBy)}` : 'never'}.`,
      })
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Could not save. Try again.')
    } finally {
      setPending(false)
    }
  }

  return (
    // The fields scroll; Cancel and Save stay in the drawer's footer.
    <form className="deadlines-form" onSubmit={(event) => void save(event)}>
      <div className="user-drawer__body deadlines-form__body">
        <p className="menu-switches__intro">India time, every day. Leave a time empty for no limit.</p>
        {(error ?? order) && (
          <p className="user-form__error" role="alert">
            {error ?? order}
          </p>
        )}
        <section className="drawer-card" aria-labelledby="exempt-title">
          <h3 id="exempt-title" className="drawer-card__title">
            Days off
          </h3>
          <p className="deadlines-form__note">
            No checklist on these weekdays: nothing to fill in, and the day is never missed. Changes start tomorrow; today and past days keep the days off they had.
          </p>
          <ul className="day-items">
            {WEEK.map(([value, name]) => {
              const isToday = value === todayWeekday
              const row = (
                <label className="day-item" data-disabled={isToday || undefined}>
                  <Checkbox
                    className="day-item__box"
                    checked={exempt.includes(value)}
                    disabled={pending || isToday}
                    onCheckedChange={(checked) =>
                      setExempt((current) =>
                        checked === true ? [...current, value] : current.filter((day) => day !== value),
                      )
                    }
                  >
                    <CheckboxIndicator className="day-item__tick">
                      <Check aria-hidden="true" size={16} strokeWidth={3} />
                    </CheckboxIndicator>
                  </Checkbox>
                  <span>{name}{isToday ? ' (today)' : ''}</span>
                </label>
              )
              return (
                <li key={value}>
                  {isToday ? <Tooltip label={`${name} (today)`} content="Today cannot be an off day.">{row}</Tooltip> : row}
                </li>
              )
            })}
          </ul>
          {everyDayOff && (
            <p className="user-form__error deadlines-form__note" role="alert">
              At least one day a week needs a checklist.
            </p>
          )}
        </section>
        <section className="drawer-card" aria-labelledby="approval-title">
          <h3 id="approval-title" className="drawer-card__title">
            Approval
          </h3>
          <p className="deadlines-form__note">At least one of the two stays on.</p>
          <ul className="menu-switches">
            <li className="menu-switch menu-switch--plain">
              <span className="menu-switch__text">
                <span id="cluster-approval">Cluster manager approval</span>
                <span id="cluster-approval-why" className="menu-switch__why">
                  {clusterApproval
                    ? 'The cluster manager approves or rejects the days of their salons.'
                    : 'Cluster managers can only view; admin approves alone.'}
                </span>
              </span>
              <Switch
                className="switch"
                aria-labelledby="cluster-approval"
                aria-describedby="cluster-approval-why"
                checked={clusterApproval}
                disabled={pending || (clusterApproval && !adminApproval)}
                onCheckedChange={setClusterApproval}
              >
                <SwitchThumb className="switch__thumb" />
              </Switch>
            </li>
            <li className="menu-switch menu-switch--plain">
              <span className="menu-switch__text">
                <span id="admin-approval">Admin approval</span>
                <span id="admin-approval-why" className="menu-switch__why">
                  {!clusterApproval
                    ? 'Admin approves alone.'
                    : adminApproval
                    ? 'The cluster manager approves first, then admin.'
                    : "The cluster manager's approval is final. Salons with no cluster manager are still approved by admin."}
                  {saved.adminApproval && !adminApproval && ' Once saved, days waiting for admin are approved and give their points.'}
                </span>
              </span>
              <Switch
                className="switch"
                aria-labelledby="admin-approval"
                aria-describedby="admin-approval-why"
                checked={adminApproval}
                disabled={pending || (adminApproval && !clusterApproval)}
                onCheckedChange={setAdminApproval}
              >
                <SwitchThumb className="switch__thumb" />
              </Switch>
            </li>
          </ul>
        </section>
        <section className="drawer-card deadlines-form__card" aria-label="Deadlines">
          <Field>
            <FieldLabel>Checklists close at</FieldLabel>
            <Input
              type="time"
              value={submitBy}
              onChange={(event) => setSubmitBy(event.target.value)}
              disabled={pending}
            />
            <FieldDescription>
              After this, salon managers cannot tick or submit that day's lists; a day not submitted is missed.
            </FieldDescription>
          </Field>
          <Field>
            <FieldLabel>Approvals close at</FieldLabel>
            <Input
              type="time"
              value={approveBy}
              onChange={(event) => setApproveBy(event.target.value)}
              disabled={pending}
            />
            <FieldDescription>
              After this, that day can no longer be approved by the cluster manager or admin.
            </FieldDescription>
          </Field>
        </section>
      </div>
      <div className="user-drawer__foot">
        <Button
          className="btn drawer-action"
          data-variant="neutral"
          type="button"
          disabled={pending}
          onClick={onCancel}
        >
          Cancel
        </Button>
        <Button
          className="btn drawer-action"
          data-variant="primary"
          type="submit"
          disabled={pending || !changed || Boolean(order) || everyDayOff}
        >
          {pending ? 'Saving…' : 'Save'}
        </Button>
      </div>
    </form>
  )
}
