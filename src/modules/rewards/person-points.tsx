import { useEffect, useState } from 'react'
import { Button } from '@ui-sdk/react/button'
import { getPointsHistory, type PointAward } from '@/api/points'
import { EmptyState } from '@/defaultcomponents/empty-state'
import { Loader } from '@/defaultcomponents/loader'
import { useLoad } from '@/lib/use-load'
import { MonthFilter } from '@/modules/sales/filters'
import { indiaMonth, monthLabel } from '@/modules/sales/labels'
import { AwardList } from './award-list'

/** One person's points, this month first, then any month or all, newest first, 100 at a time (Settings, the user drawer's Points tab). `onTotal` reports the running total so the drawer can keep it in its footer. */
export function PersonPoints({ personId, onTotal }: { personId: string; onTotal?: (total: number | null) => void }) {
  // Opens on this month; '' is every month.
  const [month, setMonth] = useState(indiaMonth)
  return (
    <div className="person-off-days">
      <History key={month} personId={personId} month={month} onMonth={setMonth} onTotal={onTotal} />
    </div>
  )
}

function History({ personId, month, onMonth, onTotal }: {
  personId: string
  month: string
  onMonth: (month: string) => void
  onTotal?: (total: number | null) => void
}) {
  const [page, setPage] = useState(1)
  // The pages before the one loading; a day split between two pages joins up in the list.
  const [earlier, setEarlier] = useState<PointAward[]>([])
  const [total, setTotal] = useState<number | null>(null)
  const view = useLoad(`person-points:${personId}:${month || 'all'}:${page}`, () => getPointsHistory(personId, page, month || null))
  if (view.data && view.data.total !== total) setTotal(view.data.total)
  // The footer shows the whole total, whatever page is open.
  useEffect(() => {
    if (view.data) onTotal?.(view.data.total)
  }, [view.data, onTotal])
  // Leaving the tab, or its closing, takes the total away with it.
  useEffect(() => () => onTotal?.(null), [onTotal])
  const awards = [...earlier, ...(view.data?.awards ?? [])]

  return (
    <>
      <div className="staffs-person__bar">
        {/* The total stays in the drawer's footer, so only the month switch is here, on the right. */}
        <MonthFilter value={month} allLabel="All months" menuClassName="leaves-month-menu" onChange={onMonth} />
      </div>
      {total === 0 ? (
        <div className="staffs-person__empty">
          <EmptyState
            art="targets"
            message={month ? `No points in ${monthLabel(month)}` : 'No points yet'}
            detail={month ? 'Choose another month, or All months, above.' : 'Points show here as they are earned.'}
          />
        </div>
      ) : awards.length > 0 && <AwardList awards={awards} />}
      {view.error ? <p className="user-form__error" role="alert">{view.error}</p>
        : !view.data ? <Loader fill={!awards.length} label="Loading points…" />
        : view.data.hasMore && (
          <div className="staffs-more">
            <Button className="btn" data-variant="secondary" type="button" onClick={() => { setEarlier(awards); setPage(page + 1) }}>
              Load more
            </Button>
          </div>
        )}
    </>
  )
}
