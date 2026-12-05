import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { Report } from '@/api/reports'
import { ReportCard } from './report-card'
import { ReportForm } from './report-form'

const report: Report = {
  id: 'r1',
  date: '2026-12-05',
  reports: ['Opened the salon', 'Restocked shelves'],
  createdBy: 'st1',
  createdByName: 'Nisha',
  createdByRole: 'staff',
  salonId: 's1',
  salonName: 'Edappally',
  submittedAt: '2026-12-05T06:30:00.000Z',
  editedAt: null,
  late: false,
  editable: true,
  deletable: true,
  editableUntil: '2026-12-05T06:45:00.000Z',
  attachment: null,
  chain: [
    { level: 'manager', position: 1, skipped: false, approvedAt: null, approvedBy: null },
    { level: 'cluster', position: 2, skipped: false, approvedAt: null, approvedBy: null },
    { level: 'admin', position: 3, skipped: false, approvedAt: null, approvedBy: null },
  ],
}

describe('Reports', () => {
  it('renders a report card and its work count', () => {
    render(<ReportCard report={report} onOpen={vi.fn()} />)
    expect(screen.getByText('Nisha')).toBeTruthy()
    expect(screen.getByText('2 works')).toBeTruthy()
    expect(screen.getByText('Submitted')).toBeTruthy()
  })

  it('adds and removes numbered work rows from the report form', () => {
    render(<ReportForm onSaved={vi.fn()} onCancel={vi.fn()} />)
    const first = screen.getByPlaceholderText('What did you do?')
    fireEvent.change(first, { target: { value: 'Opened the salon' } })
    fireEvent.keyDown(first, { key: 'Enter' })
    expect(screen.getByPlaceholderText('Another work')).toBeTruthy()
  })

  it('aligns report form actions in the standard drawer footer', () => {
    const { container } = render(<ReportForm onSaved={vi.fn()} onCancel={vi.fn()} />)
    const footer = container.querySelector('.user-drawer__foot')

    expect(footer).toBeTruthy()
    expect(footer?.querySelectorAll('button')).toHaveLength(2)
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Submit report' })).toBeTruthy()
  })
})
