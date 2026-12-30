import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { Button } from '@ui-sdk/react/button'
import { ChevronRight } from 'lucide-react'
import { MdEmojiEvents } from 'react-icons/md'
import { getMyDashboard, type MyDashboard } from '@/api/dashboard'
import { leaveTypeLabel, type Leave } from '@/api/leaves'
import { pointsLabel } from '@/api/points'
import type { Actor, SalonSummary } from '@/api/session'
import { EmptyState } from '@/defaultcomponents/empty-state'
import { Loader } from '@/defaultcomponents/loader'
import { formatDay, todayInKolkata } from '@/lib/dates'
import { useLoad } from '@/lib/use-load'
import { EventDrawer, type DrawerMode } from '@/modules/calendar/event-drawer'
import { ContestDrawer } from '@/modules/contests/contest-drawer'
import { ApplyLeaveDrawer } from '@/modules/leaves/apply-drawer'
import { daysLabel, leaveDates, statusLabel } from '@/modules/leaves/labels'
import { LeaveDetailsDrawer } from '@/modules/leaves/leave-drawer'
import { monthLabel } from '@/modules/sales/labels'
import { Card, Says } from './card'
import { CleanCard, DayLeaf, EventsCard, Item, NoticesCard, ReportCard } from './day-cards'
import { Gauge } from './dials'
import { percent, some } from './insights'
import { MakeMenu } from './make-buttons'
import { contestLine, contestsSay, leavesSay, pointsSay, toSubmit, type MyContest } from './my-insights'

/** What gave their points, and days off to come: the most listed. */
const LISTED = 4

/**
 * A staff member's dashboard (backend docs/dashboard.md): only their own work. Tasks, contests, leaves and
 * notices open here in their own drawers.
 */
export function MyDashboardPage({ actor, salons }: { actor: Actor; salons: SalonSummary[] }) {
  const [attempt, setAttempt] = useState(0)
  const { data, error } = useLoad(String(attempt), getMyDashboard)
  // What is on screen stays until the next read is here.
  const [shown, setShown] = useState<typeof data>(undefined)
  if (data && data !== shown) setShown(data)
  const [event, setEvent] = useState<DrawerMode | null>(null)
  const [contest, setContest] = useState<string | null>(null)
  const [leave, setLeave] = useState<Leave | null>(null)
  const [applying, setApplying] = useState(false)
  const again = () => setAttempt((value) => value + 1)
  const mine = shown?.salon ? shown : null

  return (
    <section className="settings-tabs checklists-page dash" aria-label="Dashboard" aria-busy={!data && !error}>
      <div className="settings-tabs__bar checklists-bar dash-bar">
        <p className="dash-date">
          <b>{actor.name}</b>
          <span>{mine && `${mine.salon.name} · `}{formatDay(shown?.today ?? todayInKolkata())}</span>
        </p>
        {mine && (
          <MakeMenu
            options={[
              ...(mine.events ? [{ label: 'New task', type: 'task' as const, onPick: () => setEvent({ kind: 'new', type: 'task' as const }) }] : []),
              ...(mine.leaves ? [{ label: 'Apply for leave', onPick: () => setApplying(true) }] : []),
            ]}
          />
        )}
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
            <PointsCard points={mine.points} />
            {(mine.report || mine.deepCleans) && (
              <div className="dash-aside" data-area="aside">
                {mine.report && <ReportCard report={mine.report} />}
                {mine.deepCleans && <CleanCard cleans={mine.deepCleans} />}
              </div>
            )}
          </div>
          <div className="dash-band">
            {mine.events && <EventsCard events={mine.events} today={mine.today} reader={actor.id} onOpen={(each) => setEvent({ kind: 'view', event: each })} />}
            {mine.contests && <ContestsCard contests={mine.contests} today={mine.today} onOpen={setContest} />}
          </div>
          <div className="dash-band">
            {mine.leaves && <LeavesCard leaves={mine.leaves} today={mine.today} onOpen={setLeave} />}
            {mine.notices && <NoticesCard notices={mine.notices} onOpen={(each) => setEvent({ kind: 'view', event: each })} />}
          </div>
        </div>
      )}
      <EventDrawer
        mode={event}
        role={actor.role}
        salons={salons}
        onClose={() => setEvent(null)}
        onChanged={again}
        onDeleted={again}
        onEdit={(each) => setEvent({ kind: 'edit', event: each })}
      />
      <ContestDrawer id={contest} actor={actor} onClose={() => setContest(null)} onChanged={again} onEdit={() => setContest(null)} onDeleted={again} />
      <LeaveDetailsDrawer leave={leave} actorId={actor.id} onClose={() => setLeave(null)} onChanged={again} />
      <ApplyLeaveDrawer actor={actor} open={applying} onOpenChange={setApplying} onApplied={again} />
    </section>
  )
}

