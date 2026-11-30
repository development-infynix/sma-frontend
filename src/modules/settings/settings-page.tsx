import { useState } from 'react'
import { Button } from '@ui-sdk/react/button'
import { Tabs, TabsList, TabsPanel, TabsTab } from '@ui-sdk/react/tabs'
import { FaUserPlus } from 'react-icons/fa'
import type { SalonSummary } from '@/api/session'
import type { UserRow } from '@/api/users'
import { CreateUserDrawer } from './create-user-drawer'
import { SalonsTable } from './salons-table'
import { UsersTable } from './users-table'

type SettingsPageProps = {
  users: UserRow[]
  salons: SalonSummary[]
  /** Called after a user is created, so the page can reload the list. */
  onUserCreated?: (user: UserRow) => void
}

type Section = 'users' | 'salons'

export function SettingsPage({ users, salons, onUserCreated }: SettingsPageProps) {
  const [section, setSection] = useState<Section>('users')
  const [creating, setCreating] = useState(false)

  return (
    <Tabs className="settings-tabs" value={section} onValueChange={(value) => setSection(value as Section)}>
      {/* Tabs on the left, the section's action on the right; pinned under the top bar on phone/tablet. */}
      <div className="settings-tabs__bar">
        <TabsList aria-label="Settings sections">
          <TabsTab value="users">Users</TabsTab>
          <TabsTab value="salons">Salons</TabsTab>
        </TabsList>
        {section === 'users' && (
          <Button
            className="btn settings-tabs__action"
            data-variant="primary"
            aria-label="Create user"
            title="Create user"
            onClick={() => setCreating(true)}
          >
            <FaUserPlus aria-hidden="true" size={16} />
            <span className="settings-tabs__action-label">Create user</span>
          </Button>
        )}
      </div>
      <TabsPanel value="users">
        <UsersTable users={users} />
      </TabsPanel>
      <TabsPanel value="salons">
        <SalonsTable salons={salons} />
      </TabsPanel>

      <CreateUserDrawer
        open={creating}
        onOpenChange={setCreating}
        onCreated={(user) => {
          setCreating(false)
          onUserCreated?.(user)
        }}
      />
    </Tabs>
  )
}

export function SettingsError({ message }: { message: string }) {
  return (
    <section className="app-shell__empty" role="alert">
      <h2>Couldn&apos;t load users</h2>
      <p>{message}</p>
    </section>
  )
}
