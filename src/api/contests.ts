import { requestData, type Role } from './session'

/** product: salon managers and staff take part; service: staff only. */
export type ContestKind = 'product' | 'service'
export type ContestStatus = 'upcoming' | 'live' | 'on_hold' | 'finished' | 'ended'
export type EntryStatus = 'pending' | 'verified' | 'rejected'

/** How many of the tasks one person has done. */
export type Progress = {
  /** Tasks in the contest. */
  total: number
  /** Done; a rejected one is not, until it is done again. */
  count: number
  /** The whole contest: sent in to be checked, or checked; null: still working on it. */
  state: 'sent' | 'verified' | 'rejected' | null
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
  /** People who submitted the contest and wait to be checked: at the reader's salons, or the reader themselves. */
  waiting: number
  /** The reader checks the work; off for cluster managers when admin switched that off. */
  canCheck: boolean
  /** How many have joined. */
  joined: number
  /** The reader; null: never joined, or left. */
  me: 'joined' | 'removed' | null
  /** Who may join now. */
  contestants: Array<'staff' | 'manager'>
  canJoin: boolean
  canLeave: boolean
  /** The reader's own count now; null: they have not joined. */
  mine: Progress | null
}

export type ContestPerson = { userId: string; name: string; role: Role; salonId: string; salonName: string }
export type ContestParticipant = ContestPerson & {
  progress: Progress
  earned: number | null
  /** Why it was last rejected; only for themselves, the host and whoever checks. */
  reason: string | null
  decidedBy: string | null
  submittedAt: string | null
  /** The reader may verify or reject it now. */
  canCheck: boolean
}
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
  /** The reader may see the leaderboard. */
  board: boolean
  /** In the order of the leaderboard. */
  participants: ContestParticipant[]
  /** Those the host removed; only for whoever manages it. */
  removed: ContestPerson[]
  /** Those of people waiting to be checked first, then newest. */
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
  /** Paused: participants can do nothing until it is resumed. */
  onHold?: boolean
  points: number | null
  description: string
  salonIds: string[]
}

/** `clusterHost`, `managersHost`: they may create contests for their salons; `clusterCheck`: they check the work, else only view; `managersJoin`: product contests only. */
export type ContestSettings = { clusterHost: boolean; managersHost: boolean; clusterCheck: boolean; staffJoin: boolean; managersJoin: boolean; proofRequired: boolean }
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

/** A task done: it moves their progress. Up to 3 files: images, PDF, Excel, CSV or Word, at most 10 MB each. */
export function submitTask(id: string, taskId: string, work: { note: string; files: File[] }): Promise<Contest> {
  const form = new FormData()
  form.append('note', work.note)
  for (const file of work.files) form.append('file', file)
  return requestData<Contest>(`/contests/${id}/tasks/${taskId}/entries`, { method: 'POST', body: form })
}

export function deleteEntry(id: string): Promise<Contest> {
  return requestData<Contest>(`/contests/entries/${id}`, { method: 'DELETE' })
}

/** The whole contest, once every task is done: it goes to be checked. */
export function submitContest(id: string): Promise<Contest> {
  return requestData<Contest>(`/contests/${id}/submit`, json('POST'))
}

/** One person's whole contest. */
export function verifyContest(id: string, userId: string): Promise<Contest> {
  return requestData<Contest>(`/contests/${id}/participants/${userId}/decision`, json('PATCH', { decision: 'verified' }))
}

/** `taskIds`: the ones to do again. */
export function rejectContest(id: string, userId: string, rejection: { reason: string; taskIds: string[] }): Promise<Contest> {
  return requestData<Contest>(`/contests/${id}/participants/${userId}/decision`, json('PATCH', { decision: 'rejected', ...rejection }))
}

export function verifyAll(id: string): Promise<{ changed: number }> {
  return requestData(`/contests/${id}/verify-all`, json('POST'))
}
