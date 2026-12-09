import { useRef, useState, type DragEvent } from 'react'
import { Button } from '@ui-sdk/react/button'
import { Checkbox, CheckboxIndicator } from '@ui-sdk/react/checkbox'
import { Drawer, DrawerBackdrop, DrawerClose, DrawerContent, DrawerTitle } from '@ui-sdk/react/drawer'
import { Field, FieldLabel } from '@ui-sdk/react/field'
import { Input } from '@ui-sdk/react/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@ui-sdk/react/select'
import { Check, ChevronDown, FileSpreadsheet, X } from 'lucide-react'
import { finishImport, sendImportBatch, startImport } from '@/api/clients'
import { importSummary, plural } from './labels'
import { MAX_ROWS, NONE, batches, guessMatch, readSheet, toClientRow, type Match, type Sheet } from './sheet'

const STEPS = ['Upload', 'Columns', 'Match', 'Preview'] as const

type Totals = { added: number; duplicates: number; skipped: number }
type Step = 0 | 1 | 2 | 3 | 'running' | 'done'

/**
 * The four-step import (§2.4): upload, choose columns, match name / phone / email, then name the
 * import and preview. The file is read here and never uploaded; rows go 100 at a time.
 */
export function ImportWizard({ open, onOpenChange, onImported }: { open: boolean; onOpenChange: (open: boolean) => void; onImported: () => void }) {
  return (
    <Drawer side="right" open={open} onOpenChange={onOpenChange}>
      <DrawerBackdrop className="shell-drawer__backdrop" />
      <DrawerContent className="user-drawer import-drawer">{open && <Wizard onClose={() => onOpenChange(false)} onImported={onImported} />}</DrawerContent>
    </Drawer>
  )
}

