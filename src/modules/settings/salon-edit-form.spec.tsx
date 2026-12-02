import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '@/api/session'
import type { SalonSummary } from '@/api/session'
import type { UserRow } from '@/api/users'
import { SalonEditForm } from './salon-edit-form'

const api = vi.hoisted(() => ({ updateSalon: vi.fn() }))
vi.mock('@/api/salons', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/api/salons')>()),
  updateSalon: api.updateSalon,
}))

afterEach(() => vi.clearAllMocks())

const users: UserRow[] = [
  { id: 'c1', name: 'Rahul Menon', role: 'cluster', username: 'rahul', email: null, phone: null, active: true, salons: [] },
  { id: 'c2', name: 'Divya Nair', role: 'cluster', username: 'divya', email: null, phone: null, active: true, salons: [] },
  // The salon's own manager, who already runs it.
  { id: 'm1', name: 'Anjali Krishnan', role: 'manager', username: 'anjali', email: null, phone: null, active: true, salons: [{ id: 's1', name: 'Edappally' }] },
  // Free to take a salon.
  { id: 'm6', name: 'Sneha Varghese', role: 'manager', username: 'sneha', email: null, phone: null, active: true, salons: [] },
  // Runs a different salon: choosing them moves them.
  { id: 'm2', name: 'Fathima Rasheed', role: 'manager', username: 'fathima', email: null, phone: null, active: true, salons: [{ id: 's2', name: 'Kakkanad' }] },
]

const salon: SalonSummary = {
  id: 's1',
  name: 'Edappally',
  code: 'EDP',
  location: 'Kochi',
  managerId: 'm1',
  clusterId: 'c1',
  managerName: 'Anjali Krishnan',
  clusterName: 'Rahul Menon',
}

function setup() {
  const onSaved = vi.fn()
  const onCancel = vi.fn()
  const user = userEvent.setup()
  render(<SalonEditForm salon={salon} users={users} onCancel={onCancel} onSaved={onSaved} />)
  return { user, onSaved, onCancel }
}

