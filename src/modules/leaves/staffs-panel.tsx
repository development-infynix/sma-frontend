import { useCallback, useState } from 'react'
import { createPortal } from 'react-dom'
import { Button } from '@ui-sdk/react/button'
import { Drawer, DrawerBackdrop, DrawerClose, DrawerContent, DrawerTitle } from '@ui-sdk/react/drawer'
import { Input } from '@ui-sdk/react/input'
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from '@ui-sdk/react/popover'
import { Info, Search, X } from 'lucide-react'
import { deleteLeave, getLeavePolicies, leaveTypeLabel, listLeavePeople, personLeaves, type Leave, type LeavePerson, type LeaveSummary } from '@/api/leaves'
import type { Actor, SalonSummary } from '@/api/session'
import { Alert } from '@/defaultcomponents/alert'
import { EmptyState } from '@/defaultcomponents/empty-state'
import { Loader } from '@/defaultcomponents/loader'
import { toast } from '@/lib/toast'
import { useLoad } from '@/lib/use-load'
import { LeaveThread } from './leave-drawer'
import { LeaveFilter } from './leave-filter'
import { LeaveCard } from './leave-list'
import { canDeleteLeave, daysLabel, leaveDates } from './labels'
import { MonthFilter } from '@/modules/sales/filters'
import { indiaMonth, monthLabel } from '@/modules/sales/labels'

const ROLE_LABEL: Record<string, string> = { hr: 'HR', staff: 'Staff', manager: 'Salon manager', cluster: 'Cluster manager' }

/**
 * Staffs tab (leave-module.md §2.3): the people who take off days, with this month's days off; a card
 * opens that person's records. HR and admin see everyone; a cluster manager their salons' managers and
 * staff, a salon manager their staff, both view only. 100 people at a time, then Load more.
 */
export function StaffsPanel({ actor, salons, actions }: { actor: Actor; salons: SalonSummary[]; actions: HTMLElement | null }) {
  const [search, setSearch] = useState('')
  const [salonId, setSalonId] = useState('')
  const [pages, setPages] = useState(1)
  const [version, setVersion] = useState(0)
  const [open, setOpen] = useState<LeavePerson | null>(null)
  const query = search.trim()
  const filtersKey = `${query}|${salonId}|${version}`

  const decides = actor.role === 'admin' || actor.role === 'hr'
  const salonOptions = [
    { value: '', label: 'All salons' },
    ...(decides ? [{ value: 'none', label: 'Cluster managers and HR' }] : []),
    ...salons.map((salon) => ({ value: salon.id, label: salon.name })),
  ]

  const bar = (
    <>
      <label className="staffs-search">
        <Search aria-hidden="true" size={16} />
        <Input
          type="search"
          className="input"
          value={search}
          placeholder="Search by name"
          aria-label="Search staffs by name"
          onValueChange={(value) => { setSearch(value); setPages(1) }}
        />
      </label>
      {(decides || salons.length > 1) && (
        <LeaveFilter
          label="Filter staffs"
          groups={[{ label: 'Salon', value: salonId, fallback: '', options: salonOptions, onChange: (value: string) => { setSalonId(value); setPages(1) } }]}
        />
      )}
    </>
  )

  const first = useLoad(`leave-people:${filtersKey}:1`, () => listLeavePeople({ search: query || undefined, salonId: salonId || undefined }))

  return (
    <>
      {actions && createPortal(bar, actions)}
      {first.error ? (
        <p className="user-form__error" role="alert">{first.error}</p>
      ) : !first.data ? (
        <Loader fill label="Loading staffs…" />
      ) : first.data.total === 0 ? (
        <div className="clients-empty">
          <EmptyState message="No one found" detail={query || salonId ? 'Change the search or the salon filter.' : 'People who take off days show here.'} />
        </div>
      ) : (
        <div className="leaves-view">
          <ul className="payments-cards" aria-label="Staffs">
            {Array.from({ length: pages }, (_, index) => (
              <PeopleCards
                key={index}
                page={index + 1}
                filtersKey={filtersKey}
                loaded={index === 0 ? first.data : undefined}
                load={() => listLeavePeople({ search: query || undefined, salonId: salonId || undefined, page: index + 1 })}
                last={index + 1 === pages}
                onOpen={setOpen}
                onMore={() => setPages(pages + 1)}
              />
            ))}
          </ul>
        </div>
      )}
      <PersonLeavesDrawer person={open} actor={actor} onClose={() => setOpen(null)} onChanged={() => setVersion((v) => v + 1)} />
    </>
  )
}

