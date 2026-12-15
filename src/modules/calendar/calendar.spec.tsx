import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { CalendarEvent } from '@/api/calendar'
import { ApiError, type Actor, type SalonSummary } from '@/api/session'
import { addDays, todayInKolkata } from '@/lib/dates'
import { CalendarPage } from './calendar-page'
import { eventDays, eventLabel, historyLabel, monthRange, statusLabel, toLocalInput } from './labels'

const api = vi.hoisted(() => ({
  listEvents: vi.fn(),
  getEvent: vi.fn(),
  eventAction: vi.fn(),
  eventHistory: vi.fn(),
  calendarPeople: vi.fn(),
  createEvent: vi.fn(),
  deleteEvent: vi.fn(),
  updateEvent: vi.fn(),
}))
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn(), warning: vi.fn() }))
vi.mock('@/lib/toast', () => ({ toast }))
vi.mock('@/api/calendar', async (importOriginal) => ({ ...await importOriginal<typeof import('@/api/calendar')>(), ...api }))

const today = todayInKolkata()
const month = today.slice(0, 7)
const noon = `${today}T12:00:00+05:30`

function task(overrides: Partial<CalendarEvent> = {}): CalendarEvent {
  return {
    id: 'e1',
    type: 'task',
    title: 'Restock shelves',
    description: null,
    status: 'assigned',
    startsAt: `${today}T03:00:00.000Z`,
    endsAt: new Date(noon).toISOString(),
    createdBy: { id: 'm1', name: 'Anjali', role: 'manager' },
    assignee: { id: 'st1', name: 'Nisha', role: 'staff' },
    salon: { id: 's1', name: 'Edappally' },
    priority: 'normal',
    rejectCount: 0,
    hold: null,
    cancelReason: null,
    remarks: null,
    extension: null,
    phase: null,
    kind: null,
    location: null,
    members: null,
    group: null,
    audience: null,
    image: null,
    createdAt: `${today}T03:00:00.000Z`,
    updatedAt: `${today}T03:00:00.000Z`,
    permissions: { canEdit: false, canDelete: false, actions: [{ action: 'start', label: 'Start', fields: {} }] },
    ...overrides,
  }
}

const staff: Actor = { id: 'st1', name: 'Nisha', role: 'staff', salonIds: ['s1'], clusterSalonIds: [], menus: ['calendar'] }
const manager: Actor = { id: 'm1', name: 'Anjali', role: 'manager', salonIds: ['s1'], clusterSalonIds: [], menus: ['calendar'] }
const salons = [{ id: 's1', name: 'Edappally' }, { id: 's2', name: 'Kakkanad' }] as SalonSummary[]

function renderPage(actor: Actor, items: CalendarEvent[]) {
  api.listEvents.mockResolvedValue({ items, truncated: false })
  return render(<CalendarPage actor={actor} salons={salons} initialMonth={month} initial={{ items, truncated: false }} />)
}

beforeEach(() => {
  vi.clearAllMocks()
  api.eventHistory.mockResolvedValue({ items: [], page: 1, hasMore: false })
  api.calendarPeople.mockResolvedValue([])
})

/** Picks a status action from the drawer's dropdown. */
async function choose(user: ReturnType<typeof userEvent.setup>, drawer: HTMLElement, label: string) {
  await user.click(await within(drawer).findByRole('combobox', { name: 'Action' }))
  await user.click(await screen.findByRole('option', { name: label }))
}

