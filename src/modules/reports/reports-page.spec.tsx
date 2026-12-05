import { act, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ReportPage, ReportSettings } from '@/api/reports'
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
