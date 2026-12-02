import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import type { SalonSummary } from '@/api/session'
import { SalonsTable } from './salons-table'

const salons: SalonSummary[] = [
  { id: 's1', name: 'Edappally', code: 'EDP', location: 'Kochi', managerId: 'm1', clusterId: 'c1', managerName: 'Anjali Krishnan', clusterName: 'Rahul Menon' },
  { id: 's9', name: 'Thrissur Round', code: 'TSR', location: 'Thrissur', managerId: null, clusterId: null, managerName: null, clusterName: null },
]

const bodyRows = () => within(screen.getAllByRole('rowgroup')[1]!).getAllByRole('row')

describe('SalonsTable', () => {
  it('lists each salon with code, location, manager and cluster manager', () => {
    render(<SalonsTable salons={salons} />)
    const edappally = within(bodyRows()[0]!)
    expect(edappally.getByText('Edappally')).toBeTruthy()
    expect(edappally.getByText('EDP')).toBeTruthy()
    expect(edappally.getByText('Kochi')).toBeTruthy()
    expect(edappally.getByText('Anjali Krishnan')).toBeTruthy()
    expect(edappally.getByText('Rahul Menon')).toBeTruthy()
  })

  it('flags missing managers in words and counts them in the footer', () => {
    render(<SalonsTable salons={salons} />)
    expect(within(bodyRows()[1]!).getAllByText('Not allocated')).toHaveLength(2)
    const foot = within(screen.getAllByRole('rowgroup')[2]!)
    expect(foot.getByText('2 salons')).toBeTruthy()
    expect(foot.getByText('1 without a manager')).toBeTruthy()
  })

  it('BR-03 marks a deactivated manager, who keeps the salon', () => {
    const anjali = { id: 'm1', name: 'Anjali Krishnan', role: 'manager' as const, username: 'anjali', email: null, phone: null, active: false, salons: [{ id: 's1', name: 'Edappally' }] }
    render(<SalonsTable salons={salons} users={[anjali]} />)
    const row = within(bodyRows()[0]!)
    expect(row.getByText(/Anjali Krishnan/)).toBeTruthy()
    expect(row.getAllByText('Deactivated')).toHaveLength(1)
  })

  it('shows the hours in words, or that they are not set', () => {
    render(<SalonsTable salons={[{ ...salons[0]!, openTime: '09:30', closeTime: '20:00' }, { ...salons[1]!, openTime: '12:00' }, { ...salons[1]!, id: 's8' }]} />)
    expect(bodyRows()[0]!.textContent).toContain('9:30 am – 8:00 pm')
    expect(bodyRows()[1]!.textContent).toContain('12:00 pm – Not set')
    expect(within(bodyRows()[2]!).getByText('Not set')).toBeTruthy()
  })

  it('says so when there are no salons', () => {
    render(<SalonsTable salons={[]} />)
    expect(screen.getByText('No salons yet.')).toBeTruthy()
  })

  it('opens the salon details from a row click', async () => {
    const user = userEvent.setup()
    render(<SalonsTable salons={salons} />)

    await user.click(screen.getByText('Thrissur Round'))
    const drawer = within(screen.getByRole('dialog'))
    expect(drawer.getByRole('heading', { name: 'Thrissur Round' })).toBeTruthy()
    expect(drawer.getByText('TSR')).toBeTruthy()
    expect(drawer.getByText('Thrissur')).toBeTruthy()
    // Both allocations are empty, so both show as not allocated.
    expect(drawer.getAllByText('Not allocated')).toHaveLength(2)
  })

  it('opens the details from the keyboard via the name button', async () => {
    const user = userEvent.setup()
    render(<SalonsTable salons={salons} />)

    await user.click(screen.getByRole('button', { name: 'Edappally' }))
    const drawer = within(screen.getByRole('dialog'))
    expect(drawer.getByText('Anjali Krishnan')).toBeTruthy()
    expect(drawer.getByText('Rahul Menon')).toBeTruthy()
  })
})
