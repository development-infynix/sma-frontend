import { useEffect, useState } from 'react'
import { Button } from '@ui-sdk/react/button'
import { Drawer, DrawerBackdrop, DrawerClose, DrawerContent, DrawerTitle } from '@ui-sdk/react/drawer'
import { X } from 'lucide-react'
import { ApiError, type Role } from '@/api/session'
import { approveReport, deleteReport, getReport, type Report } from '@/api/reports'
import { Alert } from '@/defaultcomponents/alert'
import { Loader } from '@/defaultcomponents/loader'
import { formatDay, formatTime } from '@/lib/dates'
import { toast } from '@/lib/toast'
import { useLoad } from '@/lib/use-load'
import { ReportChain } from './reports-chain'
import { ReportForm } from './report-form'

const EDIT_WINDOW_MS = 15 * 60 * 1000

export function ReportDrawer({
  report,
  userId,
  role,
  mode,
  open,
  onClose,
  onChanged,
  onDeleted,
  onEdit,
  onAlreadyFiled,
}: {
  report: Report | null
  userId: string
  role: Role
  mode: 'view' | 'new' | 'edit'
  open: boolean
  onClose: () => void
  onChanged: (report: Report) => void
  onDeleted: (report: Report) => void
  onEdit: (report: Report) => void
  onAlreadyFiled?: () => void
}) {
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [approving, setApproving] = useState(false)
  const [now, setNow] = useState(() => Date.now())
  const data = useLoad(mode === 'view' && report ? report.id : null, () => getReport(report!.id))
  const current = data.data ?? report
  const isAuthor = Boolean(current && current.createdBy === userId)
  const remainingSeconds = isAuthor && current
    ? Math.max(0, Math.ceil((Date.parse(current.submittedAt) + EDIT_WINDOW_MS - now) / 1000))
    : 0
  const canEdit = Boolean(isAuthor && current?.editable && remainingSeconds > 0)
  const canDelete = Boolean(isAuthor && current?.deletable && remainingSeconds > 0)

  useEffect(() => {
    if (mode !== 'view' || !isAuthor) return
    const refresh = () => setNow(Date.now())
    const firstRefresh = window.setTimeout(refresh, 0)
    const interval = window.setInterval(() => setNow(Date.now()), 1000)
    return () => {
      window.clearTimeout(firstRefresh)
      window.clearInterval(interval)
    }
  }, [current?.id, current?.submittedAt, isAuthor, mode])

  async function approve() {
    if (!current) return
    setApproving(true)
    try {
      const saved = await approveReport(current.id)
      data.set(saved)
      onChanged(saved)
      toast.success('Report approved')
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : 'Could not approve the report.')
    } finally {
      setApproving(false)
    }
  }

  return (
    <>
      <Drawer side="right" open={open} onOpenChange={(next) => { if (!next) onClose() }}>
        <DrawerBackdrop className="shell-drawer__backdrop" />
        <DrawerContent className="user-drawer">
          <div className="user-drawer__head user-drawer__head--compact">
            <DrawerTitle className="user-drawer__title">
              {mode === 'new' ? 'New report' : mode === 'edit' ? 'Edit report' : current ? `${current.createdByName ?? 'Report'} · ${formatDay(current.date)}` : 'Report'}
            </DrawerTitle>
            <DrawerClose className="shell-icon-button" aria-label="Close report" title="Close">
              <X aria-hidden="true" size={20} />
            </DrawerClose>
          </div>
          {mode === 'new' || mode === 'edit' ? (
            <ReportForm
              report={mode === 'edit' ? current ?? undefined : undefined}
              onCancel={onClose}
              onAlreadyFiled={(message) => {
                toast.error(message)
                onAlreadyFiled?.()
                onClose()
              }}
              onSaved={(saved) => {
                onChanged(saved)
                toast.success(mode === 'edit' ? 'Report updated' : 'Report submitted')
                onClose()
              }}
            />
          ) : !current || (!data.data && !data.error) ? (
            <Loader fill label="Loading report…" />
          ) : (
            <>
              <div className="user-drawer__body report-drawer__body">
                <section className="drawer-card report-drawer__details" aria-labelledby="report-details-title">
                  <h3 id="report-details-title" className="drawer-card__title">Report details</h3>
                  <dl className="drawer-card__rows report-drawer__metadata">
                    <div className="drawer-row"><dt>Date</dt><dd>{formatDay(current.date)}</dd></div>
                    <div className="drawer-row">
                      <dt>Filed by</dt>
                      <dd>{current.createdByName ?? 'Someone'}{current.salonName ? ` · ${current.salonName}` : ''}</dd>
                    </div>
                    <div className="drawer-row"><dt>Submitted</dt><dd>{formatTime(current.submittedAt)}</dd></div>
                    {current.editedAt && (
                      <div className="drawer-row"><dt>Edited</dt><dd>{formatTime(current.editedAt)}</dd></div>
                    )}
                    {current.late && <div className="drawer-row"><dt>Status</dt><dd className="report-drawer__late">Late</dd></div>}
                  </dl>
                </section>
                <section className="drawer-card" aria-labelledby="report-works-title">
                  <h3 id="report-works-title" className="drawer-card__title">Works</h3>
                  <div className="report-drawer__section-content">
                    <ol className="report-drawer__works">
                      {current.reports.map((work, index) => <li key={`${index}-${work}`}><span>{index + 1}</span><p>{work}</p></li>)}
                    </ol>
                    {current.attachment && (
                      <a
                        className="report-drawer__attachment"
                        href={current.attachment.url}
                        target={current.attachment.type === 'url' ? '_blank' : undefined}
                        rel={current.attachment.type === 'url' ? 'noreferrer' : undefined}
                      >
                        {current.attachment.type === 'url' ? 'Open link' : `Download ${current.attachment.name}`}
                      </a>
                    )}
                  </div>
                </section>
                {current.chain.length > 0 && (
                  <section className="drawer-card report-drawer__chain" aria-labelledby="report-chain-title">
                    <h3 id="report-chain-title" className="drawer-card__title">Approval chain</h3>
                    <div className="report-drawer__chain-content">
                      <ReportChain
                        chain={current.chain}
                        role={role}
                        approving={approving}
                        onApprove={() => void approve()}
                      />
                    </div>
                  </section>
                )}
              </div>
              {isAuthor && (
                <div className="user-drawer__foot report-drawer__foot">
                  {remainingSeconds === 0 ? (
                    <span className="report-drawer__timer report-drawer__timer--expired">
                      You cannot edit or delete the report
                    </span>
                  ) : (
                    <span className="report-drawer__timer" role="timer" aria-label="Time remaining to edit or delete the report">
                      <span className="report-drawer__timer-value">
                        {`${String(Math.floor(remainingSeconds / 60)).padStart(2, '0')}:${String(remainingSeconds % 60).padStart(2, '0')}`}
                      </span>
                    </span>
                  )}
                  <div className="report-drawer__actions">
                    {canEdit && (
                      <Button className="btn drawer-action" data-variant="secondary" type="button" onClick={() => onEdit(current)}>
                        Edit
                      </Button>
                    )}
                    {canDelete && (
                      <Button className="btn drawer-action" data-variant="danger" type="button" onClick={() => setDeleteOpen(true)}>
                        Delete
                      </Button>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </DrawerContent>
      </Drawer>
      <Alert
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete this report?"
        description="This removes your report and its attachment. It cannot be undone."
        confirmLabel="Delete report"
        tone="danger"
        onConfirm={async () => {
          if (!current) return
          await deleteReport(current.id)
          onDeleted(current)
          toast.success('Report deleted')
          onClose()
        }}
      />
    </>
  )
}
