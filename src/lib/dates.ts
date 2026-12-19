/** Day-level dates are India calendar dates, YYYY-MM-DD, as on the server. */
export function todayInKolkata(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now)
}

export function weekdayInKolkata(now = new Date()): number {
  return new Date(`${todayInKolkata(now)}T00:00:00.000Z`).getUTCDay()
}

export function isAfterKolkataTime(time: string | null, now = new Date()): boolean {
  if (!time) return false
  return now.getTime() > new Date(`${todayInKolkata(now)}T${time}:00+05:30`).getTime()
}

/** The time now in India as HH:MM (24 hours). */
export function nowInKolkata(now = new Date()): string {
  return new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(now)
}

export function addDays(date: string, days: number): string {
  const day = new Date(`${date}T00:00:00.000Z`)
  day.setUTCDate(day.getUTCDate() + days)
  return day.toISOString().slice(0, 10)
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

/** "16:00" → "4:00 pm". */
export function clockLabel(time: string): string {
  const [hours, minutes] = time.split(':').map(Number) as [number, number]
  return `${hours % 12 === 0 ? 12 : hours % 12}:${String(minutes).padStart(2, '0')} ${hours < 12 ? 'am' : 'pm'}`
}
