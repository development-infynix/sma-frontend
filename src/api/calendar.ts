import { requestData } from './session'

export type EventType = 'task' | 'meeting' | 'announcement'
export type TaskStatus =
  | 'assigned'
  | 'in_progress'
  | 'on_review'
  | 'on_hold'
  | 'cancel_requested'
  | 'completed'
  | 'cancelled'
  | 'failed'
export type EventStatus = TaskStatus | 'scheduled' | 'published' | 'revoked'
/** An announcement's kind: a notice has no dates (published, then revoked); an event is dated. */
export type AnnouncementKind = 'notice' | 'event'
/** A notice's badge: its colour-coded type. Notices only; null means no badge. */
export type NoticeBadge = 'warning' | 'urgent' | 'reminder' | 'instruction' | 'policy-update' | 'congratulations' | 'achievements'
/** A dated event announcement's badge: its colour-coded type. Events only. */
export type EventBadge = 'offer' | 'celebration' | 'contest' | 'training' | 'launch' | 'holiday' | 'closure'
/** Every announcement badge, notices' and events'. */
export type Badge = NoticeBadge | EventBadge
export type ActionField = 'note' | 'remarks' | 'reason' | 'holdUntil' | 'holdReason' | 'until' | 'deadline' | 'assigneeId'
export type FieldRule = 'required' | 'optional'

export type CalendarPerson = { id: string; name: string; role: string }

/** What the caller may do to an event, worked out by the server (D12): the screen shows only these. */
export type EventAction = { action: string; label: string; fields: Partial<Record<ActionField, FieldRule>> }

export type CalendarEvent = {
  id: string
  type: EventType
  title: string
  description: string | null
  status: EventStatus
  startsAt: string
  endsAt: string
  createdBy: CalendarPerson | null
  assignee: CalendarPerson | null
  salon: { id: string; name: string } | null
  priority: 'low' | 'normal' | 'high' | null
  rejectCount: number
  hold: { until: string; reason: string | null } | null
  cancelReason: string | null
  remarks: string | null
  extension: { until: string; reason: string } | null
  /** Meetings and event announcements while scheduled; null otherwise. */
  phase: 'upcoming' | 'live' | 'ended' | null
  /** Announcements only. */
  kind: AnnouncementKind | null
  /** An announcement's badge (a notice's or an event's, by kind); null for tasks, meetings and badgeless announcements. */
  badge: Badge | null
  location: string | null
  members: CalendarPerson[] | null
  /** A task made for several people: every task of its group, for the creator and admin; null otherwise. */
  group: { id: string; total: number; done: number; tasks: Array<{ id: string; assignee: { id: string; name: string } | null; status: TaskStatus; deadline: string }> } | null
  /** After an edit of a group's task: those it did not reach, and why. */
  skipped?: Array<{ id: string; name: string; reason: string }>
  audience: { all: boolean; salons: Array<{ id: string; name: string }> } | null
  image: { url: string; name: string; contentType: string } | null
  /** An announcement's acknowledgements (null for tasks and meetings); tracking for its poster and admin only. */
  acknowledgement: {
    mine: string | null
    canAcknowledge: boolean
    tracking: { done: number; total: number; people: Array<{ id: string; name: string; role: string; at: string | null }> } | null
  } | null
  createdAt: string
  updatedAt: string
  permissions: { canEdit: boolean; canDelete: boolean; actions: EventAction[] }
}

export type HistoryEntry = {
  id: string
  action: string
  fromStatus: string | null
  toStatus: string | null
  note: string | null
  meta: Record<string, unknown>
  createdAt: string
  /** null: the system (an ended hold, a passed deadline). */
  actor: { id: string; name: string } | null
}

export type PickPerson = { id: string; name: string; role: string; email: string | null; salonName: string | null }