describe('calendar labels', () => {
  it('names statuses as the screen shows them', () => {
    expect(statusLabel(task({ rejectCount: 1 }))).toBe('Assigned (2)')
    expect(statusLabel(task({ type: 'meeting', status: 'scheduled', phase: 'live' }))).toBe('Live')
    expect(statusLabel(task({ type: 'announcement', status: 'cancelled' }))).toBe('Cancelled')
  })

  it('names announcements by kind: a notice is Published or Revoked, an event keeps its phase', () => {
    const notice = task({ type: 'announcement', kind: 'notice', status: 'published' })
    expect(eventLabel(notice)).toBe('Notice')
    expect(statusLabel(notice)).toBe('Published')
    expect(statusLabel({ ...notice, status: 'revoked' })).toBe('Revoked')
    const event = task({ type: 'announcement', kind: 'event', status: 'scheduled', phase: 'upcoming' })
    expect(eventLabel(event)).toBe('Event')
    expect(statusLabel(event)).toBe('Upcoming')
  })

  it('places a task on its deadline day and an announcement on every day it spans', () => {
    expect(eventDays(task())).toEqual([today])
    const announcement = task({ type: 'announcement', startsAt: '2026-12-09T18:30:00.000Z', endsAt: '2026-12-12T18:29:59.000Z' })
    expect(eventDays(announcement)).toEqual(['2026-12-10', '2026-12-11', '2026-12-12'])
  })

  it('reads moments in India time and months by their last day', () => {
    expect(toLocalInput('2026-12-12T12:30:00.000Z')).toBe('2026-12-12T18:00')
    expect(monthRange('2027-02')).toEqual({ from: '2027-02-01', to: '2027-02-28' })
  })

  it('writes History lines from the entry meta', () => {
    const entry = { id: '1', action: 'reassign', fromStatus: 'failed', toStatus: 'assigned', note: null, createdAt: noon, actor: null,
      meta: { fromAssigneeName: 'Nisha', toAssigneeName: 'Rahul' } }
    expect(historyLabel(entry, 'task')).toBe('Reassigned from Nisha to Rahul')
    expect(historyLabel({ ...entry, action: 'failed', meta: {} }, 'task')).toBe('Failed: deadline passed')
  })
})

