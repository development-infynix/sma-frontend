import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '@/api/session'
import { ChangePasswordDrawer } from './change-password-drawer'

const api = vi.hoisted(() => ({ changeOwnPassword: vi.fn() }))
vi.mock('@/api/session', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/api/session')>()),
  ...api,
}))
afterEach(() => vi.clearAllMocks())

async function fill(current: string, next: string, again = next) {
  const user = userEvent.setup()
  const onOpenChange = vi.fn()
  render(<ChangePasswordDrawer open onOpenChange={onOpenChange} />)
  await user.type(screen.getByLabelText('Current password'), current)
  await user.type(screen.getByLabelText('New password'), next)
  await user.type(screen.getByLabelText('Repeat new password'), again)
  await user.click(screen.getByRole('button', { name: 'Change password' }))
  return { user, onOpenChange }
}

describe('Change password', () => {
  it('sends both passwords, says it is done and closes', async () => {
    api.changeOwnPassword.mockResolvedValue({ ok: true })
    const { user, onOpenChange } = await fill('Old@1234', 'Brand@New1')
    expect(api.changeOwnPassword).toHaveBeenCalledWith('Old@1234', 'Brand@New1')
    expect((await screen.findByRole('status')).textContent).toContain('Password changed')
    await user.click(screen.getByRole('button', { name: 'Done' }))
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  it.each([
    ['weak', 'weak', 'does not meet every rule'],
    ['Brand@New1', 'Brand@New2', 'do not match'],
  ])('refuses %s / %s before sending', async (next, again, message) => {
    await fill('Old@1234', next, again)
    expect(screen.getByRole('alert').textContent).toContain(message)
    expect(api.changeOwnPassword).not.toHaveBeenCalled()
  })

  it('shows a wrong current password and stays open', async () => {
    api.changeOwnPassword.mockRejectedValue(new ApiError('That is not your current password.', 400))
    const { onOpenChange } = await fill('Bad@1234', 'Brand@New1')
    await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('That is not your current password.'))
    expect(onOpenChange).not.toHaveBeenCalled()
  })
})
