import { useState } from 'react'
import type { Actor, SalonSummary } from '@/api/session'
import { LeaveListPanel } from './leave-list'

/** Leaves (leave-module.md): one list, no tabs; the bar carries the filter, the month and Apply. */
export function LeavesPage({ actor, salons }: { actor: Actor; salons: SalonSummary[] }) {
  const [actions, setActions] = useState<HTMLDivElement | null>(null)
  return (
    <div className="settings-tabs leaves-page">
      <div className="settings-tabs__bar leaves-bar">
        <div ref={setActions} className="settings-tabs__actions checklists-actions sales-actions" />
      </div>
      <LeaveListPanel actor={actor} salons={salons} actions={actions} />
    </div>
  )
}
