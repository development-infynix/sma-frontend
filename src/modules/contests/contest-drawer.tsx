import { useState, type ReactNode } from 'react'
import { Button } from '@ui-sdk/react/button'
import { Drawer, DrawerBackdrop, DrawerClose, DrawerContent, DrawerTitle } from '@ui-sdk/react/drawer'
import { Check, CheckCheck, Plus, X } from 'lucide-react'
import {
  decideEntry,
  deleteContest,
  deleteEntry,
  endContest,
  getContest,
  verifyAllEntries,
  type Contest,
  type ContestEntry,
  type ContestParticipant,
} from '@/api/contests'
import { pointsLabel } from '@/api/points'
import type { Actor } from '@/api/session'
import { Alert } from '@/defaultcomponents/alert'
import { Loader } from '@/defaultcomponents/loader'
import { formatDay } from '@/lib/dates'
import { toast } from '@/lib/toast'
import { useLoad } from '@/lib/use-load'
import { SubmitForm } from './submit-form'
import { Bar, ContestPill, daysText, pocketText, targetText } from './text'

type Props = {
  actor: Actor
  onClose: () => void
  onChanged: (saved: Contest) => void
  onEdit: (contest: Contest) => void
  onDeleted: () => void
}

/** One contest: its rules, the reader's progress, the work to check, and everyone taking part. */
export function ContestDrawer({ id, ...props }: Props & { id: string | null }) {
  // Keep showing the last one while the drawer animates closed.
  const [shown, setShown] = useState(id)
  if (id && id !== shown) setShown(id)
  // Loaded again at each opening, as others change it.
  const [opening, setOpening] = useState(0)
  const [was, setWas] = useState(id)
  const [submitting, setSubmitting] = useState(false)
  const [busy, setBusy] = useState(false)
  if (id !== was) {
    setWas(id)
    if (id) {
      setOpening(opening + 1)
      setSubmitting(false)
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
          <DrawerTitle className="user-drawer__title">{submitting ? 'Submit work' : 'Contest'}</DrawerTitle>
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
            userId={props.actor.id}
            onBusyChange={setBusy}
            onCancel={() => setSubmitting(false)}
            onSaved={(saved) => {
              setSubmitting(false)
              changed(saved)
            }}
          />
        ) : (
          <Details {...props} contest={loaded.data} onChanged={changed} onSubmit={() => setSubmitting(true)} />
        )}
      </DrawerContent>
    </Drawer>
  )
}

type Asking =
  | { what: 'end' }
  | { what: 'delete' }
  | { what: 'all' }
  | { what: 'verify' | 'reject' | 'remove'; entry: ContestEntry }

