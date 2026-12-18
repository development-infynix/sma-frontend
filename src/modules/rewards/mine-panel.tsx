import { getMyPoints } from '@/api/points'
import { EmptyState } from '@/defaultcomponents/empty-state'
import { Loader } from '@/defaultcomponents/loader'
import { useLoad } from '@/lib/use-load'
import { monthLabel } from '@/modules/sales/labels'
import { AwardList, ShareTile } from './award-list'

/** The signed-in person's month: the total and what gave it on the left, every award on the right. */
export function MinePanel({ month }: { month: string }) {
  const view = useLoad(`rewards-mine:${month}`, () => getMyPoints(month))
  if (view.error) return <p className="user-form__error" role="alert">{view.error}</p>
  if (!view.data) return <Loader fill label="Loading your points…" />
  const { total, awards } = view.data
  if (!awards.length) {
    return (
      <div className="clients-empty">
        <EmptyState art="targets" message={`No points in ${monthLabel(month)}`} detail="Points arrive once your salon’s checklists for a day get their final approval." />
      </div>
    )
  }

  const byName = new Map<string, number>()
  for (const award of awards) byName.set(award.label, (byName.get(award.label) ?? 0) + award.points)
  const sources = [...byName].map(([name, points]) => ({ key: name, name, points })).sort((a, b) => b.points - a.points)
  const days = new Set(awards.map((award) => award.earnedOn)).size

  return (
    <div className="sales-board reward-board">
      <div className="sales-tiles">
        <div className="leaves-tile sales-tile">
          <span className="leaves-tile__label">Points in {monthLabel(month)}</span>
          <span className="leaves-tile__value reward-total">{total}</span>
          <span className="sales-tile__note">Earned on {days} day{days === 1 ? '' : 's'}</span>
        </div>
        <ShareTile title="Where they came from" rows={sources} />
      </div>
      <div className="reward-card">
        <AwardList awards={awards} />
      </div>
    </div>
  )
}
