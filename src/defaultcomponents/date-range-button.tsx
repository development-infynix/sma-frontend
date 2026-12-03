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
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react'

export type DateRange = [string, string]

/** "27 Nov – 3 Dec", or one date when both ends match. */
function rangeLabel([from, to]: DateRange): string {
  const short = (date: string) =>
    new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`))
  return from === to ? short(from) : `${short(from)} – ${short(to)}`
}

type DateRangeButtonProps = {
  value: DateRange
  onChange: (range: DateRange) => void
  /** The first and last day that can be picked, as YYYY-MM-DD. */
  min?: string
  max: string
  /** Shown in the popup while the days are narrowed: back to the whole span. */
  onReset?: () => void
  /** The longest range, counting both ends. */
  maxDays?: number
  label?: string
}

/**
 * An icon-only button that opens a calendar (ui-sdk Calendar in a Popover, range mode).
 * One press shows that day at once; pressing a second day makes it a range and closes.
 */
export function DateRangeButton({ value, onChange, min, max, maxDays, onReset, label = 'Days' }: DateRangeButtonProps) {
  const [open, setOpen] = useState(false)
  // What the calendar shows while open; a first press sets both ends to that day.
  const [shown, setShown] = useState<DateRange>(value)

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        if (next) setShown(value)
        setOpen(next)
      }}
    >
      <PopoverTrigger
        className="btn settings-tabs__action settings-tabs__action--icon date-range__trigger"
        data-variant="primary"
        aria-label={`${label}: ${rangeLabel(value)}`}
        title={rangeLabel(value)}
      >
        <CalendarDays aria-hidden="true" size={18} />
      </PopoverTrigger>
      <PopoverContent className="date-range__popup" align="end" sideOffset={6} aria-label={`Choose ${label.toLowerCase()}`}>
        <Calendar
          mode="range"
          value={shown}
          min={min}
          max={max}
          today={max}
          maxDays={maxDays}
          defaultMonth={value[1].slice(0, 7)}
          onAnchorChange={(anchor) => {
            // First press: that one day, shown straight away; the calendar stays open for an end.
            if (anchor) {
              setShown([anchor, anchor])
              onChange([anchor, anchor])
            }
          }}
          onValueChange={(next) => {
            if (Array.isArray(next) && next.length === 2) {
              const range: DateRange = [next[0]!, next[1]!]
              setShown(range)
              onChange(range)
              if (range[0] !== range[1]) setOpen(false)
            }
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
        <p className="date-range__hint">
          Showing {rangeLabel(shown)}. Press a day to see it; press another to see every day between.
        </p>
        {onReset && (
          <button
            type="button"
            className="date-range__reset"
            onClick={() => {
              onReset()
              setOpen(false)
            }}
          >
            Show the whole month
          </button>
        )}
      </PopoverContent>
    </Popover>
  )
}
