import type { Badge } from '@/api/calendar'
import { BADGE_LABEL } from './labels'

/** An announcement's badge pill (a notice's or an event's): each badge carries its own colour (`.notice-badge--…` in app.css). */
export function BadgePill({ badge }: { badge: Badge | null | undefined }) {
  if (!badge) return null
  return <span className={`notice-badge notice-badge--${badge}`}>{BADGE_LABEL[badge]}</span>
}

/** @deprecated Use BadgePill. */
export const NoticeBadgePill = BadgePill
