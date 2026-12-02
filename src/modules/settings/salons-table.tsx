import { useState } from 'react'
import type { SalonSummary } from '@/api/session'
import type { UserRow } from '@/api/users'
import { SalonDetailsDrawer } from './salon-details-drawer'
import { SalonHours } from './salon-hours'
import { SalonPerson } from './salon-person'

function plural(count: number, one: string, many: string) {
  return `${count} ${count === 1 ? one : many}`
}

/**
 * Salons in the signed-in user's scope (design.md §5 Table), same layout as the
 * users table: only the rows scroll; on phone each salon is a card. Clicking a row
 * (or card) opens the salon's details; the name is a button for keyboard users.
 */
export function SalonsTable({
  salons,
  users = [],
  readOnly = false,
  onSalonUpdated,
  onSalonArchived,
}: {
  salons: SalonSummary[]
  /** Everyone in scope, used for the edit form's manager dropdowns. */
  users?: UserRow[]
  /** View only: the details drawer has no Edit or Delete. */
  readOnly?: boolean
  /** Called after an edit is saved, so the list reloads. */
  onSalonUpdated?: (salon: SalonSummary) => void
  onSalonArchived?: (salon: SalonSummary) => void
}) {
  const [selected, setSelected] = useState<SalonSummary | null>(null)

  if (salons.length === 0) {
    return <p className="table-card table-card__empty">No salons yet.</p>
  }

  const withoutManager = salons.filter((s) => !s.managerName).length

  return (
    <>
      <div className="table-card">
        <div className="data-table-wrap">
          <table className="data-table salons-table">
            <thead>
              <tr>
                <th scope="col">Name</th>
                <th scope="col">Code</th>
                <th scope="col">Location</th>
                <th scope="col">Hours</th>
                <th scope="col">Manager</th>
                <th scope="col">Cluster manager</th>
              </tr>
            </thead>
            <tbody tabIndex={0}>
              {salons.map((salon) => (
                <tr key={salon.id} className="data-table__row--link" onClick={() => setSelected(salon)}>
                  <td data-label="Name" className="data-table__name">
                    <button
                      type="button"
                      className="row-link"
                      onClick={(event) => {
                        event.stopPropagation()
                        setSelected(salon)
                      }}
                    >
                      {salon.name}
                    </button>
                  </td>
                  <td data-label="Code" className="data-table__num">{salon.code}</td>
                  <td data-label="Location">{salon.location}</td>
                  <td data-label="Hours"><SalonHours openTime={salon.openTime} closeTime={salon.closeTime} /></td>
                  <td data-label="Manager"><SalonPerson id={salon.managerId} name={salon.managerName} users={users} /></td>
                  <td data-label="Cluster manager"><SalonPerson id={salon.clusterId} name={salon.clusterName} users={users} /></td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={6}>
                  <div className="data-table__foot">
                    <span className="data-table__total">{plural(salons.length, 'salon', 'salons')}</span>
                    {withoutManager > 0 && (
                      <span className="data-table__stats">
                        <span>{withoutManager} without a manager</span>
                      </span>
                    )}
                  </div>
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
      {/* One drawer: it swaps itself into edit mode, then back. */}
      <SalonDetailsDrawer
        salon={selected}
        users={users}
        readOnly={readOnly}
        onClose={() => setSelected(null)}
        onSalonUpdated={(salon) => {
          setSelected(salon)
          onSalonUpdated?.(salon)
        }}
        onSalonArchived={onSalonArchived}
      />
    </>
  )
}
