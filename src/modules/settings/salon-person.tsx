import type { UserRow } from '@/api/users'

/** Someone allocated to a salon. A deactivated one keeps it (BR-03), so say so. */
export function SalonPerson({ id, name, users }: { id: string | null; name: string | null; users: UserRow[] }) {
  if (!name) return <span className="pill pill--warn">Not allocated</span>
  const deactivated = users.some((user) => user.id === id && !user.active)
  return (
    <>
      {name}
      {deactivated && (
        <>
          {' '}
          <span className="pill pill--warn">Deactivated</span>
        </>
      )}
    </>
  )
}
