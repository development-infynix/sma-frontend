import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { EmptyState } from './empty-state'

describe('EmptyState', () => {
  it('renders the no-reports illustration as decorative art', () => {
    const { container } = render(<EmptyState art="no-reports" message="No reports here" />)
    const illustration = container.querySelector('img.empty-state__art')

    expect(illustration).toBeTruthy()
    expect(illustration?.getAttribute('alt')).toBe('')
    expect(illustration?.getAttribute('src')).toContain('no-reports.svg')
  })
})
