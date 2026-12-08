import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Report, ReportPage, ReportSettings } from '@/api/reports'
import { ApiError, type SalonSummary } from '@/api/session'
import { todayInKolkata } from '@/lib/dates'
import { ReportsPage } from './reports-page'

const api = vi.hoisted(() => ({
  listReports: vi.fn(),
  createReport: vi.fn(),
  getReport: vi.fn(),
  deleteReport: vi.fn(),
  getReportSettings: vi.fn(),
}))
// A plain date button: clicking it picks a fixed past date, so the filter tests are deterministic.
vi.mock('@/defaultcomponents/date-button', () => ({
  DateButton: ({ value, label, onChange }: { value: string | null; label: string; onChange: (date: string | null) => void }) => (
    <button type="button" aria-label={`${label}: ${value ?? 'All dates'}`} onClick={() => onChange('2026-01-01')} />
  ),
}))
vi.mock('@/lib/toast', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))
vi.mock('@/api/reports', async (importOriginal) => ({
  ...await importOriginal<typeof import('@/api/reports')>(),
  listReports: api.listReports,
  createReport: api.createReport,
  getReport: api.getReport,
  deleteReport: api.deleteReport,
  getReportSettings: api.getReportSettings,
}))

const page: ReportPage = { items: [], total: 0, page: 1, limit: 100 }
const settings: ReportSettings = {
  approvalsEnabled: true,
  dueTime: '18:00',
  disableLateSubmission: true,
  chainStaff: 'manager,cluster,admin',
  chainManager: 'cluster,admin',
  chainCluster: 'admin',
  chains: { staff: 'manager,cluster,admin', manager: 'cluster,admin', cluster: 'admin' },
  daysOff: [],
  today: '2026-12-05',
  todayIsOffDay: false,
  submittedToday: false,
  editWindowMinutes: 15,
}

afterEach(() => vi.useRealTimers())

function renderReportsPage(reportSettings = settings) {
  api.listReports.mockResolvedValue(page)
  return render(
    <ReportsPage
      userId="st1"
      role="staff"
      salons={[] as SalonSummary[]}
      initial={page}
      settings={reportSettings}
    />,
  )
}

