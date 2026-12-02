import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '@/api/session'
import type { UserRow } from '@/api/users'
import { CreateSalonDrawer } from './create-salon-drawer'

const api = vi.hoisted(() => ({ createSalon: vi.fn() }))
vi.mock('@/api/salons', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/api/salons')>()),
  createSalon: api.createSalon,
}))

afterEach(() => vi.clearAllMocks())

const users: UserRow[] = [
  { id: 'u_admin', name: 'Head Office Admin', role: 'admin', username: 'admin', email: null, phone: null, active: true, salons: [] },
  { id: 'c1', name: 'Rahul Menon', role: 'cluster', username: 'rahul', email: null, phone: null, active: true, salons: [{ id: 's1', name: 'Edappally' }] },
  { id: 'c2', name: 'Divya Nair', role: 'cluster', username: 'divya', email: null, phone: null, active: false, salons: [] },
  // Free to take a salon.
  { id: 'm6', name: 'Sneha Varghese', role: 'manager', username: 'sneha', email: null, phone: null, active: true, salons: [] },
  // Already runs one: choosing them moves them.
  { id: 'm1', name: 'Anjali Krishnan', role: 'manager', username: 'anjali', email: null, phone: null, active: true, salons: [{ id: 's1', name: 'Edappally' }] },
  { id: 'm9', name: 'Disabled Manager', role: 'manager', username: 'dm', email: null, phone: null, active: false, salons: [] },
]

function setup() {
  const onCreated = vi.fn()
  const user = userEvent.setup({ delay: null })
  render(<CreateSalonDrawer open users={users} onOpenChange={vi.fn()} onCreated={onCreated} />)
  return { user, onCreated }
}

async function fill(user: ReturnType<typeof userEvent.setup>, code = 'alv') {
  await user.type(screen.getByLabelText('Salon name'), 'Aluva')
  await user.type(screen.getByLabelText('Code'), code)
  await user.type(screen.getByLabelText('Location'), 'Kochi')
}

const created = {
  id: 's9',
  name: 'Aluva',
  code: 'ALV',
  location: 'Kochi',
  managerId: null,
  clusterId: null,
  managerName: null,
  clusterName: null,
}