function Details({ contest, actor, onClose, onChanged, onEdit, onDeleted, onSubmit }: Props & { contest: Contest; onSubmit: () => void }) {
  const [open, setOpen] = useState(false)
  // Kept while its question closes, so the wording does not change.
  const [asking, setAsking] = useState<Asking>({ what: 'end' })
  const ask = (next: Asking) => {
    setAsking(next)
    setOpen(true)
  }
  const organises = actor.role === 'admin' || actor.role === 'cluster'
  const me = contest.participants.find((person) => person.userId === actor.id)
  const others = contest.participants.filter((person) => person !== me)
  const toCheck = organises ? contest.entries.filter((entry) => entry.status === 'pending') : []
  const sent = organises ? contest.entries.filter((entry) => entry.status !== 'pending') : contest.entries
  const running = contest.status === 'live' || contest.status === 'upcoming'
  const maySubmit = contest.submit.people.length > 0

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
        const { changed } = await verifyAllEntries(contest.id)
        onChanged(await getContest(contest.id))
        toast.success(`${changed} verified`)
        break
      }
      case 'remove':
        onChanged(await deleteEntry(asking.entry.id))
        toast.success('Removed')
        break
      default: {
        const verified = asking.what === 'verify'
        onChanged(await decideEntry(asking.entry.id, verified ? 'verified' : 'rejected'))
        toast.success(verified ? 'Verified' : 'Rejected', { description: asking.entry.userName })
      }
    }
    setOpen(false)
  }

  return (
    <>
      <div className="user-drawer__body">
        <section className="drawer-card" aria-labelledby="contest-summary">
          <h3 id="contest-summary" className="drawer-card__title">{contest.title}</h3>
          <dl className="drawer-card__rows">
            <div className="drawer-row"><dt>Status</dt><dd><ContestPill status={contest.status} /></dd></div>
            <div className="drawer-row"><dt>{contest.kind === 'product' ? 'Product' : 'Service'}</dt><dd>{contest.item}</dd></div>
            <div className="drawer-row"><dt>Target</dt><dd>{targetText(contest)}, per person</dd></div>
            <div className="drawer-row">
              <dt>Points</dt>
              <dd>{contest.points ? `${pointsLabel(contest.points)} ${contest.period === 'week' ? 'for each week reached' : 'for reaching it'}` : 'None'}</dd>
            </div>
            <div className="drawer-row"><dt>Dates</dt><dd>{formatDay(contest.startDate)} – {formatDay(contest.endDate)}</dd></div>
            <div className="drawer-row"><dt>Days that count</dt><dd>{daysText(contest.days)}</dd></div>
            <div className="drawer-row"><dt>Who takes part</dt><dd>{contest.kind === 'product' ? 'Salon managers and staff' : 'Staff'}</dd></div>
            <div className="drawer-row"><dt>Salons</dt><dd>{contest.salonIds.length ? contest.salonNames.join(', ') : 'All salons'}</dd></div>
            <div className="drawer-row"><dt>Created by</dt><dd>{contest.createdBy}</dd></div>
            {contest.description && <div className="drawer-row"><dt>Details</dt><dd className="contest-details">{contest.description}</dd></div>}
          </dl>
        </section>

        {me && (
          <section className="drawer-card" aria-labelledby="contest-mine">
            <h3 id="contest-mine" className="drawer-card__title">My progress</h3>
            <ul className="contest-rows">
              {me.pockets.map((pocket, index) => (
                <li key={pocket.key}>
                  <Progress label={pocketText(pocket.key, index === 0 && contest.status === 'live')} pocket={pocket} target={contest.targetQty} />
                </li>
              ))}
            </ul>
          </section>
        )}

        {toCheck.length > 0 && (
          <section className="drawer-card" aria-labelledby="contest-check">
            <h3 id="contest-check" className="drawer-card__title day-lists__title">
              <span>To check</span>
              <span className="data-table__num">{contest.waiting}</span>
            </h3>
            <ul className="contest-rows">
              {toCheck.map((entry) => (
                <Entry key={entry.id} entry={entry} named onRemove={entry.canDelete ? () => ask({ what: 'remove', entry }) : undefined}>
                  <Button className="btn drawer-action" data-variant="primary" type="button" aria-label={`Verify ${entry.userName}, ${formatDay(entry.date)}`} onClick={() => ask({ what: 'verify', entry })}>
                    <Check aria-hidden="true" size={16} /> Verify
                  </Button>
                  <Button className="btn drawer-action" data-variant="danger" type="button" aria-label={`Reject ${entry.userName}, ${formatDay(entry.date)}`} onClick={() => ask({ what: 'reject', entry })}>
                    <X aria-hidden="true" size={16} /> Reject
                  </Button>
                </Entry>
              ))}
            </ul>
            {toCheck.length > 1 && (
              <button type="button" className="list-editor__add contest-all" onClick={() => ask({ what: 'all' })}>
                <CheckCheck aria-hidden="true" size={16} /> Verify all {contest.waiting}
              </button>
            )}
          </section>
        )}

        {(organises || others.length > 0) && <People people={others} contest={contest} />}

        {sent.length > 0 && (
          <section className="drawer-card" aria-labelledby="contest-sent">
            <h3 id="contest-sent" className="drawer-card__title">{organises ? 'Checked' : 'Submitted work'}</h3>
            <ul className="contest-rows">
              {sent.map((entry) => (
                <Entry key={entry.id} entry={entry} named={entry.userId !== actor.id} onRemove={entry.canDelete ? () => ask({ what: 'remove', entry }) : undefined} />
              ))}
            </ul>
          </section>
        )}
        {maySubmit && !contest.submit.days.length && (
          <p className="event-form__hint" role="status">None of this contest's days have come yet. It counts {daysText(contest.days)}.</p>
        )}
      </div>

      {(contest.canManage || maySubmit) && (
        <div className="user-drawer__foot">
          {contest.canManage && (
            <>
              <Button className="btn drawer-action" data-variant="danger" type="button" onClick={() => ask({ what: 'delete' })}>Delete</Button>
              {running && <Button className="btn drawer-action" data-variant="neutral" type="button" onClick={() => ask({ what: 'end' })}>End now</Button>}
              {contest.status !== 'ended' && <Button className="btn drawer-action" data-variant={maySubmit ? 'neutral' : 'primary'} type="button" onClick={() => onEdit(contest)}>Edit</Button>}
            </>
          )}
          {maySubmit && (
            <Button className="btn drawer-action" data-variant="primary" type="button" disabled={!contest.submit.days.length} onClick={onSubmit}>
              <Plus aria-hidden="true" size={16} /> Submit work
            </Button>
          )}
        </div>
      )}
      <Alert open={open} onOpenChange={setOpen} {...question(asking, contest)} onConfirm={confirm} />
    </>
  )
}

