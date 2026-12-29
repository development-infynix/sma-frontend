import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { CalendarEvent } from '@/api/calendar'
import { ApiError, type Actor, type SalonSummary } from '@/api/session'
import { todayInKolkata } from '@/lib/dates'
import { CalendarPage } from './calendar-page'
import { eventDays, eventLabel, historyLabel, monthRange, noticeBadgeLabel, statusLabel, toLocalInput } from './labels'

const api = vi.hoisted(() => ({
  listEvents: vi.fn(),
  getEvent: vi.fn(),
  eventAction: vi.fn(),
  eventHistory: vi.fn(),
  calendarPeople: vi.fn(),
  createEvent: vi.fn(),
  deleteEvent: vi.fn(),
  updateEvent: vi.fn(),
  acknowledgeEvent: vi.fn(),
}))
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn(), warning: vi.fn() }))
vi.mock('@/lib/toast', () => ({ toast }))
vi.mock('@/api/calendar', async (importOriginal) => ({ ...await importOriginal<typeof import('@/api/calendar')>(), ...api }))

const today = todayInKolkata()
const noon = `${today}T12:00:00+05:30`

const DUE = '2099-12-15T12:30:00.000Z'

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
    badge: null,
    location: null,
    members: null,
    group: null,
    audience: null,
    image: null,
    acknowledgement: null,
    createdAt: `${today}T03:00:00.000Z`,
    updatedAt: `${today}T03:00:00.000Z`,
    permissions: { canEdit: false, canDelete: false, actions: [{ action: 'start', label: 'Start', fields: {} }] },
    ...overrides,
  }
}

const staff: Actor = { id: 'st1', name: 'Nisha', role: 'staff', salonIds: ['s1'], clusterSalonIds: [], menus: ['calendar'] }
const manager: Actor = { id: 'm1', name: 'Anjali', role: 'manager', salonIds: ['s1'], clusterSalonIds: [], menus: ['calendar'] }
const salons = [{ id: 's1', name: 'Edappally' }, { id: 's2', name: 'Kakkanad' }] as SalonSummary[]

/** The status as the server filters it (the Updates filter's state). */
function shownState(event: CalendarEvent): string {
  if (event.type === 'task' || event.kind === 'notice' || event.status === 'cancelled') return event.status
  return event.phase ?? 'upcoming'
}

/** The server's list, filtered as it would be; `server` can gain items (a new event) before the next load. */
function renderPage(actor: Actor, items: CalendarEvent[], server: CalendarEvent[] = items, section: 'updates' | 'notices' = 'updates') {
  api.listEvents.mockImplementation(async (query: { type?: string; except?: string; state?: string }) => ({
    items: server.filter((e) => (!query.type || e.type === query.type) && e.type !== query.except && (!query.state || shownState(e) === query.state)),
    truncated: false, page: 1, pageSize: 50, total: server.length, totalPages: 1,
  }))
  return render(<CalendarPage section={section} actor={actor} salons={salons} initial={{ items, truncated: false }} />)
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
    expect(statusLabel(task({ type: 'announcement', status: 'cancelled' }))).toBe('Event cancelled')
  })

  it('names announcements by kind: Notice published/revoked, Event with its phase', () => {
    const notice = task({ type: 'announcement', kind: 'notice', status: 'published' })
    expect(eventLabel(notice)).toBe('Notice')
    expect(statusLabel(notice)).toBe('Notice published')
    expect(statusLabel({ ...notice, status: 'revoked' })).toBe('Notice revoked')
    const event = task({ type: 'announcement', kind: 'event', status: 'scheduled', phase: 'upcoming' })
    expect(eventLabel(event)).toBe('Event')
    expect(statusLabel(event)).toBe('Event upcoming')
    expect(statusLabel({ ...event, phase: 'live' })).toBe('Event live')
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
    expect(noticeBadgeLabel('policy-update')).toBe('Policy Update')
    expect(noticeBadgeLabel('offer')).toBe('Offer')
    expect(noticeBadgeLabel(null)).toBe('none')
    expect(historyLabel({ ...entry, action: 'edited', meta: { changes: { badge: ['urgent', 'achievements'] } } }, 'announcement')).toBe('Changed badge Urgent → Achievements')
  })
})

