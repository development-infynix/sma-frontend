import { useEffect, useState, type ReactNode } from 'react'
import { Button } from '@ui-sdk/react/button'
import { Menu, MenuContent, MenuGroup, MenuGroupLabel, MenuItem, MenuSeparator, MenuSub, MenuSubContent, MenuSubTrigger, MenuTrigger } from '@ui-sdk/react/menu'
import { Check, ChevronRight, Funnel, Plus, RefreshCw } from 'lucide-react'
import { listEvents, type CalendarEvent, type EventType } from '@/api/calendar'
import { ApiError, type Actor, type SalonSummary } from '@/api/session'
import { Loader } from '@/defaultcomponents/loader'
import { EventDrawer, type DrawerMode } from './event-drawer'
import { eventLabel, formatMoment, statusLabel, statusTone, TYPE_LABEL } from './labels'

const TYPES: EventType[] = ['task', 'meeting', 'announcement']

const TYPE_PLURAL: Record<EventType, string> = { task: 'Tasks', meeting: 'Meetings', announcement: 'Announcements' }

/** The statuses each type can show, as its status pill reads. */
const STATUS_OPTIONS: Record<EventType, string[]> = {
  task: ['Assigned', 'In progress', 'On review', 'On hold', 'Cancel requested', 'Completed', 'Cancelled', 'Failed'],
  meeting: ['Upcoming', 'Live', 'Ended', 'Cancelled'],
  announcement: ['Upcoming', 'Live', 'Ended', 'Cancelled', 'Published', 'Revoked'],
}

type Filter = { type: EventType | 'all'; status: string | null }

/** The status pill's text without a reject count: "Assigned (2)" is "Assigned". */
function baseStatus(event: CalendarEvent): string {
  return statusLabel(event).replace(/ \(\d+\)$/, '')
}

function filterLabel(filter: Filter): string {
  if (filter.type === 'all') return 'All'
  return filter.status ? `${TYPE_PLURAL[filter.type]} · ${filter.status}` : TYPE_PLURAL[filter.type]
}

/** The funnel (as Sales and Off days): All, or a type, then in its submenu one of that type's statuses. */
function FilterMenu({ filter, onChange }: { filter: Filter; onChange: (filter: Filter) => void }) {
  const label = filterLabel(filter)
  return (
    <Menu>
      <MenuTrigger
        className="btn settings-tabs__action settings-tabs__action--icon clients-filter"
        data-variant="primary"
        data-active={filter.type !== 'all' || undefined}
        aria-label={`Filter: ${label}`}
        title={`Filter: ${label}`}
      >
        <Funnel aria-hidden="true" size={16} />
      </MenuTrigger>
      <MenuContent className="calendar-new-menu sales-filter-menu calendar-filter-menu" align="end" sideOffset={8}>
        <MenuItem value="all" className="sales-filter-menu__item" data-checked={filter.type === 'all' || undefined} onSelect={() => onChange({ type: 'all', status: null })}>
          All
          {filter.type === 'all' && <Check aria-hidden="true" size={16} />}
        </MenuItem>
        <MenuSeparator className="sales-filter-menu__separator" />
        {TYPES.map((type) => (
          <MenuSub key={type}>
            <MenuSubTrigger className="calendar-filter-menu__sub" data-checked={filter.type === type || undefined}>
              <span className="calendar-filter-menu__type">
                <span className="calendar-dot" data-type={type} aria-hidden="true" />
                {TYPE_PLURAL[type]}
              </span>
              <ChevronRight aria-hidden="true" size={16} />
            </MenuSubTrigger>
            <MenuSubContent className="calendar-new-menu sales-filter-menu calendar-filter-menu" sideOffset={4}>
              <MenuGroup>
              <MenuGroupLabel className="sales-filter-menu__label">{TYPE_PLURAL[type]}</MenuGroupLabel>
              {[null, ...STATUS_OPTIONS[type]].map((status) => {
                const chosen = filter.type === type && filter.status === status
                return (
                  <MenuItem
                    key={status ?? 'all'}
                    value={`${type}:${status ?? 'all'}`}
                    className="sales-filter-menu__item"
                    data-checked={chosen || undefined}
                    onSelect={() => onChange({ type, status })}
                  >
                    {status ?? `All ${TYPE_PLURAL[type].toLowerCase()}`}
                    {chosen && <Check aria-hidden="true" size={16} />}
                  </MenuItem>
                )
              })}
              </MenuGroup>
            </MenuSubContent>
          </MenuSub>
        ))}
      </MenuContent>
    </Menu>
  )
}

