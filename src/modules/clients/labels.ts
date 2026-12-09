import type { Role } from '@/api/session'
import type { ClientHistoryEntry, ClientImport } from '@/api/clients'

const DAY = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' })
const MOMENT = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  timeZone: 'Asia/Kolkata',
})

/** "9 Dec 2026", India time. */
export function formatDate(iso: string): string {
  return DAY.format(new Date(iso))
}

/** "9 Dec 2026, 4:05 pm", India time. */
export function formatMoment(iso: string): string {
  return MOMENT.format(new Date(iso)).replace(/\s?(am|pm)$/i, (m) => m.toLowerCase())
}

/** What each role may do (clients-module.md §2.1); the server enforces the same rules. */
export const mayEdit = (role: Role) => role !== 'staff'
export const mayDelete = (role: Role) => role === 'admin'
export const mayImport = (role: Role) => role === 'admin'

const FIELD_NAMES: Record<string, string> = {
  name: 'name',
  phone: 'phone',
  email: 'email',
  customFields: 'custom fields',
}

/** One History line (§2.3). */
export function historyLabel(entry: ClientHistoryEntry): string {
  if (entry.action === 'created') {
    if (entry.meta.source === 'imported') return `Imported in “${entry.meta.importName ?? 'an import'}”`
    return entry.meta.salonName ? `Added at ${entry.meta.salonName}` : 'Added'
  }
  if (entry.action === 'updated') {
    const fields = (entry.meta.changedFields ?? []).map((field) => FIELD_NAMES[field] ?? field)
    if (!fields.length) return 'Edited'
    const list = fields.length === 1 ? fields[0] : `${fields.slice(0, -1).join(', ')} and ${fields.at(-1)}`
    return `Edited ${list}`
  }
  return entry.action
}

/** "212 added · 9 already clients · 3 skipped" for an import card. */
export function importSummary(item: Pick<ClientImport, 'addedCount' | 'duplicateCount' | 'skippedCount'>): string {
  const parts = [`${item.addedCount} added`]
  if (item.duplicateCount) parts.push(`${item.duplicateCount} already ${item.duplicateCount === 1 ? 'a client' : 'clients'}`)
  if (item.skippedCount) parts.push(`${item.skippedCount} skipped`)
  return parts.join(' · ')
}

export function plural(count: number, one: string, many = `${one}s`): string {
  return `${count} ${count === 1 ? one : many}`
}
