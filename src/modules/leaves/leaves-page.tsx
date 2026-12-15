import { useState } from 'react'
import { Tabs, TabsList, TabsPanel, TabsTab } from '@ui-sdk/react/tabs'
import type { Actor, SalonSummary } from '@/api/session'
import { useStoredTab } from '@/lib/stored-tab'
import { LeaveListPanel } from './leave-list'
import { StaffsPanel } from './staffs-panel'

const TABS = ['off-days', 'staffs'] as const

/**
 * Leaves (leave-module.md), as the reference's leave board: the bar (policies, add, salon, status), the
 * counts, then the applications beside who is away this week. HR also keeps the Staffs tab (each person's
 * records); everyone else finds a person's records in Settings, in the user drawer's Off days tab.
 */
export function LeavesPage({ actor, salons }: { actor: Actor; salons: SalonSummary[] }) {
  const [actions, setActions] = useState<HTMLDivElement | null>(null)
  const [tab, setTab] = useStoredTab('leaves:tab', TABS)

  if (actor.role !== 'hr') {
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
        <TabsList aria-label="Leaves sections">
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
