import { useState } from 'react'
import { pointsLabel, type PointsInsights } from '@/api/points'

type Salon = PointsInsights['salons'][number]
/** The chart colours there are (tokens.css, --series-1…8). */
const COLOURS = 8
const RADIUS = 70
const ROUND = 2 * Math.PI * RADIUS
/** The space between two slices. */
const GAP = 2

const number = (value: number) => value.toLocaleString('en-IN')

/** Points by salon: a slice each, beside a list with every figure. Pointing at either picks the salon out. */
export function SalonDonut(props: { salons: Salon[] }) {
  // By name, so a salon keeps its place and colour every month, whatever its rank.
  const salons = [...props.salons].sort((a, b) => a.name.localeCompare(b.name))
  const [active, setActive] = useState<string | null>(null)
  const total = salons.reduce((sum, salon) => sum + salon.points, 0)
  const colour = (index: number) => (index < COLOURS ? `var(--series-${index + 1})` : 'var(--muted-2)')
  const slices = salons
    .map((salon, index) => ({
      salon,
      colour: colour(index),
      start: total ? (salons.slice(0, index).reduce((sum, each) => sum + each.points, 0) / total) * ROUND : 0,
    }))
    .filter(({ salon }) => salon.points > 0)
  const picked = salons.find((salon) => salon.id === active)

  return (
    <section className="leaves-tile sales-tile reward-salons" aria-label="Points by salon">
      <h2 className="leaves-tile__label reward-share__title">Points by salon</h2>
      <div className="reward-donut" onPointerLeave={() => setActive(null)}>
        <div className="reward-donut__ring" aria-hidden="true">
          <svg viewBox="0 0 180 180">
            {slices.map(({ salon, colour: stroke, start }) => {
              const length = (salon.points / total) * ROUND
              const shown = slices.length > 1 ? Math.max(1, length - GAP) : length
              return (
                <circle
                  key={salon.id}
                  cx="90"
                  cy="90"
                  r={RADIUS}
                  stroke={stroke}
                  strokeDasharray={`${shown} ${ROUND - shown}`}
                  strokeDashoffset={-start}
                  data-dim={(active !== null && active !== salon.id) || undefined}
                  onPointerEnter={() => setActive(salon.id)}
                />
              )
            })}
          </svg>
          <div className="reward-donut__middle">
            <strong>{number(picked ? picked.points : total)}</strong>
            <span>{picked ? picked.name : 'points'}</span>
          </div>
        </div>
        <ul className="reward-donut__list">
          {salons.map((salon, index) => (
            <li key={salon.id} data-active={active === salon.id || undefined} onPointerEnter={() => setActive(salon.id)}>
              <span className="reward-donut__dot" aria-hidden="true" style={{ background: colour(index) }} />
              <span className="reward-donut__name">
                {salon.name}
                {salon.people > 0 && <span className="reward-row__meta"> {pointsLabel(Math.round(salon.points / salon.people))} a person</span>}
              </span>
              <strong>{number(salon.points)}</strong>
              <span className="reward-donut__share">{total ? Math.round((salon.points / total) * 100) : 0}%</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
