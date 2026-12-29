import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react'
import { Button } from '@ui-sdk/react/button'
import { Menu, MenuContent, MenuGroup, MenuGroupLabel, MenuItem, MenuSeparator, MenuSub, MenuSubContent, MenuSubTrigger, MenuTrigger } from '@ui-sdk/react/menu'
import { Check, ChevronLeft, ChevronRight, Funnel, Pencil, Plus, RefreshCw, Trash2 } from 'lucide-react'
import { deleteEvent, listEvents, type CalendarEvent, type EventList, type EventType } from '@/api/calendar'
import { ApiError, type Actor, type SalonSummary } from '@/api/session'
import { Alert } from '@/defaultcomponents/alert'
import { Loader } from '@/defaultcomponents/loader'
import { toast } from '@/lib/toast'
import { EventDrawer, EventView, type DrawerMode } from './event-drawer'
import { eventLabel, formatMoment, statusLabel, statusTone, TYPE_LABEL } from './labels'
import { BadgePill } from './notice-badge'

/** Updates holds tasks and meetings; Notices, announcements. */
export type Section = 'updates' | 'notices'
const SECTION_TYPES: Record<Section, EventType[]> = { updates: ['task', 'meeting'], notices: ['announcement'] }

/** Desktop: the chosen card opens beside the list instead of in a drawer. */
const WIDE = '(min-width: 960px)'
function useWide(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const media = window.matchMedia(WIDE)
      media.addEventListener('change', onChange)
      return () => media.removeEventListener('change', onChange)
    },
    () => window.matchMedia(WIDE).matches,
    () => false,
  )
}

const TYPE_PLURAL: Record<EventType, string> = { task: 'Tasks', meeting: 'Meetings', announcement: 'Announcements' }

/** The statuses each type can show, as its status pill reads. */
const STATUS_OPTIONS: Record<EventType, string[]> = {
  task: ['Assigned', 'In progress', 'On review', 'On hold', 'Cancel requested', 'Completed', 'Cancelled', 'Failed'],
  meeting: ['Upcoming', 'Live', 'Ended', 'Cancelled'],
  announcement: ['Event upcoming', 'Event live', 'Event ended', 'Event cancelled', 'Notice published', 'Notice revoked'],
}

type Filter = { type: EventType | 'all'; status: string | null }

/** The filter as the list's query: the type (else every type of the section), and the status as shown ("In progress" is in_progress). */
function filterQuery(section: Section, filter: Filter): { type?: EventType; except?: EventType; state?: string } {
  return {
    ...(section === 'notices' ? { type: 'announcement' as const }
      : filter.type === 'all' ? { except: 'announcement' as const }
      : { type: filter.type }),
    // Announcement labels carry their kind ("Notice published"); the API's states do not.
    state: filter.status ? filter.status.toLowerCase().replaceAll(' ', '_').replace(/^(notice|event)_/, '') : undefined,
  }
}

const OPEN_TASK = new Set(['assigned', 'in_progress', 'on_hold', 'cancel_requested'])

/** How near an open task's deadline is: "due in 3 h", or "deadline passed". */
function dueNote(event: CalendarEvent, now: number): { text: string; tone: 'bad' | 'warn' | null } | null {
  if (event.type !== 'task') return null
  if (event.status === 'failed') return { text: 'deadline passed', tone: 'bad' }
  if (!OPEN_TASK.has(event.status)) return null
  const minutes = Math.round((Date.parse(event.endsAt) - now) / 60000)
  if (minutes <= 0) return { text: 'deadline passed', tone: 'bad' }
  if (minutes < 60) return { text: `due in ${minutes} min`, tone: 'warn' }
  if (minutes < 24 * 60) return { text: `due in ${Math.round(minutes / 60)} h`, tone: 'warn' }
  const days = Math.round(minutes / (24 * 60))
  return { text: `due in ${days} ${days === 1 ? 'day' : 'days'}`, tone: null }
}