describe('SalonEditForm', () => {
  it('starts from the salon’s current details and allocations', () => {
    setup()

    expect((screen.getByLabelText('Salon name') as HTMLInputElement).value).toBe('Edappally')
    expect((screen.getByLabelText('Code') as HTMLInputElement).value).toBe('EDP')
    expect((screen.getByLabelText('Location') as HTMLInputElement).value).toBe('Kochi')
    expect(screen.getByLabelText('Salon manager (optional)').textContent).toContain(
      'Anjali Krishnan',
    )
    expect(screen.getByLabelText('Cluster manager (optional)').textContent).toContain('Rahul Menon')
  })

  it('saves the edits and reports the updated salon', async () => {
    const updated = { ...salon, name: 'Edappally Main', managerId: 'm6', managerName: 'Sneha Varghese' }
    api.updateSalon.mockResolvedValue(updated)
    const { user, onSaved } = setup()

    const name = screen.getByLabelText('Salon name')
    await user.clear(name)
    await user.type(name, 'Edappally Main')
    await user.click(screen.getByLabelText('Salon manager (optional)'))
    await user.click(screen.getByRole('option', { name: 'Sneha Varghese' }))
    await user.click(screen.getByRole('button', { name: 'Save changes' }))

    expect(api.updateSalon).toHaveBeenCalledWith('s1', { name: 'Edappally Main', managerId: 'm6' })
    expect(onSaved).toHaveBeenCalledWith(updated)
  })

  it('sends only what changed, so an old form cannot move the manager back', async () => {
    api.updateSalon.mockResolvedValue({ ...salon, name: 'Edappally Main' })
    const { user } = setup()

    const name = screen.getByLabelText('Salon name')
    await user.clear(name)
    await user.type(name, 'Edappally Main')
    await user.click(screen.getByRole('button', { name: 'Save changes' }))

    expect(api.updateSalon).toHaveBeenCalledWith('s1', { name: 'Edappally Main' })
  })

  it('BR-03 keeps a deactivated current manager selected, and offers no other deactivated one', async () => {
    const user = userEvent.setup()
    const withInactive = users.map((u) => (u.id === 'm1' || u.id === 'm6' ? { ...u, active: false } : u))
    render(<SalonEditForm salon={salon} users={withInactive} onCancel={vi.fn()} onSaved={vi.fn()} />)

    const select = screen.getByLabelText('Salon manager (optional)')
    expect(select.textContent).toContain('Anjali Krishnan (deactivated)')
    await user.click(select)
    expect(screen.queryByRole('option', { name: /Sneha Varghese/ })).toBeNull()
  })

  it('sends only the opening hour that changed, and null when cleared', async () => {
    api.updateSalon.mockResolvedValue(salon)
    const user = userEvent.setup()
    const open = { ...salon, openTime: '09:30', closeTime: '20:00' }
    render(<SalonEditForm salon={open} users={users} onCancel={vi.fn()} onSaved={vi.fn()} />)
    fireEvent.change(screen.getByLabelText('Closing time (optional)'), { target: { value: '21:00' } })
    await user.click(screen.getByRole('button', { name: 'Save changes' }))
    expect(api.updateSalon).toHaveBeenLastCalledWith('s1', { closeTime: '21:00' })

    fireEvent.change(screen.getByLabelText('Closing time (optional)'), { target: { value: '' } })
    await user.click(screen.getByRole('button', { name: 'Save changes' }))
    expect(api.updateSalon).toHaveBeenLastCalledWith('s1', { closeTime: null })
  })

  it('frees the allocations when both are set back to Unassigned', async () => {
    api.updateSalon.mockResolvedValue({ ...salon, managerId: null, clusterId: null, managerName: null, clusterName: null })
    const { user } = setup()

    await user.click(screen.getByLabelText('Salon manager (optional)'))
    await user.click(screen.getByRole('option', { name: 'Unassigned' }))
    await user.click(screen.getByLabelText('Cluster manager (optional)'))
    await user.click(screen.getByRole('option', { name: 'Unassigned' }))
    await user.click(screen.getByRole('button', { name: 'Save changes' }))

    expect(api.updateSalon).toHaveBeenCalledWith(
      's1',
      expect.objectContaining({ managerId: null, clusterId: null }),
    )
  })

  it('offers every active manager, naming the other salon they run', async () => {
    const { user } = setup()
    await user.click(screen.getByLabelText('Salon manager (optional)'))

    expect(screen.getByRole('option', { name: 'Anjali Krishnan' })).toBeTruthy()
    expect(screen.getByRole('option', { name: 'Sneha Varghese' })).toBeTruthy()
    expect(screen.getByRole('option', { name: 'Fathima Rasheed (runs Kakkanad)' })).toBeTruthy()
  })

  it('BR-02 warns before moving a manager off another salon', async () => {
    api.updateSalon.mockResolvedValue({ ...salon, managerId: 'm2' })
    const { user } = setup()
    expect(screen.queryByText(/without a salon manager/)).toBeNull()

    await user.click(screen.getByLabelText('Salon manager (optional)'))
    await user.click(screen.getByRole('option', { name: 'Fathima Rasheed (runs Kakkanad)' }))
    expect(screen.getByText(/leaves Kakkanad without a salon manager/)).toBeTruthy()

    await user.click(screen.getByRole('button', { name: 'Save changes' }))
    expect(api.updateSalon).toHaveBeenCalledWith('s1', expect.objectContaining({ managerId: 'm2' }))
  })

  it('shows a taken code under the code field', async () => {
    api.updateSalon.mockRejectedValue(
      new ApiError('That code is already used by another salon.', 409, 'CONFLICT', { field: 'code' }),
    )
    const { user, onSaved } = setup()

    await user.click(screen.getByRole('button', { name: 'Save changes' }))

    expect(await screen.findByText('That code is already used by another salon.')).toBeTruthy()
    expect(onSaved).not.toHaveBeenCalled()
  })

  it('shows a manager conflict under the dropdowns', async () => {
    api.updateSalon.mockRejectedValue(
      new ApiError(
        'That manager was just given another salon. Try again.',
        409,
        'CONFLICT',
        { field: 'managerId' },
      ),
    )
    const { user } = setup()

    await user.click(screen.getByRole('button', { name: 'Save changes' }))

    expect(await screen.findByText(/was just given another salon/)).toBeTruthy()
  })

  it('shows the server message for a validation failure', async () => {
    api.updateSalon.mockRejectedValue(
      new ApiError('Enter a salon name.', 400, 'VALIDATION', { message: ['Enter a salon name.'] }),
    )
    const { user } = setup()

    await user.click(screen.getByRole('button', { name: 'Save changes' }))

    expect((await screen.findByRole('alert')).textContent).toContain('Enter a salon name.')
  })

  it('goes back without saving from Cancel', async () => {
    const { user, onCancel } = setup()
    await user.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(onCancel).toHaveBeenCalled()
    expect(api.updateSalon).not.toHaveBeenCalled()
  })
})
