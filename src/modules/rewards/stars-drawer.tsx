import { useEffect, useState, type FormEvent } from 'react'
import { Button } from '@ui-sdk/react/button'
import { Drawer, DrawerBackdrop, DrawerClose, DrawerContent, DrawerTitle } from '@ui-sdk/react/drawer'
import { Input } from '@ui-sdk/react/input'
import { Switch, SwitchThumb } from '@ui-sdk/react/switch'
import { Tabs, TabsList, TabsPanel, TabsTab } from '@ui-sdk/react/tabs'
import { ChevronDown, Search, Star, X } from 'lucide-react'
import { getStars, pointsLabel, saveStarRule, type StarPerson, type StarRule, type StarsView } from '@/api/points'
import { ApiError } from '@/api/session'
import { Alert } from '@/defaultcomponents/alert'
import { Loader } from '@/defaultcomponents/loader'
import { formatDay } from '@/lib/dates'
import { toast } from '@/lib/toast'
import { useLoad } from '@/lib/use-load'

const ROLES: Record<string, string> = { cluster: 'Cluster manager', manager: 'Salon manager', staff: 'Staff' }
const MAX_POINTS = 100_000
const MAX_STARS = 1000
const SEARCH_DELAY = 300

const number = (value: number) => value.toLocaleString('en-IN')
const starsLabel = (count: number) => `${number(count)} ${count === 1 ? 'star' : 'stars'}`

/** A whole number from 1 to `most`, else null. */
function parseWhole(text: string, most: number): number | null {
  const value = text.trim()
  return /^\d{1,6}$/.test(value) && Number(value) >= 1 && Number(value) <= most ? Number(value) : null
}

/** Points to stars: admin sets how many points make a star and how many stars a hike; Progress is each person's way to the next. */
export function StarsDrawer({ open, onOpenChange, isAdmin, onSaved }: {
  open: boolean
  onOpenChange: (open: boolean) => void
  isAdmin: boolean
  onSaved: (rule: StarRule) => void
}) {
  // Read again each time it opens: points come in all day.
  const [opened, setOpened] = useState(0)
  const [wasOpen, setWasOpen] = useState(false)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) setOpened(opened + 1)
  }
  const view = useLoad(opened ? `rewards-stars:${opened}` : null, () => getStars())
  const [tab, setTab] = useState('settings')
  const [dirty, setDirty] = useState(false)
  const [busy, setBusy] = useState(false)
  const [asking, setAsking] = useState(false)

  function close() {
    setDirty(false)
    onOpenChange(false)
  }

  const loading = <div className="user-drawer__body">{view.error ? <p className="user-form__error" role="alert">{view.error}</p> : <Loader label="Loading stars…" />}</div>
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
            <DrawerTitle className="user-drawer__title">Points to stars</DrawerTitle>
            <DrawerClose className="shell-icon-button" aria-label="Close points to stars" title="Close" disabled={busy}>
              <X aria-hidden="true" size={20} />
            </DrawerClose>
          </div>
          {!isAdmin ? (view.data ? <Progress view={view.data} /> : loading) : (
            <Tabs className="day-drawer user-drawer__tabs" value={tab} onValueChange={(value) => setTab(String(value))}>
              <div className="user-drawer__tabbar">
                <TabsList aria-label="Points to stars sections" className="day-drawer__tabs">
                  <TabsTab value="settings">Settings</TabsTab>
                  <TabsTab value="progress">Progress</TabsTab>
                </TabsList>
              </div>
              {/* Kept while Progress is open, so what is typed is not lost. */}
              <TabsPanel value="settings" keepMounted className="day-drawer__panel">
                {view.data ? (
                  <StarsForm
                    key={JSON.stringify(view.data.rule)}
                    view={view.data}
                    onDirtyChange={setDirty}
                    onBusyChange={setBusy}
                    onClose={close}
                    onSaved={(saved) => {
                      view.set(saved)
                      onSaved(saved.rule)
                      setDirty(false)
                    }}
                  />
                ) : loading}
              </TabsPanel>
              <TabsPanel value="progress" className="day-drawer__panel">
                {tab === 'progress' && (view.data ? <Progress view={view.data} /> : loading)}
              </TabsPanel>
            </Tabs>
          )}
        </DrawerContent>
      </Drawer>
      <Alert
        open={asking}
        onOpenChange={setAsking}
        title="Discard your changes?"
        description="Points to stars stays as it was."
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

