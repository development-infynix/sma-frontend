import { useState, type FormEvent } from 'react'
import { Button } from '@ui-sdk/react/button'
import { Drawer, DrawerBackdrop, DrawerClose, DrawerContent, DrawerTitle } from '@ui-sdk/react/drawer'
import { Field, FieldLabel } from '@ui-sdk/react/field'
import { Input } from '@ui-sdk/react/input'
import { Tabs, TabsList, TabsPanel, TabsTab } from '@ui-sdk/react/tabs'
import { ChevronDown, X } from 'lucide-react'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@ui-sdk/react/select'
import {
  acknowledgeEvent,
  deleteEvent,
  eventAction,
  eventHistory,
  getEvent,
  type ActionField,
  type CalendarEvent,
    type EventType,
  type HistoryEntry,
} from '@/api/calendar'
import { ApiError, type Role, type SalonSummary } from '@/api/session'
import { Alert } from '@/defaultcomponents/alert'
import { EmptyState } from '@/defaultcomponents/empty-state'
import { HistoryTimeline, type HistoryItem } from '@/defaultcomponents/history-timeline'
import { Loader } from '@/defaultcomponents/loader'
import { toast } from '@/lib/toast'
import { useLoad } from '@/lib/use-load'
import { EventForm } from './event-form'
import { eventLabel, formatMoment, fromLocalInput, historyLabel, roleName, statusLabel, statusName, statusTone, TYPE_LABEL } from './labels'
import { BadgePill } from './notice-badge'
import { PeoplePicker } from './people-picker'

const DANGER = new Set(['reject', 'cancel', 'decline_cancel', 'decline_extension'])

const FIELD_LABEL: Record<ActionField, string> = {
  note: 'Note',
  remarks: 'Remarks',
  reason: 'Reason',
  holdUntil: 'Hold until (India time)',
  holdReason: 'Why it is on hold',
  until: 'New deadline you need (India time)',
  deadline: 'Deadline (India time)',
  assigneeId: 'Assign to',
}
const MOMENT_FIELDS = new Set<ActionField>(['holdUntil', 'until', 'deadline'])

export type DrawerMode = { kind: 'view'; event: CalendarEvent } | { kind: 'new'; type: EventType } | { kind: 'edit'; event: CalendarEvent }

/**
 * One event: its details, the actions the server allows the caller (D12), History, and the edit
 * form. A 409 shows the event as it now stands and tells the caller it moved on.
 */
export function EventDrawer({
  mode,
  role,
  salons,
  onClose,
  onChanged,
  onDeleted,
  onEdit,
}: {
  mode: DrawerMode | null
  role: Role
  salons: SalonSummary[]
  onClose: () => void
  onChanged: (event: CalendarEvent) => void
  onDeleted: (event: CalendarEvent) => void
  onEdit: (event: CalendarEvent) => void
}) {
  const open = mode !== null
  const title = mode?.kind === 'new'
    ? `New ${TYPE_LABEL[mode.type].toLowerCase()}`
    : mode?.kind === 'edit'
      ? `Edit ${eventLabel(mode.event).toLowerCase()}`
      : mode?.event.title ?? 'Event'

  return (
    <Drawer side="right" open={open} onOpenChange={(next) => { if (!next) onClose() }}>
      <DrawerBackdrop className="shell-drawer__backdrop" />
      <DrawerContent className="user-drawer event-drawer">
        <div className="user-drawer__head user-drawer__head--compact">
          <DrawerTitle className="user-drawer__title">{title}</DrawerTitle>
          <DrawerClose className="shell-icon-button" aria-label="Close" title="Close">
            <X aria-hidden="true" size={20} />
          </DrawerClose>
        </div>
        {mode?.kind === 'new' || mode?.kind === 'edit' ? (
          <EventForm
            key={mode.kind === 'edit' ? mode.event.id : mode.type}
            type={mode.kind === 'edit' ? mode.event.type : mode.type}
            event={mode.kind === 'edit' ? mode.event : undefined}
            role={role}
            salons={salons}
            onCancel={onClose}
            onSaved={(saved) => {
              onChanged(saved)
              toast.success(mode.kind === 'edit' ? 'Saved' : `${eventLabel(saved)} ${saved.kind === 'notice' ? 'published' : 'created'}`)
              onClose()
            }}
          />
        ) : mode?.kind === 'view' ? (
          <EventView
            key={mode.event.id}
            event={mode.event}
            onChanged={onChanged}
            onDeleted={(event) => { onDeleted(event); onClose() }}
            onEdit={onEdit}
          />
        ) : null}
      </DrawerContent>
    </Drawer>
  )
}

