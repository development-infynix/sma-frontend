import { Checkbox, CheckboxIndicator } from '@ui-sdk/react/checkbox'
import { Check } from 'lucide-react'
import type { Day } from '@/api/checklists'

type DayListsProps = {
  day: Day
  /** Leave out for a read-only view. */
  onTick?: (itemId: string, checked: boolean) => void
  /** Items being saved. */
  busy?: ReadonlySet<string>
  /** One column (inside a drawer). */
  stacked?: boolean
}

/** The day's lists as cards; each item a large tick target. */
export function DayLists({ day, onTick, busy, stacked = false }: DayListsProps) {
  if (day.lists.length === 0) {
    return <p className="table-card table-card__empty">Nothing was ticked on this day.</p>
  }
  return (
    <div className={stacked ? 'day-lists day-lists--stacked' : 'day-lists'}>
      {day.lists.map((list) => {
        const done = list.items.filter((item) => item.checked).length
        return (
          <section key={list.id} className="drawer-card" aria-labelledby={`list-${list.id}`}>
            <h3 id={`list-${list.id}`} className="drawer-card__title day-lists__title">
              <span>{list.name}</span>
              <span className="data-table__num">
                {done}/{list.items.length}
              </span>
            </h3>
            <ul className="day-items">
              {list.items.map((item) => (
                <li key={item.id}>
                  <label className="day-item" data-checked={item.checked || undefined}>
                    <Checkbox
                      className="day-item__box"
                      checked={item.checked}
                      readOnly={!onTick}
                      disabled={!onTick || busy?.has(item.id)}
                      onCheckedChange={(checked) => onTick?.(item.id, checked === true)}
                    >
                      <CheckboxIndicator className="day-item__tick">
                        <Check aria-hidden="true" size={16} strokeWidth={3} />
                      </CheckboxIndicator>
                    </Checkbox>
                    <span>{item.text}</span>
                  </label>
                </li>
              ))}
            </ul>
          </section>
        )
      })}
    </div>
  )
}
