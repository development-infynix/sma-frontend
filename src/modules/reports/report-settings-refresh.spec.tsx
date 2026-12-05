import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { ReportSettings } from '@/api/reports'
import { ReportSettingsDrawer } from './report-settings-drawer'

const settings: ReportSettings = {
  approvalsEnabled: true,
  dueTime: null,
  disableLateSubmission: false,
  chainStaff: 'manager,cluster,admin',
  chainManager: 'cluster,admin',
  chainCluster: 'admin',
  chains: {
    staff: 'manager,cluster,admin',
    manager: 'cluster,admin',
    cluster: 'admin',
  },
  daysOff: [],
  today: '2026-12-05',
  todayIsOffDay: false,
  submittedToday: false,
  editWindowMinutes: 15,
}

describe('ReportSettingsDrawer refresh', () => {
  it('updates the off-day selection when fresh settings arrive while open', () => {
    const onOpenChange = () => {}
    const onSaved = () => {}
    const view = render(
      <ReportSettingsDrawer
        open
        settings={settings}
        onOpenChange={onOpenChange}
        onSaved={onSaved}
      />,
    )

    const sunday = screen.getByRole('checkbox', { name: 'Sunday' })
    expect(sunday.getAttribute('aria-checked')).not.toBe('true')

    view.rerender(
      <ReportSettingsDrawer
        open
        settings={{ ...settings, daysOff: [0] }}
        onOpenChange={onOpenChange}
        onSaved={onSaved}
      />,
    )

    expect(screen.getByRole('checkbox', { name: 'Sunday' }).getAttribute('aria-checked')).toBe('true')
  })
})
