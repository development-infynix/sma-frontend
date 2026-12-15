import type { ComponentType } from 'react'
import {
  AlarmClock,
  ArrowRightLeft,
  Ban,
  Check,
  CircleAlert,
  CirclePause,
  CirclePlay,
  Clock,
  Cog,
  FileUp,
  Pencil,
  Plus,
  RotateCcw,
  Send,
  Undo2,
  X,
} from 'lucide-react'

/** How a step reads at a glance: coral for progress, red for a stop, amber for a wait, blue for a change. */
export type HistoryTone = 'accent' | 'info' | 'warn' | 'bad' | 'neutral'
type Icon = ComponentType<{ size?: number; strokeWidth?: number; 'aria-hidden'?: boolean | 'true' }>

const STYLE: Record<string, { icon: Icon; tone: HistoryTone }> = {
  created: { icon: Plus, tone: 'accent' },
  imported: { icon: FileUp, tone: 'accent' },
  updated: { icon: Pencil, tone: 'info' },
  edited: { icon: Pencil, tone: 'info' },
  start: { icon: CirclePlay, tone: 'info' },
  submit: { icon: Send, tone: 'info' },
  approve: { icon: Check, tone: 'accent' },
  complete: { icon: Check, tone: 'accent' },
  reject: { icon: RotateCcw, tone: 'bad' },
  hold: { icon: CirclePause, tone: 'warn' },
  resume: { icon: CirclePlay, tone: 'info' },
  hold_ended: { icon: CirclePlay, tone: 'info' },
  request_cancel: { icon: Ban, tone: 'warn' },
  approve_cancel: { icon: Ban, tone: 'bad' },
  decline_cancel: { icon: X, tone: 'neutral' },
  withdraw_cancel: { icon: Undo2, tone: 'neutral' },
  cancel: { icon: Ban, tone: 'bad' },
  revoke: { icon: Ban, tone: 'bad' },
  request_extension: { icon: AlarmClock, tone: 'warn' },
  approve_extension: { icon: AlarmClock, tone: 'accent' },
  extend: { icon: AlarmClock, tone: 'accent' },
  decline_extension: { icon: X, tone: 'neutral' },
  withdraw_extension: { icon: Undo2, tone: 'neutral' },
  extension_closed: { icon: Clock, tone: 'neutral' },
  reassign: { icon: ArrowRightLeft, tone: 'info' },
  failed: { icon: CircleAlert, tone: 'bad' },
}

export type HistoryItem = {
  id: string
  /** The logged action, which picks the checkpoint's icon and colour. */
  action: string
  title: string
  /** e.g. "Assigned → In progress". */
  change?: { from: string; to: string } | null
  note?: string | null
  /** Null for the system (the background job). */
  actor: string | null
  /** Already formatted, e.g. "9 Dec 2026, 4:05 pm". */
  at: string
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/)
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? (parts.at(-1)?.[0] ?? '') : '')).toUpperCase() || '?'
}

/**
 * A History tab (calendar events, clients): newest first, one card per step on a timeline, each with
 * a checkpoint circle showing what kind of step it was. The newest checkpoint is ringed.
 */
export function HistoryTimeline({ items }: { items: HistoryItem[] }) {
  return (
    <ol className="history">
      {items.map((item, index) => {
        const style = STYLE[item.action] ?? { icon: Clock, tone: 'neutral' as const }
        const Glyph = style.icon
        return (
          <li key={item.id} className="history__item" data-tone={style.tone} data-latest={index === 0 || undefined}>
            <span className="history__dot" aria-hidden="true">
              <Glyph size={14} strokeWidth={2.5} aria-hidden="true" />
            </span>
            <div className="history__card">
              <p className="history__title">{item.title}</p>
              {item.change && (
                <p className="history__change">
                  <span className="history__status">{item.change.from}</span>
                  <span aria-label="to">→</span>
                  <span className="history__status history__status--to">{item.change.to}</span>
                </p>
              )}
              {item.note && <p className="history__note">{item.note}</p>}
              <p className="history__meta">
                <span className="history__actor">
                  <span className="history__avatar" aria-hidden="true">{item.actor ? initials(item.actor) : <Cog size={11} strokeWidth={2.5} aria-hidden="true" />}</span>
                  {item.actor ?? 'System'}
                </span>
                <span className="history__time">{item.at}</span>
              </p>
            </div>
          </li>
        )
      })}
    </ol>
  )
}
