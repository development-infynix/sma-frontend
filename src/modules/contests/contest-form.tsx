import { useState, type FormEvent } from 'react'
import { Button } from '@ui-sdk/react/button'
import { Drawer, DrawerBackdrop, DrawerClose, DrawerContent, DrawerTitle } from '@ui-sdk/react/drawer'
import { Field, FieldLabel } from '@ui-sdk/react/field'
import { Input } from '@ui-sdk/react/input'
import { Radio, RadioGroup, RadioIndicator } from '@ui-sdk/react/radio'
import { X } from 'lucide-react'
import { removeTaskImage, saveContest, saveTaskImage, type Contest, type ContestKind } from '@/api/contests'
import { getPointsRules, pointsLabel, type PointsApplications } from '@/api/points'
import { ApiError, type SalonSummary } from '@/api/session'
import { Loader } from '@/defaultcomponents/loader'
import { addDays, clockLabel, formatDay, nowInKolkata, todayInKolkata } from '@/lib/dates'
import { toast } from '@/lib/toast'
import { useLoad } from '@/lib/use-load'
import { TaskRows } from './task-rows'
import { countOf, newTask, taskReady, taskRow } from './tasks'

type Props = { isAdmin: boolean; salons: SalonSummary[]; onClose: () => void; onSaved: (saved: Contest) => void }

/** Whoever hosts: a new contest (`editing` true), or an edited one. */
export function ContestFormDrawer({ editing, ...props }: Props & { editing: Contest | true | null }) {
  const [busy, setBusy] = useState(false)
  // Keep showing the last one while the drawer animates closed.
  const [shown, setShown] = useState(editing)
  if (editing && editing !== shown) setShown(editing)
  const contest = shown === true || shown === null ? undefined : shown
  // Read each time it opens: the points may have just been changed in Rewards.
  const rules = useLoad(editing ? (contest?.id ?? 'new') : null, getPointsRules)
  const title = contest ? 'Edit contest' : 'New contest'
  return (
    <Drawer side="right" open={editing !== null} onOpenChange={(next, details) => {
      if (next) return
      if (busy) details.cancel()
      else props.onClose()
    }}>
      <DrawerBackdrop className="shell-drawer__backdrop" />
      <DrawerContent className="user-drawer">
        <div className="user-drawer__head user-drawer__head--compact">
          <DrawerTitle className="user-drawer__title">{title}</DrawerTitle>
          <DrawerClose className="shell-icon-button" aria-label={`Close ${title.toLowerCase()}`} title="Close" disabled={busy}>
            <X aria-hidden="true" size={20} />
          </DrawerClose>
        </div>
        {rules.data ? (
          <ContestForm {...props} contest={contest} rule={rules.data.applications.contests} onBusyChange={setBusy} />
        ) : (
          <div className="user-drawer__body">
            {rules.error ? <p className="user-form__error" role="alert">{rules.error}</p> : <Loader label="Loading…" />}
          </div>
        )}
      </DrawerContent>
    </Drawer>
  )
}

const KINDS = [
  { value: 'service', label: 'Service', hint: 'For staff.' },
  { value: 'product', label: 'Product', hint: 'For staff and salon managers, as set in the contest settings.' },
] as const
const whole = (text: string, min: number, max: number) =>
  /^\d{1,5}$/.test(text.trim()) && Number(text) >= min && Number(text) <= max ? Number(text) : null

/** What the host does with a contest that exists, in place of its times. */
type Change = 'keep' | 'extend' | 'open' | 'hold'
const said = (time: string) => `${formatDay(time.slice(0, 10))}, ${clockLabel(time.slice(11))}`

/** `ends`, `closed`: the saved times. */
function changes({ status }: Contest, ends: string, closed: string, now: string): Array<{ value: Change; label: string; hint: string }> {
  const over = status === 'finished'
  return [
    status === 'on_hold' ? { value: 'keep', label: 'Resume', hint: 'Participants can go on.' }
      : { value: 'keep', label: over ? 'Finished' : status === 'live' ? 'Live' : 'Upcoming', hint: over ? 'It stays finished.' : 'It goes on as it is.' },
    { value: 'extend', label: 'Extend', hint: `${over ? 'Ended' : 'Ends'} ${said(ends)}. Choose a later end.` },
    // Nobody can join one that is over: it is extended first.
    ...(over ? [] : [
      { value: 'open' as const, label: 'Open participation', hint: `${closed < now ? 'Closed' : 'Closes'} ${said(closed)}. Choose a new deadline.` },
      { value: 'hold' as const, label: 'On hold', hint: 'Participants cannot join, submit or change anything until you resume it.' },
    ]),
  ]
}

