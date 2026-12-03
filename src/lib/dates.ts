/** Day-level dates are India calendar dates, YYYY-MM-DD, as on the server. */
export function todayInKolkata(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now)
}

export function addDays(date: string, days: number): string {
  const day = new Date(`${date}T00:00:00.000Z`)
  day.setUTCDate(day.getUTCDate() + days)
  return day.toISOString().slice(0, 10)
}

/** The month's first and last day (or today, if the month is not over). */
export function monthRange(month: string, today = todayInKolkata()): [string, string] {
  const first = `${month}-01`
  const last = addDays(`${addDays(first, 31).slice(0, 7)}-01`, -1)
  return [first, last < today ? last : today]
}

/** 2026-11 → 2026-10 / 2026-12. */
export function shiftMonth(month: string, by: number): string {
  const day = new Date(`${month}-01T00:00:00.000Z`)
  day.setUTCMonth(day.getUTCMonth() + by)
  return day.toISOString().slice(0, 7)
}

/** "November 2026" */
export function formatMonth(month: string): string {
  return new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(`${month}-01T00:00:00.000Z`),
  )
}

/** "Wed, 3 Dec" */
export function formatDay(date: string): string {
  return new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(
    new Date(`${date}T00:00:00.000Z`),
  )
}

/** "9:42 am", India time. */
export function formatTime(iso: string): string {
  return new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' }).format(new Date(iso))
}
