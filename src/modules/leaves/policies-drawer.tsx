import { useState } from 'react'
import { Button } from '@ui-sdk/react/button'
import { Switch, SwitchThumb } from '@ui-sdk/react/switch'
import { Checkbox, CheckboxIndicator } from '@ui-sdk/react/checkbox'
import { Drawer, DrawerBackdrop, DrawerClose, DrawerContent, DrawerTitle } from '@ui-sdk/react/drawer'
import { Input } from '@ui-sdk/react/input'
import { Radio, RadioGroup, RadioIndicator } from '@ui-sdk/react/radio'
import { Check, X } from 'lucide-react'
import { getLeavePolicies, LEAVE_TYPES, leaveTypeLabel, saveLeavePolicies, type LeaveSettings, type LeaveType } from '@/api/leaves'
import { ApiError, type Actor } from '@/api/session'
import { Loader } from '@/defaultcomponents/loader'
import { toast } from '@/lib/toast'
import { useLoad } from '@/lib/use-load'
import { moment } from './labels'

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="drawer-row">
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  )
}

const REPORT_OPTIONS = [
  { value: 'optional', label: 'Optional', hint: 'People may submit one; HR can approve sick leave without it.' },
  { value: 'mandatory', label: 'Mandatory', hint: 'HR can approve sick leave only once a certificate is attached. People can add it after applying.' },
] as const

const PROOF_OPTIONS = [
  { value: 'optional', label: 'Optional', hint: 'People may attach proof; HR can approve emergency leave without it.' },
  { value: 'mandatory', label: 'Mandatory', hint: 'HR can approve emergency leave only once proof is attached. People can add it after applying.' },
] as const

const APPROVAL_OPTIONS = [
  { value: 'optional', label: 'HR only', hint: "HR approves or rejects, and that is final." },
  { value: 'mandatory', label: 'HR, then admin', hint: 'After HR approves, admin approves too. HR rejecting is final.' },
] as const

type ChoiceOption = { readonly value: 'optional' | 'mandatory'; readonly label: string; readonly hint: string }

/** Optional or mandatory: whether a type of leave is approved only with a document attached. */
function ProofChoice({
  id,
  title,
  mandatory,
  disabled,
  options,
  onChange,
}: {
  id: string
  title: string
  mandatory: boolean
  disabled: boolean
  options: readonly ChoiceOption[]
  onChange: (mandatory: boolean) => void
}) {
  const value = mandatory ? 'mandatory' : 'optional'
  return (
    <section className="drawer-card" aria-labelledby={id}>
      <h3 id={id} className="drawer-card__title">{title}</h3>
      <RadioGroup
        className="report-settings__chain-options"
        value={value}
        onValueChange={(next) => {
          if (next !== null) onChange(next === 'mandatory')
        }}
        disabled={disabled}
        aria-labelledby={id}
      >
        {options.map((option) => (
          <label className="report-settings__chain-option" key={option.value} data-selected={value === option.value || undefined}>
            <Radio value={option.value}>
              <RadioIndicator />
            </Radio>
            <span>
              <strong>{option.label}</strong>
              <span className="menu-switch__why">{option.hint}</span>
            </span>
          </label>
        ))}
      </RadioGroup>
    </section>
  )
}

function days(count: number): string {
  return `${count} day${count === 1 ? '' : 's'}`
}

/**
 * Leave policies: everyone reads them; admin edits the rules (notice, casual leave per month,
 * deleting, types on offer, approval, documents).
 */
