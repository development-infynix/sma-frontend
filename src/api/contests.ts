import { requestData, type Role } from './session'

/** product: salon managers and staff take part; service: staff only. */
export type ContestKind = 'product' | 'service'
/** week: the target is won again each week; contest: once. */
export type ContestPeriod = 'week' | 'contest'
export type ContestStatus = 'upcoming' | 'live' | 'finished' | 'ended'
export type EntryStatus = 'pending' | 'verified' | 'rejected'

/** One person's count in one period. */
export type Pocket = {
  /** The week's Monday, or `all`. */
  key: string
  /** Waiting and verified together. */
  count: number
  verified: number
  pending: number
  last: string | null
  achieved: boolean
  /** Enough verified: the target is reached for good. */
  confirmed: boolean
}

export type ContestSummary = {
  id: string
  title: string
  kind: ContestKind
  item: string
  /** For each person, in each period. */
  targetQty: number
  period: ContestPeriod
  /** 0 Sunday to 6 Saturday. */
  days: number[]
  startDate: string
  endDate: string
  description: string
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
  /** The reader's own count now; null: they do not take part. */
  mine: Pocket | null
}

export type ContestPerson = { userId: string; name: string; role: Role; salonId: string; salonName: string }
export type ContestParticipant = ContestPerson & { pockets: Array<Pocket & { earned: number | null }> }
export type ContestEntry = {
  id: string
  userId: string
  userName: string
  salonName: string
  /** Set when someone else sent it in for them. */
  submittedBy: string | null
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
  /** Waiting ones first, then newest. */
  entries: ContestEntry[]
  /** What the reader may send in now. */
  submit: { people: ContestPerson[]; days: string[]; photoRequired: boolean; billRequired: boolean }
}

export type ContestInput = {
  title: string
  kind: ContestKind
  item: string
  targetQty: number
  period: ContestPeriod
  days: number[]
  startDate: string
  endDate: string
  points: number | null
  description: string
  salonIds: string[]
}

export type ContestSettings = { managersSubmit: boolean; clusterSubmit: boolean; photoRequired: boolean; billRequired: boolean }
/** The reader's own month. */
export type MyContests = { month: string; points: number; hits: number; waiting: number }
export type ContestView = 'live' | 'all'

const json = (method: string, body: unknown = {}) => ({ method, body: JSON.stringify(body) })

/** live: running or still to come, soonest first; all: newest first, a page at a time. */
export function listContests(view: ContestView, page = 1): Promise<{ items: ContestSummary[]; hasMore: boolean }> {
  return requestData(`/contests?view=${view}&page=${page}`)
}

export function getContest(id: string): Promise<Contest> {
  return requestData<Contest>(`/contests/${id}`)
}

/** Salon managers and staff. */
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

export function endContest(id: string): Promise<Contest> {
  return requestData<Contest>(`/contests/${id}/end`, json('POST'))
}

export function deleteContest(id: string): Promise<{ id: string }> {
  return requestData(`/contests/${id}`, { method: 'DELETE' })
}

/** Up to 3 photos: JPEG, PNG or WebP, at most 10 MB each. */
export function submitWork(id: string, work: { userId: string; date: string; qty: number; note: string; photos: File[] }): Promise<Contest> {
  const form = new FormData()
  form.append('userId', work.userId)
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
