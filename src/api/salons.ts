import { requestData, type SalonSummary } from './session'

/** A saved salon, plus the salon its new manager was moved off, if any (BR-02). */
export type SavedSalon = SalonSummary & { displaced?: { salonId: string; salonName: string } }

export type CreateSalonInput = {
  name: string
  code: string
  location: string
  /** Optional: id of a salon manager; one who runs another salon is moved here. */
  managerId?: string
  /** Optional: id of a cluster manager. */
  clusterId?: string
  /** HH:MM; closing must be after opening. */
  openTime?: string
  closeTime?: string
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
  openTime?: string | null
  closeTime?: string | null
}

/**
 * POST /salons (admin). The manager and cluster manager are optional; when given,
 * the salon starts allocated and the table shows their names.
 * A manager who runs another salon is moved, and that salon comes back as `displaced`.
 * 409 CONFLICT with details.field = 'code' (code taken).
 */
export function createSalon(input: CreateSalonInput): Promise<SavedSalon> {
  return requestData<SavedSalon>('/salons', { method: 'POST', body: JSON.stringify(input) })
}

/**
 * PATCH /salons/:id (admin). A manager who runs another salon is moved, and that salon
 * comes back as `displaced`. 409 CONFLICT with details.field = 'code';
 * 400 VALIDATION when an allocation is unknown, the wrong role or disabled.
 */
export function updateSalon(id: string, input: UpdateSalonInput): Promise<SavedSalon> {
  return requestData<SavedSalon>(`/salons/${id}`, { method: 'PATCH', body: JSON.stringify(input) })
}

/**
 * DELETE /salons/:id (admin). Archives the salon: it leaves every list and scope,
 * its records stay, and its manager is freed.
 */
export function archiveSalon(id: string): Promise<{ id: string; archived: true }> {
  return requestData<{ id: string; archived: true }>(`/salons/${id}`, { method: 'DELETE' })
}
