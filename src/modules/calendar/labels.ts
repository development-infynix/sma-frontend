import type { Badge, CalendarEvent, EventBadge, EventType, HistoryEntry, NoticeBadge } from '@/api/calendar'
import { addDays, todayInKolkata } from '@/lib/dates'

export const TYPE_LABEL: Record<EventType, string> = { task: 'Task', meeting: 'Meeting', announcement: 'Announcement' }

/** A notice's badges, in picker order; each carries its own colour (`.notice-badge--…` in app.css). */
export const NOTICE_BADGES: Array<{ value: NoticeBadge; label: string }> = [
  { value: 'warning', label: 'Warning' },
  { value: 'urgent', label: 'Urgent' },
  { value: 'reminder', label: 'Reminder' },
  { value: 'instruction', label: 'Instruction' },
  { value: 'policy-update', label: 'Policy Update' },
  { value: 'congratulations', label: 'Congratulations' },
  { value: 'achievements', label: 'Achievements' },
]

export const NOTICE_BADGE_LABEL: Record<NoticeBadge, string> = Object.fromEntries(NOTICE_BADGES.map(({ value, label }) => [value, label])) as Record<NoticeBadge, string>

/** A dated event announcement's badges, in picker order; each carries its own colour. */
export const EVENT_BADGES: Array<{ value: EventBadge; label: string }> = [
  { value: 'offer', label: 'Offer' },
  { value: 'celebration', label: 'Celebration' },
  { value: 'contest', label: 'Contest' },
  { value: 'training', label: 'Training' },
  { value: 'launch', label: 'Launch' },
  { value: 'holiday', label: 'Holiday' },
  { value: 'closure', label: 'Closure' },
]

export const EVENT_BADGE_LABEL: Record<EventBadge, string> = Object.fromEntries(EVENT_BADGES.map(({ value, label }) => [value, label])) as Record<EventBadge, string>

/** Every badge's label, notices' and events'. */
export const BADGE_LABEL: Record<Badge, string> = { ...NOTICE_BADGE_LABEL, ...EVENT_BADGE_LABEL }

export function badgeLabel(badge: string | null | undefined): string {
  return badge ? (BADGE_LABEL[badge as Badge] ?? badge) : 'none'
}

/** @deprecated Use badgeLabel. */
export const noticeBadgeLabel = badgeLabel

/** What one item is called: an announcement by its kind, Notice or Event. */
export function eventLabel(event: Pick<CalendarEvent, 'type' | 'kind'>): string {
  if (event.type === 'announcement') return event.kind === 'notice' ? 'Notice' : 'Event'
  return TYPE_LABEL[event.type]
}

const STATUS_LABEL: Record<string, string> = {
  assigned: 'Assigned',
  in_progress: 'In progress',
  on_review: 'On review',
  on_hold: 'On hold',
  cancel_requested: 'Cancel requested',
  completed: 'Completed',
  cancelled: 'Cancelled',
  failed: 'Failed',
  scheduled: 'Scheduled',
  published: 'Published',
  revoked: 'Revoked',
}

export function statusName(status: string | null): string {
  return status ? (STATUS_LABEL[status] ?? status) : ''
}

/** "Assigned (2)" after a reject; announcements carry their kind ("Notice published", "Event upcoming"); Upcoming / Live / Ended for meetings. */
export function statusLabel(event: CalendarEvent): string {
  if (event.kind === 'notice') return `Notice ${statusName(event.status).toLowerCase()}`
  if (event.type === 'announcement') {
    if (event.status === 'cancelled') return 'Event cancelled'
    return event.phase === 'live' ? 'Event live' : event.phase === 'ended' ? 'Event ended' : 'Event upcoming'
  }
  if (event.type !== 'task') {
    if (event.status === 'cancelled') return 'Cancelled'
    return event.phase === 'live' ? 'Live' : event.phase === 'ended' ? 'Ended' : 'Upcoming'
  }
  if (event.status === 'assigned' && event.rejectCount > 0) return `Assigned (${event.rejectCount + 1})`
  return statusName(event.status)
}

/** The tone of a status pill: maps onto the status colours (§2.2), never coral. */
export function statusTone(event: CalendarEvent): 'ok' | 'warn' | 'bad' | 'info' | 'muted' {
  if (event.kind === 'notice') return event.status === 'published' ? 'ok' : 'muted'
  if (event.type !== 'task') return event.status === 'cancelled' || event.phase === 'ended' ? 'muted' : event.phase === 'live' ? 'ok' : 'info'
  switch (event.status) {
    case 'completed': return 'ok'
    case 'failed': return 'bad'
    case 'on_hold':
    case 'cancel_requested':
    case 'on_review': return 'warn'
    case 'cancelled': return 'muted'
    default: return 'info'
  }
}

