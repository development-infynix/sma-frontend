import { requestData } from './session'

export type LeaveType = 'casual' | 'sick' | 'emergency' | 'comp_off' | 'unpaid'
export type LeaveStatus = 'pending' | 'hr_approved' | 'approved' | 'rejected' | 'cancelled'
export type Half = 'full' | 'first' | 'second'
export type AttendanceMark = 'onsite' | 'unapproved'

type Named = { id: string; name: string }

export type Leave = {
  id: string
  person: Named & { role: string }
  appliedBy: Named
  salon: Named | null
  type: LeaveType
  /** YYYY-MM-DD, inclusive. */
  from: string
  to: string
  half: Half
  days: number
  reason: string | null
  attachment: { name: string; size: number; contentType: string } | null
  status: LeaveStatus
  decidedBy: Named | null
  decidedAt: string | null
  decisionNote: string | null
  /** The HR step, when admin approves after HR. */
  hrDecidedBy: Named | null
  hrDecidedAt: string | null
  hrNote: string | null
  createdAt: string
  /** Waiting, and a mandatory medical certificate or proof is not submitted yet. */
  waitingForDocument: boolean
  /** Comp off: the past day the applicant worked; null until they pick it. */
  workedOn: string | null
  /** Comp off, waiting, and the worked day is not picked yet. */
  waitingForWorkedDay: boolean
  /** After a rejection: was the person at work? Null until HR or admin marks it. */
  attendance: AttendanceMark | null
  attendanceBy: { id: string; name: string } | null
  attendanceAt: string | null
  /** HR or admin, on a rejected sick or emergency leave not yet marked, whose first day has come. */
  canMarkAttendance: boolean
  /** For HR or admin on a rejected off day: the day marking opens; null for everyone else. */
  attendanceOpensOn: string | null
  canDecide: boolean
  canCancel: boolean
}

/** One application as GET /leaves/:id returns it (the same shape as a list item). */
export type LeaveDetail = Leave

export type LeavePage = {
  items: Leave[]
  page: number
  total: number
  hasMore: boolean
}

export type LeaveFilters = {
  status?: LeaveStatus | 'document' | 'unapproved' | 'all'
  salonId?: string
  month?: string
  /** Off days touching these dates (YYYY-MM-DD, both or neither). */
  from?: string
  to?: string
  page?: number
}

export type LeaveInput = {
  type: LeaveType
  from: string
  to: string
  half: Half
  /** Optional for casual leave. */
  reason?: string
}

export type LeaveHistoryEntry = {
  action: 'applied' | 'attached' | 'hr_approved' | 'approved' | 'rejected' | 'cancelled' | 'onsite' | 'unapproved_leave' | 'worked_on'
  note: string | null
  at: string
  actor: string | null
  actorRole: string | null
}

export const LEAVE_TYPES: Array<{ value: LeaveType; label: string }> = [
  { value: 'casual', label: 'Casual leave' },
  { value: 'sick', label: 'Sick leave' },
  { value: 'emergency', label: 'Emergency leave' },
  { value: 'comp_off', label: 'Comp off' },
  { value: 'unpaid', label: 'Unpaid leave' },
]

export function leaveTypeLabel(type: LeaveType): string {
  return LEAVE_TYPES.find((option) => option.value === type)?.label ?? type
}

export function listLeaves(filters: LeaveFilters): Promise<LeavePage> {
  const params = new URLSearchParams()
  if (filters.status && filters.status !== 'all') params.set('status', filters.status)
  if (filters.salonId) params.set('salonId', filters.salonId)
  if (filters.month) params.set('month', filters.month)
  if (filters.from && filters.to) {
    params.set('from', filters.from)
    params.set('to', filters.to)
  }
  if (filters.page && filters.page > 1) params.set('page', String(filters.page))
  const search = params.toString()
  return requestData<LeavePage>(`/leaves${search ? `?${search}` : ''}`)
}

/** One month of a person's off days: `days` (approved and unapproved leave, the part inside the month); the rest count applications touching it. */
export type LeaveSummary = { month: string; days: number; waiting: number; approved: number; unapproved: number; total: number }

/** A person on the Staffs tab (HR and admin). */
export type LeavePerson = {
  id: string
  name: string
  role: string
  active: boolean
  salon: { id: string; name: string } | null
  summary: LeaveSummary
}

export type LeavePeoplePage = { items: LeavePerson[]; page: number; total: number; hasMore: boolean }
export type PersonLeavesPage = { person: LeavePerson; items: Leave[]; page: number; total: number; hasMore: boolean }

