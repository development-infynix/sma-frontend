import { useState } from 'react'
import { createPortal } from 'react-dom'
import { Button } from '@ui-sdk/react/button'
import { Menu, MenuContent, MenuRadioGroup, MenuRadioItem, MenuTrigger } from '@ui-sdk/react/menu'
import { Check, ChevronDown, ChevronLeft, ChevronRight, Plus, Store, Trash2 } from 'lucide-react'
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
import { addDays, formatDay, todayInKolkata } from '@/lib/dates'
import { indiaMonth } from '@/modules/sales/labels'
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

  const salonName = salonOptions.find((option) => option.value === salonId)?.label ?? 'All salons'
  const bar = (
    <>
      <Button className="btn settings-tabs__action" data-variant="primary" type="button" aria-label="Off day policies" title="Off day policies" onClick={() => setPolicies(true)}>
        <BsPersonFillExclamation aria-hidden="true" size={19} />
        <span className="settings-tabs__action-label">Policies</span>
      </Button>
      {canApply && (
        <Button className="btn settings-tabs__action" data-variant="primary" type="button" onClick={() => setApplying(true)} aria-label="Add off day" title="Add off day">
          <Plus aria-hidden="true" size={16} />
          <span className="settings-tabs__action-label">Off day</span>
        </Button>
      )}
      {showSalon && (
        <Menu>
          <MenuTrigger className="btn settings-tabs__action leaves-salon" data-variant="primary" aria-label={`Salon: ${salonName}`} title="Salon">
            <Store aria-hidden="true" size={16} />
            <span className="leaves-salon__name">{salonName}</span>
            <ChevronDown aria-hidden="true" size={16} />
          </MenuTrigger>
          <MenuContent className="calendar-new-menu sales-filter-menu leaves-filter-menu" align="end" sideOffset={8}>
            <MenuRadioGroup value={salonId} onValueChange={(value) => { setSalonId(String(value)); setPage(1) }}>
              {salonOptions.map((option) => (
                <MenuRadioItem key={option.value} value={option.value} className="sales-filter-menu__item">
                  {option.label}
                  {salonId === option.value && <Check aria-hidden="true" size={16} />}
                </MenuRadioItem>
              ))}
            </MenuRadioGroup>
          </MenuContent>
        </Menu>
      )}
      {/* Every status we use, rightmost (the reference's Pending / Approved / Not approved / All). */}
      <LeaveFilter
        label="Filter by status"
        groups={[{ label: 'Status', value: status, fallback: 'all', options: STATUSES, onChange: (value: string) => { setStatus(value as StatusFilter); setPage(1) } }]}
      />
    </>
  )

  return (
    <>
      {actions && createPortal(bar, actions)}

      {/* Desktop: the leaves on the left; the counts and who is away this week on the right. */}
      <div className="leaves-board">
      <div className="leaves-board__cols">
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
                message="No off days here"
                detail={status !== 'all' || salonId ? 'Change the salon or the status from the bar.' : canApply ? `Add your off day from the bar. ${actor.role === 'hr' ? 'Admin' : 'HR'} approves it and you see the answer here.` : 'Applications show here as people send them.'}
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
      <aside className="leaves-side" aria-label="Summary">
        <LeaveTiles version={version} onStatus={(next) => { setStatus(next); setPage(1) }} />
        <AwayThisWeek version={version} />
      </aside>
      </div>
      </div>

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

/** The reference's tiles: counts over everything this person may see. A tile narrows the list to it. */
function LeaveTiles({ version, onStatus }: { version: number; onStatus: (status: StatusFilter) => void }) {
  const today = todayInKolkata()
  const counts = useLoad(`leave-tiles:${today}:${version}`, async () => {
    const [waiting, away, approved, all] = await Promise.all([
      listLeaves({ status: 'pending' }),
      listLeaves({ status: 'approved', from: today, to: today }),
      listLeaves({ status: 'approved', month: indiaMonth() }),
      listLeaves({}),
    ])
    return { waiting: waiting.total, away: away.total, approved: approved.total, all: all.total }
  })
  const tiles: Array<{ label: string; n: number | undefined; status?: StatusFilter; alert?: boolean }> = [
    { label: 'Waiting for HR', n: counts.data?.waiting, status: 'pending', alert: (counts.data?.waiting ?? 0) > 0 },
    { label: 'On leave today', n: counts.data?.away },
    { label: 'Approved this month', n: counts.data?.approved, status: 'approved' },
    { label: 'All applications', n: counts.data?.all, status: 'all' },
  ]
  return (
    <ul className="leaves-tiles" aria-label="Off day counts">
      {tiles.map((tile) => (
        <li key={tile.label}>
          <button type="button" className="leaves-tile" data-alert={tile.alert || undefined} disabled={!tile.status} onClick={() => tile.status && onStatus(tile.status)}>
            <span className="leaves-tile__label">{tile.label}</span>
            {tile.n === undefined ? (
              <span className="skeleton leaves-tile__skeleton" aria-hidden="true" />
            ) : (
              <span className="leaves-tile__value">{tile.n}</span>
            )}
          </button>
        </li>
      ))}
    </ul>
  )
}

/** Beside the list: who is away on each of the next 7 days (approved off days). */
function AwayThisWeek({ version }: { version: number }) {
  const today = todayInKolkata()
  const last = addDays(today, 6)
  const away = useLoad(`leave-week:${today}:${version}`, () => listLeaves({ status: 'approved', from: today, to: last }))
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i))
  return (
    <section className="leaves-week" aria-labelledby="leaves-week-title">
      <h3 id="leaves-week-title" className="leaves-week__title">On leave this week</h3>
      {away.error ? (
        <p className="user-form__error" role="alert">{away.error}</p>
      ) : !away.data ? (
        // While it loads: the seven day rows, as shimmering bars.
        <ul className="leaves-week__days" role="status" aria-label="Loading who is away">
          {days.map((day, i) => (
            <li key={day} aria-hidden="true">
              <span className="skeleton leaves-week__skeleton" style={{ width: '64px' }} />
              <span className="skeleton leaves-week__skeleton" style={{ width: ['58%', '40%', '70%', '46%'][i % 4] }} />
            </li>
          ))}
        </ul>
      ) : (
        <ul className="leaves-week__days">
          {days.map((day) => {
            const people = away.data!.items.filter((leave) => leave.from <= day && leave.to >= day)
            return (
              <li key={day}>
                <span className="leaves-week__day">{day === today ? 'Today' : formatDay(day)}</span>
                <span className="leaves-week__who" data-none={!people.length || undefined}>
                  {people.length ? people.map((leave) => leave.person.name).join(', ') : 'No one'}
                </span>
              </li>
            )
          })}
        </ul>
      )}
      {away.data?.hasMore && <p className="leaves-week__more">More than {away.data.items.length} off days this week: see the list.</p>}
    </section>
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
  const appliedFor = leave.appliedBy.id !== leave.person.id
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
            <span className="payment-card__phone">{where}</span>
          </span>
          {loading ? (
            <Loader small label="Opening…" />
          ) : (
            <span className="leaves-status" data-status={leave.status}>
              {statusLabel(leave)}
            </span>
          )}
        </span>
        <span className="leave-card__rule">
          {!byType && <span className="leave-card__type">{leaveTypeLabel(leave.type)}</span>}
          <span>{leaveDates(leave)}</span>
          <b>{daysLabel(leave.days)}</b>
        </span>
        <span className="leave-card__applied">
          {appliedFor ? `Applied by ${leave.appliedBy.name} for ${self ? 'you' : 'them'}` : 'Applied'} · {formatDay(leave.createdAt.slice(0, 10))}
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
