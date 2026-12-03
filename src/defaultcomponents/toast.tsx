import { Toast, ToastClose, ToastDescription, ToastRegion, ToastTitle } from '@ui-sdk/react/toast'
import { CircleAlert, CircleCheck, Info, TriangleAlert, X } from 'lucide-react'
import { toast } from '@/lib/toast'

/** Where toasts appear: bottom right on desktop, across the bottom on phones (design.md §5 Toast). */
export function Toaster() {
  return (
    <ToastRegion toaster={toast} side="bottom" align="end" className="toast-region">
      {() => (
        <Toast className="toast">
          <span className="toast__icon" aria-hidden="true">
            <CircleCheck data-show="success" size={20} />
            <CircleAlert data-show="error" size={20} />
            <TriangleAlert data-show="warning" size={20} />
            <Info data-show="info" size={20} />
          </span>
          <span className="toast__text">
            <ToastTitle className="toast__title" />
            <ToastDescription className="toast__description" />
          </span>
          <ToastClose className="toast__close" aria-label="Dismiss">
            <X aria-hidden="true" size={16} />
          </ToastClose>
        </Toast>
      )}
    </ToastRegion>
  )
}
