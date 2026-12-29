import { useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { Button } from '@ui-sdk/react/button'
import { Field, FieldLabel } from '@ui-sdk/react/field'
import { Input } from '@ui-sdk/react/input'
import { Minus, Plus } from 'lucide-react'
import { ApiError } from '@/api/session'
import { createReport, updateReport, uploadReportFile, type Report, type ReportInput } from '@/api/reports'
import { todayInKolkata } from '@/lib/dates'
import { tooBig, UPLOAD_MAX_LABEL } from '@/lib/upload-limit'

export function ReportForm({
  report,
  onSaved,
  onCancel,
  onAlreadyFiled,
}: {
  report?: Report
  onSaved: (report: Report) => void
  onCancel: () => void
  /** A new report answered 409: today's report was already filed elsewhere (another tab or device). */
  onAlreadyFiled?: (message: string) => void
}) {
  const [today] = useState(todayInKolkata)
  const [date, setDate] = useState(report?.date ?? today)
  const [points, setPoints] = useState(() => report?.reports.length
    ? report.reports.map((value, id) => ({ id, value }))
    : [{ id: 0, value: '' }])
  const nextPointId = useRef(points.length)
  const [attachmentMode, setAttachmentMode] = useState<'none' | 'url' | 'file'>(report?.attachment?.type === 'url' ? 'url' : report?.attachment?.type === 'file' ? 'file' : 'none')
  const [attachmentUrl, setAttachmentUrl] = useState(report?.attachment?.type === 'url' ? report.attachment.url : '')
  const [uploaded, setUploaded] = useState<{ key: string; name: string; size: number; contentType: string } | null>(null)
  const [uploading, setUploading] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function addPoint(afterIndex = points.length - 1) {
    if (points.length >= 100) return
    const point = { id: nextPointId.current++, value: '' }
    setPoints((current) => {
      const next = [...current]
      next.splice(afterIndex + 1, 0, point)
      return next
    })
    requestAnimationFrame(() => document.querySelector<HTMLInputElement>(`[data-report-point="${point.id}"]`)?.focus())
  }

  function setPoint(id: number, value: string) {
    setPoints((current) => current.map((point) => point.id === id ? { ...point, value } : point))
  }

  function removePoint(id: number) {
    setPoints((current) => current.length > 1 ? current.filter((point) => point.id !== id) : current)
  }

  function pointKey(event: KeyboardEvent<HTMLInputElement>, index: number, id: number) {
    if (event.key === 'Enter') {
      event.preventDefault()
      addPoint(index)
    }
    if (event.key === 'Backspace' && !points[index]?.value && points.length > 1) {
      event.preventDefault()
      removePoint(id)
    }
  }

  async function upload(file: File | undefined) {
    if (!file) return
    if (tooBig(file)) return setError(`The file can be at most ${UPLOAD_MAX_LABEL}.`)
    setUploading(true)
    setError(null)
    try {
      setUploaded(await uploadReportFile(file))
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Could not upload the file.')
    } finally {
      setUploading(false)
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (date !== today) {
      setError('Reports can only be filed for today.')
      return
    }
    const trimmed = points.map((point) => point.value.trim()).filter(Boolean)
    if (!trimmed.length) {
      setError('Add at least one work.')
      return
    }
    if (attachmentMode === 'url' && !attachmentUrl.trim()) {
      setError('Enter a link.')
      return
    }
    if (attachmentMode === 'file' && !uploaded && report?.attachment?.type !== 'file') {
      setError('Choose a file.')
      return
    }
    const input: ReportInput = {
      date,
      reports: trimmed,
      attachmentMode: report ? (attachmentMode === 'none' ? 'none' : attachmentMode === 'url' ? 'url' : uploaded ? 'file' : 'keep') : attachmentMode,
      ...(attachmentMode === 'url' ? { attachmentUrl: attachmentUrl.trim() } : {}),
      ...(attachmentMode === 'file' && uploaded ? {
        attachmentKey: uploaded.key,
        attachmentName: uploaded.name,
      } : {}),
    }
    setPending(true)
    setError(null)
    try {
      const saved = report ? await updateReport(report.id, input) : await createReport(input)
      onSaved(saved)
    } catch (caught) {
      if (!report && onAlreadyFiled && caught instanceof ApiError && caught.status === 409) {
        onAlreadyFiled(caught.message)
        return
      }
      setError(caught instanceof ApiError ? caught.message : 'Could not save the report.')
    } finally {
      setPending(false)
    }
  }

  return (
    <form className="user-form report-form" onSubmit={submit}>
      <div className="user-form__body">
        {error && <p className="user-form__error" role="alert">{error}</p>}
        <Field name="report-date">
          <FieldLabel>Report date</FieldLabel>
          <Input
            type="date"
            value={date}
            min={today}
            max={today}
            disabled={pending}
            onValueChange={(value) => setDate(String(value))}
          />
        </Field>
        <div className="report-form__works">
          {points.map((point, index) => (
            <div className="report-form__point" key={point.id}>
              <Field name={`work-${point.id}`}>
                <FieldLabel>Point {index + 1}</FieldLabel>
                <Input
                  data-report-point={point.id}
                  value={point.value}
                  maxLength={5000}
                  disabled={pending}
                  placeholder={index === 0 ? 'What did you do?' : 'Another work'}
                  onValueChange={(value) => setPoint(point.id, String(value))}
                  onKeyDown={(event) => pointKey(event, index, point.id)}
                />
              </Field>
              <div className="report-form__point-actions">
                {index < points.length - 1 && (
                  <Button
                    className="shell-icon-button report-form__point-control report-form__point-remove"
                    type="button"
                    aria-label={`Remove point ${index + 1}`}
                    title={`Remove point ${index + 1}`}
                    disabled={pending}
                    onClick={() => removePoint(point.id)}
                  >
                    <Minus aria-hidden="true" size={18} />
                  </Button>
                )}
                {index === points.length - 1 && (
                  <Button
                    className="shell-icon-button report-form__point-control report-form__point-add"
                    type="button"
                    aria-label="Add point"
                    title="Add point"
                    disabled={pending || points.length >= 100}
                    onClick={() => addPoint()}
                  >
                    <Plus aria-hidden="true" size={18} />
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
        <fieldset className="report-form__attachment">
          <legend>Attachment</legend>
          <div className="report-form__attachment-tabs" role="radiogroup" aria-label="Attachment type">
            {(['none', 'url', 'file'] as const).map((mode) => (
              <label key={mode} data-selected={attachmentMode === mode || undefined}>
                <input
                  type="radio"
                  name="attachment-mode"
                  value={mode}
                  checked={attachmentMode === mode}
                  onChange={() => setAttachmentMode(mode)}
                  disabled={pending}
                />
                {mode === 'none' ? 'None' : mode === 'url' ? 'Link' : 'Upload'}
              </label>
            ))}
          </div>
          {attachmentMode === 'url' && (
            <Field name="attachmentUrl">
              <FieldLabel>Link</FieldLabel>
              <Input
                type="url"
                value={attachmentUrl}
                placeholder="https://"
                disabled={pending}
                onValueChange={(value) => setAttachmentUrl(String(value))}
              />
            </Field>
          )}
          {attachmentMode === 'file' && (
            <div className="report-form__file">
              <input
                type="file"
                accept=".pdf,.jpg,.jpeg,.png,.webp,.gif,.heic,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.csv,.txt"
                disabled={pending || uploading}
                onChange={(event) => void upload(event.target.files?.[0])}
              />
              {!uploaded && report?.attachment?.type !== 'file' && <p className="muted">Up to {UPLOAD_MAX_LABEL}</p>}
              {uploaded && <p className="muted">{uploaded.name} · {Math.ceil(uploaded.size / 1024)} KB</p>}
              {!uploaded && report?.attachment?.type === 'file' && (
                <p className="muted">Keep {report.attachment.name}, or choose a replacement (up to {UPLOAD_MAX_LABEL}).</p>
              )}
            </div>
          )}
        </fieldset>
      </div>
      <div className="user-drawer__foot">
        <Button className="btn drawer-action" data-variant="secondary" type="button" onClick={onCancel} disabled={pending}>
          Cancel
        </Button>
        <Button className="btn drawer-action" data-variant="primary" type="submit" disabled={pending || uploading}>
          {pending ? 'Saving…' : report ? 'Save report' : 'Submit report'}
        </Button>
      </div>
    </form>
  )
}
