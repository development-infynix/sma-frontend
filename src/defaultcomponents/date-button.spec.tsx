import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { DateButton } from './date-button'

describe('DateButton', () => {
  it('can clear an optional date filter to show all dates', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(
      <DateButton
        value="2026-12-05"
        onChange={onChange}
        max="2026-12-07"
        label="Reports date"
        allowAllDates
      />,
    )

    await user.click(screen.getByRole('button', { name: 'Reports date: 5 Dec 2026' }))
    expect(screen.queryByRole('button', { name: 'Reset' })).toBeNull()
    await user.click(screen.getByRole('button', { name: 'All dates' }))

    expect(onChange).toHaveBeenCalledWith(null)
  })
})
