import { requestData, type Role } from './session'

/** product: salon managers and staff take part; service: staff only. */
export type ContestKind = 'product' | 'service'
export type ContestStatus = 'upcoming' | 'live' | 'finished' | 'ended'
export type EntryStatus = 'pending' | 'verified' | 'rejected'

/** One person's count towards the target. */
export type Progress = {
  /** Waiting and verified together. */
  count: number
  verified: number
  pending: number
  /** Enough verified: the points are theirs. */
  reached: boolean
}

export type ContestSummary = {
  id: string
  title: string
  kind: ContestKind
  item: string
  /** For each person, over the whole contest. */
  targetQty: number
  startDate: string
  endDate: string
  /** The last day to participate. */
  joinBy: string
  description: string
  /** The product; null: none. */
  image: { url: string; name: string } | null
  status: ContestStatus
  /** What reaching the target gives now; null: nothing. */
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
  date: string
  qty: number
  note: string
  status: EntryStatus
  verifiedBy: string | null
  verifiedAt: string | null
  photos: Array<{ url: string; name: string }>
  canDelete: boolean
}
export type Contest = ContestSummary & {
  participants: ContestParticipant[]
  /** Those the host removed; only for whoever manages it. */
  removed: ContestPerson[]
  /** Waiting ones first, then newest. */
  entries: ContestEntry[]
  /** What the reader may send in now. */
  submit: { open: boolean; days: string[]; photoRequired: boolean; billRequired: boolean }
}

export type ContestInput = {
  title: string
  kind: ContestKind
  item: string
  targetQty: number
  startDate: string
  endDate: string
  joinBy: string
  points: number | null
  description: string
  salonIds: string[]
}

/** `clusterHost`, `managersHost`: they may create contests for their salons. */
export type ContestSettings = { clusterHost: boolean; managersHost: boolean; photoRequired: boolean; billRequired: boolean }
/** The reader's own month. */
export type MyContests = { month: string; points: number; hits: number; waiting: number }
export type ContestView = 'live' | 'all'

const json = (method: string, body: unknown = {}) => ({ method, body: JSON.stringify(body) })

export type ContestList = { items: ContestSummary[]; hasMore: boolean; canCreate: boolean }

/** live: running or still to come, soonest first; all: newest first, a page at a time. */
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

/** A product contest's image, in place of any before it: JPEG, PNG or WebP, at most 10 MB. */
export function saveContestImage(id: string, file: File): Promise<Contest> {
  const form = new FormData()
  form.append('file', file)
  return requestData<Contest>(`/contests/${id}/image`, { method: 'POST', body: form })
}

export function removeContestImage(id: string): Promise<Contest> {
  return requestData<Contest>(`/contests/${id}/image`, { method: 'DELETE' })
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

/** Up to 3 photos: JPEG, PNG or WebP, at most 10 MB each. */
export function submitWork(id: string, work: { date: string; qty: number; note: string; photos: File[] }): Promise<Contest> {
  const form = new FormData()
  form.append('date', work.date)
  form.append('qty', String(work.qty))
  form.append('note', work.note)
  for (const photo of work.photos) form.append('photo', photo)
  return requestData<Contest>(`/contests/${id}/entries`, { method: 'POST', body: form })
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
