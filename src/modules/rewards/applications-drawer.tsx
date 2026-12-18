import { useState, type FormEvent } from 'react'
import { Button } from '@ui-sdk/react/button'
import { Drawer, DrawerBackdrop, DrawerClose, DrawerContent, DrawerTitle } from '@ui-sdk/react/drawer'
import { Input } from '@ui-sdk/react/input'
import { Radio, RadioGroup, RadioIndicator } from '@ui-sdk/react/radio'
import { Switch, SwitchThumb } from '@ui-sdk/react/switch'
import { X } from 'lucide-react'
import { pointsLabel, savePointsApplications, type PointsApplications } from '@/api/points'
import { ApiError } from '@/api/session'
import { Alert } from '@/defaultcomponents/alert'
import { Loader } from '@/defaultcomponents/loader'
import { toast } from '@/lib/toast'

const RULES: Array<{ key: keyof PointsApplications; name: string; why: string; per: string }> = [
  {
    key: 'approval',
    name: 'Cluster manager checklist approval',
    why: 'The cluster manager earns these for each salon day they approve, once it has its final approval.',
    per: 'for each approved day',
  },
  {
    key: 'target',
    name: 'Target completion',
    why: 'Everyone who reaches their own sales target earns these, once a month. Staff and salon managers: the payments they record. Cluster managers: their salons together.',
    per: 'a month',
  },
  {
    key: 'deepClean',
    name: 'Deep clean',
    why: 'Credit points for every deep clean event completed. Nothing earns these until the Deep clean menu is ready.',
    per: 'for each completed deep clean',
  },
]
const REJECTION = 'The cluster manager also earns points for each salon day they reject.'
const REJECTION_OPTIONS = [
  { value: 'checklist', label: 'Credit rejected checklist points', hint: 'What that day was worth to each person. A day with no points gives none.' },
  { value: 'custom', label: 'Custom points', hint: 'The same number for every rejected day.' },
] as const
const CUSTOM = 'Each deep clean event gets its own points when it is created. The points above are then not used.'
const MAX_POINTS = 10_000

type Draft = Record<keyof PointsApplications, { on: boolean; points: string }> & { rejection: { on: boolean; use: 'checklist' | 'custom'; points: string }; custom: boolean }
const toDraft = (saved: PointsApplications): Draft => ({
  approval: { on: saved.approval.on, points: saved.approval.points ? String(saved.approval.points) : '' },
  target: { on: saved.target.on, points: saved.target.points ? String(saved.target.points) : '' },
  deepClean: { on: saved.deepClean.on, points: saved.deepClean.points ? String(saved.deepClean.points) : '' },
  custom: saved.deepClean.custom,
  rejection: { ...saved.approval.rejection, points: saved.approval.rejection.points ? String(saved.approval.rejection.points) : '' },
})

/** A whole number 1 to 10000, else null. */
function parsePoints(text: string): number | null {
  const value = text.trim()
  return /^\d{1,5}$/.test(value) && Number(value) >= 1 && Number(value) <= MAX_POINTS ? Number(value) : null
}

/** Ways to earn points beside the checklists: admin switches each on and sets its points; everyone else sees those that are on. */
export function ApplicationsDrawer({ open, onOpenChange, applications, error, isAdmin, onSaved }: {
  open: boolean
  onOpenChange: (open: boolean) => void
  applications?: PointsApplications
  error?: string
  isAdmin: boolean
  onSaved: (applications: PointsApplications) => void
}) {
  const [dirty, setDirty] = useState(false)
  const [busy, setBusy] = useState(false)
  const [asking, setAsking] = useState(false)

  function close() {
    setDirty(false)
    onOpenChange(false)
  }

  return (
    <>
      <Drawer side="right" open={open} onOpenChange={(next, details) => {
        if (next) return
        // Stays open while saving, and until the question is answered.
        if (busy || dirty) details.cancel()
        if (!busy) { if (dirty) setAsking(true); else close() }
      }}>
        <DrawerBackdrop className="shell-drawer__backdrop" />
        <DrawerContent className="user-drawer">
          <div className="user-drawer__head user-drawer__head--compact">
            <DrawerTitle className="user-drawer__title">Applications</DrawerTitle>
            <DrawerClose className="shell-icon-button" aria-label="Close applications" title="Close" disabled={busy}>
              <X aria-hidden="true" size={20} />
            </DrawerClose>
          </div>
          {applications && isAdmin ? (
            <ApplicationsForm saved={applications} onDirtyChange={setDirty} onBusyChange={setBusy} onSaved={onSaved} onClose={close} />
          ) : (
            <div className="user-drawer__body">
              {error ? <p className="user-form__error" role="alert">{error}</p>
                : !applications ? <Loader label="Loading points…" />
                : <ApplicationsView applications={applications} />}
            </div>
          )}
        </DrawerContent>
      </Drawer>
      <Alert
        open={asking}
        onOpenChange={setAsking}
        title="Discard your changes?"
        description="The applications stay as they were."
        confirmLabel="Discard"
        pendingLabel="Discarding…"
        tone="danger"
        onConfirm={async () => {
          setAsking(false)
          close()
        }}
      />
    </>
  )
}

