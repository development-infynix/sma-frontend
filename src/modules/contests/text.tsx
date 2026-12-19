import type { ContestStatus, EntryStatus } from '@/api/contests'

const pills: Record<ContestStatus | EntryStatus, [string, string]> = {
  upcoming: ['Upcoming', 'pill--none'],
  live: ['Live', 'pill--ok'],
  on_hold: ['On hold', 'pill--warn'],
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

export function Bar({ count, target, done }: { count: number; target: number; done: boolean }) {
  return (
    <span className="sales-card__bar contest-bar" data-done={done || undefined} aria-hidden="true">
      <span style={{ width: `${Math.min(100, Math.round((count / target) * 100))}%` }} />
    </span>
  )
}
