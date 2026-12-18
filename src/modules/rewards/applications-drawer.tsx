import { useState, type FormEvent } from 'react'
import { Button } from '@ui-sdk/react/button'
import { Drawer, DrawerBackdrop, DrawerClose, DrawerContent, DrawerTitle } from '@ui-sdk/react/drawer'
import { Input } from '@ui-sdk/react/input'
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
]
const MAX_POINTS = 10_000

type Draft = Record<keyof PointsApplications, { on: boolean; points: string }>
const toDraft = (saved: PointsApplications): Draft => ({
  approval: { on: saved.approval.on, points: saved.approval.points ? String(saved.approval.points) : '' },
  target: { on: saved.target.on, points: saved.target.points ? String(saved.target.points) : '' },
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
      <Drawer side="right" open={open} onOpenChange={(next) => { if (!next && !busy) { if (dirty) setAsking(true); else close() } }}>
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
  const missing = (key: keyof PointsApplications) => parsePoints(draft[key].points) === null && (draft[key].on || draft[key].points.trim() !== '')
  const wrong = RULES.some((rule) => missing(rule.key))

  function change(key: keyof PointsApplications, values: Partial<Draft['approval']>) {
    const next = { ...draft, [key]: { ...draft[key], ...values } }
    // Switched off with points that cannot be saved: back to the saved ones.
    if (values.on === false && parsePoints(next[key].points) === null) next[key].points = toDraft(saved)[key].points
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
      onSaved(await savePointsApplications({ approval: rule('approval'), target: rule('target') }))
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
                <label className="reward-app__points">
                  <span>Points {rule.per}</span>
                  <Input
                    aria-label={`Points ${rule.per}`}
                    aria-invalid={bad || undefined}
                    autoFocus={!saved[rule.key].on}
                    placeholder="For example: 50"
                    inputMode="numeric"
                    maxLength={5}
                    value={points}
                    disabled={pending}
                    onValueChange={(next) => change(rule.key, { points: next })}
                  />
                </label>
              )}
              {bad && <p className="user-form__error" role="alert">Points are a whole number from 1 to 10000.</p>}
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

function ApplicationsView({ applications }: { applications: PointsApplications }) {
  const on = RULES.filter((rule) => applications[rule.key].on && applications[rule.key].points)
  if (!on.length) return <p className="reward-earn__intro">Nothing here gives points yet.</p>
  return (
    <div className="reward-earn">
      {on.map((rule) => (
        <section key={rule.key} className="reward-card reward-app" aria-label={rule.name}>
          <div className="reward-app__head">
            <h3>{rule.name}</h3>
            <span className="reward-row__points">+{applications[rule.key].points}</span>
          </div>
          <p className="reward-earn__intro">{rule.why}</p>
          <p className="reward-earn__intro">{pointsLabel(applications[rule.key].points!)} {rule.per}</p>
        </section>
      ))}
    </div>
  )
}
