import type { SalonDashboard } from '@/api/dashboard'
import type { DeepCleanSummary } from '@/api/deepclean'
import { clockLabel, formatDay, formatTime, isAfterKolkataTime } from '@/lib/dates'
import { some, type Finding } from './insights'

/** What a salon manager's dashboard says about each part of their day. */

type Of<K extends keyof SalonDashboard> = NonNullable<SalonDashboard[K]>
const WHO = { manager: 'the salon manager', cluster: 'the cluster manager', admin: 'admin' } as const

export function checklistSays({ day }: Of<'checklist'>): Finding {
  if (day.status === 'submitted') {
    if (day.approval === 'rejected') return { tone: 'bad', text: `Rejected by ${day.rejectedBy ?? 'the approver'}${day.rejectionNote ? `: ${day.rejectionNote}` : '.'}` }
    if (day.approval === 'approved') return { tone: 'ok', text: 'Submitted and approved.' }
    if (day.approval === 'expired') return { tone: 'warn', text: 'Submitted, but nobody approved it in time.' }
    return { tone: 'ok', text: `Submitted. Waiting for ${day.approval === 'waiting_cluster' ? WHO.cluster : WHO.admin} to approve.` }
  }
  if (day.fillClosed) return { tone: 'bad', text: `Closed${day.submitBy ? ` at ${clockLabel(day.submitBy)}` : ''} without being submitted.` }
  const sent = day.lists.filter((list) => list.submittedAt).length
  const by = day.submitBy ? ` Submit by ${clockLabel(day.submitBy)}.` : ''
  return { tone: 'none', text: `${sent} of ${some(day.lists.length, 'list')} submitted.${by}` }
}

/** The days submitted, of those that had to be. */
export function daysSubmitted({ days }: Of<'checklist'>) {
  const due = days.filter(({ state }) => state !== 'off' && state !== 'open')
  return { done: due.filter(({ state }) => state !== 'missed').length, of: due.length }
}

/** `open`: it can still be written today. */
export function reportSays({ filed, dueTime, lateClosed, dayOff }: Of<'report'>, now = new Date()): Finding & { open: boolean } {
  if (filed) {
    const next = filed.chain.find((step) => !step.skipped && !step.approvedAt)
    const then = next ? ` Waiting for ${WHO[next.level]} to approve.` : filed.chain.some((step) => step.approvedAt) ? ' Approved.' : ''
    return { tone: 'ok', text: `Filed at ${formatTime(filed.submittedAt)}.${then}`, open: false }
  }
  if (dayOff) return { tone: 'none', text: 'Day off: no report today.', open: false }
  if (!dueTime) return { tone: 'none', text: 'Not filed yet.', open: true }
  if (!isAfterKolkataTime(dueTime, now)) return { tone: 'none', text: `Not filed yet. Due by ${clockLabel(dueTime)}.`, open: true }
  return lateClosed
    ? { tone: 'bad', text: `Not filed: it closed at ${clockLabel(dueTime)}.`, open: false }
    : { tone: 'warn', text: `It was due by ${clockLabel(dueTime)}. You can still file it, marked late.`, open: true }
}

export function cleanSays(clean: DeepCleanSummary): Finding {
  switch (clean.status) {
    case 'redo': return { tone: 'bad', text: `${clean.redoBy ?? 'The approver'} asked for a redo: ${clean.redoNote ?? ''}` }
    case 'overdue': return { tone: 'bad', text: `Was due ${formatDay(clean.date)} and is not submitted.` }
    case 'due': return { tone: 'warn', text: 'Due today.' }
    case 'submitted': return { tone: 'ok', text: `Submitted. Waiting for ${WHO[clean.waitingFor ?? 'admin']} to approve.` }
    default: return { tone: 'none', text: `Next on ${formatDay(clean.date)}.` }
  }
}

type Member = SalonDashboard['team'][number]
export const onLeave = ({ leave }: Member, today: string) => Boolean(leave && leave.from <= today)

export function teamSays({ team, today, report, reportsToApprove }: SalonDashboard): Finding {
  if (!team.length) return { tone: 'none', text: 'No staff yet.' }
  const away = team.filter((person) => onLeave(person, today)).length
  const filed = report && !report.dayOff ? ` ${team.filter((person) => person.reported).length} of ${some(team.length, 'report')} filed.` : ''
  const waiting = reportsToApprove ? ` ${some(reportsToApprove, 'report')} to approve.` : ''
  return { tone: reportsToApprove ? 'warn' : 'none', text: `${team.length} staff${away ? `, ${away} on leave` : ''}.${filed}${waiting}` }
}

export function eventsSay({ soon, toAnswer, failed }: Of<'events'>): Finding {
  const parts = [
    failed && `${some(failed, 'task')} past ${failed === 1 ? 'its' : 'their'} deadline.`,
    toAnswer && `${some(toAnswer, 'task')} waiting for your answer.`,
  ].filter(Boolean)
  if (parts.length) return { tone: failed ? 'bad' : 'warn', text: parts.join(' ') }
  return { tone: 'none', text: soon.length ? `${soon.length} in the next 7 days.` : 'Nothing in the next 7 days.' }
}
