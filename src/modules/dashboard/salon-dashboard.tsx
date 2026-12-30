import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { Button } from '@ui-sdk/react/button'
import { Check, ChevronRight } from 'lucide-react'
import { MdCheckCircle, MdChecklist } from 'react-icons/md'
import type { EventType } from '@/api/calendar'
import type { Day } from '@/api/checklists'
import { getSalonDashboard, type SalonDashboard } from '@/api/dashboard'
import { rupees } from '@/api/sales'
import type { SalonSummary } from '@/api/session'
import { EmptyState } from '@/defaultcomponents/empty-state'
import { Loader } from '@/defaultcomponents/loader'
import { formatDay, todayInKolkata } from '@/lib/dates'
import { useLoad } from '@/lib/use-load'
import { EventDrawer, type DrawerMode } from '@/modules/calendar/event-drawer'
import { ListTickDrawer } from '@/modules/checklists/list-tick-drawer'
import { monthLabel } from '@/modules/sales/labels'
import { Card, Says } from './card'
import { CleanCard, EventsCard, NoticesCard, ReportCard, type OpenEvent } from './day-cards'
import { STATES } from './day-states'
import { Gauge } from './dials'
import { collectionFinding, percent, share } from './insights'
import { MakeButtons } from './make-buttons'
import { checklistSays, daysSubmitted, onLeave, teamSays } from './salon-insights'

/**
 * A salon manager's dashboard (backend docs/dashboard.md): their own work for today, their team, and what is
 * coming. The checklist, tasks, meetings and notices open here, so little needs another screen.
 */
export function SalonDashboardPage({ salons }: { salons: SalonSummary[] }) {
  const [attempt, setAttempt] = useState(0)
  const { data, error, set } = useLoad(String(attempt), getSalonDashboard)
  // What is on screen stays until the next read is here.
  const [shown, setShown] = useState<typeof data>(undefined)
  if (data && data !== shown) setShown(data)
  const [drawer, setDrawer] = useState<DrawerMode | null>(null)
  const again = () => setAttempt((value) => value + 1)
  const open: OpenEvent = (event) => setDrawer({ kind: 'view', event })
  const add = (type: EventType) => setDrawer({ kind: 'new', type })
  const mine = shown?.salon ? shown : null

  return (
    <section className="settings-tabs checklists-page dash" aria-label="Dashboard" aria-busy={!data && !error}>
      <div className="settings-tabs__bar checklists-bar dash-bar">
        <p className="dash-date">
          {mine && <b>{mine.salon.name}</b>}
          <span>{formatDay(shown?.today ?? todayInKolkata())}</span>
        </p>
        {mine && <MakeButtons events={Boolean(mine.events)} notices={Boolean(mine.notices)} role="manager" onMake={add} />}
      </div>
      {error ? (
        <div className="dash-error" role="alert">
          <p>{error}</p>
          <Button className="btn" data-variant="neutral" onClick={again}>Try again</Button>
        </div>
      ) : !shown ? (
        <Loader fill label="Loading dashboard…" />
      ) : !mine ? (
        <EmptyState message="No salon allocated" detail="Ask your admin." />
      ) : (
        <div className="dash-grid">
          <div className="dash-band">
            {mine.checklist && (
              <ChecklistCard checklist={mine.checklist} onDay={(day) => mine.checklist && set({ ...mine, checklist: { ...mine.checklist, day } })} />
            )}
            {(mine.report || mine.deepCleans) && (
              <div className="dash-aside" data-area="aside">
                {mine.report && <ReportCard report={mine.report} />}
                {mine.deepCleans && <CleanCard cleans={mine.deepCleans} />}
              </div>
            )}
          </div>
          <div className="dash-band">
            <TeamCard data={mine} />
            {mine.sales && <SalesCard sales={mine.sales} today={mine.today} />}
          </div>
          <div className="dash-band">
            {mine.events && <EventsCard events={mine.events} today={mine.today} onOpen={open} />}
            {mine.notices && <NoticesCard notices={mine.notices} onOpen={open} />}
          </div>
        </div>
      )}
      <EventDrawer
        mode={drawer}
        role="manager"
        salons={salons}
        onClose={() => setDrawer(null)}
        onChanged={again}
        onDeleted={again}
        onEdit={(event) => setDrawer({ kind: 'edit', event })}
      />
    </section>
  )
}

