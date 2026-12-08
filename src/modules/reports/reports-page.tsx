import { useEffect, useState } from 'react'
import { Button } from '@ui-sdk/react/button'
import { MdSettings } from 'react-icons/md'
import { Plus } from 'lucide-react'
import { ApiError, type Role, type SalonSummary } from '@/api/session'
import {
  getReportSettings,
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
  const [date, setDate] = useState<string | null>(null)
  const [salonId, setSalonId] = useState<string | null>(null)
  const [personId, setPersonId] = useState<string | null>(null)
  const [personName, setPersonName] = useState<string | undefined>()
  const [pageNumber, setPageNumber] = useState(initial.page)
  const [page, setPage] = useState(initial)
  const [requestVersion, setRequestVersion] = useState(0)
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

  // A page left open past midnight (India) or brought back into view picks up the new day's settings.
  useEffect(() => {
    let alive = true
    const refreshIfNewDay = () => {
      if (todayInKolkata() === reportSettings.today) return
      getReportSettings().then(
        (next) => {
          if (!alive) return
          setClock(new Date())
          setReportSettings(next)
        },
        () => {},
      )
    }
    const interval = window.setInterval(refreshIfNewDay, 60_000)
    const onVisible = () => { if (document.visibilityState === 'visible') refreshIfNewDay() }
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('focus', refreshIfNewDay)
    return () => {
      alive = false
      window.clearInterval(interval)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('focus', refreshIfNewDay)
    }
  }, [reportSettings.today])

  useEffect(() => {
    let alive = true
    setLoading(true)
    setError(null)
    listReports({
      ...(date ? { date } : {}),
      salonId: salonId ?? undefined,
      userId: personId ?? undefined,
      page: pageNumber,
      limit: 100,
    }).then(
      (next) => {
        if (!alive) return
        setPage((current) => pageNumber > current.page
          ? { ...next, items: [...current.items, ...next.items] }
          : next)
        setLoading(false)
      },
      (caught) => {
        if (!alive) return
        setError(caught instanceof ApiError ? caught.message : 'Could not load reports.')
        setLoading(false)
      },
    )
    return () => { alive = false }
  }, [date, salonId, personId, pageNumber, requestVersion])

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

  /** Whether a report belongs in the list under the current date, person and salon filters. */
  function matchesFilters(report: Report) {
    return (!date || report.date === date)
      && (!personId || report.createdBy === personId)
      && (!salonId || report.salonId === salonId)
  }

  function replace(report: Report) {
    setPage((current) => {
      if (current.items.some((item) => item.id === report.id)) {
        return { ...current, items: current.items.map((item) => item.id === report.id ? report : item) }
      }
      if (!matchesFilters(report)) return current
      return { ...current, items: [report, ...current.items], total: current.total + 1 }
    })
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
  const loadingMore = loading && pageNumber > page.page
  const loadMoreFailed = Boolean(error && pageNumber > page.page)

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
                setPageNumber(1)
              }}
            />
          )}
          {(role === 'admin' || role === 'cluster') && salons.length > 0 && (
            <SalonFilter
              salons={salons}
              selected={salonId}
              onChange={(id) => {
                setSalonId(id)
                setPageNumber(1)
              }}
            />
          )}
          <DateButton
            value={date}
            onChange={(nextDate) => {
              setDate(nextDate)
              setPageNumber(1)
            }}
            max={today}
            label="Reports date"
            allowAllDates
          />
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
      {loading && !loadingMore ? (
        <Loader fill label="Loading reports…" />
      ) : error && !loadMoreFailed ? (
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
          {loadMoreFailed && error && <p className="user-form__error" role="alert">{error}</p>}
          {page.page < Math.ceil(page.total / page.limit) && (
            <div className="reports-load-more">
              <Button
                className="btn drawer-action"
                data-variant="secondary"
                type="button"
                aria-label="Load more reports"
                disabled={loading}
                onClick={() => {
                  if (loadMoreFailed) {
                    setRequestVersion((current) => current + 1)
                  } else {
                    setPageNumber(page.page + 1)
                  }
                }}
              >
                {loadingMore ? 'Loading…' : loadMoreFailed ? 'Retry' : 'Load more'}
              </Button>
            </div>
          )}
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
          if (report.createdBy === userId && report.date === reportSettings.today) {
            setReportSettings((current) => ({ ...current, submittedToday: true }))
          }
        }}
        onDeleted={(report) => {
          setPage((current) => ({ ...current, items: current.items.filter((item) => item.id !== report.id), total: current.total - 1 }))
          if (report.createdBy === userId && report.date === reportSettings.today) {
            setReportSettings((current) => ({ ...current, submittedToday: false }))
          }
          setDrawerOpen(false)
        }}
        onEdit={openEdit}
        onAlreadyFiled={() => {
          setReportSettings((current) => ({ ...current, submittedToday: true }))
          // Show the report filed elsewhere: start again from the first batch.
          setPageNumber(1)
          setRequestVersion((current) => current + 1)
        }}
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
