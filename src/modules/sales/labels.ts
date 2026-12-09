/** Date helpers for the Sales screens, in India dates like the server. */

/** Today's India month as YYYY-MM. */
export function indiaMonth(): string {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }).slice(0, 7)
}

export function monthLabel(month: string): string {
  const [year, monthNumber] = month.split('-').map(Number) as [number, number]
  return new Date(year, monthNumber - 1, 1).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })
}

export function dayLabel(date: string): string {
  const [year, month, day] = date.split('-').map(Number) as [number, number, number]
  return new Date(year, month - 1, day).toLocaleDateString('en-IN', { day: 'numeric', month: 'long' })
}

/** This month back a year and the next two, for the month pickers. */
export function monthOptions(): Array<{ value: string; label: string }> {
  const now = new Date()
  return Array.from({ length: 15 }, (_, index) => {
    const date = new Date(now.getFullYear(), now.getMonth() - 12 + index, 1)
    const value = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
    return { value, label: date.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }) }
  })
}

/** The month before a YYYY-MM month, as its name ("November"). */
export function previousMonthName(month: string): string {
  const [year, monthNumber] = month.split('-').map(Number) as [number, number]
  return new Date(year, monthNumber - 2, 1).toLocaleDateString('en-IN', { month: 'long' })
}

/** A YYYY-MM-DD date as "5 Dec". */
export function shortDay(date: string): string {
  const [year, month, day] = date.split('-').map(Number) as [number, number, number]
  return new Date(year, month - 1, day).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
}

/** The month before a YYYY-MM month, as YYYY-MM. */
export function previousMonth(month: string): string {
  const [year, monthNumber] = month.split('-').map(Number) as [number, number]
  const date = new Date(year, monthNumber - 2, 1)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}
