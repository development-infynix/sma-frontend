import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createAgent } from '@ui-sdk/react/agent'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Report } from '@/api/reports'

const api = vi.hoisted(() => ({
  createReport: vi.fn(),
  updateReport: vi.fn(),
  uploadReportFile: vi.fn(),
}))

vi.mock('@/api/reports', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/api/reports')>()),
  createReport: api.createReport,
  updateReport: api.updateReport,
  uploadReportFile: api.uploadReportFile,
}))

import { ReportForm } from './report-form'
import { todayInKolkata } from '@/lib/dates'

describe('ReportForm', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    api.createReport.mockResolvedValue({} as Report)
  })

  it('submits point strings and the selected, domain-eligible date', async () => {
    const user = userEvent.setup()
    render(<ReportForm onSaved={vi.fn()} onCancel={vi.fn()} />)

    const today = todayInKolkata()
    const date = screen.getByLabelText('Report date') as HTMLInputElement
    expect(date.type).toBe('date')
    expect(date.value).toBe(today)
    expect(date.min).toBe(today)
    expect(date.max).toBe(today)
    expect(screen.getByRole('button', { name: 'Add point' }).textContent).toBe('')

    await user.type(screen.getByPlaceholderText('What did you do?'), 'Opened the salon')
    await user.click(screen.getByRole('button', { name: 'Add point' }))
    await user.type(screen.getByPlaceholderText('Another work'), 'Restocked shelves')
    await user.click(screen.getByRole('button', { name: 'Submit report' }))

    await waitFor(() => {
      expect(api.createReport).toHaveBeenCalledWith({
        date: today,
        reports: ['Opened the salon', 'Restocked shelves'],
        attachmentMode: 'none',
      })
    })
  })

  it('shows remove on previous rows and add only on the current final row', () => {
    render(<ReportForm onSaved={vi.fn()} onCancel={vi.fn()} />)
    const row = (number: number): HTMLElement =>
      screen.getByLabelText(`Point ${number}`).closest<HTMLElement>('.report-form__point')!
    const add = (number: number) => within(row(number)).queryByRole('button', { name: 'Add point' })
    const remove = (number: number) => within(row(number)).queryByRole('button', { name: `Remove point ${number}` })

    expect(add(1)?.classList.contains('report-form__point-control')).toBe(true)
    expect(remove(1)).toBeNull()
    fireEvent.click(add(1)!)
    expect(remove(1)?.classList.contains('report-form__point-control')).toBe(true)
    expect(add(1)).toBeNull()
    expect(remove(2)).toBeNull()
    expect(add(2)?.classList.contains('report-form__point-control')).toBe(true)

    fireEvent.click(add(2)!)
    expect(remove(1)).not.toBeNull()
    expect(remove(2)).not.toBeNull()
    expect(add(2)).toBeNull()
    expect(remove(3)).toBeNull()
    expect(add(3)).not.toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Remove point 1' }))
    expect(screen.getByLabelText('Point 1')).toBeTruthy()
    expect(screen.getByLabelText('Point 2')).toBeTruthy()
    expect(add(2)).not.toBeNull()
  })

  it('lets an agent find and use the named report controls', async () => {
    const agent = createAgent()
    render(<ReportForm onSaved={vi.fn()} onCancel={vi.fn()} />)
    const components = agent.snapshot().filter((entry) => !entry.offPage && entry.component !== 'more')
    const labels = components.map((entry) => entry.label)

    for (const label of ['Report date', 'Point 1', 'Add point', 'Cancel', 'Submit report']) {
      expect(labels).toContain(label)
    }

    const changed = await agent.act({
      steps: [
        { ref: 'Point 1', action: 'setValue', args: ['Opened the salon'] },
        { ref: 'Add point', action: 'press' },
      ],
    })
    expect(changed.ok, changed.error?.message).toBe(true)
    expect(screen.getByLabelText('Point 2')).toBeTruthy()
  })
})
