import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { Report } from '@/api/reports'
import { ReportDrawer } from './report-drawer'

const api = vi.hoisted(() => ({
  approveReport: vi.fn(),
  deleteReport: vi.fn(),
  getReport: vi.fn(),
}))

vi.mock('@/api/reports', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/api/reports')>()),
  ...api,
}))

const report: Report = {
  id: 'r1',
  date: '2026-12-05',
  reports: ['Opened the salon', 'Completed a detailed inventory review '.repeat(12)],
  createdBy: 'st1',
  createdByName: 'Nisha',
  createdByRole: 'staff',
  salonId: 's1',
  salonName: 'Edappally',
  submittedAt: new Date().toISOString(),
  editedAt: null,
  late: false,
  editable: true,
  deletable: true,
  editableUntil: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
  attachment: {
    type: 'file',
    url: '/report-attachment',
    name: 'quarterly-inventory-report-with-a-long-file-name.pdf',
    size: 1024,
    contentType: 'application/pdf',
  },
  chain: [
    { level: 'manager', position: 1, skipped: false, approvedAt: '2026-12-05T06:35:00.000Z', approvedBy: 'Anjali' },
    { level: 'cluster', position: 2, skipped: false, approvedAt: null, approvedBy: null },
    { level: 'admin', position: 3, skipped: false, approvedAt: null, approvedBy: null },
  ],
}

