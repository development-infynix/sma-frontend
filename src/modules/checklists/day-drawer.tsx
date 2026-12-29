import { useState } from 'react'
import { Button } from '@ui-sdk/react/button'
import { Drawer, DrawerBackdrop, DrawerClose, DrawerContent, DrawerTitle } from '@ui-sdk/react/drawer'
import { Tabs, TabsList, TabsPanel, TabsTab } from '@ui-sdk/react/tabs'
import { Check, ImagePlus, X } from 'lucide-react'
import { approveDay, getDay, rejectDay, uploadRejectionPhoto, type Day, type DaySummary } from '@/api/checklists'
import { ApiError } from '@/api/session'
import type { Role } from '@/api/session'
import { Alert } from '@/defaultcomponents/alert'
import { EmptyState } from '@/defaultcomponents/empty-state'
import { Loader } from '@/defaultcomponents/loader'
import { clockLabel, formatDay, formatTime } from '@/lib/dates'
import { tooBig, UPLOAD_MAX_LABEL } from '@/lib/upload-limit'
import { toast } from '@/lib/toast'
import { useLoad } from '@/lib/use-load'
import { DayLists } from './day-lists'
import { DayProgress, DayStatusPill } from './day-status'

export type StepState = 'done' | 'current' | 'waiting' | 'skipped' | 'rejected'

/** Photos a rejection may carry. */
const MAX_PHOTOS = 5

