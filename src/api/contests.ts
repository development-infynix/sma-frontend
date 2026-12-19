import { requestData, type Role } from './session'

/** product: salon managers and staff take part; service: staff only. */
export type ContestKind = 'product' | 'service'
export type ContestStatus = 'upcoming' | 'live' | 'finished' | 'ended'
export type EntryStatus = 'pending' | 'verified' | 'rejected'

/** How many of the tasks one person has completed. */
export type Progress = {
  /** Tasks in the contest. */
  total: number
  /** Waiting and verified together. */
  count: number
  verified: number
  pending: number
  /** Every task verified: the points are theirs. */
  reached: boolean
}

type Link = { url: string; name: string }
export type ContestTask = {
  id: string
  /** The product or service. */
  title: string
  /** For each person. */
  targetQty: number
  image: Link | null
  /** The reader's own work on it; null: none yet. */
  mine: EntryStatus | null
}

export type ContestSummary = {
  id: string
  title: string
  kind: ContestKind
  tasks: ContestTask[]
  startDate: string
  endDate: string
  /** HH:MM, India time. */
  startTime: string
  endTime: string
  /** Until when people can join. */
  joinBy: string
  joinTime: string
  description: string
  status: ContestStatus
  /** What completing every task gives now; null: nothing. */
  points: number | null
  /** Its own (0 for none); null: the default. */
  ownPoints: number | null
  /** None: every salon. */
  salonIds: string[]
  salonNames: string[]
  createdBy: string
  canManage: boolean
  /** Not checked yet: at the reader's salons, or their own. */
  waiting: number
  /** How many have joined. */
  joined: number
  /** The reader; null: never joined, or left. */
  me: 'joined' | 'removed' | null
  canJoin: boolean
  canLeave: boolean
  /** The reader's own count now; null: they have not joined. */
  mine: Progress | null
}

export type ContestPerson = { userId: string; name: string; role: Role; salonId: string; salonName: string }
export type ContestParticipant = ContestPerson & { progress: Progress; earned: number | null }
export type ContestEntry = {
  id: string
  userId: string
  userName: string
  salonName: string
  taskId: string
  taskTitle: string
  date: string
  note: string
  status: EntryStatus
  verifiedBy: string | null
  verifiedAt: string | null
  /** `image`: it can be shown as a picture. */
  files: Array<Link & { image: boolean }>
  canDelete: boolean
}
export type Contest = ContestSummary & {
  participants: ContestParticipant[]
  /** Those the host removed; only for whoever manages it. */
  removed: ContestPerson[]
  /** Waiting ones first, then newest. */
  entries: ContestEntry[]
  /** What the reader may send in now. */
  submit: { open: boolean; proofRequired: boolean }
}

export type ContestInput = {
  title: string
  kind: ContestKind
  /** `id`: one already in it. */
  tasks: Array<{ id?: string; title: string; targetQty: number }>
  startDate: string
  endDate: string
  startTime: string
  endTime: string
  joinBy: string
  joinTime: string
  points: number | null
  description: string
  salonIds: string[]
}

/** `clusterHost`, `managersHost`: they may create contests for their salons. */
export type ContestSettings = { clusterHost: boolean; managersHost: boolean; proofRequired: boolean }
/** The reader's own month. */
export type MyContests = { month: string; points: number; hits: number; waiting: number }
export type ContestView = 'live' | 'all' | 'ended'

const json = (method: string, body: unknown = {}) => ({ method, body: JSON.stringify(body) })

export type ContestList = { items: ContestSummary[]; hasMore: boolean; canCreate: boolean }

/** live: running or still to come, soonest first; all, and ended (over, or ended early): newest first, a page at a time. */
export function listContests(view: ContestView, page = 1): Promise<ContestList> {
  return requestData(`/contests?view=${view}&page=${page}`)
}

export function getContest(id: string): Promise<Contest> {
  return requestData<Contest>(`/contests/${id}`)
}

/** Shown to staff. */
export function getMyContests(): Promise<MyContests> {
  return requestData<MyContests>('/contests/mine')
}

/** Admin. */
export function getContestSettings(): Promise<ContestSettings> {
  return requestData<ContestSettings>('/contests/settings')
}

/** Admin. */
export function saveContestSettings(settings: ContestSettings): Promise<ContestSettings> {
  return requestData<ContestSettings>('/contests/settings', json('PUT', settings))
}

/** A new one without `id`, else the whole of an edited one. */
export function saveContest(input: ContestInput, id?: string): Promise<Contest> {
  return id ? requestData<Contest>(`/contests/${id}`, json('PATCH', input)) : requestData<Contest>('/contests', json('POST', input))
}

/** A task's product image, in place of any before it: JPEG, PNG or WebP, at most 10 MB. */
export function saveTaskImage(id: string, taskId: string, file: File): Promise<Contest> {
  const form = new FormData()
  form.append('file', file)
  return requestData<Contest>(`/contests/${id}/tasks/${taskId}/image`, { method: 'POST', body: form })
}

export function removeTaskImage(id: string, taskId: string): Promise<Contest> {
  return requestData<Contest>(`/contests/${id}/tasks/${taskId}/image`, { method: 'DELETE' })
}

export function joinContest(id: string): Promise<Contest> {
  return requestData<Contest>(`/contests/${id}/join`, json('POST'))
}

/** Until the reader submits work. */
export function leaveContest(id: string): Promise<Contest> {
  return requestData<Contest>(`/contests/${id}/join`, { method: 'DELETE' })
}

/** Whoever manages it. */
export function removeParticipant(id: string, userId: string): Promise<Contest> {
  return requestData<Contest>(`/contests/${id}/participants/${userId}`, { method: 'DELETE' })
}

/** Someone who was removed. */
export function addParticipantBack(id: string, userId: string): Promise<Contest> {
  return requestData<Contest>(`/contests/${id}/participants/${userId}`, json('POST'))
}

export function endContest(id: string): Promise<Contest> {
  return requestData<Contest>(`/contests/${id}/end`, json('POST'))
}

export function deleteContest(id: string): Promise<{ id: string }> {
  return requestData(`/contests/${id}`, { method: 'DELETE' })
}

/** A completed task. Up to 3 files: images, PDF, Excel, CSV or Word, at most 10 MB each. */
export function submitTask(id: string, taskId: string, work: { note: string; files: File[] }): Promise<Contest> {
  const form = new FormData()
  form.append('note', work.note)
  for (const file of work.files) form.append('file', file)
  return requestData<Contest>(`/contests/${id}/tasks/${taskId}/entries`, { method: 'POST', body: form })
}

export function deleteEntry(id: string): Promise<Contest> {
  return requestData<Contest>(`/contests/entries/${id}`, { method: 'DELETE' })
}

export function decideEntry(id: string, decision: 'verified' | 'rejected'): Promise<Contest> {
  return requestData<Contest>(`/contests/entries/${id}/verify`, json('PATCH', { decision }))
}

export function verifyAllEntries(id: string): Promise<{ changed: number }> {
  return requestData(`/contests/${id}/verify-all`, json('POST'))
}
