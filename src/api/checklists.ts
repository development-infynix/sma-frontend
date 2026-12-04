import { requestData } from './session'

export type DayStatus = 'not_started' | 'in_progress' | 'submitted' | 'missed'

export type DaySummary = {
  salonId: string
  salonName: string
  date: string
  status: DayStatus
  managerName: string | null
  submittedAt: string | null
  done: number
  total: number
}

export type DayItem = { id: string; text: string; checked: boolean }
export type DayList = {
  id: string
  name: string
  /** Set once its manager submitted the list; it is then locked. */
  submittedAt: string | null
  submittedByName: string | null
  items: DayItem[]
}
export type Day = DaySummary & {
  submittedByName: string | null
  lists: DayList[]
}

export type Checklist = { id: string; name: string; items: Array<{ id: string; text: string }> }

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

/** Admin list edits; each returns every list as saved. */
export const editChecklists = {
  createList: (name: string, items: string[]) => requestData<Checklist[]>('/checklists', json('POST', { name, items })),
  renameList: (id: string, name: string) => requestData<Checklist[]>(`/checklists/${id}`, json('PATCH', { name })),
  deleteList: (id: string) => requestData<Checklist[]>(`/checklists/${id}`, json('DELETE')),
  orderLists: (ids: string[]) => requestData<Checklist[]>('/checklists/order', json('PUT', { ids })),
  addItem: (listId: string, text: string) => requestData<Checklist[]>(`/checklists/${listId}/items`, json('POST', { text })),
  renameItem: (id: string, text: string) => requestData<Checklist[]>(`/checklists/items/${id}`, json('PATCH', { text })),
  deleteItem: (id: string) => requestData<Checklist[]>(`/checklists/items/${id}`, json('DELETE')),
  orderItems: (listId: string, ids: string[]) => requestData<Checklist[]>(`/checklists/${listId}/order`, json('PUT', { ids })),
}
