import { useState } from 'react'
import { Button } from '@ui-sdk/react/button'
import { Select, SelectContent, SelectItem, SelectTrigger } from '@ui-sdk/react/select'
import { ChevronDown, ListFilter, Plus } from 'lucide-react'
import { MdSettings } from 'react-icons/md'
import { getMyContests, joinContest, listContests, type Contest, type ContestList, type ContestSummary, type ContestView } from '@/api/contests'
import { pointsLabel } from '@/api/points'
import { ApiError, type Actor, type SalonSummary } from '@/api/session'
import { EmptyState } from '@/defaultcomponents/empty-state'
import { Loader } from '@/defaultcomponents/loader'
import { formatDay } from '@/lib/dates'
import { toast } from '@/lib/toast'
import { useStoredTab } from '@/lib/stored-tab'
import { useLoad } from '@/lib/use-load'
import { NoSalons } from '@/modules/settings/no-salons'
import { ContestDrawer } from './contest-drawer'
import { ContestFormDrawer } from './contest-form'
import { SettingsDrawer } from './settings-drawer'
import { Bar, ContestPill } from './text'

const VIEWS: readonly ContestView[] = ['live', 'all']
const VIEW_LABELS: Record<ContestView, string> = { live: 'Live', all: 'All' }

/**
 * Contests (backend docs/contests.md): admin hosts them, and cluster and salon managers where admin
 * allows it; admin and cluster managers check the work; staff, and salon managers in product contests, send in their own.
 */
export function ContestsPage({ actor, salons }: { actor: Actor; salons: SalonSummary[] }) {
  const [view, setView] = useStoredTab('contests:tab', VIEWS)
  // `true` for a new one.
  const [editing, setEditing] = useState<Contest | true | null>(null)
  const [settings, setSettings] = useState(false)
  const [selected, setSelected] = useState<string | null>(null)
  // Counts up when the list on screen must be read again.
  const [version, setVersion] = useState(0)
  const reload = () => setVersion((count) => count + 1)
  const list = useLoad<ContestList>(`${view}:${version}`, () => listContests(view))
  const organises = actor.role === 'admin' || actor.role === 'cluster'
  // Kept while the list loads again, so the button stays.
  const [allowed, setAllowed] = useState(false)
  if (list.data && Boolean(list.data.canCreate) !== allowed) setAllowed(Boolean(list.data.canCreate))
  // Admin always may, whatever the list says.
  const canCreate = actor.role === 'admin' || allowed
  const [changes, setChanges] = useState(0)
  const month = useLoad(actor.role !== 'staff' || !salons.length ? null : `mine:${changes}`, getMyContests)
  if (actor.role !== 'admin' && salons.length === 0) return <NoSalons />

  function changed(saved: ContestSummary) {
    setChanges((count) => count + 1)
    if (!list.data) return
    const items = list.data.items.map((item) => (item.id === saved.id ? saved : item))
    list.set({ ...list.data, items: view === 'live' ? items.filter((item) => item.status === 'live' || item.status === 'upcoming') : items })
  }

  return (
    <section className="settings-tabs checklists-page" aria-label="Contests">
      <div className="settings-tabs__bar checklists-bar">
        <div className="settings-tabs__actions checklists-actions">
          {canCreate && (
            <Button className="btn settings-tabs__action" data-variant="primary" aria-label="New contest" title="New contest" onClick={() => setEditing(true)}>
              <Plus aria-hidden="true" size={18} />
              <span className="settings-tabs__action-label">New contest</span>
            </Button>
          )}
          <ViewFilter value={view} onChange={setView} />
          {actor.role === 'admin' && (
            <Button className="btn settings-tabs__action settings-tabs__action--icon" data-variant="primary" aria-label="Contest settings" title="Contest settings" onClick={() => setSettings(true)}>
              <MdSettings aria-hidden="true" size={18} />
            </Button>
          )}
        </div>
      </div>
      <div className="day-cards-view contests-view">
        {actor.role === 'staff' && (
          <dl className="contest-month" aria-label="My month">
            <div><dt>Points this month</dt><dd>{month.data?.points ?? '–'}</dd></div>
            <div><dt>Tasks completed</dt><dd>{month.data?.hits ?? '–'}</dd></div>
            <div><dt>Waiting to be checked</dt><dd>{month.data?.waiting ?? '–'}</dd></div>
          </dl>
        )}
        <Cards
          key={view}
          view={view}
          organises={organises}
          canCreate={canCreate}
          loaded={list}
          onShowAll={() => setView('all')}
          onOpen={setSelected}
          onJoined={changed}
        />
      </div>
      <ContestDrawer
        id={selected}
        actor={actor}
        onClose={() => setSelected(null)}
        onChanged={changed}
        onEdit={(contest) => {
          setSelected(null)
          setEditing(contest)
        }}
        onDeleted={() => {
          setSelected(null)
          reload()
        }}
      />
      {actor.role === 'admin' && <SettingsDrawer open={settings} onClose={() => setSettings(false)} />}
      {actor.role !== 'staff' && (
        <ContestFormDrawer
          editing={editing}
          isAdmin={actor.role === 'admin'}
          salons={salons}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null)
            reload()
          }}
        />
      )}
    </section>
  )
}

