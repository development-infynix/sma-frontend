import { useEffect, useMemo, useState } from 'react'
import { Button } from '@ui-sdk/react/button'
import {
  Calendar,
  CalendarDay,
  CalendarGrid,
  CalendarWeekday,
  CalendarWeekdays,
  CalendarWeeks,
} from '@ui-sdk/react/calendar'
import { Drawer, DrawerBackdrop, DrawerClose, DrawerContent, DrawerTitle } from '@ui-sdk/react/drawer'
import { Menu, MenuContent, MenuItem, MenuTrigger } from '@ui-sdk/react/menu'
import { Tabs, TabsList, TabsTab } from '@ui-sdk/react/tabs'
import { AlarmClock, CalendarRange, ChevronLeft, ChevronRight, Clock, MapPin, Plus, RefreshCw, Store, User, Users, X } from 'lucide-react'
import { listEvents, type CalendarEvent, type EventType } from '@/api/calendar'
import { ApiError, type Actor, type SalonSummary } from '@/api/session'
import { Loader } from '@/defaultcomponents/loader'
import { formatDay, formatTime, todayInKolkata } from '@/lib/dates'
import { EventDrawer, type DrawerMode } from './event-drawer'
import { eventDays, eventLabel, formatMoment, monthRange, statusLabel, statusTone, TYPE_LABEL } from './labels'

const TYPES: EventType[] = ['task', 'meeting', 'announcement']

/** "Monday, 8 December 2026" */
function fullDate(date: string): string {
  return new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(`${date}T00:00:00Z`),
  )
}

/** "Mon, 8 Dec 2026" */
function shortDate(date: string): string {
  return `${formatDay(date)} ${date.slice(0, 4)}`
}

/** The same day of the month in the month before or after, kept inside that month. */
function shiftMonth(day: string, by: number): string {
  const [year, month, date] = day.split('-').map(Number) as [number, number, number]
  const last = new Date(Date.UTC(year, month - 1 + by + 1, 0)).getUTCDate()
  return new Date(Date.UTC(year, month - 1 + by, Math.min(date, last))).toISOString().slice(0, 10)
}

/** A card's detail lines, by type. */
function cardRows(event: CalendarEvent): Array<{ icon: typeof Clock; text: string; tone?: 'bad' | 'warn' }> {
  if (event.type === 'task') {
    return [
      { icon: Clock, text: `Due ${formatTime(event.endsAt)}`, tone: event.status === 'failed' ? 'bad' : undefined },
      ...(event.extension ? [{ icon: AlarmClock, text: `More time asked, to ${formatMoment(event.extension.until)}`, tone: 'warn' as const }] : []),
      ...(event.assignee ? [{ icon: User, text: event.assignee.name }] : []),
      ...(event.salon ? [{ icon: Store, text: event.salon.name }] : []),
    ]
  }
  if (event.type === 'meeting') {
    return [
      { icon: Clock, text: `${formatTime(event.startsAt)} – ${formatTime(event.endsAt)}` },
      ...(event.location ? [{ icon: MapPin, text: event.location }] : []),
      { icon: Users, text: `${event.members?.length ?? 0} people` },
    ]
  }
  const salons = event.audience?.all ? 'All salons' : (event.audience?.salons ?? []).map((salon) => salon.name).join(', ')
  if (event.kind === 'notice') {
    return [
      { icon: Clock, text: `Published ${formatTime(event.createdAt)}` },
      ...(salons ? [{ icon: Store, text: salons }] : []),
    ]
  }
  return [
    { icon: CalendarRange, text: `${formatDay(todayInKolkata(new Date(event.startsAt)))} – ${formatDay(todayInKolkata(new Date(event.endsAt)))}` },
    ...(salons ? [{ icon: Store, text: salons }] : []),
  ]
}

function EventCard({ event, onOpen }: { event: CalendarEvent; onOpen: () => void }) {
  const rows = cardRows(event)
  return (
    <li>
      <button type="button" className="calendar-card" onClick={onOpen} aria-label={`${eventLabel(event)}: ${event.title}`}>
        <span className="calendar-card__top">
          <span className="calendar-card__title" data-cancelled={event.status === 'cancelled' || undefined}>{event.title}</span>
          <span className="calendar-card__type">
            <span className="calendar-dot" data-type={event.type} aria-hidden="true" />
            {eventLabel(event)}
          </span>
        </span>
        <span className="calendar-card__bottom">
          <span className="calendar-card__rows">
            {rows.map(({ icon: Icon, text, tone }) => (
              <span key={text} className="calendar-card__row" data-tone={tone}>
                <Icon aria-hidden="true" size={14} strokeWidth={1.75} />
                <span>{text}</span>
              </span>
            ))}
          </span>
          <span className="event-pill" data-tone={statusTone(event)}>{statusLabel(event)}</span>
        </span>
      </button>
    </li>
  )
}

