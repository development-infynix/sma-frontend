import { useState } from 'react'
import { Button } from '@ui-sdk/react/button'
import { Select, SelectContent, SelectItem, SelectTrigger } from '@ui-sdk/react/select'
import { MdSettings } from 'react-icons/md'
import { ChevronDown, ListFilter, Plus } from 'lucide-react'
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
import { SettingsDrawer } from './settings-drawer'
import { DeepCleanPill } from './status'

const VIEWS = ['open', 'done'] as const
type View = (typeof VIEWS)[number]
const VIEW_LABELS: Record<View, string> = { open: 'Open', done: 'Completed' }
type Loaded = { items: DeepCleanSummary[]; hasMore: boolean }

/**
 * Deep clean (backend docs/deep-clean.md): admin and cluster managers create them, the salon manager does
 * them, then they are approved. Staff only look.
 */
export function DeepCleanPage({ role, salons }: { role: Role; salons: SalonSummary[] }) {
  const [view, setView] = useStoredTab('deepclean:tab', VIEWS)
  const [creating, setCreating] = useState(false)
  const [settings, setSettings] = useState(false)
  const [selected, setSelected] = useState<string | null>(null)
  // Counts up when the settings may have approved some, so Open loads again.
  const [version, setVersion] = useState(0)
  // Counts up when one is approved, so Completed loads again.
  const [finished, setFinished] = useState(0)
  const open = useLoad<Loaded>(`open:${version}`, () => listDeepCleans('open'))
  const done = useLoad<Loaded>(view === 'done' ? `done:${finished}` : null, () => listDeepCleans('done'))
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
    <section className="settings-tabs checklists-page" aria-label="Deep cleans">
      <div className="settings-tabs__bar checklists-bar">
        <div className="settings-tabs__actions checklists-actions">
          {canCreate && (
            <Button className="btn settings-tabs__action" data-variant="primary" aria-label="New deep clean" title="New deep clean" onClick={() => setCreating(true)}>
              <Plus aria-hidden="true" size={18} />
              <span className="settings-tabs__action-label">New deep clean</span>
            </Button>
          )}
          <ViewFilter value={view} onChange={setView} />
          {role === 'admin' && (
            <Button className="btn settings-tabs__action settings-tabs__action--icon" data-variant="primary" aria-label="Deep clean settings" title="Deep clean settings" onClick={() => setSettings(true)}>
              <MdSettings aria-hidden="true" size={18} />
            </Button>
          )}
        </div>
      </div>
      <div>
        {view === 'open' ? (
          <Cards key="open" role={role} loaded={open} empty={canCreate ? 'No deep cleans planned. Create one to get started.' : 'No deep cleans planned.'} onOpen={setSelected} />
        ) : (
          <Cards key="done" role={role} loaded={done} empty="No deep clean is approved yet." onOpen={setSelected} />
        )}
      </div>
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
      {role === 'admin' && (
        <SettingsDrawer
          open={settings}
          onClose={() => setSettings(false)}
          onSaved={() => {
            setVersion((count) => count + 1)
            setFinished((count) => count + 1)
          }}
        />
      )}
      {canCreate && (
        <CreateDrawer
          open={creating}
          salons={salons}
          onClose={() => setCreating(false)}
          onCreated={(made) => {
            setCreating(false)
            setView('open')
            setItems([...items, ...made].sort((a, b) => a.date.localeCompare(b.date) || a.salonName.localeCompare(b.salonName)))
          }}
        />
      )}
    </section>
  )
}

/** Open or Completed; on phones only its icon shows, as the buttons beside it. */
function ViewFilter({ value, onChange }: { value: View; onChange: (view: View) => void }) {
  return (
    <Select
      items={VIEWS.map((view) => ({ value: view, label: VIEW_LABELS[view] }))}
      value={value}
      onValueChange={(next) => { if (next === 'open' || next === 'done') onChange(next) }}
    >
      <SelectTrigger className="btn settings-tabs__action checklists-filter" data-variant="primary" aria-label={`Show: ${VIEW_LABELS[value]}`} title={VIEW_LABELS[value]}>
        <ListFilter aria-hidden="true" size={18} />
        <span className="settings-tabs__action-label">{VIEW_LABELS[value]}</span>
        <ChevronDown className="filter-chevron" aria-hidden="true" size={16} />
      </SelectTrigger>
      <SelectContent>
        {VIEWS.map((view) => <SelectItem key={view} value={view}>{VIEW_LABELS[view]}</SelectItem>)}
      </SelectContent>
    </Select>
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
