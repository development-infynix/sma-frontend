import { useState, type ReactNode } from 'react'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Payment, PaymentPage, TargetsView } from '@/api/sales'
import type { Actor, SalonSummary } from '@/api/session'
import { PaymentsPanel } from './payments-panel'
import { SalesPage } from './sales-page'
import { TargetsPanel } from './targets-panel'
import { indiaMonth } from './labels'

const api = vi.hoisted(() => ({
  getTargets: vi.fn(),
  saveTarget: vi.fn(),
  getRoles: vi.fn(),
  getSalesSettings: vi.fn(),
  saveSalesSettings: vi.fn(),
  listPayments: vi.fn(),
  paymentHistory: vi.fn(),
  searchClients: vi.fn(),
  recordPayment: vi.fn(),
  updatePayment: vi.fn(),
  cancelPayment: vi.fn(),
}))
vi.mock('@/api/sales', async (importOriginal) => ({ ...(await importOriginal<typeof import('@/api/sales')>()), ...api }))
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }))
vi.mock('@/lib/toast', () => ({ toast }))
beforeEach(() => {
  vi.clearAllMocks()
  api.getRoles.mockResolvedValue(roles())
})

const role = (over: Record<string, number> = {}) => ({ service: 0, product: 0, lastService: 0, lastProduct: 0, ...over })
const roles = (over: Record<string, unknown> = {}) => ({
  salonId: 's1',
  month: '',
  managerName: 'Anjali Krishnan',
  staffCount: 3,
  manager: role(),
  staff: role(),
  people: [
    { userId: 'm1', name: 'Anjali Krishnan', role: 'manager', achieved: 50000 },
    { userId: 'st1', name: 'Nisha', role: 'staff', achieved: 120000 },
  ],
  ...over,
})

/** The Sales bar the panels render their filters and actions into. */
function Bar({ children }: { children: (actions: HTMLElement | null) => ReactNode }) {
  const [actions, setActions] = useState<HTMLDivElement | null>(null)
  return (
    <>
      <div ref={setActions} />
      {children(actions)}
    </>
  )
}
const targets = (actor: Actor) => <Bar>{(actions) => <TargetsPanel actor={actor} actions={actions} />}</Bar>
const payments = (actor: Actor) => <Bar>{(actions) => <PaymentsPanel actor={actor} salons={salons} actions={actions} />}</Bar>
afterEach(() => vi.clearAllMocks())

const salon = (id: string, name: string): SalonSummary => ({
  id, name, code: id.toUpperCase(), location: 'Kochi', managerId: null, clusterId: null, managerName: null, clusterName: null,
})
const salons = [salon('s1', 'Edappally'), salon('s2', 'Kakkanad')]

const admin: Actor = { id: 'u_admin', name: 'Admin', role: 'admin', salonIds: ['s1', 's2'], clusterSalonIds: [], menus: [] }
const cluster: Actor = {
  id: 'c1', name: 'Rahul Menon', role: 'cluster', salonIds: ['s1', 's2'], clusterSalonIds: ['s1', 's2'],
  menus: ['sales', 'sales:targets', 'sales:payments'],
}

const view = (over: Partial<TargetsView> = {}): TargetsView => ({
  month: `${indiaMonth()}-01`,
  open: true,
  closesOn: `${indiaMonth()}-05`,
  targetCloseDay: 5,
  hasAny: true,
  salons: [
    { id: 's1', name: 'Edappally', managerName: 'Anjali Krishnan', clusterId: 'c1', clusterName: 'Rahul Menon', service: 600000, product: 100000, achieved: 350000, achievedService: 300000, achievedProduct: 50000, payments: 12 },
    { id: 's2', name: 'Kakkanad', managerName: 'Fathima Rasheed', clusterId: 'c1', clusterName: 'Rahul Menon', service: 200000, product: 0, achieved: 0, achievedService: 0, achievedProduct: 0, payments: 0 },
  ],
  ...over,
})

const payment = (over: Partial<Payment> = {}): Payment => ({
  id: 'p1',
  paidOn: '2026-12-09',
  service: 1000,
  product: 200,
  total: 1200,
  method: 'cash',
  status: 'paid',
  note: null,
  cancelReason: null,
  cancelledAt: null,
  createdAt: '2026-12-09T05:00:00.000Z',
  updatedAt: '2026-12-09T05:00:00.000Z',
  client: { id: 'cl1', name: 'Client One', phone: '9876543210' },
  salon: { id: 's1', name: 'Edappally' },
  recordedBy: { id: 'u_admin', name: 'Admin' },
  cancelledBy: null,
  ...over,
})
const page = (items: Payment[]): PaymentPage => ({
  items, total: items.length, page: 1, pageSize: 100, totalPages: 1,
  totals: { service: 1000, product: 200, total: 1200 },
})

