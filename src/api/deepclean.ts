import { requestData } from './session'

/** redo: sent back to the salon manager; submitted: waiting for approval. */
export type DeepCleanStatus = 'upcoming' | 'due' | 'overdue' | 'redo' | 'submitted' | 'approved'

export type DeepCleanSummary = {
  id: string
  salonId: string
  salonName: string
  date: string
  status: DeepCleanStatus
  /** Whose approval it waits for; null: not waiting. */
  waitingFor: 'cluster' | 'admin' | null
  /** What each person earns (once approved: what was given); null: none. */
  points: number | null
  done: number
  total: number
  createdBy: string
  completedAt: string | null
  completedBy: string | null
  /** Sent for approval after its date. */
  late: boolean
  /** False: admin approves alone. */
  needsCluster: boolean
  /** False: the cluster manager's approval is final. */
  needsAdmin: boolean
  clusterApprovedAt: string | null
  clusterApprovedBy: string | null
  adminApprovedAt: string | null
  adminApprovedBy: string | null
  redoNote: string | null
  redoBy: string | null
  canDelete: boolean
}

export type DeepClean = DeepCleanSummary & {
  notes: string
  /** A before and an after photo are needed to submit. */
  photosRequired: boolean
  /** What the photos still need before a submit, in words; null: nothing. */
  photosNeeded: string | null
  items: Array<{ id: string; text: string; checked: boolean }>
  /** In the order they were added; short-lived links. */
  photos: PhotoPair[]
}
type PhotoLink = { url: string; name: string }
export type PhotoPair = { pair: number; before: PhotoLink | null; after: PhotoLink | null }
export type PhotoSide = 'before' | 'after'

export type DeepCleanSettings = {
  /** Off: the cluster manager's approval is final. */
  adminApproval: boolean
  /** Off: cluster managers only view, and admin approves alone. */
  clusterApproval: boolean
  photosRequired: boolean
}

const json = (method: string, body: unknown = {}) => ({ method, body: JSON.stringify(body) })

export type DeepCleanView = 'open' | 'done' | 'all'

/** Open: all not approved yet, soonest first; done (approved) and all: newest first, a page at a time. */
export function listDeepCleans(view: DeepCleanView, page = 1): Promise<{ items: DeepCleanSummary[]; hasMore: boolean }> {
  return requestData(`/deepclean?view=${view}&page=${page}`)
}

export function getDeepClean(id: string): Promise<DeepClean> {
  return requestData<DeepClean>(`/deepclean/${id}`)
}

/** Admin. */
export function getDeepCleanSettings(): Promise<DeepCleanSettings> {
  return requestData<DeepCleanSettings>('/deepclean/settings')
}

/** Admin. */
export function saveDeepCleanSettings(settings: DeepCleanSettings): Promise<DeepCleanSettings> {
  return requestData<DeepCleanSettings>('/deepclean/settings', json('PUT', settings))
}

/** Admin and cluster managers: one for each salon; `points` null uses the default ones. `items`: what to tick. */
export function createDeepCleans(input: { salonIds: string[]; date: string; points: number | null; items: string[] }): Promise<DeepCleanSummary[]> {
  return requestData<DeepCleanSummary[]>('/deepclean', json('POST', input))
}

export function deleteDeepClean(id: string): Promise<{ id: string }> {
  return requestData(`/deepclean/${id}`, { method: 'DELETE' })
}

export function tickDeepClean(id: string, items: Array<{ id: string; checked: boolean }>): Promise<DeepClean> {
  return requestData<DeepClean>(`/deepclean/${id}/items`, json('PATCH', { items }))
}

/** JPEG, PNG or WebP, at most 10 MB; a new one replaces it, and a new pair number starts a pair. */
export function uploadDeepCleanPhoto(id: string, pair: number, side: PhotoSide, file: File): Promise<DeepClean> {
  const form = new FormData()
  form.append('file', file)
  return requestData<DeepClean>(`/deepclean/${id}/photos/${pair}/${side}`, { method: 'POST', body: form })
}

/** Both photos of a pair. */
export function removeDeepCleanPair(id: string, pair: number): Promise<DeepClean> {
  return requestData<DeepClean>(`/deepclean/${id}/photos/${pair}`, { method: 'DELETE' })
}

export function submitDeepClean(id: string, notes: string): Promise<DeepClean> {
  return requestData<DeepClean>(`/deepclean/${id}/submit`, json('POST', { notes }))
}

export function approveDeepClean(id: string): Promise<DeepClean> {
  return requestData<DeepClean>(`/deepclean/${id}/approve`, json('POST'))
}

export function redoDeepClean(id: string, note: string): Promise<DeepClean> {
  return requestData<DeepClean>(`/deepclean/${id}/redo`, json('POST', { note }))
}
