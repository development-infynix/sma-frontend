import { useState } from 'react'
import { Button } from '@ui-sdk/react/button'
import { Tabs, TabsList, TabsPanel, TabsTab } from '@ui-sdk/react/tabs'
import { Plus } from 'lucide-react'
import { listDeepCleans, type DeepCleanSummary } from '@/api/deepclean'
import { pointsLabel } from '@/api/points'
import { ApiError, type Role, type SalonSummary } from '@/api/session'
import { EmptyState } from '@/defaultcomponents/empty-state'
import { Loader } from '@/defaultcomponents/loader'
import { formatDay } from '@/lib/dates'
import { useStoredTab } from '@/lib/stored-tab'
import { useLoad } from '@/lib/use-load'
import { NoSalons } from '@/modules/settings/no-salons'
import { CreateDrawer } from './create-drawer'
import { DeepCleanDrawer } from './deepclean-drawer'
import { DeepCleanPill } from './status'

const TABS = ['open', 'done'] as const
type Loaded = { items: DeepCleanSummary[]; hasMore: boolean }

/**
 * Deep clean (backend docs/deep-clean.md): admin and cluster managers create them, the salon manager does
 * them, then they are approved. Staff only look.
 */
export function DeepCleanPage({ role, salons }: { role: Role; salons: SalonSummary[] }) {
  const [tab, setTab] = useStoredTab('deepclean:tab', TABS)
  const [creating, setCreating] = useState(false)
  const [selected, setSelected] = useState<string | null>(null)
  // Counts up when one is approved, so Completed loads again.
  const [finished, setFinished] = useState(0)
  const open = useLoad<Loaded>('open', () => listDeepCleans('open'))
  const done = useLoad<Loaded>(tab === 'done' ? `done:${finished}` : null, () => listDeepCleans('done'))
  const canCreate = role === 'admin' || role === 'cluster'
  if (role !== 'admin' && salons.length === 0) return <NoSalons />

  const items = open.data?.items ?? []
  const setItems = (next: DeepCleanSummary[]) => open.set({ items: next, hasMore: false })
  function changed(saved: DeepCleanSummary) {
    if (saved.status === 'approved') {
      setItems(items.filter((item) => item.id !== saved.id))
      setFinished((count) => count + 1)
    } else setItems(items.map((item) => (item.id === saved.id ? saved : item)))
  }

  return (
    <Tabs className="settings-tabs checklists-page" value={tab} onValueChange={(value) => setTab(value as (typeof TABS)[number])}>
      <div className="settings-tabs__bar checklists-bar">
        <TabsList aria-label="Deep clean sections">
          <TabsTab value="open">Open</TabsTab>
          <TabsTab value="done">Completed</TabsTab>
        </TabsList>
        {canCreate && (
          <div className="settings-tabs__actions checklists-actions">
            <Button className="btn settings-tabs__action" data-variant="primary" aria-label="New deep clean" title="New deep clean" onClick={() => setCreating(true)}>
              <Plus aria-hidden="true" size={18} />
              <span className="settings-tabs__action-label">New deep clean</span>
            </Button>
          </div>
        )}
      </div>
      <TabsPanel value="open">
        <Cards role={role} loaded={open} empty={canCreate ? 'No deep cleans planned. Create one to get started.' : 'No deep cleans planned.'} onOpen={setSelected} />
      </TabsPanel>
      <TabsPanel value="done">
        <Cards role={role} loaded={done} empty="No deep clean is approved yet." onOpen={setSelected} />
      </TabsPanel>
      <DeepCleanDrawer
        id={selected}
        role={role}
        onClose={() => setSelected(null)}
        onChanged={changed}
        onDeleted={(id) => {
          setSelected(null)
          setItems(items.filter((item) => item.id !== id))
        }}
      />
      {canCreate && (
        <CreateDrawer
          open={creating}
          salons={salons}
          onClose={() => setCreating(false)}
          onCreated={(made) => {
            setCreating(false)
            setTab('open')
            setItems([...items, ...made].sort((a, b) => a.date.localeCompare(b.date) || a.salonName.localeCompare(b.salonName)))
          }}
        />
      )}
    </Tabs>
  )
}

/** Under the bar of a card: whose turn it is. */
function next(item: DeepCleanSummary, role: Role): string | null {
  if (item.status === 'redo') return role === 'manager' ? 'Sent back to you to redo' : 'Sent back to the salon manager'
  if (item.waitingFor === role) return 'Waiting for you to approve'
  if (item.waitingFor === 'cluster') return 'Waiting for the cluster manager'
  if (item.waitingFor === 'admin') return item.clusterApprovedAt ? 'Cluster manager approved · waiting for admin' : 'Waiting for admin'
  return null
}

function Cards({ role, loaded, empty, onOpen }: {
  role: Role
  loaded: { data?: Loaded; error?: string; set: (data: Loaded) => void }
  empty: string
  onOpen: (id: string) => void
}) {
  const [more, setMore] = useState<{ loading: boolean; error: string | null }>({ loading: false, error: null })
  const { data, error } = loaded
  if (error) return <p className="user-form__error" role="alert">{error}</p>
  if (!data) return <Loader fill label="Loading deep cleans…" />
  if (data.items.length === 0) return <div className="deep-clean__empty"><EmptyState message={empty} /></div>

  const groups = new Map<string, DeepCleanSummary[]>()
  for (const item of data.items) groups.set(item.date, [...(groups.get(item.date) ?? []), item])

  async function loadMore() {
    if (!data || more.loading) return
    setMore({ loading: true, error: null })
    try {
      const page = await listDeepCleans('done', Math.round(data.items.length / 60) + 1)
      loaded.set({ items: [...data.items, ...page.items], hasMore: page.hasMore })
      setMore({ loading: false, error: null })
    } catch (caught) {
      setMore({ loading: false, error: caught instanceof ApiError ? caught.message : 'Could not load more.' })
    }
  }

  return (
    <div className="day-cards-view">
      <div className="day-cards">
        {[...groups].map(([date, items]) => (
          <section key={date} className="day-cards__group" aria-label={formatDay(date)}>
            <h3 className="day-cards__date">{formatDay(date)}</h3>
            <ul className="role-cards day-cards__grid">
              {items.map((item) => {
                const note = next(item, role)
                return (
                  <li key={item.id}>
                    <button type="button" className="role-card day-card" onClick={() => onOpen(item.id)}>
                      <span className="day-card__top">
                        <span className="role-card__name day-card__title" title={item.salonName}>{item.salonName}</span>
                        <DeepCleanPill status={item.status} />
                      </span>
                      <span className="role-card__meta">Created by {item.createdBy}</span>
                      <span className="list-card__progress" aria-hidden="true">
                        <span style={{ width: `${item.total ? Math.round((item.done / item.total) * 100) : 0}%` }} />
                      </span>
                      <span className="day-card__bottom">
                        <span className="role-card__count">{item.done} of {item.total} ticked</span>
                        {item.points && <span className="role-card__meta">+{pointsLabel(item.points)}</span>}
                      </span>
                      {note && <span className="day-card__approval">{note}</span>}
                    </button>
                  </li>
                )
              })}
            </ul>
          </section>
        ))}
      </div>
      {data.hasMore && (
        <div className="day-cards__more">
          {more.error && <p className="user-form__error" role="alert">{more.error}</p>}
          <Button className="btn" data-variant="secondary" disabled={more.loading} onClick={() => void loadMore()}>
            {more.loading ? 'Loading…' : 'Load earlier ones'}
          </Button>
        </div>
      )}
    </div>
  )
}
