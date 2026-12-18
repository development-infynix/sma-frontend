import { useCallback, useState } from 'react'
import { Button } from '@ui-sdk/react/button'
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from '@ui-sdk/react/popover'
import { Info } from 'lucide-react'
import { deleteLeave, getLeavePolicies, leaveTypeLabel, personLeaves, type Leave, type LeavePerson, type LeaveSummary } from '@/api/leaves'
import type { Actor } from '@/api/session'
import { Alert } from '@/defaultcomponents/alert'
import { EmptyState } from '@/defaultcomponents/empty-state'
import { Loader } from '@/defaultcomponents/loader'
import { toast } from '@/lib/toast'
import { useLoad } from '@/lib/use-load'
import { MonthFilter } from '@/modules/sales/filters'
import { indiaMonth, monthLabel } from '@/modules/sales/labels'
import { LeaveThread } from './leave-drawer'
import { LeaveCard } from './leave-list'
import { canDeleteLeave, leaveDates } from './labels'

const ROLE_LABEL: Record<string, string> = { hr: 'HR', staff: 'Staff', manager: 'Salon manager', cluster: 'Cluster manager' }

/** Keeps the last data of `group` on screen while a reload is in flight (no flicker after an action). */
function useKept<T>(group: string, data: T | undefined): T | undefined {
  const [kept, setKept] = useState<{ group: string; data: T } | null>(null)
  if (data !== undefined && (kept?.data !== data || kept.group !== group)) setKept({ group, data })
  return data ?? (kept?.group === group ? kept.data : undefined)
}

/**
 * One person's off days, this month first, then any month or all (the server filters), newest first, 100 at a time (Settings,
 * the user drawer's Off days tab). A record opens its thread in place, with every action, and closes again: no second drawer.
 */
export function PersonOffDays({ personId, actor, onBusyChange }: { personId: string; actor: Actor; onBusyChange?: (busy: boolean) => void }) {
  // Opens on this month; '' is every month.
  const [month, setMonth] = useState(indiaMonth)
  const [pages, setPages] = useState(1)
  const [version, setVersion] = useState(0)
  const [expanded, setExpanded] = useState<string | null>(null)
  const [busy, setBusyState] = useState(false)
  const [deleting, setDeleting] = useState<Leave | null>(null)
  // Admin deletes; HR only when admin's policy allows it, and never an HR person's (L14).
  const rules = useLoad(actor.role === 'hr' ? 'leave-policies:person' : null, getLeavePolicies)
  const group = `${personId}:${month || 'all'}`
  const loaded = useLoad(`person-leaves:${group}:${version}:1`, () => personLeaves(personId, 1, month || null))
  const head = useKept(group, loaded.data)
  const canDelete = head ? canDeleteLeave(actor, { person: head.person }, rules.data) : false

  function setBusy(next: boolean) {
    setBusyState(next)
    onBusyChange?.(next)
  }

  function changed() {
    setVersion((v) => v + 1)
  }

  const bar = (
    <div className="staffs-person__bar">
      <MonthFilter
        value={month}
        allLabel="All months"
        menuClassName="leaves-month-menu"
        onChange={(value) => {
          setMonth(value)
          setPages(1)
          setExpanded(null)
        }}
      />
      {head ? <PersonInfo person={head.person} summary={head.person.summary} month={month} total={head.total} /> : (
        // Holds the info icon's place, so the month does not move once loaded.
        <button type="button" className="btn settings-tabs__action settings-tabs__action--icon" data-variant="primary" aria-label="About this person" disabled>
          <Info aria-hidden="true" size={18} />
        </button>
      )}
    </div>
  )

  if (loaded.error && !head) return <div className="person-off-days">{bar}<p className="user-form__error" role="alert">{loaded.error}</p></div>
  if (!head) return <div className="person-off-days">{bar}<Loader fill label="Loading off days…" /></div>
  return (
    <div className="person-off-days">
      {bar}
      {head.total === 0 ? (
        <div className="staffs-person__empty">
          <EmptyState
            art="no-leaves"
            message={month ? `No off days in ${monthLabel(month)}` : 'No off days yet'}
            detail={month ? 'Choose another month, or All months, above.' : 'Their applications show here as they send them.'}
          />
        </div>
      ) : (
        <ul className="payments-cards staffs-records" aria-label={`${head.person.name}'s off days`}>
          {Array.from({ length: pages }, (_, index) => (
            <RecordPage
              key={index}
              group={group}
              load={() => personLeaves(personId, index + 1, month || null)}
              page={index + 1}
              version={version}
              loaded={index === 0 ? head : undefined}
              actor={actor}
              last={index + 1 === pages}
              expanded={expanded}
              onToggle={(id) => { if (!busy) setExpanded(expanded === id ? null : id) }}
              onDelete={canDelete ? setDeleting : undefined}
              onBusyChange={setBusy}
              onChanged={changed}
              onMore={() => setPages(pages + 1)}
            />
          ))}
        </ul>
      )}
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
          if (expanded === deleting.id) setExpanded(null)
          setDeleting(null)
          changed()
        }}
      />
    </div>
  )
}

