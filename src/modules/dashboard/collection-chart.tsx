import { useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { rupees } from '@/api/sales'
import { formatDay } from '@/lib/dates'
import type { Collection } from './insights'

export type ChartView = 'total' | 'day' | 'table'

/** Before it is measured, and in tests. */
const SIZE = { width: 720, height: 248 }
const TOP = 12
const BOTTOM = 26
const LEFT = 48
const RIGHT = 10

/** ₹0, ₹25K, ₹1.5L: short enough for the axis. */
export function short(amount: number): string {
  const trim = (value: number) => String(Math.round(value * 100) / 100)
  if (amount >= 1e7) return `₹${trim(amount / 1e7)}Cr`
  if (amount >= 1e5) return `₹${trim(amount / 1e5)}L`
  if (amount >= 1e3) return `₹${trim(amount / 1e3)}K`
  return `₹${amount}`
}

/** The axis has four even steps of this size: a round number that clears `top`. */
export function axisStep(top: number): number {
  const raw = Math.max(top, 4) / 4
  const size = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 2.5, 5].find((each) => each * size >= raw && Number.isInteger(each * size))
  return (step ?? 10) * size
}

function useSize() {
  const ref = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState(SIZE)
  // Measured before the first paint, then followed.
  useLayoutEffect(() => {
    const box = ref.current
    if (!box) return
    const measure = () => {
      if (box.clientWidth && box.clientHeight) setSize({ width: box.clientWidth, height: box.clientHeight })
    }
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const watch = new ResizeObserver(measure)
    watch.observe(box)
    return () => watch.disconnect()
  }, [])
  return [ref, size] as const
}

/**
 * The month's collection: the running total against an even pace to the target and last month, or what
 * each day brought. Pointing, or the arrow keys, reads out a day; the table has every figure.
 */
export function CollectionChart({ data, view }: { data: Collection; view: ChartView }) {
  return view === 'table' ? <DayTable data={data} /> : <Plot data={data} running={view === 'total'} />
}