/** One line of an approval's progress (deep cleans use it too). */
export function Step({ state, title, children }: { state: StepState; title: string; children: React.ReactNode }) {
  return (
    <li className="approval-step" data-state={state}>
      <span className="approval-step__dot" aria-hidden="true">
        {state === 'done' && <Check size={16} strokeWidth={3} />}
        {state === 'rejected' && <X size={16} strokeWidth={3} />}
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
  const [rejecting, setRejecting] = useState(false)
  const rejected = day.approval === 'rejected'
  // Who rejected it: admin once the cluster manager had approved (or with no cluster manager), else the cluster manager.
  const rejectedAt: 'cluster' | 'admin' | null = !rejected ? null : day.needsCluster && !day.clusterApprovedAt ? 'cluster' : 'admin'
  const submitted = day.status === 'submitted'
  const level = role === 'cluster' ? 'cluster manager' : 'admin'
  const at = (iso: string | null, by: string | null) => `${by ?? 'Someone'} at ${iso ? formatTime(iso) : ''}`

  const expired = day.approval === 'expired'
  const clusterState: StepState = !day.needsCluster
    ? 'skipped'
    : rejectedAt === 'cluster'
      ? 'rejected'
      : day.clusterApprovedAt
      ? 'done'
      : day.approval === 'waiting_cluster'
        ? 'current'
        : 'waiting'
  const adminState: StepState = rejectedAt === 'admin' ? 'rejected' : day.adminApprovedAt ? 'done' : day.approval === 'waiting_admin' ? 'current' : 'waiting'
  const late = 'Not approved in time.'
  const rejection = <Rejection day={day} />
  const approveButton = rejecting ? (
    <RejectForm
      day={day}
      onCancel={() => setRejecting(false)}
      onRejected={(saved) => {
        setRejecting(false)
        onApproved(saved)
        toast.success('Checklist rejected', { description: `${day.salonName}, ${formatDay(day.date)}: no points for this day.` })
      }}
    />
  ) : (
    <div className="approval-step__actions">
      <Button className="btn drawer-action" data-variant="primary" type="button" onClick={() => setConfirming(true)}>
        <Check aria-hidden="true" size={16} />
        Approve
      </Button>
      <Button className="btn drawer-action" data-variant="danger" type="button" onClick={() => setRejecting(true)}>
        <X aria-hidden="true" size={16} />
        Reject
      </Button>
    </div>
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
              ? 'Not needed: admin approves alone.'
              : clusterState === 'rejected'
                ? `Rejected by ${at(day.rejectedAt, day.rejectedBy)}`
                : clusterState === 'done'
                ? `Approved by ${at(day.clusterApprovedAt, day.clusterApprovedBy)}`
                : clusterState === 'current'
                  ? 'Waiting for the cluster manager.'
                  : expired && !day.clusterApprovedAt
                    ? late
                    : 'After the salon manager submits.'}
          </p>
          {clusterState === 'rejected' && rejection}
          {clusterState === 'current' && role === 'cluster' && approveButton}
        </Step>
        {/* Admin approval off: the step stays, marked not required (the cluster manager's approval is final). */}
        <Step state={day.needsAdmin || adminState === 'rejected' ? adminState : 'skipped'} title="Admin">
          <p className="approval-step__text">
            {adminState === 'rejected'
              ? `Rejected by ${at(day.rejectedAt, day.rejectedBy)}`
              : !day.needsAdmin
              ? 'Admin approval not required.'
              : rejected
                ? 'Not needed: the day was rejected.'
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
          {adminState === 'rejected' && rejection}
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

/** A rejection: why, and the photos (each opens full size). */
function Rejection({ day }: { day: Day }) {
  return (
    <div className="rejection">
      <p className="rejection__note">{day.rejectionNote}</p>
      {day.rejectionPhotos.length > 0 && (
        <ul className="rejection__photos" aria-label="Rejection photos">
          {day.rejectionPhotos.map((photo) => (
            <li key={photo.url}>
              <a href={photo.url} target="_blank" rel="noreferrer" title={photo.name}>
                <img src={photo.url} alt={photo.name} loading="lazy" />
              </a>
            </li>
          ))}
        </ul>
      )}
      <p className="rejection__final">Final: this day gives no points.</p>
    </div>
  )
}

/**
 * Rejecting at the caller's turn: a note (required) and up to five photos, taken with the camera or
 * picked from the gallery. Photos upload first, then the day is rejected.
 */
function RejectForm({ day, onCancel, onRejected }: { day: Day; onCancel: () => void; onRejected: (day: Day) => void }) {
  const [note, setNote] = useState('')
  const [photos, setPhotos] = useState<Array<{ file: File; preview: string }>>([])
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function pick(files: FileList | null) {
    const images = Array.from(files ?? []).filter((file) => file.type.startsWith('image/'))
    const chosen = images.filter((file) => !tooBig(file))
    const room = MAX_PHOTOS - photos.length
    setError(chosen.length < images.length ? `A photo can be at most ${UPLOAD_MAX_LABEL}.` : chosen.length > room ? `Add at most ${MAX_PHOTOS} photos.` : null)
    setPhotos([...photos, ...chosen.slice(0, room).map((file) => ({ file, preview: URL.createObjectURL(file) }))])
  }

  async function submit() {
    if (!note.trim()) return
    setPending(true)
    setError(null)
    try {
      const keys: string[] = []
      for (const photo of photos) keys.push((await uploadRejectionPhoto(photo.file)).key)
      onRejected(await rejectDay(day.salonId, day.date, note.trim(), keys))
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Could not reject. Try again.')
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="reject-form">
      {error && (
        <p className="user-form__error" role="alert">
          {error}
        </p>
      )}
      <label className="event-form__textarea">
        <span>Why is it rejected?</span>
        <textarea
          rows={3}
          maxLength={1000}
          autoFocus
          placeholder="For example: back-bar not stocked, floor not mopped"
          value={note}
          disabled={pending}
          onChange={(event) => setNote(event.target.value)}
        />
      </label>
      <div className="reject-form__photos">
        {photos.map((photo, index) => (
          <span key={photo.preview} className="reject-form__photo">
            <img src={photo.preview} alt={photo.file.name} />
            <button
              type="button"
              className="reject-form__remove"
              aria-label={`Remove ${photo.file.name}`}
              disabled={pending}
              onClick={() => setPhotos(photos.filter((_, at) => at !== index))}
            >
              <X aria-hidden="true" size={14} />
            </button>
          </span>
        ))}
        {photos.length < MAX_PHOTOS && (
          <label className="reject-form__add">
            <ImagePlus aria-hidden="true" size={20} />
            <span>Add photos</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              disabled={pending}
              aria-label="Add photos"
              onChange={(event) => {
                pick(event.target.files)
                event.target.value = ''
              }}
            />
          </label>
        )}
      </div>
      <p className="reject-form__hint">Optional: up to {MAX_PHOTOS} photos, {UPLOAD_MAX_LABEL} each, for example from a branch visit. Rejecting is final; the day gives no points.</p>
      <div className="approval-step__actions">
        <Button className="btn drawer-action" data-variant="neutral" type="button" disabled={pending} onClick={onCancel}>
          Cancel
        </Button>
        <Button className="btn drawer-action" data-variant="danger" type="button" disabled={pending || !note.trim()} onClick={() => void submit()}>
          {pending ? 'Rejecting…' : 'Reject checklist'}
        </Button>
      </div>
    </div>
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