/** The chips under a card's title: when, how long, where, who, and who set it. */
function trackChips(event: CalendarEvent): string[] {
  const chips: string[] = []
  if (event.type === 'task') {
    // The deadline goes last (below).
  } else if (event.type === 'meeting') {
    chips.push(`Starts ${formatMoment(event.startsAt)}`)
    chips.push(`${Math.round((Date.parse(event.endsAt) - Date.parse(event.startsAt)) / 60000)} min`)
  } else if (event.kind === 'notice') chips.push(`Published ${formatMoment(event.createdAt)}`)
  else chips.push(`${formatMoment(event.startsAt)} – ${formatMoment(event.endsAt)}`)
  if (event.location) chips.push(event.location)
  if (event.assignee) chips.push(`For ${event.assignee.name}`)
  if (event.members) chips.push(`${event.members.length} ${event.members.length === 1 ? 'person' : 'people'}`)
  if (event.audience) chips.push(event.audience.all ? 'All salons' : event.audience.salons.map((salon) => salon.name).join(', '))
  if (event.salon && event.type === 'task') chips.push(event.salon.name)
  if (event.createdBy) chips.push(`By ${event.createdBy.name}`)
  // A task's deadline is its last badge.
  if (event.type === 'task') chips.push(`Deadline ${formatMoment(event.endsAt)}`)
  return chips.filter(Boolean)
}

/** One row of the Updates list (the reference's Tasks & meetings card). */
function TrackCard({ event, onOpen }: { event: CalendarEvent; onOpen: () => void }) {
  return (
    <li>
      <button type="button" className="calendar-track" onClick={onOpen} aria-label={`${eventLabel(event)}: ${event.title}`}>
        <TrackHead event={event} />
        <span className="calendar-track__chips">
          {trackChips(event).map((chip) => <span key={chip}>{chip}</span>)}
        </span>
        {event.description && <span className="calendar-track__desc">{event.description}</span>}
      </button>
    </li>
  )
}

function TrackHead({ event, status = true }: { event: CalendarEvent; status?: boolean }) {
  return (
    <span className="calendar-track__top">
      <span className="calendar-track__kind" data-type={event.type}>{eventLabel(event)}</span>
      <span className="calendar-track__title" data-cancelled={event.status === 'cancelled' || undefined}>{event.title}</span>
      {event.priority === 'high' && <span className="event-pill" data-tone="bad">High priority</span>}
      {status && <span className="event-pill calendar-track__status" data-tone={statusTone(event)}>{statusLabel(event)}</span>}
    </span>
  )
}

/**
 * A task made for several people, as one card (the reference's tracking card): the shared details,
 * "2 of 3 done", then each person with their task's status; a person opens their own task.
 */
