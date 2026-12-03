import { useState, type ReactNode } from 'react'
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
import { MdChecklist, MdSettings } from 'react-icons/md'
import { listDays, submitDay, type Day, type DaySummary } from '@/api/checklists'
import type { Role, SalonSummary } from '@/api/session'
import { Alert } from '@/defaultcomponents/alert'
import { toast } from '@/lib/toast'
import { DateRangeButton, type DateRange } from '@/defaultcomponents/date-range-button'
import { Loader } from '@/defaultcomponents/loader'
import { formatTime, monthRange, todayInKolkata } from '@/lib/dates'
import { useLoad } from '@/lib/use-load'
import { NoSalons } from '@/modules/settings/no-salons'
import { DayStatusPill } from './day-status'
import { DaysTable } from './days-table'
import { ListEditorDrawer } from './list-editor-drawer'
import { MonthPager } from './month-pager'
import { TodayChecklist } from './today-checklist'

/**
 * One month per page (from the server), optionally narrowed to some of its days with the
 * calendar. Changing the month shows the whole of it again.
 */
function useMonthView(initialMonth = todayInKolkata().slice(0, 7)) {
  const [month, setMonth] = useState(initialMonth)
  const [narrow, setNarrow] = useState<DateRange | null>(null)
  const [min, max] = monthRange(month)
  return {
    month,
    narrow,
    calendar: (
      <DateRangeButton
        value={narrow ?? [min, max]}
        onChange={setNarrow}
        min={min}
        max={max}
        onReset={narrow ? () => setNarrow(null) : undefined}
      />
    ),
    pager: (
      <MonthPager
        month={month}
        onChange={(next) => {
          setMonth(next)
          setNarrow(null)
        }}
      />
    ),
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

/** `salonIds` null: every salon in scope. `month` null: not shown yet, so nothing loads. */
function useDays(salonIds: string[] | null, month: string | null, narrow: DateRange | null, initial?: DaySummary[]) {
  const key =
    month && salonIds?.length !== 0 ? `${salonIds?.join(',') ?? 'all'}|${month}|${narrow?.join('|') ?? 'all'}` : null
  return useLoad(
    key,
    () => listDays({ salonIds: salonIds ?? undefined, month: month!, from: narrow?.[0], to: narrow?.[1] }),
    initial && key ? { key, data: initial } : undefined,
  )
}

function DaysBody({ days, noSalon = false, pager }: { days: ReturnType<typeof useDays>; noSalon?: boolean; pager?: ReactNode }) {
  if (noSalon) return <DaysTable days={[]} pager={pager} empty="Choose at least one salon." />
  if (days.error) return <p className="user-form__error" role="alert">{days.error}</p>
  if (!days.data) return <Loader fill label="Loading days…" />
  return null
}

/** Cluster manager and admin: their salons' days; admin also edits the lists. */
function SalonDays({ role, salons, initial }: { role: Role; salons: SalonSummary[]; initial?: DaySummary[] }) {
  // Every salon is chosen at first; the route loaded this month for all of them.
  const allIds = salons.map((salon) => salon.id)
  const [chosen, setChosen] = useState<string[]>(allIds)
  const [firstMonth] = useState(() => todayInKolkata().slice(0, 7))
  const view = useMonthView(firstMonth)
  const [editing, setEditing] = useState(false)
  const everySalon = chosen.length === allIds.length
  const untouched = everySalon && view.month === firstMonth && !view.narrow
  const days = useDays(everySalon ? null : chosen, view.month, view.narrow, untouched ? initial : undefined)

  return (
    <section className="settings-tabs" aria-label="Salon checklists">
      <div className="settings-tabs__bar">
        <div className="settings-tabs__actions checklists-actions">
          {salons.length > 1 && <SalonPicker salons={salons} value={chosen} onChange={setChosen} />}
          {view.calendar}
          {role === 'admin' && (
            <Button
              className="btn settings-tabs__action settings-tabs__action--icon"
              data-variant="primary"
              aria-label="Edit checklists"
              title="Edit checklists"
              onClick={() => setEditing(true)}
            >
              <MdSettings aria-hidden="true" size={18} />
            </Button>
          )}
        </div>
      </div>
      {days.data ? <DaysTable days={days.data} pager={view.pager} /> : <DaysBody days={days} noSalon={chosen.length === 0} pager={view.pager} />}
      {role === 'admin' && <ListEditorDrawer open={editing} onOpenChange={setEditing} />}
    </section>
  )
}

/** The salon manager: today's checklist, and their salon's past days. */
function ManagerChecklist({ initial }: { initial: Day }) {
  const [section, setSection] = useState('today')
  const [day, setDay] = useState(initial)
  const [confirming, setConfirming] = useState(false)
  const view = useMonthView()
  const days = useDays(null, section === 'past' ? view.month : null, view.narrow)

  const items = day.lists.flatMap((list) => list.items)
  const done = items.filter((item) => item.checked).length
  const submitted = day.status === 'submitted'

  return (
    <Tabs className="settings-tabs" value={section} onValueChange={(value) => setSection(String(value))}>
      <div className="settings-tabs__bar">
        <TabsList aria-label="Checklist sections">
          <TabsTab value="today">Today</TabsTab>
          <TabsTab value="past">Past days</TabsTab>
        </TabsList>
        <div className="settings-tabs__actions">
          {section === 'today' ? (
            <>
              <span className="checklists-today">
                <DayStatusPill status={day.status} />
                <span className="data-table__num">
                  {done} of {items.length} ticked
                </span>
              </span>
              {!submitted && (
                <Button
                  className="btn settings-tabs__action"
                  data-variant="primary"
                  aria-label="Submit checklist"
                  title={done < items.length ? 'Tick every item first' : 'Submit checklist'}
                  disabled={done < items.length || items.length === 0}
                  onClick={() => setConfirming(true)}
                >
                  <MdChecklist aria-hidden="true" size={18} />
                  <span className="settings-tabs__action-label">Submit</span>
                </Button>
              )}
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
        {days.data ? <DaysTable days={days.data} showSalon={false} pager={view.pager} /> : <DaysBody days={days} />}
      </TabsPanel>
      <Alert
        open={confirming}
        onOpenChange={setConfirming}
        title="Submit today's checklist?"
        description="Every item is ticked. After submitting, it cannot be changed."
        confirmLabel="Submit"
        pendingLabel="Submitting…"
        tone="primary"
        onConfirm={async () => {
          const saved = await submitDay(day.salonId, day.date)
          setDay(saved)
          toast.success('Checklist submitted', {
            description: `Submitted at ${saved.submittedAt ? formatTime(saved.submittedAt) : 'now'}${saved.submittedByName ? ` by ${saved.submittedByName}` : ''}. It can no longer be changed.`,
          })
        }}
      />
    </Tabs>
  )
}

type ChecklistsPageProps = {
  role: Role
  salons: SalonSummary[]
  /** The salon manager's day for today. */
  today?: Day
  /** The first page of days, loaded with the route. */
  days?: DaySummary[]
}

/** Checklists (checklist-plan.md). Same layout as Settings: tabs or filters left, action right. */
export function ChecklistsPage({ role, salons, today, days }: ChecklistsPageProps) {
  if (role !== 'admin' && salons.length === 0) return <NoSalons />
  if (role === 'manager' && today) return <ManagerChecklist initial={today} />
  return <SalonDays role={role} salons={salons} initial={days} />
}
