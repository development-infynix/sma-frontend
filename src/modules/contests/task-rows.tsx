import { useEffect, useRef, useState } from 'react'
import { Field, FieldLabel } from '@ui-sdk/react/field'
import { Input } from '@ui-sdk/react/input'
import { Camera, Plus, X } from 'lucide-react'
import type { ContestKind } from '@/api/contests'
import { UPLOAD_MAX_BYTES, UPLOAD_MAX_LABEL } from '@/lib/upload-limit'
import { countOf, newTask, type TaskRow } from './tasks'

const MAX_TASKS = 20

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
    const fits = file.size <= UPLOAD_MAX_BYTES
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
      <div className={product ? 'contest-tiles' : 'contest-task-rows'}>
        {rows.map((row, index) => {
          const name = `Task ${index + 1}`
          const of = <span className="visually-hidden">of task {index + 1}</span>
          return (
            <fieldset key={row.key} className={product ? 'contest-tile' : 'contest-task-row'} disabled={disabled}>
              <legend className={product ? 'visually-hidden' : undefined}>{name}</legend>
              {product && (
                <div className="contest-tile__picture">
                  {row.image ? (
                    <>
                      <img src={row.image.url} alt={`${name} product`} />
                      <button type="button" className="contest-tile__clear" aria-label={`Remove image of task ${index + 1}`} onClick={() => set(row.key, { image: null })}>
                        Remove image
                      </button>
                    </>
                  ) : (
                    <label className="contest-tile__add">
                      <Camera aria-hidden="true" size={28} />
                      <span>Add image</span>
                      <span className="role-card__meta">Optional, up to {UPLOAD_MAX_LABEL}</span>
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
              {rows.length > 1 && (
                <button type="button" className="contest-task__remove" aria-label={`Remove task ${index + 1}`} title="Remove task" onClick={() => onChange(rows.filter((each) => each !== row))}>
                  <X aria-hidden="true" size={16} />
                </button>
              )}
              <div className="contest-task__fields">
                <Field name={`task-${index}-title`}>
                  <FieldLabel>{product ? 'Product' : 'Service'}{' '}{of}</FieldLabel>
                  <Input
                    autoFocus={index > 0 && !row.id && row.title === ''}
                    maxLength={100}
                    placeholder={product ? 'For example: Argan shampoo' : 'For example: Keratin treatment'}
                    value={row.title}
                    onValueChange={(value) => set(row.key, { title: String(value) })}
                  />
                </Field>
                <Field name={`task-${index}-count`}>
                  <FieldLabel>Count{' '}{of}</FieldLabel>
                  <Input
                    aria-invalid={(row.count.trim() !== '' && countOf(row) === null) || undefined}
                    inputMode="numeric"
                    maxLength={4}
                    placeholder="70"
                    value={row.count}
                    onValueChange={(value) => set(row.key, { count: String(value) })}
                  />
                </Field>
                {row.count.trim() !== '' && countOf(row) === null && <p className="user-form__error" role="alert">The count is a whole number from 1 to 9999.</p>}
                {tooBig === row.key && <p className="user-form__error" role="alert">The image can be at most {UPLOAD_MAX_LABEL}.</p>}
              </div>
            </fieldset>
          )
        })}
        {rows.length < MAX_TASKS && (
          <button type="button" className={product ? 'contest-tile contest-tile--new' : 'list-editor__add'} disabled={disabled} onClick={() => onChange([...rows, newTask()])}>
            <Plus aria-hidden="true" size={16} /> Add task
          </button>
        )}
      </div>
    </section>
  )
}
