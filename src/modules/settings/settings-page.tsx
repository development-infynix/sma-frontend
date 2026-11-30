import { useState } from 'react'
import { Button } from '@ui-sdk/react/button'
import { Tabs, TabsList, TabsPanel, TabsTab } from '@ui-sdk/react/tabs'
import { FaUserPlus } from 'react-icons/fa'
import type { SalonSummary } from '@/api/session'
import type { UserRow } from '@/api/users'
import { CreateSalonDrawer } from './create-salon-drawer'
import { CreateUserDrawer } from './create-user-drawer'
import { SalonsTable } from './salons-table'
import { UsersTable } from './users-table'

type SettingsPageProps = {
  users: UserRow[]
  salons: SalonSummary[]
  /** Called after a user is created, so the page can reload the list. */
  onUserCreated?: (user: UserRow) => void
  /** Called after a salon is created, so the page can reload the list. */
  onSalonCreated?: (salon: SalonSummary) => void
  /** Called after a user is edited, so the page can reload the list. */
  onUserUpdated?: (user: UserRow) => void
  /** Called after a salon is edited, so the page can reload the list. */
  onSalonUpdated?: (salon: SalonSummary) => void
  /** Called after a salon is deleted (archived), so the page can reload the list. */
  onSalonArchived?: (salon: SalonSummary) => void
}

type Section = 'users' | 'salons'

export function SettingsPage({
  users,
  salons,
  onUserCreated,
  onUserUpdated,
  onSalonCreated,
  onSalonUpdated,
  onSalonArchived,
}: SettingsPageProps) {
  const [section, setSection] = useState<Section>('users')
  const [creatingUser, setCreatingUser] = useState(false)
  const [creatingSalon, setCreatingSalon] = useState(false)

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
            onClick={() => setCreatingUser(true)}
          >
            <FaUserPlus aria-hidden="true" size={16} />
            <span className="settings-tabs__action-label">Create user</span>
          </Button>
        )}
        {section === 'salons' && (
          <Button
            className="btn settings-tabs__action"
            data-variant="primary"
            aria-label="Create salon"
            title="Create salon"
            onClick={() => setCreatingSalon(true)}
          >
            {/* The client's store-with-plus glyph, kept as its own SVG in public/. */}
            <img className="settings-tabs__action-icon" src="/store-create.svg" alt="" aria-hidden="true" />
            <span className="settings-tabs__action-label">Create salon</span>
          </Button>
        )}
      </div>
      <TabsPanel value="users">
        <UsersTable users={users} onUserUpdated={onUserUpdated} />
      </TabsPanel>
      <TabsPanel value="salons">
        <SalonsTable
          salons={salons}
          users={users}
          onSalonUpdated={onSalonUpdated}
          onSalonArchived={onSalonArchived}
        />
      </TabsPanel>

      <CreateUserDrawer
        open={creatingUser}
        onOpenChange={setCreatingUser}
        onCreated={(user) => {
          setCreatingUser(false)
          onUserCreated?.(user)
        }}
      />
      <CreateSalonDrawer
        open={creatingSalon}
        users={users}
        onOpenChange={setCreatingSalon}
        onCreated={(salon) => {
          setCreatingSalon(false)
          onSalonCreated?.(salon)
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
