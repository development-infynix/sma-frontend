import { useState } from 'react'
import { tickItem, type Day } from '@/api/checklists'
import { ApiError } from '@/api/session'
import { formatTime } from '@/lib/dates'
import { DayLists } from './day-lists'

/**
 * The salon manager's checklist for today. The page holds the day, so its Submit button can
 * sit in the tab row; this saves each tick and reports the saved day back.
 */
export function TodayChecklist({
  day,
  onDay,
  onBusyChange,
}: {
  day: Day
  onDay: (day: Day) => void
  onBusyChange?: (busy: boolean) => void
}) {
  const [busy, setBusy] = useState<ReadonlySet<string>>(new Set())
  const [error, setError] = useState<string | null>(null)
  const submitted = day.status === 'submitted'

  function mark(itemId: string, on: boolean) {
    setBusy((current) => {
      const next = new Set(current)
      if (on) next.add(itemId)
      else next.delete(itemId)
      onBusyChange?.(next.size > 0)
      return next
    })
  }

  async function tick(itemId: string, checked: boolean) {
    mark(itemId, true)
    setError(null)
    try {
      onDay(await tickItem(day.salonId, day.date, itemId, checked))
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Could not save that tick. Try again.')
    } finally {
      mark(itemId, false)
    }
  }

  return (
    <div className="today-checklist">
      {submitted && day.submittedAt && (
        <p className="drawer-notice" role="status">
          Submitted at {formatTime(day.submittedAt)}{day.submittedByName ? ` by ${day.submittedByName}` : ''}. It can no longer be changed.
        </p>
      )}
      {error && (
        <p className="user-form__error" role="alert">
          {error}
        </p>
      )}
      <DayLists day={day} onTick={submitted ? undefined : (itemId, checked) => void tick(itemId, checked)} busy={busy} />
    </div>
  )
}
