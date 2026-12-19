import { useState, type ReactNode } from 'react'
import { MdContentCut, MdCreditCard, MdPayments, MdQrCode2, MdShoppingBag } from 'react-icons/md'
import type { DashboardData } from '@/api/dashboard'
import { rupees } from '@/api/sales'
import { monthLabel, previousMonthName } from '@/modules/sales/labels'
import { Card, Says } from './card'
import { Gauge } from './dials'
import { CollectionChart, type ChartView } from './collection-chart'
import { collectionFinding, collectionOf, mixFinding, percent, rankSalons, salonsFinding, share, some, taken } from './insights'

const VIEWS: Array<{ value: ChartView; label: string }> = [
  { value: 'total', label: 'Running total' },
  { value: 'day', label: 'By day' },
  { value: 'table', label: 'Table' },
]

export function CollectionCard({ data }: { data: DashboardData }) {
  const [view, setView] = useState<ChartView>('total')
  const collection = collectionOf(data)
  const { total, target, before, daysGone, daysLeft } = collection
  const pace = daysLeft ? percent(daysGone, daysGone + daysLeft) : null
  const change = before ? Math.round(((total - before) / before) * 100) : null
  const than = previousMonthName(data.month)
  return (
    <section className="dash-card dash-collection" data-area="collection" aria-label="Collection">
      <div className="dash-hero">
        <h2>Collection</h2>
        <strong>{rupees(total)}</strong>
        <p>{monthLabel(data.month)}</p>
        {target > 0 && (
          <Gauge share={(total / target) * 100} pace={pace}>
            <b>{share(total, target).replace('under ', '<')}</b>
            <span>of {rupees(target)}</span>
          </Gauge>
        )}
        {target > 0 && pace !== null && <p className="dash-hero__pace">Even pace today: {pace}%</p>}
        {change !== null && (
          <p className="dash-hero__change">{change === 0 ? `Level with ${than} by this day` : `${Math.abs(change)}% ${change > 0 ? 'more' : 'less'} than ${than} by this day`}</p>
        )}
      </div>
      <div className="dash-collection__chart">
        <div className="dash-views" role="group" aria-label="Show as">
          {VIEWS.map(({ value, label }) => (
            <button key={value} type="button" aria-pressed={view === value} onClick={() => setView(value)}>{label}</button>
          ))}
        </div>
        {data.menus.includes('sales:targets') && <Says {...collectionFinding(collection)} />}
        <CollectionChart data={collection} view={view} />
      </div>
    </section>
  )
}

export function SalonsCard({ data }: { data: DashboardData }) {
  return (
    <Card title="Salons against target" to="/sales" area="salons" finding={salonsFinding(data)}>
      <ul className="dash-salons">
        {rankSalons(data.salons).map((salon) => {
          const total = taken(salon)
          return (
            <li key={salon.id} title={`Service ${rupees(salon.service)}, product ${rupees(salon.product)}, ${some(salon.payments, 'payment')}`}>
              <span className="dash-salons__name">{salon.name}</span>
              <span className="dash-salons__amount"><b>{rupees(total)}</b>{salon.target ? ` of ${rupees(salon.target)}` : ', no target'}</span>
              <span className="dash-salons__progress">
                <span className="dash-meter" data-done={(salon.target > 0 && total >= salon.target) || undefined} data-none={!salon.target || undefined} aria-hidden="true">
                  <span style={{ width: `${Math.min(100, percent(total, salon.target))}%` }} />
                </span>
                <span className="dash-salons__share">{salon.target ? share(total, salon.target).replace('under ', '<') : '–'}</span>
              </span>
            </li>
          )
        })}
      </ul>
    </Card>
  )
}

const METHODS = [
  { method: 'cash', label: 'Cash', series: '1', icon: <MdPayments size={18} /> },
  { method: 'upi', label: 'UPI', series: '2', icon: <MdQrCode2 size={18} /> },
  { method: 'card', label: 'Card', series: '3', icon: <MdCreditCard size={18} /> },
] as const

export function MixCard({ data }: { data: DashboardData }) {
  const sum = (key: 'service' | 'product' | 'payments') => data.days.reduce((total, day) => total + day[key], 0)
  const service = sum('service')
  const product = sum('product')
  const payments = sum('payments')
  const methods = METHODS.map(({ method, ...part }) => ({ ...part, value: data.methods.find((each) => each.method === method)?.total ?? 0 }))
  const kinds = [
    { label: 'Service', value: service, series: '1', icon: <MdContentCut size={18} /> },
    { label: 'Product', value: product, series: '2', icon: <MdShoppingBag size={18} /> },
  ]
  return (
    <Card title="How it came in" glyph="sales" area="mix" finding={mixFinding(data.targets, service, product)}>
      {payments > 0 && (
        <>
          <Split title="Service and product" parts={kinds} />
          <Split title="Cash, UPI and card" parts={methods} />
          <p className="dash-note"><b>{rupees(Math.round((service + product) / payments))}</b> a payment on average, over {some(payments, 'payment')}.</p>
        </>
      )}
    </Card>
  )
}

type Part = { label: string; value: number; series: string; icon: ReactNode }

/** One whole in parts: a row each, with its amount and its share as a bar. */
function Split({ title, parts }: { title: string; parts: Part[] }) {
  const total = parts.reduce((sum, part) => sum + part.value, 0)
  return (
    <div className="dash-split">
      <h3>{title}</h3>
      <ul>
        {parts.map(({ label, value, series, icon }) => (
          <li key={label} data-series={series}>
            <span className="dash-split__icon" aria-hidden="true">{icon}</span>
            <span>{label}</span>
            <span className="dash-split__amount"><b>{rupees(value)}</b> {share(value, total).replace('under ', '<')}</span>
            <span className="dash-meter" aria-hidden="true"><span style={{ width: `${total ? (value / total) * 100 : 0}%` }} /></span>
          </li>
        ))}
      </ul>
    </div>
  )
}
