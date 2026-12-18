import { useState } from 'react'
import { MdCheckCircle, MdChecklist } from 'react-icons/md'
import type { Day } from '@/api/checklists'
import { pointsLabel } from '@/api/points'
import { EmptyState } from '@/defaultcomponents/empty-state'
import { ListTickDrawer } from './list-tick-drawer'

type DayList = Day['lists'][number]

/**
 * The salon manager's checklist for today: a card per list; a card opens its drawer to tick
 * and save. The page holds the day, so Submit can sit in the tab row.
 */
export function TodayChecklist({ day, onDay }: { day: Day; onDay: (day: Day) => void }) {
  const [openId, setOpenId] = useState<string | null>(null)
  const submitted = day.status === 'submitted'
  const open = day.lists.find((list) => list.id === openId) ?? null

  // A day off (admin's config): no lists to fill in today.
  if (day.status === 'exempt') {
    return (
      <div className="day-cards__empty">
        <EmptyState art="off-day" message="It's an off day" detail="No checklists today. Enjoy the break." />
      </div>
    )
  }

  return (
    <div className="today-checklist">
      <ul className="role-cards list-cards">
        {day.lists.map((list: DayList) => {
          const done = list.items.filter((item) => item.checked).length
          const complete = done === list.items.length
          const sent = Boolean(list.submittedAt) || submitted
          const closed = day.fillClosed && !sent
          return (
            <li key={list.id}>
              <button
                type="button"
                className="role-card list-card"
                data-complete={complete || undefined}
                data-submitted={sent || undefined}
                onClick={() => setOpenId(list.id)}
              >
                <span className="role-card__icon" aria-hidden="true">
                  {sent || complete ? <MdCheckCircle size={22} /> : <MdChecklist size={22} />}
                </span>
                <span className="role-card__name">{list.name}</span>
                {list.points && <span className="list-card__points">+{pointsLabel(list.points)}</span>}
                <span className="role-card__meta">
                  {sent ? 'Submitted' : day.status === 'exempt' ? 'Off day' : closed ? 'Closed, not submitted' : complete ? 'All ticked, ready to submit' : `${list.items.length - done} left`}
                </span>
                <span className="list-card__progress" aria-hidden="true">
                  <span style={{ width: `${Math.round((done / Math.max(list.items.length, 1)) * 100)}%` }} />
                </span>
                <span className="role-card__count">
                  {done} of {list.items.length} ticked
                </span>
              </button>
            </li>
          )
        })}
      </ul>
      <ListTickDrawer day={day} list={open} readOnly={submitted || day.fillClosed} onClose={() => setOpenId(null)} onSaved={onDay} />
    </div>
  )
}
