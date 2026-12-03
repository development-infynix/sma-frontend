import { ChevronLeft, ChevronRight } from 'lucide-react'
import { formatMonth, shiftMonth, todayInKolkata } from '@/lib/dates'

/** ‹ November 2026 › in the table footer: one month per page, loaded from the server. */
export function MonthPager({ month, onChange }: { month: string; onChange: (month: string) => void }) {
  const current = todayInKolkata().slice(0, 7)
  return (
    <span className="month-pager" role="group" aria-label="Month">
      <button type="button" className="month-pager__step" aria-label="Previous month" title="Previous month" onClick={() => onChange(shiftMonth(month, -1))}>
        <ChevronLeft aria-hidden="true" size={16} />
      </button>
      <span className="month-pager__label" aria-live="polite">{formatMonth(month)}</span>
      <button
        type="button"
        className="month-pager__step"
        aria-label="Next month"
        title="Next month"
        disabled={month >= current}
        onClick={() => onChange(shiftMonth(month, 1))}
      >
        <ChevronRight aria-hidden="true" size={16} />
      </button>
    </span>
  )
}
