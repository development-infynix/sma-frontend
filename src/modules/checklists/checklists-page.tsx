import { useEffect, useRef, useState } from 'react'
import { Button } from '@ui-sdk/react/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectItemIndicator,
  SelectSelectAll,
  SelectSeparator,
  SelectTrigger,
} from '@ui-sdk/react/select'
import { Tabs, TabsList, TabsPanel, TabsTab } from '@ui-sdk/react/tabs'
import { Check, ChevronDown, Minus } from 'lucide-react'
import { BiSolidStore } from 'react-icons/bi'
import { MdSettings } from 'react-icons/md'
import { listDayPage, type Day, type DaySummary } from '@/api/checklists'
import { ApiError } from '@/api/session'
import type { Role, SalonSummary } from '@/api/session'
import { DateButton } from '@/defaultcomponents/date-button'
import { Loader } from '@/defaultcomponents/loader'
import { addDays, clockLabel, todayInKolkata } from '@/lib/dates'
import { NoSalons } from '@/modules/settings/no-salons'
import { DayStatusPill } from './day-status'
import { DayCards } from './day-cards'
import { ChecklistEditor, ListEditorDrawer } from './list-editor-drawer'
import { TodayChecklist } from './today-checklist'
import { useStoredTab } from '@/lib/stored-tab'

/** Today first; the last one opened is reopened on reload. */
const CHECKLIST_TABS = ['today', 'past'] as const
/** Admin: the lists themselves, then the salon days to approve. */
const ADMIN_TABS = ['checklists', 'approvals'] as const

type Pages = { items: DaySummary[]; nextBefore: string | null }

/**
 * Salon days in pages of about 100 cards from the server, newest first, starting at the day
 * picked in the calendar (today at first); Load earlier days adds the page before.
 * `salonIds` null: every salon in scope; an empty list loads nothing.
 */
