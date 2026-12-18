import { Star } from 'lucide-react'
import { pointsLabel, type PointAward } from '@/api/points'
import { formatDay, todayInKolkata } from '@/lib/dates'

/** What gave an award, as people read it. */
const SOURCES: Record<string, string> = { checklist: 'Checklist', approval: 'Approval', rejection: 'Rejection', target: 'Sales' }

/** A day, with its year once that is not this one. */
const dayName = (date: string) => (date.slice(0, 4) === todayInKolkata().slice(0, 4) ? formatDay(date) : `${formatDay(date)} ${date.slice(0, 4)}`)

/** Awards as a History thread: a step for each day they were earned, newest first, with its total. */
export function AwardList({ awards }: { awards: PointAward[] }) {
  const days: Array<{ date: string; total: number; awards: PointAward[] }> = []
  for (const award of awards) {
    const last = days[days.length - 1]
    if (last?.date === award.earnedOn) {
      last.awards.push(award)
      last.total += award.points
    } else {
      days.push({ date: award.earnedOn, total: award.points, awards: [award] })
    }
  }
  return (
    <ol className="history reward-thread" aria-label="Points by day">
      {days.map((day, index) => (
        <li key={day.date} className="history__item" data-tone="accent" data-latest={index === 0 || undefined}>
          <span className="history__dot" aria-hidden="true">
            <Star size={14} strokeWidth={2.5} aria-hidden="true" />
          </span>
          <div className="history__card">
            <div className="reward-days__head">
              <h3>{dayName(day.date)}</h3>
              <span>{pointsLabel(day.total)}</span>
            </div>
            <ul className="reward-days__list">
              {day.awards.map((award) => (
                <li key={award.id}>
                  <span className="reward-row__text">
                    <span className="reward-row__name">{award.label}</span>
                    <span className="reward-row__meta">
                      {[SOURCES[award.source] ?? award.source, award.salonName].filter(Boolean).join(' · ')}
                    </span>
                  </span>
                  <span className="reward-row__points">+{award.points}</span>
                </li>
              ))}
            </ul>
          </div>
        </li>
      ))}
    </ol>
  )
}

/** A tile of named amounts with a bar each, against the largest. */
export function ShareTile({ title, rows }: { title: string; rows: Array<{ key: string; name: string; meta?: string; points: number }> }) {
  const most = Math.max(1, ...rows.map((row) => row.points))
  return (
    <section className="leaves-tile sales-tile" aria-label={title}>
      <h2 className="leaves-tile__label reward-share__title">{title}</h2>
      <ul className="reward-share">
        {rows.map((row) => (
          <li key={row.key}>
            <span className="reward-share__line">
              <span>
                {row.name}
                {row.meta && <span className="reward-row__meta"> {row.meta}</span>}
              </span>
              <strong>{row.points.toLocaleString('en-IN')}</strong>
            </span>
            <span className="sales-card__bar" aria-hidden="true">
              <span style={{ width: `${(row.points / most) * 100}%` }} />
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}
