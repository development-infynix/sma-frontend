import type { ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import { MdCampaign } from 'react-icons/md'
import type { CalendarEvent } from '@/api/calendar'
import type { SalonDashboard } from '@/api/dashboard'
import { formatDay, formatTime } from '@/lib/dates'
import { indiaDate, statusLabel, statusTone } from '@/modules/calendar/labels'
import { BadgePill } from '@/modules/calendar/notice-badge'
import { Card } from './card'
import { percent, some } from './insights'
import { cleanSays, eventsSay, reportSays } from './salon-insights'

/** The cards a salon manager's and a staff member's dashboard share: the reader's own day. */

export type OpenEvent = (event: CalendarEvent) => void

export function ReportCard({ report }: { report: NonNullable<SalonDashboard['report']> }) {
  const { open, ...finding } = reportSays(report)
  return (
    <Card title="Your report" to="/reports" area="report" finding={finding}>
      {open && <Link className="btn dash-act" data-variant="primary" to="/reports">Write today's report</Link>}
    </Card>
  )
}

/** The one to deal with first; any others are a count. */
export function CleanCard({ cleans }: { cleans: NonNullable<SalonDashboard['deepCleans']> }) {
  const clean = cleans.find((each) => each.status === 'redo') ?? cleans.find((each) => each.status !== 'submitted') ?? cleans[0]
  if (!clean) return <Card title="Deep clean" to="/deepclean" area="cleans" finding={{ tone: 'none', text: 'None scheduled.' }} />
  const filling = clean.status === 'due' || clean.status === 'overdue' || clean.status === 'redo'
  return (
    <Card title="Deep clean" to="/deepclean" area="cleans" finding={cleanSays(clean)}>
      <p className="dash-clean">
        <span>{filling ? `${clean.done} of ${clean.total} ticked` : some(clean.total, 'item')}</span>
        {cleans.length > 1 && <span>{cleans.length - 1} more open</span>}
      </p>
      {filling && <span className="dash-meter" aria-hidden="true"><span style={{ width: `${percent(clean.done, clean.total)}%` }} /></span>}
    </Card>
  )
}

/** How many tasks and meetings are listed; the rest are a count. */
const LISTED = 5

/** `reader`: whose own tasks they are, so each says who gave it rather than who has it. */
export function EventsCard({ events, today, reader, onOpen }: { events: NonNullable<SalonDashboard['events']>; today: string; reader?: string; onOpen: OpenEvent }) {
  const { soon } = events
  return (
    <Card title="Tasks and meetings" to="/calendar" area="events" finding={eventsSay(events)}>
      {soon.length > 0 && (
        <ul className="dash-agenda">
          {soon.slice(0, LISTED).map((event) => {
            const { group, assignee, createdBy, location } = event
            const at = event.type === 'task' ? event.endsAt : event.startsAt
            const date = indiaDate(at)
            const now = date <= today
            const who = reader ? createdBy && createdBy.id !== reader && `from ${createdBy.name}`
              : group ? `${group.done} of ${group.total} done` : assignee?.name
            const what = event.type === 'meeting'
              ? [`Meeting at ${formatTime(at)}`, location]
              : [`Task due ${formatTime(at)}`, who]
            return (
              <Item
                key={event.id}
                title={event.title}
                onOpen={() => onOpen(event)}
                pill={<span className="event-pill" data-tone={statusTone(event)}>{statusLabel(event)}</span>}
                lead={<DayLeaf date={date} now={now} />}
              >
                <span>{what.filter(Boolean).join(', ')}</span>
              </Item>
            )
          })}
        </ul>
      )}
      {soon.length > LISTED && <p className="dash-note">and {soon.length - LISTED} more</p>}
    </Card>
  )
}

export function NoticesCard({ notices, onOpen }: { notices: CalendarEvent[]; onOpen: OpenEvent }) {
  const unread = notices.filter((event) => event.acknowledgement?.canAcknowledge).length
  const finding = unread ? { tone: 'warn' as const, text: `${unread} to acknowledge.` } : { tone: 'none' as const, text: notices.length ? 'The latest, all acknowledged.' : 'No notices.' }
  return (
    <Card title="Notices" to="/notices" area="notices" finding={finding}>
      {notices.length > 0 && (
        <ul className="dash-agenda">
          {notices.map((event) => {
            const ack = event.acknowledgement
            const pill = <><BadgePill badge={event.badge} />{ack?.canAcknowledge ? <span className="event-pill" data-tone="warn">To acknowledge</span>
              : ack?.tracking ? <span className="event-pill" data-tone="muted">{ack.tracking.done} of {ack.tracking.total} acknowledged</span>
              : null}</>
            return (
              <Item key={event.id} title={event.title} onOpen={() => onOpen(event)} pill={pill} lead={<span className="dash-agenda__day"><MdCampaign aria-hidden="true" size={22} /></span>}>
                {event.description && <span className="dash-agenda__words">{event.description}</span>}
                <span>{ack?.tracking ? 'You' : event.createdBy?.name ?? 'Someone'}, {formatDay(indiaDate(event.createdAt))}</span>
              </Item>
            )
          })}
        </ul>
      )}
    </Card>
  )
}

/** One line that opens: what it is at the left, its state at the right. */
export function Item({ title, lead, pill, onOpen, children }: { title: string; lead: ReactNode; pill: ReactNode; onOpen: () => void; children: ReactNode }) {
  return (
    <li>
      <button type="button" onClick={onOpen}>
        {lead}
        <span className="dash-agenda__text">
          <span className="dash-agenda__top"><b>{title}</b>{pill}</span>
          {children}
        </span>
      </button>
    </li>
  )
}

/** A date as a small calendar leaf; today's stands out. */
export function DayLeaf({ date, now }: { date: string; now: boolean }) {
  return (
    <span className="dash-agenda__day" data-today={now || undefined}>
      <b>{Number(date.slice(8))}</b>
      <small>{now ? 'Today' : formatDay(date).slice(0, 3)}</small>
    </span>
  )
}
