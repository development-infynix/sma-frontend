import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { SalonSummary } from '@/api/session'
import type { UserRow } from '@/api/users'
import { SettingsPage } from './settings-page'

const api = vi.hoisted(() => ({ createUser: vi.fn(), updateUser: vi.fn() }))
vi.mock('@/api/users', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/api/users')>()),
  ...api,
}))
afterEach(() => vi.clearAllMocks())

const salon = (id: string, name: string): SalonSummary => ({
  id, name, code: id.toUpperCase(), location: 'Kochi', managerId: 'm1', clusterId: 'c1', managerName: 'Anjali Krishnan', clusterName: 'Rahul Menon',
})
const salons = [salon('s1', 'Edappally'), salon('s2', 'Kakkanad')]
const users: UserRow[] = [
  { id: 'm1', name: 'Anjali Krishnan', role: 'manager', username: 'anjali', email: null, phone: null, active: true, salons: [{ id: 's1', name: 'Edappally' }] },
  { id: 'st1', name: 'Nisha Babu', role: 'staff', username: 'nisha', email: null, phone: null, active: true, salons: [{ id: 's1', name: 'Edappally' }] },
]

function setup(list = salons) {
  const user = userEvent.setup({ delay: null })
  render(<SettingsPage viewer="cluster" users={users} salons={list} />)
  return user
}

async function fill(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText('Full name'), 'New Staff')
  await user.type(screen.getByLabelText('Username'), 'newstaff')
  await user.type(screen.getByLabelText('Password'), 'Staff@1234')
}

describe('BR-39 Users and Salons for a cluster manager', () => {
  it('lists their salons with no Create salon, Edit or Delete', async () => {
    const user = setup()
    await user.click(screen.getByRole('tab', { name: 'Salons' }))
    expect(screen.queryByRole('button', { name: /Create/ })).toBeNull()

    await user.click(screen.getByRole('button', { name: 'Edappally' }))
    const drawer = within(await screen.findByRole('dialog'))
    expect(drawer.getByText('Anjali Krishnan')).toBeTruthy()
    expect(drawer.queryByRole('button', { name: 'Edit' })).toBeNull()
    expect(drawer.queryByRole('button', { name: 'Delete' })).toBeNull()
  })

  it('opens a salon manager as view only', async () => {
    const user = setup()
    await user.click(screen.getByRole('button', { name: 'Anjali Krishnan' }))
    const drawer = within(await screen.findByRole('dialog'))
    expect(drawer.getByText('Manages')).toBeTruthy()
    expect(drawer.queryByRole('button', { name: 'Edit' })).toBeNull()
    expect(drawer.queryByRole('button', { name: 'Deactivate' })).toBeNull()
  })

  it('edits and moves staff, without a role choice or an Unassigned option', async () => {
    api.updateUser.mockResolvedValue({ ...users[1]!, salons: [{ id: 's2', name: 'Kakkanad' }] })
    const user = setup()
    await user.click(screen.getByRole('button', { name: 'Nisha Babu' }))
    expect(screen.getByRole('button', { name: 'Deactivate' })).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Edit' }))
    expect(screen.queryByRole('radio')).toBeNull()

    await user.click(screen.getByLabelText('Salon'))
    expect(screen.queryByRole('option', { name: 'Unassigned' })).toBeNull()
    await user.click(screen.getByRole('option', { name: 'Kakkanad' }))
    await user.click(screen.getByRole('button', { name: 'Save changes' }))
    expect(api.updateUser).toHaveBeenCalledWith('st1', { salonId: 's2' })
  })

  it('creates staff only, and needs a salon', async () => {
    api.createUser.mockResolvedValue(users[1]!)
    const user = setup()
    await user.click(screen.getByRole('button', { name: 'Create staff' }))
    expect(screen.queryByRole('radio')).toBeNull()
    await fill(user)
    const submit = within(screen.getByRole('dialog')).getByRole('button', { name: 'Create user' })
    await user.click(submit)
    expect(screen.getByRole('alert').textContent).toBe('Choose a salon.')
    expect(api.createUser).not.toHaveBeenCalled()

    await user.click(screen.getByLabelText('Salon'))
    await user.click(screen.getByRole('option', { name: 'Kakkanad' }))
    await user.click(submit)
    expect(api.createUser).toHaveBeenCalledWith(expect.objectContaining({ role: 'staff', salonId: 's2' }))
  })

  it('preselects the salon when they have only one', async () => {
    api.createUser.mockResolvedValue(users[1]!)
    const user = setup([salons[0]!])
    await user.click(screen.getByRole('button', { name: 'Create staff' }))
    await fill(user)
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Create user' }))
    expect(api.createUser).toHaveBeenCalledWith(expect.objectContaining({ salonId: 's1' }))
  })

  it('says so when no salon is assigned', () => {
    setup([])
    expect(screen.getByRole('heading', { name: 'No salons assigned' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Create staff' })).toBeNull()
  })
})