/**
 * An event as the drawer shows it, without the drawer: Details and History, then Acknowledge, Edit
 * and Delete at the foot. Also Notices' side panel on desktop.
 */
export function EventView({
  event,
  onChanged,
  onDeleted,
  onEdit,
}: {
  event: CalendarEvent
  onChanged: (event: CalendarEvent) => void
  onDeleted: (event: CalendarEvent) => void
  onEdit: (event: CalendarEvent) => void
}) {
  const loaded = useLoad(event.id, () => getEvent(event.id))
  const current = loaded.data ?? event
  const [tab, setTab] = useState('details')
  const [deleteOpen, setDeleteOpen] = useState(false)

  function changed(next: CalendarEvent) {
    loaded.set(next)
    onChanged(next)
  }

  return (
    <>
      {!loaded.data && !loaded.error ? (
        <Loader fill label="Loading…" />
      ) : (
        <Tabs className="event-drawer__tabs" value={tab} onValueChange={(value) => setTab(String(value))}>
          <TabsList aria-label="Event sections" className="day-drawer__tabs">
            <TabsTab value="details">Details</TabsTab>
            <TabsTab value="history">History</TabsTab>
          </TabsList>
          <TabsPanel value="details" className="user-drawer__body event-drawer__body">
            {loaded.error && <p className="user-form__error" role="alert">{loaded.error}</p>}
            {/* An announcement leads with what it says. */}
            {current.type === 'announcement' && <EventMessage event={current} />}
            {current.type === 'announcement' && <Acknowledgement event={current} />}
            <LatestActivity key={`latest-${current.updatedAt}`} event={current} />
            <StatusChange key={`${current.id}-${current.status}-${current.updatedAt}`} event={current} onChanged={changed} />
            <EventDetails event={current} />
          </TabsPanel>
          <TabsPanel value="history" className="user-drawer__body">
            {tab === 'history' && <EventHistory key={current.updatedAt} event={current} />}
          </TabsPanel>
        </Tabs>
      )}
      {/* Acknowledge, Edit and Delete stay at the foot, on both tabs. */}
      {loaded.data && (current.permissions.canEdit || current.permissions.canDelete || current.acknowledgement?.canAcknowledge) && (
        <div className="user-drawer__foot">
          {current.acknowledgement?.canAcknowledge && <AcknowledgeButton event={current} onChanged={changed} />}
          {current.permissions.canEdit && (
            <Button className="btn drawer-action" data-variant="secondary" type="button" onClick={() => onEdit(current)}>
              Edit
            </Button>
          )}
          {current.permissions.canDelete && (
            <Button className="btn drawer-action" data-variant="danger" type="button" onClick={() => setDeleteOpen(true)}>
              Delete
            </Button>
          )}
        </div>
      )}
      <Alert
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title={`Delete this ${eventLabel(current).toLowerCase()}?`}
        description="It is removed for everyone, with its history. This cannot be undone."
        confirmLabel="Delete"
        tone="danger"
        onConfirm={async () => {
          try {
            await deleteEvent(current.id)
          } catch (caught) {
            toast.error(caught instanceof ApiError ? caught.message : 'Could not delete.')
            return
          }
          setDeleteOpen(false)
          toast.success('Deleted')
          onDeleted(current)
        }}
      />
    </>
  )
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="drawer-row"><dt>{label}</dt><dd>{children}</dd></div>
}

