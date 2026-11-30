import type { SalonSummary } from '@/api/session'

function plural(count: number, one: string, many: string) {
  return `${count} ${count === 1 ? one : many}`
}

function Person({ name }: { name: string | null }) {
  return name ? <>{name}</> : <span className="pill pill--warn">Not allocated</span>
}

/**
 * Salons in the signed-in user's scope (design.md §5 Table), same layout as the
 * users table: only the rows scroll; on phone each salon is a card.
 */
export function SalonsTable({ salons }: { salons: SalonSummary[] }) {
  if (salons.length === 0) {
    return <p className="table-card table-card__empty">No salons yet.</p>
  }

  const withoutManager = salons.filter((s) => !s.managerName).length

  return (
    <div className="table-card">
      <div className="data-table-wrap">
        <table className="data-table salons-table">
          <thead>
            <tr>
              <th scope="col">Name</th>
              <th scope="col">Code</th>
              <th scope="col">Location</th>
              <th scope="col">Manager</th>
              <th scope="col">Cluster manager</th>
            </tr>
          </thead>
          <tbody tabIndex={0}>
            {salons.map((salon) => (
              <tr key={salon.id}>
                <td data-label="Name" className="data-table__name">{salon.name}</td>
                <td data-label="Code" className="data-table__num">{salon.code}</td>
                <td data-label="Location">{salon.location}</td>
                <td data-label="Manager"><Person name={salon.managerName} /></td>
                <td data-label="Cluster manager"><Person name={salon.clusterName} /></td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={5}>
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
  )
}