/** One page of people (100) as cards, and Load more under the last page while there are more. */
function PeopleCards({
  page,
  filtersKey,
  loaded,
  load,
  last,
  onOpen,
  onMore,
}: {
  page: number
  filtersKey: string
  /** Page 1 is already loaded by the panel. */
  loaded?: { items: LeavePerson[]; hasMore: boolean }
  load: () => Promise<{ items: LeavePerson[]; hasMore: boolean }>
  last: boolean
  onOpen: (person: LeavePerson) => void
  onMore: () => void
}) {
  const fetched = useLoad(loaded ? null : `leave-people:${filtersKey}:${page}`, load)
  const rows = loaded ? { data: loaded, error: undefined } : fetched
  if (rows.error) return <li><p className="user-form__error" role="alert">{rows.error}</p></li>
  if (!rows.data) return <li><Loader label="Loading…" /></li>
  return (
    <>
      {rows.data.items.map((person) => (
        <li key={person.id}>
          <button type="button" className="payment-card leave-card staff-card" onClick={() => onOpen(person)}>
            <span className="payment-card__head">
              <span className="payment-card__who">
                <span className="payment-card__name">{person.name}</span>
                <span className="payment-card__phone">
                  {ROLE_LABEL[person.role] ?? person.role} · {person.salon?.name ?? 'No salon'}
                  {!person.active && ' · Inactive'}
                </span>
              </span>
            </span>
            <span className="payment-card__foot">
              <span className="payment-card__meta">
                {daysLabel(person.summary.days)} off this month
              </span>
            </span>
          </button>
        </li>
      ))}
      {last && rows.data.hasMore && (
        <li className="staffs-more">
          <Button className="btn" data-variant="secondary" type="button" onClick={onMore}>
            Load more
          </Button>
        </li>
      )}
    </>
  )
}

/** Keeps the last data of `group` on screen while a reload is in flight (no flicker after an action). */
function useKept<T>(group: string, data: T | undefined): T | undefined {
  const [kept, setKept] = useState<{ group: string; data: T } | null>(null)
  if (data !== undefined && (kept?.data !== data || kept.group !== group)) setKept({ group, data })
  return data ?? (kept?.group === group ? kept.data : undefined)
}

/**
 * One person's off days for a month (server side; this month first), newest first, 100 at a time.
 * A record opens its thread in place, with every action, and closes again: no second drawer.
 */
function PersonLeavesDrawer({ person, actor, onClose, onChanged }: { person: LeavePerson | null; actor: Actor; onClose: () => void; onChanged: () => void }) {
  const [shown, setShown] = useState(person)
  const [prev, setPrev] = useState(person)
  const [month, setMonth] = useState(indiaMonth)
  const [pages, setPages] = useState(1)
  const [version, setVersion] = useState(0)
  const [expanded, setExpanded] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [deleting, setDeleting] = useState<Leave | null>(null)
  // Admin deletes; HR only when admin's policy allows it, and never an HR person's (L14).
  const rules = useLoad(actor.role === 'hr' && person ? 'leave-policies:staffs' : null, getLeavePolicies)
  const canDelete = shown !== null && canDeleteLeave(actor, { person: shown }, rules.data)
  if (person !== prev) {
    setPrev(person)
    if (person) {
      setShown(person)
      setMonth(indiaMonth())
      setPages(1)
      setExpanded(null)
    }
  }
  const group = `${shown?.id}:${month}`
  const loaded = useLoad(shown ? `person-leaves:${group}:${version}:1` : null, () => personLeaves(shown!.id, 1, month))
  const head = useKept(group, loaded.data)

  function changed() {
    setVersion((v) => v + 1)
    onChanged()
  }

  return (
    <Drawer side="right" open={person !== null} onOpenChange={(next) => { if (!next && !busy) onClose() }}>
      <DrawerBackdrop className="shell-drawer__backdrop" />
      <DrawerContent className="user-drawer event-drawer">
        <div className="user-drawer__head user-drawer__head--compact">
          <DrawerTitle className="user-drawer__title">{shown?.name ?? 'Off days'}</DrawerTitle>
          <DrawerClose className="shell-icon-button" aria-label="Close" title="Close" disabled={busy}>
            <X aria-hidden="true" size={20} />
          </DrawerClose>
        </div>
        <div className="user-drawer__body" data-empty={head?.total === 0 || undefined}>
          <div className="staffs-person__bar">
            <MonthFilter
              value={month}
              menuClassName="leaves-month-menu"
              onChange={(value) => {
                setMonth(value)
                setPages(1)
                setExpanded(null)
              }}
            />
            {shown && <PersonInfo person={shown} summary={head?.person.summary ?? null} month={month} />}
          </div>
          {loaded.error ? (
            <p className="user-form__error" role="alert">{loaded.error}</p>
          ) : !head ? (
            <Loader fill label="Loading off days…" />
          ) : head.total === 0 ? (
            <div className="staffs-person__empty">
              <EmptyState art="no-leaves" message={`No off days in ${monthLabel(month)}`} detail="Choose another month from the bar above." />
            </div>
          ) : (
            <ul className="payments-cards staffs-records" aria-label={`${shown?.name ?? ''}'s off days`}>
              {Array.from({ length: pages }, (_, index) => (
                <RecordPage
                  key={index}
                  group={group}
                  load={() => personLeaves(shown!.id, index + 1, month)}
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
        </div>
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
      </DrawerContent>
    </Drawer>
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

/** The person's role, salon and state, and the chosen month's off days by status, behind an info icon. */
function PersonInfo({ person, summary, month }: { person: LeavePerson; summary: LeaveSummary | null; month: string }) {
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
          ].map(([label, value]) => (
            <div key={label} className="staffs-info__row">
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        {summary && (
          <>
            <p className="staffs-info__label">{monthLabel(month)}</p>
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

