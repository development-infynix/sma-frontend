import { Fragment, useState, type FormEvent } from 'react'
import { Button } from '@ui-sdk/react/button'
import { Drawer, DrawerBackdrop, DrawerClose, DrawerContent, DrawerTitle } from '@ui-sdk/react/drawer'
import { Switch, SwitchThumb } from '@ui-sdk/react/switch'
import { X } from 'lucide-react'
import { getContestSettings, saveContestSettings, type ContestSettings } from '@/api/contests'
import { ApiError } from '@/api/session'
import { Loader } from '@/defaultcomponents/loader'
import { toast } from '@/lib/toast'
import { useLoad } from '@/lib/use-load'

/** Without `key` it is shown only. `warning`: while on. */
type Rule = { key?: keyof ContestSettings; name: string; on?: string; off: string; warning?: string }
const GROUPS: Array<{ title: string; rules: Rule[] }> = [
  {
    title: 'Who can host contests',
    rules: [
      {
        key: 'clusterHost',
        name: 'Cluster managers',
        on: 'Cluster managers can create contests for their own salons.',
        off: 'Cluster managers cannot create contests.',
      },
      {
        key: 'managersHost',
        name: 'Salon managers',
        on: 'Salon managers can create contests for their own salon. They do not check the work.',
        off: 'Salon managers cannot create contests.',
      },
    ],
  },
  {
    title: 'Who checks the work',
    rules: [
      {
        key: 'clusterCheck',
        name: 'Cluster managers',
        on: 'Cluster managers or admin verify or reject the work from their salons.',
        off: 'Only admin verifies or rejects. Cluster managers can only view the work.',
      },
    ],
  },
  {
    title: 'Contestants',
    rules: [
      { key: 'staffJoin', name: 'Staff', on: 'Staff can participate.', off: 'Staff cannot join contests. Those already in one go on.' },
      {
        key: 'managersJoin',
        name: 'Salon managers',
        on: 'Salon managers can participate.',
        off: 'Salon managers cannot join contests. Those already in one go on.',
        warning: 'Salon managers can only participate in product-based contests.',
      },
      { name: 'Cluster managers', off: 'Cluster managers cannot participate.' },
    ],
  },
  {
    title: 'Proof',
    rules: [
      { key: 'proofRequired', name: 'Proof required', on: 'Every task needs at least one file: an image, PDF, Excel or Word.', off: 'Files are optional.' },
    ],
  },
]

/** Admin: who may host contests, check the work and participate, and the proof submitted work needs. */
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
  const changed = GROUPS.some((group) => group.rules.some(({ key }) => key && draft[key] !== saved[key]))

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
            {group.rules.map(({ key, name, on, off, warning }) => {
              const checked = key ? draft[key] : false
              const id = `contest-${key ?? 'cluster-join'}`
              return (
                <Fragment key={id}>
                  <div className="deep-clean-form__part deep-clean-form__box">
                    <div className="deep-clean-form__box-text">
                      <h3 id={id}>{name}</h3>
                      <p id={`${id}-why`} className="menu-switch__why">{checked ? on : off}</p>
                    </div>
                    <Switch
                      className="switch"
                      aria-labelledby={id}
                      aria-describedby={`${id}-why`}
                      checked={checked}
                      disabled={pending || !key}
                      onCheckedChange={(next) => key && setDraft({ ...draft, [key]: next })}
                    >
                      <SwitchThumb className="switch__thumb" />
                    </Switch>
                  </div>
                  {warning && checked && <p className="user-form__warning" role="status">{warning}</p>}
                </Fragment>
              )
            })}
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
