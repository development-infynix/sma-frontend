import { useState, type FormEvent } from 'react'
import { Button } from '@ui-sdk/react/button'
import { Drawer, DrawerBackdrop, DrawerClose, DrawerContent, DrawerTitle } from '@ui-sdk/react/drawer'
import { Switch, SwitchThumb } from '@ui-sdk/react/switch'
import { X } from 'lucide-react'
import { getContestSettings, saveContestSettings, type ContestSettings } from '@/api/contests'
import { ApiError } from '@/api/session'
import { Loader } from '@/defaultcomponents/loader'
import { toast } from '@/lib/toast'
import { useLoad } from '@/lib/use-load'

type Rule = { key: keyof ContestSettings; name: string; on: string; off: string }
const GROUPS: Array<{ title: string; rules: Rule[] }> = [
  {
    title: 'Submitting for others',
    rules: [
      {
        key: 'managersSubmit',
        name: 'Salon managers submit for their staff',
        on: 'A salon manager can submit work for the staff of their salon.',
        off: 'Salon managers submit only their own work, in product contests.',
      },
      {
        key: 'clusterSubmit',
        name: 'Cluster managers submit for their salons',
        on: 'A cluster manager can submit work for anyone taking part at their salons.',
        off: 'Cluster managers only check the work.',
      },
    ],
  },
  {
    title: 'Proof',
    rules: [
      { key: 'photoRequired', name: 'Photo required', on: 'Every submission needs at least one photo.', off: 'Photos are optional.' },
      { key: 'billRequired', name: 'Bill number or note required', on: 'Every submission needs a bill number or a note.', off: 'The bill number or note is optional.' },
    ],
  },
]

/** Admin: who may submit work for someone else, and the proof it needs. */
export function SettingsDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [busy, setBusy] = useState(false)
  const settings = useLoad(open ? 'settings' : null, getContestSettings)
  return (
    <Drawer side="right" open={open} onOpenChange={(next, details) => {
      if (next) return
      if (busy) details.cancel()
      else onClose()
    }}>
      <DrawerBackdrop className="shell-drawer__backdrop" />
      <DrawerContent className="user-drawer">
        <div className="user-drawer__head user-drawer__head--compact">
          <DrawerTitle className="user-drawer__title">Contest settings</DrawerTitle>
          <DrawerClose className="shell-icon-button" aria-label="Close contest settings" title="Close" disabled={busy}>
            <X aria-hidden="true" size={20} />
          </DrawerClose>
        </div>
        {settings.data ? (
          <SettingsForm saved={settings.data} onBusyChange={setBusy} onClose={onClose} />
        ) : (
          <div className="user-drawer__body">
            {settings.error ? <p className="user-form__error" role="alert">{settings.error}</p> : <Loader label="Loading settings…" />}
          </div>
        )}
      </DrawerContent>
    </Drawer>
  )
}

function SettingsForm({ saved, onBusyChange, onClose }: { saved: ContestSettings; onBusyChange: (busy: boolean) => void; onClose: () => void }) {
  const [draft, setDraft] = useState(saved)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const changed = GROUPS.some((group) => group.rules.some((rule) => draft[rule.key] !== saved[rule.key]))

  async function save(event: FormEvent) {
    event.preventDefault()
    if (!changed || pending) return
    setPending(true)
    onBusyChange(true)
    setError(null)
    try {
      await saveContestSettings(draft)
      toast.success('Contest settings saved')
      onBusyChange(false)
      onClose()
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Could not save. Try again.')
      setPending(false)
      onBusyChange(false)
    }
  }

  return (
    <form className="user-form deep-clean-form" onSubmit={(event) => void save(event)} noValidate>
      <div className="user-form__body">
        {error && <p className="user-form__error" role="alert">{error}</p>}
        {GROUPS.map((group) => (
          <section key={group.title} className="deep-clean-form__part" aria-label={group.title}>
            <h3>{group.title}</h3>
            {group.rules.map((rule) => (
              <div key={rule.key} className="deep-clean-form__part deep-clean-form__box">
                <div className="deep-clean-form__box-text">
                  <h3 id={`contest-${rule.key}`}>{rule.name}</h3>
                  <p id={`contest-${rule.key}-why`} className="menu-switch__why">{draft[rule.key] ? rule.on : rule.off}</p>
                </div>
                <Switch
                  className="switch"
                  aria-labelledby={`contest-${rule.key}`}
                  aria-describedby={`contest-${rule.key}-why`}
                  checked={draft[rule.key]}
                  disabled={pending}
                  onCheckedChange={(on) => setDraft({ ...draft, [rule.key]: on })}
                >
                  <SwitchThumb className="switch__thumb" />
                </Switch>
              </div>
            ))}
          </section>
        ))}
      </div>
      <div className="user-drawer__foot">
        <Button className="btn drawer-action" data-variant="neutral" type="button" disabled={pending} onClick={onClose}>Cancel</Button>
        <Button className="btn drawer-action" data-variant="primary" type="submit" disabled={pending || !changed}>
          {pending ? 'Saving…' : 'Save'}
        </Button>
      </div>
    </form>
  )
}