/** Live or All; on phones only its icon shows, as the buttons beside it. */
function ViewFilter({ value, onChange }: { value: ContestView; onChange: (view: ContestView) => void }) {
  return (
    <Select
      items={VIEWS.map((view) => ({ value: view, label: VIEW_LABELS[view] }))}
      value={value}
      onValueChange={(next) => { if (next) onChange(next) }}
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

/** The first of its products that has a picture. */
const picture = (item: ContestSummary) => item.tasks.find((task) => task.image)?.image?.url

/** Its first task, and how many more. */
function what({ kind, tasks }: ContestSummary) {
  const more = tasks.length - 1
  return `${kind === 'product' ? 'Product' : 'Service'} · ${tasks[0]?.title ?? ''}${more > 0 ? ` and ${more} more` : ''}`
}

function Cards({ view, organises, canCreate, loaded, onShowAll, onOpen, onJoined }: {
  view: ContestView
  organises: boolean
  canCreate: boolean
  loaded: { data?: ContestList; error?: string; set: (data: ContestList) => void }
  onShowAll: () => void
  onOpen: (id: string) => void
  onJoined: (saved: ContestSummary) => void
}) {
  const [joining, setJoining] = useState<string | null>(null)
  const [more, setMore] = useState<{ loading: boolean; error: string | null }>({ loading: false, error: null })
  const { data, error } = loaded
  if (error) return <p className="user-form__error" role="alert">{error}</p>
  if (!data) return <Loader fill label="Loading contests…" />
  if (data.items.length === 0) {
    return (
      <div className="deep-clean__empty">
        <div>
          <EmptyState message={view === 'all' ? 'No contests yet.' : canCreate ? 'No contests running. Create one to get started.' : 'No contests running.'} />
          {view === 'live' && <Button className="btn" data-variant="secondary" onClick={onShowAll}>View all</Button>}
        </div>
      </div>
    )
  }

  async function join(item: ContestSummary) {
    setJoining(item.id)
    try {
      onJoined(await joinContest(item.id))
      toast.success('You are participating', { description: item.title })
    } catch (caught) {
      toast.error('Could not join', { description: caught instanceof ApiError ? caught.message : 'Try again.' })
    } finally {
      setJoining(null)
    }
  }

  async function loadMore() {
    if (!data || more.loading) return
    setMore({ loading: true, error: null })
    try {
      const page = await listContests(view, Math.round(data.items.length / 60) + 1)
      loaded.set({ ...data, items: [...data.items, ...page.items], hasMore: page.hasMore })
      setMore({ loading: false, error: null })
    } catch (caught) {
      setMore({ loading: false, error: caught instanceof ApiError ? caught.message : 'Could not load more.' })
    }
  }

  return (
    <>
      <ul className="role-cards day-cards__grid">
        {data.items.map((item) => (
          <li key={item.id} className="contest-card" data-join={item.canJoin || undefined}>
            <button type="button" className="role-card day-card" onClick={() => onOpen(item.id)}>
              <span className="day-card__top">
                <span className="role-card__name day-card__title" title={item.title}>{item.title}</span>
                <ContestPill status={item.status} />
              </span>
              <span className="contest-what">
                {picture(item) && <img src={picture(item)} alt="" />}
                <span>
                  <span className="role-card__meta">{what(item)}</span>
                  <span className="role-card__meta">{formatDay(item.startDate)} – {formatDay(item.endDate)}</span>
                </span>
              </span>
              {item.mine && <Bar count={item.mine.count} target={item.mine.total} done={item.mine.reached} />}
              <span className="day-card__bottom">
                <span className="role-card__count">
                  {item.mine ? `${item.mine.count} of ${item.mine.total} ` : `${item.tasks.length} `}{item.tasks.length === 1 ? 'task' : 'tasks'}
                </span>
                {item.points && <span className="role-card__meta">+{pointsLabel(item.points)}</span>}
              </span>
              <span className="role-card__meta">
                {item.joined} participating{item.canJoin ? ` · join by ${formatDay(item.joinBy)}` : ''}
              </span>
              {item.me === 'removed' && <span className="role-card__meta">The host removed you</span>}
              {item.waiting > 0 && <span className="day-card__approval">{item.waiting} waiting {organises ? 'for you to check' : 'to be checked'}</span>}
            </button>
            {item.canJoin && (
              <Button className="btn contest-card__join" data-variant="primary" aria-label={`Participate in ${item.title}`} disabled={joining !== null} onClick={() => void join(item)}>
                {joining === item.id ? 'Joining…' : 'Participate'}
              </Button>
            )}
          </li>
        ))}
      </ul>
      {data.hasMore && (
        <div className="day-cards__more">
          {more.error && <p className="user-form__error" role="alert">{more.error}</p>}
          <Button className="btn" data-variant="secondary" disabled={more.loading} onClick={() => void loadMore()}>
            {more.loading ? 'Loading…' : 'Load earlier ones'}
          </Button>
        </div>
      )}
    </>
  )
}