describe('Sales targets', () => {
  it('shows the month in four totals beside the salon cards', async () => {
    api.getTargets.mockResolvedValue(view())
    render(<SalesPage actor={admin} salons={salons} />)
    const totals = within(await screen.findByRole('list', { name: 'Month totals' }))
    expect(totals.getByText('Total service target').nextSibling?.textContent).toBe('₹8,00,000')
    expect(totals.getByText('Total product target').nextSibling?.textContent).toBe('₹1,00,000')
    expect(totals.getByText('Assigned salons').nextSibling?.textContent).toBe('2 of 2')
    expect(totals.getByText('Total collection').nextSibling?.textContent).toBe('₹3,50,000')
    expect(totals.getByText('12 payments · of ₹9,00,000 target')).toBeTruthy()
    expect(totals.getByText('₹3,00,000 collected till now')).toBeTruthy()
    expect(totals.getByRole('progressbar', { name: 'Total service target' }).getAttribute('aria-valuenow')).toBe('38')
  })

  it('sets the salon manager’s and the staff target; the salon target is manager + staff × staff count', async () => {
    api.getTargets.mockResolvedValue(view())
    api.getRoles.mockResolvedValue(roles({ manager: role({ service: 200000, product: 20000 }), staff: role({ service: 150000 }) }))
    const user = userEvent.setup()
    render(targets(admin))
    await user.click(await screen.findByRole('button', { name: /^Edappally:/ }))
    const drawer = within(await screen.findByRole('dialog'))
    // A salon with a target opens in view mode: each person's sales against their role's target.
    expect(await drawer.findByText('Nisha')).toBeTruthy()
    expect(drawer.getByText('80%')).toBeTruthy()
    expect(drawer.queryByRole('button', { name: 'Save' })).toBeNull()
    await user.click(drawer.getByRole('button', { name: 'Edit targets' }))
    const staff = within(await drawer.findByRole('group', { name: 'Staff' }))
    expect(drawer.queryByText('Nisha')).toBeNull()
    await user.clear(staff.getByLabelText('Service'))
    await user.type(staff.getByLabelText('Service'), '50000')
    expect(drawer.getByText(/salon target$/).closest('.target-drawer__sum')?.textContent).toContain('₹3,70,000')
    expect(staff.getByText('₹1,50,000')).toBeTruthy()
    await user.click(drawer.getByRole('button', { name: 'Save' }))
    await waitFor(() =>
      expect(api.saveTarget).toHaveBeenCalledWith('s1', indiaMonth(), {
        manager: { service: 200000, product: 20000 },
        staff: { service: 50000, product: 0 },
      }),
    )
  })

  it('imports both role targets from last month, saved only on Save', async () => {
    api.getTargets.mockResolvedValue(view())
    api.getRoles.mockResolvedValue(roles({ manager: role({ lastService: 90000 }), staff: role({ lastService: 40000, lastProduct: 2000 }) }))
    const user = userEvent.setup()
    render(targets(admin))
    await user.click(await screen.findByRole('button', { name: /^Kakkanad:/ }))
    const drawer = within(await screen.findByRole('dialog'))
    await user.click(await drawer.findByRole('button', { name: 'Edit targets' }))
    await user.click(await drawer.findByRole('button', { name: 'Import' }))
    expect(api.saveTarget).not.toHaveBeenCalled()
    await user.click(drawer.getByRole('button', { name: 'Save' }))
    await waitFor(() =>
      expect(api.saveTarget).toHaveBeenCalledWith('s2', indiaMonth(), {
        manager: { service: 90000, product: 0 },
        staff: { service: 40000, product: 2000 },
      }),
    )
  })

  it('gives a cluster manager the cluster total, view only', async () => {
    api.getTargets.mockResolvedValue(view())
    const user = userEvent.setup()
    render(targets(cluster))
    expect(await screen.findByText('Rahul Menon')).toBeTruthy()
    expect(screen.getByText(/2 salons · ₹9,00,000 target/)).toBeTruthy()
    await user.click(screen.getByRole('button', { name: /^Edappally:/ }))
    const drawer = within(await screen.findByRole('dialog'))
    expect(drawer.queryByLabelText('Service')).toBeNull()
    expect(drawer.queryByRole('button', { name: 'Save' })).toBeNull()
    expect(await drawer.findByText('Each staff member')).toBeTruthy()
    // Only admin edits targets: a cluster manager (as a salon manager) gets view mode with no Edit.
    expect(drawer.queryByRole('button', { name: 'Edit targets' })).toBeNull()
  })

  it('shows a closed month read-only, with its closing day', async () => {
    api.getTargets.mockResolvedValue(view({ open: false, closesOn: `${indiaMonth()}-05` }))
    render(targets(admin))
    expect(await screen.findByTitle(/Targets closed on 5/)).toBeTruthy()
    expect(screen.queryByRole('button', { name: /Import from/ })).toBeNull()
  })
})