function ContestForm({ contest, isAdmin, salons, rule, onClose, onSaved, onBusyChange }: Props & {
  contest?: Contest
  rule: PointsApplications['contests']
  onBusyChange: (busy: boolean) => void
}) {
  const today = todayInKolkata()
  const [title, setTitle] = useState(contest?.title ?? '')
  const [kind, setKind] = useState<ContestKind>(contest?.kind ?? 'service')
  const [rows, setRows] = useState(() => contest?.tasks.map(taskRow) ?? [newTask()])
  // YYYY-MM-DDTHH:MM, India time, as the date and time fields give it.
  const [from, setFrom] = useState(() => (contest ? `${contest.startDate}T${contest.startTime}` : `${today}T${nowInKolkata()}`))
  const [until, setUntil] = useState(contest ? `${contest.endDate}T${contest.endTime}` : `${addDays(today, 30)}T23:59`)
  const [start = '', startTime = ''] = from.split('T')
  const [end = '', endTime = ''] = until.split('T')
  const [closes, setCloses] = useState(contest ? `${contest.joinBy}T${contest.joinTime}` : '')
  const [joinBy = '', joinTime = ''] = closes.split('T')
  const [description, setDescription] = useState(contest?.description ?? '')
  // Admin only: every salon, ones added later too.
  const [everywhere, setEverywhere] = useState(isAdmin && (!contest || contest.salonIds.length === 0))
  const [chosen, setChosen] = useState<string[]>(() =>
    contest ? salons.filter((salon) => contest.salonIds.includes(salon.id)).map((salon) => salon.id) : salons.length === 1 ? [salons[0]!.id] : [],
  )
  const own = contest?.ownPoints ?? null
  const usable = rule.on && rule.points
  const [use, setUse] = useState<'default' | 'custom'>(own !== null || (!contest && !usable) ? 'custom' : 'default')
  const [points, setPoints] = useState(own === null ? '' : String(own))
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const custom = whole(points, 0, 10_000)
  const now = `${today}T${nowInKolkata()}`
  const ends = contest && `${contest.endDate}T${contest.endTime}`
  const closed = contest && `${contest.joinBy}T${contest.joinTime}`
  const [change, setChange] = useState<Change>(contest?.status === 'on_hold' ? 'hold' : 'keep')
  const complete = from !== '' && until !== ''
  const datesWrong = complete && (until <= from || (!contest && until < now))
  const notLater = change === 'extend' && until !== '' && (until <= ends! || until < now)
  const joinWrong = closes !== '' && (closes > until || ((!contest || change === 'open') && closes < now))

  /** Each choice starts from the saved times, so only its own is changed. */
  function choose(next: Change) {
    setChange(next)
    if (ends) setUntil(ends)
    if (closed) setCloses(closed)
  }
  const ready =
    title.trim() !== '' && rows.every(taskReady) && complete && !datesWrong && !notLater && closes !== '' && !joinWrong &&
    (everywhere || chosen.length > 0) && (use === 'default' || custom !== null)
  // Kept once someone joined; the server says so too.
  const fixed = contest !== undefined && (contest.joined > 0 || contest.entries.length > 0)

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!ready || pending) return
    setPending(true)
    onBusyChange(true)
    setError(null)
    try {
      let saved = await saveContest({
        title: title.trim(), kind, startDate: start, endDate: end, startTime, endTime, joinBy, joinTime, onHold: contest && change === 'hold',
        tasks: rows.map((row) => ({ id: row.id, title: row.title.trim(), targetQty: countOf(row)! })),
        points: use === 'custom' ? custom : null, description: description.trim(), salonIds: everywhere ? [] : chosen,
      }, contest?.id)
      try {
        // Saved in the order sent.
        const ids = saved.tasks.map((task) => task.id)
        for (const [index, row] of kind === 'product' ? rows.entries() : []) {
          const had = contest?.tasks.find((task) => task.id === row.id)?.image
          if (row.image?.file) saved = await saveTaskImage(saved.id, ids[index]!, row.image.file)
          else if (had && !row.image) saved = await removeTaskImage(saved.id, ids[index]!)
        }
      } catch (caught) {
        // The contest itself is saved: trying again here would make another one.
        toast.error('Not every image was saved', { description: `${caught instanceof ApiError ? caught.message : 'Something went wrong.'} Edit the contest to try again.` })
      }
      toast.success(contest ? 'Contest saved' : 'Contest created', { description: saved.title })
      onBusyChange(false)
      onSaved(saved)
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Could not save it. Try again.')
      setPending(false)
      onBusyChange(false)
    }
  }

  return (
    <form className="user-form deep-clean-form" onSubmit={(event) => void submit(event)} noValidate>
      <div className="user-form__body">
        {error && <p className="user-form__error" role="alert">{error}</p>}
        <Field name="title">
          <FieldLabel>Name</FieldLabel>
          <Input maxLength={100} placeholder="For example: Keratin month" value={title} disabled={pending} onValueChange={(value) => setTitle(String(value))} />
        </Field>
        <Choices id="contest-kind" title="What is sold" options={KINDS} value={kind} disabled={pending || fixed} onChange={setKind} />
        {fixed && <p className="event-form__hint">People have joined, so this stays as it is.</p>}
        <TaskRows kind={kind} rows={rows} disabled={pending} onChange={setRows} />
        {contest ? (
          <Choices id="contest-change" title="Status" options={changes(contest, ends!, closed!, now)} value={change} disabled={pending} onChange={choose} />
        ) : (
          <Field name="start">
            <FieldLabel>Starts</FieldLabel>
            <Input type="datetime-local" value={from} disabled={pending} onValueChange={(value) => setFrom(String(value))} />
          </Field>
        )}
        {(!contest || change === 'extend') && (
          <Field name="end">
            <FieldLabel>{contest ? 'New end' : 'Ends'}</FieldLabel>
            <Input type="datetime-local" min={ends ?? (from || undefined)} value={until} disabled={pending} onValueChange={(value) => setUntil(String(value))} />
          </Field>
        )}
        {notLater && until !== ends && <p className="user-form__error" role="alert">{until <= ends! ? 'Choose a later end than now set.' : 'It cannot be in the past.'}</p>}
        {!contest && datesWrong && (
          <p className="user-form__error" role="alert">{until <= from ? 'It must end after it starts.' : 'A new contest cannot already be over.'}</p>
        )}
        {(!contest || change === 'open') && (
          <>
            <Field name="joinBy">
              <FieldLabel>Participation closes</FieldLabel>
              <Input type="datetime-local" min={now} max={until || undefined} aria-invalid={joinWrong || undefined} value={closes} disabled={pending} onValueChange={(value) => setCloses(String(value))} />
            </Field>
            {joinWrong ? (
              <p className="user-form__error" role="alert">{closes > until ? 'It must be no later than the contest ends.' : 'It cannot be in the past.'}</p>
            ) : (
              <p className="event-form__hint">Nobody can join after this.</p>
            )}
          </>
        )}
        <fieldset className="deep-clean-form__salons" disabled={pending}>
          <legend>Salons</legend>
          {isAdmin ? (
            <label className="event-form__check salon-list__all">
              <input type="checkbox" checked={everywhere} onChange={(event) => setEverywhere(event.target.checked)} />
              All salons, new ones too
            </label>
          ) : salons.length > 1 && (
            <label className="event-form__check salon-list__all">
              <input type="checkbox" checked={chosen.length === salons.length} onChange={(event) => setChosen(event.target.checked ? salons.map((salon) => salon.id) : [])} />
              All my salons
            </label>
          )}
          {!everywhere && salons.map((salon) => (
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
        <Choices
          id="contest-points"
          title="Points"
          options={[
            { value: 'default', label: 'Use default points', hint: usable ? `${pointsLabel(rule.points!)} for completing every task` : 'None for now: contest points are off in Rewards, Applications.' },
            { value: 'custom', label: 'Custom points', hint: 'Its own number. 0 gives none.' },
          ]}
          value={use}
          disabled={pending}
          onChange={setUse}
        />
        {use === 'custom' && (
          <Field name="points">
            <FieldLabel>Points for completing every task</FieldLabel>
            <Input inputMode="numeric" maxLength={5} placeholder="For example: 50" aria-invalid={(points.trim() !== '' && custom === null) || undefined} value={points} disabled={pending} onValueChange={(value) => setPoints(String(value))} />
          </Field>
        )}
        {use === 'custom' && points.trim() !== '' && custom === null && <p className="user-form__error" role="alert">Points are a whole number from 0 to 10000.</p>}
        <label className="event-form__textarea">
          <span>Details (optional)</span>
          <textarea rows={3} maxLength={1000} placeholder="Anything people taking part should know" value={description} disabled={pending} onChange={(event) => setDescription(event.target.value)} />
        </label>
      </div>
      <div className="user-drawer__foot">
        <Button className="btn drawer-action" data-variant="neutral" type="button" disabled={pending} onClick={onClose}>Cancel</Button>
        <Button className="btn drawer-action" data-variant="primary" type="submit" disabled={pending || !ready}>
          {pending ? 'Saving…' : contest ? 'Save' : 'Create'}
        </Button>
      </div>
    </form>
  )
}

function Choices<T extends string>({ id, title, options, value, disabled, onChange }: {
  id: string
  title: string
  options: ReadonlyArray<{ value: T; label: string; hint: string }>
  value: T
  disabled: boolean
  onChange: (value: T) => void
}) {
  return (
    <section className="deep-clean-form__part">
      <h3 id={id}>{title}</h3>
      <RadioGroup className="report-settings__chain-options" aria-labelledby={id} value={value} disabled={disabled} onValueChange={(next) => onChange(next as T)}>
        {options.map((option) => (
          <label key={option.value} className="report-settings__chain-option" data-selected={value === option.value || undefined}>
            <Radio value={option.value}><RadioIndicator /></Radio>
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