export function roleName(role: string): string {
  return role === 'manager' ? 'Salon manager' : role === 'cluster' ? 'Cluster manager' : role === 'admin' ? 'Admin' : 'Staff'
}

/** "Wed, 3 Dec, 6:00 pm", India time. */
export function formatMoment(iso: string): string {
  return new Intl.DateTimeFormat('en-IN', {
    weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata',
  }).format(new Date(iso))
}

/** The India date of a moment. */
export function indiaDate(iso: string): string {
  return todayInKolkata(new Date(iso))
}

/** A moment as a `datetime-local` value in India time ("2026-12-12T18:00"). */
export function toLocalInput(iso: string): string {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }).formatToParts(new Date(iso)).map(({ type, value }) => [type, value]),
  )
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`
}

/** A `datetime-local` value, read as India time, as the API expects it. */
export function fromLocalInput(value: string): string {
  return `${value}:00+05:30`
}

/** The India days an event shows on: a task on its deadline day, others on every day they span. */
export function eventDays(event: CalendarEvent): string[] {
  if (event.type === 'task') return [indiaDate(event.endsAt)]
  const days: string[] = []
  const last = indiaDate(event.endsAt)
  for (let day = indiaDate(event.startsAt); day <= last && days.length < 62; day = addDays(day, 1)) days.push(day)
  return days
}

/** The first and last India dates of a month ("2026-12"). */
export function monthRange(month: string): { from: string; to: string } {
  const from = `${month}-01`
  const [year, number] = month.split('-').map(Number) as [number, number]
  const to = new Date(Date.UTC(year, number, 0)).toISOString().slice(0, 10)
  return { from, to }
}

const ACTION_LABEL: Record<string, string> = {
  start: 'Started',
  submit: 'Submitted for review',
  approve: 'Approved',
  reject: 'Rejected',
  complete: 'Marked complete',
  hold: 'Put on hold',
  resume: 'Resumed',
  hold_ended: 'Hold ended',
  request_cancel: 'Cancel requested',
  approve_cancel: 'Cancel approved',
  decline_cancel: 'Cancel declined',
  withdraw_cancel: 'Cancel request withdrawn',
  cancel: 'Cancelled',
  revoke: 'Revoked',
  request_extension: 'Extension requested',
  approve_extension: 'Extension approved',
  extend: 'Given more time',
  decline_extension: 'Extension declined',
  withdraw_extension: 'Extension request withdrawn',
  extension_closed: 'Extension request closed',
  reassign: 'Reassigned',
  edited: 'Edited',
  failed: 'Failed: deadline passed',
}

const day = (value: unknown) => (typeof value === 'string' ? formatMoment(value) : '')

/** A readable line for one History entry (§2.4). */
export function historyLabel(entry: HistoryEntry, type: EventType): string {
  const meta = entry.meta
  switch (entry.action) {
    case 'created':
      if (type === 'task') return `Assigned to ${String(meta.assigneeName ?? 'someone')}, due ${day(meta.deadline)}`
      if (type === 'meeting') return 'Meeting created'
      return entry.toStatus === 'published' ? 'Notice published' : 'Event posted'
    case 'acknowledged':
      return 'Acknowledged'
    case 'hold':
      return `Put on hold until ${day(meta.until)}`
    case 'request_extension':
      return `Extension requested to ${day(meta.until)}`
    case 'approve_extension':
      return `Extension approved: due ${day(meta.to)}`
    case 'extend':
      return `Given more time: due ${day(meta.to)}`
    case 'reassign':
      return `Reassigned from ${String(meta.fromAssigneeName ?? 'someone')} to ${String(meta.toAssigneeName ?? 'someone')}`
    case 'edited': {
      const changes = (meta.changes ?? {}) as Record<string, unknown>
      const parts: string[] = []
      if (Array.isArray(changes.deadline)) parts.push(`deadline ${day(changes.deadline[0])} → ${day(changes.deadline[1])}`)
      if (changes.title) parts.push('title')
      if (Array.isArray(changes.badge)) parts.push(`badge ${noticeBadgeLabel(changes.badge[0] as string | null)} → ${noticeBadgeLabel(changes.badge[1] as string | null)}`)
      if (changes.description) parts.push('description')
      if (changes.priority) parts.push('priority')
      if (changes.startsAt) parts.push('start time')
      if (changes.durationMinutes) parts.push('duration')
      if (changes.location) parts.push('location')
      if (changes.members) parts.push('members')
      if (changes.dates) parts.push('dates')
      if (changes.audience) parts.push('salons')
      if (changes.image) parts.push(`image ${String(changes.image)}`)
      return parts.length ? `Changed ${parts.join(', ')}` : 'Edited'
    }
    default:
      return ACTION_LABEL[entry.action] ?? entry.action
  }
}