/** Staffs tab: everyone who takes off days, 100 a page. */
export function listLeavePeople(filters: { search?: string; salonId?: string; page?: number }): Promise<LeavePeoplePage> {
  const params = new URLSearchParams()
  if (filters.search) params.set('search', filters.search)
  if (filters.salonId) params.set('salonId', filters.salonId)
  if (filters.page && filters.page > 1) params.set('page', String(filters.page))
  const search = params.toString()
  return requestData<LeavePeoplePage>(`/leaves/people${search ? `?${search}` : ''}`)
}

/** One person's off days in a month (YYYY-MM), newest first, 100 a page. */
/** One person's off days: one month's, or every month's (month null), newest first. */
export function personLeaves(personId: string, page: number, month: string | null): Promise<PersonLeavesPage> {
  const params = new URLSearchParams(month ? { month } : { all: 'true' })
  if (page > 1) params.set('page', String(page))
  return requestData<PersonLeavesPage>(`/leaves/people/${encodeURIComponent(personId)}?${params}`)
}

export function getLeave(id: string): Promise<LeaveDetail> {
  return requestData<LeaveDetail>(`/leaves/${id}`)
}

export function leaveHistory(id: string, page = 1): Promise<{ items: LeaveHistoryEntry[]; page: number; hasMore: boolean }> {
  return requestData(`/leaves/${id}/history?page=${page}`)
}

export function applyLeave(input: LeaveInput): Promise<LeaveDetail> {
  return requestData<LeaveDetail>('/leaves', { method: 'POST', body: JSON.stringify(input) })
}

export function uploadLeaveFile(file: File): Promise<{ key: string; name: string; size: number; contentType: string }> {
  const form = new FormData()
  form.append('file', file)
  return requestData('/leaves/files', { method: 'POST', body: form })
}

export function decideLeave(id: string, approve: boolean, note?: string): Promise<LeaveDetail> {
  return requestData<LeaveDetail>(`/leaves/${id}/${approve ? 'approve' : 'reject'}`, {
    method: 'POST',
    body: JSON.stringify(note ? { note } : {}),
  })
}

export function cancelLeave(id: string, note?: string): Promise<LeaveDetail> {
  return requestData<LeaveDetail>(`/leaves/${id}/cancel`, { method: 'POST', body: JSON.stringify(note ? { note } : {}) })
}


/** The leave policies (everyone reads them; admin edits). */
export type LeaveSettings = {
  noticeDays: number
  /** Types the notice does not apply to (sick, emergency). */
  noticeExempt: LeaveType[]
  sickReportRequired: boolean
  /** Emergency leave is approved only with proof attached. */
  emergencyProofRequired: boolean
  /** HR approves, then admin; off: HR's approval is final. */
  adminApproval: boolean
  /** HR may hard-delete off days, as admin can. */
  hrCanDelete: boolean
  /** Casual leave a person may apply for per month (waiting or approved count); 0 = no limit. */
  casualPerMonth: number
  /** The types people may apply for. */
  leaveTypes: LeaveType[]
  updatedAt: string | null
  updatedBy: string | null
}

export function getLeavePolicies(): Promise<LeaveSettings> {
  return requestData<LeaveSettings>('/leaves/policies')
}

export function saveLeavePolicies(input: Pick<LeaveSettings, 'noticeDays' | 'sickReportRequired' | 'emergencyProofRequired' | 'adminApproval' | 'hrCanDelete' | 'casualPerMonth' | 'leaveTypes'>): Promise<LeaveSettings> {
  return requestData<LeaveSettings>('/leaves/policies', { method: 'PATCH', body: JSON.stringify(input) })
}

/** The applicant adds a report to their waiting application. */
/** Comp off: the applicant picks (or changes) the past day they worked. */
export function setLeaveWorkedOn(id: string, date: string): Promise<LeaveDetail> {
  return requestData<LeaveDetail>(`/leaves/${id}/worked-on`, { method: 'POST', body: JSON.stringify({ date }) })
}

/** A fresh download link for a leave's attachment (valid a few minutes): fetched when Download is clicked. */
export function leaveFileUrl(id: string): Promise<{ url: string }> {
  return requestData<{ url: string }>(`/leaves/${id}/file`)
}

/** After a rejection, HR or admin marks whether the person was at work. */
export function markLeaveAttendance(id: string, mark: AttendanceMark): Promise<LeaveDetail> {
  return requestData<LeaveDetail>(`/leaves/${id}/attendance`, { method: 'POST', body: JSON.stringify({ mark }) })
}

/** Admin only: removes the application for good, with its history and file. */
export function deleteLeave(id: string): Promise<{ id: string }> {
  return requestData(`/leaves/${id}`, { method: 'DELETE' })
}

export function attachLeaveReport(id: string, file: { key: string; name: string }): Promise<LeaveDetail> {
  return requestData<LeaveDetail>(`/leaves/${id}/attachment`, {
    method: 'POST',
    body: JSON.stringify({ attachmentKey: file.key, attachmentName: file.name }),
  })
}
