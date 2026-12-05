import { useEffect, useState, type FormEvent } from 'react'
import { Button } from '@ui-sdk/react/button'
import { Drawer, DrawerBackdrop, DrawerClose, DrawerContent, DrawerTitle } from '@ui-sdk/react/drawer'
import { Checkbox, CheckboxIndicator } from '@ui-sdk/react/checkbox'
import { Field, FieldDescription, FieldLabel } from '@ui-sdk/react/field'
import { Input } from '@ui-sdk/react/input'
import { Radio, RadioGroup, RadioIndicator } from '@ui-sdk/react/radio'
import { Switch, SwitchThumb } from '@ui-sdk/react/switch'
import { Check, X } from 'lucide-react'
import { ApiError } from '@/api/session'
import { saveReportSettings, type ReportSettings } from '@/api/reports'
import { Tooltip } from '@/defaultcomponents/tooltip'
import { weekdayInKolkata } from '@/lib/dates'
import { toast } from '@/lib/toast'

const chainOptions = {
  staff: [
    ['manager', 'Salon manager'],
    ['manager,cluster', 'Salon + cluster manager'],
    ['manager,cluster,admin', 'Salon + cluster + admin'],
  ],
  manager: [
    ['cluster', 'Cluster manager'],
    ['cluster,admin', 'Cluster + admin'],
  ],
  cluster: [['admin', 'Admin']],
} as const

const WEEK = [
  [1, 'Monday'],
  [2, 'Tuesday'],
  [3, 'Wednesday'],
  [4, 'Thursday'],
  [5, 'Friday'],
  [6, 'Saturday'],
  [0, 'Sunday'],
] as const

function chainSteps(value: string): string[] {
  return value.split(',').map((level) =>
    level === 'manager' ? 'Salon manager'
      : level === 'cluster' ? 'Cluster manager'
        : 'Admin',
  )
}

function ChainPreview({ value }: { value: string }) {
  const steps = chainSteps(value)
  return (
    <span className="report-settings__chain-preview" aria-hidden="true">
      {steps.map((step, index) => (
        <span key={step}>
          {index > 0 && <span className="report-settings__chain-line" />}
          <span className="report-settings__chain-dot" />
          <span className="report-settings__chain-step">{step}</span>
        </span>
      ))}
    </span>
  )
}

