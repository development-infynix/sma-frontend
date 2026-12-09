import { requestData } from './session'

export type PaymentMethod = 'cash' | 'upi' | 'card'
export type PaymentStatus = 'paid' | 'cancelled'

/** One salon's row on the Targets tab. */
export type TargetSalon = {
  id: string
  name: string
  managerName: string | null
  clusterId: string | null
  clusterName: string | null
  service: number
  product: number
}

export type TargetsView = {
  /** The first day of the month, YYYY-MM-DD. */
  month: string
  open: boolean
  /** The closing day as YYYY-MM-DD. */
  closesOn: string
  targetCloseDay: number
  /** Any non-zero target this month. */
  hasAny: boolean
  salons: TargetSalon[]
}

export type Payment = {
  id: string
  /** YYYY-MM-DD. */
  paidOn: string
  service: number
  product: number
  total: number
  method: PaymentMethod
  status: PaymentStatus
  note: string | null
  cancelReason: string | null
  cancelledAt: string | null
  createdAt: string
  updatedAt: string
  client: { id: string; name: string; phone: string | null }
  salon: { id: string; name: string }
  recordedBy: { id: string; name: string } | null
  cancelledBy: { id: string; name: string } | null
}

export type PaymentPage = {
  items: Payment[]
  total: number
  page: number
  pageSize: number
  totalPages: number
  totals: { service: number; product: number; total: number }
}

export type PaymentHistoryEntry = {
  id: string | null
  action: 'created' | 'updated' | 'cancelled' | string
  meta: {
    paidOn?: string
    service?: number
    product?: number
    method?: PaymentMethod
    reason?: string | null
    changes?: Array<{ field: string; from: unknown; to: unknown }>
  }
  createdAt: string | null
  actor: { id: string; name: string } | null
}

export type PaymentInput = {
  clientId?: string
  newClient?: { name: string; phone?: string; email?: string }
  salonId: string
  paidOn: string
  service: number
  product: number
  method: PaymentMethod
  note?: string
}

export type PaymentEdit = Partial<Pick<PaymentInput, 'clientId' | 'paidOn' | 'service' | 'product' | 'method' | 'note'>>

export type PickerClient = { id: string; name: string; phone: string | null }

export type PaymentFilters = {
  month?: string
  salonId?: string
  method?: PaymentMethod
  status?: 'paid' | 'cancelled' | 'all'
  q?: string
  page?: number
}

export function getTargets(month?: string): Promise<TargetsView> {
  return requestData<TargetsView>(`/sales/targets${month ? `?month=${month}` : ''}`)
}

export function saveTarget(salonId: string, month: string, input: { service: number; product: number }): Promise<unknown> {
  return requestData(`/sales/targets/${salonId}/${month.slice(0, 7)}`, { method: 'PUT', body: JSON.stringify(input) })
}

export function copyTargets(month: string): Promise<{ month: string; copied: number }> {
  return requestData('/sales/targets/copy', { method: 'POST', body: JSON.stringify({ month: month.slice(0, 7) }) })
}

export function getSalesSettings(): Promise<{ targetCloseDay: number }> {
  return requestData('/sales/settings')
}

export function saveSalesSettings(targetCloseDay: number): Promise<{ targetCloseDay: number }> {
  return requestData('/sales/settings', { method: 'PATCH', body: JSON.stringify({ targetCloseDay }) })
}

export function listPayments(filters: PaymentFilters): Promise<PaymentPage> {
  const params = new URLSearchParams()
  if (filters.month) params.set('month', filters.month)
  if (filters.salonId) params.set('salonId', filters.salonId)
  if (filters.method) params.set('method', filters.method)
  if (filters.status && filters.status !== 'paid') params.set('status', filters.status)
  if (filters.q) params.set('q', filters.q)
  if (filters.page && filters.page > 1) params.set('page', String(filters.page))
  const search = params.toString()
  return requestData<PaymentPage>(`/sales/payments${search ? `?${search}` : ''}`)
}

export function getPayment(id: string): Promise<Payment> {
  return requestData<Payment>(`/sales/payments/${id}`)
}

export function paymentHistory(id: string, page = 1): Promise<{ items: PaymentHistoryEntry[]; page: number; hasMore: boolean }> {
  return requestData(`/sales/payments/${id}/history?page=${page}`)
}

export function searchClients(q: string): Promise<PickerClient[]> {
  return requestData<PickerClient[]>(`/sales/payments/clients?q=${encodeURIComponent(q)}`)
}

export function recordPayment(input: PaymentInput): Promise<Payment> {
  return requestData<Payment>('/sales/payments', { method: 'POST', body: JSON.stringify(input) })
}

export function updatePayment(id: string, input: PaymentEdit): Promise<Payment> {
  return requestData<Payment>(`/sales/payments/${id}`, { method: 'PATCH', body: JSON.stringify(input) })
}

export function cancelPayment(id: string, reason?: string): Promise<Payment> {
  return requestData<Payment>(`/sales/payments/${id}/cancel`, { method: 'POST', body: JSON.stringify({ reason }) })
}

export function methodLabel(method: PaymentMethod): string {
  return method === 'upi' ? 'UPI' : method === 'card' ? 'Card' : 'Cash'
}

/** 600000 → "₹6,00,000" (Indian grouping). */
export function rupees(amount: number): string {
  return `₹${amount.toLocaleString('en-IN')}`
}
