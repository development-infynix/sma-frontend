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
 * POST /salons (admin). The manager and cluster manager are optional; when given,
 * the salon starts allocated and the table shows their names.
 * 409 CONFLICT with details.field = 'code' (code taken) or 'managerId'
 * (that manager already runs a salon).
 */
export function createSalon(input: CreateSalonInput): Promise<SalonSummary> {
  return requestData<SalonSummary>('/salons', { method: 'POST', body: JSON.stringify(input) })
}