function useDayView(salonIds: string[] | null, active: boolean, initial?: Pages) {
  const today = todayInKolkata()
  const [start, setStart] = useState(today)
  const salonKey = salonIds?.join(',') ?? 'all'
  const key = !active || salonIds?.length === 0 ? null : `${salonKey}|${start}`

  const [pages, setPages] = useState<{ key: string | null; data?: Pages; error?: string }>(
    initial ? { key: `all|${today}`, data: initial } : { key: null },
  )
  const [more, setMore] = useState<{ loading: boolean; error: string | null }>({ loading: false, error: null })
  // Which view is showing, for a Load more that answers after the view changed.
  const current = useRef(key)
  useEffect(() => {
    current.current = key
  }, [key])
  if (pages.key !== key) setPages({ key })

  useEffect(() => {
    if (key === null || (pages.key === key && pages.data)) return
    let alive = true
    // The page "before the next day" starts at the picked day.
    listDayPage({ salonIds: salonIds ?? undefined, before: start === today ? undefined : addDays(start, 1) }).then(
      (data) => alive && setPages({ key, data }),
      (caught: unknown) =>
        alive && setPages({ key, error: caught instanceof ApiError ? caught.message : 'Could not load the days.' }),
    )
    return () => {
      alive = false
    }
    // The key holds everything the request depends on.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  async function loadMore() {
    const before = pages.data?.nextBefore
    const asked = key
    if (!before || more.loading) return
    setMore({ loading: true, error: null })
    try {
      const next = await listDayPage({ salonIds: salonIds ?? undefined, before })
      // Only if the view is still the one that asked.
      if (current.current === asked) {
        setPages((shown) => (shown.key === asked && shown.data
          ? { key: asked, data: { items: [...shown.data.items, ...next.items], nextBefore: next.nextBefore } }
          : shown))
      }
      setMore({ loading: false, error: null })
    } catch (caught) {
      setMore({ loading: false, error: caught instanceof ApiError ? caught.message : 'Could not load more days.' })
    }
  }

  /** Puts a changed day (an approval) back into the cards shown. */
  function replace(changed: Day) {
    setPages((shown) =>
      shown.data
        ? {
            ...shown,
            data: {
              ...shown.data,
              items: shown.data.items.map((item) =>
                item.salonId === changed.salonId && item.date === changed.date ? { ...item, ...changed } : item,
              ),
            },
          }
        : shown,
    )
  }

  const data = pages.key === key ? pages.data : undefined
  return {
    replace,
    data: data?.items,
    error: pages.key === key ? pages.error : undefined,
    calendar: <DateButton value={start} onChange={(date) => { if (date) setStart(date) }} max={today} label="Days from" />,
    footer:
      data && data.items.length > 0 ? (
        <div className="day-cards__more">
          {more.error && <p className="user-form__error" role="alert">{more.error}</p>}
          {data.nextBefore ? (
            <Button className="btn" data-variant="secondary" disabled={more.loading} onClick={() => void loadMore()}>
              {more.loading ? 'Loading…' : 'Load earlier days'}
            </Button>
          ) : (
            <p className="day-cards__end">No earlier days.</p>
          )}
        </div>
      ) : undefined,
  }
}

/** Several salons at once; the trigger shows only how many, as "Salons (3)". */
function SalonPicker({ salons, value, onChange }: { salons: SalonSummary[]; value: string[]; onChange: (ids: string[]) => void }) {
  const label = `Salons (${value.length})`
  return (
    <Select
      multiple
      items={salons.map((salon) => ({ value: salon.id, label: salon.name }))}
      value={value}
      onValueChange={(next) => onChange(Array.isArray(next) ? next.map(String) : [])}
    >
      {/* A primary button like Edit checklists; on phone and tablet only the icon shows. */}
      <SelectTrigger
        aria-label={`${label} chosen`}
        title={salons.filter((salon) => value.includes(salon.id)).map((salon) => salon.name).join(', ') || 'No salon chosen'}
        className="btn settings-tabs__action checklists-filter"
        data-variant="primary"
      >
        <BiSolidStore aria-hidden="true" size={18} />
        <span className="settings-tabs__action-label">{label}</span>
        <ChevronDown className="filter-chevron" aria-hidden="true" size={16} />
      </SelectTrigger>
      <SelectContent className="salon-picker">
        <SelectSelectAll className="salon-picker__all">
          {(state) => (
            <>
              <span className="salon-picker__box" data-checked={state.checked || state.indeterminate || undefined}>
                {state.checked && <Check aria-hidden="true" size={14} strokeWidth={3} />}
                {state.indeterminate && <Minus aria-hidden="true" size={14} strokeWidth={3} />}
              </span>
              All salons
            </>
          )}
        </SelectSelectAll>
        <SelectSeparator className="salon-picker__separator" />
        {salons.map((salon) => (
          <SelectItem key={salon.id} value={salon.id}>
            <span className="salon-picker__box" data-checked={value.includes(salon.id) || undefined}>
              <SelectItemIndicator>
                <Check aria-hidden="true" size={14} strokeWidth={3} />
              </SelectItemIndicator>
            </span>
            {salon.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

function DaysBody({ view, noSalon = false }: { view: ReturnType<typeof useDayView>; noSalon?: boolean }) {
  if (noSalon) return <DayCards days={[]} role="admin" empty="Choose at least one salon." />
  if (view.error) return <p className="user-form__error" role="alert">{view.error}</p>
  if (!view.data) return <Loader fill label="Loading days…" />
  return null
}

/** Cluster manager: their salons' days, to approve. */
function SalonDays({ role, salons, initial }: { role: Role; salons: SalonSummary[]; initial?: Pages }) {
  // Every salon is chosen at first; the route loaded the first page for all of them.
  const allIds = salons.map((salon) => salon.id)
  const [chosen, setChosen] = useState<string[]>(allIds)
  const everySalon = chosen.length === allIds.length
  const view = useDayView(everySalon ? null : chosen, true, initial)

  return (
    <section className="settings-tabs checklists-page" aria-label="Salon checklists">
      <div className="settings-tabs__bar checklists-bar">
        <div className="settings-tabs__actions checklists-actions">
          {salons.length > 1 && <SalonPicker salons={salons} value={chosen} onChange={setChosen} />}
          {view.calendar}
        </div>
      </div>
      {view.data ? (
        <DayCards days={view.data} footer={view.footer} role={role} onDayChanged={view.replace} />
      ) : (
        <DaysBody view={view} noSalon={chosen.length === 0} />
      )}
    </section>
  )
}

/** Admin: Checklists (the lists, as the reference) and Approvals (the salon days); the gear opens the settings. */
function AdminChecklists({ salons, initial }: { salons: SalonSummary[]; initial?: Pages }) {
  const [section, setSection] = useStoredTab('checklists:admin-tab', ADMIN_TABS)
  const [settings, setSettings] = useState(false)
  // The days' salon picker and calendar sit in the bar while Approvals is open.
  const allIds = salons.map((salon) => salon.id)
  const [chosen, setChosen] = useState<string[]>(allIds)
  const everySalon = chosen.length === allIds.length
  // Always on: the route loaded the first page, which stays while the Checklists tab is open.
  const view = useDayView(everySalon ? null : chosen, true, initial)
  const gear = (
    <Button
      className="btn settings-tabs__action settings-tabs__action--icon"
      data-variant="primary"
      aria-label="Checklist settings"
      title="Checklist settings"
      onClick={() => setSettings(true)}
    >
      <MdSettings aria-hidden="true" size={18} />
    </Button>
  )
  return (
    <Tabs className="settings-tabs checklists-page" value={section} onValueChange={(value) => setSection(value as (typeof ADMIN_TABS)[number])}>
      <div className="settings-tabs__bar checklists-bar">
        <TabsList aria-label="Checklist sections">
          <TabsTab value="checklists">Checklists</TabsTab>
          <TabsTab value="approvals">Approvals</TabsTab>
        </TabsList>
        <div className="settings-tabs__actions checklists-actions">
          {section === 'approvals' && (
            <>
              {salons.length > 1 && <SalonPicker salons={salons} value={chosen} onChange={setChosen} />}
              {view.calendar}
            </>
          )}
          {gear}
        </div>
      </div>
      <TabsPanel value="checklists">
        <ChecklistEditor />
      </TabsPanel>
      <TabsPanel value="approvals">
        {view.data ? (
          <DayCards days={view.data} footer={view.footer} role="admin" onDayChanged={view.replace} />
        ) : (
          <DaysBody view={view} noSalon={chosen.length === 0} />
        )}
      </TabsPanel>
      <ListEditorDrawer open={settings} onOpenChange={setSettings} />
    </Tabs>
  )
}

/** The salon manager: today's checklist, and their salon's past days. */
function ManagerChecklist({ initial }: { initial: Day }) {
  const [section, setSection] = useStoredTab('checklists:tab', CHECKLIST_TABS)
  const [day, setDay] = useState(initial)
  const view = useDayView(null, section === 'past')


  return (
    <Tabs className="settings-tabs checklists-page" value={section} onValueChange={(value) => setSection(value as (typeof CHECKLIST_TABS)[number])}>
      <div className="settings-tabs__bar checklists-bar">
        <TabsList aria-label="Checklist sections">
          <TabsTab value="today">Today</TabsTab>
          <TabsTab value="past">Past days</TabsTab>
        </TabsList>
        <div className="settings-tabs__actions">
          {section === 'today' ? (
            <>
              <span className="checklists-today">
                {day.submitBy && day.status !== 'submitted' && day.status !== 'exempt' && (
                  <span className="checklists-today__deadline">
                    {day.fillClosed ? `Closed at ${clockLabel(day.submitBy)}` : `Submit by ${clockLabel(day.submitBy)}`}
                  </span>
                )}
                <DayStatusPill status={day.status} />
              </span>
            </>
          ) : (
            view.calendar
          )}
        </div>
      </div>
      <TabsPanel value="today">
        <TodayChecklist day={day} onDay={setDay} />
      </TabsPanel>
      <TabsPanel value="past">
        {view.data ? <DayCards days={view.data} showSalon={false} footer={view.footer} role="manager" /> : <DaysBody view={view} />}
      </TabsPanel>
    </Tabs>
  )
}

type ChecklistsPageProps = {
  role: Role
  salons: SalonSummary[]
  /** The salon manager's day for today. */
  today?: Day
  /** The first page of days, loaded with the route. */
  days?: Pages
}

/** Checklists (checklist-module.md). Same layout as Settings: tabs or filters left, action right. */
export function ChecklistsPage({ role, salons, today, days }: ChecklistsPageProps) {
  if (role !== 'admin' && salons.length === 0) return <NoSalons />
  if (role === 'manager' && today) return <ManagerChecklist initial={today} />
  if (role === 'admin') return <AdminChecklists salons={salons} initial={days} />
  return <SalonDays role={role} salons={salons} initial={days} />
}