function ApplicationsForm({ saved, onDirtyChange, onBusyChange, onSaved, onClose }: {
  saved: PointsApplications
  onDirtyChange: (dirty: boolean) => void
  onBusyChange: (busy: boolean) => void
  onSaved: (applications: PointsApplications) => void
  onClose: () => void
}) {
  const [draft, setDraft] = useState(() => toDraft(saved))
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const changed = JSON.stringify(draft) !== JSON.stringify(toDraft(saved))
  // On needs points; off may keep them for later.
  // Each deep clean event has its own: the one number for all is not used.
  const unused = (key: keyof PointsApplications) => key === 'deepClean' && draft.custom
  const missing = (key: keyof PointsApplications) => !unused(key) && parsePoints(draft[key].points) === null && (draft[key].on || draft[key].points.trim() !== '')
  const customMissing = draft.approval.on && draft.rejection.on && draft.rejection.use === 'custom' && parsePoints(draft.rejection.points) === null
  const wrong = RULES.some((rule) => missing(rule.key)) || customMissing

  function changeRejection(values: Partial<Draft['rejection']>) {
    apply({ ...draft, rejection: { ...draft.rejection, ...values } })
  }
  function changeCustom(custom: boolean) {
    // Points that cannot be saved go back to the saved ones, as their field is then disabled.
    const deepClean = custom && parsePoints(draft.deepClean.points) === null ? { ...draft.deepClean, points: toDraft(saved).deepClean.points } : draft.deepClean
    apply({ ...draft, custom, deepClean })
  }
  function change(key: keyof PointsApplications, values: Partial<Draft['approval']>) {
    const next = { ...draft, [key]: { ...draft[key], ...values } }
    // Switched off with points that cannot be saved: back to the saved ones.
    if (values.on === false && parsePoints(next[key].points) === null) next[key].points = toDraft(saved)[key].points
    apply(next)
  }
  function apply(next: Draft) {
    setDraft(next)
    setError(null)
    onDirtyChange(JSON.stringify(next) !== JSON.stringify(toDraft(saved)))
  }

  async function save(event: FormEvent) {
    event.preventDefault()
    if (!changed || wrong || pending) return
    setPending(true)
    onBusyChange(true)
    setError(null)
    try {
      const rule = (key: keyof PointsApplications) => ({ on: draft[key].on, points: parsePoints(draft[key].points) })
      onSaved(await savePointsApplications({ approval: { ...rule('approval'), rejection: { ...draft.rejection, points: parsePoints(draft.rejection.points) } }, target: rule('target'), deepClean: { ...rule('deepClean'), custom: draft.custom } }))
      toast.success('Applications saved')
      onBusyChange(false)
      onClose()
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Could not save. Try again.')
      setPending(false)
      onBusyChange(false)
    }
  }

  return (
    <form className="reward-apps" onSubmit={(event) => void save(event)}>
      <div className="user-drawer__body reward-earn">
        <p className="reward-earn__intro">Switch on what earns points, and set how many. Points already given stay when you change or switch one off.</p>
        {error && <p className="user-form__error" role="alert">{error}</p>}
        {RULES.map((rule) => {
          const { on, points } = draft[rule.key]
          const bad = on && points.trim() !== '' && missing(rule.key)
          return (
            <section key={rule.key} className="reward-card reward-app" aria-labelledby={`app-${rule.key}`}>
              <div className="reward-app__head">
                <h3 id={`app-${rule.key}`}>{rule.name}</h3>
                <Switch className="switch" aria-labelledby={`app-${rule.key}`} aria-describedby={`app-${rule.key}-why`} checked={on} disabled={pending} onCheckedChange={(next) => change(rule.key, { on: next })}>
                  <SwitchThumb className="switch__thumb" />
                </Switch>
              </div>
              <p id={`app-${rule.key}-why`} className="reward-earn__intro">{rule.why}</p>
              {on && (
                <label className="reward-app__points" data-disabled={unused(rule.key) || undefined}>
                  <span>Points {rule.per}</span>
                  <Input
                    aria-label={`Points ${rule.per}`}
                    aria-invalid={bad || undefined}
                    autoFocus={!saved[rule.key].on}
                    placeholder={unused(rule.key) ? 'Set on each event' : 'For example: 50'}
                    inputMode="numeric"
                    maxLength={5}
                    value={points}
                    disabled={pending || unused(rule.key)}
                    onValueChange={(next) => change(rule.key, { points: next })}
                  />
                </label>
              )}
              {bad && <p className="user-form__error" role="alert">Points are a whole number from 1 to 10000.</p>}
              {rule.key === 'approval' && on && (
                <RejectionFields value={draft.rejection} wrong={customMissing && draft.rejection.points.trim() !== ''} disabled={pending} onChange={changeRejection} />
              )}
              {rule.key === 'deepClean' && on && (
                <div className="reward-app__sub">
                  <div className="reward-app__head">
                    <h4 id="app-custom">Custom points per event</h4>
                    <Switch className="switch" aria-labelledby="app-custom" aria-describedby="app-custom-why" checked={draft.custom} disabled={pending} onCheckedChange={changeCustom}>
                      <SwitchThumb className="switch__thumb" />
                    </Switch>
                  </div>
                  <p id="app-custom-why" className="reward-earn__intro">{CUSTOM}</p>
                </div>
              )}
            </section>
          )
        })}
      </div>
      <div className="user-drawer__foot">
        <Button className="btn drawer-action" data-variant="neutral" type="button" disabled={pending} onClick={onClose}>
          Cancel
        </Button>
        <Button className="btn drawer-action" data-variant="primary" type="submit" disabled={pending || !changed || wrong}>
          {pending ? 'Saving…' : 'Save'}
        </Button>
      </div>
    </form>
  )
}