/** The month and the way to the next star on the coral panel; beside it, what gave the points. */
function PointsCard({ points }: { points: MyDashboard['points'] }) {
  const { month, total, sources, latest, star: { needed, progress, stars } } = points
  const most = sources[0]?.points ?? 0
  const finding = pointsSay(points)
  return (
    <section className="dash-card dash-collection" data-area="collection" aria-label="Your points">
      <div className="dash-hero">
        <h2>Your points</h2>
        <strong>{total.toLocaleString('en-IN')}</strong>
        <p>{monthLabel(month)}</p>
        {needed !== null && needed > 0 && (
          <Gauge share={(progress / needed) * 100} pace={null}>
            <b>{progress.toLocaleString('en-IN')}</b>
            <span>of {needed.toLocaleString('en-IN')} to a star</span>
          </Gauge>
        )}
        {(needed !== null || stars > 0) && <p className="dash-hero__change">{stars ? `${some(stars, 'star')} earned so far` : 'No stars yet'}</p>}
      </div>
      <div className="dash-collection__chart">
        <div className="dash-points__head">
          <h3>Where they came from</h3>
          <Link className="dash-card__open" to="/rewards" aria-label="Open Rewards">Open<ChevronRight aria-hidden="true" size={14} /></Link>
        </div>
        {finding && <Says {...finding} />}
        {sources.length === 0 ? (
          <EmptyState art="targets" message="No points this month yet" detail="Checklists, contests and deep cleans give points once they are approved." />
        ) : (
          <>
            <ul className="dash-points">
              {sources.slice(0, LISTED).map(({ label, points: given }) => (
                <li key={label}>
                  <span><span>{label}</span><b>{pointsLabel(given)}</b></span>
                  <span className="dash-meter" aria-hidden="true"><span style={{ width: `${Math.max(percent(given, most), 0)}%` }} /></span>
                </li>
              ))}
            </ul>
            {sources.length > LISTED && <p className="dash-note">and {sources.length - LISTED} more</p>}
            <h3>Latest</h3>
            <ul className="dash-points" data-latest aria-label="Latest points">
              {latest.map((award) => (
                <li key={award.id}>
                  <span><span>{award.label} <small>{formatDay(award.earnedOn)}</small></span><b>{award.points > 0 ? '+' : ''}{award.points}</b></span>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </section>
  )
}

function contestState(contest: MyContest): [label: string, tone: string] {
  if (contest.mine?.state === 'rejected') return ['Rejected', 'bad']
  if (contest.mine?.state === 'sent') return ['Being checked', 'warn']
  if (contest.mine?.state === 'verified') return ['Verified', 'ok']
  if (toSubmit(contest)) return ['Ready to submit', 'warn']
  if (contest.status === 'on_hold') return ['On hold', 'warn']
  if (contest.canJoin) return ['Open to join', 'ok']
  return contest.status === 'upcoming' ? ['Upcoming', 'muted'] : contest.me ? ['Joined', 'muted'] : ['Closed to join', 'muted']
}

function ContestsCard({ contests, today, onOpen }: { contests: NonNullable<MyDashboard['contests']>; today: string; onOpen: (id: string) => void }) {
  return (
    <Card title="Your contests" to="/contests" area="mine-contests" finding={contestsSay(contests)}>
      {contests.items.length > 0 && (
        <ul className="dash-agenda">
          {contests.items.map((contest) => {
            const [label, tone] = contestState(contest)
            return (
              <Item
                key={contest.id}
                title={contest.title}
                onOpen={() => onOpen(contest.id)}
                pill={<span className="event-pill" data-tone={tone}>{label}</span>}
                lead={
                  <span className="dash-agenda__day" data-today={contest.place === 1 || undefined}>
                    {contest.place ? <><b>#{contest.place}</b><small>of {contest.joined}</small></> : <MdEmojiEvents aria-hidden="true" size={22} />}
                  </span>
                }
              >
                <span>{contestLine(contest, today)}{contest.points ? `, ${pointsLabel(contest.points)}` : ''}</span>
                {contest.mine && (
                  <span className="dash-meter" data-done={contest.mine.state === 'verified' || undefined} aria-hidden="true">
                    <span style={{ width: `${percent(contest.mine.count, contest.mine.total)}%` }} />
                  </span>
                )}
              </Item>
            )
          })}
        </ul>
      )}
      {contests.more > 0 && <p className="dash-note">and {contests.more} more</p>}
    </Card>
  )
}

function LeavesCard({ leaves, today, onOpen }: { leaves: NonNullable<MyDashboard['leaves']>; today: string; onOpen: (leave: Leave) => void }) {
  const { coming } = leaves
  return (
    <Card title="Your leave" to="/leaves" area="mine-leaves" finding={leavesSay(leaves)}>
      {coming.length > 0 && (
        <ul className="dash-agenda">
          {coming.slice(0, LISTED).map((leave) => (
            <Item
              key={leave.id}
              title={leaveTypeLabel(leave.type)}
              onOpen={() => onOpen(leave)}
              pill={<span className="event-pill" data-tone={leave.status === 'approved' ? 'ok' : 'warn'}>{statusLabel(leave)}</span>}
              lead={<DayLeaf date={leave.from < today ? today : leave.from} now={leave.from <= today} />}
            >
              <span>{leaveDates(leave)}{leave.half === 'full' ? `, ${daysLabel(leave.days)}` : ''}</span>
            </Item>
          ))}
        </ul>
      )}
      {coming.length > LISTED && <p className="dash-note">and {coming.length - LISTED} more</p>}
    </Card>
  )
}