/** Whose it is, for the caller: everything listed is theirs (created by them or given to them), or seen as admin. */
function ownerChip(event: CalendarEvent, me: string): string | null {
  const mineToDo = event.assignee?.id === me
  const mineMade = event.createdBy?.id === me
  if (mineToDo && mineMade) return 'Your own task'
  if (mineToDo) return 'Assigned to you'
  if (mineMade) return 'Created by you'
  return null
}

function filterLabel(filter: Filter): string {
  if (filter.type === 'all') return filter.status ?? 'All'
  return filter.status ? `${TYPE_PLURAL[filter.type]} · ${filter.status}` : TYPE_PLURAL[filter.type]
}

/** The funnel (as Sales and Off days): All, or a type, then in its submenu one of that type's statuses; one type lists its statuses flat. */
function FilterMenu({ types, filter, onChange }: { types: EventType[]; filter: Filter; onChange: (filter: Filter) => void }) {
  const label = filterLabel(filter)
  if (types.length === 1) {
    return (
      <Menu>
        <MenuTrigger
          className="btn settings-tabs__action settings-tabs__action--icon clients-filter"
          data-variant="primary"
          data-active={filter.status !== null || undefined}
          aria-label={`Filter: ${label}`}
          title={`Filter: ${label}`}
        >
          <Funnel aria-hidden="true" size={16} />
        </MenuTrigger>
        <MenuContent className="calendar-new-menu sales-filter-menu calendar-filter-menu" align="end" sideOffset={8}>
          {[null, ...STATUS_OPTIONS[types[0]!]].map((status) => (
            <MenuItem
              key={status ?? 'all'}
              value={status ?? 'all'}
              className="sales-filter-menu__item"
              data-checked={filter.status === status || undefined}
              onSelect={() => onChange({ type: 'all', status })}
            >
              {status ?? 'All'}
              {filter.status === status && <Check aria-hidden="true" size={16} />}
            </MenuItem>
          ))}
        </MenuContent>
      </Menu>
    )
  }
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
        {types.map((type) => (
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
function trackChips(event: CalendarEvent, me = ''): string[] {
  const chips: string[] = []
  if (event.type === 'task') {
    // The deadline goes last (below).
  } else if (event.type === 'meeting') {
    chips.push(`Starts ${formatMoment(event.startsAt)}`)
    chips.push(`${Math.round((Date.parse(event.endsAt) - Date.parse(event.startsAt)) / 60000)} min`)
  } else if (event.kind === 'notice') chips.push(`Notice published ${formatMoment(event.createdAt)}`)
  else chips.push(`${formatMoment(event.startsAt)} – ${formatMoment(event.endsAt)}`)
  if (event.location) chips.push(event.location)
  if (event.assignee && event.assignee.id !== me) chips.push(`For ${event.assignee.name}`)
  if (event.members) chips.push(`${event.members.length} ${event.members.length === 1 ? 'person' : 'people'}`)
  if (event.audience) chips.push(event.audience.all ? 'All salons' : event.audience.salons.map((salon) => salon.name).join(', '))
  if (event.salon && event.type === 'task') chips.push(event.salon.name)
  if (event.createdBy && event.createdBy.id !== me) chips.push(`By ${event.createdBy.name}`)
  return chips.filter(Boolean)
}

/** A card's badges: whose it is first, then the details, and a task's deadline last (with how near it is). */
function Chips({ event, me, now, lead, deadline, skip }: { event: CalendarEvent; me: string; now: number; lead?: string; deadline?: string; skip?: (chip: string) => boolean }) {
  const owner = ownerChip(event, me)
  const due = deadline ? null : dueNote(event, now)
  const last = deadline ?? (event.type === 'task' ? `Deadline ${formatMoment(event.endsAt)}` : null)
  return (
    <span className="calendar-track__chips">
      {owner && <span className="calendar-track__owner">{owner}</span>}
      {lead && <span>{lead}</span>}
      {trackChips(event, me).filter((chip) => !skip?.(chip)).map((chip) => <span key={chip}>{chip}</span>)}
      {event.acknowledgement?.mine && <span data-ok>Acknowledged {formatMoment(event.acknowledgement.mine)}</span>}
      {last && <span data-due={due?.tone ?? undefined}>{last}{due && <> · {due.text}</>}</span>}
    </span>
  )
}

/**
 * A card's bottom-right corner. Tasks and meetings: Edit and Delete, for those who may (the drawer
 * has them too). Announcements: neither button here — the badge sits in that corner instead, and
 * Edit/Delete live in the details panel.
 */
function CardTools({ event, onEdit, onDelete }: { event: CalendarEvent; onEdit: (event: CalendarEvent) => void; onDelete?: (event: CalendarEvent) => void }) {
  if (event.type === 'announcement') {
    return event.badge ? (
      <span className="calendar-track__tools">
        <BadgePill badge={event.badge} />
      </span>
    ) : null
  }
  const { canEdit, canDelete } = event.permissions
  const showDelete = Boolean(canDelete && onDelete)
  if (!canEdit && !showDelete) return null
  const what = eventLabel(event).toLowerCase()
  return (
    <span className="calendar-track__tools">
      {canEdit && (
        <button type="button" className="shell-icon-button" aria-label={`Edit ${what}: ${event.title}`} title="Edit" onClick={() => onEdit(event)}>
          <Pencil aria-hidden="true" size={15} />
        </button>
      )}
      {showDelete && (
        <button type="button" className="shell-icon-button" data-danger aria-label={`Delete ${what}: ${event.title}`} title="Delete" onClick={() => onDelete!(event)}>
          <Trash2 aria-hidden="true" size={15} />
        </button>
      )}
    </span>
  )
}

type CardProps = {
  me: string
  now: number
  onOpen: (event: CalendarEvent) => void
  onEdit: (event: CalendarEvent) => void
  onDelete: (event: CalendarEvent) => void
  /** The card shown in Notices' side panel (desktop). */
  selectedId?: string | null
}

/** For an announcement's poster and admin: how many it is for have acknowledged it. */
function AckProgress({ tracking }: { tracking: NonNullable<NonNullable<CalendarEvent['acknowledgement']>['tracking']> }) {
  const percent = tracking.total ? Math.round((tracking.done / tracking.total) * 100) : 0
  return (
    <span className="calendar-track__progress">
      <span className="calendar-track__bar" data-done={(tracking.total > 0 && tracking.done === tracking.total) || undefined} aria-hidden="true">
        <span style={{ width: `${percent}%` }} />
      </span>
      <span>{tracking.done} of {tracking.total} acknowledged</span>
    </span>
  )
}

/** One row of the Updates list (the reference's Tasks & meetings card); Edit and Delete sit in its corner. */
function TrackCard({ event, me, now, onOpen, onEdit, onDelete, selectedId }: { event: CalendarEvent } & CardProps) {
  const ack = event.acknowledgement
  const tools = event.permissions.canEdit || event.permissions.canDelete || Boolean(event.badge)
  return (
    <li className="calendar-track-item">
      <button
        type="button"
        className="calendar-track"
        data-tools={tools || undefined}
        data-selected={selectedId === event.id || undefined}
        aria-current={selectedId === event.id || undefined}
        onClick={() => onOpen(event)} aria-label={`${eventLabel(event)}: ${event.title}`}>
        <TrackHead event={event} />
        <Chips event={event} me={me} now={now} />
        {event.description && <span className="calendar-track__desc">{event.description}</span>}
        {ack?.tracking && <AckProgress tracking={ack.tracking} />}
      </button>
      <CardTools event={event} onEdit={onEdit} onDelete={onDelete} />
    </li>
  )
}

function TrackHead({ event, status = true }: { event: CalendarEvent; status?: boolean }) {
  return (
    <span className="calendar-track__top">
      {/* Announcements carry their kind in the status pill ("Notice published", "Event upcoming"), so no kind chip. */}
      {event.type !== 'announcement' && <span className="calendar-track__kind" data-type={event.type}>{eventLabel(event)}</span>}
      <span className="calendar-track__title" data-cancelled={event.status === 'cancelled' || undefined}>{event.title}</span>
      {event.priority === 'high' && <span className="event-pill" data-tone="bad">High priority</span>}
      {status && <span className="event-pill calendar-track__status" data-tone={statusTone(event)} data-sharp={event.type === 'announcement' || undefined}>{statusLabel(event)}</span>}
    </span>
  )
}

/**
 * A task made for several people, as one card (the reference's tracking card): the shared details,
 * "2 of 3 done", then each person with their task's status; a person opens their own task.
 */
function GroupCard({ event, group, byId, me, now, onOpen, onEdit, selectedId }: {
  event: CalendarEvent
  group: NonNullable<CalendarEvent['group']>
  byId: Map<string, CalendarEvent>
} & CardProps) {
  // The group's deadline: one date when everyone shares it, else the range (never just the latest-changed task's).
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
      <div className="calendar-track calendar-track--group" data-selected={group.tasks.some((task) => task.id === selectedId) || undefined}>
        <span className="calendar-track__group-head">
          <TrackHead event={event} status={false} />
          <CardTools event={event} onEdit={onEdit} />
        </span>
        <Chips event={event} me={me} now={now} lead={`For ${group.total} people`} deadline={deadline} skip={(chip) => chip.startsWith('For ') || chip === event.salon?.name} />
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

const HEADINGS: Record<Section, { title: string; sub: string; empty: string }> = {
  updates: { title: 'Tasks & meetings', sub: 'Latest change first', empty: 'Nothing here yet' },
  notices: { title: 'Notices', sub: 'Notices and events for the salons', empty: 'No notices yet' },
}

/** A section's cards, latest change first, 50 a page (the reference's Tasks & meetings and Notices screens). */
function Updates({ section, list, loading, filter, onFilter, onPage, actions, ...card }: {
  section: Section
  list: EventList
  loading: boolean
  filter: Filter
  onFilter: (filter: Filter) => void
  onPage: (page: number) => void
  actions: ReactNode
} & CardProps) {
  // The server sends a group once; the newest change first.
  const cards = [...list.items].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  const byId = new Map(list.items.map((event) => [event.id, event]))
  const page = list.page ?? 1
  const pages = list.totalPages ?? 1
  const total = list.total ?? list.items.length
  const size = list.pageSize ?? 50
  return (
    <section className="calendar-updates" aria-label={HEADINGS[section].title} aria-busy={loading}>
      <div className="calendar-updates__head">
        <h1 className="calendar-updates__title">
          {HEADINGS[section].title}
          <span className="calendar-updates__sub">{HEADINGS[section].sub}</span>
        </h1>
        {actions}
        <FilterMenu types={SECTION_TYPES[section]} filter={filter} onChange={onFilter} />
      </div>
      {cards.length ? (
        <ul className="calendar-updates__list">
          {cards.map((event) => event.group
            ? <GroupCard key={event.group.id} event={event} group={event.group} byId={byId} {...card} />
            : <TrackCard key={event.id} event={event} {...card} />)}
        </ul>
      ) : (
        <div className="calendar-lane__empty">
          {loading ? <Loader label="Loading…" /> : <p className="calendar-lane__empty-title">{filter.type === 'all' && filter.status === null ? HEADINGS[section].empty : 'Nothing matches this filter'}</p>}
        </div>
      )}
      {total > 0 && (
        <div className="calendar-updates__foot">
          <span>{pages > 1 ? `${(page - 1) * size + 1}–${(page - 1) * size + list.items.length} of ${total}` : `${total} ${total === 1 ? 'item' : 'items'}`}</span>
          {pages > 1 && (
            <span className="clients-pager">
              <button type="button" className="shell-icon-button" aria-label="Previous page" title="Previous page" disabled={page <= 1 || loading} onClick={() => onPage(page - 1)}>
                <ChevronLeft aria-hidden="true" size={16} />
              </button>
              <span>Page {page} of {pages}</span>
              <button type="button" className="shell-icon-button" aria-label="Next page" title="Next page" disabled={page >= pages || loading} onClick={() => onPage(page + 1)}>
                <ChevronRight aria-hidden="true" size={16} />
              </button>
            </span>
          )}
        </div>
      )}
    </section>
  )
}

const NEW_LABEL: Record<EventType, string> = { task: 'New task', meeting: 'New meeting', announcement: 'Post notice' }

function NewMenu({ creatable, onPick, iconOnly = false }: { creatable: EventType[]; onPick: (type: EventType) => void; iconOnly?: boolean }) {
  const label = creatable.length === 1 ? NEW_LABEL[creatable[0]!] : 'New'
  const content = (
    <>
      <Plus aria-hidden="true" size={18} />
      {!iconOnly && <span>{label}</span>}
    </>
  )
  const className = `btn calendar-new${iconOnly ? ' calendar-new--icon' : ''}`
  if (creatable.length === 1) {
    return (
      <Button className={className} data-variant="primary" type="button" aria-label={label} title={label} onClick={() => onPick(creatable[0]!)}>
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
 * The Updates screen (the Calendar menu, renamed): every task and meeting as a list, latest change
 * first; or, as Notices, every announcement. Refresh and New sit on the top bar.
 */
export function CalendarPage({
  section = 'updates',
  actor,
  salons,
  initial,
}: {
  section?: Section
  actor: Actor
  salons: SalonSummary[]
  initial: EventList
}) {
  const [filter, setFilter] = useState<Filter>({ type: 'all', status: null })
  const [page, setPage] = useState(1)
  const [version, setVersion] = useState(0)
  const key = `${page}|${filter.type}|${filter.status ?? ''}|${version}`
  const [list, setList] = useState(initial)
  const [loadedKey, setLoadedKey] = useState(key)
  const [failed, setFailed] = useState<{ key: string; message: string } | null>(null)
  const error = failed?.key === key ? failed.message : null
  const loading = !error && loadedKey !== key
  const [drawer, setDrawer] = useState<DrawerMode | null>(null)
  const [deleting, setDeleting] = useState<CalendarEvent | null>(null)
  // "Due in 3 h" is counted from when the list arrived.
  const [now, setNow] = useState(() => Date.now())

  // The route loaded page 1; load again for another page, filter, or Refresh.
  useEffect(() => {
    if (loadedKey === key) return
    let alive = true
    listEvents({ page, ...filterQuery(section, filter) }).then(
      (next) => {
        if (!alive) return
        // Past the last page (items deleted): go to the last one.
        if (!next.items.length && next.totalPages && page > next.totalPages) { setPage(next.totalPages); return }
        setList(next)
        setNow(Date.now())
        setLoadedKey(key)
      },
      (caught) => {
        if (!alive) return
        setFailed({ key, message: caught instanceof ApiError ? caught.message : 'Could not load updates.' })
      },
    )
    return () => { alive = false }
  }, [key, loadedKey, page, filter, section])

  // Staff make tasks only, and post no notices.
  const creatable: EventType[] = actor.role === 'staff' ? SECTION_TYPES[section].filter((type) => type === 'task') : SECTION_TYPES[section]
  const audienceSalons = actor.role === 'admin' ? salons : salons.filter((salon) => actor.salonIds.includes(salon.id))

  function changed(event: CalendarEvent) {
    if (event.skipped?.length) {
      toast.warning(`Not changed for ${event.skipped.length === 1 ? '1 person' : `${event.skipped.length} people`}`, {
        description: event.skipped.map((s) => `${s.name} (${s.reason})`).join(', '),
      })
    }
    const known = list.items.some((e) => e.id === event.id)
    // A new event: the newest change, so page 1. A group's other tasks changed too: load again.
    if (!known) { setPage(1); setVersion((v) => v + 1); return }
    setList((current) => ({ ...current, items: current.items.map((e) => (e.id === event.id ? { ...event, skipped: undefined } : e)) }))
    if (event.group) setVersion((v) => v + 1)
  }


  // Desktop: the chosen card (else the latest) beside the list; phones a drawer. A person's task of a
  // group may not be in the list, so the chosen event itself is kept.
  const split = useWide()
  const [chosen, setChosen] = useState<CalendarEvent | null>(null)
  const latest = [...list.items].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0] ?? null
  const selected = split ? (list.items.find((event) => event.id === chosen?.id) ?? chosen ?? latest) : null
  const open = (event: CalendarEvent) => (split ? setChosen(event) : setDrawer({ kind: 'view', event }))
  // After a delete: load again, and the panel goes back to the latest.
  const removed = () => { setChosen(null); setVersion((v) => v + 1) }
  const add = (type: EventType) => setDrawer({ kind: 'new', type })

  const listView = (
    <Updates
      section={section}
      list={list}
      loading={loading}
      filter={filter}
      onFilter={(next) => { setFilter(next); setPage(1) }}
      onPage={setPage}
      me={actor.id}
      now={now}
      onOpen={open}
      onEdit={(event) => setDrawer({ kind: 'edit', event })}
      onDelete={setDeleting}
      selectedId={selected?.id ?? null}
      actions={(
        <div className="calendar-head__actions">
          <Button className="calendar-icon-button" type="button" aria-label="Refresh" title="Refresh" onClick={() => setVersion((v) => v + 1)}>
            <RefreshCw aria-hidden="true" size={16} data-spinning={loading || undefined} />
          </Button>
          {creatable.length > 0 && <NewMenu creatable={creatable} onPick={add} iconOnly={section === 'updates'} />}
        </div>
      )}
    />
  )

  return (
    <div className="calendar-page">
      {error && (
        <div className="calendar-error" role="alert">
          <p>{error}</p>
          <button type="button" onClick={() => setVersion((v) => v + 1)}>Try again</button>
        </div>
      )}

      {split ? (
        <div className="notices-split">
          {listView}
          <aside className="notices-panel" aria-label={section === 'notices' ? 'Notice' : 'Task or meeting'}>
            {selected ? (
              <>
                <div className="user-drawer__head user-drawer__head--compact">
                  <h2 className="user-drawer__title">{selected.title}</h2>
                </div>
                <EventView
                  key={`${selected.id}:${selected.updatedAt}`}
                  event={selected}
                  onChanged={changed}
                  onDeleted={removed}
                  onEdit={(event) => setDrawer({ kind: 'edit', event })}
                />
              </>
            ) : (
              <p className="notices-panel__empty">{section === 'notices' ? 'Choose a notice to read it here.' : 'Choose a task or meeting to see it here.'}</p>
            )}
          </aside>
        </div>
      ) : listView}

      <EventDrawer
        mode={drawer}
        role={actor.role}
        salons={audienceSalons}
        onClose={() => setDrawer(null)}
        onChanged={changed}
        onDeleted={removed}
        onEdit={(event) => setDrawer({ kind: 'edit', event })}
      />
      <Alert
        open={deleting !== null}
        onOpenChange={(next) => { if (!next) setDeleting(null) }}
        title={`Delete this ${deleting ? eventLabel(deleting).toLowerCase() : 'item'}?`}
        description="It is removed for everyone, with its history. This cannot be undone."
        confirmLabel="Delete"
        tone="danger"
        onConfirm={async () => {
          if (!deleting) return
          try {
            await deleteEvent(deleting.id)
          } catch (caught) {
            toast.error(caught instanceof ApiError ? caught.message : 'Could not delete.')
            return
          }
          setDeleting(null)
          toast.success('Deleted')
          removed()
        }}
      />
    </div>
  )
}