/** Today's lists, each opening to tick and submit; under them, how the last two weeks went. */
function ChecklistCard({ checklist, onDay }: { checklist: NonNullable<SalonDashboard['checklist']>; onDay: (day: Day) => void }) {
  const { day, days } = checklist
  const [openId, setOpenId] = useState<string | null>(null)
  const sentAll = day.status === 'submitted'
  // Today follows what was just submitted here.
  const shown = days.map((each) => (each.date === day.date && each.state === 'open' && sentAll ? { ...each, state: 'waiting' as const } : each))
  const past = daysSubmitted({ day, days: shown })
  return (
    <Card title="Today's checklist" to="/checklists" area="checklists" finding={day.status === 'exempt' ? undefined : checklistSays(checklist)}>
      {day.status === 'exempt' ? (
        <EmptyState art="off-day" message="It's an off day" detail="No checklists today." />
      ) : (
        <ul className="dash-lists">
          {day.lists.map((list) => {
            const done = list.items.filter((item) => item.checked).length
            const sent = sentAll || Boolean(list.submittedAt)
            const text = sent ? 'Submitted'
              : day.fillClosed ? 'Not submitted'
              : done === list.items.length ? 'All ticked, ready to submit'
              : `${done} of ${list.items.length} ticked`
            return (
              <li key={list.id}>
                <button type="button" data-sent={sent || undefined} onClick={() => setOpenId(list.id)}>
                  <span className="dash-lists__icon" aria-hidden="true">{sent ? <MdCheckCircle size={22} /> : <MdChecklist size={22} />}</span>
                  <span className="dash-lists__text">
                    <b>{list.name}</b>
                    <span>{text}</span>
                    {!sent && <span className="dash-meter" aria-hidden="true"><span style={{ width: `${percent(done, list.items.length)}%` }} /></span>}
                  </span>
                  <ChevronRight aria-hidden="true" size={16} />
                </button>
              </li>
            )
          })}
        </ul>
      )}
      {shown.length > 1 && (
        <div className="dash-past">
          <h3>Last {shown.length} days {past.of > 0 && <span>{past.done} of {past.of} submitted</span>}</h3>
          <ol>
            {shown.map(({ date, state }) => {
              const found = STATES.find((each) => each.state === state)
              const label = `${formatDay(date)}: ${found?.label ?? 'No record'}`
              return (
                <li key={date} data-today={date === day.date || undefined}>
                  <span className="dash-day" data-state={state} role="img" aria-label={label} title={label}>{found?.icon}</span>
                  <small aria-hidden="true">{Number(date.slice(8))}</small>
                </li>
              )
            })}
          </ol>
          <ul className="dash-legend" aria-label="Legend">
            {STATES.filter(({ state }) => shown.some((each) => each.state === state)).map(({ state, label, icon }) => (
              <li key={state}><span className="dash-day" data-state={state} aria-hidden="true">{icon}</span>{label}</li>
            ))}
          </ul>
        </div>
      )}
      <ListTickDrawer
        day={day}
        list={day.lists.find((list) => list.id === openId) ?? null}
        readOnly={sentAll || day.fillClosed}
        onClose={() => setOpenId(null)}
        onSaved={onDay}
      />
    </Card>
  )
}

const initials = (name: string) => name.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()

function TeamCard({ data }: { data: SalonDashboard }) {
  const { team, today, report } = data
  const people = [...team].sort((a, b) => Number(onLeave(a, today)) - Number(onLeave(b, today)))
  return (
    <Card title="Your team today" to="/settings" glyph="clients" area="team" finding={teamSays(data)}>
      {people.length > 0 && (
        <ul className="dash-people">
          {people.map((person) => {
            const { leave } = person
            const away = onLeave(person, today)
            const lines = [
              away && leave && (leave.half !== 'full' ? 'Half-day leave today' : leave.to === today ? 'On leave today' : `On leave until ${formatDay(leave.to)}`),
              person.reported ? 'Report filed' : !away && report && !report.dayOff && 'No report yet',
              !away && leave && `Leave from ${formatDay(leave.from)}`,
            ].filter(Boolean)
            return (
              <li key={person.id} data-away={away || undefined}>
                <span className="dash-people__face" data-filed={person.reported || undefined} aria-hidden="true">
                  {person.reported ? <Check size={18} strokeWidth={3} /> : initials(person.name)}
                </span>
                <span className="dash-people__text">
                  <b>{person.name}</b>
                  {lines.map((line) => <span key={String(line)}>{line}</span>)}
                </span>
              </li>
            )
          })}
        </ul>
      )}
    </Card>
  )
}

/** The month so far, on the one coral panel. */
function SalesCard({ sales, today }: { sales: NonNullable<SalonDashboard['sales']>; today: string }) {
  const { total, target, month } = sales
  const daysGone = Number(today.slice(8))
  const days = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5)), 0)).getUTCDate()
  const pace = { total, target, daysGone, daysLeft: days - daysGone }
  return (
    <section className="dash-card dash-month" data-area="sales" aria-label="Sales">
      <div className="dash-hero">
        <h2>{monthLabel(month)}</h2>
        <strong>{rupees(total)}</strong>
        <p>{rupees(sales.today)} today</p>
        {target > 0 && (
          <Gauge share={(total / target) * 100} pace={percent(daysGone, days)}>
            <b>{share(total, target).replace('under ', '<')}</b>
            <span>of {rupees(target)}</span>
          </Gauge>
        )}
      </div>
      {target > 0 && <Says {...collectionFinding(pace)} />}
      <Link className="dash-card__open" to="/sales">Open sales<ChevronRight aria-hidden="true" size={14} /></Link>
    </section>
  )
}