function GroupCard({ event, group, byId, onOpen }: {
  event: CalendarEvent
  group: NonNullable<CalendarEvent['group']>
  byId: Map<string, CalendarEvent>
  onOpen: (event: CalendarEvent) => void
}) {
  // The group's deadline: one date when everyone shares it, else the range (never just the latest-changed task's).
  const chips = trackChips(event).filter((chip) => !chip.startsWith('For ') && !chip.startsWith('Deadline ') && chip !== event.salon?.name)
  const times = group.tasks.map((task) => Date.parse(task.deadline))
  const first = Math.min(...times)
  const last = Math.max(...times)
  const deadline = first === last
    ? `Deadline ${formatMoment(group.tasks[0]!.deadline)}`
    : `Deadlines ${formatMoment(new Date(first).toISOString())} – ${formatMoment(new Date(last).toISOString())}`
  // The deadline most people share; a person's row shows theirs only when it differs from it.
  const counts = new Map<number, number>()
  for (const time of times) counts.set(time, (counts.get(time) ?? 0) + 1)
  const common = [...counts].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0]![0]
  const percent = group.total ? Math.round((group.done / group.total) * 100) : 0
  return (
    <li>
      <div className="calendar-track calendar-track--group">
        <TrackHead event={event} status={false} />
        <span className="calendar-track__chips">
          <span>For {group.total} people</span>
          {chips.map((chip) => <span key={chip}>{chip}</span>)}
          <span>{deadline}</span>
        </span>
        {event.description && <span className="calendar-track__desc">{event.description}</span>}
        <span className="calendar-track__progress">
          <span className="calendar-track__bar" data-done={group.done === group.total || undefined} aria-hidden="true">
            <span style={{ width: `${percent}%` }} />
          </span>
          <span>{group.done} of {group.total} done</span>
        </span>
        <ul className="calendar-track__people" aria-label="People">
          {group.tasks.map((task) => {
            // Their own task: from the list when loaded; otherwise the drawer loads it by id.
            const own = byId.get(task.id) ?? { ...event, id: task.id, status: task.status, endsAt: task.deadline, assignee: task.assignee && { ...task.assignee, role: '' } }
            const time = Date.parse(task.deadline)
            // The server reports a task past its deadline as failed.
            const passed = task.status === 'failed'
            return (
              <li key={task.id}>
                <button type="button" onClick={() => onOpen(own)}>
                  <span className="calendar-track__person">
                    <span>{task.assignee?.name ?? 'Someone'}</span>
                    {(time !== common || passed) && (
                      <span className="calendar-track__due" data-passed={passed || undefined}>Due {formatMoment(task.deadline)}</span>
                    )}
                  </span>
                  <span className="event-pill" data-tone={statusTone(own)}>{statusLabel(own)}</span>
                </button>
              </li>
            )
          })}
        </ul>
      </div>
    </li>
  )
}

/** Every task, meeting and announcement as cards, latest change first (the reference's Tasks & meetings screen). */
function Updates({ events, loading, onOpen, actions }: { events: CalendarEvent[]; loading: boolean; onOpen: (event: CalendarEvent) => void; actions: ReactNode }) {
  const [filter, setFilter] = useState<Filter>({ type: 'all', status: null })
  const shown = [...events]
    .filter((event) => (filter.type === 'all' || event.type === filter.type) && (!filter.status || baseStatus(event) === filter.status))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  // A group shows once, as its latest-changed task; the card lists every person of the group.
  const byId = new Map(events.map((event) => [event.id, event]))
  const seen = new Set<string>()
  const cards = shown.filter((event) => {
    if (!event.group) return true
    if (seen.has(event.group.id)) return false
    seen.add(event.group.id)
    return true
  })
  return (
    <section className="calendar-updates" aria-label="Updates" aria-busy={loading}>
      <div className="calendar-updates__head">
        <h2 className="calendar-updates__title">Tasks, meetings and announcements</h2>
        {actions}
        <FilterMenu filter={filter} onChange={setFilter} />
      </div>
      {cards.length ? (
        <ul className="calendar-updates__list">
          {cards.map((event) => event.group
            ? <GroupCard key={event.group.id} event={event} group={event.group} byId={byId} onOpen={onOpen} />
            : <TrackCard key={event.id} event={event} onOpen={() => onOpen(event)} />)}
        </ul>
      ) : (
        <div className="calendar-lane__empty">
          {loading ? <Loader label="Loading…" /> : <p className="calendar-lane__empty-title">{filter.type === 'all' ? 'Nothing here yet' : 'Nothing matches this filter'}</p>}
        </div>
      )}
    </section>
  )
}

