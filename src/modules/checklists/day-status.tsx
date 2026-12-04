import type { DayStatus } from '@/api/checklists'

const labels: Record<DayStatus, [string, string]> = {
  submitted: ['Submitted', 'pill--ok'],
  in_progress: ['In progress', 'pill--warn'],
  not_started: ['Not started', 'pill--none'],
  missed: ['Missed', 'pill--bad'],
  exempt: ['Off day', 'pill--off'],
}

export function DayStatusPill({ status }: { status: DayStatus }) {
  const [label, tone] = labels[status]
  return <span className={`pill ${tone}`}>{label}</span>
}

/** "18/22" with a thin bar; the bar is decoration, the numbers carry the meaning. */
export function DayProgress({ done, total }: { done: number; total: number }) {
  if (total === 0) return <span className="data-table__num">—</span>
  const percent = Math.round((done / total) * 100)
  return (
    <span className="day-progress">
      <span className="day-progress__bar" aria-hidden="true">
        <span style={{ width: `${percent}%` }} data-full={percent === 100 || undefined} />
      </span>
      <span className="data-table__num">{`${done}/${total}`}</span>
    </span>
  )
}
