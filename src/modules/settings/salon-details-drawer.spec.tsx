import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { SalonSummary } from '@/api/session'
import { ApiError } from '@/api/session'
import { SalonDetailsDrawer } from './salon-details-drawer'

const api = vi.hoisted(() => ({ archiveSalon: vi.fn() }))
vi.mock('@/api/salons', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/api/salons')>()),
  archiveSalon: api.archiveSalon,
}))

afterEach(() => vi.clearAllMocks())

const allocated: SalonSummary = {
  id: 's1',
  name: 'Edappally',
  code: 'EDP',
  location: 'Kochi',
  managerId: 'm1',
  clusterId: 'c1',
  managerName: 'Anjali Krishnan',
  clusterName: 'Rahul Menon',
}

const empty: SalonSummary = {
  id: 's9',
  name: 'Thrissur Round',
  code: 'TSR',
  location: 'Thrissur',
  managerId: null,
  clusterId: null,
  managerName: null,
  clusterName: null,
}

describe('SalonDetailsDrawer', () => {
  it('shows the salon facts and both allocations', () => {
    render(<SalonDetailsDrawer salon={allocated} onClose={vi.fn()} />)
    const drawer = within(screen.getByRole('dialog'))

    expect(drawer.getByRole('heading', { name: 'Edappally' })).toBeTruthy()
    expect(drawer.getByText('EDP')).toBeTruthy()
    expect(drawer.getByText('Kochi')).toBeTruthy()
    expect(drawer.getByText('Anjali Krishnan')).toBeTruthy()
    expect(drawer.getByText('Rahul Menon')).toBeTruthy()
    expect(drawer.queryByText('Not allocated')).toBeNull()
  })

  it('counts staff of the salon in the Allocation container', () => {
    const person = (id: string, role: 'staff' | 'manager', salonId: string, active = true) => ({
      id, name: id, role, username: id, email: null, phone: null, active, salons: [{ id: salonId, name: salonId }],
    })
    const users = [person('a', 'staff', 's1'), person('b', 'staff', 's1', false), person('c', 'staff', 's2'), person('m1', 'manager', 's1')]
    const { rerender } = render(<SalonDetailsDrawer salon={allocated} users={users} onClose={vi.fn()} />)
    expect(within(screen.getByRole('region', { name: 'Allocation' })).getByText('2 (1 deactivated)')).toBeTruthy()

    rerender(<SalonDetailsDrawer salon={empty} users={users} onClose={vi.fn()} />)
    expect(within(screen.getByRole('region', { name: 'Allocation' })).getByText('No staff yet')).toBeTruthy()
  })

  it('marks a salon nobody is allocated to', () => {
    render(<SalonDetailsDrawer salon={empty} onClose={vi.fn()} />)
    const drawer = within(screen.getByRole('dialog'))

    expect(drawer.getByRole('heading', { name: 'Thrissur Round' })).toBeTruthy()
    // One under each of the two people.
    expect(drawer.getAllByText('Not allocated')).toHaveLength(2)
    expect(drawer.getByText(/Head office only — nobody is allocated yet/)).toBeTruthy()
  })

  it('explains that an allocated salon is reachable by head office and its managers', () => {
    render(<SalonDetailsDrawer salon={allocated} onClose={vi.fn()} />)
    const access = within(screen.getByRole('region', { name: 'Access' }))

    expect(access.getByText(/Head office and this salon/)).toBeTruthy()
  })

  it('groups the facts into titled containers', () => {
    render(<SalonDetailsDrawer salon={allocated} onClose={vi.fn()} />)

    expect(screen.getByRole('region', { name: 'Salon' })).toBeTruthy()
    expect(screen.getByRole('region', { name: 'Allocation' })).toBeTruthy()
    expect(screen.getByRole('region', { name: 'Access' })).toBeTruthy()
  })

  it('renders nothing inside an unopened drawer', () => {
    render(<SalonDetailsDrawer salon={null} onClose={vi.fn()} />)
    expect(screen.queryByRole('heading', { name: 'Edappally' })).toBeNull()
  })

  it('shows Edit and Delete in the footer', () => {
    render(<SalonDetailsDrawer salon={allocated} onClose={vi.fn()} />)
    const drawer = within(screen.getByRole('dialog'))

    expect(drawer.getByRole('button', { name: 'Edit' })).toBeTruthy()
    expect(drawer.getByRole('button', { name: 'Delete' })).toBeTruthy()
  })

  it('swaps into an edit form in the same drawer and back again', async () => {
    const user = userEvent.setup()
    render(<SalonDetailsDrawer salon={allocated} onClose={vi.fn()} />)

    await user.click(screen.getByRole('button', { name: 'Edit' }))
    expect(screen.getByRole('heading', { name: 'Edit salon' })).toBeTruthy()
    expect((screen.getByLabelText('Salon name') as HTMLInputElement).value).toBe('Edappally')
    expect(screen.getAllByRole('dialog')).toHaveLength(1)
    expect(screen.queryByRole('region', { name: 'Allocation' })).toBeNull()

    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.getByRole('heading', { name: 'Edappally' })).toBeTruthy()
    expect(screen.getByRole('region', { name: 'Allocation' })).toBeTruthy()
  })

  it('Delete asks first, then archives the salon and closes', async () => {
    api.archiveSalon.mockResolvedValue({ id: 's1', archived: true })
    const onClose = vi.fn()
    const onSalonArchived = vi.fn()
    const user = userEvent.setup()
    render(<SalonDetailsDrawer salon={allocated} onClose={onClose} onSalonArchived={onSalonArchived} />)

    await user.click(screen.getByRole('button', { name: 'Delete' }))
    const alert = within(await screen.findByRole('alertdialog', { name: 'Delete Edappally?' }))
    expect(alert.getByText(/records and history are kept/)).toBeTruthy()
    expect(api.archiveSalon).not.toHaveBeenCalled()

    await user.click(alert.getByRole('button', { name: 'Delete salon' }))
    expect(api.archiveSalon).toHaveBeenCalledWith('s1')
    expect(onClose).toHaveBeenCalled()
    expect(onSalonArchived).toHaveBeenCalledWith(allocated)
  })

  it('Cancel in the delete alert keeps the salon', async () => {
    const user = userEvent.setup()
    render(<SalonDetailsDrawer salon={allocated} onClose={vi.fn()} />)
    await user.click(screen.getByRole('button', { name: 'Delete' }))
    await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Cancel' }))
    expect(api.archiveSalon).not.toHaveBeenCalled()
  })

  it('shows a failed delete inside the alert', async () => {
    api.archiveSalon.mockRejectedValue(new ApiError('That salon no longer exists.', 404, 'NOT_FOUND'))
    const user = userEvent.setup()
    render(<SalonDetailsDrawer salon={allocated} onClose={vi.fn()} />)
    await user.click(screen.getByRole('button', { name: 'Delete' }))
    const alert = within(await screen.findByRole('alertdialog'))
    await user.click(alert.getByRole('button', { name: 'Delete salon' }))
    expect((await alert.findByRole('alert')).textContent).toBe('That salon no longer exists.')
  })
})
