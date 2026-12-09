import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Client, ClientImport, ClientPage } from '@/api/clients'
import { ApiError } from '@/api/session'
import { ClientsPage } from './clients-page'
import { historyLabel, importSummary } from './labels'
import { batches, guessMatch, toClientRow } from './sheet'

const api = vi.hoisted(() => ({
  listClients: vi.fn(),
  listImports: vi.fn(),
  getClient: vi.fn(),
  clientHistory: vi.fn(),
  createClient: vi.fn(),
  updateClient: vi.fn(),
  deleteClient: vi.fn(),
  deleteClients: vi.fn(),
}))
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }))
vi.mock('@/lib/toast', () => ({ toast }))
vi.mock('@/api/clients', async (importOriginal) => ({ ...await importOriginal<typeof import('@/api/clients')>(), ...api }))

function client(overrides: Partial<Client> = {}): Client {
  return {
    id: 'c1',
    name: 'Anu Mathew',
    email: 'anu@mail.com',
    phone: '9876543210',
    customFields: { Hair: 'Curly' },
    source: 'manual',
    import: null,
    salon: { id: 's1', name: 'Edappal' },
    createdBy: { id: 'st1', name: 'Nisha' },
    createdAt: '2026-12-09T05:00:00.000Z',
    updatedAt: '2026-12-09T05:00:00.000Z',
    ...overrides,
  }
}
const page = (items: Client[], total = items.length): ClientPage => ({ items, total, page: 1, pageSize: 100, totalPages: Math.ceil(total / 100) })
const anImport: ClientImport = {
  id: 'i1',
  name: 'November list',
  fileName: 'nov.xlsx',
  status: 'completed',
  rowCount: 224,
  addedCount: 212,
  duplicateCount: 9,
  skippedCount: 3,
  clientCount: 212,
  createdBy: { id: 'u_admin', name: 'Admin' },
  createdAt: '2026-12-09T05:00:00.000Z',
  updatedAt: '2026-12-09T05:00:00.000Z',
}

beforeEach(() => {
  vi.clearAllMocks()
  api.listClients.mockResolvedValue(page([client()]))
  api.listImports.mockResolvedValue([anImport])
  api.clientHistory.mockResolvedValue({ items: [], page: 1, hasMore: false })
})