describe('CalendarPage', () => {
  it("lists today's events and offers staff only a new task", async () => {
    renderPage(staff, [task()])
    expect(screen.getAllByText('Restock shelves').length).toBeGreaterThan(0)
    expect(screen.getAllByRole('button', { name: 'New task' }).length).toBe(1)
    expect(screen.queryAllByRole('button', { name: 'New' })).toEqual([])
  })

  it('offers managers task and meeting in Updates; Notices posts notices', async () => {
    const user = userEvent.setup()
    const { unmount } = renderPage(manager, [])
    await user.click(screen.getAllByRole('button', { name: 'New' })[0]!)
    for (const name of ['Task', 'Meeting']) expect(await screen.findByRole('menuitem', { name })).toBeTruthy()
    expect(screen.queryByRole('menuitem', { name: 'Announcement' })).toBeNull()
    await user.keyboard('{Escape}')
    unmount()
    renderPage(manager, [], [], 'notices')
    expect(screen.getByRole('heading', { name: /Notices/ })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Post notice' })).toBeTruthy()
    // Staff read notices but post none.
    renderPage(staff, [], [], 'notices')
    expect(screen.getAllByRole('button', { name: 'Post notice' })).toHaveLength(1)
  })

  it('Filter narrows the list to a type, then to one of its statuses', async () => {
    const user = userEvent.setup()
    renderPage(manager, [
      task(),
      task({ id: 'e2', title: 'Send stock count', status: 'completed' }),
      task({ id: 'e3', type: 'meeting', title: 'Cluster review', status: 'scheduled', phase: 'upcoming' }),
    ])
    const titles = () => [...document.querySelectorAll('.calendar-track__title')].map((node) => node.textContent)
    expect(titles()).toHaveLength(3)
    await user.click(screen.getByRole('button', { name: 'Filter: All' }))
    await user.click(await screen.findByRole('menuitem', { name: /^Tasks/ }))
    await user.click(await screen.findByRole('menuitem', { name: 'Completed' }))
    await waitFor(() => expect(titles()).toEqual(['Send stock count']))
    expect(screen.getByRole('button', { name: 'Filter: Tasks · Completed' })).toBeTruthy()
  })

  it('shows a task for several people as one card with its progress and each person', async () => {
    const user = userEvent.setup()
    const group = {
      id: 'g1', total: 2, done: 1,
      tasks: [
        { id: 'a', assignee: { id: 'm1', name: 'Anjali' }, status: 'completed' as const, deadline: DUE },
        { id: 'b', assignee: { id: 'm2', name: 'Fathima' }, status: 'in_progress' as const, deadline: DUE },
      ],
    }
    // The server sends a group once: its latest-changed task.
    renderPage(manager, [
      task({ id: 'a', title: 'Send stock count', status: 'completed', assignee: { id: 'm1', name: 'Anjali', role: 'manager' }, group }),
    ])
    expect(document.querySelectorAll('.calendar-track__title')).toHaveLength(1)
    expect(screen.getByText('1 of 2 done')).toBeTruthy()
    const people = screen.getByRole('list', { name: 'People' })
    expect(within(people).getByText('Anjali')).toBeTruthy()
    expect(within(people).getByText('In progress')).toBeTruthy()
    api.getEvent.mockResolvedValue(task({ id: 'b' }))
    await user.click(within(people).getByRole('button', { name: /Fathima/ }))
    expect(api.getEvent).toHaveBeenCalledWith('b')
  })

  it('a group with different deadlines: the range on the card, and each differing or passed deadline on its person', () => {
    const later = '2099-12-17T12:30:00.000Z'
    const passed = '2020-01-10T12:30:00.000Z'
    const group = { id: 'g1', total: 4, done: 0, tasks: [
      { id: 'a', assignee: { id: 'm1', name: 'Anjali' }, status: 'assigned' as const, deadline: DUE },
      { id: 'b', assignee: { id: 'm2', name: 'Fathima' }, status: 'assigned' as const, deadline: DUE },
      { id: 'c', assignee: { id: 'm7', name: 'Akhil' }, status: 'assigned' as const, deadline: later },
      { id: 'd', assignee: { id: 'm8', name: 'Tinu' }, status: 'failed' as const, deadline: passed } ] }
    renderPage(manager, [task({ id: 'a', group })])
    const card = document.querySelector('.calendar-track--group') as HTMLElement
    expect(within(card).getByText(/^Deadlines /)).toBeTruthy()
    const people = within(card).getByRole('list', { name: 'People' })
    const due = (name: string) => within(people).getByRole('button', { name: new RegExp(name) }).querySelector('.calendar-track__due')
    expect(due('Anjali')).toBeNull()
    expect(due('Akhil')?.textContent).toMatch(/^Due /)
    expect(due('Tinu')?.hasAttribute('data-passed')).toBe(true)
  })

  it('opens a person of a group even when their task is not in the list yet', async () => {
    const user = userEvent.setup()
    const group = { id: 'g1', total: 2, done: 0, tasks: [
      { id: 'a', assignee: { id: 'm1', name: 'Anjali' }, status: 'assigned' as const, deadline: DUE },
      { id: 'b', assignee: { id: 'm7', name: 'Akhil' }, status: 'assigned' as const, deadline: DUE } ] }
    renderPage(manager, [task({ id: 'a', group })])
    api.getEvent.mockResolvedValue(task({ id: 'b', group, title: 'Akhil task' }))
    await user.click(within(screen.getByRole('list', { name: 'People' })).getByRole('button', { name: /Akhil/ }))
    expect(api.getEvent).toHaveBeenCalledWith('b')
  })

  it('after a change to a task of a group, loads the list again (the other tasks changed too)', async () => {
    const user = userEvent.setup()
    const group = { id: 'g1', total: 2, done: 0, tasks: [
      { id: 'a', assignee: { id: 'm1', name: 'Anjali' }, status: 'assigned' as const, deadline: DUE },
      { id: 'b', assignee: { id: 'm2', name: 'Fathima' }, status: 'assigned' as const, deadline: DUE } ] }
    const mine = task({ id: 'a', group, permissions: { canEdit: true, canDelete: false, actions: [] } })
    renderPage(manager, [mine])
    api.getEvent.mockResolvedValue(mine)
    api.updateEvent.mockResolvedValue({ ...mine, title: 'Send the full stock count' })
    expect(api.listEvents).not.toHaveBeenCalled()
    await user.click(within(screen.getByRole('list', { name: 'People' })).getAllByRole('button')[0]!)
    const drawer = await screen.findByRole('dialog')
    await user.click(await within(drawer).findByRole('button', { name: 'Edit' }))
    const title = within(drawer).getByLabelText('Title')
    await user.clear(title)
    await user.type(title, 'Send the full stock count')
    await user.click(within(drawer).getByRole('button', { name: /^Save/ }))
    await waitFor(() => expect(api.listEvents).toHaveBeenCalledWith({ page: 1, except: 'announcement' }))
  })

  it('Refresh loads the list again', async () => {
    const user = userEvent.setup()
    renderPage(staff, [task()])
    expect(api.listEvents).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Refresh' }))
    await waitFor(() => expect(api.listEvents).toHaveBeenLastCalledWith({ page: 1, except: 'announcement' }))
  })

  it('lists the latest change first', () => {
    renderPage(manager, [
      task({ id: 'old', title: 'Older task', updatedAt: '2026-12-01T05:00:00Z' }),
      task({ id: 'new', title: 'Newer task', updatedAt: '2026-12-10T05:00:00Z' }),
    ])
    const titles = [...document.querySelectorAll('.calendar-track__title')].map((node) => node.textContent)
    expect(titles).toEqual(['Newer task', 'Older task'])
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

  it('Notices: those it is for acknowledge it; its poster sees how many have', async () => {
    const user = userEvent.setup()
    const notice = (over: Partial<CalendarEvent>) => task({
      type: 'announcement', kind: 'notice', status: 'published', title: 'Uniform rule', assignee: null, salon: null,
      audience: { all: false, salons: [{ id: 's1', name: 'Edappally' }] }, permissions: { canEdit: false, canDelete: false, actions: [] }, ...over,
    })
    const open = notice({ id: 'n1', acknowledgement: { mine: null, canAcknowledge: true, tracking: null } })
    api.acknowledgeEvent.mockResolvedValue({ ...open, acknowledgement: { mine: '2026-12-16T05:00:00Z', canAcknowledge: false, tracking: null } })
    api.getEvent.mockResolvedValue(open)
    const { unmount } = renderPage(staff, [open], [open], 'notices')
    // Only in the drawer, not on the card.
    expect(screen.queryByRole('button', { name: 'Acknowledge' })).toBeNull()
    await user.click(screen.getAllByRole('button', { name: /Uniform rule/ })[0]!)
    const drawer = within(await screen.findByRole('dialog'))
    await user.click(await drawer.findByRole('button', { name: 'Acknowledge' }))
    expect(api.acknowledgeEvent).toHaveBeenCalledWith('n1')
    expect(await drawer.findByText(/^You acknowledged this/)).toBeTruthy()
    expect(drawer.queryByRole('button', { name: 'Acknowledge' })).toBeNull()
    expect((await screen.findAllByText(/^Acknowledged /)).length).toBeGreaterThan(0)
    unmount()

    const mine = notice({ id: 'n2', createdBy: { id: 'm1', name: 'Anjali', role: 'manager' }, acknowledgement: {
      mine: null, canAcknowledge: false, tracking: { done: 1, total: 3, people: [] },
    } })
    renderPage(manager, [mine], [mine], 'notices')
    expect(screen.getByText('1 of 3 acknowledged')).toBeTruthy()
    expect(screen.queryByRole('button', { name: /^Acknowledge/ })).toBeNull()
  })

  it('Notices on desktop: the latest opens beside the list; another card replaces it, with no drawer', async () => {
    const user = userEvent.setup()
    const real = window.matchMedia
    window.matchMedia = ((query: string) => ({ ...real(query), matches: query === '(min-width: 960px)' })) as typeof window.matchMedia
    try {
      const notice = (over: Partial<CalendarEvent>) => task({ type: 'announcement', kind: 'notice', status: 'published', assignee: null, salon: null, ...over })
      const older = notice({ id: 'n1', title: 'Old rule', updatedAt: '2026-12-01T00:00:00Z' })
      const newer = notice({ id: 'n2', title: 'New rule', updatedAt: '2026-12-10T00:00:00Z' })
      api.getEvent.mockImplementation(async (id: string) => (id === 'n1' ? older : newer))
      renderPage(manager, [older, newer], [older, newer], 'notices')
      const panel = within(screen.getByRole('complementary', { name: 'Notice' }))
      expect(panel.getByRole('heading', { name: 'New rule' })).toBeTruthy()
      expect(screen.getByRole('button', { name: /New rule/, current: true })).toBeTruthy()
      await user.click(screen.getByRole('button', { name: /Old rule/ }))
      expect(panel.getByRole('heading', { name: 'Old rule' })).toBeTruthy()
      expect(screen.queryByRole('dialog')).toBeNull()
    } finally {
      window.matchMedia = real
    }
  })

  it('Tasks & meetings on desktop: the latest opens beside the list too', async () => {
    const user = userEvent.setup()
    const real = window.matchMedia
    window.matchMedia = ((query: string) => ({ ...real(query), matches: query === '(min-width: 960px)' })) as typeof window.matchMedia
    try {
      const first = task({ id: 't1', title: 'Restock shelves', updatedAt: '2026-12-01T00:00:00Z' })
      const second = task({ id: 't2', title: 'Clean mirrors', updatedAt: '2026-12-10T00:00:00Z' })
      api.getEvent.mockImplementation(async (id: string) => (id === 't1' ? first : second))
      renderPage(manager, [first, second])
      const panel = within(screen.getByRole('complementary', { name: 'Task or meeting' }))
      expect(panel.getByRole('heading', { name: 'Clean mirrors' })).toBeTruthy()
      await user.click(screen.getByRole('button', { name: /Restock shelves/ }))
      expect(panel.getByRole('heading', { name: 'Restock shelves' })).toBeTruthy()
      expect(screen.queryByRole('dialog')).toBeNull()
    } finally {
      window.matchMedia = real
    }
  })

  it('publishes a notice from the Notice tab, with no dates; the Event tab asks for them', async () => {
    const user = userEvent.setup()
    api.createEvent.mockResolvedValue(task({ type: 'announcement', kind: 'notice', status: 'published', title: 'Uniform rule' }))
    renderPage(manager, [], [], 'notices')
    await user.click(screen.getByRole('button', { name: 'Post notice' }))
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
    const made = task({ title: 'Clean the dryers' })
    api.createEvent.mockResolvedValue(made)
    // After it is made, page 1 is loaded again: the server has it.
    renderPage(manager, [], [made])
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

describe('Updates: pages, badges and card tools', () => {
  it('pages by 50: Next loads page 2 with the filter kept', async () => {
    const user = userEvent.setup()
    const items = [task()]
    api.listEvents.mockResolvedValue({ items, truncated: false, page: 2, pageSize: 50, total: 51, totalPages: 2 })
    render(<CalendarPage actor={manager} salons={salons} initial={{ items, truncated: false, page: 1, pageSize: 50, total: 51, totalPages: 2 }} />)
    expect(screen.getByText('Page 1 of 2')).toBeTruthy()
    expect(screen.getByText('1–1 of 51')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Next page' }))
    await waitFor(() => expect(api.listEvents).toHaveBeenLastCalledWith({ page: 2, except: 'announcement' }))
    expect(await screen.findByText('Page 2 of 2')).toBeTruthy()
  })

  it('says whose it is, and how near the deadline is', () => {
    const soon = new Date(Date.now() + 3 * 3600_000).toISOString()
    renderPage(manager, [
      task({ id: 'a', title: 'Made by me', endsAt: soon }),
      task({ id: 'b', title: 'Given to me', createdBy: { id: 'c1', name: 'Rahul', role: 'cluster' }, assignee: { id: 'm1', name: 'Anjali', role: 'manager' }, status: 'failed' }),
    ])
    const card = (title: string) => screen.getByRole('button', { name: new RegExp(title) })
    expect(within(card('Made by me')).getByText('Created by you')).toBeTruthy()
    expect(within(card('Made by me')).getByText(/due in 3 h/)).toBeTruthy()
    expect(within(card('Given to me')).getByText('Assigned to you')).toBeTruthy()
    expect(within(card('Given to me')).getByText(/deadline passed/)).toBeTruthy()
    expect(within(card('Given to me')).queryByText(/^For Anjali/)).toBeNull()
  })

  it('Edit on a card opens the form; an edit that skipped people says so', async () => {
    const user = userEvent.setup()
    const mine = task({ permissions: { canEdit: true, canDelete: false, actions: [] } })
    renderPage(manager, [mine])
    api.updateEvent.mockResolvedValue({ ...mine, title: 'Restock all shelves', skipped: [{ id: 'b', name: 'Fathima', reason: 'on review' }] })
    await user.click(screen.getByRole('button', { name: 'Edit task: Restock shelves' }))
    const drawer = await screen.findByRole('dialog')
    const title = within(drawer).getByLabelText('Title')
    await user.clear(title)
    await user.type(title, 'Restock all shelves')
    await user.click(within(drawer).getByRole('button', { name: /^Save/ }))
    await waitFor(() => expect(toast.warning).toHaveBeenCalledWith('Not changed for 1 person', { description: 'Fathima (on review)' }))
  })

  it('an announcement card shows its badge in the corner, with no Edit or Delete button', () => {
    const notice = task({
      type: 'announcement', kind: 'notice', status: 'published', title: 'Uniform rule', badge: 'urgent',
      permissions: { canEdit: true, canDelete: true, actions: [] },
    })
    renderPage(manager, [notice], [notice], 'notices')
    expect(screen.getByText('Urgent')).toBeTruthy()
    expect(screen.getByText('Notice published')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Edit notice: Uniform rule' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Delete notice: Uniform rule' })).toBeNull()
  })
})
