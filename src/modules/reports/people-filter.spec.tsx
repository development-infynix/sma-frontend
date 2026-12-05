import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createAgent } from '@ui-sdk/react/agent'
import { PeopleFilter } from './people-filter'

const api = vi.hoisted(() => ({ listReportPeople: vi.fn() }))
vi.mock('@/api/reports', () => api)
const agent = createAgent()

describe('PeopleFilter', () => {
  beforeEach(() => {
    api.listReportPeople.mockResolvedValue([])
  })

  it('shows the people icon on the people filter', () => {
    render(<PeopleFilter selected={null} onChange={vi.fn()} />)
    const button = screen.getByRole('button', { name: 'People' })

    expect(button.querySelector('svg[aria-hidden="true"]')).toBeTruthy()
    expect(button.textContent).toBe('')
  })

  it('keeps search in the dropdown header above people options', async () => {
    const user = userEvent.setup()
    render(<PeopleFilter selected={null} onChange={vi.fn()} />)

    await user.click(screen.getByRole('button', { name: 'People' }))

    const search = screen.getByRole('textbox', { name: 'Search people' })
    expect(search.closest('.reports-filter__header')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Everyone' })).toBeTruthy()
  })

  it('lets an agent search and clear the people filter', async () => {
    const onChange = vi.fn()
    render(<PeopleFilter selected="p1" selectedName="Asha" onChange={onChange} />)

    const result = await agent.act({
      steps: [
        { ref: 'People: Asha', action: 'setOpen', args: [true] },
        { ref: 'Search people', action: 'setValue', args: ['Asha'] },
        { ref: 'Everyone', action: 'press' },
      ],
    })

    expect(result.ok, result.error?.message).toBe(true)
    expect(onChange).toHaveBeenCalledWith(null)
  })
})
