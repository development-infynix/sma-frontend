import { useState } from 'react'
import { Button } from '@ui-sdk/react/button'
import { getDashboard, type DashboardData } from '@/api/dashboard'
import type { Role, SalonSummary } from '@/api/session'
import { Loader } from '@/defaultcomponents/loader'
import { formatDay, todayInKolkata } from '@/lib/dates'
import { useLoad } from '@/lib/use-load'
import type { PermissionKey } from '@/lib/menus'
import { EventDrawer, type DrawerMode } from '@/modules/calendar/event-drawer'
import { MonthFilter } from '@/modules/sales/filters'
import { indiaMonth } from '@/modules/sales/labels'
import { MakeButtons } from './make-buttons'
import { CollectionCard, MixCard, SalonsCard } from './money-cards'
import { ChecklistsCard, ContestsCard, DeepCleanCard, LeavesCard, NeedsCard, StaffCard, TodayCard, Totals } from './work-cards'

/**
 * The dashboard (backend docs/dashboard.md): admin's whole chain, or a cluster manager's own salons without the
 * cards of menus they do not have. Each card says what its figures mean.
 */
export function DashboardPage({ role, salons }: { role: Role; salons: SalonSummary[] }) {
  const [month, setMonth] = useState(indiaMonth)
  const [attempt, setAttempt] = useState(0)
  const [drawer, setDrawer] = useState<DrawerMode | null>(null)
  const again = () => setAttempt((value) => value + 1)
  const { data, error } = useLoad(`${month}:${attempt}`, () => getDashboard(month))
  // The month on screen stays, dimmed, until the next one is here.
  const [shown, setShown] = useState<DashboardData | null>(null)
  if (data && data !== shown) setShown(data)
  const has = (key: PermissionKey) => Boolean(shown?.menus.includes(key) && (!key.startsWith('sales:') || shown.menus.includes('sales')))

  return (
    <section className="settings-tabs checklists-page dash" aria-label="Dashboard" aria-busy={!data && !error}>
      <div className="settings-tabs__bar checklists-bar dash-bar">
        <p className="dash-date">{formatDay(shown?.today ?? todayInKolkata())}</p>
        <div className="settings-tabs__actions checklists-actions dash-create">
          <MonthFilter value={month} past onChange={setMonth} />
          <MakeButtons events={has('calendar')} notices={has('notices')} role={role} onMake={(type) => setDrawer({ kind: 'new', type })} />
        </div>
      </div>
      {error ? (
        <div className="dash-error" role="alert">
          <p>{error}</p>
          <Button className="btn" data-variant="neutral" onClick={again}>Try again</Button>
        </div>
      ) : !shown ? (
        <Loader fill label="Loading dashboard…" />
      ) : (
        <div className="dash-grid" data-stale={!data || undefined}>
          <div className="dash-band">
            {has('sales:payments') && <CollectionCard data={shown} />}
            <div className="dash-aside" data-area="aside">
              <NeedsCard data={shown} />
              <TodayCard data={shown} />
            </div>
          </div>
          <Totals data={shown} />
          <div className="dash-band">
            {has('sales:targets') && <SalonsCard data={shown} />}
            {has('sales:payments') && <MixCard data={shown} />}
          </div>
          <div className="dash-band">
            {has('contests') && <ContestsCard data={shown} />}
            {has('deepclean') && <DeepCleanCard data={shown} />}
            {has('leaves') && <LeavesCard data={shown} />}
          </div>
          <div className="dash-band">
            {has('checklists') && <ChecklistsCard data={shown} />}
            <StaffCard data={shown} />
          </div>
        </div>
      )}
      <EventDrawer
        mode={drawer}
        role={role}
        salons={salons}
        onClose={() => setDrawer(null)}
        onChanged={again}
        onDeleted={again}
        onEdit={(event) => setDrawer({ kind: 'edit', event })}
      />
    </section>
  )
}
