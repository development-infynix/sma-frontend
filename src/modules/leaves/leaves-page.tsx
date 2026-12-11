import { useState } from 'react'
import { Tabs, TabsList, TabsPanel, TabsTab } from '@ui-sdk/react/tabs'
import type { Actor, SalonSummary } from '@/api/session'
import { useStoredTab } from '@/lib/stored-tab'
import { LeaveListPanel } from './leave-list'
import { StaffsPanel } from './staffs-panel'

const TABS = ['off-days', 'staffs'] as const

/**
 * Off days (leave-module.md). HR and admin get two tabs: Off days (the requests) and Staffs (each
 * person's records). Everyone else gets the one list, no tabs. The bar carries the tab's actions.
 */
export function LeavesPage({ actor, salons }: { actor: Actor; salons: SalonSummary[] }) {
  const [actions, setActions] = useState<HTMLDivElement | null>(null)
  const [tab, setTab] = useStoredTab('leaves:tab', TABS)
  const tabs = actor.role === 'admin' || actor.role === 'hr'

  if (!tabs) {
    return (
      <div className="settings-tabs leaves-page">
        <div className="settings-tabs__bar leaves-bar">
          <div ref={setActions} className="settings-tabs__actions checklists-actions sales-actions" />
        </div>
        <LeaveListPanel actor={actor} salons={salons} actions={actions} />
      </div>
    )
  }

  return (
    <Tabs className="settings-tabs leaves-page" value={tab} onValueChange={(value) => setTab(value as (typeof TABS)[number])}>
      <div className="settings-tabs__bar leaves-bar">
        <TabsList aria-label="Off days sections">
          <TabsTab value="off-days">Off days</TabsTab>
          <TabsTab value="staffs">Staffs</TabsTab>
        </TabsList>
        <div ref={setActions} className="settings-tabs__actions checklists-actions sales-actions" />
      </div>
      <TabsPanel value="off-days">
        {tab === 'off-days' && <LeaveListPanel actor={actor} salons={salons} actions={actions} />}
      </TabsPanel>
      <TabsPanel value="staffs">
        {tab === 'staffs' && <StaffsPanel actor={actor} salons={salons} actions={actions} />}
      </TabsPanel>
    </Tabs>
  )
}
