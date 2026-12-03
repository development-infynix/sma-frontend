import { useState, type ReactNode } from 'react'
import type { DaySummary } from '@/api/checklists'
import { EmptyState } from '@/defaultcomponents/empty-state'
import { formatDay, formatTime } from '@/lib/dates'
import { DayDrawer } from './day-drawer'
import { DayProgress, DayStatusPill } from './day-status'

/** Salon days, newest first (design.md §5 Table). A row opens that day, read only. */
export function DaysTable({
  days,
  showSalon = true,
  pager,
  empty = 'No days here: the salons were not in the app yet.',
}: {
  days: DaySummary[]
  showSalon?: boolean
  pager?: ReactNode
  /** Shown inside the table, which keeps its full height when there are no rows. */
  empty?: string
}) {
  const [selected, setSelected] = useState<DaySummary | null>(null)
  const columns = showSalon ? 6 : 5

  return (
    <>
      <div className="table-card">
        <div className="data-table-wrap">
          <table className={`data-table days-table${showSalon ? '' : ' days-table--own'}`}>
            <thead>
              <tr>
                <th scope="col">Day</th>
                {showSalon && <th scope="col">Salon</th>}
                <th scope="col">Manager</th>
                <th scope="col">Ticked</th>
                <th scope="col">Status</th>
                <th scope="col">Submitted</th>
              </tr>
            </thead>
            <tbody tabIndex={0}>
              {days.length === 0 && (
                <tr className="days-table__empty">
                  <td colSpan={columns}>
                    <EmptyState message={empty} />
                  </td>
                </tr>
              )}
              {days.map((day) => (
                <tr key={`${day.salonId}-${day.date}`} className="data-table__row--link" onClick={() => setSelected(day)}>
                  <td data-label="Day" className="data-table__name">
                    <button
                      type="button"
                      className="row-link"
                      onClick={(event) => {
                        event.stopPropagation()
                        setSelected(day)
                      }}
                    >
                      {formatDay(day.date)}
                    </button>
                  </td>
                  {showSalon && <td data-label="Salon">{day.salonName}</td>}
                  <td data-label="Manager">{day.managerName ?? '—'}</td>
                  <td data-label="Ticked">
                    <DayProgress done={day.done} total={day.total} />
                  </td>
                  <td data-label="Status">
                    <DayStatusPill status={day.status} />
                  </td>
                  <td data-label="Submitted" className="data-table__num">
                    {day.submittedAt ? formatTime(day.submittedAt) : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={columns}>
                  <div className="data-table__foot">
                    <span className="data-table__total">{days.length} {showSalon ? (days.length === 1 ? 'salon day' : 'salon days') : days.length === 1 ? 'day' : 'days'}</span>
                    {/* The month selector sits on the right, where other tables put their stats. */}
                    {pager}
                  </div>
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
      <DayDrawer summary={selected} onClose={() => setSelected(null)} />
    </>
  )
}
