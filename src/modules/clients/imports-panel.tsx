import { useState } from 'react'
import { Button } from '@ui-sdk/react/button'
import { FileSpreadsheet } from 'lucide-react'
import { deleteImport, type ClientImport } from '@/api/clients'
import { Alert } from '@/defaultcomponents/alert'
import { EmptyState } from '@/defaultcomponents/empty-state'
import { toast } from '@/lib/toast'
import { formatDate, importSummary, plural } from './labels'

const STATUS: Record<ClientImport['status'], { label: string; pill: string }> = {
  processing: { label: 'Importing', pill: 'pill--warn' },
  completed: { label: 'Completed', pill: 'pill--ok' },
  failed: { label: 'Stopped', pill: 'pill--bad' },
}

/**
 * One card per spreadsheet import (clients-module.md §2.4): its counts, how many of its clients are
 * left, and (admin) Delete, which removes its clients 100 at a time with a progress line.
 */
export function ImportsPanel({
  imports,
  canDelete,
  onView,
  onDeleted,
}: {
  imports: ClientImport[]
  canDelete: boolean
  onView: (item: ClientImport) => void
  onDeleted: () => void
}) {
  const [asked, setAsked] = useState<ClientImport | null>(null)
  const [deleted, setDeleted] = useState(0)

  if (!imports.length) {
    return (
      <div className="clients-empty">
        <EmptyState message="No imports yet" detail={canDelete ? 'Import a spreadsheet of clients from Add › Import.' : 'Spreadsheet imports by admin show here.'} />
      </div>
    )
  }

  return (
    <>
      <ul className="import-cards">
        {imports.map((item) => (
          <li key={item.id} className="import-card">
            <div className="import-card__head">
              <span className="import-card__icon" aria-hidden="true">
                <FileSpreadsheet size={18} />
              </span>
              <div className="import-card__titles">
                <h3 className="import-card__name">{item.name}</h3>
                <p className="import-card__file">{item.fileName}</p>
              </div>
              <span className={`pill ${STATUS[item.status].pill}`}>{STATUS[item.status].label}</span>
            </div>
            <p className="import-card__count">{plural(item.clientCount, 'client')} now</p>
            <p className="import-card__meta">
              {importSummary(item)} · from {plural(item.rowCount, 'row')}
            </p>
            <p className="import-card__meta">
              {formatDate(item.createdAt)}
              {item.createdBy && ` · ${item.createdBy.name}`}
            </p>
            <div className="import-card__actions">
              <Button className="btn drawer-action" data-variant="secondary" type="button" disabled={!item.clientCount} onClick={() => onView(item)}>
                View clients
              </Button>
              {canDelete && (
                <Button
                  className="btn drawer-action"
                  data-variant="danger"
                  type="button"
                  onClick={() => {
                    setDeleted(0)
                    setAsked(item)
                  }}
                >
                  Delete
                </Button>
              )}
            </div>
          </li>
        ))}
      </ul>

      {asked && (
        <Alert
          open
          onOpenChange={(open) => {
            if (!open) setAsked(null)
          }}
          title={`Delete “${asked.name}”?`}
          description={
            deleted > 0
              ? `Deleting… ${deleted} of ${asked.clientCount} clients removed.`
              : asked.clientCount
                ? `Its ${plural(asked.clientCount, 'client')} are removed from the directory with the import. This can’t be undone.`
                : 'The import record is removed. It has no clients left.'
          }
          confirmLabel="Delete"
          pendingLabel="Deleting…"
          tone="danger"
          onConfirm={async () => {
            await deleteImport(asked, setDeleted)
            toast.success('Import deleted', { description: asked.name })
            onDeleted()
          }}
        />
      )}
    </>
  )
}
