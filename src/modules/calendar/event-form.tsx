import { useState, type FormEvent } from 'react'
import { Button } from '@ui-sdk/react/button'
import { Field, FieldLabel } from '@ui-sdk/react/field'
import { Input } from '@ui-sdk/react/input'
import { ChevronDown, ImagePlus, RefreshCw, Trash2 } from 'lucide-react'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@ui-sdk/react/select'
import { Tabs, TabsList, TabsTab } from '@ui-sdk/react/tabs'
import {
  createEvent,
  updateEvent,
  uploadCalendarImage,
  type AnnouncementKind,
  type CalendarEvent,
  type CreateEventInput,
  type Badge,
  type EventType,
  type UpdateEventInput,
} from '@/api/calendar'
import { ApiError, type Role, type SalonSummary } from '@/api/session'
import { todayInKolkata } from '@/lib/dates'
import { EVENT_BADGES, fromLocalInput, indiaDate, NOTICE_BADGES, toLocalInput } from './labels'
import { PeoplePicker } from './people-picker'

type Picked = { id: string; name: string }
const PRIORITIES = ['low', 'normal', 'high'] as const
/** The badge picker's "no badge" value (the Select takes no empty value). */
const NO_BADGE = 'none'
const DURATIONS = [15, 30, 45, 60, 90, 120, 180, 240, 480, 720]

function durationLabel(minutes: number): string {
  if (minutes < 60) return `${minutes} min`
  const hours = minutes / 60
  return `${hours} ${hours === 1 ? 'hour' : 'hours'}`
}

/**
 * The new / edit form for one event type (§2.9). On edit it sends only what changed; the server
 * still checks every rule (scope, dates, who may change what).
 */
