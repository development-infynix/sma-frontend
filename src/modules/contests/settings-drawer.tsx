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
    title: 'Who can host contests',
    rules: [
      {
        key: 'clusterHost',
        name: 'Cluster managers',
        on: 'Cluster managers can create contests for their own salons.',
        off: 'Cluster managers check the work, but cannot create contests.',
      },
      {
        key: 'managersHost',
        name: 'Salon managers',
        on: 'Salon managers can create contests for their own salon. The work is still checked by the cluster manager or admin.',
        off: 'Salon managers cannot create contests.',
      },
    ],
  },
  {
    title: 'Proof',
    rules: [
      { key: 'proofRequired', name: 'Proof required', on: 'Every task needs at least one file: an image, PDF, Excel or Word.', off: 'Files are optional.' },
    ],
  },
]

/** Shown only: it cannot be changed here. */
const CONTESTANTS = [
  { name: 'Staff', on: true },
  { name: 'Salon managers', on: false },
  { name: 'Cluster managers', on: false },
]

/** Admin: who may host contests, and the proof submitted work needs. */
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
        <section className="deep-clean-form__part" aria-label="Contestants">
          <h3>Contestants</h3>
          <p className="menu-switch__why">Only staff can participate in contests. This cannot be changed.</p>
          {CONTESTANTS.map(({ name, on }) => (
            <div key={name} className="deep-clean-form__part deep-clean-form__box">
              <div className="deep-clean-form__box-text">
                <h3>{name}</h3>
                <p className="menu-switch__why">{on ? 'Can participate.' : 'Cannot participate.'}</p>
              </div>
              <Switch className="switch" aria-label={`${name} can participate`} checked={on} disabled>
                <SwitchThumb className="switch__thumb" />
              </Switch>
            </div>
          ))}
        </section>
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
