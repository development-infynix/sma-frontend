import { useEffect, useRef, useState } from 'react'
import { Field, FieldLabel } from '@ui-sdk/react/field'
import { Input } from '@ui-sdk/react/input'
import { Camera, Plus, X } from 'lucide-react'
import type { ContestKind } from '@/api/contests'
import { countOf, newTask, type TaskRow } from './tasks'

const MAX_TASKS = 20
const MAX_BYTES = 10 * 1024 * 1024

/** What each person has to complete: a product (with an image, if wanted) or a service, and how many. */
export function TaskRows({ kind, rows, disabled, onChange }: {
  kind: ContestKind
  rows: TaskRow[]
  disabled: boolean
  onChange: (rows: TaskRow[]) => void
}) {
  const [tooBig, setTooBig] = useState<string | null>(null)
  // The previews are freed when the form closes.
  const urls = useRef<string[]>([])
  useEffect(() => () => urls.current.forEach((url) => URL.revokeObjectURL(url)), [])
  const product = kind === 'product'
  const set = (key: string, changes: Partial<TaskRow>) => onChange(rows.map((row) => (row.key === key ? { ...row, ...changes } : row)))

  function choose(key: string, file: File | undefined) {
    if (!file) return
    const fits = file.size <= MAX_BYTES
    setTooBig(fits ? null : key)
    if (!fits) return
    const url = URL.createObjectURL(file)
    urls.current.push(url)
    set(key, { image: { url, file } })
  }

  return (
    <section className="deep-clean-form__part" aria-labelledby="contest-tasks">
      <h3 id="contest-tasks">Tasks</h3>
      <p className="event-form__hint">Each person completes every task. The count is for each person.</p>
      {rows.map((row, index) => {
        const name = `Task ${index + 1}`
        return (
          <fieldset key={row.key} className="contest-task-row" disabled={disabled}>
            <legend>{name}</legend>
            {rows.length > 1 && (
              <button type="button" className="contest-remove contest-task-row__remove" aria-label={`Remove task ${index + 1}`} title="Remove" onClick={() => onChange(rows.filter((each) => each !== row))}>
                <X aria-hidden="true" size={16} />
              </button>
            )}
            <div className="contest-task-row__fields" data-image={product || undefined}>
              {product && (
                <div className="contest-photos">
                  {row.image ? (
                    <span className="contest-photos__one">
                      <img src={row.image.url} alt={`${name} product`} />
                      <button type="button" aria-label={`Remove image of task ${index + 1}`} title="Remove" onClick={() => set(row.key, { image: null })}>
                        <X aria-hidden="true" size={14} />
                      </button>
                    </span>
                  ) : (
                    <label className="deep-clean__photo-add contest-photos__add" title="Optional">
                      <Camera aria-hidden="true" size={22} />
                      <span>Image</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        aria-label={`Image of task ${index + 1} (optional)`}
                        onChange={(event) => {
                          choose(row.key, event.target.files?.[0])
                          event.target.value = ''
                        }}
                      />
                    </label>
                  )}
                </div>
              )}
              <Field name={`task-${index}-title`}>
                <FieldLabel>{product ? 'Product' : 'Service'}{' '}<span className="visually-hidden">of task {index + 1}</span></FieldLabel>
                <Input
                  autoFocus={index > 0 && !row.id && row.title === ''}
                  maxLength={100}
                  placeholder={product ? 'For example: Argan shampoo' : 'For example: Keratin treatment'}
                  value={row.title}
                  onValueChange={(value) => set(row.key, { title: String(value) })}
                />
              </Field>
              <Field name={`task-${index}-count`}>
                <FieldLabel>Count{' '}<span className="visually-hidden">of task {index + 1}</span></FieldLabel>
                <Input
                  aria-invalid={(row.count.trim() !== '' && countOf(row) === null) || undefined}
                  inputMode="numeric"
                  maxLength={4}
                  placeholder="70"
                  value={row.count}
                  onValueChange={(value) => set(row.key, { count: String(value) })}
                />
              </Field>
            </div>
            {row.count.trim() !== '' && countOf(row) === null && <p className="user-form__error" role="alert">The count is a whole number from 1 to 9999.</p>}
            {tooBig === row.key && <p className="user-form__error" role="alert">The image can be at most 10 MB.</p>}
          </fieldset>
        )
      })}
      {rows.length < MAX_TASKS && (
        <button type="button" className="list-editor__add" disabled={disabled} onClick={() => onChange([...rows, newTask()])}>
          <Plus aria-hidden="true" size={16} /> Add task
        </button>
      )}
    </section>
  )
}
