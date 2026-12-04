import { useState } from 'react'
import { Button } from '@ui-sdk/react/button'
import { Drawer, DrawerBackdrop, DrawerClose, DrawerContent, DrawerTitle } from '@ui-sdk/react/drawer'
import { Tabs, TabsList, TabsPanel, TabsTab } from '@ui-sdk/react/tabs'
import { Check, X } from 'lucide-react'
import { approveDay, getDay, type Day, type DaySummary } from '@/api/checklists'
import type { Role } from '@/api/session'
import { Alert } from '@/defaultcomponents/alert'
import { EmptyState } from '@/defaultcomponents/empty-state'
import { Loader } from '@/defaultcomponents/loader'
import { clockLabel, formatDay, formatTime } from '@/lib/dates'
import { toast } from '@/lib/toast'
import { useLoad } from '@/lib/use-load'
import { DayLists } from './day-lists'
import { DayProgress, DayStatusPill } from './day-status'

type StepState = 'done' | 'current' | 'waiting' | 'skipped'

function Step({ state, title, children }: { state: StepState; title: string; children: React.ReactNode }) {
  return (
    <li className="approval-step" data-state={state}>
      <span className="approval-step__dot" aria-hidden="true">
        {state === 'done' && <Check size={16} strokeWidth={3} />}
      </span>
      <div className="approval-step__body">
        <h4 className="approval-step__title">{title}</h4>
        {children}
      </div>
    </li>
  )
}

/**
 * The day's two approvals as a vertical progress line: submitted by the salon manager, then the
 * cluster manager, then admin. Whoever's turn it is gets Approve.
 */
function ApprovalSteps({ day, role, onApproved }: { day: Day; role: Role; onApproved: (day: Day) => void }) {
  const [confirming, setConfirming] = useState(false)
  const submitted = day.status === 'submitted'
  const level = role === 'cluster' ? 'cluster manager' : 'admin'
  const at = (iso: string | null, by: string | null) => `${by ?? 'Someone'} at ${iso ? formatTime(iso) : ''}`

  const expired = day.approval === 'expired'
  const clusterState: StepState = !day.needsCluster
    ? 'skipped'
    : day.clusterApprovedAt
      ? 'done'
      : day.approval === 'waiting_cluster'
        ? 'current'
        : 'waiting'
  const adminState: StepState = day.adminApprovedAt ? 'done' : day.approval === 'waiting_admin' ? 'current' : 'waiting'
  const late = 'Not approved in time.'
  const approveButton = (
    <Button className="btn drawer-action" data-variant="primary" type="button" onClick={() => setConfirming(true)}>
      <Check aria-hidden="true" size={16} />
      Approve
    </Button>
  )

  return (
    <>
      {day.approveBy && (
        <p className="approval-steps__deadline" data-expired={expired || undefined}>
          {expired ? `Approvals closed at ${clockLabel(day.approveBy)}.` : `Approve by ${clockLabel(day.approveBy)}.`}
        </p>
      )}
      <ol className="approval-steps">
        <Step state={submitted ? 'done' : 'current'} title="Submitted by the salon manager">
          <p className="approval-step__text">
            {submitted ? at(day.submittedAt, day.submittedByName) : 'Not every list is submitted yet.'}
          </p>
        </Step>
        <Step state={clusterState} title="Cluster manager">
          <p className="approval-step__text">
            {clusterState === 'skipped'
              ? 'This salon has no cluster manager; admin approves alone.'
              : clusterState === 'done'
                ? `Approved by ${at(day.clusterApprovedAt, day.clusterApprovedBy)}`
                : clusterState === 'current'
                  ? 'Waiting for the cluster manager.'
                  : expired && !day.clusterApprovedAt
                    ? late
                    : 'After the salon manager submits.'}
          </p>
          {clusterState === 'current' && role === 'cluster' && approveButton}
        </Step>
        {/* Admin approval off: the step stays, marked not required (the cluster manager's approval is final). */}
        <Step state={day.needsAdmin ? adminState : 'skipped'} title="Admin">
          <p className="approval-step__text">
            {!day.needsAdmin
              ? 'Admin approval not required.'
              : adminState === 'done'
                ? `Approved by ${at(day.adminApprovedAt, day.adminApprovedBy)}`
                : adminState === 'current'
                  ? 'Waiting for admin.'
                  : expired
                    ? late
                    : day.needsCluster
                      ? 'After the cluster manager approves.'
                      : 'After the salon manager submits.'}
          </p>
          {day.needsAdmin && adminState === 'current' && role === 'admin' && approveButton}
        </Step>
      </ol>
      <Alert
        open={confirming}
        onOpenChange={setConfirming}
        title={`Approve ${day.salonName}, ${formatDay(day.date)}?`}
        description={`You approve this day's checklist as ${level}. This cannot be undone.`}
        confirmLabel="Approve"
        pendingLabel="Approving…"
        tone="primary"
        onConfirm={async () => {
          const saved = await approveDay(day.salonId, day.date)
          onApproved(saved)
          toast.success('Checklist approved', {
            description:
              saved.approval === 'approved'
                ? `${day.salonName}, ${formatDay(day.date)} is fully approved.`
                : `${day.salonName}, ${formatDay(day.date)} now waits for admin.`,
          })
        }}
      />
    </>
  )
}

