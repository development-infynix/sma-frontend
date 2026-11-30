import { requestData, type SalonSummary } from './session'

export type CreateSalonInput = {
  name: string
  code: string
  location: string
  /** Optional: id of a salon manager who runs no salon yet. */
  managerId?: string
  /** Optional: id of a cluster manager. */
  clusterId?: string
}

/**
 * Every field is optional; only what is sent changes. `managerId` / `clusterId`
 * sent as null (or '') free that allocation.
 */
export type UpdateSalonInput = {
  name?: string
  code?: string
  location?: string
  managerId?: string | null
  clusterId?: string | null
}

/**
 * POST /salons (admin). The manager and cluster manager are optional; when given,
 * the salon starts allocated and the table shows their names.
 * 409 CONFLICT with details.field = 'code' (code taken) or 'managerId'
 * (that manager already runs a salon).
 */
export function createSalon(input: CreateSalonInput): Promise<SalonSummary> {
  return requestData<SalonSummary>('/salons', { method: 'POST', body: JSON.stringify(input) })
}

/**
 * PATCH /salons/:id (admin). 409 CONFLICT with details.field = 'code' or 'managerId';
 * 400 VALIDATION when an allocation is unknown, the wrong role or disabled.
 */
export function updateSalon(id: string, input: UpdateSalonInput): Promise<SalonSummary> {
  return requestData<SalonSummary>(`/salons/${id}`, { method: 'PATCH', body: JSON.stringify(input) })
}

/**
 * DELETE /salons/:id (admin). Archives the salon: it leaves every list and scope,
 * its records stay, and its manager is freed.
 */
export function archiveSalon(id: string): Promise<{ id: string; archived: true }> {
  return requestData<{ id: string; archived: true }>(`/salons/${id}`, { method: 'DELETE' })
}