describe('CalendarPage', () => {
  it("lists today's events and offers staff only a new task", async () => {
    renderPage(staff, [task()])
    expect(screen.getAllByText('Restock shelves').length).toBeGreaterThan(0)
    expect(screen.getAllByRole('button', { name: 'New task' }).length).toBe(2)
    expect(screen.queryAllByRole('button', { name: 'New' })).toEqual([])
  })

  it('offers managers task, meeting and announcement', async () => {
    const user = userEvent.setup()
    renderPage(manager, [])
    await user.click(screen.getAllByRole('button', { name: 'New' })[0]!)
    for (const name of ['Task', 'Meeting', 'Announcement']) expect(await screen.findByRole('menuitem', { name })).toBeTruthy()
  })

  it('on a phone, tapping the day already chosen (today) opens its schedule', async () => {
    const user = userEvent.setup()
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('max-width'), media: query, addEventListener() {}, removeEventListener() {} }))
    try {
      renderPage(staff, [task()])
      const cell = screen.getByRole('gridcell', { name: new RegExp(', today') })
      await user.click(cell)
      const drawer = await screen.findByRole('dialog')
      expect(within(drawer).getByText('Events')).toBeTruthy()
      expect(within(drawer).getByText('Restock shelves')).toBeTruthy()
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('loads the next month with the arrows, and Refresh loads again', async () => {
    const user = userEvent.setup()
    renderPage(staff, [task()])
    expect(api.listEvents).not.toHaveBeenCalled()
    await user.click(screen.getAllByRole('button', { name: 'Next month' })[0]!)
    const next = addDays(monthRange(month).to, 1).slice(0, 7)
    await waitFor(() => expect(api.listEvents).toHaveBeenLastCalledWith(monthRange(next)))
    await user.click(screen.getAllByRole('button', { name: 'Refresh' })[0]!)
    await waitFor(() => expect(api.listEvents).toHaveBeenCalledTimes(2))
  })

  it('shows only the actions the server allows, and runs one with the status shown', async () => {
    const user = userEvent.setup()
    const event = task()
    api.getEvent.mockResolvedValue(event)
    api.eventAction.mockResolvedValue(task({ status: 'in_progress', permissions: { canEdit: false, canDelete: false, actions: [] } }))
    renderPage(staff, [event])
    await user.click(screen.getAllByRole('button', { name: /Restock shelves/ })[0]!)
    const drawer = await screen.findByRole('dialog')
    await choose(user, drawer, 'Start')
    expect(api.eventAction).not.toHaveBeenCalled()
    await user.click(within(drawer).getByRole('button', { name: 'Start' }))
    expect(api.eventAction).toHaveBeenCalledWith('e1', { action: 'start', from: 'assigned' })
    expect(await within(drawer).findByText('In progress')).toBeTruthy()
    expect(within(drawer).queryByRole('combobox', { name: 'Action' })).toBeNull()
  })

  it('asks for a required field before sending, and sends it', async () => {
    const user = userEvent.setup()
    const event = task({
      status: 'on_review',
      permissions: { canEdit: false, canDelete: false, actions: [{ action: 'reject', label: 'Reject', fields: { note: 'required' } }] },
    })
    api.getEvent.mockResolvedValue(event)
    api.eventAction.mockResolvedValue(task({ rejectCount: 1, permissions: { canEdit: false, canDelete: false, actions: [] } }))
    renderPage(manager, [event])
    await user.click(screen.getAllByRole('button', { name: /Restock shelves/ })[0]!)
    const drawer = await screen.findByRole('dialog')
    await choose(user, drawer, 'Reject')
    await user.click(within(drawer).getByRole('button', { name: 'Reject' }))
    expect(within(drawer).getByRole('alert').textContent).toContain('Note is needed.')
    expect(api.eventAction).not.toHaveBeenCalled()
    await user.type(within(drawer).getByLabelText('Note'), 'Shelf two is still empty')
    await user.click(within(drawer).getByRole('button', { name: 'Reject' }))
    expect(api.eventAction).toHaveBeenCalledWith('e1', { action: 'reject', from: 'on_review', note: 'Shelf two is still empty' })
  })

  it('keeps Edit and Delete in the drawer foot, apart from the status dropdown', async () => {
    const user = userEvent.setup()
    const event = task({ permissions: { canEdit: true, canDelete: true, actions: [{ action: 'cancel', label: 'Cancel task', fields: { reason: 'optional' } }] } })
    api.getEvent.mockResolvedValue(event)
    renderPage(manager, [event])
    await user.click(screen.getAllByRole('button', { name: /Restock shelves/ })[0]!)
    const drawer = await screen.findByRole('dialog')
    const foot = (await within(drawer).findByRole('button', { name: 'Edit' })).closest('.user-drawer__foot') as HTMLElement
    expect(within(foot).getByRole('button', { name: 'Delete' })).toBeTruthy()
    expect(within(drawer).queryByRole('button', { name: 'Cancel task' })).toBeNull()
    await choose(user, drawer, 'Cancel task')
    expect(within(drawer).getByLabelText('Reason (optional)')).toBeTruthy()
  })

  it('on a 409 shows the event as it now stands', async () => {
    const user = userEvent.setup()
    const event = task()
    const moved = task({ status: 'cancelled', permissions: { canEdit: false, canDelete: false, actions: [] } })
    api.getEvent.mockResolvedValue(event)
    api.eventAction.mockRejectedValue(new ApiError('This task moved on.', 409, 'CONFLICT', { event: moved }))
    renderPage(staff, [event])
    await user.click(screen.getAllByRole('button', { name: /Restock shelves/ })[0]!)
    const drawer = await screen.findByRole('dialog')
    await choose(user, drawer, 'Start')
    await user.click(within(drawer).getByRole('button', { name: 'Start' }))
    expect(toast.error).toHaveBeenCalledWith('It changed meanwhile: now cancelled.')
    expect(await within(drawer).findByText('Cancelled')).toBeTruthy()
  })

  it('publishes a notice from the Notice tab, with no dates; the Event tab asks for them', async () => {
    const user = userEvent.setup()
    api.createEvent.mockResolvedValue(task({ type: 'announcement', kind: 'notice', status: 'published', title: 'Uniform rule' }))
    renderPage(manager, [])
    await user.click(screen.getAllByRole('button', { name: 'New' })[0]!)
    await user.click(await screen.findByRole('menuitem', { name: 'Announcement' }))
    const drawer = await screen.findByRole('dialog')
    expect(within(drawer).getByRole('tab', { name: 'Notice' }).getAttribute('aria-selected')).toBe('true')
    expect(within(drawer).queryByLabelText('From')).toBeNull()
    await user.click(within(drawer).getByRole('tab', { name: 'Event' }))
    expect(within(drawer).getByLabelText('From')).toBeTruthy()
    await user.click(within(drawer).getByRole('tab', { name: 'Notice' }))
    await user.type(within(drawer).getByLabelText('Title'), 'Uniform rule')
    await user.type(within(drawer).getByLabelText('Message'), 'Black aprons from today.')
    await user.click(within(drawer).getByRole('button', { name: 'Publish notice' }))
    expect(api.createEvent).toHaveBeenCalledWith({
      type: 'announcement', kind: 'notice', title: 'Uniform rule', description: 'Black aprons from today.', audienceSalonIds: ['s1'],
    })
  })

  it('creates a task and shows it on its day', async () => {
    const user = userEvent.setup()
    api.calendarPeople.mockResolvedValue([{ id: 'st1', name: 'Nisha', role: 'staff', salonName: 'Edappally' }])
    api.createEvent.mockResolvedValue(task({ title: 'Clean the dryers' }))
    renderPage(manager, [])
    await user.click(screen.getAllByRole('button', { name: 'New' })[0]!)
    await user.click(await screen.findByRole('menuitem', { name: 'Task' }))
    const drawer = await screen.findByRole('dialog')
    await user.type(within(drawer).getByLabelText('Title'), 'Clean the dryers')
    await user.click(await within(drawer).findByRole('button', { name: /Nisha/ }))
    await user.type(within(drawer).getByLabelText('Deadline (India time)'), `${today}T18:00`)
    await user.click(within(drawer).getByRole('button', { name: 'Assign task' }))
    expect(api.createEvent).toHaveBeenCalledWith({
      type: 'task', title: 'Clean the dryers', assigneeId: 'st1', deadline: `${today}T18:00:00+05:30`, priority: 'normal',
    })
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(screen.getAllByText('Clean the dryers').length).toBeGreaterThan(0)
  })
})