export function LeavePoliciesDrawer({
  open,
  actor,
  onOpenChange,
  onSaved,
}: {
  open: boolean
  actor: Actor
  onOpenChange: (open: boolean) => void
  onSaved?: (settings: LeaveSettings) => void
}) {
  const [version, setVersion] = useState(0)
  const [editing, setEditing] = useState(false)
  const [busy, setBusy] = useState(false)
  const settings = useLoad(open ? `leave-policies:${version}` : null, getLeavePolicies)
  const isAdmin = actor.role === 'admin'

  return (
    <Drawer
      side="right"
      open={open}
      onOpenChange={(next) => {
        if (busy) return
        if (!next) setEditing(false)
        onOpenChange(next)
      }}
    >
      <DrawerBackdrop className="shell-drawer__backdrop" />
      <DrawerContent className="user-drawer">
        <div className="user-drawer__head user-drawer__head--compact">
          <DrawerTitle className="user-drawer__title">{editing ? 'Edit off day policies' : 'Off day policies'}</DrawerTitle>
          <DrawerClose className="shell-icon-button" aria-label="Close off day policies" title="Close" disabled={busy}>
            <X aria-hidden="true" size={20} />
          </DrawerClose>
        </div>
        {settings.error ? (
          <div className="user-drawer__body">
            <p className="user-form__error" role="alert">{settings.error}</p>
          </div>
        ) : !settings.data ? (
          <div className="user-drawer__body">
            <Loader fill label="Loading policies…" />
          </div>
        ) : editing ? (
          <PoliciesForm
            settings={settings.data}
            onBusyChange={setBusy}
            onCancel={() => setEditing(false)}
            onSaved={(saved) => {
              toast.success('Off day policies saved')
              setEditing(false)
              setVersion((value) => value + 1)
              onSaved?.(saved)
            }}
          />
        ) : (
          <>
            <PoliciesView settings={settings.data} />
            {isAdmin && (
              <div className="user-drawer__foot">
                <Button className="btn drawer-action" data-variant="primary" type="button" onClick={() => setEditing(true)}>
                  Edit
                </Button>
              </div>
            )}
          </>
        )}
      </DrawerContent>
    </Drawer>
  )
}

function PoliciesView({ settings }: { settings: LeaveSettings }) {
  return (
    <div className="user-drawer__body">
      <section className="drawer-card" aria-labelledby="policy-rules">
        <h3 id="policy-rules" className="drawer-card__title">Rules</h3>
        <dl className="drawer-card__rows">
          <Row label="Casual leave">
            {settings.casualPerMonth > 0
              ? `${settings.casualPerMonth} a month per person. A rejected or cancelled one frees the place.`
              : 'No monthly limit'}
          </Row>
          <Row label="Prior notice">
            {settings.noticeDays > 0
              ? `Apply at least ${days(settings.noticeDays)} before the off day starts. Sick and emergency leave need no notice.`
              : 'No notice needed'}
          </Row>
          <Row label="Medical certificate">
            {settings.sickReportRequired ? 'Mandatory for sick leave: approved only once the certificate is submitted' : 'Optional for sick leave'}
          </Row>
          <Row label="Emergency proof">
            {settings.emergencyProofRequired ? 'Mandatory for emergency leave: approved only with proof attached' : 'Optional for emergency leave'}
          </Row>
          <Row label="Longest">60 days at a time; a half day is for a single day</Row>
          <Row label="Back-dated">Up to 7 days back</Row>
          <Row label="Approval">
            {settings.adminApproval ? 'HR approves first, then admin. HR rejecting is final.' : "HR approves or rejects; HR's decision is final."} HR's own off days go straight to admin.
          </Row>
          <Row label="Rejecting">Needs a note to the applicant</Row>
          <Row label="Deleting">{settings.hrCanDelete ? 'Admin and HR can hard delete leave records' : 'Only admin can hard delete leave records'}</Row>
        </dl>
      </section>

      <section className="drawer-card" aria-labelledby="policy-types">
        <h3 id="policy-types" className="drawer-card__title">Off day types</h3>
        <ul className="leaves-type-list">
          {settings.leaveTypes.map((type) => (
            <li key={type}>{leaveTypeLabel(type)}</li>
          ))}
        </ul>
      </section>

      {settings.updatedBy && (
        <p className="leaves-policies__updated">
          Last changed by {settings.updatedBy}, {moment(settings.updatedAt)}
        </p>
      )}
    </div>
  )
}