/** One salon day: its checklists, and its approval progress (cluster manager, then admin). */
export function DayDrawer({
  summary,
  role,
  onClose,
  onChanged,
}: {
  summary: DaySummary | null
  role: Role
  onClose: () => void
  /** After an approval, so the card behind updates. */
  onChanged?: (day: Day) => void
}) {
  // Keep showing the last day while the drawer animates closed.
  const [shown, setShown] = useState(summary)
  const [prev, setPrev] = useState(summary)
  const [tab, setTab] = useState('checklists')
  if (summary !== prev) {
    setPrev(summary)
    if (summary) {
      setShown(summary)
      setTab('checklists')
    }
  }
  const day = useLoad(summary ? `${summary.salonId}/${summary.date}` : null, () =>
    getDay(summary!.salonId, summary!.date),
  )
  const current: DaySummary | null = day.data ?? shown

  return (
    <Drawer
      side="right"
      open={summary !== null}
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
    >
      <DrawerBackdrop className="shell-drawer__backdrop" />
      <DrawerContent className="user-drawer">
        {/* A day off (admin's config): no tabs, just the salon and date over the off-day picture. */}
        {current?.status === 'exempt' ? (
          <>
            <div className="user-drawer__head user-drawer__head--compact">
              <DrawerTitle className="user-drawer__title">
                {current.salonName} · {formatDay(current.date)}
              </DrawerTitle>
              <DrawerClose className="shell-icon-button" aria-label="Close day" title="Close">
                <X aria-hidden="true" size={20} />
              </DrawerClose>
            </div>
            <div className="user-drawer__body day-drawer__off">
              <EmptyState
                art="off-day"
                message="It's an off day"
                detail={`No checklists and nothing to approve for ${current.salonName} on ${formatDay(current.date)}.`}
              />
            </div>
          </>
        ) : (
          current && (
            <Tabs className="day-drawer" value={tab} onValueChange={(value) => setTab(String(value))}>
              <div className="user-drawer__head user-drawer__head--compact day-drawer__head">
                {/* The tabs are the visible header; the title stays for screen readers. */}
                <DrawerTitle className="visually-hidden">
                  {current.salonName} · {formatDay(current.date)}
                </DrawerTitle>
                <TabsList aria-label="Day sections" className="day-drawer__tabs">
                  <TabsTab value="checklists">Checklists</TabsTab>
                  <TabsTab
                    value="approval"
                    disabled={!current.approvalOpen}
                    title={
                      !current.approvalOpen && current.submitBy
                        ? `Approval opens at ${clockLabel(current.submitBy)}`
                        : undefined
                    }
                  >
                    Approval
                  </TabsTab>
                </TabsList>
                <DrawerClose className="shell-icon-button" aria-label="Close day" title="Close">
                  <X aria-hidden="true" size={20} />
                </DrawerClose>
              </div>
              <TabsPanel value="checklists" className="user-drawer__body">
                {
                  <>
                    <section className="drawer-card" aria-labelledby="day-card-summary">
                      <h3 id="day-card-summary" className="drawer-card__title">
                        {current.salonName} · {formatDay(current.date)}
                      </h3>
                      <dl className="drawer-card__rows">
                        <div className="drawer-row">
                          <dt>Status</dt>
                          <dd>
                            <DayStatusPill status={current.status} />
                          </dd>
                        </div>
                        <div className="drawer-row">
                          <dt>Ticked</dt>
                          <dd>
                            <DayProgress done={current.done} total={current.total} />
                          </dd>
                        </div>
                        <div className="drawer-row">
                          <dt>Manager</dt>
                          <dd>{current.managerName ?? '—'}</dd>
                        </div>
                        <div className="drawer-row">
                          <dt>Submitted</dt>
                          <dd>{current.submittedAt ? formatTime(current.submittedAt) : '—'}</dd>
                        </div>
                      </dl>
                    </section>
                    {day.error ? (
                      <p className="user-form__error" role="alert">
                        {day.error}
                      </p>
                    ) : day.data ? (
                      <DayLists day={day.data} stacked />
                    ) : (
                      <Loader fill label="Loading the day…" />
                    )}
                  </>
                }
              </TabsPanel>
              <TabsPanel value="approval" className="user-drawer__body day-drawer__approval">
                {day.data ? (
                  <ApprovalSteps
                    day={day.data}
                    role={role}
                    onApproved={(saved) => {
                      day.set(saved)
                      onChanged?.(saved)
                    }}
                  />
                ) : day.error ? (
                  <p className="user-form__error" role="alert">
                    {day.error}
                  </p>
                ) : (
                  <Loader fill label="Loading the day…" />
                )}
              </TabsPanel>
            </Tabs>
          )
        )}
      </DrawerContent>
    </Drawer>
  )
}