describe('Clients page (clients-module.md §2.7)', () => {
  it('lists clients with phone grouped, and opens one in the drawer', async () => {
    render(<ClientsPage role="staff" initial={page([client()])} />)
    expect(screen.getByText('98765 43210')).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Anu Mathew' }))
    const drawer = await screen.findByRole('dialog')
    expect(within(drawer).getByText('Curly')).toBeTruthy()
    // Staff view and add, but neither edit nor delete.
    expect(within(drawer).queryByRole('button', { name: 'Edit' })).toBeNull()
    expect(within(drawer).queryByRole('button', { name: 'Delete' })).toBeNull()
  })

  it('gives staff a plain Add button and no selection; admin a menu and row ticks', async () => {
    const { unmount } = render(<ClientsPage role="staff" initial={page([client()])} />)
    expect(screen.getByRole('button', { name: 'Add client' }).getAttribute('aria-haspopup')).toBeNull()
    expect(screen.queryByRole('checkbox', { name: 'Select Anu Mathew' })).toBeNull()
    unmount()

    render(<ClientsPage role="admin" initial={page([client()])} />)
    await userEvent.click(screen.getByRole('checkbox', { name: 'Select Anu Mathew' }))
    expect(screen.getByRole('button', { name: 'Delete 1 client' })).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Clear the selection' }))
    expect(screen.getByRole('button', { name: 'Add client' })).toBeTruthy()
  })

  it('searches on the server once typing pauses', async () => {
    render(<ClientsPage role="manager" initial={page([client()])} />)
    await userEvent.type(screen.getByRole('textbox', { name: 'Search clients' }), '98765')
    await waitFor(() => expect(api.listClients).toHaveBeenCalledWith({ q: '98765', page: 1, importId: undefined }))
  })

  it('says so when nothing matches', async () => {
    api.listClients.mockResolvedValue(page([]))
    render(<ClientsPage role="manager" initial={page([client()])} />)
    await userEvent.type(screen.getByRole('textbox', { name: 'Search clients' }), 'zzz')
    expect(await screen.findByText('No clients match')).toBeTruthy()
  })

  it('adds a client, and shows a duplicate under the field it names', async () => {
    api.createClient.mockRejectedValueOnce(
      new ApiError('A client with this phone number already exists: Anu Mathew.', 409, 'CONFLICT', { field: 'phone', clientId: 'c1' }),
    )
    render(<ClientsPage role="staff" initial={page([client()])} />)
    await userEvent.click(screen.getByRole('button', { name: 'Add client' }))
    const drawer = await screen.findByRole('dialog')
    await userEvent.click(within(drawer).getByRole('button', { name: 'Add client' }))
    expect(within(drawer).getByRole('alert').textContent).toBe('Enter the client’s name.')

    await userEvent.type(within(drawer).getByRole('textbox', { name: 'Name' }), 'Bina')
    await userEvent.click(within(drawer).getByRole('button', { name: 'Add client' }))
    expect(within(drawer).getByRole('alert').textContent).toBe('Add a phone number or an email.')

    await userEvent.type(within(drawer).getByRole('textbox', { name: 'Phone' }), '98765 43210')
    await userEvent.click(within(drawer).getByRole('button', { name: 'Add field' }))
    await userEvent.type(within(drawer).getByRole('textbox', { name: 'Field 1 name' }), 'Birthday')
    await userEvent.click(within(drawer).getByRole('button', { name: 'Add client' }))
    expect(within(drawer).getByRole('alert').textContent).toBe('Give “Birthday” a value, or remove it.')
    await userEvent.type(within(drawer).getByRole('textbox', { name: 'Field 1 value' }), '12 Mar')
    await userEvent.click(within(drawer).getByRole('button', { name: 'Add client' }))
    expect(await within(drawer).findByText('A client with this phone number already exists: Anu Mathew.')).toBeTruthy()
    expect(api.createClient).toHaveBeenCalledWith({ name: 'Bina', phone: '98765 43210', email: '', customFields: { Birthday: '12 Mar' } })

    api.createClient.mockResolvedValueOnce(client({ id: 'c2', name: 'Bina' }))
    await userEvent.clear(within(drawer).getByRole('textbox', { name: 'Phone' }))
    await userEvent.type(within(drawer).getByRole('textbox', { name: 'Phone' }), '91234 56789')
    await userEvent.click(within(drawer).getByRole('button', { name: 'Add client' }))
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Client added', { description: 'Bina' }))
  })

  it('lets a manager edit in the drawer', async () => {
    api.updateClient.mockResolvedValue(client({ name: 'Anu M', updatedAt: '2026-12-09T06:00:00.000Z' }))
    render(<ClientsPage role="manager" initial={page([client()])} />)
    await userEvent.click(screen.getByRole('button', { name: 'Anu Mathew' }))
    const drawer = await screen.findByRole('dialog')
    await userEvent.click(within(drawer).getByRole('button', { name: 'Edit' }))
    const name = within(drawer).getByRole('textbox', { name: 'Name' })
    await userEvent.clear(name)
    await userEvent.type(name, 'Anu M')
    await userEvent.click(within(drawer).getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(api.updateClient).toHaveBeenCalledWith('c1', expect.objectContaining({ name: 'Anu M', phone: '98765 43210' })))
    expect(await within(drawer).findByRole('heading', { name: 'Anu M' })).toBeTruthy()
  })

  it('shows import cards with their counts on the Imports tab', async () => {
    render(<ClientsPage role="admin" initial={page([client()])} />)
    await userEvent.click(screen.getByRole('tab', { name: 'Imports' }))
    expect(await screen.findByText('November list')).toBeTruthy()
    expect(screen.getByText(/212 added · 9 already clients · 3 skipped/)).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Import clients' })).toBeTruthy()
  })
})

describe('client labels and spreadsheet helpers', () => {
  it('words history entries and import counts', () => {
    const at = '2026-12-09T05:00:00.000Z'
    expect(historyLabel({ id: '1', action: 'created', meta: { source: 'manual', salonName: 'Edappal' }, createdAt: at, actor: null })).toBe('Added at Edappal')
    expect(historyLabel({ id: '2', action: 'created', meta: { source: 'imported', importName: 'Nov' }, createdAt: at, actor: null })).toBe('Imported in “Nov”')
    expect(historyLabel({ id: '3', action: 'updated', meta: { changedFields: ['phone', 'email', 'customFields'] }, createdAt: at, actor: null })).toBe(
      'Edited phone, email and custom fields',
    )
    expect(importSummary({ addedCount: 5, duplicateCount: 1, skippedCount: 0 })).toBe('5 added · 1 already a client')
  })

  it('guesses columns and maps a row, keeping the rest as custom fields', () => {
    const headers = ['Customer Name', 'Mobile No', 'E-mail', 'Birthday', 'Notes']
    const match = guessMatch(headers)
    expect(match).toEqual({ name: 'Customer Name', phone: 'Mobile No', email: 'E-mail' })
    const sheet = { fileName: 'a.csv', headers, rows: [] }
    expect(toClientRow(sheet, ['Anu', '98765 43210', '', '12 Mar', ''], match, ['Customer Name', 'Mobile No', 'E-mail', 'Birthday'])).toEqual({
      name: 'Anu',
      phone: '98765 43210',
      email: '',
      customFields: { Birthday: '12 Mar' },
    })
  })

  it('batches 100 rows at a time, and earlier when the rows are large', () => {
    expect(batches(Array.from({ length: 250 }, () => ({ name: 'a' }))).map((b) => b.length)).toEqual([100, 100, 50])
    const wide = { name: 'a', customFields: { notes: 'x'.repeat(20_000) } }
    expect(batches(Array.from({ length: 60 }, () => wide)).map((b) => b.length)).toEqual([26, 26, 8])
  })
})
