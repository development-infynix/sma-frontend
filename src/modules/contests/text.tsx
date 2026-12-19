import type { ContestStatus, EntryStatus } from '@/api/contests'

type Status = ContestStatus | EntryStatus | 'sent'

const pills: Record<Status, [string, string]> = {
  upcoming: ['Upcoming', 'pill--none'],
  live: ['Live', 'pill--ok'],
  on_hold: ['On hold', 'pill--warn'],
  finished: ['Finished', 'pill--none'],
  ended: ['Ended', 'pill--bad'],
  // A task: checked only with the whole contest.
  pending: ['Done', 'pill--ok'],
  sent: ['To be checked', 'pill--warn'],
  verified: ['Verified', 'pill--ok'],
  rejected: ['Rejected', 'pill--bad'],
}

export function ContestPill({ status }: { status: Status }) {
  const [label, tone] = pills[status]
  return <span className={`pill ${tone}`}>{label}</span>
}

export function Bar({ count, target, done }: { count: number; target: number; done: boolean }) {
  return (
    <span className="sales-card__bar contest-bar" data-done={done || undefined} aria-hidden="true">
      <span style={{ width: `${Math.min(100, Math.round((count / target) * 100))}%` }} />
    </span>
  )
}
