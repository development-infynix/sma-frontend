import { formatTime } from './hours'

/** A salon's hours in words: "9:30 am – 8:00 pm", or which part is not set. */
export function SalonHours({ openTime, closeTime }: { openTime?: string | null; closeTime?: string | null }) {
  if (!openTime && !closeTime) return <span className="muted">Not set</span>
  return (
    <>
      {openTime ? formatTime(openTime) : 'Not set'} – {closeTime ? formatTime(closeTime) : 'Not set'}
    </>
  )
}
