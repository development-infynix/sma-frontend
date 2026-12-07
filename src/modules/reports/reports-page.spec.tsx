import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Report, ReportPage, ReportSettings } from '@/api/reports'
import type { SalonSummary } from '@/api/session'
import { ReportsPage } from './reports-page'

const api = vi.hoisted(() => ({ listReports: vi.fn() }))
vi.mock('@/api/reports', async (importOriginal) => ({
  ...await importOriginal<typeof import('@/api/reports')>(),
  listReports: api.listReports,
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
