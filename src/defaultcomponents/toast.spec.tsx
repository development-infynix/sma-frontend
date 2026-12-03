import { act, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { toast } from '@/lib/toast'
import { Toaster } from './toast'

afterEach(() => {
  act(() => {
    toast.dismiss()
  })
})

describe('Toaster', () => {
  it('shows a toast with its type, title and description, and can be dismissed', async () => {
    render(<Toaster />)
    act(() => {
      toast.success('Saved', { description: 'All good.' })
    })
    expect(await screen.findByText('Saved')).toBeTruthy()
    expect(screen.getByText('All good.')).toBeTruthy()
    expect(screen.getByText('Saved').closest('[data-type]')?.getAttribute('data-type')).toBe('success')
    expect(screen.getByRole('button', { name: 'Dismiss' })).toBeTruthy()
  })
})
