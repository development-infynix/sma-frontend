import { useState, type FormEvent } from 'react'
import { Button } from '@ui-sdk/react/button'
import { Drawer, DrawerBackdrop, DrawerClose, DrawerContent, DrawerTitle } from '@ui-sdk/react/drawer'
import { Radio, RadioGroup, RadioIndicator } from '@ui-sdk/react/radio'
import { Switch, SwitchThumb } from '@ui-sdk/react/switch'
import { X } from 'lucide-react'
import { getDeepCleanSettings, saveDeepCleanSettings, type DeepCleanSettings } from '@/api/deepclean'
import { ApiError } from '@/api/session'
import { Loader } from '@/defaultcomponents/loader'
import { toast } from '@/lib/toast'
import { useLoad } from '@/lib/use-load'

const APPROVALS = [
  { value: 'both', label: 'Cluster manager, then admin', hint: 'Both approve before the points are given.' },
  { value: 'cluster', label: 'Cluster manager only', hint: 'Their approval is final. Salons with no cluster manager are still approved by admin.' },
  { value: 'admin', label: 'Admin only', hint: 'Admin approves alone. Cluster managers can only view.' },
] as const
type Approval = (typeof APPROVALS)[number]['value']
const approvalOf = ({ adminApproval, clusterApproval }: DeepCleanSettings): Approval => (!clusterApproval ? 'admin' : adminApproval ? 'both' : 'cluster')

/** Admin: how deep cleans are approved, and whether photos are needed. */
export function SettingsDrawer({ open, onClose, onSaved }: { open: boolean; onClose: () => void; onSaved: () => void }) {
  const [busy, setBusy] = useState(false)
  const settings = useLoad(open ? 'settings' : null, getDeepCleanSettings)
  return (
    <Drawer side="right" open={open} onOpenChange={(next, details) => {
      if (next) return
      if (busy) details.cancel()
      else onClose()
    }}>
      <DrawerBackdrop className="shell-drawer__backdrop" />
      <DrawerContent className="user-drawer">
        <div className="user-drawer__head user-drawer__head--compact">
          <DrawerTitle className="user-drawer__title">Deep clean settings</DrawerTitle>
          <DrawerClose className="shell-icon-button" aria-label="Close deep clean settings" title="Close" disabled={busy}>
            <X aria-hidden="true" size={20} />
          </DrawerClose>
        </div>
        {settings.data ? (
          <SettingsForm saved={settings.data} onBusyChange={setBusy} onClose={onClose} onSaved={onSaved} />
        ) : (
          <div className="user-drawer__body">
            {settings.error ? <p className="user-form__error" role="alert">{settings.error}</p> : <Loader label="Loading settings…" />}
          </div>
        )}
      </DrawerContent>
    </Drawer>
  )
}

function SettingsForm({ saved, onBusyChange, onClose, onSaved }: {
  saved: DeepCleanSettings
  onBusyChange: (busy: boolean) => void
  onClose: () => void
  onSaved: () => void
}) {
  const [approval, setApproval] = useState(approvalOf(saved))
  const adminApproval = approval !== 'cluster'
  const [photosRequired, setPhotosRequired] = useState(saved.photosRequired)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const changed = approval !== approvalOf(saved) || photosRequired !== saved.photosRequired

  async function save(event: FormEvent) {
    event.preventDefault()
    if (!changed || pending) return
    setPending(true)
    onBusyChange(true)
    setError(null)
    try {
      await saveDeepCleanSettings({ adminApproval, clusterApproval: approval !== 'admin', photosRequired })
      toast.success('Deep clean settings saved')
      onBusyChange(false)
      onSaved()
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
        <section className="deep-clean-form__part">
          <h3 id="deep-clean-approvals">Approval</h3>
          <RadioGroup
            className="report-settings__chain-options"
            aria-labelledby="deep-clean-approvals"
            value={approval}
            disabled={pending}
            onValueChange={(next) => setApproval(next as Approval)}
          >
            {APPROVALS.map((option) => (
              <label key={option.value} className="report-settings__chain-option" data-selected={approval === option.value || undefined}>
                <Radio value={option.value}><RadioIndicator /></Radio>
                <span>
                  <strong>{option.label}</strong>
                  <span className="menu-switch__why">{option.hint}</span>
                </span>
              </label>
            ))}
          </RadioGroup>
          {saved.adminApproval && !adminApproval && (
            <p className="event-form__hint" role="status">Once saved, deep cleans waiting for admin are approved and give their points.</p>
          )}
        </section>
        <section className="deep-clean-form__part deep-clean-form__box">
          <div className="deep-clean-form__box-text">
            <h3 id="deep-clean-photos-required">Photos required</h3>
            <p id="deep-clean-photos-why" className="menu-switch__why">
              {photosRequired ? 'The salon manager needs at least one before and after photo to submit.' : 'The salon manager may add photos, but can submit without them.'}
            </p>
          </div>
          <Switch className="switch" aria-labelledby="deep-clean-photos-required" aria-describedby="deep-clean-photos-why" checked={photosRequired} disabled={pending} onCheckedChange={setPhotosRequired}>
            <SwitchThumb className="switch__thumb" />
          </Switch>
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
