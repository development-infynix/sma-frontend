import { useState, type ReactNode } from 'react'
import { Button } from '@ui-sdk/react/button'
import { Drawer, DrawerBackdrop, DrawerClose, DrawerContent, DrawerTitle } from '@ui-sdk/react/drawer'
import { Tabs, TabsList, TabsPanel, TabsTab } from '@ui-sdk/react/tabs'
import { Check, CheckCheck, Package, X } from 'lucide-react'
import {
  addParticipantBack,
  deleteContest,
  deleteEntry,
  endContest,
  getContest,
  joinContest,
  leaveContest,
  removeParticipant,
  submitContest,
  verifyAll,
  verifyContest,
  type Contest,
  type ContestEntry,
  type ContestParticipant,
  type ContestPerson,
  type ContestTask,
} from '@/api/contests'
import { pointsLabel } from '@/api/points'
import { ApiError, type Actor } from '@/api/session'
import { Alert } from '@/defaultcomponents/alert'
import { Loader } from '@/defaultcomponents/loader'
import { clockLabel, formatDay, nowInKolkata, todayInKolkata } from '@/lib/dates'
import { toast } from '@/lib/toast'
import { useLoad } from '@/lib/use-load'
import { RejectForm } from './reject-form'
import { FileTile, SubmitForm } from './submit-form'
import { Bar, ContestPill } from './text'

type Props = {
  actor: Actor
  onClose: () => void
  onChanged: (saved: Contest) => void
  onEdit: (contest: Contest) => void
  onDeleted: () => void
}

/** One contest: its rules and tasks, the reader's progress, the work to check, and everyone taking part. */
export function ContestDrawer({ id, ...props }: Props & { id: string | null }) {
  // Keep showing the last one while the drawer animates closed.
  const [shown, setShown] = useState(id)
  if (id && id !== shown) setShown(id)
  // Loaded again at each opening, as others change it.
  const [opening, setOpening] = useState(0)
  const [was, setWas] = useState(id)
  // The task being updated.
  const [submitting, setSubmitting] = useState<ContestTask | null>(null)
  // Whose contest is being rejected.
  const [rejecting, setRejecting] = useState<ContestParticipant | null>(null)
  const [busy, setBusy] = useState(false)
  if (id !== was) {
    setWas(id)
    if (id) {
      setOpening(opening + 1)
      setSubmitting(null)
      setRejecting(null)
    }
  }
  const loaded = useLoad(shown ? `${shown}:${opening}` : null, () => getContest(shown!))
  const changed = (saved: Contest) => {
    loaded.set(saved)
    props.onChanged(saved)
  }

  return (
    <Drawer side="right" open={id !== null} onOpenChange={(open, details) => {
      if (open) return
      if (busy) details.cancel()
      else props.onClose()
    }}>
      <DrawerBackdrop className="shell-drawer__backdrop" />
      <DrawerContent className="user-drawer">
        <div className="user-drawer__head user-drawer__head--compact">
          <DrawerTitle className="user-drawer__title">{submitting ? 'Update task' : rejecting ? 'Reject' : 'Contest'}</DrawerTitle>
          <DrawerClose className="shell-icon-button" aria-label="Close contest" title="Close" disabled={busy}>
            <X aria-hidden="true" size={20} />
          </DrawerClose>
        </div>
        {!loaded.data ? (
          <div className="user-drawer__body">
            {loaded.error ? <p className="user-form__error" role="alert">{loaded.error}</p> : <Loader fill label="Loading the contest…" />}
          </div>
        ) : submitting ? (
          <SubmitForm
            contest={loaded.data}
            task={submitting}
            onBusyChange={setBusy}
            onCancel={() => setSubmitting(null)}
            onSaved={(saved) => {
              setSubmitting(null)
              changed(saved)
            }}
          />
        ) : rejecting ? (
          <RejectForm
            contest={loaded.data}
            person={rejecting}
            onBusyChange={setBusy}
            onCancel={() => setRejecting(null)}
            onSaved={(saved) => {
              setRejecting(null)
              changed(saved)
            }}
          />
        ) : (
          <Details {...props} contest={loaded.data} onChanged={changed} onSubmit={setSubmitting} onReject={setRejecting} />
        )}
      </DrawerContent>
    </Drawer>
  )
}

