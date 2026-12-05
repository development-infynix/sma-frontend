import { useEffect, useState } from 'react'
import { Button } from '@ui-sdk/react/button'
import { MdSettings } from 'react-icons/md'
import { Plus } from 'lucide-react'
import { ApiError, type Role, type SalonSummary } from '@/api/session'
import {
  listReports,
  type Report,
  type ReportPage,
  type ReportSettings,
} from '@/api/reports'
import { DateButton } from '@/defaultcomponents/date-button'
import { EmptyState } from '@/defaultcomponents/empty-state'
import { Loader } from '@/defaultcomponents/loader'
import { Tooltip } from '@/defaultcomponents/tooltip'
import { isAfterKolkataTime, todayInKolkata } from '@/lib/dates'
import { ReportCard } from './report-card'
import { ReportDrawer } from './report-drawer'
import { ReportSettingsDrawer } from './report-settings-drawer'
import { PeopleFilter } from './people-filter'
import { SalonFilter } from './salon-filter'

export function ReportsPage({
  userId,
  role,
  salons,
  initial,
  settings,
}: {
  userId: string
  role: Role
  salons: SalonSummary[]
  initial: ReportPage
  settings: ReportSettings
}) {
  const today = todayInKolkata()
  const [date, setDate] = useState(today)
  const [salonId, setSalonId] = useState<string | null>(null)
  const [personId, setPersonId] = useState<string | null>(null)
  const [personName, setPersonName] = useState<string | undefined>()
  const [page, setPage] = useState(initial)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [selected, setSelected] = useState<Report | null>(null)
  const [drawerMode, setDrawerMode] = useState<'view' | 'new' | 'edit'>('view')
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [reportSettings, setReportSettings] = useState(settings)
  const [clock, setClock] = useState(() => new Date())
  const afterDueTime = reportSettings.disableLateSubmission
    && isAfterKolkataTime(reportSettings.dueTime, clock)
  const newReportDisabled = reportSettings.todayIsOffDay || reportSettings.submittedToday || afterDueTime

  useEffect(() => {
    if (!reportSettings.disableLateSubmission || !reportSettings.dueTime || afterDueTime) return
    const cutoff = new Date(`${reportSettings.today}T${reportSettings.dueTime}:00+05:30`).getTime()
    const timeout = window.setTimeout(
      () => setClock(new Date()),
      Math.max(0, cutoff - Date.now() + 1),
    )
    return () => window.clearTimeout(timeout)
  }, [afterDueTime, reportSettings.disableLateSubmission, reportSettings.dueTime, reportSettings.today])

  useEffect(() => {
    let alive = true
    setLoading(true)
    setError(null)
    listReports({ date, salonId: salonId ?? undefined, userId: personId ?? undefined, page: 1, limit: 100 }).then(
      (next) => {
        if (!alive) return
        setPage(next)
        setLoading(false)
      },
      (caught) => {
        if (!alive) return
        setError(caught instanceof ApiError ? caught.message : 'Could not load reports.')
        setLoading(false)
      },
    )
    return () => { alive = false }
  }, [date, salonId, personId])

  function openNew() {
    setSelected(null)
    setDrawerMode('new')
    setDrawerOpen(true)
  }

  function openView(report: Report) {
    setSelected(report)
    setDrawerMode('view')
    setDrawerOpen(true)
  }

  function openEdit(report: Report) {
    setSelected(report)
    setDrawerMode('edit')
    setDrawerOpen(true)
  }

  function replace(report: Report) {
    setPage((current) => ({
      ...current,
      items: current.items.some((item) => item.id === report.id)
        ? current.items.map((item) => item.id === report.id ? report : item)
        : [report, ...current.items],
    }))
  }

  const newReportButton = (
    <Button
      className="btn settings-tabs__action"
      data-variant="primary"
      type="button"
      aria-label="New report"
      disabled={newReportDisabled}
      onClick={openNew}
    >
      <Plus aria-hidden="true" size={18} />
      <span className="settings-tabs__action-label">New report</span>
    </Button>
  )

  return (
    <section className="settings-tabs checklists-page reports-page" aria-label="Reports">
      <div className="settings-tabs__bar checklists-bar reports-bar">
        <div className="reports-bar__title">
          <span>{page.total} {page.total === 1 ? 'report' : 'reports'}</span>
        </div>
        <div className="settings-tabs__actions checklists-actions reports-actions">
          {(role === 'admin' || role === 'cluster' || role === 'manager') && (
            <PeopleFilter
              selected={personId}
              selectedName={personName}
              onChange={(id) => {
                setPersonId(id)
                setPersonName(undefined)
              }}
            />
          )}
          {(role === 'admin' || role === 'cluster') && salons.length > 0 && (
            <SalonFilter salons={salons} selected={salonId} onChange={setSalonId} />
          )}
          <DateButton value={date} onChange={setDate} max={today} label="Reports date" />
          {role !== 'admin' && (
            afterDueTime
              ? (
                <Tooltip label="New report" content="The report submission deadline has passed.">
                  {newReportButton}
                </Tooltip>
              )
              : newReportButton
          )}
          {role === 'admin' && (
            <Button
              className="btn settings-tabs__action settings-tabs__action--icon"
              data-variant="primary"
              type="button"
              aria-label="Reports settings"
              title="Reports settings"
              onClick={() => setSettingsOpen(true)}
            >
              <MdSettings aria-hidden="true" size={18} />
            </Button>
          )}
        </div>
      </div>
      {loading ? (
        <Loader fill label="Loading reports…" />
      ) : error ? (
        <p className="user-form__error" role="alert">{error}</p>
      ) : page.items.length === 0 ? (
        <div className="reports-empty"><EmptyState art="no-reports" message="No reports here" detail="Try another date or clear the people and salon filters." /></div>
      ) : (
        <div className="reports-cards">
          <ul className="role-cards report-cards__grid">
            {page.items.map((report) => (
              <ReportCard key={report.id} report={report} onOpen={() => openView(report)} />
            ))}
          </ul>
        </div>
      )}
      <ReportDrawer
        report={selected}
        userId={userId}
        role={role}
        mode={drawerMode}
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        onChanged={(report) => {
          replace(report)
          setSelected(report)
        }}
        onDeleted={(id) => {
          setPage((current) => ({ ...current, items: current.items.filter((item) => item.id !== id), total: current.total - 1 }))
          setDrawerOpen(false)
        }}
        onEdit={openEdit}
      />
      {role === 'admin' && (
        <ReportSettingsDrawer
          open={settingsOpen}
          settings={reportSettings}
          onOpenChange={setSettingsOpen}
          onSaved={setReportSettings}
        />
      )}
    </section>
  )
}
