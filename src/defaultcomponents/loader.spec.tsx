import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Loader } from './loader'

describe('Loader', () => {
  it('announces loading to screen readers and draws the decorative bars', () => {
    const { container } = render(<Loader label="Loading users…" />)
    expect(screen.getByRole('status').textContent).toBe('Loading users…')
    expect(container.querySelector('.jimu-primary-loading')?.getAttribute('aria-hidden')).toBe('true')
  })

  it('fills the content area when asked', () => {
    render(<Loader fill />)
    expect(screen.getByRole('status').className).toContain('loader--fill')
  })
})