export function EventForm({
  type,
  event,
  role,
  salons,
  onSaved,
  onCancel,
}: {
  type: EventType
  /** Present when editing. */
  event?: CalendarEvent
  role: Role
  /** Salons the caller may post an announcement to. */
  salons: SalonSummary[]
  onSaved: (event: CalendarEvent) => void
  onCancel: () => void
}) {
  const today = todayInKolkata()
  const [title, setTitle] = useState(event?.title ?? '')
  const [description, setDescription] = useState(event?.description ?? '')
  // Task
  const [assignee, setAssignee] = useState<Picked[]>(event?.assignee ? [event.assignee] : [])
  const [deadline, setDeadline] = useState(event?.type === 'task' ? toLocalInput(event.endsAt) : '')
  const [priority, setPriority] = useState<(typeof PRIORITIES)[number]>(event?.priority ?? 'normal')
  // Meeting
  const [startsAt, setStartsAt] = useState(event?.type === 'meeting' ? toLocalInput(event.startsAt) : '')
  const [duration, setDuration] = useState(
    event?.type === 'meeting' ? Math.round((Date.parse(event.endsAt) - Date.parse(event.startsAt)) / 60_000) : 60,
  )
  const [location, setLocation] = useState(event?.location ?? '')
  const [members, setMembers] = useState<Picked[]>(event?.members?.filter((member) => member.id !== event.createdBy?.id) ?? [])
  // Announcement
  // An announcement is a notice (no dates) or a dated event; chosen with the tabs on create, fixed after.
  const [kind, setKind] = useState<AnnouncementKind>(event?.kind ?? 'notice')
  const notice = type === 'announcement' && kind === 'notice'
  /** An announcement's badge — a notice badge on a notice, an event badge on an event; '' is no badge. */
  const [badge, setBadge] = useState<Badge | ''>(event?.badge ?? '')
  const [startDate, setStartDate] = useState(event?.type === 'announcement' ? indiaDate(event.startsAt) : today)
  const [endDate, setEndDate] = useState(event?.type === 'announcement' ? indiaDate(event.endsAt) : today)
  // A new announcement goes to every salon the poster may reach: admin to all, others to all of theirs.
  const [audienceAll, setAudienceAll] = useState(event ? Boolean(event.audience?.all) : role === 'admin')
  const [audienceSalons, setAudienceSalons] = useState<string[]>(
    event ? (event.audience?.salons ?? []).map((salon) => salon.id) : salons.map((salon) => salon.id),
  )
  // Folded, since something is always chosen to start with; it shows what in its closed row.
  const [salonsOpen, setSalonsOpen] = useState(false)
  const [image, setImage] = useState<{ key: string; name: string; preview: string } | null>(null)
  const [removeImage, setRemoveImage] = useState(false)
  const [uploading, setUploading] = useState(false)

  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const busy = pending || uploading

  async function upload(file: File | undefined) {
    if (!file) return
    setUploading(true)
    setError(null)
    try {
      const saved = await uploadCalendarImage(file)
      setImage({ key: saved.key, name: saved.name, preview: URL.createObjectURL(file) })
      setRemoveImage(false)
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Could not upload the image.')
    } finally {
      setUploading(false)
    }
  }

  function check(): string | null {
    if (!title.trim()) return 'Add a title.'
    if (type === 'task') {
      if (!assignee.length) return 'Choose who the task is for.'
      if (!deadline) return 'Set a deadline.'
    }
    if (type === 'meeting') {
      if (!startsAt) return 'Set when the meeting starts.'
      if (!location.trim()) return 'Say where the meeting is: a place or a link.'
      if (!members.length) return 'Invite at least one person.'
    }
    if (type === 'announcement') {
      if (!description.trim()) return `Write what the ${notice ? 'notice' : 'event'} says.`
      if (!notice && endDate < startDate) return 'The end date cannot be before the start date.'
      if (!audienceAll && !audienceSalons.length) return 'Choose at least one salon.'
    }
    return null
  }

  function createInput(): CreateEventInput {
    const common = { title: title.trim(), ...(description.trim() ? { description: description.trim() } : {}) }
    if (type === 'task') {
      const people = assignee.length === 1 ? { assigneeId: assignee[0]!.id } : { assigneeIds: assignee.map((person) => person.id) }
      return { type, ...common, ...people, deadline: fromLocalInput(deadline), priority }
    }
    if (type === 'meeting') {
      return { type, ...common, startsAt: fromLocalInput(startsAt), durationMinutes: duration, location: location.trim(), memberIds: members.map((m) => m.id) }
    }
    return {
      type,
      kind,
      ...(badge ? { badge } : {}),
      title: title.trim(),
      description: description.trim(),
      ...(notice ? {} : { startDate, endDate }),
      ...(audienceAll ? { audienceAll: true } : { audienceSalonIds: audienceSalons }),
      ...(image ? { imageKey: image.key } : {}),
    }
  }

  /** Only what changed, by type. */
  function editInput(current: CalendarEvent): UpdateEventInput {
    const changes: UpdateEventInput = {}
    if (title.trim() !== current.title) changes.title = title.trim()
    if ((description.trim() || null) !== current.description) changes.description = description.trim() || null
    if (type === 'task') {
      if (deadline !== toLocalInput(current.endsAt)) changes.deadline = fromLocalInput(deadline)
      if (priority !== current.priority) changes.priority = priority
    }
    if (type === 'meeting') {
      if (startsAt !== toLocalInput(current.startsAt)) changes.startsAt = fromLocalInput(startsAt)
      if (duration !== Math.round((Date.parse(current.endsAt) - Date.parse(current.startsAt)) / 60_000)) changes.durationMinutes = duration
      if (location.trim() !== current.location) changes.location = location.trim()
      const before = (current.members ?? []).map((m) => m.id).filter((id) => id !== current.createdBy?.id).sort().join()
      if (members.map((m) => m.id).sort().join() !== before) changes.memberIds = members.map((m) => m.id)
    }
    if (type === 'announcement') {
      if (badge !== (current.badge ?? '')) changes.badge = badge === '' ? null : badge
      if (!notice && startDate !== indiaDate(current.startsAt)) changes.startDate = startDate
      if (!notice && endDate !== indiaDate(current.endsAt)) changes.endDate = endDate
      const beforeSalons = (current.audience?.salons ?? []).map((s) => s.id).sort().join()
      if (audienceAll !== Boolean(current.audience?.all) || (!audienceAll && audienceSalons.slice().sort().join() !== beforeSalons)) {
        if (audienceAll) changes.audienceAll = true
        else changes.audienceSalonIds = audienceSalons
      }
      if (image) changes.imageKey = image.key
      else if (removeImage) changes.removeImage = true
    }
    return changes
  }

  async function submit(formEvent: FormEvent<HTMLFormElement>) {
    formEvent.preventDefault()
    const problem = check()
    if (problem) {
      setError(problem)
      return
    }
    setPending(true)
    setError(null)
    try {
      if (event) {
        const changes = editInput(event)
        onSaved(Object.keys(changes).length ? await updateEvent(event.id, changes) : event)
      } else {
        onSaved(await createEvent(createInput()))
      }
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Could not save.')
    } finally {
      setPending(false)
    }
  }

  return (
    <form className="user-form event-form" onSubmit={submit} noValidate>
      <div className="user-form__body">
        {type === 'announcement' && !event && (
          <Tabs className="event-form__kind" value={kind} onValueChange={(value) => { setKind(value === 'event' ? 'event' : 'notice'); setBadge('') }}>
            <TabsList aria-label="Announcement kind" className="day-drawer__tabs">
              <TabsTab value="notice" disabled={busy}>Notice</TabsTab>
              <TabsTab value="event" disabled={busy}>Event</TabsTab>
            </TabsList>
            <p className="event-form__hint">
              {notice ? 'No dates: it is published now and stays until you revoke it.' : 'Runs on the days you choose, up to 31.'}
            </p>
          </Tabs>
        )}
        {error && <p className="user-form__error" role="alert">{error}</p>}
        <Field name="title">
          <FieldLabel>Title</FieldLabel>
          <Input value={title} maxLength={200} disabled={busy} onValueChange={(value) => setTitle(String(value))} />
        </Field>
        {type === 'announcement' && (
          <Field name="badge">
            <FieldLabel>{notice ? 'Badge (optional)' : 'Event type (optional)'}</FieldLabel>
            <Select
              items={[{ value: NO_BADGE, label: 'No badge' }, ...(notice ? NOTICE_BADGES : EVENT_BADGES)]}
              value={badge || NO_BADGE}
              onValueChange={(next) => setBadge(next === NO_BADGE || next == null ? '' : (next as Badge))}
              disabled={busy}
            >
              <SelectTrigger>
                <SelectValue />
                <ChevronDown aria-hidden="true" size={16} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NO_BADGE}>No badge</SelectItem>
                {(notice ? NOTICE_BADGES : EVENT_BADGES).map(({ value, label }) => (
                  <SelectItem key={value} value={value}>{label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
        )}
        <label className="event-form__textarea">
          <span>{type === 'announcement' ? 'Message' : 'Description (optional)'}</span>
          <textarea value={description} maxLength={5000} rows={4} disabled={busy} onChange={(e) => setDescription(e.target.value)} />
        </label>

        {type === 'task' && (
          <>
            {!event && (
              <PeoplePicker purpose="task" label="Assign to (one or more; each gets their own task)" value={assignee} onChange={setAssignee} disabled={busy} multiple />
            )}
            <Field name="deadline">
              <FieldLabel>Deadline (India time)</FieldLabel>
              <Input type="datetime-local" value={deadline} disabled={busy} onValueChange={(value) => setDeadline(String(value))} />
            </Field>
            <div className="event-form__choice" role="radiogroup" aria-label="Priority">
              <span>Priority</span>
              {PRIORITIES.map((level) => (
                <label key={level} data-selected={priority === level || undefined}>
                  <input type="radio" name="priority" checked={priority === level} disabled={busy} onChange={() => setPriority(level)} />
                  {level === 'low' ? 'Low' : level === 'normal' ? 'Normal' : 'High'}
                </label>
              ))}
            </div>
          </>
        )}

        {type === 'meeting' && (
          <>
            <Field name="startsAt">
              <FieldLabel>Starts (India time)</FieldLabel>
              <Input type="datetime-local" value={startsAt} disabled={busy} onValueChange={(value) => setStartsAt(String(value))} />
            </Field>
            <label className="event-form__select">
              <span>Duration</span>
              <select value={duration} disabled={busy} onChange={(e) => setDuration(Number(e.target.value))}>
                {[...new Set([...DURATIONS, duration])].sort((a, b) => a - b).map((minutes) => (
                  <option key={minutes} value={minutes}>{durationLabel(minutes)}</option>
                ))}
              </select>
            </label>
            <Field name="location">
              <FieldLabel>Where</FieldLabel>
              <Input value={location} maxLength={500} placeholder="A place, or a meeting link" disabled={busy} onValueChange={(value) => setLocation(String(value))} />
            </Field>
            <PeoplePicker purpose="meeting" label="Members" value={members} onChange={setMembers} disabled={busy} />
          </>
        )}

        {type === 'announcement' && (
          <>
            {!notice && (
            <div className="event-form__pair">
              <Field name="startDate">
                <FieldLabel>From</FieldLabel>
                <Input type="date" value={startDate} min={event ? undefined : today} disabled={busy} onValueChange={(value) => setStartDate(String(value))} />
              </Field>
              <Field name="endDate">
                <FieldLabel>To</FieldLabel>
                <Input type="date" value={endDate} min={startDate} disabled={busy} onValueChange={(value) => setEndDate(String(value))} />
              </Field>
            </div>
            )}
            <div className="salon-list">
              <button
                type="button"
                className="salon-list__toggle"
                aria-expanded={salonsOpen}
                aria-controls="announcement-salons"
                disabled={busy}
                onClick={() => setSalonsOpen((open) => !open)}
              >
                <span className="salon-list__label">Salons</span>
                <span className="salon-list__summary">
                  {audienceAll
                    ? 'All salons'
                    : audienceSalons.length === 0
                      ? 'None chosen'
                      : audienceSalons.length === 1
                        ? salons.find((salon) => salon.id === audienceSalons[0])?.name ?? '1 salon'
                        : `${audienceSalons.length} of ${salons.length} salons`}
                </span>
                <ChevronDown className="salon-list__chevron" aria-hidden="true" size={16} />
              </button>
              {salonsOpen && (
                <fieldset id="announcement-salons" className="salon-list__options" disabled={busy}>
                  <legend className="visually-hidden">Salons</legend>
                  {role === 'admin' && (
                    <label className="event-form__check salon-list__all">
                      <input type="checkbox" checked={audienceAll} onChange={(e) => setAudienceAll(e.target.checked)} />
                      All salons
                    </label>
                  )}
                  {!audienceAll && salons.map((salon) => (
                    <label className="event-form__check" key={salon.id}>
                      <input
                        type="checkbox"
                        checked={audienceSalons.includes(salon.id)}
                        onChange={(e) => setAudienceSalons((current) =>
                          e.target.checked ? [...current, salon.id] : current.filter((id) => id !== salon.id))}
                      />
                      {salon.name}
                    </label>
                  ))}
                </fieldset>
              )}
            </div>
            <ImageField
              current={image ? { name: image.name, url: image.preview } : event?.image && !removeImage ? event.image : null}
              uploading={uploading}
              disabled={busy}
              onFile={(file) => void upload(file)}
              onRemove={() => {
                if (image) setImage(null)
                else setRemoveImage(true)
              }}
            />
            {!image && removeImage && event?.image && (
              <p className="event-form__hint">
                The image will be removed when you save.{' '}
                <button type="button" className="event-form__link" onClick={() => setRemoveImage(false)}>Keep it</button>
              </p>
            )}
          </>
        )}
      </div>
      <div className="user-drawer__foot">
        <Button className="btn drawer-action" data-variant="secondary" type="button" onClick={onCancel} disabled={pending}>
          Cancel
        </Button>
        <Button className="btn drawer-action" data-variant="primary" type="submit" disabled={busy}>
          {pending ? 'Saving…' : event ? 'Save changes' : type === 'task' ? 'Assign task' : type === 'meeting' ? 'Create meeting' : notice ? 'Publish notice' : 'Post event'}
        </Button>
      </div>
    </form>
  )
}

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']

/**
 * The announcement image: a drop zone (click or drag a file in) until there is one, then a preview
 * with Replace and Remove. The server checks the type and size again.
 */
function ImageField({
  current,
  uploading,
  disabled,
  onFile,
  onRemove,
}: {
  current: { name: string; url: string } | null
  uploading: boolean
  disabled: boolean
  onFile: (file: File) => void
  onRemove: () => void
}) {
  const [dragging, setDragging] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)

  function take(file: File | undefined) {
    if (!file) return
    if (!IMAGE_TYPES.includes(file.type)) return setProblem('Choose a JPEG, PNG or WebP image.')
    if (file.size > 2 * 1024 * 1024) return setProblem('The image is over 2 MB.')
    setProblem(null)
    onFile(file)
  }

  const input = (
    <input
      type="file"
      accept="image/jpeg,image/png,image/webp"
      className="visually-hidden"
      disabled={disabled}
      onChange={(e) => {
        take(e.target.files?.[0])
        e.target.value = ''
      }}
    />
  )

  return (
    <div className="image-field">
      <span className="image-field__label">Image (optional)</span>
      {current ? (
        <div className="image-field__preview">
          <img src={current.url} alt="" />
          <span className="image-field__name" title={current.name}>{uploading ? 'Uploading…' : current.name}</span>
          <label className="image-field__action" aria-disabled={disabled || undefined} title="Replace image">
            {input}
            <RefreshCw aria-hidden="true" size={16} />
            <span className="visually-hidden">Replace image</span>
          </label>
          <button type="button" className="image-field__action" disabled={disabled} onClick={onRemove} title="Remove image">
            <Trash2 aria-hidden="true" size={16} />
            <span className="visually-hidden">Remove image</span>
          </button>
        </div>
      ) : (
        <label
          className="image-field__drop"
          data-dragging={dragging || undefined}
          aria-disabled={disabled || undefined}
          onDragOver={(e) => {
            e.preventDefault()
            setDragging(true)
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault()
            setDragging(false)
            if (!disabled) take(e.dataTransfer.files[0])
          }}
        >
          {input}
          <ImagePlus aria-hidden="true" size={22} />
          <span className="image-field__drop-title">{uploading ? 'Uploading…' : 'Add an image'}</span>
          <span className="image-field__drop-hint">Click or drop a JPEG, PNG or WebP, up to 2 MB</span>
        </label>
      )}
      {problem && <p className="user-form__error" role="alert">{problem}</p>}
    </div>
  )
}
