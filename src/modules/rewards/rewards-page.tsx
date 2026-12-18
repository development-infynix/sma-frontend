import { useState } from 'react'
import { createPortal } from 'react-dom'
import { Tabs, TabsList, TabsPanel, TabsTab } from '@ui-sdk/react/tabs'
import type { Actor } from '@/api/session'
import { useStoredTab } from '@/lib/stored-tab'
import { MonthFilter } from '@/modules/sales/filters'
import { indiaMonth } from '@/modules/sales/labels'
import { EarnPanel } from './earn-panel'
import { MinePanel } from './mine-panel'

type RewardsTab = 'mine' | 'analytics' | 'earn'
const LABELS: Record<RewardsTab, string> = { mine: 'My points', analytics: 'Analytics', earn: 'Allocation' }

/**
 * Rewards (backend docs/points.md): the points ledger on its own screen. Everyone but admin has their
 * own points; admin, cluster and salon managers have Analytics (blank for now); everyone sees the allocation.
 */
export function RewardsPage({ actor }: { actor: Actor }) {
  const tabs: RewardsTab[] =
    actor.role === 'admin' ? ['analytics', 'earn']
    : actor.role === 'staff' ? ['mine', 'earn']
    : ['mine', 'analytics', 'earn']
  const [current, setCurrent] = useStoredTab<RewardsTab>('rewards:tab', tabs)
  const [month, setMonth] = useState(indiaMonth)
  const [actions, setActions] = useState<HTMLDivElement | null>(null)

  return (
    <Tabs className="settings-tabs sales-page" value={current} onValueChange={(value) => setCurrent(value as RewardsTab)}>
      <div className="settings-tabs__bar sales-bar">
        <TabsList aria-label="Rewards sections">
          {tabs.map((tab) => (
            <TabsTab key={tab} value={tab}>
              {LABELS[tab]}
            </TabsTab>
          ))}
        </TabsList>
        <div ref={setActions} className="settings-tabs__actions checklists-actions sales-actions" />
      </div>
      {/* Only My points is a month's. */}
      {current === 'mine' && actions && createPortal(<MonthFilter value={month} onChange={setMonth} />, actions)}
      {tabs.map((tab) => (
        <TabsPanel key={tab} value={tab}>
          {tab === current && (
            tab === 'mine' ? <MinePanel month={month} />
            : tab === 'earn' ? <EarnPanel isAdmin={actor.role === 'admin'} />
            : null // Analytics: blank until its figures and charts are decided.
          )}
        </TabsPanel>
      ))}
    </Tabs>
  )
}
