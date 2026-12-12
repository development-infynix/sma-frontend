import { useState } from 'react'
import { createPortal } from 'react-dom'
import { Button } from '@ui-sdk/react/button'
import { ChevronLeft, ChevronRight, Plus, Trash2 } from 'lucide-react'
import { BsPersonFillExclamation } from 'react-icons/bs'
import { deleteLeave, getLeavePolicies, leaveTypeLabel, listLeaves, type Leave, type LeaveStatus } from '@/api/leaves'
import type { Actor, SalonSummary } from '@/api/session'
import { Alert } from '@/defaultcomponents/alert'
import { EmptyState } from '@/defaultcomponents/empty-state'
import { Loader } from '@/defaultcomponents/loader'
import { toast } from '@/lib/toast'
import { useLoad } from '@/lib/use-load'
import { ApplyLeaveDrawer } from './apply-drawer'
import { LeaveDetailsDrawer } from './leave-drawer'
import { MonthFilter } from '@/modules/sales/filters'
import { indiaMonth, monthLabel } from '@/modules/sales/labels'
import { LeaveFilter } from './leave-filter'
import { LeavePoliciesDrawer } from './policies-drawer'
import { canDeleteLeave, daysLabel, leaveDates, leaveWhere, statusLabel } from './labels'

type StatusFilter = LeaveStatus | 'document' | 'unapproved' | 'all'