/** The chosen day's events as a recessed lane of cards, latest change first. */
function Schedule({ events, loading, onOpen }: { events: CalendarEvent[]; loading: boolean; onOpen: (event: CalendarEvent) => void }) {
  const ordered = [...events].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  return (
    <div className="calendar-lane" aria-busy={loading}>
      {ordered.length ? (
        <ul className="calendar-lane__list">
          {ordered.map((event) => <EventCard key={event.id} event={event} onOpen={() => onOpen(event)} />)}
        </ul>
      ) : (
        <div className="calendar-lane__empty">
          {loading ? <Loader label="Loading…" /> : (
            <>
              <p className="calendar-lane__empty-title">Nothing scheduled</p>
              <p>Pick another date or add an event.</p>
            </>
          )}
        </div>
      )}
    </div>
  )
}

/** Finished: done, failed or cancelled tasks; ended or cancelled meetings and announcements. */
function isClosed(event: CalendarEvent): boolean {
  if (event.status === 'cancelled') return true
  if (event.type === 'task') return event.status === 'completed' || event.status === 'failed'
  return event.phase === 'ended'
}

/** The chips under a card's title: when, how long, where, who, and who set it. */
function trackChips(event: CalendarEvent): string[] {
  const chips: string[] = []
  if (event.type === 'task') chips.push(`Deadline ${formatMoment(event.endsAt)}`)
  else if (event.type === 'meeting') {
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
  return chips.filter(Boolean)
}

/** One row of the Updates list (the reference's Tasks & meetings card). */
function TrackCard({ event, onOpen }: { event: CalendarEvent; onOpen: () => void }) {
  return (
    <li>
      <button type="button" className="calendar-track" onClick={onOpen} aria-label={`${eventLabel(event)}: ${event.title}`}>
        <span className="calendar-track__top">
          <span className="calendar-track__kind" data-type={event.type}>{eventLabel(event)}</span>
          <span className="calendar-track__title" data-cancelled={event.status === 'cancelled' || undefined}>{event.title}</span>
          {event.priority === 'high' && <span className="event-pill" data-tone="bad">High priority</span>}
          <span className="event-pill calendar-track__status" data-tone={statusTone(event)}>{statusLabel(event)}</span>
        </span>
        <span className="calendar-track__chips">
          {trackChips(event).map((chip) => <span key={chip}>{chip}</span>)}
        </span>
        {event.description && <span className="calendar-track__desc">{event.description}</span>}
      </button>
    </li>
  )
}

/** The month's tasks, meetings and announcements, as the reference's Tasks & meetings screen: Active or Completed / held. */
function Updates({ events, loading, onOpen }: { events: CalendarEvent[]; loading: boolean; onOpen: (event: CalendarEvent) => void }) {
  const [filter, setFilter] = useState<'active' | 'done'>('active')
  const active = events.filter((event) => !isClosed(event)).sort((a, b) => a.endsAt.localeCompare(b.endsAt))
  const done = events.filter(isClosed).sort((a, b) => b.endsAt.localeCompare(a.endsAt))
  const shown = filter === 'active' ? active : done
  return (
    <section className="calendar-updates" aria-label="Updates" aria-busy={loading}>
      <div className="calendar-updates__head">
        <h2 className="calendar-updates__title">Tasks, meetings and announcements</h2>
        <div className="calendar-updates__seg" role="group" aria-label="Show">
          <button type="button" aria-pressed={filter === 'active'} onClick={() => setFilter('active')}>Active ({active.length})</button>
          <button type="button" aria-pressed={filter === 'done'} onClick={() => setFilter('done')}>Completed / held ({done.length})</button>
        </div>
      </div>
      {shown.length ? (
        <ul className="calendar-updates__list">
          {shown.map((event) => <TrackCard key={event.id} event={event} onOpen={() => onOpen(event)} />)}
        </ul>
      ) : (
        <div className="calendar-lane__empty">
          {loading ? <Loader label="Loading…" /> : <p className="calendar-lane__empty-title">Nothing here this month</p>}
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
 * The Calendar screen (§2.9): the chosen day's schedule on the left, the month on the right.
 * Picking a date is the only filter. On a phone the schedule opens in a drawer.
 * Two tabs: Calendar (the day's schedule and the month) and Updates (the month's events as a list).
 */
export function CalendarPage({
  actor,
  salons,
  initialMonth,
  initial,
}: {
  actor: Actor
  salons: SalonSummary[]
  initialMonth: string
  initial: { items: CalendarEvent[]; truncated: boolean }
}) {
  const today = todayInKolkata()
  const [day, setDay] = useState(today.startsWith(initialMonth) ? today : `${initialMonth}-01`)
  const month = day.slice(0, 7)
  const [loaded, setLoaded] = useState({ month: initialMonth, version: 0 })
  const [events, setEvents] = useState(initial.items)
  const [truncated, setTruncated] = useState(initial.truncated)
  const [version, setVersion] = useState(0)
  const [failed, setFailed] = useState<{ key: string; message: string } | null>(null)
  const key = `${month}:${version}`
  const error = failed?.key === key ? failed.message : null
  const loading = !error && (loaded.month !== month || loaded.version !== version)
  const [drawer, setDrawer] = useState<DrawerMode | null>(null)
  const [scheduleOpen, setScheduleOpen] = useState(false)
  const [view, setView] = useState<'updates' | 'calendar'>('calendar')

  // The route loaded the first month; load again when the month changes or on Refresh.
  useEffect(() => {
    if (loaded.month === month && loaded.version === version) return
    let alive = true
    listEvents(monthRange(month)).then(
      (next) => {
        if (!alive) return
        setEvents(next.items)
        setTruncated(next.truncated)
        setLoaded({ month, version })
      },
      (caught) => {
        if (!alive) return
        setFailed({ key: `${month}:${version}`, message: caught instanceof ApiError ? caught.message : 'Could not load the calendar.' })
      },
    )
    return () => { alive = false }
  }, [month, version, loaded])

  const byDay = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>()
    for (const event of events) {
      for (const date of eventDays(event)) map.set(date, [...(map.get(date) ?? []), event])
    }
    return map
  }, [events])
  const dayEvents = byDay.get(day) ?? []

  const creatable: EventType[] = actor.role === 'staff' ? ['task'] : TYPES
  const audienceSalons = actor.role === 'admin' ? salons : salons.filter((salon) => actor.salonIds.includes(salon.id))

  /** Phone: the schedule is not on screen, so picking a day opens it in a drawer. */
  function openScheduleOnPhone() {
    if (window.matchMedia?.('(max-width: 959px)').matches) setScheduleOpen(true)
  }

  function pickDay(date: string) {
    setDay(date)
    openScheduleOnPhone()
  }

  function changed(event: CalendarEvent) {
    const known = events.some((e) => e.id === event.id)
    setEvents((current) => current.some((e) => e.id === event.id)
      ? current.map((e) => (e.id === event.id ? event : e))
      : [...current, event])
    // A new event: show its day (its month loads if it is another one).
    if (!known) setDay(eventDays(event)[0]!)
  }

  const open = (event: CalendarEvent) => setDrawer({ kind: 'view', event })
  const add = (type: EventType) => setDrawer({ kind: 'new', type })
  const refresh = (
    <Button className="calendar-icon-button" type="button" aria-label="Refresh" title="Refresh" onClick={() => setVersion((v) => v + 1)}>
      <RefreshCw aria-hidden="true" size={16} data-spinning={loading || undefined} />
    </Button>
  )

  return (
    <div className="calendar-page">
      <header className="calendar-head calendar-bar">
        <Tabs className="settings-tabs calendar-tabs" value={view} onValueChange={(value) => setView(value as 'updates' | 'calendar')}>
          <TabsList aria-label="Calendar views">
            <TabsTab value="updates">Updates</TabsTab>
            <TabsTab value="calendar">Calendar</TabsTab>
          </TabsList>
        </Tabs>
        <div className="calendar-bar__tools">
            <div className="calendar-switcher">
              <button
                type="button"
                className="calendar-switcher__date"
                aria-label={day === today ? `${fullDate(day)}, today` : `${fullDate(day)}. Go to today`}
                title={day === today ? undefined : 'Go to today'}
                onClick={() => setDay(today)}
              >
                {shortDate(day)}
              </button>
              <button type="button" className="calendar-switcher__arrow" aria-label="Previous month" onClick={() => setDay(shiftMonth(day, -1))}>
                <ChevronLeft aria-hidden="true" size={16} />
              </button>
              <button type="button" className="calendar-switcher__arrow" aria-label="Next month" onClick={() => setDay(shiftMonth(day, 1))}>
                <ChevronRight aria-hidden="true" size={16} />
              </button>
            </div>
          <div className="calendar-head__actions">
            {refresh}
            <NewMenu creatable={creatable} onPick={add} iconOnly />
          </div>
        </div>
      </header>
      {error && (
        <div className="calendar-error" role="alert">
          <p>{error}</p>
          <button type="button" onClick={() => setVersion((v) => v + 1)}>Try again</button>
        </div>
      )}
      {truncated && <p className="calendar-note">Too many events this month to show them all.</p>}

      {view === 'updates' ? <Updates events={events} loading={loading} onOpen={open} /> : (
        <div className="calendar-body">
          <section className="calendar-schedule" aria-label={`Schedule, ${fullDate(day)}`}>
            <Schedule events={dayEvents} loading={loading} onOpen={open} />
          </section>

          <section className="calendar-month-panel" aria-label="Month">
            <div className="calendar-month" data-loading={loading || undefined}>
              {loading && <span className="calendar-month__progress" role="progressbar" aria-label="Loading events" />}
              <Calendar
                mode="single"
                value={day}
                month={month}
                today={today}
                timeZone="Asia/Kolkata"
                weekStartsOn={1}
                onMonthChange={(next) => setDay(shiftMonth(`${next}-01`, 0))}
                onValueChange={(next) => {
                  if (typeof next === 'string') pickDay(next)
                }}
              >
                <CalendarGrid className="calendar-month__grid">
                  <CalendarWeekdays>{(index) => <CalendarWeekday index={index} />}</CalendarWeekdays>
                  <CalendarWeeks>
                    {(cell) => {
                      const onDay = byDay.get(cell.date) ?? []
                      const types = TYPES.filter((type) => onDay.some((e) => e.type === type))
                      return (
                        <CalendarDay
                          value={cell.date}
                          // A tap on the day already chosen (today, at first) changes nothing, so it would not reach onValueChange.
                          onClick={openScheduleOnPhone}
                          aria-label={`${fullDate(cell.date)}${cell.date === today ? ', today' : ''}${
                            onDay.length ? `, ${onDay.length} ${onDay.length === 1 ? 'item' : 'items'}` : ''}`}
                        >
                          <span className="calendar-month__date">{Number(cell.date.slice(8))}</span>
                          {types.length > 0 && (
                            <span className="calendar-month__dots" aria-hidden="true">
                              {types.map((type) => <span key={type} className="calendar-dot" data-type={type} />)}
                            </span>
                          )}
                        </CalendarDay>
                      )
                    }}
                  </CalendarWeeks>
                </CalendarGrid>
              </Calendar>
            </div>
          </section>
        </div>
      )}

      {/* Phone: the chosen day's schedule in a drawer. */}
      <Drawer side="right" open={scheduleOpen} onOpenChange={setScheduleOpen}>
        <DrawerBackdrop className="shell-drawer__backdrop" />
        <DrawerContent className="user-drawer calendar-schedule-drawer">
          <div className="user-drawer__head user-drawer__head--compact">
            <DrawerTitle className="user-drawer__title">
              Events
              <small className="calendar-schedule-drawer__date">{formatDay(day)}</small>
            </DrawerTitle>
            <DrawerClose className="shell-icon-button" aria-label="Close schedule" title="Close">
              <X aria-hidden="true" size={20} />
            </DrawerClose>
          </div>
          <div className="calendar-schedule-drawer__body">
            <Schedule events={dayEvents} loading={loading} onOpen={open} />
          </div>
        </DrawerContent>
      </Drawer>

      <EventDrawer
        mode={drawer}
        role={actor.role}
        salons={audienceSalons}
        onClose={() => setDrawer(null)}
        onChanged={changed}
        onDeleted={(event) => setEvents((current) => current.filter((e) => e.id !== event.id))}
        onEdit={(event) => setDrawer({ kind: 'edit', event })}
      />
    </div>
  )
}