describe('tasks for several people (main UI)', () => {
  it('the event drawer shows the group: its progress and each person', async () => {
    const user = userEvent.setup()
    const group = { id: 'g1', total: 2, done: 1, tasks: [
      { id: 'a', assignee: { id: 'm1', name: 'Anjali' }, status: 'completed' as const, deadline: noon },
      { id: 'b', assignee: { id: 'm2', name: 'Fathima' }, status: 'in_progress' as const, deadline: noon } ] }
    const event = task({ id: 'a', group })
    api.getEvent.mockResolvedValue(event)
    renderPage(manager, [event])
    await user.click(screen.getAllByRole('button', { name: /Restock shelves/ })[0]!)
    const drawer = await screen.findByRole('dialog')
    expect(await within(drawer).findByText('1 of 2 done')).toBeTruthy()
    expect(within(drawer).getByText('Fathima')).toBeTruthy()
    expect(within(drawer).getByText('In progress')).toBeTruthy()
  })
})


describe('a group edit that skipped people (main UI)', () => {
  it('says whom it did not reach', async () => {
    const user = userEvent.setup()
    const mine = task({ permissions: { canEdit: true, canDelete: false, actions: [] } })
    api.getEvent.mockResolvedValue(mine)
    api.updateEvent.mockResolvedValue({ ...mine, title: 'Restock all shelves', skipped: [{ id: 'b', name: 'Fathima', reason: 'on review' }] })
    renderPage(manager, [mine])
    await user.click(screen.getAllByRole('button', { name: /Restock shelves/ })[0]!)
    const drawer = await screen.findByRole('dialog')
    await user.click(await within(drawer).findByRole('button', { name: 'Edit' }))
    const title = within(drawer).getByLabelText('Title')
    await user.clear(title)
    await user.type(title, 'Restock all shelves')
    await user.click(within(drawer).getByRole('button', { name: /^Save/ }))
    await waitFor(() => expect(toast.warning).toHaveBeenCalledWith('Not changed for 1 person', { description: 'Fathima (on review)' }))
  })
})
