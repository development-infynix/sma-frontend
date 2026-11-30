import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Alert } from './alert'

function setup(onConfirm: () => Promise<unknown>) {
  const onOpenChange = vi.fn()
  const user = userEvent.setup()
  render(
    <Alert
      open
      onOpenChange={onOpenChange}
      title="Delete Edappally?"
      description="Its records are kept."
      confirmLabel="Delete salon"
      onConfirm={onConfirm}
    />,
  )
  return { user, onOpenChange }
}

describe('Alert', () => {
  it('names the action and its consequence in an alert dialog', () => {
    setup(vi.fn())
    const dialog = screen.getByRole('alertdialog', { name: 'Delete Edappally?' })
    expect(dialog.textContent).toContain('Its records are kept.')
  })

  it('runs onConfirm and closes when it succeeds', async () => {
    const onConfirm = vi.fn().mockResolvedValue(undefined)
    const { user, onOpenChange } = setup(onConfirm)
    await user.click(screen.getByRole('button', { name: 'Delete salon' }))
    expect(onConfirm).toHaveBeenCalledOnce()
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  it('stays open and shows the error when onConfirm fails', async () => {
    const { user, onOpenChange } = setup(vi.fn().mockRejectedValue(new Error('That salon no longer exists.')))
    await user.click(screen.getByRole('button', { name: 'Delete salon' }))
    expect((await screen.findByRole('alert')).textContent).toBe('That salon no longer exists.')
    expect(onOpenChange).not.toHaveBeenCalledWith(false)
  })

  it('Cancel backs out without running the action', async () => {
    const onConfirm = vi.fn()
    const { user, onOpenChange } = setup(onConfirm)
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(onConfirm).not.toHaveBeenCalled()
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })
})
