import { requestData } from './session'

export type LeaveType = 'casual' | 'sick' | 'earned' | 'emergency' | 'comp_off' | 'unpaid' | 'parental'
export type LeaveStatus = 'pending' | 'hr_approved' | 'approved' | 'rejected' | 'cancelled'
export type Half = 'full' | 'first' | 'second'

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
  attachment: { name: string; size: number; contentType: string; url?: string } | null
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
  counts: { pending: number; onLeaveToday: number; approvedThisMonth: number }
}

export type LeaveFilters = { status?: LeaveStatus | 'all'; salonId?: string; month?: string; page?: number }

export type LeaveInput = {
  type: LeaveType
  from: string
  to: string
  half: Half
  /** Optional for casual leave. */
  reason?: string
}

export type LeaveHistoryEntry = {
  action: 'applied' | 'attached' | 'hr_approved' | 'approved' | 'rejected' | 'cancelled'
  note: string | null
  at: string
  actor: string | null
  actorRole: string | null
}

export const LEAVE_TYPES: Array<{ value: LeaveType; label: string }> = [
  { value: 'casual', label: 'Casual leave' },
  { value: 'sick', label: 'Sick leave' },
  { value: 'earned', label: 'Earned / annual leave' },
  { value: 'emergency', label: 'Emergency leave' },
  { value: 'comp_off', label: 'Comp off' },
  { value: 'unpaid', label: 'Unpaid leave' },
  { value: 'parental', label: 'Maternity / paternity leave' },
]

export function leaveTypeLabel(type: LeaveType): string {
  return LEAVE_TYPES.find((option) => option.value === type)?.label ?? type
}

export function listLeaves(filters: LeaveFilters): Promise<LeavePage> {
  const params = new URLSearchParams()
  if (filters.status && filters.status !== 'all') params.set('status', filters.status)
  if (filters.salonId) params.set('salonId', filters.salonId)
  if (filters.month) params.set('month', filters.month)
  if (filters.page && filters.page > 1) params.set('page', String(filters.page))
  const search = params.toString()
  return requestData<LeavePage>(`/leaves${search ? `?${search}` : ''}`)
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