describe('CreateSalonDrawer', () => {
  it('creates a salon with the entered details (code upper-cased) and no allocation by default', async () => {
    api.createSalon.mockResolvedValue(created)
    const { user, onCreated } = setup()

    await fill(user)
    expect(screen.getAllByText('Unassigned')).toHaveLength(2)
    await user.click(screen.getByRole('button', { name: 'Create salon' }))

    expect(api.createSalon).toHaveBeenCalledWith({
      name: 'Aluva',
      code: 'ALV',
      location: 'Kochi',
      managerId: undefined,
      clusterId: undefined,
      openTime: undefined,
      closeTime: undefined,
    })
    expect(onCreated).toHaveBeenCalledWith(created)
  })

  it('BR-02 offers active managers and warns before moving one off another salon', async () => {
    const { user } = setup()
    await user.click(screen.getByLabelText('Salon manager (optional)'))

    expect(screen.getByRole('option', { name: 'Sneha Varghese' })).toBeTruthy()
    expect(screen.queryByRole('option', { name: 'Disabled Manager' })).toBeNull()
    await user.click(screen.getByRole('option', { name: 'Anjali Krishnan (runs Edappally)' }))
    expect(screen.getByText(/leaves Edappally without a salon manager/)).toBeTruthy()
  })

  it('assigns the chosen manager and cluster manager', async () => {
    api.createSalon.mockResolvedValue({
      ...created,
      managerId: 'm6',
      clusterId: 'c1',
      managerName: 'Sneha Varghese',
      clusterName: 'Rahul Menon',
    })
    const { user, onCreated } = setup()

    await fill(user)
    await user.click(screen.getByLabelText('Salon manager (optional)'))
    await user.click(screen.getByRole('option', { name: 'Sneha Varghese' }))
    await user.click(screen.getByLabelText('Cluster manager (optional)'))
    await user.click(screen.getByRole('option', { name: 'Rahul Menon' }))
    await user.click(screen.getByRole('button', { name: 'Create salon' }))

    expect(api.createSalon).toHaveBeenCalledWith({
      name: 'Aluva',
      code: 'ALV',
      location: 'Kochi',
      managerId: 'm6',
      clusterId: 'c1',
    })
    expect(onCreated).toHaveBeenCalledWith(
      expect.objectContaining({ managerName: 'Sneha Varghese', clusterName: 'Rahul Menon' }),
    )
  })

  it('sends the opening hours, and refuses closing before opening', async () => {
    api.createSalon.mockResolvedValue(created)
    const { user } = setup()
    await fill(user)
    fireEvent.change(screen.getByLabelText('Opening time (optional)'), { target: { value: '10:00' } })
    fireEvent.change(screen.getByLabelText('Closing time (optional)'), { target: { value: '09:00' } })
    await user.click(screen.getByRole('button', { name: 'Create salon' }))
    expect(screen.getByRole('alert').textContent).toContain('after opening time')
    expect(api.createSalon).not.toHaveBeenCalled()

    fireEvent.change(screen.getByLabelText('Closing time (optional)'), { target: { value: '20:30' } })
    await user.click(screen.getByRole('button', { name: 'Create salon' }))
    expect(api.createSalon).toHaveBeenCalledWith(
      expect.objectContaining({ openTime: '10:00', closeTime: '20:30' }),
    )
  })

  it('can go back to unassigned after choosing someone', async () => {
    api.createSalon.mockResolvedValue(created)
    const { user } = setup()

    await fill(user)
    await user.click(screen.getByLabelText('Salon manager (optional)'))
    await user.click(screen.getByRole('option', { name: 'Sneha Varghese' }))
    await user.click(screen.getByLabelText('Salon manager (optional)'))
    await user.click(screen.getByRole('option', { name: 'Unassigned' }))
    await user.click(screen.getByRole('button', { name: 'Create salon' }))

    expect(api.createSalon).toHaveBeenCalledWith(expect.objectContaining({ managerId: undefined }))
  })

  it('shows a taken code next to the code field', async () => {
    api.createSalon.mockRejectedValue(
      new ApiError('That code is already used by another salon.', 409, 'CONFLICT', { field: 'code' }),
    )
    const { user, onCreated } = setup()

    await fill(user)
    await user.click(screen.getByRole('button', { name: 'Create salon' }))

    expect(await screen.findByText('That code is already used by another salon.')).toBeTruthy()
    expect(onCreated).not.toHaveBeenCalled()
  })

  it('shows a manager who already runs a salon under the dropdowns', async () => {
    api.createSalon.mockRejectedValue(
      new ApiError(
        'That manager was just given another salon. Try again.',
        409,
        'CONFLICT',
        { field: 'managerId' },
      ),
    )
    const { user, onCreated } = setup()

    await fill(user)
    await user.click(screen.getByRole('button', { name: 'Create salon' }))

    expect(await screen.findByText(/was just given another salon/)).toBeTruthy()
    expect(onCreated).not.toHaveBeenCalled()
  })

  it('keeps required fields required', () => {
    setup()
    expect(screen.getByLabelText('Salon name').hasAttribute('required')).toBe(true)
    expect(screen.getByLabelText('Code').hasAttribute('required')).toBe(true)
    expect(screen.getByLabelText('Location').hasAttribute('required')).toBe(true)
  })

  it('shows the server message when creation fails for another reason', async () => {
    api.createSalon.mockRejectedValue(
      new ApiError('Enter a salon name.', 400, 'VALIDATION', { message: ['Enter a salon name.'] }),
    )
    const { user } = setup()

    await fill(user)
    await user.click(screen.getByRole('button', { name: 'Create salon' }))

    expect((await screen.findByRole('alert')).textContent).toContain('Enter a salon name.')
  })
})