/** A task made for several people (its creator and admin see it): "2 of 3 done", then each person and their status. */
function GroupPeople({ group }: { group: NonNullable<CalendarEvent['group']> }) {
  return (
    <section className="drawer-card" aria-labelledby="event-group-title">
      <h3 id="event-group-title" className="drawer-card__title">People</h3>
      <div className="event-group__summary">
        <span className="event-group__bar" data-done={group.done === group.total || undefined} aria-hidden="true">
          <span style={{ width: `${group.total ? Math.round((group.done / group.total) * 100) : 0}%` }} />
        </span>
        <span className="event-group__count">{group.done} of {group.total} done</span>
      </div>
      <ul className="event-group__people">
        {group.tasks.map((task) => (
          <li key={task.id}>
            <span>{task.assignee?.name ?? 'Someone'}</span>
            <span className="event-pill" data-tone={TASK_TONE[task.status] ?? 'info'}>{statusName(task.status)}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}

const TASK_TONE: Partial<Record<string, 'ok' | 'warn' | 'bad' | 'muted'>> = {
  completed: 'ok', failed: 'bad', on_hold: 'warn', cancel_requested: 'warn', on_review: 'warn', cancelled: 'muted',
}

/**
 * Acknowledging an announcement: those it is for press Acknowledge (or see when they did); its poster
 * and admin see how many have, and each person.
 */
function Acknowledgement({ event }: { event: CalendarEvent }) {
  // The bar and count first; the people only when asked for.
  const [showPeople, setShowPeople] = useState(false)
  const ack = event.acknowledgement
  if (!ack) return null
  if (ack.tracking) {
    const { done, total, people } = ack.tracking
    return (
      <section className="drawer-card" aria-labelledby="event-ack-title">
        <h3 id="event-ack-title" className="drawer-card__title">Acknowledged</h3>
        <div className="event-group__summary">
          <span className="event-group__bar" data-done={(total > 0 && done === total) || undefined} aria-hidden="true">
            <span style={{ width: `${total ? Math.round((done / total) * 100) : 0}%` }} />
          </span>
          <span className="event-group__count">{done} of {total} acknowledged</span>
        </div>
        {people.length > 0 && (
          <button
            type="button"
            className="event-ack__toggle"
            aria-expanded={showPeople}
            aria-controls="event-ack-people"
            onClick={() => setShowPeople((shown) => !shown)}
          >
            {showPeople ? 'Hide people' : `Show people (${people.length})`}
            <ChevronDown aria-hidden="true" size={16} data-open={showPeople || undefined} />
          </button>
        )}
        {showPeople && people.length > 0 && (
          <ul id="event-ack-people" className="event-group__people">
            {people.map((person) => (
              <li key={person.id}>
                <span>{person.name} <span className="event-ack__role">· {roleName(person.role)}</span></span>
                {person.at
                  ? <span className="event-pill" data-tone="ok" title={`Acknowledged ${formatMoment(person.at)}`}>{formatMoment(person.at)}</span>
                  : <span className="event-pill" data-tone="muted">Not yet</span>}
              </li>
            ))}
          </ul>
        )}
      </section>
    )
  }
  if (ack.mine) return <p className="event-ack__mine">You acknowledged this {formatMoment(ack.mine)}.</p>
  return null
}

/** The footer's Acknowledge key, for those an announcement is for who have not yet. */
function AcknowledgeButton({ event, onChanged }: { event: CalendarEvent; onChanged: (event: CalendarEvent) => void }) {
  const [pending, setPending] = useState(false)
  return (
    <Button
      className="btn drawer-action"
      data-variant="primary"
      type="button"
      disabled={pending}
      onClick={async () => {
        setPending(true)
        try {
          onChanged(await acknowledgeEvent(event.id))
          toast.success('Acknowledged')
        } catch (caught) {
          toast.error(caught instanceof ApiError ? caught.message : 'Could not acknowledge.')
        } finally {
          setPending(false)
        }
      }}
    >
      {pending ? 'Acknowledging…' : 'Acknowledge'}
    </Button>
  )
}

/** What an event says: its image and message (an announcement shows the image first, at the top of the drawer). */
function EventMessage({ event }: { event: CalendarEvent }) {
  const announcement = event.type === 'announcement'
  const image = event.image && (
    <a href={event.image.url} target="_blank" rel="noreferrer" className="event-drawer__image">
      <img src={event.image.url} alt={event.image.name} />
    </a>
  )
  if (!event.description && !event.image) return null
  return (
    <section className="drawer-card" aria-labelledby="event-description-title">
      <h3 id="event-description-title" className="drawer-card__title">{announcement ? 'Message' : 'Description'}</h3>
      <div className="event-drawer__text">
        {announcement && image}
        {event.description && <p>{event.description}</p>}
        {!announcement && image}
      </div>
    </section>
  )
}

function EventDetails({ event }: { event: CalendarEvent }) {
  return (
    <>
      {event.group && <GroupPeople group={event.group} />}
      <section className="drawer-card" aria-labelledby="event-details-title">
        <h3 id="event-details-title" className="drawer-card__title">{eventLabel(event)}</h3>
        <dl className="drawer-card__rows">
          {event.type === 'task' && (
            <>
              <Row label="Assigned to">{event.assignee ? `${event.assignee.name} · ${roleName(event.assignee.role)}` : 'Nobody'}</Row>
              <Row label="Assigned by">{event.createdBy?.name ?? 'Someone (left)'}</Row>
              {event.salon && <Row label="Salon">{event.salon.name}</Row>}
              <Row label="Deadline">{formatMoment(event.endsAt)}</Row>
              {event.priority && <Row label="Priority">{event.priority[0]!.toUpperCase() + event.priority.slice(1)}</Row>}
              {event.hold && <Row label="On hold until">{formatMoment(event.hold.until)}{event.hold.reason ? ` · ${event.hold.reason}` : ''}</Row>}
              {event.cancelReason && <Row label={event.status === 'cancelled' ? 'Cancelled because' : 'Cancel asked because'}>{event.cancelReason}</Row>}
              {event.extension && <Row label="More time asked">{formatMoment(event.extension.until)} · {event.extension.reason}</Row>}
              {event.remarks && <Row label="Remarks">{event.remarks}</Row>}
            </>
          )}
          {event.type === 'meeting' && (
            <>
              <Row label="When">{formatMoment(event.startsAt)} to {formatMoment(event.endsAt)}</Row>
              <Row label="Where">{event.location}</Row>
              <Row label="Called by">{event.createdBy?.name ?? 'Someone (left)'}</Row>
              <Row label="Members">{(event.members ?? []).map((member) => member.name).join(', ')}</Row>
              {event.cancelReason && <Row label="Cancelled because">{event.cancelReason}</Row>}
            </>
          )}
          {event.kind === 'notice' && (
            <>
              <Row label="Notice published">{formatMoment(event.createdAt)}</Row>
              <Row label="Salons">{event.audience?.all ? 'All salons' : (event.audience?.salons ?? []).map((salon) => salon.name).join(', ')}</Row>
              <Row label="Posted by">{event.createdBy?.name ?? 'Someone (left)'}</Row>
              {event.cancelReason && <Row label="Revoked because">{event.cancelReason}</Row>}
            </>
          )}
          {event.type === 'announcement' && event.kind !== 'notice' && (
            <>
              <Row label="Shows">{formatMoment(event.startsAt).replace(/, \d.*$/, '')} to {formatMoment(event.endsAt).replace(/, \d.*$/, '')}</Row>
              <Row label="Salons">{event.audience?.all ? 'All salons' : (event.audience?.salons ?? []).map((salon) => salon.name).join(', ')}</Row>
              <Row label="Posted by">{event.createdBy?.name ?? 'Someone (left)'}</Row>
              {event.cancelReason && <Row label="Cancelled because">{event.cancelReason}</Row>}
            </>
          )}
        </dl>
      </section>
      {event.type !== 'announcement' && <EventMessage event={event} />}
    </>
  )
}

const NO_ACTION = 'none'

/**
 * The current status, and the status changes the server allows the caller (D12), picked from a dropdown. Picking one shows its
 * fields, if any, and a button to confirm: nothing changes until then.
 */
function StatusChange({ event, onChanged }: { event: CalendarEvent; onChanged: (event: CalendarEvent) => void }) {
  const [picked, setPicked] = useState(NO_ACTION)
  const [values, setValues] = useState<Partial<Record<ActionField, string>>>({})
  const [assignee, setAssignee] = useState<Array<{ id: string; name: string }>>([])
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { actions } = event.permissions
  const chosen = actions.find((action) => action.action === picked) ?? null

  function pick(value: string) {
    setPicked(value)
    setValues({})
    setAssignee([])
    setError(null)
  }

  async function run(formEvent: FormEvent) {
    formEvent.preventDefault()
    if (!chosen) return
    const input: Partial<Record<ActionField, string>> = {}
    for (const [field, rule] of Object.entries(chosen.fields) as Array<[ActionField, string]>) {
      const raw = field === 'assigneeId' ? assignee[0]?.id : values[field]?.trim()
      if (!raw) {
        if (rule === 'required') {
          setError(`${FIELD_LABEL[field].replace(/ \(.*\)$/, '')} is needed.`)
          return
        }
        continue
      }
      input[field] = MOMENT_FIELDS.has(field) ? fromLocalInput(raw) : raw
    }
    setPending(true)
    setError(null)
    try {
      const saved = await eventAction(event.id, { action: chosen.action, from: event.status, ...input })
      onChanged(saved)
      toast.success(`${chosen.label}: done`)
    } catch (caught) {
      const latest = caught instanceof ApiError ? (caught.details as { event?: CalendarEvent } | undefined)?.event : undefined
      if (caught instanceof ApiError && caught.status === 409 && latest) {
        toast.error(`It changed meanwhile: now ${statusName(latest.status).toLowerCase()}.`)
        onChanged(latest)
        return
      }
      setError(caught instanceof ApiError ? caught.message : 'Could not do that.')
    } finally {
      setPending(false)
    }
  }

  return (
    <section className="drawer-card event-actions" aria-labelledby="event-status-title">
      <div className="event-status__head">
        <h3 id="event-status-title" className="drawer-card__title">Status</h3>
        <BadgePill badge={event.badge} />
        <span className="event-pill" data-tone={statusTone(event)} data-sharp={event.type === 'announcement' || undefined}>{statusLabel(event)}</span>
      </div>
      {actions.length > 0 && (
      <form className="event-actions__form" onSubmit={(formEvent) => void run(formEvent)} noValidate>
        {error && <p className="user-form__error" role="alert">{error}</p>}
        <Field>
          <FieldLabel>Action</FieldLabel>
          <Select
            items={[{ value: NO_ACTION, label: 'Choose an action' }, ...actions.map((action) => ({ value: action.action, label: action.label }))]}
            value={picked}
            onValueChange={(next) => pick(String(next ?? NO_ACTION))}
            disabled={pending}
          >
            <SelectTrigger>
              <SelectValue />
              <ChevronDown aria-hidden="true" size={16} />
            </SelectTrigger>
            <SelectContent>
              {actions.map((action) => (
                <SelectItem key={action.action} value={action.action}>{action.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        {chosen && (Object.entries(chosen.fields) as Array<[ActionField, string]>).map(([field, rule]) => {
          const label = `${FIELD_LABEL[field]}${rule === 'optional' ? ' (optional)' : ''}`
          if (field === 'assigneeId') {
            return <PeoplePicker key={field} purpose="task" label={label} value={assignee} onChange={setAssignee} disabled={pending} />
          }
          return (
            <Field name={field} key={field}>
              <FieldLabel>{label}</FieldLabel>
              <Input
                type={MOMENT_FIELDS.has(field) ? 'datetime-local' : 'text'}
                maxLength={1000}
                value={values[field] ?? ''}
                disabled={pending}
                onValueChange={(value) => setValues((current) => ({ ...current, [field]: String(value) }))}
              />
            </Field>
          )
        })}
        {chosen && (
          <div className="event-actions__row">
            <Button className="btn drawer-action" data-variant="secondary" type="button" disabled={pending} onClick={() => pick(NO_ACTION)}>
              Clear
            </Button>
            <Button className="btn drawer-action" data-variant={DANGER.has(chosen.action) ? 'danger' : 'primary'} type="submit" disabled={pending}>
              {pending ? 'Saving…' : chosen.label}
            </Button>
          </div>
        )}
      </form>
      )}
    </section>
  )
}

/** One History entry as a timeline step. */
function toStep(entry: HistoryEntry, type: CalendarEvent['type']): HistoryItem {
  return {
    id: entry.id,
    action: entry.action,
    title: historyLabel(entry, type),
    change:
      entry.fromStatus && entry.toStatus && entry.fromStatus !== entry.toStatus
        ? { from: statusName(entry.fromStatus), to: statusName(entry.toStatus) }
        : null,
    note: entry.note,
    actor: entry.actor?.name ?? null,
    at: formatMoment(entry.createdAt),
  }
}

/** The newest History step on the Details tab, with its note, so nobody has to open History to see what just happened. */
function LatestActivity({ event }: { event: CalendarEvent }) {
  const history = useLoad(`${event.id}:${event.updatedAt}`, () => eventHistory(event.id, 1))
  const latest = history.data?.items[0]
  if (!latest) return null
  return (
    <div className="event-latest">
      <HistoryTimeline items={[toStep(latest, event.type)]} />
    </div>
  )
}

function EventHistory({ event }: { event: CalendarEvent }) {
  const [pages, setPages] = useState<HistoryEntry[][]>([])
  const [hasMore, setHasMore] = useState(false)
  const [moreError, setMoreError] = useState<string | null>(null)
  const first = useLoad(`${event.id}:${event.updatedAt}`, () => eventHistory(event.id, 1))
  const entries = [...(first.data?.items ?? []), ...pages.flat()]

  async function more() {
    try {
      const next = await eventHistory(event.id, pages.length + 2)
      setPages((current) => [...current, next.items])
      setHasMore(next.hasMore)
    } catch (caught) {
      setMoreError(caught instanceof ApiError ? caught.message : 'Could not load more.')
    }
  }

  if (first.error) return <p className="user-form__error" role="alert">{first.error}</p>
  if (!first.data) return <Loader fill label="Loading history…" />
  if (!entries.length) return <EmptyState message="No history yet" />
  return (
    <>
      <HistoryTimeline items={entries.map((entry) => toStep(entry, event.type))} />
      {(pages.length ? hasMore : first.data.hasMore) && (
        <Button className="btn drawer-action" data-variant="secondary" type="button" onClick={() => void more()}>
          Load older
        </Button>
      )}
      {moreError && <p className="user-form__error" role="alert">{moreError}</p>}
    </>
  )
}
