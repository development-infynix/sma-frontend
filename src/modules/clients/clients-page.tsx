import { useEffect, useState } from 'react'
import { Button } from '@ui-sdk/react/button'
import { Checkbox, CheckboxIndicator } from '@ui-sdk/react/checkbox'
import { Menu, MenuContent, MenuItem, MenuTrigger } from '@ui-sdk/react/menu'
import { Select, SelectContent, SelectItem, SelectTrigger } from '@ui-sdk/react/select'
import { Tabs, TabsList, TabsPanel, TabsTab } from '@ui-sdk/react/tabs'
import { Check, ChevronDown, ChevronLeft, ChevronRight, FileSpreadsheet, Funnel, Minus, Pencil, Search, Trash2, X } from 'lucide-react'
import { FaUserPlus } from 'react-icons/fa'
import { deleteClients, countClientPayments, formatPhone, listClients, listImports, type Client, type ClientImport, type ClientPage } from '@/api/clients'
import type { Role } from '@/api/session'
import { Alert } from '@/defaultcomponents/alert'
import { EmptyState } from '@/defaultcomponents/empty-state'
import { Loader } from '@/defaultcomponents/loader'
import { useLoad } from '@/lib/use-load'
import { toast } from '@/lib/toast'
import { AddClientDrawer, ClientDrawer } from './client-drawer'
import { ImportWizard } from './import-wizard'
import { ImportsPanel } from './imports-panel'
import { formatDate, mayDelete, mayImport, plural } from './labels'
import { SearchDialog } from './search-dialog'
import { useStoredTab } from '@/lib/stored-tab'

const ALL = '__all__'

const SELECTION_KEY = 'clients:selected'

/** The admin's ticked clients, from this tab's session storage (ids only; a client deleted meanwhile is skipped by the server). */
function readSelection(): Set<string> {
  try {
    const stored: unknown = JSON.parse(sessionStorage.getItem(SELECTION_KEY) ?? '[]')
    return new Set(Array.isArray(stored) ? stored.filter((id): id is string => typeof id === 'string') : [])
  } catch {
    return new Set()
  }
}

function writeSelection(ids: Set<string>) {
  try {
    if (ids.size) sessionStorage.setItem(SELECTION_KEY, JSON.stringify([...ids]))
    else sessionStorage.removeItem(SELECTION_KEY)
  } catch {
    // Storage blocked (private mode): the selection just lasts until reload.
  }
}

/**
 * Clients (clients-module.md §2.7): the chain's directory and its spreadsheet imports, as two tabs.
 * Everyone with the menu searches and adds; managers edit in the drawer; admin deletes and imports.
 */
/** Clients first; the last one opened is reopened on reload. */
const CLIENT_TABS = ['clients', 'imports'] as const

