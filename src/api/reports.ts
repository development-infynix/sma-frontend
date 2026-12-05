import { requestData } from './session'

export type ReportChainStep = {
  level: 'manager' | 'cluster' | 'admin'
  position: number
  skipped: boolean
  approvedAt: string | null
  approvedBy: string | null
}

export type ReportAttachment =
  | { type: 'url'; url: string }
  | { type: 'file'; url: string; name: string; size: number; contentType: string }

export type Report = {
  id: string
  date: string
  reports: string[]
  createdBy: string | null
  createdByName: string | null
  createdByRole: string | null
  salonId: string | null
  salonName: string | null
  submittedAt: string
  editedAt: string | null
  late: boolean
  editable: boolean
  deletable: boolean
  editableUntil: string
  attachment: ReportAttachment | null
  chain: ReportChainStep[]
}

export type ReportPage = {
  items: Report[]
  total: number
  page: number
  limit: number
}

export type ReportSettings = {
  approvalsEnabled: boolean
  dueTime: string | null
  disableLateSubmission: boolean
  chainStaff: string
  chainManager: string
  chainCluster: string
  chains: { staff: string; manager: string; cluster: string }
  daysOff: number[]
  today: string
  todayIsOffDay: boolean
  submittedToday: boolean
  editWindowMinutes: number
}

export type ReportPerson = { id: string; name: string; role: 'admin' | 'cluster' | 'manager' | 'staff' }

export type ReportInput = {
  date: string
  reports: string[]
  attachmentMode?: 'none' | 'url' | 'file' | 'keep'
  attachmentUrl?: string
  attachmentKey?: string
  attachmentName?: string
}

const json = (method: string, body: unknown = {}) => ({
  method,
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify(body),
})

export function listReports(query: {
  page?: number
  limit?: number
  date?: string
  userId?: string
  salonId?: string
} = {}): Promise<ReportPage> {
  const params = new URLSearchParams()
  if (query.page) params.set('page', String(query.page))
  if (query.limit) params.set('limit', String(query.limit))
  if (query.date) params.set('date', query.date)
  if (query.userId) params.set('userId', query.userId)
  if (query.salonId) params.set('salonId', query.salonId)
  const suffix = params.size ? `?${params.toString()}` : ''
  return requestData(`/reports${suffix}`)
}

export function getReport(id: string): Promise<Report> {
  return requestData(`/reports/${id}`)
}

export function createReport(input: ReportInput): Promise<Report> {
  return requestData('/reports', json('POST', input))
}

export function updateReport(id: string, input: ReportInput): Promise<Report> {
  return requestData(`/reports/${id}`, json('PATCH', input))
}

export function deleteReport(id: string): Promise<{ id: string }> {
  return requestData(`/reports/${id}`, { method: 'DELETE' })
}

export function approveReport(id: string): Promise<Report> {
  return requestData(`/reports/${id}/approve`, json('POST'))
}

export function getReportSettings(): Promise<ReportSettings> {
  return requestData('/reports/settings')
}

export function saveReportSettings(input: {
  approvalsEnabled?: boolean
  dueTime?: string | null
  disableLateSubmission?: boolean
  daysOff?: number[]
  chainStaff?: string
  chainManager?: string
  chainCluster?: string
}): Promise<ReportSettings> {
  return requestData('/reports/settings', json('PATCH', input))
}

export function listReportPeople(query: { q?: string; limit?: number; selected?: string } = {}): Promise<ReportPerson[]> {
  const params = new URLSearchParams()
  if (query.q) params.set('q', query.q)
  if (query.limit) params.set('limit', String(query.limit))
  if (query.selected) params.set('selected', query.selected)
  const suffix = params.size ? `?${params.toString()}` : ''
  return requestData(`/reports/people${suffix}`)
}

export async function uploadReportFile(file: File): Promise<{
  key: string
  name: string
  size: number
  contentType: string
}> {
  const form = new FormData()
  form.append('file', file)
  return requestData('/reports/files', { method: 'POST', body: form })
}