function StarsForm({ view, onDirtyChange, onBusyChange, onClose, onSaved }: {
  view: StarsView
  onDirtyChange: (dirty: boolean) => void
  onBusyChange: (busy: boolean) => void
  onClose: () => void
  onSaved: (view: StarsView) => void
}) {
  const { rule, people } = view
  const saved = { points: rule.points ? String(rule.points) : '', hike: rule.hike.on, stars: rule.hike.stars ? String(rule.hike.stars) : '' }
  const [draft, setDraft] = useState(saved)
  const [pending, setPending] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const points = parseWhole(draft.points, MAX_POINTS)
  const stars = parseWhole(draft.stars, MAX_STARS)
  const badPoints = draft.points.trim() !== '' && points === null
  const badStars = draft.hike && draft.stars.trim() !== '' && stars === null
  const changed = JSON.stringify(draft) !== JSON.stringify(saved)
  const ready = changed && !badPoints && (!draft.hike || stars !== null)
  // Who already has the points for a star at the new number: their stars come at once, and stay.
  const due = points && points !== rule.points ? people.map((person) => Math.floor(person.progress / points)).filter(Boolean) : []
  const dueStars = due.reduce((sum, each) => sum + each, 0)

  function change(values: Partial<typeof draft>) {
    const next = { ...draft, ...values }
    if (values.hike === false && parseWhole(next.stars, MAX_STARS) === null) next.stars = saved.stars
    setDraft(next)
    setError(null)
    onDirtyChange(JSON.stringify(next) !== JSON.stringify(saved))
  }

  async function save() {
    setPending(true)
    onBusyChange(true)
    setError(null)
    try {
      const next = await saveStarRule({ points, hike: { on: draft.hike, stars } })
      onBusyChange(false)
      toast.success('Points to stars saved')
      onSaved(next)
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Could not save. Try again.')
      onBusyChange(false)
      setPending(false)
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    if (!ready || pending) return
    if (dueStars) setConfirming(true)
    else void save()
  }

  return (
    <>
      <form className="reward-apps" onSubmit={submit}>
        <div className="user-drawer__body reward-earn">
          {error && <p className="user-form__error" role="alert">{error}</p>}
          <section className="reward-card reward-app" aria-labelledby="stars-one">
            <h3 id="stars-one" className="reward-star__title">One star</h3>
            <p className="reward-earn__intro">Stars already earned stay as they are when you change this. Leave it empty to give no stars.</p>
            <label className="reward-app__points">
              <span>Points for one star</span>
              <Input aria-label="Points for one star" aria-invalid={badPoints || undefined} placeholder="For example: 500" inputMode="numeric" maxLength={6} value={draft.points} disabled={pending} onValueChange={(next) => change({ points: next })} />
            </label>
            {badPoints && <p className="user-form__error" role="alert">Points are a whole number from 1 to 100000.</p>}
          </section>
          <section className="reward-card reward-app" aria-labelledby="stars-hike">
            <div className="reward-app__head">
              <h3 id="stars-hike">Hike</h3>
              <Switch className="switch" aria-labelledby="stars-hike" aria-describedby="stars-hike-why" checked={draft.hike} disabled={pending} onCheckedChange={(hike) => change({ hike })}>
                <SwitchThumb className="switch__thumb" />
              </Switch>
            </div>
            <p id="stars-hike-why" className="reward-earn__intro">How many stars a person collects for a hike. Progress shows how close each one is.</p>
            {draft.hike && (
              <label className="reward-app__points">
                <span>Stars for a hike</span>
                <Input aria-label="Stars for a hike" aria-invalid={badStars || undefined} placeholder="For example: 10" inputMode="numeric" maxLength={4} value={draft.stars} disabled={pending} onValueChange={(next) => change({ stars: next })} />
              </label>
            )}
            {badStars && <p className="user-form__error" role="alert">Stars are a whole number from 1 to 1000.</p>}
          </section>
        </div>
        <div className="user-drawer__foot">
          <Button className="btn drawer-action" data-variant="neutral" type="button" disabled={pending} onClick={onClose}>Cancel</Button>
          <Button className="btn drawer-action" data-variant="primary" type="submit" disabled={pending || !ready}>{pending ? 'Saving…' : 'Save'}</Button>
        </div>
      </form>
      <Alert
        open={confirming}
        onOpenChange={setConfirming}
        title={`Give ${starsLabel(dueStars)} now?`}
        description={`At ${pointsLabel(points ?? 0)} a star, ${due.length} ${due.length === 1 ? 'person already has' : 'people already have'} enough points. Stars cannot be taken back.`}
        confirmLabel="Save and give"
        pendingLabel="Saving…"
        onConfirm={async () => {
          await save()
          setConfirming(false)
        }}
      />
    </>
  )
}

type Found = { query: string; people: StarPerson[] } | { query: string; error: string }

/**
 * Everyone the reader may see: most stars first, then the closest to the next. The search stays on top
 * while the list scrolls, and asks the server once typing pauses; the last list stays until the next is in.
 */
function Progress({ view: { rule, people } }: { view: StarsView }) {
  const [text, setText] = useState('')
  const [found, setFound] = useState<Found | null>(null)
  const query = text.trim()

  useEffect(() => {
    if (!query) return
    let alive = true
    const timer = setTimeout(() => {
      getStars(query).then(
        (view) => alive && setFound({ query, people: view.people }),
        (caught: unknown) => alive && setFound({ query, error: caught instanceof ApiError ? caught.message : 'Could not search. Try again.' }),
      )
    }, SEARCH_DELAY)
    return () => {
      alive = false
      clearTimeout(timer)
    }
  }, [query])

  function change(next: string) {
    setText(next)
    // Cleared: everyone again, at once.
    if (!next.trim()) setFound(null)
  }

  const waiting = query !== '' && found?.query !== query
  const shown = found && 'people' in found ? found.people : people
  return (
    <>
      {people.length > 1 && (
        <div className="reward-stars__search">
          <label className="clients-search">
            <Search aria-hidden="true" size={16} />
            <Input aria-label="Search people" placeholder="Search by name or salon" maxLength={100} value={text} onValueChange={change} />
            {text && (
              <button type="button" className="clients-search__clear" aria-label="Clear search" onClick={() => change('')}>
                <X aria-hidden="true" size={14} />
              </button>
            )}
          </label>
        </div>
      )}
      {/* A new result starts at its top. */}
      <div key={found?.query ?? ''} className="user-drawer__body" aria-busy={waiting || undefined}>
        <div className="reward-earn">
          {!query && (
            <p className="reward-earn__intro">
              {rule.points ? `${pointsLabel(rule.points)} make a star.` : 'No points are set for a star yet.'}
              {rule.hike.on && rule.hike.stars ? ` ${starsLabel(rule.hike.stars)} for a hike.` : ''}
            </p>
          )}
          {found && 'error' in found ? <p className="user-form__error" role="alert">{found.error}</p>
            : shown.length ? (
              <ul className="reward-stars" aria-label="Progress" data-waiting={waiting || undefined}>
                {shown.map((person) => <PersonStars key={person.id} person={person} rule={rule} />)}
              </ul>
            ) : <p className="reward-earn__intro" role="status">{found ? `Nobody matches “${found.query}”.` : 'Nobody to show yet.'}</p>}
        </div>
      </div>
    </>
  )
}

/** One person: the way to the next star, and, once they have any, their stars to open. */
function PersonStars({ person, rule }: { person: StarPerson; rule: StarRule }) {
  const [open, setOpen] = useState(false)
  const { progress, stars, recent } = person
  // A star just earned is given within a minute.
  const share = rule.points ? Math.min(100, Math.floor((progress / rule.points) * 100)) : 0
  const hike = rule.hike.on ? rule.hike.stars : null
  const head = (
    <>
      <span className="reward-row__text">
        <span className="reward-row__name">{person.name}</span>
        <span className="reward-row__meta">{[ROLES[person.role], person.salonName].filter(Boolean).join(' · ')}</span>
      </span>
      <span className="reward-stars__count" data-any={stars > 0 || undefined}>
        <Star aria-hidden="true" size={16} fill={stars ? 'currentColor' : 'none'} />
        <span className="visually-hidden">{starsLabel(stars)}</span>
        <span aria-hidden="true">{number(stars)}</span>
        {stars > 0 && <ChevronDown aria-hidden="true" size={16} className="reward-stars__chevron" />}
      </span>
    </>
  )
  return (
    <li className="reward-card reward-stars__person">
      {stars > 0 ? (
        <button type="button" className="reward-stars__head" aria-expanded={open} onClick={() => setOpen(!open)}>{head}</button>
      ) : <div className="reward-stars__head">{head}</div>}
      {rule.points ? (
        <div className="reward-stars__way">
          <span className="sales-card__bar" aria-hidden="true"><span style={{ width: `${share}%` }} /></span>
          <span className="reward-stars__line">
            <span>{number(Math.min(progress, rule.points))} of {pointsLabel(rule.points)}</span>
            <span>{number(Math.max(rule.points - progress, 0))} to go</span>
          </span>
        </div>
      ) : <span className="reward-stars__line">{pointsLabel(progress)}</span>}
      {hike && <span className="reward-stars__hike" data-done={stars >= hike || undefined}>{stars >= hike ? `Hike reached: ${starsLabel(hike)}` : `${number(stars)} of ${starsLabel(hike)} for a hike`}</span>}
      {open && stars > 0 && (
        <ul className="reward-stars__recent" aria-label={`Stars of ${person.name}`}>
          {recent.map((star) => (
            <li key={star.number}>
              <Star aria-hidden="true" size={14} fill="currentColor" />
              <span>Star {number(star.number)}</span>
              <span className="reward-row__meta">{formatDay(star.earnedOn)} · {pointsLabel(star.points)}</span>
            </li>
          ))}
          {stars > recent.length && <li className="reward-row__meta">and {number(stars - recent.length)} earlier</li>}
        </ul>
      )}
    </li>
  )
}
