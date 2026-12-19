import type { ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import { Check, ChevronRight, CircleAlert, Clock, Minus, X } from 'lucide-react'
import { MdContacts, MdEventBusy, MdGroups, MdStorefront } from 'react-icons/md'
import type { DashboardData, DayState } from '@/api/dashboard'
import { EmptyState } from '@/defaultcomponents/empty-state'
import { addDays, formatDay } from '@/lib/dates'
import type { MenuKey, ScreenPath } from '@/lib/menus'
import { ContestPill } from '@/modules/contests/text'
import { DeepCleanPill } from '@/modules/deepclean/status'
import { monthLabel } from '@/modules/sales/labels'
import { Card } from './card'
import { Ring } from './dials'
import { checklistFinding, needsOf, percent, some, type Finding } from './insights'

type Props = { data: DashboardData }

const number = (value: number) => value.toLocaleString('en-IN')
const monthName = (month: string) => monthLabel(month).split(' ')[0]!

export function NeedsCard({ data }: Props) {
  const needs = needsOf(data)
  return (
    <Card title="Needs you" area="needs">
      {needs.length ? (
        <ul className="dash-needs">
          {needs.map(({ key, tone, count, text, to }) => (
            <li key={key}>
              <Link to={to} data-tone={tone}>
                <b>{number(count)}</b>
                <span>{text}</span>
                <ChevronRight aria-hidden="true" size={16} />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState message="Nothing is waiting for you, and nothing is late." />
      )}
    </Card>
  )
}

/** Today's two daily duties, as rings that fill through the day. */
export function TodayCard({ data }: Props) {
  const { reports, today, menus } = data
  const lists = data.checklists.days.filter((day) => day.date === today && day.state !== 'off')
  const submitted = lists.filter((day) => day.state !== 'open' && day.state !== 'missed').length
  const duties = ([
    { label: 'Checklists', menu: 'checklists', note: 'submitted', done: submitted, of: lists.length, to: '/checklists' },
    { label: 'Reports', menu: 'reports', note: 'filed', done: reports.filed, of: reports.expected, to: '/reports' },
  ] as const).filter(({ menu }) => menus.includes(menu))
  if (!duties.length) return null
  return (
    <section className="dash-card dash-today" data-area="today" aria-label="Today">
      {duties.map(({ label, note, done, of, to }) => (
        <Link key={label} to={to}>
          <Ring share={of ? (done / of) * 100 : 0}>{of ? `${percent(done, of)}%` : '–'}</Ring>
          <span className="dash-today__text">
            <b>{label} today</b>
            <span>{of ? `${done} of ${of} ${note}` : 'Day off'}</span>
          </span>
        </Link>
      ))}
    </section>
  )
}

/** The size of the business, and who is away. */
export function Totals({ data }: Props) {
  const { clients, team, leaves, salons, today, menus, role } = data
  const paid = `${salons.filter((salon) => salon.payments).length} with payments in ${monthName(data.month)}`
  const away = leaves.away.filter((leave) => leave.from <= today)
  const items: Array<{ label: string; menu?: MenuKey; value: string; note: string; to: ScreenPath; icon: ReactNode }> = [
    { label: 'Clients', menu: 'clients', value: number(clients.total), note: `${number(clients.added)} ${role === 'admin' ? 'added' : 'new'} in ${monthName(data.month)}`, to: '/clients', icon: <MdContacts size={22} /> },
    { label: 'Staff', value: number(team.staff), note: `and ${some(team.manager + team.cluster, 'manager')}`, to: '/settings', icon: <MdGroups size={24} /> },
    { label: 'Salons', value: number(salons.length), note: menus.includes('sales') ? paid : 'in your care', to: '/settings', icon: <MdStorefront size={22} /> },
    {
      label: 'Away today',
      menu: 'leaves',
      value: number(away.length),
      note: away.length ? away.slice(0, 2).map((leave) => leave.name).join(', ') + (away.length > 2 ? ` and ${away.length - 2} more` : '') : 'nobody on leave',
      to: '/leaves',
      icon: <MdEventBusy size={22} />,
    },
  ]
  return (
    <ul className="dash-totals" data-area="totals" aria-label="Totals">
      {items.filter(({ menu }) => !menu || menus.includes(menu)).map(({ label, value, note, to, icon }) => (
        <li key={label}>
          <Link to={to}>
            <span className="dash-chip dash-chip--key" aria-hidden="true">{icon}</span>
            <span className="dash-totals__text">
              <span>{label}</span>
              <strong>{value}</strong>
              <small>{note}</small>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  )
}

/** How many rows the small cards list; the rest are a count. */
const LISTED = 3

function Rows({ total, children }: { total: number; children: ReactNode }) {
  if (!total) return null
  return (
    <>
      <ul className="dash-rows">{children}</ul>
      {total > LISTED && <p className="dash-note">and {total - LISTED} more</p>}
    </>
  )
}

function Row({ title, pill, note, children }: { title: string; pill: ReactNode; note: string; children?: ReactNode }) {
  return (
    <li>
      <span className="dash-rows__top"><b>{title}</b>{pill}</span>
      <span className="dash-rows__note">{note}</span>
      {children}
    </li>
  )
}

export function ContestsCard({ data: { contests, today } }: Props) {
  if (!contests.length) {
    return <Card title="Contests" to="/contests" area="contests"><EmptyState art="targets" message="No contests scheduled." /></Card>
  }
  const upcoming = contests.filter((contest) => contest.status === 'upcoming').length
  const held = contests.filter((contest) => contest.status === 'on_hold').length
  const live = contests.length - upcoming - held
  const parts = [live && `${live} live`, held && `${held} on hold`, upcoming && `${upcoming} upcoming`].filter(Boolean)
  return (
    <Card title="Contests" to="/contests" area="contests" finding={{ tone: 'none', text: `${parts.join(', ')}.` }}>
      <Rows total={contests.length}>
        {contests.slice(0, LISTED).map((contest) => {
          const all = contest.joined * contest.tasks
          const when =
            contest.status === 'upcoming' ? `Starts ${formatDay(contest.startDate)}`
            : contest.endDate === today ? 'Ends today'
            : `Ends ${formatDay(contest.endDate)}`
          return (
            <Row
              key={contest.id}
              title={contest.title}
              pill={<ContestPill status={contest.status} />}
              note={`${when} · ${contest.joined ? `${contest.joined} joined` : 'nobody joined yet'}`}
            >
              {contest.status !== 'upcoming' && all > 0 && (
                <span className="dash-rows__meter">
                  <span className="dash-meter" aria-hidden="true"><span style={{ width: `${percent(contest.done, all)}%` }} /></span>
                  <span>{contest.done} of {some(all, 'task')} done</span>
                </span>
              )}
            </Row>
          )
        })}
      </Rows>
    </Card>
  )
}

export function DeepCleanCard({ data }: Props) {
  const { open, approved } = data.deepCleans
  const overdue = open.filter((clean) => clean.status === 'overdue').length
  const done = `${approved} approved in ${monthName(data.month)}.`
  if (!open.length) {
    return <Card title="Deep clean" to="/deepclean" area="cleans"><EmptyState message={`None scheduled. ${done}`} /></Card>
  }
  const finding: Finding = { tone: overdue ? 'bad' : 'none', text: `${open.length} open${overdue ? `, ${overdue} overdue` : ''}. ${done}` }
  return (
    <Card title="Deep clean" to="/deepclean" area="cleans" finding={finding}>
      <Rows total={open.length}>
        {open.slice(0, LISTED).map((clean) => (
          <Row
            key={clean.id}
            title={clean.salonName}
            pill={<DeepCleanPill status={clean.status} />}
            note={formatDay(clean.date) + (clean.waitingFor ? ` · waiting for ${clean.waitingFor === data.role ? 'you' : clean.waitingFor === 'admin' ? 'admin' : 'the cluster manager'}` : '')}
          />
        ))}
      </Rows>
    </Card>
  )
}

/** A cluster manager only follows leaves (DB1): those still waiting are listed too, each with its reason. */
export function LeavesCard({ data: { leaves, today, role } }: Props) {
  const now = leaves.away.filter((leave) => leave.from <= today).length
  const soon = leaves.away.length - now
  const waiting = leaves.forHr + leaves.forAdmin
  const text = [
    now ? `${now} away today` : 'Nobody is away today',
    soon ? `, ${soon} more within 7 days.` : '.',
    waiting ? ` ${waiting} waiting for a decision.` : '',
  ].join('')
  const away = leaves.away.map((leave) => ({ ...leave, tone: leave.from <= today ? 'warn' : 'none', label: leave.from <= today ? 'Away' : 'Coming up' }))
  const listed = role === 'admin' ? away : [
    ...away,
    ...leaves.waiting.map((leave) => ({ ...leave, tone: 'none', label: leave.waitingFor === 'hr' ? 'Waiting for HR' : 'Waiting for admin' })),
  ]
  if (!listed.length) return <Card title="Leaves" to="/leaves" area="leaves"><EmptyState art="no-leaves" message={text} /></Card>
  return (
    <Card title="Leaves" to="/leaves" area="leaves" finding={{ tone: 'none', text }}>
      <Rows total={listed.length}>
        {listed.slice(0, LISTED).map((leave) => (
          <Row
            key={leave.id}
            title={leave.name}
            pill={<span className={`pill pill--${leave.tone}`}>{leave.label}</span>}
            note={`${formatDay(leave.from)}${leave.to === leave.from ? '' : ` – ${formatDay(leave.to)}`}${leave.half === 'full' ? '' : ', half day'} · ${leave.salonName ?? (leave.role === 'hr' ? 'HR' : 'Cluster manager')}`}
          >
            {role === 'cluster' && leave.reason && <span className="dash-rows__reason" title={leave.reason}>{leave.reason}</span>}
          </Row>
        ))}
      </Rows>
    </Card>
  )
}

const STATES: Array<{ state: DayState; label: string; icon: ReactNode }> = [
  { state: 'approved', label: 'Approved', icon: <Check size={14} /> },
  { state: 'waiting', label: 'Waiting for approval', icon: <Clock size={13} /> },
  { state: 'unapproved', label: 'Not approved in time', icon: <Minus size={14} /> },
  { state: 'rejected', label: 'Rejected', icon: <CircleAlert size={13} /> },
  { state: 'missed', label: 'Missed', icon: <X size={14} /> },
  { state: 'open', label: 'Not submitted yet', icon: null },
  { state: 'off', label: 'Day off', icon: null },
]

/** "9/12": the days a salon submitted, of those it had to. */
function doneOf(data: DashboardData, salonId: string) {
  const days = data.checklists.days.filter((day) => day.salonId === salonId && day.state !== 'off' && day.state !== 'open')
  return `${days.filter((day) => day.state !== 'missed').length}/${days.length}`
}

/** Where the days do not all fit, today is the end that shows. */
const showToday = (box: HTMLDivElement | null) => {
  if (box) box.scrollLeft = box.scrollWidth
}

/** Each salon's last 14 days: a colour and a sign for each state, so neither is needed alone. */
export function ChecklistsCard({ data }: Props) {
  const dates = Array.from({ length: 14 }, (_, index) => addDays(data.today, index - 13))
  const states = new Map(data.checklists.days.map((day) => [`${day.salonId} ${day.date}`, day.state]))
  const used = STATES.filter(({ state }) => data.checklists.days.some((day) => day.state === state))
  return (
    <Card title="Checklists, last 14 days" to="/checklists" area="checklists" finding={checklistFinding(data)}>
      <div ref={showToday} className="dash-days" tabIndex={0} role="region" aria-label="Checklist days by salon">
        <table>
          <thead>
            <tr>
              <th scope="col" aria-label="Salon" />
              {dates.map((date) => (
                <th key={date} scope="col" aria-label={formatDay(date)} data-today={date === data.today || undefined}>{Number(date.slice(8))}</th>
              ))}
              <th scope="col">Done</th>
            </tr>
          </thead>
          <tbody>
            {data.salons.map((salon) => (
              <tr key={salon.id}>
                <th scope="row">{salon.name}</th>
                {dates.map((date) => {
                  const found = STATES.find(({ state }) => state === states.get(`${salon.id} ${date}`))
                  const label = found?.label ?? 'No record'
                  return (
                    <td key={date}>
                      <span className="dash-day" data-state={found?.state} role="img" aria-label={label} title={`${salon.name}, ${formatDay(date)}: ${label}`}>
                        {found?.icon}
                      </span>
                    </td>
                  )
                })}
                <td className="dash-days__done">{doneOf(data, salon.id)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="dash-legend" aria-label="Legend">
        {used.map(({ state, label, icon }) => (
          <li key={state}><span className="dash-day" data-state={state} aria-hidden="true">{icon}</span>{label}</li>
        ))}
      </ul>
    </Card>
  )
}

/** "Hair Studio, Kakkattil": the place, with the brand under it. */
function nameParts(name: string) {
  const [brand, ...place] = name.split(', ')
  return place.length ? { place: place.join(', '), brand } : { place: name, brand: null }
}

export function StaffCard({ data }: Props) {
  const salons = [...data.salons].sort((a, b) => b.staff - a.staff || a.name.localeCompare(b.name))
  return (
    <Card
      title="Staff by salon"
      to="/settings"
      glyph="clients"
      area="staff"
      finding={{ tone: 'none', text: `${number(data.team.staff)} staff across ${some(salons.length, 'salon')}.` }}
    >
      <ul className="dash-team">
        {salons.map((salon) => {
          const { place, brand } = nameParts(salon.name)
          return (
            <li key={salon.id} title={salon.name}>
              <span className="dash-team__name"><b>{place}</b>{brand && <small>{brand}</small>}</span>
              <strong>{salon.staff}</strong>
            </li>
          )
        })}
      </ul>
    </Card>
  )
}
