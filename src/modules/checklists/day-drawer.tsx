import { useState } from 'react'
import { Drawer, DrawerBackdrop, DrawerClose, DrawerContent, DrawerTitle } from '@ui-sdk/react/drawer'
import { X } from 'lucide-react'
import { getDay, type DaySummary } from '@/api/checklists'
import { Loader } from '@/defaultcomponents/loader'
import { formatDay, formatTime } from '@/lib/dates'
import { useLoad } from '@/lib/use-load'
import { DayLists } from './day-lists'
import { DayProgress, DayStatusPill } from './day-status'

/** One salon day, read only. */
export function DayDrawer({ summary, onClose }: { summary: DaySummary | null; onClose: () => void }) {
  // Keep showing the last day while the drawer animates closed.
  const [shown, setShown] = useState(summary)
  const [prev, setPrev] = useState(summary)
  if (summary !== prev) {
    setPrev(summary)
    if (summary) setShown(summary)
  }
  const day = useLoad(summary ? `${summary.salonId}/${summary.date}` : null, () => getDay(summary!.salonId, summary!.date))

  return (
    <Drawer side="right" open={summary !== null} onOpenChange={(open) => { if (!open) onClose() }}>
      <DrawerBackdrop className="shell-drawer__backdrop" />
      <DrawerContent className="user-drawer">
        {shown && (
          <>
            <div className="user-drawer__head user-drawer__head--compact">
              <DrawerTitle className="user-drawer__title">
                {shown.salonName} · {formatDay(shown.date)}
              </DrawerTitle>
              <DrawerClose className="shell-icon-button" aria-label="Close day" title="Close">
                <X aria-hidden="true" size={20} />
              </DrawerClose>
            </div>
            <div className="user-drawer__body">
              <section className="drawer-card" aria-labelledby="day-card-summary">
                <h3 id="day-card-summary" className="drawer-card__title">Day</h3>
                <dl className="drawer-card__rows">
                  <div className="drawer-row">
                    <dt>Status</dt>
                    <dd><DayStatusPill status={shown.status} /></dd>
                  </div>
                  <div className="drawer-row">
                    <dt>Ticked</dt>
                    <dd><DayProgress done={shown.done} total={shown.total} /></dd>
                  </div>
                  <div className="drawer-row">
                    <dt>Manager</dt>
                    <dd>{shown.managerName ?? '—'}</dd>
                  </div>
                  <div className="drawer-row">
                    <dt>Submitted</dt>
                    <dd>{shown.submittedAt ? formatTime(shown.submittedAt) : '—'}</dd>
                  </div>
                </dl>
              </section>
              {day.error ? (
                <p className="user-form__error" role="alert">{day.error}</p>
              ) : day.data ? (
                <DayLists day={day.data} stacked />
              ) : (
                <Loader fill label="Loading the day…" />
              )}
            </div>
          </>
        )}
      </DrawerContent>
    </Drawer>
  )
}
