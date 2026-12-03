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
export type Day = DaySummary & {
  submittedByName: string | null
  lists: Array<{ id: string; name: string; items: DayItem[] }>
}

export type Checklist = { id: string; name: string; items: Array<{ id: string; text: string }> }

const json = (method: string, body: unknown = {}) => ({ method, body: JSON.stringify(body) })

/** GET /records: salon days in scope, newest first; one month per page. */
export function listDays(query: { salonIds?: string[]; month?: string; from?: string; to?: string } = {}): Promise<DaySummary[]> {
  const params = new URLSearchParams()
  if (query.month) params.set('month', query.month)
  if (query.salonIds?.length) params.set('salonIds', query.salonIds.join(','))
  if (query.from) params.set('from', query.from)
  if (query.to) params.set('to', query.to)
  const search = params.toString()
  return requestData<DaySummary[]>(`/records${search ? `?${search}` : ''}`)
}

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

export function submitDay(salonId: string, date: string): Promise<Day> {
  return requestData<Day>(`/records/${salonId}/${date}/submit`, json('POST'))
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