function RecordPage({
  group,
  load,
  page,
  version,
  loaded,
  actor,
  last,
  expanded,
  onToggle,
  onDelete,
  onBusyChange,
  onChanged,
  onMore,
}: {
  onDelete?: (leave: Leave) => void
  group: string
  load: () => Promise<{ items: Leave[]; hasMore: boolean }>
  page: number
  version: number
  /** Page 1 is already loaded by the drawer. */
  loaded?: { items: Leave[]; hasMore: boolean }
  actor: Actor
  last: boolean
  expanded: string | null
  onToggle: (id: string) => void
  onBusyChange: (busy: boolean) => void
  onChanged: () => void
  onMore: () => void
}) {
  const fetched = useLoad(loaded ? null : `person-leaves:${group}:${version}:${page}`, load)
  const kept = useKept(`${group}:${page}`, loaded ?? fetched.data)
  if (fetched.error && !loaded) return <li><p className="user-form__error" role="alert">{fetched.error}</p></li>
  if (!kept) return <li><Loader label="Loading…" /></li>
  return (
    <>
      {kept.items.map((leave) => (
        <RecordItem
          key={leave.id}
          leave={leave}
          actor={actor}
          open={expanded === leave.id}
          onToggle={() => onToggle(leave.id)}
          onDelete={onDelete ? () => onDelete(leave) : undefined}
          onBusyChange={onBusyChange}
          onChanged={onChanged}
        />
      ))}
      {last && kept.hasMore && (
        <li className="staffs-more">
          <Button className="btn" data-variant="secondary" type="button" onClick={onMore}>
            Load more
          </Button>
        </li>
      )}
    </>
  )
}

/** The person's role, salon and state, their off days in the chosen month (or all), and this month's by status, behind an info icon. */
function PersonInfo({ person, summary, month, total }: { person: LeavePerson; summary: LeaveSummary | null; month: string; total: number }) {
  return (
    <Popover>
      <PopoverTrigger className="btn settings-tabs__action settings-tabs__action--icon" data-variant="primary" aria-label={`About ${person.name}`} title="Info">
        <Info aria-hidden="true" size={18} />
      </PopoverTrigger>
      <PopoverContent className="reports-filter__popup staffs-info" align="end" sideOffset={8}>
        <PopoverTitle className="reports-filter__title">{person.name}</PopoverTitle>
        <dl className="staffs-info__rows">
          {[
            ['Role', ROLE_LABEL[person.role] ?? person.role],
            ['Salon', person.salon?.name ?? '—'],
            ['Account', person.active ? 'Active' : 'Inactive'],
            [month ? `Off days in ${monthLabel(month)}` : 'Off days, all months', total],
          ].map(([label, value]) => (
            <div key={label} className="staffs-info__row">
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        {summary && (
          <>
            <p className="staffs-info__label">This month ({monthLabel(summary.month)})</p>
            <dl className="staffs-info__rows">
              {[
                ['Waiting', summary.waiting],
                ['Approved', summary.approved],
                ['Unapproved leave', summary.unapproved],
                ['All', summary.total],
              ].map(([label, value]) => (
                <div key={label} className="staffs-info__row">
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          </>
        )}
      </PopoverContent>
    </Popover>
  )
}

/**
 * One off day in a person's records. Opening it loads the thread out of sight first, with a loader on
 * the card; the card opens once the thread is ready.
 */
function RecordItem({
  leave,
  actor,
  open,
  onToggle,
  onDelete,
  onBusyChange,
  onChanged,
}: {
  leave: Leave
  actor: Actor
  open: boolean
  onToggle: () => void
  /** Admin, or HR when allowed: the card's trash icon. */
  onDelete?: () => void
  onBusyChange: (busy: boolean) => void
  onChanged: () => void
}) {
  const [ready, setReady] = useState(false)
  const [wasOpen, setWasOpen] = useState(open)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (!open) setReady(false)
  }
  const markReady = useCallback(() => setReady(true), [])
  const shown = open && ready
  return (
    <li className="staffs-record" data-expanded={shown || undefined}>
      <LeaveCard leave={leave} actor={actor} byType expanded={shown} loading={open && !ready} onOpen={onToggle} onDelete={onDelete} />
      {open && (
        <div className="staffs-record__thread" hidden={!ready}>
          <LeaveThread leaveId={leave.id} actorId={actor.id} bodyClassName="staffs-record__body" onBusyChange={onBusyChange} onChanged={onChanged} onReady={markReady} />
        </div>
      )}
    </li>
  )
}

