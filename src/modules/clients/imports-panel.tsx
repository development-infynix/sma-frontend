import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import { deleteImport, type ClientImport } from '@/api/clients'
import { Alert } from '@/defaultcomponents/alert'
import { EmptyState } from '@/defaultcomponents/empty-state'
import { toast } from '@/lib/toast'
import { formatDate, plural } from './labels'

const STATUS: Record<ClientImport['status'], { label: string; tone: string }> = {
  processing: { label: 'Importing', tone: 'warn' },
  completed: { label: 'Completed', tone: 'ok' },
  failed: { label: 'Stopped', tone: 'bad' },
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
          <li key={item.id} className="import-card" data-empty={!item.clientCount || undefined}>
            <div className="import-card__head">
              {/* The whole card opens its clients; the button's ::after covers the card. */}
              <button
                type="button"
                className="import-card__open"
                disabled={!item.clientCount}
                onClick={() => onView(item)}
                aria-label={item.clientCount ? `View the ${plural(item.clientCount, 'client')} from ${item.name}` : `${item.name}: no clients left`}
              >
                <span className="import-card__name">{item.name}</span>
              </button>
              <span className="import-card__status" data-tone={STATUS[item.status].tone}>{STATUS[item.status].label}</span>
            </div>
            <p className="import-card__by">
              {formatDate(item.createdAt)}
              {item.createdBy && ` · ${item.createdBy.name}`}
            </p>

            <RowsBar item={item} />

            <div className="import-card__end">
              <p className="import-card__left">
                {item.clientCount ? `${plural(item.clientCount, 'client')} now` : 'No clients left'}
              </p>
              {canDelete && (
                <button
                  type="button"
                  className="import-card__delete"
                  aria-label={`Delete ${item.name}`}
                  title="Delete import"
                  onClick={() => {
                    setDeleted(0)
                    setAsked(item)
                  }}
                >
                  <Trash2 aria-hidden="true" size={16} />
                </button>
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
                ? `Its ${plural(asked.clientCount, 'client')} are removed from the directory with the import${asked.paymentCount ? `, and ${plural(asked.paymentCount, 'payment')} recorded for them` : ''}. This can’t be undone.`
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

/** What happened to the file's rows: one 6px bar split into added, already clients and skipped, then the numbers. */
function RowsBar({ item }: { item: ClientImport }) {
  const total = Math.max(item.rowCount, 1)
  const parts = [
    { key: 'added', count: item.addedCount, label: `of ${plural(item.rowCount, 'row')} added` },
    { key: 'duplicate', count: item.duplicateCount, label: item.duplicateCount === 1 ? 'already a client' : 'already clients' },
    { key: 'skipped', count: item.skippedCount, label: 'skipped' },
  ]
  return (
    <div className="import-card__rows">
      <span className="import-card__bar" aria-hidden="true">
        {parts.map((part) => part.count > 0 && <span key={part.key} data-part={part.key} style={{ width: `${(part.count / total) * 100}%` }} />)}
      </span>
      <p className="import-card__legend">
        {parts
          .filter((part) => part.count > 0 || part.key === 'added')
          .map((part) => (
            <span key={part.key} data-part={part.key}>
              {part.count} {part.label}
            </span>
          ))}
      </p>
    </div>
  )
}