describe('ReportsPage', () => {
  it('appends reports in batches of 100 with Load more', async () => {
    const user = userEvent.setup()
    const report: Report = {
      id: 'r1',
      date: '2026-12-07',
      reports: ['Opened salon'],
      createdBy: 'st1',
      createdByName: 'Akhil Raj',
      createdByRole: 'staff',
      salonId: null,
      salonName: null,
      submittedAt: '2026-12-07T04:00:00.000Z',
      editedAt: null,
      late: false,
      editable: false,
      deletable: false,
      editableUntil: '2026-12-07T04:15:00.000Z',
      attachment: null,
      chain: [],
    }
    const firstPage: ReportPage = { items: [{ ...report, reports: ['Page one report'] }], total: 201, page: 1, limit: 100 }
    const secondPage: ReportPage = { ...firstPage, items: [{ ...report, id: 'r2', reports: ['Page two report'] }], page: 2 }
    const thirdPage: ReportPage = { ...firstPage, items: [{ ...report, id: 'r3', reports: ['Page three report'] }], page: 3 }
    api.listReports.mockReset()
    api.listReports.mockResolvedValueOnce(firstPage)
      .mockResolvedValueOnce(secondPage)
      .mockResolvedValueOnce(thirdPage)

    render(
      <ReportsPage
        userId="st1"
        role="staff"
        salons={[] as SalonSummary[]}
        initial={firstPage}
        settings={settings}
      />,
    )

    await screen.findByRole('list')
    expect(screen.getByRole('list').children.length).toBe(1)
    await user.click(screen.getByRole('button', { name: 'Load more reports' }))
    await waitFor(() => expect(screen.getByRole('list').children.length).toBe(2))
    expect(api.listReports).toHaveBeenLastCalledWith({
      salonId: undefined,
      userId: undefined,
      page: 2,
      limit: 100,
    })

    await user.click(screen.getByRole('button', { name: 'Load more reports' }))
    await waitFor(() => expect(screen.getByRole('list').children.length).toBe(3))
    expect(screen.queryByRole('button', { name: 'Load more reports' })).toBeNull()
  })

  it('loads all report dates by default', async () => {
    renderReportsPage()

    await waitFor(() => {
      expect(api.listReports).toHaveBeenCalledWith({
        salonId: undefined,
        userId: undefined,
        page: 1,
        limit: 100,
      })
    })
    expect(screen.getByRole('button', { name: 'Reports date: All dates' })).toBeTruthy()
  })

  it('disables New report immediately after submitting today’s report', async () => {
    const user = userEvent.setup()
    const today = todayInKolkata()
    const saved: Report = {
      id: 'r1',
      date: today,
      reports: ['Completed opening tasks'],
      createdBy: 'st1',
      createdByName: 'Akhil Raj',
      createdByRole: 'staff',
      salonId: null,
      salonName: null,
      submittedAt: new Date().toISOString(),
      editedAt: null,
      late: false,
      editable: false,
      deletable: false,
      editableUntil: new Date().toISOString(),
      attachment: null,
      chain: [],
    }
    api.createReport.mockResolvedValue(saved)
    renderReportsPage({ ...settings, today, disableLateSubmission: false })

    await user.click(screen.getByRole('button', { name: 'New report' }))
    await user.type(screen.getByLabelText('Point 1'), 'Completed opening tasks')
    await user.click(screen.getByRole('button', { name: 'Submit report' }))

    await waitFor(() => {
      expect(api.createReport).toHaveBeenCalled()
      expect(screen.getByRole('button', { name: 'New report' }).hasAttribute('disabled')).toBe(true)
    })
    expect(screen.getByText('1 report')).toBeTruthy()
  })

  it('does not show a new report under a filter it does not match', async () => {
    const user = userEvent.setup()
    const today = todayInKolkata()
    api.createReport.mockResolvedValue({
      id: 'r9', date: today, reports: ['x'], createdBy: 'st1', createdByName: 'Akhil Raj', createdByRole: 'staff',
      salonId: null, salonName: null, submittedAt: new Date().toISOString(), editedAt: null, late: false,
      editable: true, deletable: true, editableUntil: new Date().toISOString(), attachment: null, chain: [],
    } satisfies Report)
    renderReportsPage({ ...settings, today, disableLateSubmission: false })
    await user.click(screen.getByRole('button', { name: 'Reports date: All dates' }))
    await waitFor(() => expect(api.listReports).toHaveBeenLastCalledWith(expect.objectContaining({ date: '2026-01-01' })))
    await user.click(screen.getByRole('button', { name: 'New report' }))
    await user.type(screen.getByLabelText('Point 1'), 'x')
    await user.click(screen.getByRole('button', { name: 'Submit report' }))
    await waitFor(() => expect(api.createReport).toHaveBeenCalled())
    expect(screen.getByText('0 reports')).toBeTruthy()
  })

  it('treats a 409 on New report as already filed elsewhere: disables New report and reloads', async () => {
    const user = userEvent.setup()
    const today = todayInKolkata()
    api.createReport.mockRejectedValue(new ApiError("You have already filed today's report.", 409, 'CONFLICT'))
    renderReportsPage({ ...settings, today, disableLateSubmission: false })
    await waitFor(() => expect(api.listReports).toHaveBeenCalled())
    const callsBefore = api.listReports.mock.calls.length

    await user.click(screen.getByRole('button', { name: 'New report' }))
    await user.type(screen.getByLabelText('Point 1'), 'Completed opening tasks')
    await user.click(screen.getByRole('button', { name: 'Submit report' }))

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'New report' }).hasAttribute('disabled')).toBe(true)
      expect(api.listReports.mock.calls.length).toBeGreaterThan(callsBefore)
    })
  })

  it('picks up the new day when the page stays open past midnight', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-05T18:29:30.000Z')) // 23:59:30 in India
    api.getReportSettings.mockResolvedValue({ ...settings, today: '2026-12-06', submittedToday: false, disableLateSubmission: false })
    renderReportsPage({ ...settings, disableLateSubmission: false, submittedToday: true })
    expect(screen.getByRole('button', { name: 'New report' }).hasAttribute('disabled')).toBe(true)

    await act(async () => {
      await vi.advanceTimersByTimeAsync(60_001)
    })

    expect(api.getReportSettings).toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'New report' }).hasAttribute('disabled')).toBe(false)
  })

  it('re-enables New report after deleting today’s report within the edit window', async () => {
    const user = userEvent.setup()
    const today = todayInKolkata()
    const report: Report = {
      id: 'r1',
      date: today,
      reports: ['Completed opening tasks'],
      createdBy: 'st1',
      createdByName: 'Akhil Raj',
      createdByRole: 'staff',
      salonId: null,
      salonName: null,
      submittedAt: new Date().toISOString(),
      editedAt: null,
      late: false,
      editable: true,
      deletable: true,
      editableUntil: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
      attachment: null,
      chain: [],
    }
    api.listReports.mockResolvedValue({ items: [report], total: 1, page: 1, limit: 100 })
    api.getReport.mockResolvedValue(report)
    api.deleteReport.mockResolvedValue({ id: report.id })
    render(
      <ReportsPage
        userId="st1"
        role="staff"
        salons={[] as SalonSummary[]}
        initial={{ items: [report], total: 1, page: 1, limit: 100 }}
        settings={{ ...settings, today, disableLateSubmission: false, submittedToday: true }}
      />,
    )

    expect((screen.getByRole('button', { name: 'New report' }) as HTMLButtonElement).disabled).toBe(true)
    await screen.findByRole('list')
    await user.click(screen.getByRole('button', { name: /Akhil Raj/ }))
    await user.click(await screen.findByRole('button', { name: 'Delete' }))
    await user.click(screen.getByRole('button', { name: 'Delete report' }))

    await waitFor(() => {
      expect(api.deleteReport).toHaveBeenCalledWith(report.id)
      expect((screen.getByRole('button', { name: 'New report' }) as HTMLButtonElement).disabled).toBe(false)
    })
  })

  it('disables New report when the due time passes while the page stays open', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-05T12:29:00.000Z'))
    renderReportsPage()
    expect(screen.getByRole('button', { name: 'New report' }).hasAttribute('disabled')).toBe(false)

    await act(async () => {
      await vi.advanceTimersByTimeAsync(60_001)
    })

    const disabledButton = screen.getByRole('button', { name: 'New report' })
    expect(disabledButton.hasAttribute('disabled')).toBe(true)
  })

  it('keeps late filing available after the due time when the setting is off', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-05T12:31:00.000Z'))
    renderReportsPage({ ...settings, disableLateSubmission: false })

    expect(screen.getByRole('button', { name: 'New report' }).hasAttribute('disabled')).toBe(false)
  })
})
