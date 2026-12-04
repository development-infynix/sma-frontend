import { useState } from 'react'
import {
  Calendar,
  CalendarDay,
  CalendarGrid,
  CalendarHeading,
  CalendarNext,
  CalendarPrevious,
  CalendarWeekday,
  CalendarWeekdays,
  CalendarWeeks,
} from '@ui-sdk/react/calendar'
import { Popover, PopoverContent, PopoverTrigger } from '@ui-sdk/react/popover'
import { Button } from '@ui-sdk/react/button'
import { CalendarDays, ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react'

/** "3 Dec 2026" */
function dateLabel(date: string): string {
  return new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(`${date}T00:00:00Z`),
  )
}

type DateButtonProps = {
  /** The chosen day, YYYY-MM-DD. */
  value: string
  onChange: (date: string) => void
  /** The last day that can be picked (today). */
  max: string
  label?: string
}

/**
 * An icon-only button that opens a month calendar (ui-sdk Calendar in a Popover). One press
 * picks a day from any month and closes it; Reset in its footer goes back to today.
 */
export function DateButton({ value, onChange, max, label = 'Date' }: DateButtonProps) {
  const [open, setOpen] = useState(false)
  const pick = (date: string) => {
    onChange(date)
    setOpen(false)
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        className="btn settings-tabs__action settings-tabs__action--icon date-range__trigger"
        data-variant="primary"
        aria-label={`${label}: ${dateLabel(value)}`}
        title={dateLabel(value)}
      >
        <CalendarDays aria-hidden="true" size={18} />
      </PopoverTrigger>
      <PopoverContent className="date-range__popup" align="end" sideOffset={6} aria-label={`Choose ${label.toLowerCase()}`}>
        <Calendar
          mode="single"
          value={value}
          max={max}
          today={max}
          defaultMonth={value.slice(0, 7)}
          onValueChange={(next) => {
            if (typeof next === 'string') pick(next)
          }}
        >
          <div className="date-range__head">
            <CalendarPrevious className="date-range__nav" aria-label="Previous month">
              <ChevronLeft aria-hidden="true" size={18} />
            </CalendarPrevious>
            <CalendarHeading className="date-range__heading" />
            <CalendarNext className="date-range__nav" aria-label="Next month">
              <ChevronRight aria-hidden="true" size={18} />
            </CalendarNext>
          </div>
          <CalendarGrid className="date-range__grid">
            <CalendarWeekdays>{(index) => <CalendarWeekday index={index} />}</CalendarWeekdays>
            <CalendarWeeks>{(cell) => <CalendarDay value={cell.date} />}</CalendarWeeks>
          </CalendarGrid>
        </Calendar>
        <div className="date-range__foot">
          <p className="date-range__hint">Showing {dateLabel(value)} and the days before it.</p>
          <Button
            className="btn drawer-action"
            data-variant="secondary"
            type="button"
            title="Back to today"
            disabled={value === max}
            onClick={() => pick(max)}
          >
            <RotateCcw aria-hidden="true" size={14} />
            Reset
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  )
}
