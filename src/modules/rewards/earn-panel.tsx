import { getPointsRules, pointsLabel } from '@/api/points'
import { EmptyState } from '@/defaultcomponents/empty-state'
import { Loader } from '@/defaultcomponents/loader'
import { useLoad } from '@/lib/use-load'

/** What gives points, as the checklists are set now; read only (admin changes them in Checklists). */
export function EarnPanel({ isAdmin }: { isAdmin: boolean }) {
  const view = useLoad('rewards-rules', getPointsRules)
  if (view.error) return <p className="user-form__error" role="alert">{view.error}</p>
  if (!view.data) return <Loader fill label="Loading how to earn…" />
  const giving = view.data.checklists.filter((list) => list.points)
  const without = view.data.checklists.filter((list) => !list.points)
  if (!giving.length) {
    return (
      <div className="clients-empty">
        <EmptyState message="Nothing gives points yet" detail={isAdmin ? 'Open Checklists, then Edit checklists, to give items points.' : 'Points appear here once admin sets them.'} />
      </div>
    )
  }
  return (
    <div className="reward-earn">
      <p className="reward-earn__intro">
        When a salon’s day gets its final approval, each checklist gives its points to every staff member and the manager of that salon.
      </p>
      <ul className="reward-earn__grid" aria-label="Checklists that give points">
        {giving.map((list) => (
          <li key={list.id} className="reward-card">
            <div className="reward-days__head">
              <h3>{list.name}</h3>
              <span>{pointsLabel(list.points!)} a day</span>
            </div>
            <ul className="reward-days__list">
              {list.items.filter((item) => item.points).map((item) => (
                <li key={item.id}>
                  <span className="reward-row__text">{item.text}</span>
                  <span className="reward-row__points">+{item.points}</span>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
      {isAdmin && without.length > 0 && (
        <p className="reward-earn__intro">No points set: {without.map((list) => list.name).join(', ')}. Set them in Checklists, under Edit checklists.</p>
      )}
    </div>
  )
}
