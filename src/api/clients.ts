import { requestData } from './session'

/** A client of the chain (clients-module.md §2.2): one record per person, for every salon. */
export type Client = {
  id: string
  name: string
  email: string | null
  /** Digits only; an Indian number is its 10 digits. */
  phone: string | null
  customFields: Record<string, string>
  source: 'manual' | 'imported'
  import: { id: string; name: string } | null
  /** The salon of whoever added them; null for admin, cluster managers and imports. */
  salon: { id: string; name: string } | null
  createdBy: { id: string; name: string } | null
  createdAt: string
  updatedAt: string
  /** Only GET /clients/:id returns it: the payments recorded for them. */
  paymentCount?: number
}

export type ClientPage = { items: Client[]; total: number; page: number; pageSize: number; totalPages: number }

export type ClientInput = { name?: string; email?: string; phone?: string; customFields?: Record<string, string> }

export type ClientHistoryEntry = {
  id: string
  action: 'created' | 'updated' | string
  meta: {
    source?: 'manual' | 'imported'
    importName?: string
    salonName?: string | null
    changedFields?: string[]
  }
  createdAt: string
  actor: { id: string; name: string } | null
}

export type ClientImport = {
  id: string
  name: string
  fileName: string
  status: 'processing' | 'completed' | 'failed'
  rowCount: number
  addedCount: number
  duplicateCount: number
  skippedCount: number
  /** Clients still linked to it, counted now. */
  clientCount: number
  /** Payments recorded for them; deleting the import's clients deletes these too (S15). */
  paymentCount: number
  createdBy: { id: string; name: string } | null
  createdAt: string
  updatedAt: string
}

/** Rows and selections go to the server 100 at a time (§2.6). */
export const CLIENT_BATCH = 100

export function listClients(query: { q?: string; page?: number; importId?: string }): Promise<ClientPage> {
  const params = new URLSearchParams()
  if (query.q) params.set('q', query.q)
  if (query.page && query.page > 1) params.set('page', String(query.page))
  if (query.importId) params.set('importId', query.importId)
  const search = params.toString()
  return requestData<ClientPage>(`/clients${search ? `?${search}` : ''}`)
}

export function getClient(id: string): Promise<Client> {
  return requestData<Client>(`/clients/${id}`)
}

export function clientHistory(id: string, page = 1): Promise<{ items: ClientHistoryEntry[]; page: number; hasMore: boolean }> {
  return requestData(`/clients/${id}/history?page=${page}`)
}

export function createClient(input: ClientInput): Promise<Client> {
  return requestData<Client>('/clients', { method: 'POST', body: JSON.stringify(input) })
}

export function updateClient(id: string, input: ClientInput): Promise<Client> {
  return requestData<Client>(`/clients/${id}`, { method: 'PATCH', body: JSON.stringify(input) })
}

export function deleteClient(id: string): Promise<{ id: string }> {
  return requestData<{ id: string }>(`/clients/${id}`, { method: 'DELETE' })
}

/** Deletes a selection 100 at a time, reporting progress after each request. */
export async function deleteClients(ids: string[], onProgress?: (done: number) => void): Promise<number> {
  let deleted = 0
  for (let start = 0; start < ids.length; start += CLIENT_BATCH) {
    const chunk = ids.slice(start, start + CLIENT_BATCH)
    const result = await requestData<{ deleted: number }>('/clients/delete', { method: 'POST', body: JSON.stringify({ ids: chunk }) })
    deleted += result.deleted
    onProgress?.(Math.min(ids.length, start + chunk.length))
  }
  return deleted
}

/** How many payments a selection has, for the delete warnings (S15); sent 1,000 at a time. */
export async function countClientPayments(ids: string[]): Promise<number> {
  let count = 0
  for (let start = 0; start < ids.length; start += 1000) {
    const result = await requestData<{ count: number }>('/clients/payment-count', {
      method: 'POST',
      body: JSON.stringify({ ids: ids.slice(start, start + 1000) }),
    })
    count += result.count
  }
  return count
}

export function listImports(): Promise<ClientImport[]> {
  return requestData<ClientImport[]>('/client-imports')
}

export function startImport(input: { name: string; fileName: string; rowCount: number }): Promise<ClientImport> {
  return requestData<ClientImport>('/client-imports', { method: 'POST', body: JSON.stringify(input) })
}

export function sendImportBatch(id: string, rows: ClientInput[]): Promise<{ added: number; duplicates: number; skipped: number }> {
  return requestData(`/client-imports/${id}/batches`, { method: 'POST', body: JSON.stringify({ rows }) })
}

export function finishImport(id: string, outcome: 'complete' | 'fail'): Promise<ClientImport> {
  return requestData<ClientImport>(`/client-imports/${id}/${outcome}`, { method: 'POST' })
}

/** Deletes an import card: its clients 100 at a time (with progress), then the empty record (§2.4). */
export async function deleteImport(item: ClientImport, onProgress?: (deleted: number) => void): Promise<void> {
  let deleted = 0
  for (;;) {
    const result = await requestData<{ deleted: number; remaining: number }>(`/client-imports/${item.id}/clients`, { method: 'DELETE' })
    deleted += result.deleted
    onProgress?.(deleted)
    if (result.remaining === 0 || result.deleted === 0) break
  }
  await requestData(`/client-imports/${item.id}`, { method: 'DELETE' })
}

/** `9876543210` → `98765 43210`; other lengths stay as digits. */
export function formatPhone(phone: string | null): string {
  if (!phone) return ''
  return phone.length === 10 ? `${phone.slice(0, 5)} ${phone.slice(5)}` : phone
}