function PoliciesForm({
  settings,
  onBusyChange,
  onCancel,
  onSaved,
}: {
  settings: LeaveSettings
  onBusyChange: (busy: boolean) => void
  onCancel: () => void
  onSaved: (settings: LeaveSettings) => void
}) {
  const [notice, setNotice] = useState(String(settings.noticeDays))
  const [casual, setCasual] = useState(String(settings.casualPerMonth))
  const [report, setReport] = useState(settings.sickReportRequired)
  const [proof, setProof] = useState(settings.emergencyProofRequired)
  const [adminStep, setAdminStep] = useState(settings.adminApproval)
  const [hrDelete, setHrDelete] = useState(settings.hrCanDelete)
  const [types, setTypes] = useState<LeaveType[]>(settings.leaveTypes)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)


  async function save() {
    const noticeDays = Number(notice || 0)
    if (!Number.isInteger(noticeDays) || noticeDays < 0 || noticeDays > 60) return setError('Notice can be 0 to 60 days.')
    const casualPerMonth = Number(casual || 0)
    if (!Number.isInteger(casualPerMonth) || casualPerMonth < 0 || casualPerMonth > 31) return setError('Casual leave per month can be 0 to 31.')
    if (!types.length) return setError('Keep at least one type available.')
    setPending(true)
    onBusyChange(true)
    setError(null)
    try {
      onSaved(await saveLeavePolicies({ noticeDays, sickReportRequired: report, emergencyProofRequired: proof, adminApproval: adminStep, hrCanDelete: hrDelete, casualPerMonth, leaveTypes: types }))
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Could not save the policies.')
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

        <section className="drawer-card" aria-labelledby="edit-notice">
          <h3 id="edit-notice" className="drawer-card__title">Prior notice</h3>
          <label className="leaves-notice">
            <span>Prior notice:</span>
            <Input
              className="input leaves-notice__input"
              inputMode="numeric"
              value={notice}
              disabled={pending}
              aria-label="Notice in days"
              onValueChange={(value) => setNotice(value.replace(/\D/g, '').slice(0, 2))}
            />
            <span>days</span>
          </label>
          <p className="deadlines-form__note">0 means no notice. Sick and emergency leave never need notice.</p>
        </section>

        <section className="drawer-card" aria-labelledby="edit-casual">
          <h3 id="edit-casual" className="drawer-card__title">Casual leave per month</h3>
          <label className="leaves-notice">
            <span>Each person:</span>
            <Input
              className="input leaves-notice__input"
              inputMode="numeric"
              value={casual}
              disabled={pending}
              aria-label="Casual leave per person per month"
              onValueChange={(value) => setCasual(value.replace(/\D/g, '').slice(0, 2))}
            />
            <span>a month</span>
          </label>
          <p className="deadlines-form__note">
            Counted by the month the leave starts in. Waiting and approved ones count; a rejected or cancelled one frees the place. 0 means no limit.
          </p>
        </section>

        <section className="drawer-card" aria-labelledby="edit-delete">
          <h3 id="edit-delete" className="drawer-card__title">Deleting</h3>
          <ul className="menu-switches">
            <li className="menu-switch menu-switch--plain">
              <span className="menu-switch__text">
                <span id="hr-delete">HR can delete leave records</span>
                <span id="hr-delete-why" className="menu-switch__why">
                  {hrDelete
                    ? 'HR will be granted permission to hard delete leave records, as admin can. A deleted record is removed for good, with its history and attachment.'
                    : 'Only admin can hard delete leave records. Turn on to grant HR the same permission.'}
                </span>
              </span>
              <Switch
                className="switch"
                aria-labelledby="hr-delete"
                aria-describedby="hr-delete-why"
                checked={hrDelete}
                disabled={pending}
                onCheckedChange={setHrDelete}
              >
                <SwitchThumb className="switch__thumb" />
              </Switch>
            </li>
          </ul>
        </section>

        <section className="drawer-card" aria-labelledby="edit-types">
          <h3 id="edit-types" className="drawer-card__title">Off day types</h3>
          <p className="deadlines-form__note">People can apply only for the ticked types. Off days already applied for keep their type.</p>
          <ul className="day-items">
            {LEAVE_TYPES.map((option) => (
              <li key={option.value}>
                <label className="day-item">
                  <Checkbox
                    className="day-item__box"
                    checked={types.includes(option.value)}
                    disabled={pending}
                    onCheckedChange={(checked) =>
                      setTypes((current) => (checked === true ? [...current, option.value] : current.filter((type) => type !== option.value)))
                    }
                  >
                    <CheckboxIndicator className="day-item__tick">
                      <Check aria-hidden="true" size={16} strokeWidth={3} />
                    </CheckboxIndicator>
                  </Checkbox>
                  <span>{option.label}</span>
                </label>
              </li>
            ))}
          </ul>
        </section>

        <ProofChoice
          id="edit-approval"
          title="Approval"
          mandatory={adminStep}
          disabled={pending}
          options={APPROVAL_OPTIONS}
          onChange={setAdminStep}
        />
        <ProofChoice
          id="edit-report"
          title="Medical certificate for sick leave"
          mandatory={report}
          disabled={pending}
          options={REPORT_OPTIONS}
          onChange={setReport}
        />
        <ProofChoice
          id="edit-proof"
          title="Proof for emergency leave"
          mandatory={proof}
          disabled={pending}
          options={PROOF_OPTIONS}
          onChange={setProof}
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
