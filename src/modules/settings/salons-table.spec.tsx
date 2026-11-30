import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { SalonSummary } from '@/api/session'
import { SalonsTable } from './salons-table'

const salons: SalonSummary[] = [
  { id: 's1', name: 'Edappally', code: 'EDP', location: 'Kochi', managerName: 'Anjali Krishnan', clusterName: 'Rahul Menon' },
  { id: 's9', name: 'Thrissur Round', code: 'TSR', location: 'Thrissur', managerName: null, clusterName: null },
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

  it('says so when there are no salons', () => {
    render(<SalonsTable salons={[]} />)
    expect(screen.getByText('No salons yet.')).toBeTruthy()
  })
})
