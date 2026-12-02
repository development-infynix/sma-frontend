import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '@/api/session'
import { CreateUserDrawer } from './create-user-drawer'

const api = vi.hoisted(() => ({ createUser: vi.fn() }))
vi.mock('@/api/users', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/api/users')>()),
  createUser: api.createUser,
}))

afterEach(() => vi.clearAllMocks())

function setup() {
  const onCreated = vi.fn()
  const user = userEvent.setup()
  render(<CreateUserDrawer open onOpenChange={vi.fn()} onCreated={onCreated} />)
  return { user, onCreated }
}

async function fill(user: ReturnType<typeof userEvent.setup>, password = 'Priya@1234') {
  await user.type(screen.getByLabelText('Full name'), 'Priya Thomas')
  await user.type(screen.getByLabelText('Username'), 'Priya')
  await user.type(screen.getByLabelText('Email (optional)'), 'priya@example.com')
  await user.type(screen.getByLabelText('Phone (optional)'), '98950 30001')
  await user.type(screen.getByLabelText('Password'), password)
}

describe('CreateUserDrawer', () => {
  it('creates a user with the entered details (username lower-cased) and reports it', async () => {
    const created = { id: 'x', name: 'Priya Thomas', role: 'cluster', username: 'priya', email: 'priya@example.com',
      phone: '98950 30001', active: true, salons: [] }
    api.createUser.mockResolvedValue(created)
    const { user, onCreated } = setup()

    await fill(user)
    await user.click(screen.getByRole('radio', { name: /Cluster manager/ }))
    await user.click(screen.getByRole('button', { name: 'Create user' }))

    expect(api.createUser).toHaveBeenCalledWith({
      name: 'Priya Thomas', role: 'cluster', username: 'priya', email: 'priya@example.com',
      phone: '98950 30001', password: 'Priya@1234',
    })
    expect(onCreated).toHaveBeenCalledWith(created)
  })

  it('asks for a salon only when creating staff, and sends it', async () => {
    api.createUser.mockResolvedValue({})
    const user = userEvent.setup()
    const salon = { id: 's1', name: 'Edappally', code: 'EDP', location: 'Kochi', managerId: null, clusterId: null, managerName: null, clusterName: null }
    render(<CreateUserDrawer open salons={[salon]} onOpenChange={vi.fn()} onCreated={vi.fn()} />)
    expect(screen.queryByLabelText('Salon (optional)')).toBeNull()

    await user.click(screen.getByRole('radio', { name: /Staff/ }))
    await user.click(screen.getByLabelText('Salon (optional)'))
    await user.click(screen.getByRole('option', { name: 'Edappally' }))
    await fill(user)
    await user.click(screen.getByRole('button', { name: 'Create user' }))

    expect(api.createUser).toHaveBeenCalledWith(expect.objectContaining({ role: 'staff', salonId: 's1' }))
  })

  it('ticks off the password rules as you type and blocks a weak password', async () => {
    const { user } = setup()
    await fill(user, 'priya')
    const rules = within(screen.getByRole('list', { name: 'Password rules' }))
    expect(rules.getByText('A lowercase letter').closest('li')!.hasAttribute('data-met')).toBe(true)
    expect(rules.getByText('An uppercase letter').closest('li')!.hasAttribute('data-met')).toBe(false)

    await user.click(screen.getByRole('button', { name: 'Create user' }))
    expect(api.createUser).not.toHaveBeenCalled()
    expect(screen.getByRole('alert').textContent).toContain('does not meet every rule')
  })

  it('shows a taken username next to the username field', async () => {
    api.createUser.mockRejectedValue(new ApiError('That username is taken.', 409, 'CONFLICT', { field: 'username' }))
    const { user, onCreated } = setup()

    await fill(user)
    await user.click(screen.getByRole('button', { name: 'Create user' }))

    expect(await screen.findByText('That username is taken.')).toBeTruthy()
    expect(onCreated).not.toHaveBeenCalled()
  })

  it('defaults the role to salon manager', () => {
    setup()
    expect(screen.getByRole('radio', { name: /Salon manager/ }).getAttribute('aria-checked')).toBe('true')
  })

  it('shows Admin but does not allow choosing it (only one admin account)', async () => {
    const { user } = setup()
    const admin = screen.getByRole('radio', { name: /Admin/ })
    expect(admin.getAttribute('aria-disabled') === 'true' || admin.hasAttribute('disabled')).toBe(true)
    await user.click(admin)
    expect(admin.getAttribute('aria-checked')).toBe('false')
    expect(screen.getByText('Only one admin account')).toBeTruthy()
  })
})