describe('Sales payments', () => {
  it('lists payments with paid totals and opens one', async () => {
    api.listPayments.mockResolvedValue(page([payment(), payment({ id: 'p2', client: { id: 'cl2', name: 'Client Two', phone: null }, status: 'cancelled' })]))
    api.paymentHistory.mockResolvedValue({ items: [{ id: '1', action: 'created', meta: {}, createdAt: '2026-12-09T05:00:00.000Z', actor: { id: 'u_admin', name: 'Admin' } }], page: 1, hasMore: false })
    const user = userEvent.setup()
    render(payments(admin))
    const totals = await screen.findByLabelText('Totals')
    expect(totals.textContent).toContain('₹1,200')
    expect(screen.getByText('2 payments')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: /^Client One:/ }))
    const drawer = within(await screen.findByRole('dialog'))
    expect(drawer.getByText('Recorded')).toBeTruthy()
    await user.click(drawer.getByRole('tab', { name: 'History' }))
    expect(await drawer.findByText('Recorded')).toBeTruthy()
  })

  it('edits a payment and sends only what changed', async () => {
    api.listPayments.mockResolvedValue(page([payment()]))
    api.updatePayment.mockResolvedValue(payment({ service: 1500, total: 1700 }))
    const user = userEvent.setup()
    render(payments(admin))
    await user.click(await screen.findByRole('button', { name: /^Client One:/ }))
    const drawer = within(await screen.findByRole('dialog'))
    await user.click(drawer.getByRole('button', { name: 'Edit' }))
    const service = drawer.getByLabelText('Service')
    await user.clear(service)
    await user.type(service, '1500')
    await user.click(drawer.getByRole('button', { name: 'Save' }))
    expect(api.updatePayment).toHaveBeenCalledWith('p1', { service: 1500 })
  })

  it('cancels with a reason', async () => {
    api.listPayments.mockResolvedValue(page([payment()]))
    api.cancelPayment.mockResolvedValue(payment({ status: 'cancelled', cancelReason: 'Wrong amount', cancelledAt: '2026-12-09T06:00:00.000Z' }))
    const user = userEvent.setup()
    render(payments(admin))
    await user.click(await screen.findByRole('button', { name: /^Client One:/ }))
    const drawer = within(await screen.findByRole('dialog'))
    await user.click(drawer.getByRole('button', { name: 'Cancel payment' }))
    const alert = within(await screen.findByRole('alertdialog'))
    await user.type(alert.getByLabelText('Reason (optional)'), 'Wrong amount')
    await user.click(alert.getByRole('button', { name: 'Cancel payment' }))
    expect(api.cancelPayment).toHaveBeenCalledWith('p1', 'Wrong amount')
  })

  it('records a payment for a picked client', async () => {
    api.listPayments.mockResolvedValue(page([]))
    api.searchClients.mockResolvedValue([{ id: 'cl1', name: 'Client One', phone: '9876543210' }])
    api.recordPayment.mockResolvedValue(payment())
    const user = userEvent.setup()
    render(payments(admin))
    await user.click(await screen.findByRole('button', { name: /Record payment/ }))
    const drawer = within(await screen.findByRole('dialog'))
    await user.type(drawer.getByLabelText('Search clients'), 'Client')
    await user.click(await drawer.findByRole('button', { name: /Client One/ }))
    await user.type(drawer.getByLabelText('Service'), '1000')
    await user.type(drawer.getByLabelText('Product'), '200')
    await user.click(drawer.getByRole('button', { name: 'Record payment' }))
    await waitFor(() =>
      expect(api.recordPayment).toHaveBeenCalledWith(expect.objectContaining({ clientId: 'cl1', salonId: 's1', service: 1000, product: 200, method: 'cash' })),
    )
  })
})

describe('Sales tabs', () => {
  it.each([
    ['sales:payments', /Record payment/],
    ['sales:targets', null],
  ] as const)('shows %s alone, with no tab, when it is the only one', async (tab, action) => {
    api.listPayments.mockResolvedValue(page([]))
    api.getTargets.mockResolvedValue(view())
    localStorage.setItem('sales:tab', 'sales:payments')
    render(<SalesPage actor={{ ...admin, role: 'manager', salonIds: ['s1'], menus: ['sales', tab] }} salons={salons} />)
    expect(screen.queryByRole('tab')).toBeNull()
    if (action) expect(await screen.findByRole('button', { name: action })).toBeTruthy()
    else await waitFor(() => expect(api.getTargets).toHaveBeenCalled())
  })

  it('reopens the last tab after a reload', async () => {
    api.listPayments.mockResolvedValue(page([]))
    api.getTargets.mockResolvedValue(view())
    const user = userEvent.setup()
    const first = render(<SalesPage actor={admin} salons={salons} />)
    expect(screen.getByRole('tab', { name: 'Targets' }).getAttribute('aria-selected')).toBe('true')
    await user.click(screen.getByRole('tab', { name: 'Payments' }))
    first.unmount()

    render(<SalesPage actor={admin} salons={salons} />)
    expect(screen.getByRole('tab', { name: 'Payments' }).getAttribute('aria-selected')).toBe('true')
  })
})