type Asking =
  | { what: 'end' }
  | { what: 'delete' }
  | { what: 'all' }
  | { what: 'leave' }
  | { what: 'submit' }
  | { what: 'person'; person: ContestPerson }
  | { what: 'verify'; person: ContestPerson }
  | { what: 'remove'; entry: ContestEntry }

function Details({ contest, actor, onClose, onChanged, onEdit, onDeleted, onSubmit, onReject }: Props & {
  contest: Contest
  onSubmit: (task: ContestTask) => void
  onReject: (person: ContestParticipant) => void
}) {
  const [open, setOpen] = useState(false)
  // Kept while its question closes, so the wording does not change.
  const [asking, setAsking] = useState<Asking>({ what: 'end' })
  const ask = (next: Asking) => {
    setAsking(next)
    setOpen(true)
  }
  const organises = actor.role === 'admin' || actor.role === 'cluster'
  const me = contest.participants.find((person) => person.userId === actor.id)
  const toCheck = contest.participants.filter((person) => person.canCheck)
  const updates = contest.entries.filter((entry) => entry.status === 'rejected' || !toCheck.some((person) => person.userId === entry.userId))
  // Someone who may still do tasks: what is left before they can submit the contest.
  const left = me && contest.submit.open ? me.progress.total - me.progress.count : null
  const running = contest.status !== 'ended' && contest.status !== 'finished'
  const [pending, setPending] = useState(false)

  /** Joining and adding back need no question: both can be undone. */
  async function act(run: () => Promise<Contest>, done: string, failed: string) {
    setPending(true)
    try {
      onChanged(await run())
      toast.success(done, { description: contest.title })
    } catch (caught) {
      toast.error(failed, { description: caught instanceof ApiError ? caught.message : 'Try again.' })
    } finally {
      setPending(false)
    }
  }

  async function confirm() {
    switch (asking.what) {
      case 'end':
        onChanged(await endContest(contest.id))
        toast.success('Contest ended', { description: contest.title })
        break
      case 'delete':
        await deleteContest(contest.id)
        toast.success('Contest deleted', { description: contest.title })
        setOpen(false)
        onClose()
        onDeleted()
        return
      case 'all': {
        const { changed } = await verifyAll(contest.id)
        onChanged(await getContest(contest.id))
        toast.success(`${changed} verified`)
        break
      }
      case 'leave':
        onChanged(await leaveContest(contest.id))
        toast.success('You left the contest', { description: contest.title })
        break
      case 'person':
        onChanged(await removeParticipant(contest.id, asking.person.userId))
        toast.success('Removed from the contest', { description: asking.person.name })
        break
      case 'remove':
        onChanged(await deleteEntry(asking.entry.id))
        toast.success('Removed')
        break
      case 'submit':
        onChanged(await submitContest(contest.id))
        toast.success('Contest submitted', { description: 'You get the points once it is verified.' })
        break
      case 'verify':
        onChanged(await verifyContest(contest.id, asking.person.userId))
        toast.success('Verified', { description: asking.person.name })
    }
    setOpen(false)
  }

  const details = (
    <>
      <section className="drawer-card" aria-labelledby="contest-summary">
        <h3 id="contest-summary" className="drawer-card__title">{contest.title}</h3>
        <dl className="drawer-card__rows">
          <div className="drawer-row"><dt>Status</dt><dd><ContestPill status={contest.status} /></dd></div>
          <div className="drawer-row">
            <dt>Points</dt>
            <dd>{contest.points ? `${pointsLabel(contest.points)} for completing every task` : 'None'}</dd>
          </div>
          <div className="drawer-row"><dt>Starts</dt><dd>{formatDay(contest.startDate)}, {clockLabel(contest.startTime)}</dd></div>
          <div className="drawer-row"><dt>Ends</dt><dd>{formatDay(contest.endDate)}, {clockLabel(contest.endTime)}</dd></div>
          <div className="drawer-row"><dt>Participate by</dt><dd>{closing(contest)}</dd></div>
          <div className="drawer-row"><dt>Participating</dt><dd>{contest.joined}</dd></div>
          <div className="drawer-row"><dt>Who can participate</dt><dd>{contest.contestants.map((role) => (role === 'staff' ? 'Staff' : 'Salon managers')).join(', ') || 'Nobody now'}</dd></div>
          <div className="drawer-row"><dt>Salons</dt><dd>{contest.salonIds.length ? contest.salonNames.join(', ') : 'All salons'}</dd></div>
          <div className="drawer-row"><dt>Created by</dt><dd>{contest.createdBy}</dd></div>
          {contest.description && <div className="drawer-row"><dt>Details</dt><dd className="contest-details">{contest.description}</dd></div>}
        </dl>
      </section>

      <section className="drawer-card" aria-labelledby="contest-tasks">
        <h3 id="contest-tasks" className="drawer-card__title day-lists__title">
          <span>{contest.kind === 'product' ? 'Products to sell' : 'Services to do'}</span>
          <span className="data-table__num">{contest.tasks.length}</span>
        </h3>
        <ul className={contest.kind === 'product' ? 'contest-tiles contest-tiles--card' : 'contest-rows'}>
          {contest.tasks.map((task, index) => (
            <TaskItem key={task.id} number={index + 1} task={task} tile={contest.kind === 'product'} onSubmit={contest.submit.open && (!task.mine || task.mine === 'rejected') ? () => onSubmit(task) : undefined} />
          ))}
        </ul>
      </section>

      {running && joinNote(contest, actor.role) && <p className="contest-note">{joinNote(contest, actor.role)}</p>}

      {me && (
        <section className="drawer-card" aria-labelledby="contest-mine">
          <h3 id="contest-mine" className="drawer-card__title">My progress</h3>
          <ul className="contest-rows">
            <li><ProgressRow label="Tasks done" person={me} /></li>
          </ul>
          {me.progress.state === 'rejected' && me.reason && (
            <p className="user-form__warning contest-reason"><strong>Rejected{me.decidedBy ? ` by ${me.decidedBy}` : ''}:</strong> {me.reason}</p>
          )}
          {left !== null && <p className="contest-none">{left ? 'Once every task is done, submit the contest to be checked.' : 'Every task is done. Submit the contest to be checked.'}</p>}
        </section>
      )}

      {toCheck.length > 0 && (
        <section className="drawer-card" aria-labelledby="contest-check">
          <h3 id="contest-check" className="drawer-card__title day-lists__title">
            <span>To check</span>
            <span className="data-table__num">{contest.waiting}</span>
          </h3>
          <ul className="contest-rows">
            {toCheck.map((person) => (
              <li key={person.userId} className="contest-entry">
                <span className="reward-row__text">
                  <strong>{person.name}</strong>
                  <span className="role-card__meta">{about(person)}{person.submittedAt ? ` · submitted ${formatDay(todayInKolkata(new Date(person.submittedAt)))}` : ''}</span>
                </span>
                {person.reason && <p className="user-form__warning"><strong>Rejected before:</strong> {person.reason}</p>}
                <ul className="contest-rows contest-rows--in">
                  {contest.tasks.flatMap((task, index) =>
                    contest.entries
                      .filter((entry) => entry.userId === person.userId && entry.taskId === task.id && entry.status !== 'rejected')
                      .map((entry) => <Entry key={entry.id} number={index + 1} entry={entry} named={false} />),
                  )}
                </ul>
                <div className="approval-step__actions">
                  <Button className="btn drawer-action" data-variant="primary" type="button" aria-label={`Verify ${person.name}`} onClick={() => ask({ what: 'verify', person })}>
                    <Check aria-hidden="true" size={16} /> Verify
                  </Button>
                  <Button className="btn drawer-action" data-variant="danger" type="button" aria-label={`Reject ${person.name}`} onClick={() => onReject(person)}>
                    <X aria-hidden="true" size={16} /> Reject
                  </Button>
                </div>
              </li>
            ))}
          </ul>
          {toCheck.length > 1 && (
            <button type="button" className="list-editor__add contest-all" onClick={() => ask({ what: 'all' })}>
              <CheckCheck aria-hidden="true" size={16} /> Verify all {contest.waiting}
            </button>
          )}
        </section>
      )}

      {updates.length > 0 && (
        <section className="drawer-card" aria-labelledby="contest-sent">
          <h3 id="contest-sent" className="drawer-card__title">{organises || contest.canManage ? 'Task updates' : 'My task updates'}</h3>
          <ul className="contest-rows">
            {updates.map((entry) => (
              <Entry key={entry.id} number={numberOf(contest, entry)} entry={entry} named={entry.userId !== actor.id} onRemove={entry.canDelete ? () => ask({ what: 'remove', entry }) : undefined} />
            ))}
          </ul>
        </section>
      )}
    </>
  )

  return (
    <>
      {contest.board ? (
        <Tabs className="event-drawer__tabs" defaultValue="details">
          <TabsList aria-label="Contest sections" className="day-drawer__tabs">
            <TabsTab value="details">Details</TabsTab>
            <TabsTab value="board">Leaderboard</TabsTab>
          </TabsList>
          <TabsPanel value="details" className="user-drawer__body">{details}</TabsPanel>
          <TabsPanel value="board" className="user-drawer__body">
            <Leaderboard
              me={actor.id}
              contest={contest}
              onRemove={contest.canManage ? (person) => ask({ what: 'person', person }) : undefined}
            />
            {contest.removed.length > 0 && (
              <section className="drawer-card" aria-labelledby="contest-removed">
                <h3 id="contest-removed" className="drawer-card__title day-lists__title">
                  <span>Removed</span>
                  <span className="data-table__num">{contest.removed.length}</span>
                </h3>
                <ul className="contest-rows">
                  {contest.removed.map((person) => (
                    <li key={person.userId} className="contest-person">
                      <span className="reward-row__text">
                        <strong>{person.name}</strong>
                        <span className="role-card__meta">{about(person)}</span>
                      </span>
                      <Button className="btn drawer-action" data-variant="neutral" type="button" disabled={pending} aria-label={`Add ${person.name} back`}
                        onClick={() => void act(() => addParticipantBack(contest.id, person.userId), `${person.name} is back`, 'Could not add them back')}>
                        Add back
                      </Button>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </TabsPanel>
        </Tabs>
      ) : (
        <div className="user-drawer__body">{details}</div>
      )}

      {(contest.canManage || contest.canJoin || contest.canLeave || left !== null) && (
        <div className="user-drawer__foot">
          {contest.canManage && (
            <>
              <Button className="btn drawer-action" data-variant="danger" type="button" onClick={() => ask({ what: 'delete' })}>Delete</Button>
              {running && <Button className="btn drawer-action" data-variant="neutral" type="button" onClick={() => ask({ what: 'end' })}>End now</Button>}
              {contest.status !== 'ended' && <Button className="btn drawer-action" data-variant={contest.canJoin || left !== null ? 'neutral' : 'primary'} type="button" onClick={() => onEdit(contest)}>Edit</Button>}
            </>
          )}
          {contest.canLeave && <Button className="btn drawer-action" data-variant="neutral" type="button" onClick={() => ask({ what: 'leave' })}>Leave</Button>}
          {left !== null && (
            <Button className="btn drawer-action" data-variant="primary" type="button" disabled={left > 0} onClick={() => ask({ what: 'submit' })}>Submit contest</Button>
          )}
          {contest.canJoin && (
            <Button className="btn drawer-action" data-variant="primary" type="button" disabled={pending}
              onClick={() => void act(() => joinContest(contest.id), 'You are participating', 'Could not join')}>
              {pending ? 'Joining…' : 'Participate'}
            </Button>
          )}
        </div>
      )}
      <Alert open={open} onOpenChange={setOpen} {...question(asking, contest)} onConfirm={confirm} />
    </>
  )
}

const numberOf = (contest: Contest, entry: ContestEntry) => contest.tasks.findIndex((task) => task.id === entry.taskId) + 1

const about = (person: ContestPerson) => [person.role === 'manager' ? 'Salon manager' : null, person.salonName].filter(Boolean).join(' · ')

const closing = ({ joinBy, joinTime }: Contest) => `${formatDay(joinBy)}, ${clockLabel(joinTime)}`

/** Why the reader cannot join or go on; null: nothing to say. */
function joinNote(contest: Contest, role: Actor['role']) {
  if (contest.status === 'on_hold') return 'On hold: nobody can join or submit until the host resumes it.'
  if (contest.me === 'removed') return 'The host removed you from this contest. Only they can add you back.'
  const for_ = role === 'staff' || (role === 'manager' && contest.kind === 'product')
  if (!for_ || contest.me) return null
  if (!contest.contestants.includes(role)) return `Admin has not allowed ${role === 'staff' ? 'staff' : 'salon managers'} to participate in contests.`
  return !contest.canJoin ? `Participation closed on ${closing(contest)}.` : null
}

function question(asking: Asking, contest: Contest) {
  if (asking.what === 'leave') {
    return {
      title: `Leave ${contest.title}?`,
      description: `${contest.joinBy} ${contest.joinTime}` < `${todayInKolkata()} ${nowInKolkata()}` ? 'Participation has closed, so you cannot join again.' : `You can join again until ${closing(contest)}.`,
      confirmLabel: 'Leave', pendingLabel: 'Leaving…', tone: 'danger' as const,
    }
  }
  if (asking.what === 'person') {
    return {
      title: `Remove ${asking.person.name}?`,
      description: 'Their work stops counting, and they can only return if you add them back. Points already given stay.',
      confirmLabel: 'Remove', pendingLabel: 'Removing…', tone: 'danger' as const,
    }
  }
  if (asking.what === 'end') {
    return {
      title: `End ${contest.title} now?`,
      description: 'No more tasks can be done, and no contest submitted. Those already submitted can still be checked.',
      confirmLabel: 'End now', pendingLabel: 'Ending…', tone: 'danger' as const,
    }
  }
  if (asking.what === 'delete') {
    return {
      title: `Delete ${contest.title}?`,
      description: 'Everything submitted for it is lost. Points already given stay.',
      confirmLabel: 'Delete', pendingLabel: 'Deleting…', tone: 'danger' as const,
    }
  }
  if (asking.what === 'all') {
    return {
      title: `Verify all ${contest.waiting}?`,
      description: 'All of them get their points. This cannot be undone.',
      confirmLabel: 'Verify all', pendingLabel: 'Verifying…', tone: 'primary' as const,
    }
  }
  if (asking.what === 'submit') {
    return {
      title: `Submit ${contest.title}?`,
      description: 'All your tasks are sent to be checked. You cannot change them until then.',
      confirmLabel: 'Submit contest', pendingLabel: 'Submitting…', tone: 'primary' as const,
    }
  }
  if (asking.what === 'verify') {
    return {
      title: `Verify ${asking.person.name}?`,
      description: `${contest.points ? `They completed the contest and get ${pointsLabel(contest.points)}.` : 'They completed the contest.'} This cannot be undone.`,
      confirmLabel: 'Verify', pendingLabel: 'Verifying…', tone: 'primary' as const,
    }
  }
  const { entry } = asking
  return { title: 'Remove this update?', description: `${entry.userName}: ${entry.taskTitle}. The task can be done again.`, confirmLabel: 'Remove', pendingLabel: 'Removing…', tone: 'danger' as const }
}

/** A product as a tile, its picture on top; a service, which has none, as a row. */
function TaskItem({ number, task, tile, onSubmit }: { number: number; task: ContestTask; tile: boolean; onSubmit?: () => void }) {
  const text = (
    <span className="contest-tile__text">
      <strong title={task.title}>{task.title}</strong>
      <span className="role-card__meta">Task {number} · {task.targetQty} per person</span>
    </span>
  )
  const submit = onSubmit && (
    <Button className="btn drawer-action" data-variant="primary" type="button" aria-label={`Update ${task.title}`} onClick={onSubmit}>
      {task.mine ? 'Do again' : 'Update'}
    </Button>
  )
  if (!tile) {
    return (
      <li className="contest-person">
        {text}
        <span className="contest-task__state">
          {task.mine && <ContestPill status={task.mine} />}
          {submit}
        </span>
      </li>
    )
  }
  return (
    <li className="contest-tile">
      <span className="contest-tile__picture">
        {task.image ? (
          <a href={task.image.url} target="_blank" rel="noreferrer" title={task.image.name}>
            <img src={task.image.url} alt={task.title} />
          </a>
        ) : (
          <Package aria-hidden="true" size={32} />
        )}
        {task.mine && <span className="contest-tile__state"><ContestPill status={task.mine} /></span>}
      </span>
      <span className="contest-tile__foot">
        {text}
        {submit}
      </span>
    </li>
  )
}

function ProgressRow({ place, label, meta, person: { progress, earned }, children }: { place?: ReactNode; label: string; meta?: string; person: ContestParticipant; children?: ReactNode }) {
  return (
    <div className="contest-progress">
      <span className="contest-progress__top">
        {place}
        <span className="reward-row__text">
          <strong>{label}</strong>
          {meta && <span className="role-card__meta">{meta}</span>}
        </span>
        <span className="contest-progress__count">{progress.count} of {progress.total}</span>
        {children}
      </span>
      <Bar count={progress.count} target={progress.total} done={progress.state === 'verified'} />
      <span className="role-card__meta">
        {progress.state === 'verified' ? `Verified${earned ? ` · +${pointsLabel(earned)}` : ''}`
          : progress.state === 'sent' ? 'Submitted, waiting to be checked'
          : progress.state === 'rejected' ? (progress.count < progress.total ? `Rejected, ${progress.total - progress.count} to do again` : 'Done again, not submitted yet')
          : progress.count === progress.total ? 'Every task done, not submitted yet'
          : progress.count ? `${progress.total - progress.count} to go`
          : 'Nothing done yet'}
      </span>
    </div>
  )
}

/** Everyone's progress, in their places; someone who has done nothing has none yet. */
function Leaderboard({ me, contest, onRemove }: { me: string; contest: Contest; onRemove?: (person: ContestPerson) => void }) {
  const people = contest.participants
  return (
    <section className="drawer-card" aria-labelledby="contest-people">
      <h3 id="contest-people" className="drawer-card__title day-lists__title">
        <span>Leaderboard</span>
        <span className="data-table__num">{people.length}</span>
      </h3>
      {people.length === 0 && <p className="contest-none">Nobody has joined yet.</p>}
      <ul className="contest-rows">
        {people.map((person, index) => (
          <li key={person.userId} className={person.userId === me ? 'contest-board__me' : undefined}>
            <ProgressRow place={<Place number={person.progress.count ? index + 1 : null} />} label={person.userId === me ? `${person.name} (you)` : person.name} meta={about(person)} person={person}>
              {onRemove && (
                <button type="button" className="contest-remove" aria-label={`Remove ${person.name} from the contest`} title="Remove" onClick={() => onRemove(person)}>
                  <X aria-hidden="true" size={16} />
                </button>
              )}
            </ProgressRow>
          </li>
        ))}
      </ul>
    </section>
  )
}

function Place({ number }: { number: number | null }) {
  return (
    <span className="contest-place" data-top={number !== null && number <= 3 ? number : undefined}>
      <span className="visually-hidden">{number ? 'Place ' : 'No place yet'}</span>
      {number ?? <span aria-hidden="true">–</span>}
    </span>
  )
}

function Entry({ number, entry, named, onRemove }: { number: number; entry: ContestEntry; named: boolean; onRemove?: () => void }) {
  const meta = [
    named ? entry.salonName : null,
    entry.verifiedBy ? `checked by ${entry.verifiedBy}` : null,
  ].filter(Boolean)
  return (
    <li className="contest-entry">
      <span className="contest-progress__top">
        <span className="reward-row__text">
          <strong>{named ? entry.userName : entry.taskTitle}</strong>
          <span className="role-card__meta">Task {number} · {named ? `${entry.taskTitle} · ` : ''}{formatDay(entry.date)}</span>
        </span>
        <ContestPill status={entry.status} />
      </span>
      {entry.note && <span className="contest-entry__note">{entry.note}</span>}
      {meta.length > 0 && <span className="role-card__meta">{meta.join(' · ')}</span>}
      {entry.files.length > 0 && (
        <span className="contest-photos">
          {entry.files.map((file, index) => (
            <a key={file.url} href={file.url} target="_blank" rel="noreferrer" title={file.name}>
              {file.image ? <img src={file.url} alt={`Proof ${index + 1} from ${entry.userName}`} /> : <FileTile name={file.name} />}
            </a>
          ))}
        </span>
      )}
      {onRemove && (
        <div className="approval-step__actions">
          <Button className="btn drawer-action" data-variant="neutral" type="button" aria-label={`Remove ${entry.taskTitle}, ${entry.userName}`} onClick={onRemove}>Remove</Button>
        </div>
      )}
    </li>
  )
}
