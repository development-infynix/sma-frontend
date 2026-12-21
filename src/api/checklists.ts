import { requestData } from './session'

export type DayStatus = 'not_started' | 'in_progress' | 'submitted' | 'missed' | 'exempt'

export type DaySummary = {
  salonId: string
  salonName: string
  date: string
  status: DayStatus
  managerName: string | null
  submittedAt: string | null
  done: number
  total: number
  /** Where a submitted day is in its approvals: cluster manager, then admin; or rejected (final). */
  approval: 'waiting_cluster' | 'waiting_admin' | 'approved' | 'rejected' | 'expired' | null
  /** Deadlines in force (India time, HH:MM): ticking and submitting, then approving; null: none. */
  submitBy: string | null
  approveBy: string | null
  /** False until the day's checklists close: approving opens then. */
  approvalOpen: boolean
  /** False when the salon has no cluster manager: admin approves alone. */
  needsCluster: boolean
  /** False when the cluster manager's approval is final (admin approval off in the config). */
  needsAdmin: boolean
  clusterApprovedAt: string | null
  clusterApprovedBy: string | null
  adminApprovedAt: string | null
  adminApprovedBy: string | null
  /** Rejected by whoever's turn it was to approve: final, no points. */
  rejectedAt: string | null
  rejectedBy: string | null
  rejectionNote: string | null
}

export type DayItem = { id: string; text: string; checked: boolean; points: number | null }
export type DayList = {
  id: string
  name: string
  /** Set once its manager submitted the list; it is then locked. */
  submittedAt: string | null
  submittedByName: string | null
  /** Its items' points added up: what each of the salon's staff and its manager earn once the day is finally approved; null: none. */
  points: number | null
  items: DayItem[]
}
export type Day = DaySummary & {
  submittedByName: string | null
  /** Ticking and submitting is over for this day (past day, or after the deadline). */
  fillClosed: boolean
  lists: DayList[]
  /** A rejected day's photos, each a short-lived link. */
  rejectionPhotos: Array<{ url: string; name: string }>
}

/**
 * `points`: the sum of its items' (null when none has any), earned per approved day by each of the
 * salon's staff and its manager. An item's points are optional.
 */
export type Checklist = { id: string; name: string; points: number | null; items: Array<{ id: string; text: string; points: number | null }> }

const json = (method: string, body: unknown = {}) => ({ method, body: JSON.stringify(body) })

/** GET /records?limit: about `limit` cards a page, newest first; `before` continues it. */
export function listDayPage(query: { salonIds?: string[]; limit?: number; before?: string } = {}): Promise<{
  items: DaySummary[]
  nextBefore: string | null
}> {
  const params = new URLSearchParams({ limit: String(query.limit ?? DAY_PAGE_CARDS) })
  if (query.salonIds?.length) params.set('salonIds', query.salonIds.join(','))
  if (query.before) params.set('before', query.before)
  return requestData(`/records?${params.toString()}`)
}

/** Cards per page: 7 salons × 14 days = 98. */
export const DAY_PAGE_CARDS = 100

export function getDay(salonId: string, date: string): Promise<Day> {
  return requestData<Day>(`/records/${salonId}/${date}`)
}

export function tickItem(salonId: string, date: string, itemId: string, checked: boolean): Promise<Day> {
  return requestData<Day>(`/records/${salonId}/${date}/items/${itemId}`, json('PATCH', { checked }))
}

/** Checklist config: deadlines (India time, null for no limit) and weekdays off (0 Sunday … 6 Saturday). */
export type Deadlines = {
  submitBy: string | null
  approveBy: string | null
  exemptDays: number[]
  /** Admin approves after the cluster manager; off: the cluster manager's approval is final. */
  adminApproval: boolean
  /** Off: cluster managers only view, and admin approves alone. */
  clusterApproval: boolean
}

export function getDeadlines(): Promise<Deadlines> {
  return requestData<Deadlines>('/checklists/config')
}

/** Admin: the whole config at once. */
export function saveDeadlines(deadlines: Deadlines): Promise<Deadlines> {
  return requestData<Deadlines>('/checklists/config', json('PUT', deadlines))
}

/** The cluster manager (first) or admin (after) approves a submitted day. */
export function approveDay(salonId: string, date: string): Promise<Day> {
  return requestData<Day>(`/records/${salonId}/${date}/approve`, json('POST'))
}

/** Rejects a submitted day at the caller's turn: why, and photos uploaded first (`uploadRejectionPhoto`). */
export function rejectDay(salonId: string, date: string, note: string, photos: string[] = []): Promise<Day> {
  return requestData<Day>(`/records/${salonId}/${date}/reject`, json('POST', { note, photos }))
}

/** A rejection photo (JPEG, PNG or WebP, at most 10 MB); returns its key for `rejectDay`. */
export function uploadRejectionPhoto(file: File): Promise<{ key: string; name: string }> {
  const form = new FormData()
  form.append('file', file)
  return requestData('/records/files', { method: 'POST', body: form })
}

/** One list's Save: several ticks together. */
export function tickItems(salonId: string, date: string, items: Array<{ id: string; checked: boolean }>): Promise<Day> {
  return requestData<Day>(`/records/${salonId}/${date}/items`, json('PATCH', { items }))
}

/** Submits one list, saving its ticks first; the last list submits the day. */
export function submitList(
  salonId: string,
  date: string,
  listId: string,
  items: Array<{ id: string; checked: boolean }> = [],
): Promise<Day> {
  return requestData<Day>(`/records/${salonId}/${date}/lists/${listId}/submit`, json('POST', { items }))
}

export function listChecklists(): Promise<Checklist[]> {
  return requestData<Checklist[]>('/checklists')
}

/**
 * Admin: one checklist as it should be (no id: a new one), all or nothing; returns every list.
 * `removed` holds the ids of the items taken out; 409 when someone else changed its items meanwhile.
 */
export function saveChecklist(list: {
  id?: string
  name: string
  items: Array<{ id?: string; text: string; points: number | null }>
  removed: string[]
}): Promise<Checklist[]> {
  return requestData<Checklist[]>('/checklists', json('PUT', list))
}

/** An item as the New checklist drawer sends it: its text, and its points (null: none). */
export type NewChecklistItem = { text: string; points: number | null }

/** Admin list edits; each returns every list as saved. */
export const editChecklists = {
  createList: (name: string, items: NewChecklistItem[]) => requestData<Checklist[]>('/checklists', json('POST', { name, items })),
  setItemPoints: (itemId: string, points: number | null) =>
    requestData<Checklist[]>(`/checklists/items/${itemId}/points`, json('PUT', { points })),
  renameList: (id: string, name: string) => requestData<Checklist[]>(`/checklists/${id}`, json('PATCH', { name })),
  deleteList: (id: string) => requestData<Checklist[]>(`/checklists/${id}`, json('DELETE')),
  orderLists: (ids: string[]) => requestData<Checklist[]>('/checklists/order', json('PUT', { ids })),
  addItem: (listId: string, text: string) => requestData<Checklist[]>(`/checklists/${listId}/items`, json('POST', { text })),
  renameItem: (id: string, text: string) => requestData<Checklist[]>(`/checklists/items/${id}`, json('PATCH', { text })),
  deleteItem: (id: string) => requestData<Checklist[]>(`/checklists/items/${id}`, json('DELETE')),
  orderItems: (listId: string, ids: string[]) => requestData<Checklist[]>(`/checklists/${listId}/order`, json('PUT', { ids })),
}