function Wizard({ onClose, onImported }: { onClose: () => void; onImported: () => void }) {
  const [step, setStep] = useState<Step>(0)
  const [sheet, setSheet] = useState<Sheet | null>(null)
  const [kept, setKept] = useState<string[]>([])
  const [match, setMatch] = useState<Match>({ name: NONE, phone: NONE, email: NONE })
  const [importName, setImportName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [reading, setReading] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [progress, setProgress] = useState({ sent: 0, total: 0 })
  const [totals, setTotals] = useState<Totals>({ added: 0, duplicates: 0, skipped: 0 })
  const fileInput = useRef<HTMLInputElement>(null)
  const running = step === 'running'

  async function pickFile(file: File | undefined) {
    if (!file) return
    setError(null)
    if (!/\.(xlsx|xls|csv)$/i.test(file.name)) {
      setError('Choose an .xlsx, .xls or .csv file.')
      return
    }
    setReading(true)
    try {
      const read = await readSheet(file)
      if (!read.rows.length) setError('This file has no rows under its headings.')
      else if (read.rows.length > MAX_ROWS) setError(`This file has ${read.rows.length} rows. Import at most ${MAX_ROWS} at a time.`)
      else {
        setSheet(read)
        setKept(read.headers)
        setMatch(guessMatch(read.headers))
        setStep(1)
      }
    } catch {
      setError('Could not read this file. Save it as .xlsx or .csv and try again.')
    } finally {
      setReading(false)
    }
  }

  function next() {
    setError(null)
    if (step === 1 && !kept.length) return setError('Keep at least one column.')
    if (step === 2) {
      if (match.name === NONE) return setError('Choose the column with the client’s name.')
      if (match.phone === NONE && match.email === NONE) return setError('Choose a phone or an email column.')
    }
    if (typeof step === 'number' && step < 3) setStep((step + 1) as Step)
  }

  async function run() {
    if (!sheet) return
    if (!importName.trim()) return setError('Give this import a name.')
    setError(null)
    const rows = sheet.rows.map((r) => toClientRow(sheet, r, match, kept))
    const groups = batches(rows)
    setProgress({ sent: 0, total: rows.length })
    setStep('running')
    let id: string | null = null
    const sum: Totals = { added: 0, duplicates: 0, skipped: 0 }
    try {
      id = (await startImport({ name: importName.trim(), fileName: sheet.fileName, rowCount: rows.length })).id
      let sent = 0
      for (const group of groups) {
        const result = await sendImportBatch(id, group)
        sum.added += result.added
        sum.duplicates += result.duplicates
        sum.skipped += result.skipped
        sent += group.length
        setProgress({ sent, total: rows.length })
      }
      await finishImport(id, 'complete')
      setTotals(sum)
      setStep('done')
      onImported()
    } catch (caught) {
      if (id) await finishImport(id, 'fail').catch(() => undefined)
      setTotals(sum)
      setError(`${caught instanceof Error ? caught.message : 'The import stopped.'} Clients already added are kept in the import.`)
      setStep('done')
      if (id) onImported()
    }
  }

  // Only the columns kept on step 1 can be matched.
  const options = [{ value: NONE, label: 'None' }, ...kept.map((h) => ({ value: h, label: h }))]
  const preview = sheet ? sheet.rows.slice(0, 5).map((r) => toClientRow(sheet, r, match, kept)) : []
  const extra = kept.filter((h) => ![match.name, match.phone, match.email].includes(h))

  return (
    <>
      <div className="user-drawer__head">
        <DrawerTitle className="user-drawer__title">Import clients</DrawerTitle>
        <DrawerClose className="shell-icon-button" aria-label="Close" title="Close" disabled={running}>
          <X aria-hidden="true" size={20} />
        </DrawerClose>
      </div>

      {typeof step === 'number' && (
        <ol className="import-steps" aria-label="Import steps">
          {STEPS.map((label, i) => (
            <li key={label} data-state={i < step ? 'done' : i === step ? 'current' : 'todo'} aria-current={i === step ? 'step' : undefined}>
              <span className="import-steps__dot">{i < step ? <Check aria-hidden="true" size={12} strokeWidth={3} /> : i + 1}</span>
              <span className="import-steps__label">{label}</span>
            </li>
          ))}
        </ol>
      )}

      <div className="user-drawer__body import-body">
        {error && <p className="user-form__error" role="alert">{error}</p>}

        {step === 0 && (
          <>
            <button
              type="button"
              className="import-drop"
              data-dragging={dragging || undefined}
              disabled={reading}
              onClick={() => fileInput.current?.click()}
              onDragOver={(event: DragEvent) => {
                event.preventDefault()
                setDragging(true)
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(event: DragEvent) => {
                event.preventDefault()
                setDragging(false)
                void pickFile(event.dataTransfer.files[0])
              }}
            >
              <FileSpreadsheet aria-hidden="true" size={28} />
              <span className="import-drop__title">{reading ? 'Reading the file…' : 'Choose a spreadsheet'}</span>
              <span className="import-drop__hint">.xlsx, .xls or .csv · first row as headings · up to {MAX_ROWS} rows</span>
            </button>
            <input
              ref={fileInput}
              type="file"
              hidden
              accept=".xlsx,.xls,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv"
              onChange={(event) => {
                void pickFile(event.target.files?.[0])
                event.target.value = ''
              }}
            />
          </>
        )}

        {step === 1 && sheet && (
          <section className="drawer-card" aria-labelledby="import-columns-title">
            <h3 id="import-columns-title" className="drawer-card__title">
              {sheet.fileName} · {plural(sheet.rows.length, 'row')}
            </h3>
            <p className="drawer-card__empty">Untick the columns to leave out.</p>
            <ul className="import-columns">
              {sheet.headers.map((header) => {
                const on = kept.includes(header)
                return (
                  <li key={header}>
                    <label className="import-columns__item">
                      <Checkbox
                        className="day-item__box"
                        checked={on}
                        onCheckedChange={(checked) =>
                          setKept((current) => (checked ? sheet.headers.filter((h) => h === header || current.includes(h)) : current.filter((h) => h !== header)))
                        }
                      >
                        <CheckboxIndicator className="day-item__tick">
                          <Check aria-hidden="true" size={16} strokeWidth={3} />
                        </CheckboxIndicator>
                      </Checkbox>
                      <span>{header}</span>
                    </label>
                  </li>
                )
              })}
            </ul>
          </section>
        )}

        {step === 2 && (
          <div className="import-match">
            {(['name', 'phone', 'email'] as const).map((key) => (
              <Field key={key}>
                <FieldLabel>{key === 'name' ? 'Name column' : key === 'phone' ? 'Phone column' : 'Email column'}</FieldLabel>
                <Select items={options} value={match[key]} onValueChange={(value) => setMatch((current) => ({ ...current, [key]: String(value ?? NONE) }))}>
                  <SelectTrigger>
                    <SelectValue />
                    <ChevronDown aria-hidden="true" size={16} />
                  </SelectTrigger>
                  <SelectContent>
                    {options.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            ))}
            <p className="client-form__hint">
              The name and a phone or email are needed.
              {extra.length > 0 && ` ${extra.join(', ')} ${extra.length === 1 ? 'is' : 'are'} kept as custom fields.`}
            </p>
          </div>
        )}

        {step === 3 && sheet && (
          <>
            <Field>
              <FieldLabel>Import name</FieldLabel>
              <Input value={importName} maxLength={120} placeholder="e.g. Edappal clients, Nov 2026" onValueChange={(value) => { setImportName(value); setError(null) }} />
            </Field>
            <section className="drawer-card" aria-labelledby="import-preview-title">
              <h3 id="import-preview-title" className="drawer-card__title">
                First {Math.min(5, sheet.rows.length)} of {plural(sheet.rows.length, 'row')}
              </h3>
              <ul className="import-preview">
                {preview.map((r, i) => (
                  <li key={i}>
                    <p className="import-preview__name">{r.name || <span className="muted">No name: will be skipped</span>}</p>
                    <p className="import-preview__meta">
                      {[r.phone, r.email].filter(Boolean).join(' · ') || 'No phone or email: will be skipped'}
                      {Object.keys(r.customFields ?? {}).length > 0 && ` · ${plural(Object.keys(r.customFields ?? {}).length, 'custom field')}`}
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          </>
        )}

        {running && (
          <div className="import-progress" role="status">
            <p className="import-progress__label">
              Importing {progress.sent} of {progress.total}…
            </p>
            <div className="import-progress__bar">
              <span style={{ width: `${progress.total ? (progress.sent / progress.total) * 100 : 0}%` }} />
            </div>
            <p className="client-form__hint">Keep this open until it finishes.</p>
          </div>
        )}

        {step === 'done' && (
          <div className="import-done" role="status">
            <p className="import-done__title">{error ? 'Import stopped' : 'Import finished'}</p>
            <p className="import-done__summary">{importSummary({ addedCount: totals.added, duplicateCount: totals.duplicates, skippedCount: totals.skipped })}</p>
            {totals.skipped > 0 && <p className="client-form__hint">Skipped rows had no name, no phone or email, or a phone or email that could not be read.</p>}
          </div>
        )}
      </div>

      <div className="user-form__actions">
        {step === 'done' ? (
          <Button className="btn" data-variant="primary" type="button" onClick={onClose}>
            Done
          </Button>
        ) : (
          <>
            <Button
              className="btn"
              data-variant="neutral"
              type="button"
              disabled={running || reading}
              onClick={() => (typeof step === 'number' && step > 0 ? (setError(null), setStep((step - 1) as Step)) : onClose())}
            >
              {step === 0 ? 'Cancel' : 'Back'}
            </Button>
            {typeof step === 'number' && step > 0 && step < 3 && (
              <Button className="btn" data-variant="primary" type="button" onClick={next}>
                Next
              </Button>
            )}
            {(step === 3 || running) && (
              <Button className="btn" data-variant="primary" type="button" disabled={running} onClick={() => void run()}>
                {running ? 'Importing…' : `Import ${plural(sheet?.rows.length ?? 0, 'row')}`}
              </Button>
            )}
          </>
        )}
      </div>
    </>
  )
}