describe('ReportDrawer', () => {
  it('keeps report details, long work and attachment, approval, and actions in aligned sections', async () => {
    api.getReport.mockResolvedValue(report)
    const { container } = render(
      <ReportDrawer
        report={report}
        userId="st1"
        role="cluster"
        mode="view"
        open
        onClose={vi.fn()}
        onChanged={vi.fn()}
        onDeleted={vi.fn()}
        onEdit={vi.fn()}
      />,
    )

    await screen.findByRole('heading', { name: 'Report details' })

    expect(screen.getByText('Date')).toBeTruthy()
    expect(screen.getByText('Submitted')).toBeTruthy()
    expect(screen.queryByText('Editing')).toBeNull()
    expect(screen.queryByText((_, element) => element?.textContent?.startsWith('Available until ') ?? false)).toBeNull()
    expect(screen.getByText('Filed by').parentElement?.textContent).toContain('Nisha · Edappally')
    expect(
      screen.getByText((_, element) => element?.textContent?.trim() === report.reports[1].trim()),
    ).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Download quarterly-inventory-report-with-a-long-file-name.pdf' })).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Approval chain' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Approve' })).toBeTruthy()

    const body = container.querySelector('.report-drawer__body')
    const footer = container.querySelector('.report-drawer__foot')
    expect(body?.querySelectorAll(':scope > section')).toHaveLength(3)
    expect(footer?.querySelectorAll('button')).toHaveLength(2)
    expect(footer?.firstElementChild?.classList.contains('report-drawer__timer')).toBe(true)
    expect(footer?.lastElementChild?.classList.contains('report-drawer__actions')).toBe(true)
    expect(screen.getByRole('timer', { name: 'Time remaining to edit or delete the report' }).textContent).toMatch(/^\d{2}:\d{2}$/)
    expect(footer?.textContent).toContain('Edit')
    expect(footer?.textContent).toContain('Delete')
    await waitFor(() => expect(api.getReport).toHaveBeenCalledWith('r1'))
  })

  it('does not render edit or delete actions when neither permission is available', async () => {
    api.getReport.mockResolvedValue({ ...report, editable: false, deletable: false })
    render(
      <ReportDrawer
        report={{ ...report, editable: false, deletable: false }}
        userId="st1"
        role="staff"
        mode="view"
        open
        onClose={vi.fn()}
        onChanged={vi.fn()}
        onDeleted={vi.fn()}
        onEdit={vi.fn()}
      />,
    )

    await screen.findByRole('heading', { name: 'Report details' })
    expect(screen.queryByRole('button', { name: 'Edit' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Delete' })).toBeNull()
  })

  it('hides the approval chain section when approvals are disabled for the report', async () => {
    const withoutChain = { ...report, chain: [] }
    api.getReport.mockResolvedValue(withoutChain)
    render(
      <ReportDrawer
        report={withoutChain}
        userId="st1"
        role="staff"
        mode="view"
        open
        onClose={vi.fn()}
        onChanged={vi.fn()}
        onDeleted={vi.fn()}
        onEdit={vi.fn()}
      />,
    )

    await screen.findByRole('heading', { name: 'Report details' })
    expect(screen.queryByRole('heading', { name: 'Approval chain' })).toBeNull()
  })

  it('keeps Delete visible when the backend grants it inside the edit window', async () => {
    api.getReport.mockResolvedValue({ ...report, editable: false, deletable: true })
    render(
      <ReportDrawer
        report={{ ...report, editable: false, deletable: true }}
        userId="st1"
        role="staff"
        mode="view"
        open
        onClose={vi.fn()}
        onChanged={vi.fn()}
        onDeleted={vi.fn()}
        onEdit={vi.fn()}
      />,
    )

    await screen.findByRole('heading', { name: 'Report details' })
    expect(screen.queryByRole('button', { name: 'Edit' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Delete' })).toBeTruthy()
    expect(screen.getByRole('timer', { name: 'Time remaining to edit or delete the report' })).toBeTruthy()
  })

  it('counts down from submittedAt and removes both actions at zero', async () => {
    vi.useFakeTimers()
    try {
      vi.setSystemTime(Date.parse(report.submittedAt) + 15 * 60 * 1000 - 2000)
      api.getReport.mockResolvedValue(report)
      render(
        <ReportDrawer
          report={report}
          userId="st1"
          role="staff"
          mode="view"
          open
          onClose={vi.fn()}
          onChanged={vi.fn()}
          onDeleted={vi.fn()}
          onEdit={vi.fn()}
        />,
      )

      await act(async () => { await Promise.resolve() })
      screen.getByRole('heading', { name: 'Report details' })
      expect(screen.getByRole('timer', { name: 'Time remaining to edit or delete the report' }).textContent).toBe('00:02')
      expect(screen.getByRole('button', { name: 'Edit' })).toBeTruthy()
      act(() => { vi.advanceTimersByTime(2000) })

      expect(screen.getByText('You cannot edit or delete the report').textContent).toBe('You cannot edit or delete the report')
      expect(screen.queryByRole('timer')).toBeNull()
      expect(screen.queryByRole('button', { name: 'Edit' })).toBeNull()
      expect(screen.queryByRole('button', { name: 'Delete' })).toBeNull()
    } finally {
      vi.useRealTimers()
    }
  })

  it('keeps an expired validator view free of author warnings and available approvals', async () => {
    const expired = {
      ...report,
      submittedAt: new Date(Date.now() - 16 * 60 * 1000).toISOString(),
      editable: false,
      deletable: false,
    }
    api.getReport.mockResolvedValue(expired)
    render(
      <ReportDrawer
        report={expired}
        userId="validator"
        role="cluster"
        mode="view"
        open
        onClose={vi.fn()}
        onChanged={vi.fn()}
        onDeleted={vi.fn()}
        onEdit={vi.fn()}
      />,
    )

    await screen.findByRole('heading', { name: 'Approval chain' })
    expect(screen.queryByText('You cannot edit or delete the report')).toBeNull()
    expect(screen.queryByRole('timer')).toBeNull()
    expect((screen.getByRole('button', { name: 'Approve' }) as HTMLButtonElement).disabled).toBe(false)
  })

  it('updates the approval chain from the approval response without a refresh', async () => {
    const saved: Report = {
      ...report,
      chain: report.chain.map((step) => step.level === 'cluster'
        ? { ...step, approvedAt: '2026-12-05T06:40:00.000Z', approvedBy: 'Rahul' }
        : step),
    }
    api.getReport.mockResolvedValue(report)
    api.approveReport.mockResolvedValue(saved)
    const onChanged = vi.fn()
    render(
      <ReportDrawer
        report={report}
        userId="validator"
        role="cluster"
        mode="view"
        open
        onClose={vi.fn()}
        onChanged={onChanged}
        onDeleted={vi.fn()}
        onEdit={vi.fn()}
      />,
    )

    await screen.findByRole('button', { name: 'Approve' })
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }))

    await waitFor(() => {
      expect(screen.queryByRole('button', { name: 'Approve' })).toBeNull()
      expect(screen.getByText(/^Approved by Rahul at /)).toBeTruthy()
    })
    expect(api.approveReport).toHaveBeenCalledWith(report.id)
    expect(onChanged).toHaveBeenCalledWith(saved)
  })
})
