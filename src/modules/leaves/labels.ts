import type { Leave, LeaveSettings, LeaveStatus } from '@/api/leaves'
import type { Actor } from '@/api/session'

/** How a status reads (leave-module.md L12). */
export const STATUS_LABEL: Record<LeaveStatus, string> = {
  pending: 'Waiting for HR',
  hr_approved: 'Waiting for admin',
  approved: 'Approved',
  rejected: 'Not approved',
  cancelled: 'Cancelled',
}

/** A leave's status as it reads: a mandatory document not yet submitted comes before HR. */
export function statusLabel(leave: Pick<Leave, 'status' | 'waitingForDocument' | 'waitingForWorkedDay' | 'attendance'>): string {
  if (leave.waitingForDocument) return 'Waiting for document'
  if (leave.waitingForWorkedDay) return 'Waiting for worked day'
  if (leave.status === 'rejected' && leave.attendance === 'unapproved') return 'Unapproved leave'
  return STATUS_LABEL[leave.status]
}

/** Admin deletes any off day; HR when admin's policy allows it, but never an HR person's (L14). */
export function canDeleteLeave(actor: Actor, leave: { person: { role: string } }, rules: LeaveSettings | null | undefined): boolean {
  return actor.role === 'admin' || (actor.role === 'hr' && leave.person.role !== 'hr' && rules?.hrCanDelete === true)
}

/** Where an off day belongs: its salon, or the role of someone without one (cluster managers, HR). */
export function leaveWhere(leave: Pick<Leave, 'salon' | 'person'>): string {
  return leave.salon?.name ?? (leave.person.role === 'hr' ? 'HR' : 'Cluster manager')
}

function parts(date: string): Date {
  const [year, month, day] = date.split('-').map(Number) as [number, number, number]
  return new Date(year, month - 1, day)
}

/** "Fri 12 Dec". */
export function weekdayDay(date: string): string {
  return parts(date).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })
}

/** "Fri 12 Dec – Sat 13 Dec", or one day with its half. */
export function leaveDates(leave: Pick<Leave, 'from' | 'to' | 'half'>): string {
  if (leave.from === leave.to) {
    const half = leave.half === 'first' ? ' (first half)' : leave.half === 'second' ? ' (second half)' : ''
    return weekdayDay(leave.from) + half
  }
  return `${weekdayDay(leave.from)} – ${weekdayDay(leave.to)}`
}

export function daysLabel(days: number): string {
  if (days === 0.5) return 'Half day'
  return `${days} day${days === 1 ? '' : 's'}`
}

/** Days between two YYYY-MM-DD dates, inclusive; a half day is 0.5 (L9). */
export function countDays(from: string, to: string, half: string): number {
  if (from === to && half !== 'full') return 0.5
  return Math.round((parts(to).getTime() - parts(from).getTime()) / 86_400_000) + 1
}

export function moment(iso: string | null): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  })
}
