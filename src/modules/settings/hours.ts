/** "09:30" as "9:30 am". */
export function formatTime(time: string): string {
  const [hour = 0, minute = 0] = time.split(':').map(Number)
  return `${hour % 12 || 12}:${String(minute).padStart(2, '0')} ${hour < 12 ? 'am' : 'pm'}`
}

/** Why these hours cannot be saved, or null. Both are HH:MM, or blank for "not set". */
export function hoursError(openTime: string, closeTime: string): string | null {
  return openTime && closeTime && closeTime <= openTime
    ? 'Closing time must be after opening time.'
    : null
}