function NewMenu({ creatable, onPick, iconOnly = false }: { creatable: EventType[]; onPick: (type: EventType) => void; iconOnly?: boolean }) {
  const label = creatable.length === 1 ? 'New task' : 'New'
  const content = (
    <>
      <Plus aria-hidden="true" size={18} />
      {!iconOnly && <span>{label}</span>}
    </>
  )
  const className = `btn calendar-new${iconOnly ? ' calendar-new--icon' : ''}`
  if (creatable.length === 1) {
    return (
      <Button className={className} data-variant="primary" type="button" aria-label={label} title={label} onClick={() => onPick('task')}>
        {content}
      </Button>
    )
  }
  return (
    <Menu>
      <MenuTrigger className={className} data-variant="primary" aria-label="New" title="New">{content}</MenuTrigger>
      <MenuContent className="calendar-new-menu" align="end" sideOffset={6}>
        {creatable.map((type) => (
          <MenuItem key={type} value={type} onSelect={() => onPick(type)}>
            <span className="calendar-dot" data-type={type} aria-hidden="true" />
            {TYPE_LABEL[type]}
          </MenuItem>
        ))}
      </MenuContent>
    </Menu>
  )
}

/**
 * The Updates screen (the Calendar menu, renamed): every task, meeting and announcement as a list,
 * latest change first. Refresh and New sit on the top bar.
 */
export function CalendarPage({
  actor,
  salons,
  initial,
}: {
  actor: Actor
  salons: SalonSummary[]
  initial: { items: CalendarEvent[]; truncated: boolean }
}) {
  const [loadedVersion, setLoadedVersion] = useState(0)
  const [events, setEvents] = useState(initial.items)
  const [truncated, setTruncated] = useState(initial.truncated)
  const [version, setVersion] = useState(0)
  const [failed, setFailed] = useState<{ version: number; message: string } | null>(null)
  const error = failed?.version === version ? failed.message : null
  const loading = !error && loadedVersion !== version
  const [drawer, setDrawer] = useState<DrawerMode | null>(null)

  // The route loaded the list; load again on Refresh.
  useEffect(() => {
    if (loadedVersion === version) return
    let alive = true
    listEvents({}).then(
      (next) => {
        if (!alive) return
        setEvents(next.items)
        setTruncated(next.truncated)
        setLoadedVersion(version)
      },
      (caught) => {
        if (!alive) return
        setFailed({ version, message: caught instanceof ApiError ? caught.message : 'Could not load updates.' })
      },
    )
    return () => { alive = false }
  }, [version, loadedVersion])

  const creatable: EventType[] = actor.role === 'staff' ? ['task'] : TYPES
  const audienceSalons = actor.role === 'admin' ? salons : salons.filter((salon) => actor.salonIds.includes(salon.id))

  function changed(event: CalendarEvent) {
    setEvents((current) => current.some((e) => e.id === event.id)
      ? current.map((e) => (e.id === event.id ? event : e))
      : [...current, event])
    // A group's other tasks changed on the server too (made together, or edited together): load them again.
    if (event.group) setVersion((v) => v + 1)
  }

  const open = (event: CalendarEvent) => setDrawer({ kind: 'view', event })
  const add = (type: EventType) => setDrawer({ kind: 'new', type })

  return (
    <div className="calendar-page">
      {error && (
        <div className="calendar-error" role="alert">
          <p>{error}</p>
          <button type="button" onClick={() => setVersion((v) => v + 1)}>Try again</button>
        </div>
      )}
      {truncated && <p className="calendar-note">Too many events to show them all.</p>}

      <Updates
        events={events}
        loading={loading}
        onOpen={open}
        actions={(
          <div className="calendar-head__actions">
            <Button className="calendar-icon-button" type="button" aria-label="Refresh" title="Refresh" onClick={() => setVersion((v) => v + 1)}>
              <RefreshCw aria-hidden="true" size={16} data-spinning={loading || undefined} />
            </Button>
            <NewMenu creatable={creatable} onPick={add} iconOnly />
          </div>
        )}
      />

      <EventDrawer
        mode={drawer}
        role={actor.role}
        salons={audienceSalons}
        onClose={() => setDrawer(null)}
        onChanged={changed}
        onDeleted={(event) => {
          setEvents((current) => current.filter((e) => e.id !== event.id))
          if (event.group) setVersion((v) => v + 1)
        }}
        onEdit={(event) => setDrawer({ kind: 'edit', event })}
      />
    </div>
  )
}
