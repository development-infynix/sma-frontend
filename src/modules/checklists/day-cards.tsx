import { useState, type ReactNode } from 'react'
import type { Day, DaySummary } from '@/api/checklists'
import type { Role } from '@/api/session'
import { EmptyState } from '@/defaultcomponents/empty-state'
import { clockLabel, formatDay, formatTime } from '@/lib/dates'
import { DayDrawer } from './day-drawer'
import { DayStatusPill } from './day-status'

/**
 * Salon days as cards (every role, every screen size): grouped under each
 * date when several salons show. A card opens that day, read only.
 */
export function DayCards({
  days,
  showSalon = true,
  footer,
  role,
  onDayChanged,
  empty = 'No days here: the salons were not in the app yet.',
}: {
  days: DaySummary[]
  showSalon?: boolean
  /** Under the cards: Load earlier days. */
  footer?: ReactNode
  /** Who is looking: whose turn it is to approve. */
  role: Role
  /** A day changed in its drawer (approved). */
  onDayChanged?: (day: Day) => void
  empty?: string
}) {
  const [selected, setSelected] = useState<DaySummary | null>(null)
  // Newest first, as the server sends them; one group per date.
  const groups: Array<{ date: string; days: DaySummary[] }> = []
  for (const day of days) {
    const last = groups.at(-1)
    if (last?.date === day.date) last.days.push(day)
    else groups.push({ date: day.date, days: [day] })
  }

  const card = (day: DaySummary) => {
    const percent = day.total === 0 ? 0 : Math.round((day.done / day.total) * 100)
    return (
      <li key={`${day.salonId}-${day.date}`}>
        <button type="button" className="role-card day-card" onClick={() => setSelected(day)}>
          <span className="day-card__top">
            <span className="role-card__name day-card__title" title={showSalon ? day.salonName : undefined}>
              {showSalon ? day.salonName : formatDay(day.date)}
            </span>
            <DayStatusPill status={day.status} />
          </span>
          <span className="role-card__meta">{day.managerName ?? 'Nobody started it'}</span>
          <span className="list-card__progress" aria-hidden="true">
            <span style={{ width: `${percent}%` }} />
          </span>
          <span className="day-card__bottom">
            <span className="role-card__count">{day.total === 0 ? 'Nothing ticked' : `${day.done} of ${day.total} ticked`}</span>
            {day.submittedAt && <span className="role-card__meta">Submitted {formatTime(day.submittedAt)}</span>}
          </span>
          {day.approval && (
            <span className="day-card__approval" data-approval={day.approval}>
              {day.approval === 'rejected'
                ? `Rejected by ${day.rejectedBy ?? 'someone'}`
                : !day.approvalOpen && day.submitBy && day.approval !== 'approved'
                ? `Approval opens at ${clockLabel(day.submitBy)}`
                : day.approval === 'approved'
                ? 'Approved'
                : day.approval === 'expired'
                  ? 'Not approved in time'
                : (role === 'cluster' && day.approval === 'waiting_cluster') || (role === 'admin' && day.approval === 'waiting_admin')
                  ? 'Waiting for you to approve'
                  : day.approval === 'waiting_cluster'
                    ? 'Waiting for the cluster manager'
                    : day.needsCluster
                      ? role === 'cluster'
                        ? 'You approved · waiting for admin'
                        : 'Cluster manager approved · waiting for admin'
                      : 'Waiting for admin'}
            </span>
          )}
        </button>
      </li>
    )
  }

  return (
    <div className="day-cards-view">
      <div className="day-cards">
        {days.length === 0 ? (
          <div className="day-cards__empty">
            <EmptyState message={empty} />
          </div>
        ) : showSalon ? (
          groups.map((group) => (
            <section key={group.date} className="day-cards__group" aria-label={formatDay(group.date)}>
              <h3 className="day-cards__date">{formatDay(group.date)}</h3>
              <ul className="role-cards day-cards__grid">{group.days.map(card)}</ul>
            </section>
          ))
        ) : (
          <ul className="role-cards day-cards__grid">{days.map(card)}</ul>
        )}
      </div>
      {footer}
      <DayDrawer
        summary={selected}
        role={role}
        onClose={() => setSelected(null)}
        onChanged={(changed) => onDayChanged?.(changed)}
      />
    </div>
  )
}
