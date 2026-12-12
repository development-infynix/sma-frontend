import { useEffect, useRef, useState } from 'react'
import { Button } from '@ui-sdk/react/button'
import { MdBadge, MdGroups, MdHub, MdStorefront } from 'react-icons/md'
import { listPermissions, type Permissions } from '@/api/permissions'
import { ApiError } from '@/api/session'
import type { UserRow } from '@/api/users'
import { Loader } from '@/defaultcomponents/loader'
import { ACTIVE_MENU_KEYS, MENU_ROLES, type MenuRole } from '@/lib/menus'
import { PermissionsDrawer } from './permissions-drawer'

const roles = {
  cluster: { name: 'Cluster manager', one: 'cluster manager', many: 'cluster managers', icon: MdHub },
  manager: { name: 'Salon manager', one: 'salon manager', many: 'salon managers', icon: MdStorefront },
  staff: { name: 'Staff', one: 'staff member', many: 'staff members', icon: MdGroups },
  hr: { name: 'HR', one: 'HR account', many: 'HR accounts', icon: MdBadge },
} satisfies Record<MenuRole, object>

/** Admin only: which sidebar menus each role has (BR-42). A card per role opens its menus. */
export function PermissionsTab({ users }: { users: UserRow[] }) {
  const [permissions, setPermissions] = useState<Permissions | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [open, setOpen] = useState<MenuRole | null>(null)
  const alive = useRef(true)

  function load() {
    listPermissions().then(
      (loaded) => {
        if (alive.current) setPermissions(loaded)
      },
      (caught: unknown) => {
        if (alive.current) setError(caught instanceof ApiError ? caught.message : 'Something went wrong. Try again.')
      },
    )
  }

  useEffect(() => {
    alive.current = true
    load()
    return () => {
      alive.current = false
    }
  }, [])

  if (error) {
    return (
      <section className="app-shell__empty" role="alert">
        <h2>Couldn&apos;t load permissions</h2>
        <p>{error}</p>
        <Button
          className="btn"
          type="button"
          onClick={() => {
            setError(null)
            load()
          }}
        >
          Try again
        </Button>
      </section>
    )
  }
  if (!permissions) return <Loader fill label="Loading permissions…" />

  return (
    <>
      <ul className="role-cards">
        {MENU_ROLES.map((role) => {
          const { name, one, many, icon: Icon } = roles[role]
          const people = users.filter((user) => user.role === role).length
          return (
            <li key={role}>
              <button type="button" className="role-card" onClick={() => setOpen(role)}>
                <span className="role-card__icon" aria-hidden="true">
                  <Icon size={22} />
                </span>
                <span className="role-card__name">{name}</span>
                <span className="role-card__meta">
                  {people} {people === 1 ? one : many}
                </span>
                <span className="role-card__count">
                  {ACTIVE_MENU_KEYS.filter((key) => permissions[role].includes(key)).length} of {ACTIVE_MENU_KEYS.length} menus on
                </span>
              </button>
            </li>
          )
        })}
      </ul>
      <PermissionsDrawer
        role={open}
        roleName={open ? roles[open].name : ''}
        menus={open ? permissions[open] : []}
        onClose={() => setOpen(null)}
        onSaved={(role, menus) => {
          setPermissions({ ...permissions, [role]: menus })
          setOpen(null)
        }}
      />
    </>
  )
}
