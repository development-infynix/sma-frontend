import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createAgent } from '@ui-sdk/react/agent'
import { describe, expect, it, vi } from 'vitest'
import type { ReportSettings } from '@/api/reports'
import { weekdayInKolkata } from '@/lib/dates'
import { ReportSettingsDrawer } from './report-settings-drawer'

const api = vi.hoisted(() => ({ saveReportSettings: vi.fn() }))
vi.mock('@/api/reports', () => api)
vi.mock('@/lib/toast', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

const agent = createAgent()

const settings: ReportSettings = {
  approvalsEnabled: true,
  dueTime: null,
  disableLateSubmission: false,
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

const weekdayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

describe('ReportSettingsDrawer', () => {
  it('disables the current weekday and explains why on hover', async () => {
    const user = userEvent.setup()
    const todayName = weekdayNames[weekdayInKolkata()] ?? 'Sunday'

    render(
      <ReportSettingsDrawer
        open
        settings={settings}
        onOpenChange={vi.fn()}
        onSaved={vi.fn()}
      />,
    )

    expect(screen.getByRole('checkbox', { name: `${todayName} (today)` }).hasAttribute('disabled')).toBe(true)
    await user.hover(screen.getByText(`${todayName} (today)`))
    expect((await screen.findByRole('tooltip')).textContent).toBe('Today cannot be an off day.')
  })

  it('saves the Approvals switch with its helper text', async () => {
    const user = userEvent.setup()
    api.saveReportSettings.mockResolvedValue({ ...settings, approvalsEnabled: false, disableLateSubmission: true })
    const onSaved = vi.fn()

    const { container } = render(
      <ReportSettingsDrawer
        open
        settings={settings}
        onOpenChange={vi.fn()}
        onSaved={onSaved}
      />,
    )

    const toggle = screen.getByRole('switch', { name: 'Approvals' })
    const lateToggle = screen.getByRole('switch', { name: 'Disable late submission' })
    expect(lateToggle.getAttribute('aria-checked')).toBe('false')
    expect(screen.getByText('When enabled, new reports are blocked after the due time.')).toBeTruthy()
    const sections = [...container.querySelectorAll('.report-settings__body > section')]
    const firstSectionLabels = sections.slice(0, 3).map((section) =>
      section.querySelector('h3')?.textContent
        ?? section.querySelector('[data-slot="field-label"]')?.textContent,
    )
    expect(firstSectionLabels).toEqual(['Schedule', 'Days off', 'Approvals'])
    expect(screen.getByText('Approval chains run upward in order. Changes apply to reports filed from now on.')).toBeTruthy()
    await user.click(toggle)
    await user.click(lateToggle)
    expect(toggle.getAttribute('aria-checked')).toBe('false')
    for (const section of ['Staff reports', 'Salon manager reports', 'Cluster manager reports']) {
      expect(screen.getByRole('region', { name: section }).hasAttribute('data-disabled')).toBe(true)
    }
    expect(screen.getByRole('radio', { name: /Salon manager/ }).getAttribute('aria-disabled')).toBe('true')
    await user.click(screen.getByRole('button', { name: 'Save settings' }))

    expect(api.saveReportSettings).toHaveBeenCalledWith(expect.objectContaining({
      approvalsEnabled: false,
      disableLateSubmission: true,
    }))
    expect(onSaved).toHaveBeenCalledWith(expect.objectContaining({
      approvalsEnabled: false,
      disableLateSubmission: true,
    }))
  })

  it('exposes Approvals to ui-sdk agents', async () => {
    render(
      <ReportSettingsDrawer
        open
        settings={settings}
        onOpenChange={vi.fn()}
        onSaved={vi.fn()}
      />,
    )

    const controls = agent.snapshot()
    expect(controls.map((control) => control.label)).toEqual(expect.arrayContaining(['Approvals', 'Disable late submission']))
    const result = await agent.act({
      steps: [
        { ref: 'Approvals', action: 'setChecked', args: [false] },
        { ref: 'Disable late submission', action: 'setChecked', args: [true] },
      ],
    })

    expect(result.ok).toBe(true)
    expect(screen.getByRole('switch', { name: 'Approvals' }).getAttribute('aria-checked')).toBe('false')
    expect(screen.getByRole('switch', { name: 'Disable late submission' }).getAttribute('aria-checked')).toBe('true')
  })
})