export function ReportSettingsDrawer({
  open,
  settings,
  onOpenChange,
  onSaved,
}: {
  open: boolean
  settings: ReportSettings | null
  onOpenChange: (open: boolean) => void
  onSaved: (settings: ReportSettings) => void
}) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [approvalsEnabled, setApprovalsEnabled] = useState(settings?.approvalsEnabled ?? true)
  const [chainStaff, setChainStaff] = useState(settings?.chains.staff ?? 'manager,cluster,admin')
  const [chainManager, setChainManager] = useState(settings?.chains.manager ?? 'cluster,admin')
  const [dueTime, setDueTime] = useState(settings?.dueTime ?? '')
  const [disableLateSubmission, setDisableLateSubmission] = useState(settings?.disableLateSubmission ?? false)
  const [daysOff, setDaysOff] = useState<number[]>(settings?.daysOff ?? [])
  const todayWeekday = weekdayInKolkata()
  const everyDayOff = daysOff.length === 7

  useEffect(() => {
    if (!open || !settings) return
    setApprovalsEnabled(settings.approvalsEnabled)
    setChainStaff(settings.chains.staff)
    setChainManager(settings.chains.manager)
    setDueTime(settings.dueTime ?? '')
    setDisableLateSubmission(settings.disableLateSubmission ?? false)
    setDaysOff(settings.daysOff)
  }, [open, settings])

  const changed = Boolean(settings) && (
    approvalsEnabled !== settings!.approvalsEnabled
    || chainStaff !== settings!.chains.staff
    || chainManager !== settings!.chains.manager
    || dueTime !== (settings!.dueTime ?? '')
    || disableLateSubmission !== (settings!.disableLateSubmission ?? false)
    || [...daysOff].sort((a, b) => a - b).join(',') !== [...settings!.daysOff].sort((a, b) => a - b).join(',')
  )

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (everyDayOff) return
    setPending(true)
    setError(null)
    try {
      const saved = await saveReportSettings({
        approvalsEnabled,
        dueTime: dueTime || null,
        disableLateSubmission,
        daysOff,
        chainStaff,
        chainManager,
        chainCluster: 'admin',
      })
      onSaved(saved)
      onOpenChange(false)
      toast.success('Report settings saved')
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Could not save report settings.')
    } finally {
      setPending(false)
    }
  }

  return (
    <Drawer side="right" open={open} onOpenChange={(next) => { if (!pending) onOpenChange(next) }}>
      <DrawerBackdrop className="shell-drawer__backdrop" />
      <DrawerContent className="user-drawer">
        <div className="user-drawer__head">
          <DrawerTitle className="user-drawer__title">Reports settings</DrawerTitle>
          <DrawerClose className="shell-icon-button" aria-label="Close" title="Close" disabled={pending}>
            <X aria-hidden="true" size={20} />
          </DrawerClose>
        </div>
        {open && settings && (
          <form className="user-form" onSubmit={submit}>
            <div className="user-drawer__body report-settings__body">
              {(error ?? (everyDayOff ? 'Keep at least one working day: not every weekday can be off.' : null)) && (
                <p className="user-form__error" role="alert">
                  {error ?? 'Keep at least one working day: not every weekday can be off.'}
                </p>
              )}

              <section className="drawer-card report-settings__schedule" aria-labelledby="report-schedule-title">
                <h3 id="report-schedule-title" className="drawer-card__title">Schedule</h3>
                <div className="report-settings__schedule-body">
                  <Field name="dueTime">
                    <FieldLabel>Due time</FieldLabel>
                    <Input
                      type="time"
                      value={dueTime}
                      onChange={(event) => setDueTime(event.target.value)}
                      disabled={pending}
                    />
                    <FieldDescription>Reports submitted after this time are marked late. Leave empty for no due time.</FieldDescription>
                  </Field>
                  <div className="report-settings__late-submission">
                    <Field name="disableLateSubmission" disabled={pending}>
                      <div className="report-settings__late-copy">
                        <FieldLabel>Disable late submission</FieldLabel>
                        <FieldDescription>When enabled, new reports are blocked after the due time.</FieldDescription>
                      </div>
                      <Switch
                        className="switch"
                        checked={disableLateSubmission}
                        onCheckedChange={setDisableLateSubmission}
                      >
                        <SwitchThumb className="switch__thumb" />
                      </Switch>
                    </Field>
                  </div>
                </div>
              </section>

              <section className="drawer-card" aria-labelledby="report-days-off-title">
                <h3 id="report-days-off-title" className="drawer-card__title">Days off</h3>
                <p className="report-settings__days-note">
                  Shared with checklists. Changes start tomorrow; today and past dates keep their existing days off.
                </p>
                <ul className="day-items report-settings__days">
                  {WEEK.map(([day, label]) => {
                    const isToday = day === todayWeekday
                    const row = (
                      <label className="day-item" data-checked={daysOff.includes(day) || undefined} data-disabled={isToday || undefined}>
                        <Checkbox
                          className="day-item__box"
                          checked={daysOff.includes(day)}
                          disabled={pending || isToday}
                          onCheckedChange={(checked) =>
                            setDaysOff((current) =>
                              checked === true
                                ? [...current, day]
                                : current.filter((value) => value !== day),
                            )
                          }
                        >
                          <CheckboxIndicator className="day-item__tick">
                            <Check aria-hidden="true" size={16} strokeWidth={3} />
                          </CheckboxIndicator>
                        </Checkbox>
                        <span>{label}{isToday ? ' (today)' : ''}</span>
                      </label>
                    )
                    return (
                      <li key={day}>
                        {isToday ? <Tooltip label={`${label} (today)`} content="Today cannot be an off day.">{row}</Tooltip> : row}
                      </li>
                    )
                  })}
                </ul>
              </section>

              <section className="drawer-card report-settings__approvals">
                <Field name="approvalsEnabled" disabled={pending}>
                  <div className="report-settings__approvals-copy">
                    <FieldLabel>Approvals</FieldLabel>
                    <FieldDescription>
                      Approval chains run upward in order. Changes apply to reports filed from now on.
                    </FieldDescription>
                  </div>
                  <Switch
                    className="switch"
                    checked={approvalsEnabled}
                    onCheckedChange={setApprovalsEnabled}
                  >
                    <SwitchThumb className="switch__thumb" />
                  </Switch>
                </Field>
              </section>

              <section
                className="drawer-card report-settings__chain"
                aria-labelledby="report-chain-staff-title"
                data-disabled={!approvalsEnabled || undefined}
              >
                <h3 id="report-chain-staff-title" className="drawer-card__title">Staff reports</h3>
                <RadioGroup
                  className="report-settings__chain-options"
                  value={chainStaff}
                  onValueChange={(value) => {
                    if (value !== null) setChainStaff(value);
                  }}
                  disabled={pending || !approvalsEnabled}
                  aria-labelledby="report-chain-staff-title"
                >
                  {chainOptions.staff.map(([value, label]) => (
                    <label className="report-settings__chain-option" key={value} data-selected={chainStaff === value || undefined}>
                      <Radio value={value}>
                        <RadioIndicator />
                      </Radio>
                      <span>
                        <strong>{label}</strong>
                        <ChainPreview value={value} />
                      </span>
                    </label>
                  ))}
                </RadioGroup>
              </section>

              <section
                className="drawer-card report-settings__chain"
                aria-labelledby="report-chain-manager-title"
                data-disabled={!approvalsEnabled || undefined}
              >
                <h3 id="report-chain-manager-title" className="drawer-card__title">Salon manager reports</h3>
                <RadioGroup
                  className="report-settings__chain-options"
                  value={chainManager}
                  onValueChange={(value) => {
                    if (value !== null) setChainManager(value);
                  }}
                  disabled={pending || !approvalsEnabled}
                  aria-labelledby="report-chain-manager-title"
                >
                  {chainOptions.manager.map(([value, label]) => (
                    <label className="report-settings__chain-option" key={value} data-selected={chainManager === value || undefined}>
                      <Radio value={value}>
                        <RadioIndicator />
                      </Radio>
                      <span>
                        <strong>{label}</strong>
                        <ChainPreview value={value} />
                      </span>
                    </label>
                  ))}
                </RadioGroup>
              </section>

              <section
                className="drawer-card report-settings__chain"
                aria-labelledby="report-chain-cluster-title"
                data-disabled={!approvalsEnabled || undefined}
              >
                <h3 id="report-chain-cluster-title" className="drawer-card__title">Cluster manager reports</h3>
                <div className="report-settings__fixed-chain">
                  <span className="report-settings__fixed-dot" aria-hidden="true" />
                  <span>
                    <strong>Admin</strong>
                    <small>Fixed approval tier</small>
                  </span>
                </div>
              </section>

            </div>
            <div className="user-drawer__foot">
              <Button className="btn drawer-action" data-variant="neutral" type="button" onClick={() => onOpenChange(false)} disabled={pending}>
                Cancel
              </Button>
              <Button className="btn drawer-action" data-variant="primary" type="submit" disabled={pending || !changed || everyDayOff}>
                {pending ? 'Saving…' : 'Save settings'}
              </Button>
            </div>
          </form>
        )}
      </DrawerContent>
    </Drawer>
  )
}