export function ClientsPage({ role, initial }: { role: Role; initial: ClientPage }) {
  const [tab, setTab] = useStoredTab('clients:tab', CLIENT_TABS)
  const [searching, setSearching] = useState(false)
  const [page, setPage] = useState(1)
  const [importId, setImportId] = useState(ALL)
  const [version, setVersion] = useState(0)
  const [importsVersion, setImportsVersion] = useState(0)
  const [adding, setAdding] = useState(false)
  const [importing, setImporting] = useState(false)
  const [open, setOpen] = useState<Client | null>(null)
  const [selected, setSelected] = useState<Set<string>>(() => (mayDelete(role) ? readSelection() : new Set()))
  // Kept for this browser tab, so a reload keeps the ticks; closing the tab clears them.
  useEffect(() => writeSelection(selected), [selected])
  const [confirmingBulk, setConfirmingBulk] = useState(false)
  const [bulkDone, setBulkDone] = useState(0)
  const [bulkPayments, setBulkPayments] = useState<number | null>(null)

  const canDelete = mayDelete(role)
  const canImport = mayImport(role)

  const key = `${page}|${importId}|${version}`
  const clients = useLoad(key, () => listClients({ page, importId: importId === ALL ? undefined : importId }), {
    key: `1|${ALL}|0`,
    data: initial,
  })
  const imports = useLoad(`imports:${importsVersion}`, listImports)
  const data = clients.data

  function reload() {
    setVersion((v) => v + 1)
  }
  function reloadAll() {
    reload()
    setImportsVersion((v) => v + 1)
  }

  const pageIds = data?.items.map((c) => c.id) ?? []
  const pageTicked = pageIds.filter((id) => selected.has(id)).length
  const toggle = (id: string, on: boolean) =>
    setSelected((current) => {
      const next = new Set(current)
      if (on) next.add(id)
      else next.delete(id)
      return next
    })
  const togglePage = (on: boolean) =>
    setSelected((current) => {
      const next = new Set(current)
      for (const id of pageIds) {
        if (on) next.add(id)
        else next.delete(id)
      }
      return next
    })

  const importOptions = [{ value: ALL, label: 'All clients' }, ...(imports.data ?? []).map((item) => ({ value: item.id, label: item.name }))]
  const filtered = importId !== ALL

  return (
    <Tabs className="settings-tabs clients-page" value={tab} onValueChange={(value) => setTab(value as typeof tab)}>
      <div className="settings-tabs__bar clients-bar">
        <TabsList aria-label="Client sections">
          <TabsTab value="clients">Clients</TabsTab>
          <TabsTab value="imports">Imports</TabsTab>
        </TabsList>
        <div className="settings-tabs__actions clients-bar__actions">
          {tab === 'clients' && selected.size > 0 ? (
            <>
              <Button className="btn settings-tabs__action" data-variant="neutral" type="button" onClick={() => setSelected(new Set())} aria-label="Clear the selection" title="Clear the selection">
                <X aria-hidden="true" size={16} />
                <span className="settings-tabs__action-label">Clear</span>
              </Button>
              <Button
                className="btn settings-tabs__action"
                data-variant="danger"
                type="button"
                onClick={() => {
                  setBulkDone(0)
                  setBulkPayments(null)
                  setConfirmingBulk(true)
                  countClientPayments([...selected]).then(setBulkPayments, () => setBulkPayments(0))
                }}
                aria-label={`Delete ${plural(selected.size, 'client')}`}
                title={`Delete ${plural(selected.size, 'client')}`}
              >
                <Trash2 aria-hidden="true" size={16} />
                <span className="settings-tabs__action-label">Delete ({selected.size})</span>
              </Button>
            </>
          ) : tab === 'clients' ? (
            <>
              <Button className="btn settings-tabs__action settings-tabs__action--icon" data-variant="primary" type="button" onClick={() => setSearching(true)} aria-label="Search clients" title="Search clients">
                <Search aria-hidden="true" size={16} />
              </Button>
              {(imports.data?.length ?? 0) > 0 && (
                <Select
                  items={importOptions}
                  value={importId}
                  onValueChange={(value) => {
                    setImportId(String(value ?? ALL))
                    setPage(1)
                  }}
                >
                  <SelectTrigger
                    className="btn settings-tabs__action settings-tabs__action--icon clients-filter"
                    data-variant="primary"
                    data-active={importId !== ALL || undefined}
                    aria-label={importId === ALL ? 'Filter clients by import' : `Filtered: ${importOptions.find((option) => option.value === importId)?.label ?? 'one import'}`}
                    title={importId === ALL ? 'Filter by import' : `Showing ${importOptions.find((option) => option.value === importId)?.label ?? 'one import'}`}
                  >
                    <Funnel aria-hidden="true" size={16} />
                  </SelectTrigger>
                  <SelectContent className="clients-filter__menu">
                    {importOptions.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
              <AddButton canImport={canImport} onForm={() => setAdding(true)} onImport={() => setImporting(true)} />
            </>
          ) : (
            canImport && (
              <Button className="btn settings-tabs__action" data-variant="primary" type="button" onClick={() => setImporting(true)} aria-label="Import clients" title="Import clients">
                <FileSpreadsheet aria-hidden="true" size={16} />
                <span className="settings-tabs__action-label">Import</span>
              </Button>
            )
          )}
        </div>
      </div>

      <TabsPanel value="clients">
        {clients.error ? (
          <p className="user-form__error" role="alert">{clients.error}</p>
        ) : !data ? (
          <Loader fill label="Loading clients…" />
        ) : data.total === 0 ? (
          <div className="clients-empty">
            <EmptyState
              message={filtered ? 'No clients in this import' : 'No clients yet'}
              detail={filtered ? 'Its clients have been deleted. Show all clients to see the rest.' : 'Add the first client, or import a spreadsheet.'}
            />
          </div>
        ) : (
          <div className="table-card">
            <div className="data-table-wrap">
              <table className="data-table clients-table" data-select={canDelete || undefined}>
                <thead>
                  <tr>
                    <th scope="col">
                      {canDelete ? (
                        <span className="clients-table__name">
                          <Checkbox
                            className="clients-tick"
                            aria-label="Select this page"
                            checked={pageTicked === 0 ? false : pageTicked === pageIds.length ? true : 'indeterminate'}
                            onCheckedChange={(checked) => togglePage(checked === true)}
                          >
                            <CheckboxIndicator className="clients-tick__mark">
                              {pageTicked < pageIds.length ? <Minus aria-hidden="true" size={12} strokeWidth={3} /> : <Check aria-hidden="true" size={12} strokeWidth={3} />}
                            </CheckboxIndicator>
                          </Checkbox>
                          Name
                        </span>
                      ) : (
                        'Name'
                      )}
                    </th>
                    <th scope="col">Phone</th>
                    <th scope="col">Email</th>
                    <th scope="col">Added</th>
                  </tr>
                </thead>
                <tbody tabIndex={0}>
                  {data.items.map((client) => (
                    <tr key={client.id} className="data-table__row--link" data-selected={selected.has(client.id) || undefined} onClick={() => setOpen(client)}>
                      <td data-label="Name" className="data-table__name">
                        <span className="clients-table__name">
                          {canDelete && (
                            <Checkbox
                              className="clients-tick"
                              aria-label={`Select ${client.name}`}
                              checked={selected.has(client.id)}
                              onClick={(event) => event.stopPropagation()}
                              onCheckedChange={(checked) => toggle(client.id, Boolean(checked))}
                            >
                              <CheckboxIndicator className="clients-tick__mark">
                                <Check aria-hidden="true" size={12} strokeWidth={3} />
                              </CheckboxIndicator>
                            </Checkbox>
                          )}
                          <button
                            type="button"
                            className="row-link"
                            onClick={(event) => {
                              event.stopPropagation()
                              setOpen(client)
                            }}
                          >
                            {client.name}
                          </button>
                        </span>
                      </td>
                      <td data-label="Phone" className="data-table__num">{formatPhone(client.phone) || '—'}</td>
                      <td data-label="Email" className="data-table__email">{client.email ?? '—'}</td>
                      <td data-label="Added" className="clients-table__added">
                        <span className="data-table__num">{formatDate(client.createdAt)}</span>
                        <span className="clients-table__where">{client.import ? client.import.name : client.salon?.name ?? ''}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <td colSpan={4}>
                      <div className="data-table__foot">
                        <span className="data-table__total">
                          {data.totalPages > 1
                            ? `${(data.page - 1) * data.pageSize + 1}–${(data.page - 1) * data.pageSize + data.items.length} of ${plural(data.total, 'client')}`
                            : plural(data.total, 'client')}
                        </span>
                        {data.totalPages > 1 && (
                          <span className="clients-pager">
                            <button type="button" className="shell-icon-button" aria-label="Previous page" title="Previous page" disabled={data.page <= 1} onClick={() => setPage(data.page - 1)}>
                              <ChevronLeft aria-hidden="true" size={18} />
                            </button>
                            <span>
                              Page {data.page} of {data.totalPages}
                            </span>
                            <button type="button" className="shell-icon-button" aria-label="Next page" title="Next page" disabled={data.page >= data.totalPages} onClick={() => setPage(data.page + 1)}>
                              <ChevronRight aria-hidden="true" size={18} />
                            </button>
                          </span>
                        )}
                      </div>
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        )}
      </TabsPanel>

      <TabsPanel value="imports">
        {imports.error ? (
          <p className="user-form__error" role="alert">{imports.error}</p>
        ) : !imports.data ? (
          <Loader fill label="Loading imports…" />
        ) : (
          <ImportsPanel
            imports={imports.data}
            canDelete={canDelete}
            onView={(item: ClientImport) => {
              setImportId(item.id)
              setPage(1)
              setTab('clients')
            }}
            onDeleted={() => {
              setImportId(ALL)
              setSelected(new Set())
              reloadAll()
            }}
          />
        )}
      </TabsPanel>

      <SearchDialog open={searching} onOpenChange={setSearching} onSelect={setOpen} />
      <AddClientDrawer
        open={adding}
        onOpenChange={setAdding}
        onAdded={() => {
          setAdding(false)
          setPage(1)
          reload()
        }}
      />
      {canImport && (
        <ImportWizard
          open={importing}
          onOpenChange={setImporting}
          onImported={() => {
            setPage(1)
            reloadAll()
          }}
        />
      )}
      <ClientDrawer
        role={role}
        client={open}
        onClose={() => setOpen(null)}
        onChanged={(saved) => {
          setOpen(saved)
          reload()
        }}
        onDeleted={(gone) => {
          setOpen(null)
          toggle(gone.id, false)
          reloadAll()
        }}
      />
      {canDelete && (
        <Alert
          open={confirmingBulk}
          onOpenChange={setConfirmingBulk}
          title={`Delete ${plural(selected.size, 'client')}?`}
          description={
            bulkDone > 0
              ? `Deleting… ${bulkDone} of ${selected.size} removed.`
              : bulkPayments
                ? `${plural(bulkPayments, 'payment')} ${bulkPayments === 1 ? 'is' : 'are'} recorded for these clients. Deleting them deletes those too. This can’t be undone.`
                : 'They are removed from the client directory with their history. This can’t be undone.'
          }
          confirmLabel="Delete"
          pendingLabel="Deleting…"
          tone="danger"
          onConfirm={async () => {
            const count = await deleteClients([...selected], setBulkDone)
            toast.success(`${plural(count, 'client')} deleted`)
            setSelected(new Set())
            reloadAll()
          }}
        />
      )}
    </Tabs>
  )
}

/** Add: the form for everyone; admin also gets Import from a menu. */
function AddButton({ canImport, onForm, onImport }: { canImport: boolean; onForm: () => void; onImport: () => void }) {
  const content = (
    <>
      <FaUserPlus aria-hidden="true" size={16} />
      <span className="settings-tabs__action-label">Add client</span>
    </>
  )
  if (!canImport) {
    return (
      <Button className="btn settings-tabs__action" data-variant="primary" type="button" onClick={onForm} aria-label="Add client" title="Add client">
        {content}
      </Button>
    )
  }
  return (
    <Menu>
      <MenuTrigger className="btn settings-tabs__action" data-variant="primary" aria-label="Add client" title="Add client">
        {content}
        <ChevronDown aria-hidden="true" size={14} className="settings-tabs__action-label" />
      </MenuTrigger>
      <MenuContent className="calendar-new-menu" align="end" sideOffset={6}>
        <MenuItem value="form" onSelect={onForm}>
          <Pencil aria-hidden="true" size={15} />
          Form
        </MenuItem>
        <MenuItem value="import" onSelect={onImport}>
          <FileSpreadsheet aria-hidden="true" size={15} />
          Import a spreadsheet
        </MenuItem>
      </MenuContent>
    </Menu>
  )
}