export type CreateEventInput =
  | ({ type: 'task'; title: string; description?: string; deadline: string; priority?: 'low' | 'normal' | 'high' }
      & ({ assigneeId: string } | { assigneeIds: string[] }))
  | { type: 'meeting'; title: string; description?: string; startsAt: string; durationMinutes: number; location: string; memberIds: string[] }
  | {
      type: 'announcement'
      kind: AnnouncementKind
      /** A badge matching `kind`: a notice badge on a notice, an event badge on an event. */
      badge?: Badge
      title: string
      description: string
      /** Events only: a notice has no dates. */
      startDate?: string
      endDate?: string
      audienceAll?: boolean
      audienceSalonIds?: string[]
      imageKey?: string
    }

export type UpdateEventInput = {
  title?: string
  /** An announcement's badge, matching its kind; null takes it away. */
  badge?: Badge | null
  description?: string | null
  deadline?: string
  priority?: 'low' | 'normal' | 'high'
  startsAt?: string
  durationMinutes?: number
  location?: string
  memberIds?: string[]
  startDate?: string
  endDate?: string
  audienceAll?: boolean
  audienceSalonIds?: string[]
  imageKey?: string
  removeImage?: boolean
}

const json = (method: string, body: unknown = {}) => ({
  method,
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify(body),
})

const query = (values: Record<string, string | number | boolean | undefined | null>) => {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(values)) {
    if (value !== undefined && value !== null && value !== '') params.set(key, String(value))
  }
  return params.size ? `?${params.toString()}` : ''
}

/** Events between two India dates (at most 62 days). */
/** Events in a date range (at most 62 days), or with no dates every event, latest change first. */
/** A list of events. With no dates (Updates) it is a page: 50 cards, a task group counted once. */
export type EventList = { items: CalendarEvent[]; truncated: boolean; page?: number; pageSize?: number; total?: number; totalPages?: number }

export function listEvents(range: {
  from?: string
  to?: string
  type?: EventType
  /** Every type but this one (Updates leaves announcements to Notices). */
  except?: EventType
  mine?: boolean
  assigneeId?: string
  page?: number
  /** The status as shown (a task status, or upcoming, live, ended, cancelled, published, revoked). */
  state?: string
}): Promise<EventList> {
  return requestData(`/calendar${query({ ...range, mine: range.mine || undefined })}`)
}

export function getEvent(id: string): Promise<CalendarEvent> {
  return requestData(`/calendar/${id}`)
}

export function eventHistory(id: string, page = 1): Promise<{ items: HistoryEntry[]; page: number; hasMore: boolean }> {
  return requestData(`/calendar/${id}/history${query({ page })}`)
}

export function calendarPeople(options: { purpose: 'task' | 'meeting'; q?: string; limit?: number; selected?: string }): Promise<PickPerson[]> {
  return requestData(`/calendar/people${query(options)}`)
}

export function createEvent(input: CreateEventInput): Promise<CalendarEvent> {
  return requestData('/calendar', json('POST', input))
}

export function updateEvent(id: string, input: UpdateEventInput): Promise<CalendarEvent> {
  return requestData(`/calendar/${id}`, json('PATCH', input))
}

/** One step: `from` is the status the screen showed (409 with the event as it stands if it moved on). */
export function eventAction(id: string, input: { action: string; from: EventStatus } & Partial<Record<ActionField, string>>): Promise<CalendarEvent> {
  return requestData(`/calendar/${id}/actions`, json('POST', input))
}

/** The caller acknowledges an announcement made for them. */
export function acknowledgeEvent(id: string): Promise<CalendarEvent> {
  return requestData(`/calendar/${id}/acknowledge`, { method: 'POST' })
}

export function deleteEvent(id: string): Promise<{ id: string }> {
  return requestData(`/calendar/${id}`, { method: 'DELETE' })
}

export async function uploadCalendarImage(file: File): Promise<{ key: string; name: string; contentType: string }> {
  const form = new FormData()
  form.append('file', file)
  return requestData('/calendar/files', { method: 'POST', body: form })
}
