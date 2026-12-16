import { useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { Button } from '@ui-sdk/react/button'
import { ChevronRight, Plus } from 'lucide-react'
import { MdSettings } from 'react-icons/md'
import { getTargets, rupees, type TargetSalon } from '@/api/sales'
import type { Actor } from '@/api/session'
import { EmptyState } from '@/defaultcomponents/empty-state'
import { Loader } from '@/defaultcomponents/loader'
import { toast } from '@/lib/toast'
import { useLoad } from '@/lib/use-load'
import { MonthFilter } from './filters'
import { indiaMonth, monthLabel, shortDay } from './labels'
import { SalesSettingsDrawer } from './sales-settings-drawer'
import { TargetDrawer } from './target-drawer'

type Group = { cluster: string | null; salons: TargetSalon[]; total: number }

function groupSalons(salons: TargetSalon[]): Group[] {
  const groups: Group[] = []
  for (const salon of salons) {
    const last = groups[groups.length - 1]
    if (last && last.cluster === salon.clusterName) {
      last.salons.push(salon)
      last.total += salon.service + salon.product
    } else {
      groups.push({ cluster: salon.clusterName, salons: [salon], total: salon.service + salon.product })
    }
  }
  return groups
}

/**
 * Targets (sales-module.md §2.2): a card per salon, grouped by cluster with the cluster's total.
 * Admin types the two amounts while the month is open (S17); everyone else reads them.
 */
export function TargetsPanel({ actor, actions }: { actor: Actor; actions: HTMLElement | null }) {
  const [month, setMonth] = useState(indiaMonth)
  const [version, setVersion] = useState(0)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [openSalon, setOpenSalon] = useState<string | null>(null)
  const isAdmin = actor.role === 'admin'
  const view = useLoad(`targets:${month}:${version}`, () => getTargets(month))
  const data = view.data?.month.startsWith(month) ? view.data : null
  const groups = useMemo(() => groupSalons(data?.salons ?? []), [data])
  const reload = () => setVersion((value) => value + 1)
  const showGroups = isAdmin || actor.role === 'cluster'

  const bar = (
    <>
      <MonthFilter
        value={month}
        note={data ? (data.open ? `Targets open until ${shortDay(data.closesOn)}` : `Targets closed on ${shortDay(data.closesOn)}`) : undefined}
        onChange={setMonth}
      />
      {isAdmin && (
        <Button className="btn settings-tabs__action settings-tabs__action--icon" data-variant="primary" type="button" aria-label="Target settings" title="Target settings" onClick={() => setSettingsOpen(true)}>
          <MdSettings aria-hidden="true" size={18} />
        </Button>
      )}
    </>
  )

  return (
    <>
      {actions && createPortal(bar, actions)}

      {view.error ? (
        <p className="user-form__error" role="alert">{view.error}</p>
      ) : !data ? (
        <Loader fill label="Loading targets…" />
      ) : !data.salons.length ? (
        <div className="clients-empty">
          <EmptyState art="targets" message="No salons to show" detail="Targets appear here once a salon is allocated to you." />
        </div>
      ) : !data.hasAny && !(isAdmin && data.open) ? (
        <div className="clients-empty">
          <EmptyState
            art="targets"
            message={`No targets for ${monthLabel(month)}`}
            detail={data.open ? 'Admin sets each salon’s service and product targets for the month.' : `None were set before the month closed on ${shortDay(data.closesOn)}.`}
          />
        </div>
      ) : (
        <div className="sales-board">
        <TargetTiles salons={data.salons} />
        <div className="day-cards sales-targets">
          {groups.map((group) => (
            <section key={group.cluster ?? '__none__'} className="day-cards__group" aria-label={group.cluster ?? 'Salons with no cluster'}>
              {showGroups && (
                <div className="sales-group__head">
                  <h2 className="day-cards__date">{group.cluster ?? 'No cluster'}</h2>
                  <span className="sales-group__total">
                    {group.salons.length} salon{group.salons.length === 1 ? '' : 's'} · {group.total ? `${rupees(group.total)} target` : 'no targets yet'}
                  </span>
                </div>
              )}
              <ul className="role-cards day-cards__grid">
                {group.salons.map((salon) => (
                  <li key={`${salon.id}:${month}`}>
                    <TargetCard salon={salon} canEdit={isAdmin && data.open} onOpen={() => setOpenSalon(salon.id)} />
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
        </div>
      )}

      {data && (
        <TargetDrawer
          salon={data.salons.find((salon) => salon.id === openSalon) ?? null}
          view={data}
          canEdit={isAdmin && data.open}
          onClose={() => setOpenSalon(null)}
          onSaved={() => {
            setOpenSalon(null)
            reload()
          }}
        />
      )}

      <SalesSettingsDrawer
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        onSaved={() => {
          setSettingsOpen(false)
          toast.success('Target settings saved')
          reload()
        }}
      />
    </>
  )
}

/** A tile's bar: the share done, full at 100% (the figure beside it does not stop there). */
function TileBar({ done, of, label }: { done: number; of: number; label: string }) {
  const percent = of ? Math.round((done / of) * 100) : 0
  return (
    <span className="sales-tile__meter">
      <span className="sales-card__bar" data-done={percent >= 100 || undefined} role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(percent, 100)}>
        <span style={{ width: `${Math.min(percent, 100)}%` }} />
      </span>
      <span className="sales-card__percent">{of ? `${percent}%` : '—'}</span>
    </span>
  )
}

/** The month in four tiles, stacked on the left beside the salon cards, each with its progress. */
function TargetTiles({ salons }: { salons: TargetSalon[] }) {
  // A backend from before the split sends no service, product or count: those read as 0, never NaN.
  const sum = (pick: (salon: TargetSalon) => number) => salons.reduce((total, salon) => total + (pick(salon) || 0), 0)
  const service = sum((salon) => salon.service)
  const product = sum((salon) => salon.product)
  const serviceDone = sum((salon) => salon.achievedService)
  const productDone = sum((salon) => salon.achievedProduct)
  const collected = sum((salon) => salon.achieved)
  const payments = sum((salon) => salon.payments)
  const assigned = salons.filter((salon) => salon.service + salon.product > 0).length
  const tiles = [
    { label: 'Total service target', value: rupees(service), done: serviceDone, of: service, note: `${rupees(serviceDone)} collected till now` },
    { label: 'Total product target', value: rupees(product), done: productDone, of: product, note: `${rupees(productDone)} collected till now` },
    { label: 'Assigned salons', value: `${assigned} of ${salons.length}`, done: assigned, of: salons.length, note: assigned === salons.length ? 'Every salon has a target' : `${salons.length - assigned} without a target` },
    { label: 'Total collection', value: rupees(collected), done: collected, of: service + product, note: `${payments} payment${payments === 1 ? '' : 's'} · of ${rupees(service + product)} target` },
  ]
  return (
    <ul className="sales-tiles" aria-label="Month totals">
      {tiles.map((tile) => (
        <li key={tile.label} className="leaves-tile sales-tile">
          <span className="leaves-tile__label">{tile.label}</span>
          <span className="leaves-tile__value">{tile.value}</span>
          <TileBar done={tile.done} of={tile.of} label={tile.label} />
          <span className="sales-tile__note">{tile.note}</span>
        </li>
      ))}
    </ul>
  )
}

/**
 * A salon's target at a glance: the month's total first (the figure salons are compared by), then
 * its service and product split. The whole card opens the salon's target drawer.
 */
function TargetCard({ salon, canEdit, onOpen }: { salon: TargetSalon; canEdit: boolean; onOpen: () => void }) {
  const total = salon.service + salon.product
  const empty = total === 0
  // Paid sales against the target; the bar stops at full, the figure does not.
  const percent = empty ? 0 : Math.round((salon.achieved / total) * 100)

  return (
    <button
      type="button"
      className="role-card day-card sales-card"
      data-empty={empty || undefined}
      onClick={onOpen}
      aria-label={`${salon.name}: ${empty ? `no target set, ${rupees(salon.achieved)} sales` : `${rupees(salon.achieved)} of ${rupees(total)} target, ${percent}%`}`}
    >
      <span className="sales-card__head">
        <span className="sales-card__who">
          <span className="role-card__name day-card__title">{salon.name}</span>
          <span className="sales-card__progress" aria-hidden="true">
            <span className="sales-card__bar" data-done={percent >= 100 || undefined}>
              <span style={{ width: `${Math.min(percent, 100)}%` }} />
            </span>
            <span className="sales-card__percent">{empty ? '—' : `${percent}%`}</span>
          </span>
        </span>
        <ChevronRight className="sales-card__go" aria-hidden="true" size={18} />
      </span>
      {/* An empty card keeps the filled card's rows, so every card in a row is the same height; the target is the card's footer. */}
      <span className="sales-card__split">
        <span>
          <span className="sales-card__label">Service</span>
          <strong>{empty ? '—' : rupees(salon.service)}</strong>
        </span>
        <span>
          <span className="sales-card__label">Product</span>
          <strong>{empty ? '—' : rupees(salon.product)}</strong>
        </span>
      </span>
      <span className="sales-card__total">
        <span className="sales-card__label">Target</span>
        <strong>
          {empty ? (
            <span className="sales-card__set">
              {canEdit && <Plus aria-hidden="true" size={16} />}
              {canEdit ? 'Set target' : 'Not set'}
            </span>
          ) : (
            rupees(total)
          )}
        </strong>
      </span>
    </button>
  )
}
