import { useState } from 'react'
import { createPortal } from 'react-dom'
import { Tabs, TabsList, TabsPanel, TabsTab } from '@ui-sdk/react/tabs'
import type { Actor } from '@/api/session'
import { useStoredTab } from '@/lib/stored-tab'
import { MonthFilter } from '@/modules/sales/filters'
import { indiaMonth } from '@/modules/sales/labels'
import { EarnPanel } from './earn-panel'
import { MinePanel } from './mine-panel'

type RewardsTab = 'mine' | 'earn'
const LABELS: Record<RewardsTab, string> = { mine: 'My points', earn: 'Allocation' }

/**
 * Rewards (backend docs/points.md): the points ledger on its own screen. Everyone but admin has their
 * own points beside the allocation; admin sees only the allocation, with no tabs.
 */
export function RewardsPage({ actor }: { actor: Actor }) {
  return actor.role === 'admin' ? <EarnPanel isAdmin /> : <EarnerRewards />
}

const TABS: readonly RewardsTab[] = ['mine', 'earn']

function EarnerRewards() {
  const [current, setCurrent] = useStoredTab<RewardsTab>('rewards:tab', TABS)
  const [month, setMonth] = useState(indiaMonth)
  const [actions, setActions] = useState<HTMLDivElement | null>(null)

  return (
    <Tabs className="settings-tabs sales-page" value={current} onValueChange={(value) => setCurrent(value as RewardsTab)}>
      <div className="settings-tabs__bar sales-bar">
        <TabsList aria-label="Rewards sections">
          {TABS.map((tab) => (
            <TabsTab key={tab} value={tab}>
              {LABELS[tab]}
            </TabsTab>
          ))}
        </TabsList>
        <div ref={setActions} className="settings-tabs__actions checklists-actions sales-actions" />
      </div>
      {/* Only My points is a month's. */}
      {current === 'mine' && actions && createPortal(<MonthFilter value={month} onChange={setMonth} />, actions)}
      {TABS.map((tab) => (
        <TabsPanel key={tab} value={tab}>
          {tab === current && (
            tab === 'mine' ? <MinePanel month={month} /> : <EarnPanel isAdmin={false} />
          )}
        </TabsPanel>
      ))}
    </Tabs>
  )
}
