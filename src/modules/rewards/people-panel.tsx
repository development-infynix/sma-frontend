import { useState } from 'react'
import { Drawer, DrawerBackdrop, DrawerClose, DrawerContent, DrawerTitle } from '@ui-sdk/react/drawer'
import { ChevronRight, X } from 'lucide-react'
import { getPersonPoints, getPointsPeople, type PointsPerson } from '@/api/points'
import { EmptyState } from '@/defaultcomponents/empty-state'
import { Loader } from '@/defaultcomponents/loader'
import { useLoad } from '@/lib/use-load'
import { monthLabel } from '@/modules/sales/labels'
import { AwardList, ShareTile } from './award-list'

const ROLES: Record<string, string> = { cluster: 'Cluster manager', manager: 'Salon manager', staff: 'Staff', hr: 'HR' }
const where = (person: PointsPerson) => [ROLES[person.role] ?? person.role, ...person.salonNames].join(' · ')

/** The month's points of everyone at the reader's salons, most first; a person opens their awards. */
export function PeoplePanel({ month }: { month: string }) {
  const [open, setOpen] = useState<PointsPerson | null>(null)
  const view = useLoad(`rewards-people:${month}`, () => getPointsPeople(month))
  if (view.error) return <p className="user-form__error" role="alert">{view.error}</p>
  if (!view.data) return <Loader fill label="Loading points…" />
  const { total, people, salons } = view.data
  if (!people.length) {
    return (
      <div className="clients-empty">
        <EmptyState art="targets" message="No people to show" detail="Staff and managers appear here once they are allocated to a salon." />
      </div>
    )
  }
  const earning = people.filter((person) => person.points > 0).length
  // Equal points share a place; nobody with none has one.
  const place = (person: PointsPerson) => (person.points ? people.filter((other) => other.points > person.points).length + 1 : null)

  return (
    <>
      <div className="sales-board reward-board">
        <div className="sales-tiles">
          <div className="leaves-tile sales-tile">
            <span className="leaves-tile__label">Points given in {monthLabel(month)}</span>
            <span className="leaves-tile__value reward-total">{total}</span>
            <span className="sales-tile__note">{earning} of {people.length} people have points</span>
          </div>
          {salons.length > 1 && <ShareTile title="By salon" rows={salons.map((salon) => ({ key: salon.id, name: salon.name, points: salon.points }))} />}
        </div>
        <ol className="reward-card reward-people" aria-label="People by points">
          {people.map((person) => (
            <li key={person.id}>
              <button type="button" className="reward-person" data-none={!person.points || undefined} onClick={() => setOpen(person)}>
                <span className="reward-person__place">{place(person) ?? '–'}</span>
                <span className="reward-row__text">
                  <span className="reward-row__name">{person.name}</span>
                  <span className="reward-row__meta">{where(person)}</span>
                </span>
                <span className="reward-row__points">{person.points}</span>
                <ChevronRight aria-hidden="true" size={16} />
              </button>
            </li>
          ))}
        </ol>
      </div>
      <PersonDrawer person={open} month={month} onClose={() => setOpen(null)} />
    </>
  )
}

/** One person's awards in the month. */
function PersonDrawer({ person, month, onClose }: { person: PointsPerson | null; month: string; onClose: () => void }) {
  // Keep showing the last one while the drawer animates closed.
  const [shown, setShown] = useState(person)
  if (person && person !== shown) setShown(person)
  const view = useLoad(shown ? `rewards-person:${shown.id}:${month}` : null, () => getPersonPoints(shown!.id, month))

  return (
    <Drawer side="right" open={person !== null} onOpenChange={(next) => { if (!next) onClose() }}>
      <DrawerBackdrop className="shell-drawer__backdrop" />
      <DrawerContent className="user-drawer">
        <div className="user-drawer__head user-drawer__head--compact">
          <DrawerTitle className="user-drawer__title">{shown?.name ?? 'Points'}</DrawerTitle>
          <DrawerClose className="shell-icon-button" aria-label="Close points" title="Close">
            <X aria-hidden="true" size={20} />
          </DrawerClose>
        </div>
        {shown && (
          <div className="user-drawer__body">
            <div className="reward-summary">
              <span className="leaves-tile__value reward-total">{view.data?.total ?? shown.points}</span>
              <span className="reward-row__meta">points in {monthLabel(month)}</span>
              <span className="reward-row__meta">{where(shown)}</span>
            </div>
            {view.error ? <p className="user-form__error" role="alert">{view.error}</p>
              : !view.data ? <Loader label="Loading points…" />
              : view.data.awards.length ? <AwardList awards={view.data.awards} />
              : <p className="reward-row__meta">No points this month.</p>}
          </div>
        )}
      </DrawerContent>
    </Drawer>
  )
}
