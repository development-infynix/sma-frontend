import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ApiError } from '@/api/session'
import { ErrorPage } from './error-page'

vi.mock('@tanstack/react-router', () => ({ useRouter: () => ({ invalidate: vi.fn() }) }))
const props = (error: unknown) => ({ error, reset: vi.fn() }) as unknown as Parameters<typeof ErrorPage>[0]

describe('ErrorPage', () => {
  it.each([0, 502])('says the server cannot be reached for status %i', (status) => {
    render(<ErrorPage {...props(new ApiError('down', status))} />)
    expect(screen.getByRole('heading', { name: "Can't reach the server" })).toBeTruthy()
    expect(screen.getByRole('button', { name: /Try again/ })).toBeTruthy()
  })

  it('shows other errors plainly', () => {
    render(<ErrorPage {...props(new Error('That salon no longer exists.'))} />)
    expect(screen.getByRole('heading', { name: 'Something went wrong' })).toBeTruthy()
    expect(screen.getByText('That salon no longer exists.')).toBeTruthy()
  })
})