const STATUSES: Array<{ value: StatusFilter; label: string }> = [
  { value: 'document', label: 'Waiting for applicant' },
  { value: 'pending', label: 'Waiting for HR' },
  { value: 'hr_approved', label: 'Waiting for admin' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Not approved' },
  { value: 'unapproved', label: 'Unapproved leave' },
  { value: 'cancelled', label: 'Cancelled' },
  { value: 'all', label: 'All' },
]

const PAGE_SIZE = 20

/**
 * The leave applications this person may see for a month (leave-module.md L6): HR and admin see
 * everyone's; managers their own and their people's; staff their own. Everyone but admin applies.
 */
export function LeaveListPanel({
  actor,
  salons,
  actions,
}: {
  actor: Actor
  salons: SalonSummary[]
  actions: HTMLElement | null
}) {
  const [month, setMonth] = useState(indiaMonth)
  const [status, setStatus] = useState<StatusFilter>('all')
  const [salonId, setSalonId] = useState('')
  const [page, setPage] = useState(1)
  const [version, setVersion] = useState(0)
  const [applying, setApplying] = useState(false)
  const [open, setOpen] = useState<Leave | null>(null)
  const [deleting, setDeleting] = useState<Leave | null>(null)
  const [policies, setPolicies] = useState(false)

  const decides = actor.role === 'admin' || actor.role === 'hr'
  const canApply = actor.role !== 'admin'
  const showSalon = decides || (actor.role === 'cluster' && salons.length > 1)
  const filters = {
    status,
    salonId: salonId || undefined,
    month,
    page,
  }
  const leaves = useLoad(`leaves:${JSON.stringify(filters)}:${version}`, () => listLeaves(filters))
  // HR deletes only when admin's policy allows it, and never an HR person's; admin always can.
  const rules = useLoad(actor.role === 'hr' ? `leave-policies:list:${version}` : null, getLeavePolicies)
  const canDelete = (leave: Leave) => canDeleteLeave(actor, leave, rules.data)
  const data = leaves.data
  const reload = () => setVersion((value) => value + 1)
  const totalPages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1

  const salonOptions = [
    { value: '', label: 'All salons' },
    ...(decides ? [{ value: 'none', label: 'Cluster managers and HR' }] : []),
    ...salons.map((salon) => ({ value: salon.id, label: salon.name })),
  ]

  const bar = (
    <>
      {canApply && (
        <Button className="btn settings-tabs__action" data-variant="primary" type="button" onClick={() => setApplying(true)} aria-label="Add off day" title="Add off day">
          <Plus aria-hidden="true" size={16} />
          <span className="settings-tabs__action-label">Off day</span>
        </Button>
      )}
      <LeaveFilter
        label="Filter off days"
        groups={[
          ...(showSalon ? [{ label: 'Salon', value: salonId, fallback: '', options: salonOptions, onChange: (value: string) => { setSalonId(value); setPage(1) } }] : []),
          { label: 'Status', value: status, fallback: 'all', options: STATUSES, onChange: (value: string) => { setStatus(value as StatusFilter); setPage(1) } },
        ]}
      />
      <MonthFilter value={month} menuClassName="leaves-month-menu" onChange={(value) => { setMonth(value); setPage(1) }} />
      <Button className="btn settings-tabs__action" data-variant="primary" type="button" aria-label="Off day policies" title="Off day policies" onClick={() => setPolicies(true)}>
        <BsPersonFillExclamation aria-hidden="true" size={19} />
        <span className="settings-tabs__action-label">Policies</span>
      </Button>
    </>
  )

  return (
    <>
      {actions && createPortal(bar, actions)}

      {leaves.error ? (
        <p className="user-form__error" role="alert">{leaves.error}</p>
      ) : !data ? (
        <Loader fill label="Loading off days…" />
      ) : (
        <div className="leaves-view">
          {data.total === 0 ? (
            <div className="clients-empty">
              <EmptyState
                art="no-leaves"
                message={`No off days in ${monthLabel(month)}`}
                detail={status !== 'all' || salonId ? 'Change the filter or the month from the bar.' : canApply ? `Add your off day from the bar. ${actor.role === 'hr' ? 'Admin' : 'HR'} approves it and you see the answer here.` : 'Applications show here as people send them.'}
              />
            </div>
          ) : (
            <>
              <ul className="payments-cards" aria-label="Off day requests">
                {data.items.map((leave) => (
                  <li key={leave.id}>
                    <LeaveCard leave={leave} actor={actor} onOpen={() => setOpen(leave)} onDelete={canDelete(leave) ? () => setDeleting(leave) : undefined} />
                  </li>
                ))}
              </ul>
              {totalPages > 1 && (
                <p className="leaves-pager clients-pager">
                  <button type="button" className="shell-icon-button" aria-label="Previous page" title="Previous page" disabled={page <= 1} onClick={() => setPage(page - 1)}>
                    <ChevronLeft aria-hidden="true" size={18} />
                  </button>
                  <span>
                    Page {page} of {totalPages}
                  </span>
                  <button type="button" className="shell-icon-button" aria-label="Next page" title="Next page" disabled={page >= totalPages} onClick={() => setPage(page + 1)}>
                    <ChevronRight aria-hidden="true" size={18} />
                  </button>
                </p>
              )}
            </>
          )}
        </div>
      )}

      <ApplyLeaveDrawer
        actor={actor}
        open={applying}
        onOpenChange={setApplying}
        onApplied={() => {
          setApplying(false)
          setPage(1)
          reload()
        }}
      />
      <LeavePoliciesDrawer open={policies} actor={actor} onOpenChange={setPolicies} />
      <LeaveDetailsDrawer leave={open} actorId={actor.id} onClose={() => setOpen(null)} onChanged={reload} />
      <Alert
        open={deleting !== null}
        onOpenChange={(next) => { if (!next) setDeleting(null) }}
        title="Delete this off day?"
        description={deleting ? `${deleting.person.name}'s ${leaveTypeLabel(deleting.type).toLowerCase()}, ${leaveDates(deleting)}, is removed for good with its history and attachment. It cannot be undone.` : ''}
        confirmLabel="Delete off day"
        pendingLabel="Deleting…"
        tone="danger"
        onConfirm={async () => {
          if (!deleting) return
          await deleteLeave(deleting.id)
          toast.success('Off day deleted', { description: `${deleting.person.name} · ${leaveDates(deleting)}` })
          setDeleting(null)
          reload()
        }}
      />
    </>
  )
}

/** One application at a glance: who and how long, then the dates, type and status. */
export function LeaveCard({
  leave,
  actor,
  onOpen,
  onDelete,
  byType,
  expanded,
  loading,
}: {
  leave: Leave
  actor: Actor
  onOpen: () => void
  onDelete?: () => void
  /** In one person's records: the type is the title, no name. */
  byType?: boolean
  /** In one person's records: the card opens its thread in place. */
  expanded?: boolean
  /** Its thread is loading: a small loader in place of the status. */
  loading?: boolean
}) {
  const self = leave.person.id === actor.id
  const where = leaveWhere(leave)
  return (
    <div className="leave-card-wrap">
      <button
        type="button"
        className="payment-card leave-card"
        data-status={leave.status}
        data-deletable={onDelete ? '' : undefined}
        data-expanded={expanded || undefined}
        aria-expanded={expanded}
        aria-busy={loading || undefined}
        onClick={onOpen}
      >
        <span className="payment-card__head">
          <span className="payment-card__who">
            <span className="payment-card__name">
              {byType ? leaveTypeLabel(leave.type) : leave.person.name}
              {!byType && self && ' (you)'}
            </span>
            <span className="payment-card__phone">{byType ? where : `${leaveTypeLabel(leave.type)} · ${where}`}</span>
          </span>
        </span>
        <span className="payment-card__foot">
          <span className="payment-card__meta">
            {leaveDates(leave)} ({daysLabel(leave.days)})
          </span>
          {loading ? (
            <Loader small label="Opening…" />
          ) : (
            <span className="leaves-status" data-status={leave.status}>
              {statusLabel(leave)}
            </span>
          )}
        </span>
      </button>
      {/* Admin only: a hard delete, beside the card rather than inside its button. */}
      {onDelete && (
        <button type="button" className="shell-icon-button leave-card__delete" aria-label={`Delete ${leave.person.name}'s off day`} title="Delete off day" onClick={onDelete}>
          <Trash2 aria-hidden="true" size={16} />
        </button>
      )}
    </div>
  )
}
