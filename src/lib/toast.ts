import { createToaster } from '@ui-sdk/react/toast'

/**
 * The app's one toaster. Call it from anywhere after something happened:
 *   toast.success('Checklist submitted', { description: '…' })
 *   toast.error("Couldn't save")
 * `<Toaster />` (src/defaultcomponents/toast.tsx, mounted once in RootLayout) shows them.
 */
export const toast = createToaster()
