import { useState } from 'react'
import { Tabs, TabsList, TabsPanel, TabsTab } from '@ui-sdk/react/tabs'
import type { Actor, SalonSummary } from '@/api/session'
import { EmptyState } from '@/defaultcomponents/empty-state'
import { tabLabel, type SalesTab } from '@/lib/menus'
import { PaymentsPanel } from './payments-panel'
import { TargetsPanel } from './targets-panel'

/** Payments first (the daily tab), then Targets. */
const ORDER: SalesTab[] = ['sales:payments', 'sales:targets']

const TAB_KEY = 'sales:tab'

function readTab(): SalesTab | null {
  try {
    const stored = localStorage.getItem(TAB_KEY)
    return ORDER.includes(stored as SalesTab) ? (stored as SalesTab) : null
  } catch {
    return null
  }
}

function saveTab(tab: SalesTab) {
  try {
    localStorage.setItem(TAB_KEY, tab)
  } catch {
    // Storage off (private mode): the tab simply is not remembered.
  }
}

/**
 * Sales (sales-module.md): one bar, as Clients and Checklists: the tabs this person has on the left,
 * the open tab's filters and action on the right (each panel renders them into `actions`).
 */
export function SalesPage({ actor, salons }: { actor: Actor; salons: SalonSummary[] }) {
  const allowed = ORDER.filter((tab) => actor.role === 'admin' || actor.menus.includes(tab))
  // The last tab opened, kept in this browser so a reload reopens it (a tab no longer allowed is ignored).
  const [chosen, setChosen] = useState<SalesTab | null>(readTab)
  const [actions, setActions] = useState<HTMLDivElement | null>(null)

  if (!allowed.length) {
    return (
      <div className="clients-empty">
        <EmptyState message="No Sales access" detail="Ask your admin to turn on a Sales tab for your role." />
      </div>
    )
  }

  const current = chosen && allowed.includes(chosen) ? chosen : allowed[0]!

  return (
    <Tabs className="settings-tabs sales-page" value={current} onValueChange={(value) => {
        setChosen(value as SalesTab)
        saveTab(value as SalesTab)
      }}>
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
