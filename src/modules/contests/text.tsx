import type { ContestStatus, ContestSummary, EntryStatus } from '@/api/contests'
import { formatDay } from '@/lib/dates'

/** From Monday, as weeks are counted. */
export const WEEKDAYS = [
  [1, 'Monday'],
  [2, 'Tuesday'],
  [3, 'Wednesday'],
  [4, 'Thursday'],
  [5, 'Friday'],
  [6, 'Saturday'],
  [0, 'Sunday'],
] as const

const pills: Record<ContestStatus | EntryStatus, [string, string]> = {
  upcoming: ['Upcoming', 'pill--none'],
  live: ['Live', 'pill--ok'],
  finished: ['Finished', 'pill--none'],
  ended: ['Ended', 'pill--bad'],
  pending: ['Waiting', 'pill--warn'],
  verified: ['Verified', 'pill--ok'],
  rejected: ['Rejected', 'pill--bad'],
}

export function ContestPill({ status }: { status: ContestStatus | EntryStatus }) {
  const [label, tone] = pills[status]
  return <span className={`pill ${tone}`}>{label}</span>
}

/** "3 each week" or "3 in the contest" */
export const targetText = ({ targetQty, period }: Pick<ContestSummary, 'targetQty' | 'period'>) =>
  `${targetQty} ${period === 'week' ? 'each week' : 'in the contest'}`

export function daysText(days: number[]): string {
  if (days.length === 7) return 'Every day'
  return WEEKDAYS.filter(([day]) => days.includes(day)).map(([, name]) => name.slice(0, 3)).join(', ')
}

/** "This week", "Week of Mon, 8 Dec", or the whole contest. */
export const pocketText = (key: string, current: boolean) =>
  key === 'all' ? 'Whole contest' : current ? 'This week' : `Week of ${formatDay(key)}`

export function Bar({ count, target, done }: { count: number; target: number; done: boolean }) {
  return (
    <span className="sales-card__bar contest-bar" data-done={done || undefined} aria-hidden="true">
      <span style={{ width: `${Math.min(100, Math.round((count / target) * 100))}%` }} />
    </span>
  )
}
