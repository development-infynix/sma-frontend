import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { createAgent } from '@ui-sdk/react/agent'
import type { SalonSummary } from '@/api/session'
import { SalonFilter } from './salon-filter'

const agent = createAgent()

const salons: SalonSummary[] = [
  { id: 's1', name: 'Edappally', code: 'EDP', location: 'Kochi', managerId: null, clusterId: null, managerName: null, clusterName: null },
  { id: 's2', name: 'Kakkanad', code: 'KAK', location: 'Kochi', managerId: null, clusterId: null, managerName: null, clusterName: null },
]

describe('SalonFilter', () => {
  it('shows checklist-style salon options and selects one', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<SalonFilter salons={salons} selected={null} onChange={onChange} />)

    const trigger = screen.getByRole('button', { name: 'Salons' })
    expect(trigger.textContent).toBe('')
    expect(trigger.classList.contains('settings-tabs__action--icon')).toBe(true)
    expect(trigger.classList.contains('checklists-filter')).toBe(false)
    await user.click(trigger)

    expect(screen.getByRole('button', { name: 'All salons' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Kakkanad' })).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Kakkanad' }))
    expect(onChange).toHaveBeenCalledWith('s2')
  })

  it('lets an agent select a salon', async () => {
    const onChange = vi.fn()
    render(<SalonFilter salons={salons} selected={null} onChange={onChange} />)

    const result = await agent.act({
      steps: [
        { ref: 'Salons', action: 'setOpen', args: [true] },
        { ref: 'Kakkanad', action: 'press' },
      ],
    })

    expect(result.ok, result.error?.message).toBe(true)
    expect(onChange).toHaveBeenCalledWith('s2')
  })
})
