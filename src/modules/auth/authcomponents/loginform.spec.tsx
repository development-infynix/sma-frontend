import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createAgent } from '@ui-sdk/react/agent'
import { describe, expect, it, vi } from 'vitest'
import { ThemeToggle } from '@/defaultcomponents/theme-toggle'
import { LoginForm } from './loginform'

describe('LoginForm', () => {
  it('lets an agent find and use every sign-in control without exposing secrets', async () => {
    const onLogin = vi.fn().mockResolvedValue(undefined)
    const agent = createAgent()
    render(
      <>
        <ThemeToggle />
        <LoginForm onLogin={onLogin} />
      </>,
    )

    const components = agent
      .snapshot()
      .filter((entry) => !entry.offPage && entry.component !== 'more')
    for (const entry of components) {
      expect(entry.label, `${entry.component} ${entry.ref} has no name`).toBeTruthy()
    }

    const labels = components.map((entry) => entry.label)
    for (const label of [
      'Username',
      'Password',
      'Sign in',
      'Switch to dark theme',
    ]) {
      expect(labels).toContain(label)
    }

    const result = await agent.act({
      steps: [
        { ref: 'Username', action: 'setValue', args: ['anjali'] },
        { ref: 'Password', action: 'setValue', args: ['Anjali@1234'] },
        { ref: 'Sign in', action: 'press', args: [] },
      ],
    })
    expect(result.ok, result.error?.message).toBe(true)
    await waitFor(() =>
      expect(onLogin).toHaveBeenCalledWith({
        username: 'anjali',
        password: 'Anjali@1234',
      }),
    )

    const passwordEntry = agent
      .snapshot()
      .find((entry) => entry.label === 'Password')
    expect(passwordEntry).toHaveProperty('visible', '[redacted]')
  })

  it('shows no demo account shortcuts', () => {
    render(<LoginForm onLogin={vi.fn()} />)
    expect(screen.queryByRole('button', { name: /demo/i })).toBeNull()
  })

  it('renders API errors inline', async () => {
    const user = userEvent.setup()
    const onLogin = vi.fn().mockRejectedValue(new Error('Account is disabled.'))
    render(<LoginForm onLogin={onLogin} />)

    await user.type(screen.getByLabelText('Username'), 'anjali')
    await user.type(screen.getByLabelText('Password'), 'Anjali@1234')

    await user.click(screen.getByRole('button', { name: 'Sign in' }))
    expect((await screen.findByRole('alert')).textContent).toContain(
      'Account is disabled.',
    )
  })

  it('does not submit when required credentials are empty', async () => {
    const user = userEvent.setup()
    const onLogin = vi.fn().mockResolvedValue(undefined)
    render(<LoginForm onLogin={onLogin} />)

    await user.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(onLogin).not.toHaveBeenCalled()
    expect(
      (screen.getByLabelText('Username') as HTMLInputElement).validity.valid,
    ).toBe(false)
  })
})
