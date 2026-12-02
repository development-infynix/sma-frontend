import { useState } from 'react'
import { Button } from '@ui-sdk/react/button'
import { MdHistory } from 'react-icons/md'
import { SettingsLogDrawer } from './settings-log-drawer'

/** Opens the Settings activity log; sits right of the page's create action. */
export function LogButton() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button
        className="btn settings-tabs__action settings-tabs__action--icon"
        data-variant="secondary"
        aria-label="Logs"
        title="Logs"
        onClick={() => setOpen(true)}
      >
        <MdHistory aria-hidden="true" size={20} />
      </Button>
      <SettingsLogDrawer open={open} onOpenChange={setOpen} />
    </>
  )
}
