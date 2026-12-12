import { useState } from 'react'
import { Tabs, TabsList, TabsPanel, TabsTab } from '@ui-sdk/react/tabs'
import type { Actor, SalonSummary } from '@/api/session'
import { EmptyState } from '@/defaultcomponents/empty-state'
import { tabLabel, type SalesTab } from '@/lib/menus'
import { useStoredTab } from '@/lib/stored-tab'
import { PaymentsPanel } from './payments-panel'
import { TargetsPanel } from './targets-panel'

/** Payments first (the daily tab), then Targets. */
const ORDER: SalesTab[] = ['sales:payments', 'sales:targets']

/**
 * Sales (sales-module.md): one bar, as Clients and Checklists: the tabs this person has on the left,
 * the open tab's filters and action on the right (each panel renders them into `actions`). Someone with
 * only one of them gets that screen alone, with no tab to choose.
 */
export function SalesPage({ actor, salons }: { actor: Actor; salons: SalonSummary[] }) {
  const allowed = ORDER.filter((tab) => actor.role === 'admin' || actor.menus.includes(tab))
  // The last tab opened, kept in this browser so a reload reopens it (a tab no longer allowed is ignored).
  const [current, setCurrent] = useStoredTab<SalesTab>('sales:tab', allowed)
  const [actions, setActions] = useState<HTMLDivElement | null>(null)

  if (!allowed.length) {
    return (
      <div className="clients-empty">
        <EmptyState message="No Sales access" detail="Ask your admin to turn on a Sales tab for your role." />
      </div>
    )
  }

  if (allowed.length === 1) {
    return (
      <div className="settings-tabs sales-page">
        <div className="settings-tabs__bar sales-bar" data-single>
          <div ref={setActions} className="settings-tabs__actions checklists-actions sales-actions" />
        </div>
        <div>
          {allowed[0] === 'sales:payments'
            ? <PaymentsPanel actor={actor} salons={salons} actions={actions} />
            : <TargetsPanel actor={actor} actions={actions} />}
        </div>
      </div>
    )
  }

  return (
    <Tabs className="settings-tabs sales-page" value={current} onValueChange={(value) => setCurrent(value as SalesTab)}>
      <div className="settings-tabs__bar sales-bar">
        <TabsList aria-label="Sales sections">
          {allowed.map((key) => (
            <TabsTab key={key} value={key}>
              {tabLabel(key)}
            </TabsTab>
          ))}
        </TabsList>
        <div ref={setActions} className="settings-tabs__actions checklists-actions sales-actions" />
      </div>
      <TabsPanel value="sales:payments">
        {current === 'sales:payments' && <PaymentsPanel actor={actor} salons={salons} actions={actions} />}
      </TabsPanel>
      <TabsPanel value="sales:targets">
        {current === 'sales:targets' && <TargetsPanel actor={actor} actions={actions} />}
      </TabsPanel>
    </Tabs>
  )
}