function question(asking: Asking, contest: Contest) {
  if (asking.what === 'end') {
    return {
      title: `End ${contest.title} now?`,
      description: 'No more work can be submitted. What was already submitted can still be checked.',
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
      description: 'Everyone who reaches the target gets their points. This cannot be undone.',
      confirmLabel: 'Verify all', pendingLabel: 'Verifying…', tone: 'primary' as const,
    }
  }
  const { entry } = asking
  const what = `${entry.userName}: ${entry.qty} on ${formatDay(entry.date)}.`
  if (asking.what === 'verify') return { title: 'Verify this work?', description: `${what} This cannot be undone.`, confirmLabel: 'Verify', pendingLabel: 'Verifying…', tone: 'primary' as const }
  if (asking.what === 'reject') return { title: 'Reject this work?', description: `${what} It will not count, and this cannot be undone.`, confirmLabel: 'Reject', pendingLabel: 'Rejecting…', tone: 'danger' as const }
  return { title: 'Remove this work?', description: `${what} It can be submitted again.`, confirmLabel: 'Remove', pendingLabel: 'Removing…', tone: 'danger' as const }
}

function Progress({ label, meta, pocket, target }: { label: string; meta?: string; pocket: ContestParticipant['pockets'][number]; target: number }) {
  return (
    <div className="contest-progress">
      <span className="contest-progress__top">
        <span className="reward-row__text">
          <strong>{label}</strong>
          {meta && <span className="role-card__meta">{meta}</span>}
        </span>
        <span className="contest-progress__count">{pocket.count} of {target}</span>
      </span>
      <Bar count={pocket.count} target={target} done={pocket.confirmed} />
      <span className="role-card__meta">
        {pocket.confirmed ? `Target reached${pocket.earned ? ` · +${pointsLabel(pocket.earned)}` : ''}`
          : pocket.pending ? `${pocket.pending} waiting to be checked`
          : pocket.count ? `${target - pocket.count} to go`
          : 'Nothing submitted yet'}
      </span>
    </div>
  )
}

function People({ people, contest }: { people: ContestParticipant[]; contest: Contest }) {
  return (
    <section className="drawer-card" aria-labelledby="contest-people">
      <h3 id="contest-people" className="drawer-card__title day-lists__title">
        <span>Taking part</span>
        <span className="data-table__num">{people.length}</span>
      </h3>
      {people.length === 0 && <p className="contest-none">Nobody at these salons takes part yet.</p>}
      <ul className="contest-rows">
        {people.map((person) => {
          const [now, ...before] = person.pockets
          const reached = before.filter((pocket) => pocket.confirmed).length
          const meta = [person.role === 'manager' ? 'Salon manager' : null, person.salonName, reached ? `${reached} earlier week${reached === 1 ? '' : 's'} reached` : null]
          return (
            <li key={person.userId}>
              <Progress label={person.name} meta={meta.filter(Boolean).join(' · ')} pocket={now!} target={contest.targetQty} />
            </li>
          )
        })}
      </ul>
    </section>
  )
}

function Entry({ entry, named, onRemove, children }: { entry: ContestEntry; named: boolean; onRemove?: () => void; children?: ReactNode }) {
  const meta = [
    named ? entry.salonName : null,
    entry.submittedBy ? `submitted by ${entry.submittedBy}` : null,
    entry.verifiedBy ? `checked by ${entry.verifiedBy}` : null,
  ].filter(Boolean)
  return (
    <li className="contest-entry">
      <span className="contest-progress__top">
        <span className="reward-row__text">
          <strong>{named ? entry.userName : formatDay(entry.date)}</strong>
          <span className="role-card__meta">{named ? `${formatDay(entry.date)} · ` : ''}Quantity {entry.qty}</span>
        </span>
        <ContestPill status={entry.status} />
      </span>
      {entry.note && <span className="contest-entry__note">{entry.note}</span>}
      {meta.length > 0 && <span className="role-card__meta">{meta.join(' · ')}</span>}
      {entry.photos.length > 0 && (
        <span className="contest-photos">
          {entry.photos.map((photo, index) => (
            <a key={photo.url} href={photo.url} target="_blank" rel="noreferrer" title={photo.name}>
              <img src={photo.url} alt={`Proof ${index + 1} from ${entry.userName}`} />
            </a>
          ))}
        </span>
      )}
      {(children || onRemove) && (
        <div className="approval-step__actions">
          {children}
          {onRemove && <Button className="btn drawer-action" data-variant="neutral" type="button" aria-label={`Remove ${formatDay(entry.date)}, ${entry.userName}`} onClick={onRemove}>Remove</Button>}
        </div>
      )}
    </li>
  )
}