/** Inside the approval, once it is on: points for a rejected day too, its own or custom ones. */
function RejectionFields({ value, wrong, disabled, onChange }: {
  value: Draft['rejection']
  wrong: boolean
  disabled: boolean
  onChange: (values: Partial<Draft['rejection']>) => void
}) {
  return (
    <div className="reward-app__sub">
      <div className="reward-app__head">
        <h4 id="app-rejection">Rejection points</h4>
        <Switch className="switch" aria-labelledby="app-rejection" aria-describedby="app-rejection-why" checked={value.on} disabled={disabled} onCheckedChange={(on) => onChange({ on })}>
          <SwitchThumb className="switch__thumb" />
        </Switch>
      </div>
      <p id="app-rejection-why" className="reward-earn__intro">{REJECTION}</p>
      {value.on && (
        <RadioGroup
          className="report-settings__chain-options"
          aria-labelledby="app-rejection"
          value={value.use}
          disabled={disabled}
          onValueChange={(use) => { if (use === 'checklist' || use === 'custom') onChange({ use }) }}
        >
          {REJECTION_OPTIONS.map((option) => (
            <label className="report-settings__chain-option" key={option.value} data-selected={value.use === option.value || undefined}>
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
      )}
      {value.on && value.use === 'custom' && (
        <label className="reward-app__field">
          <span>Points for each rejected day</span>
          <Input
            aria-label="Points for each rejected day"
            aria-invalid={wrong || undefined}
            placeholder="For example: 50"
            inputMode="numeric"
            maxLength={5}
            value={value.points}
            disabled={disabled}
            onValueChange={(points) => onChange({ points })}
          />
        </label>
      )}
      {wrong && <p className="user-form__error" role="alert">Points are a whole number from 1 to 10000.</p>}
    </div>
  )
}

function ApplicationsView({ applications }: { applications: PointsApplications }) {
  const custom = (key: keyof PointsApplications) => key === 'deepClean' && applications.deepClean.custom
  const on = RULES.filter((rule) => applications[rule.key].on && (applications[rule.key].points || custom(rule.key)))
  if (!on.length) return <p className="reward-earn__intro">Nothing here gives points yet.</p>
  return (
    <div className="reward-earn">
      {on.map((rule) => (
        <section key={rule.key} className="reward-card reward-app" aria-label={rule.name}>
          <div className="reward-app__head">
            <h3>{rule.name}</h3>
            {!custom(rule.key) && <span className="reward-row__points">+{applications[rule.key].points}</span>}
          </div>
          <p className="reward-earn__intro">{rule.why}</p>
          <p className="reward-earn__intro">{custom(rule.key) ? 'Each event has its own points.' : `${pointsLabel(applications[rule.key].points!)} ${rule.per}`}</p>
          {rule.key === 'approval' && applications.approval.rejection.on && (
            <p className="reward-earn__intro">
              For each day they reject: {applications.approval.rejection.use === 'custom' ? pointsLabel(applications.approval.rejection.points ?? 0) : 'the points that day was worth'}
            </p>
          )}
        </section>
      ))}
    </div>
  )
}
