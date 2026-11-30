import { useState, type ReactNode } from 'react'
import {
  AlertDialog,
  AlertDialogBackdrop,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from '@ui-sdk/react/alert-dialog'
import { Button } from '@ui-sdk/react/button'

type AlertProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: ReactNode
  /** The confirming button's label, e.g. "Deactivate" or "Delete salon". */
  confirmLabel: string
  /** Shown on the confirming button while `onConfirm` runs. */
  pendingLabel?: string
  cancelLabel?: string
  /** `danger` for destructive actions (red confirm button). */
  tone?: 'danger' | 'primary'
  /**
   * Runs when the person confirms. The dialog stays open (buttons disabled) until it
   * settles: it closes on success, and on failure shows the error and stays open.
   */
  onConfirm: () => Promise<unknown>
}

/**
 * A confirmation dialog for actions that need a second look: deactivating a user,
 * deleting a salon. It interrupts, names the consequence, and waits for an answer.
 * Escape or Cancel backs out; the backdrop does nothing (alert dialog behaviour).
 */
export function Alert({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  pendingLabel,
  cancelLabel = 'Cancel',
  tone = 'danger',
  onConfirm,
}: AlertProps) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function change(next: boolean) {
    if (pending) return // never close mid-request
    if (!next) setError(null)
    onOpenChange(next)
  }

  async function confirm() {
    setPending(true)
    setError(null)
    try {
      await onConfirm()
      setPending(false)
      onOpenChange(false)
    } catch (caught) {
      setPending(false)
      setError(caught instanceof Error ? caught.message : 'Something went wrong. Try again.')
    }
  }

  return (
    <AlertDialog open={open} onOpenChange={change}>
      <AlertDialogBackdrop className="alert__backdrop" />
      <AlertDialogContent className="alert">
        <AlertDialogTitle className="alert__title">{title}</AlertDialogTitle>
        <AlertDialogDescription className="alert__description">{description}</AlertDialogDescription>
        {error && (
          <p className="alert__error" role="alert">
            {error}
          </p>
        )}
        <div className="alert__actions">
          <AlertDialogClose className="btn" data-variant="neutral" disabled={pending}>
            {cancelLabel}
          </AlertDialogClose>
          <Button
            className="btn"
            data-variant={tone}
            type="button"
            disabled={pending}
            pendingAnnouncement={pendingLabel ?? confirmLabel}
            onClick={() => void confirm()}
          >
            {pending ? (pendingLabel ?? confirmLabel) : confirmLabel}
          </Button>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  )
}