function Plot({ data, running }: { data: Collection; running: boolean }) {
  const [ref, { width, height }] = useSize()
  const [active, setActive] = useState<number | null>(null)
  const { points, target, daysGone } = data
  const today = daysGone - 1

  const hasBefore = points.some((point) => point.before !== null)
  const top = running
    ? Math.max(target, data.total, ...points.map((point) => point.before ?? 0))
    : Math.max(...points.map((point) => point.service + point.product))
  const step = axisStep(top)
  const band = (width - LEFT - RIGHT) / points.length
  const x = (index: number) => LEFT + band * (index + 0.5)
  const y = (amount: number) => TOP + (height - TOP - BOTTOM) * (1 - amount / (step * 4))
  const path = (values: Array<number | null>) =>
    values.flatMap((value, index) => (value === null ? [] : [`${index ? 'L' : 'M'}${x(index).toFixed(1)} ${y(value).toFixed(1)}`])).join(' ')
  const line = path(points.map((point) => point.total))
  const pace = (index: number) => Math.round((target * (index + 1)) / points.length)
  const bar = Math.min(24, Math.max(3, band - 4))
  const picked = active === null ? undefined : points[active]
  const dot = active === null ? today : Math.min(active, today)

  function move(event: PointerEvent<SVGSVGElement>) {
    const { left } = event.currentTarget.getBoundingClientRect()
    setActive(Math.min(points.length - 1, Math.max(0, Math.floor((event.clientX - left - LEFT) / band))))
  }

  function key(event: KeyboardEvent) {
    const by = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0
    if (by) {
      event.preventDefault()
      setActive((index) => Math.min(points.length - 1, Math.max(0, (index ?? today) + by)))
    }
    if (event.key === 'Escape') setActive(null)
  }

  return (
    <div className="dash-chart">
      <ul className="dash-legend" aria-label="Legend">
        {running ? (
          <>
            <li><span className="dash-key dash-key--line" data-series="1" />This month</li>
            {target > 0 && <li><span className="dash-key dash-key--line" data-series="pace" />Even pace to {rupees(target)}</li>}
            {hasBefore && <li><span className="dash-key dash-key--line" data-series="before" />Last month</li>}
          </>
        ) : (
          <>
            <li><span className="dash-key" data-series="1" />Service</li>
            <li><span className="dash-key" data-series="2" />Product</li>
          </>
        )}
      </ul>
      <div
        ref={ref}
        className="dash-chart__plot"
        role="group"
        tabIndex={0}
        aria-label={`${running ? 'Running total' : 'Collection by day'}. Use the left and right arrow keys to read each day.`}
        onKeyDown={key}
        onBlur={() => setActive(null)}
      >
        <svg width={width} height={height} aria-hidden="true" onPointerMove={move} onPointerDown={move} onPointerLeave={() => setActive(null)}>
          <defs>
            <linearGradient id="dash-wash" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" className="dash-wash__top" />
              <stop offset="1" className="dash-wash__foot" />
            </linearGradient>
          </defs>
          {[0, 1, 2, 3, 4].map((tick) => (
            <g key={tick}>
              <line className="dash-chart__grid" x1={LEFT} x2={width - RIGHT} y1={y(step * tick)} y2={y(step * tick)} />
              <text className="dash-chart__tick" x={LEFT - 8} y={y(step * tick) + 4} textAnchor="end">{short(step * tick)}</text>
            </g>
          ))}
          {points.map((point, index) => (index === 0 || (index + 1) % 5 === 0) && (
            <text key={point.date} className="dash-chart__tick" x={x(index)} y={height - 6} textAnchor="middle">{index + 1}</text>
          ))}
          {active !== null && <line className="dash-chart__cross" x1={x(active)} x2={x(active)} y1={TOP} y2={height - BOTTOM} />}
          {running ? (
            <>
              {target > 0 && <line className="dash-chart__line" data-series="pace" x1={LEFT} y1={y(0)} x2={x(points.length - 1)} y2={y(target)} />}
              {hasBefore && <path className="dash-chart__line" data-series="before" d={path(points.map((point) => point.before))} />}
              <path className="dash-chart__area" d={`${line} L${x(today).toFixed(1)} ${y(0)} L${x(0).toFixed(1)} ${y(0)} Z`} />
              <path className="dash-chart__line" data-series="1" d={line} />
              <circle className="dash-chart__dot" r="5" cx={x(dot)} cy={y(points[dot]?.total ?? 0)} />
            </>
          ) : (
            points.map(({ date, service, product }, index) => (
              <g key={date} className="dash-chart__bar" data-dim={(active !== null && active !== index) || undefined}>
                {service > 0 && <Column series="1" x={x(index) - bar / 2} width={bar} y={y(service)} base={y(0)} round={!product} />}
                {product > 0 && <Column series="2" x={x(index) - bar / 2} width={bar} y={y(service + product)} base={y(service) - (service ? 2 : 0)} round />}
              </g>
            ))
          )}
        </svg>
        {picked && active !== null && (
          <div className="dash-tip" role="status" data-side={x(active) > width / 2 ? 'left' : 'right'} style={{ left: x(active) }}>
            <strong>{formatDay(picked.date)}</strong>
            {running ? (
              <>
                {picked.total !== null && <Reading series="1" value={picked.total} label="so far" />}
                {target > 0 && <Reading series="pace" value={pace(active)} label="even pace" />}
                {picked.before !== null && <Reading series="before" value={picked.before} label="last month" />}
              </>
            ) : (
              <>
                <Reading series="1" value={picked.service} label="service" />
                <Reading series="2" value={picked.product} label="product" />
                <span>{picked.payments} payment{picked.payments === 1 ? '' : 's'}</span>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

function Reading({ series, value, label }: { series: string; value: number; label: string }) {
  return (
    <span className="dash-tip__row">
      <span className="dash-key dash-key--line" data-series={series} aria-hidden="true" />
      <span><b>{rupees(value)}</b> {label}</span>
    </span>
  )
}

/** Square at its foot; rounded on top where the column ends. */
function Column({ series, x, width, y, base, round }: { series: string; x: number; width: number; y: number; base: number; round: boolean }) {
  const height = Math.max(base - y, 1)
  const r = round ? Math.min(4, width / 2, height) : 0
  return <path data-series={series} d={`M${x} ${base} V${base - height + r} q0 ${-r} ${r} ${-r} H${x + width - r} q${r} 0 ${r} ${r} V${base} Z`} />
}

function DayTable({ data }: { data: Collection }) {
  const days = data.points.filter((point) => point.payments > 0)
  if (!days.length) return <p className="dash-note">No payments this month.</p>
  return (
    <div className="dash-table" tabIndex={0} role="region" aria-label="Collection by day">
      <table>
        <thead>
          <tr>
            <th scope="col">Day</th>
            <th scope="col">Payments</th>
            <th scope="col">Service</th>
            <th scope="col">Product</th>
            <th scope="col">So far</th>
          </tr>
        </thead>
        <tbody>
          {days.map((day) => (
            <tr key={day.date}>
              <th scope="row">{formatDay(day.date)}</th>
              <td>{day.payments}</td>
              <td>{rupees(day.service)}</td>
              <td>{rupees(day.product)}</td>
              <td>{rupees(day.total ?? 0)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
