import { Tabs, TabsList, TabsPanel, TabsTab } from '@ui-sdk/react/tabs'
import type { UserRow } from '@/api/users'
import { UsersTable } from './users-table'

type SettingsPageProps = {
  users: UserRow[]
}

export function SettingsPage({ users }: SettingsPageProps) {
  return (
    <Tabs className="settings-tabs" defaultValue="users">
      {/* Bar around the tabs: pinned under the top bar on phone/tablet. */}
      <div className="settings-tabs__bar">
        <TabsList aria-label="Settings sections">
          <TabsTab value="users">Users</TabsTab>
          <TabsTab value="allocations">Allocations</TabsTab>
        </TabsList>
      </div>
      <TabsPanel value="users">
        <UsersTable users={users} />
      </TabsPanel>
      {/* Left empty for now. */}
      <TabsPanel value="allocations" />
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
