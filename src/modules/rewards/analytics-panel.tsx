import { getPointsInsights, type PointsInsights } from '@/api/points'
import { EmptyState } from '@/defaultcomponents/empty-state'
import { Loader } from '@/defaultcomponents/loader'
import { useLoad } from '@/lib/use-load'
import { indiaMonth, monthLabel, previousMonthName } from '@/modules/sales/labels'
import { ShareTile } from './award-list'
import { SalonDonut } from './salon-donut'

const ROLES: Record<string, string> = { cluster: 'Cluster manager', manager: 'Salon manager', staff: 'Staff', hr: 'HR' }
/** What gave points: the largest few; the rest add up in one row. */
const SOURCES_SHOWN = 6

const number = (value: number) => value.toLocaleString('en-IN')

/** The month's points at the reader's salons, as figures and charts. One person's are in Settings, their drawer. */
export function AnalyticsPanel({ month }: { month: string }) {
  const view = useLoad(`rewards-insights:${month}`, () => getPointsInsights(month))
  if (view.error) return <p className="user-form__error" role="alert">{view.error}</p>
  if (!view.data) return <Loader fill label="Loading points…" />
  const data = view.data
  const empty = (
    <div className="clients-empty">
      <EmptyState art="targets" message={`No points in ${monthLabel(month)}`} detail="Points arrive once a salon’s checklists for a day get their final approval." />
    </div>
  )
  if (!data.total && !data.waiting.points && !data.missed.points) return empty
  const { waiting, missed } = data
  const without = data.people - data.earning
  const rest = data.sources.slice(SOURCES_SHOWN).reduce((sum, each) => sum + each.points, 0)
  const sources = data.sources.slice(0, SOURCES_SHOWN).map((each) => ({ key: `${each.source}:${each.label}`, name: each.label, points: each.points }))

  return (
    <div className="reward-insights">
      <dl className="reward-kpis">
        <Kpi label="Points given" value={number(data.total)} note={change(data)} />
        <Kpi
          label="Waiting for approval"
          value={number(waiting.points)}
          note={listed([[waiting.cluster, `${dayCount(waiting.cluster)} with cluster`], [waiting.admin, `${dayCount(waiting.admin)} with admin`]]) || 'Nothing to approve'}
          alert={waiting.points > 0}
        />
        <Kpi
          label="Points missed"
          value={number(missed.points)}
          note={listed([[missed.rejected, `${missed.rejected} rejected`], [missed.unfinished, `${missed.unfinished} unfinished`], [missed.expired, `${missed.expired} not approved in time`]]) || 'No rejected or unfinished days'}
        />
        <Kpi label="People with no points" value={number(without)} note={without ? `Out of ${data.people}` : `All ${data.people} have points`} />
      </dl>
      {!data.total ? empty : (
      <div className="reward-charts">
        {data.salons.length > 1 && <SalonDonut salons={data.salons} />}
        <ShareTile title="What gave points" rows={rest ? [...sources, { key: 'rest', name: 'Everything else', points: rest }] : sources} />
        <ShareTile title="Top five people" rows={data.top.map((person) => ({ key: person.id, name: person.name, meta: ROLES[person.role], points: person.points }))} />
      </div>
      )}
    </div>
  )
}

const dayCount = (count: number) => `${count} ${count === 1 ? 'day' : 'days'}`
/** The parts that are not zero. */
const listed = (parts: Array<[number, string]>) => parts.filter(([count]) => count).map(([, text]) => text).join(', ')

function change({ month, total, previousTotal }: PointsInsights): string {
  const before = previousMonthName(month)
  if (!previousTotal) return `None in ${before} to compare with`
  // A running month is compared with the same days of the one before.
  const than = month === indiaMonth() ? `this time in ${before}` : before
  const percent = Math.round(((total - previousTotal) / previousTotal) * 100)
  if (!percent) return `Same as ${than}`
  return `${Math.abs(percent)}% ${percent > 0 ? 'more' : 'less'} than ${than}`
}

function Kpi({ label, value, note, alert }: { label: string; value: string; note: string; alert?: boolean }) {
  return (
    <div className="leaves-tile sales-tile" data-alert={alert || undefined}>
      <dt className="leaves-tile__label">{label}</dt>
      <dd className="leaves-tile__value">{value}</dd>
      <dd className="sales-tile__note">{note}</dd>
    </div>
  )
}
