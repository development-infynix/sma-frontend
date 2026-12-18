import { useState } from 'react'
import type { Role, SalonSummary } from '@/api/session'
import type { UserRow } from '@/api/users'
import { UserDetailsDrawer } from './user-details-drawer'
import type { Actor } from '@/api/session'
import type { Viewer } from './viewer'

const roleLabel: Record<Role, string> = {
  admin: 'Admin',
  cluster: 'Cluster manager',
  manager: 'Salon manager',
  staff: 'Staff',
  hr: 'HR',
}

function plural(count: number, one: string, many: string) {
  return `${count} ${count === 1 ? one : many}`
}

/**
 * Everyone who can sign in (design.md §5 Table). Only the rows scroll, between a
 * fixed header and footer; on phone the rows become labelled cards. Clicking a
 * row (or card) opens the user's details; the name is a button for keyboard users.
 */
export function UsersTable({
  actor,
  viewer = 'admin',
  staffOnly = viewer === 'manager',
  users,
  salons = [],
  onUserUpdated,
}: {
  /** The signed-in person: a user's drawer shows their off days for them. */
  actor?: Actor
  /** Who is looking; a cluster manager gets fewer controls (BR-39). */
  viewer?: Viewer
  /** The list holds staff only, so it says staff instead of users. */
  staffOnly?: boolean
  users: UserRow[]
  /** For the edit form's salon dropdown (staff). */
  salons?: SalonSummary[]
  /** Called after an edit is saved, so the list reloads. */
  onUserUpdated?: (user: UserRow) => void
}) {
  const [selected, setSelected] = useState<UserRow | null>(null)

  if (users.length === 0) {
    return <p className="table-card table-card__empty">{staffOnly ? 'No staff yet.' : 'No users yet.'}</p>
  }

  const active = users.filter((u) => u.active).length

  return (
    <>
      <div className="table-card">
        <div className="data-table-wrap">
          <table className="data-table users-table">
            <thead>
              <tr>
                <th scope="col">Name</th>
                <th scope="col">Role</th>
                <th scope="col">Username</th>
                <th scope="col">Email</th>
                <th scope="col">Phone</th>
                <th scope="col">Status</th>
              </tr>
            </thead>
            {/* Only the body scrolls; focusable so keyboard users can scroll it. */}
            <tbody tabIndex={0}>
              {users.map((user) => (
                <tr key={user.id} className="data-table__row--link" onClick={() => setSelected(user)}>
                  <td data-label="Name" className="data-table__name">
                    <button
                      type="button"
                      className="row-link"
                      onClick={(event) => {
                        event.stopPropagation()
                        setSelected(user)
                      }}
                    >
                      {user.name}
                    </button>
                  </td>
                  <td data-label="Role">{roleLabel[user.role]}</td>
                  <td data-label="Username">{user.username}</td>
                  <td data-label="Email" className="data-table__email">{user.email ?? '—'}</td>
                  <td data-label="Phone" className="data-table__num">{user.phone ?? '—'}</td>
                  <td data-label="Status">
                    {user.active ? (
                      <span className="pill pill--ok">Active</span>
                    ) : (
                      <span className="pill pill--none">Deactivated</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={6}>
                  <div className="data-table__foot">
                    <span className="data-table__total">{staffOnly ? `${users.length} staff` : plural(users.length, 'user', 'users')}</span>
                    <span className="data-table__stats">
                      <span>{active} active</span>
                      {users.length - active > 0 && <span>{users.length - active} deactivated</span>}
                    </span>
                  </div>
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
      {/* One drawer: it swaps itself into edit mode, then back. */}
      <UserDetailsDrawer
        actor={actor}
        viewer={viewer}
        user={selected}
        salons={salons}
        onClose={() => setSelected(null)}
        onUserUpdated={(user) => {
          setSelected(user)
          onUserUpdated?.(user)
        }}
      />
    </>
  )
}
