import { useState } from 'react'
import { Button } from '@ui-sdk/react/button'
import {
  Drawer,
  DrawerBackdrop,
  DrawerClose,
  DrawerContent,
  DrawerTitle,
} from '@ui-sdk/react/drawer'
import { Switch, SwitchThumb } from '@ui-sdk/react/switch'
import { X } from 'lucide-react'
import { savePermissions } from '@/api/permissions'
import { ApiError } from '@/api/session'
import { isLocked, lockedReason, MENU_KEYS, menuLabel, type MenuKey, type MenuRole } from '@/lib/menus'
import { MenuGlyph } from '@/modules/shell/menu-glyph'

type FormProps = {
  role: MenuRole
  menus: MenuKey[]
  onCancel: () => void
  onBusyChange: (busy: boolean) => void
  onSaved: (role: MenuRole, menus: MenuKey[]) => void
}

function PermissionsForm({ role, menus, onCancel, onBusyChange, onSaved }: FormProps) {
  const [on, setOn] = useState<ReadonlySet<MenuKey>>(() => new Set(menus))
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const changed = on.size !== menus.length || menus.some((key) => !on.has(key))
  const losesStaff = role !== 'staff' && !on.has('staff') && !on.has('salons')

  function toggle(key: MenuKey, checked: boolean) {
    setOn((current) => {
      const next = new Set(current)
      if (checked) next.add(key)
      else next.delete(key)
      return next
    })
  }

  async function save() {
    setPending(true)
    onBusyChange(true)
    setError(null)
    try {
      onSaved(role, await savePermissions(role, MENU_KEYS.filter((key) => on.has(key))))
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Something went wrong. Try again.')
    } finally {
      setPending(false)
      onBusyChange(false)
    }
  }

  return (
    <>
      <div className="user-drawer__body">
        <p className="menu-switches__intro">
          A menu that is off is hidden and blocked for everyone in this role, straight away.
        </p>
        <section className="drawer-card" aria-label="Menus">
          <ul className="menu-switches">
            {MENU_KEYS.map((key) => {
              const locked = isLocked(role, key)
              return (
                <li key={key} className="menu-switch">
                  <span className="menu-switch__icon" aria-hidden="true">
                    <MenuGlyph menu={key} size={18} />
                  </span>
                  <span className="menu-switch__text">
                    <span id={`menu-${key}`}>{menuLabel(key)}</span>
                    {locked && (
                      <span id={`menu-${key}-why`} className="menu-switch__why">
                        {lockedReason(key)}
                      </span>
                    )}
                  </span>
                  <Switch
                    className="switch"
                    aria-labelledby={`menu-${key}`}
                    aria-describedby={locked ? `menu-${key}-why` : undefined}
                    checked={on.has(key)}
                    disabled={locked || pending}
                    onCheckedChange={(checked) => toggle(key, checked)}
                  >
                    <SwitchThumb className="switch__thumb" />
                  </Switch>
                </li>
              )
            })}
          </ul>
        </section>
      </div>
      {(error || on.size === 0 || losesStaff) && (
        <div className="menu-switches__note">
          {error && <p className="alert__error" role="alert">{error}</p>}
          {on.size === 0 && <p role="status">Leave at least one menu on.</p>}
          {losesStaff && on.size > 0 && (
            <p role="status">With Staff and Salons &amp; Users both off, they cannot manage their staff.</p>
          )}
        </div>
      )}
      <div className="user-drawer__foot">
        <Button className="btn drawer-action" data-variant="neutral" type="button" disabled={pending} onClick={onCancel}>
          Cancel
        </Button>
        <Button
          className="btn drawer-action"
          data-variant="primary"
          type="button"
          disabled={pending || !changed || on.size === 0}
          onClick={() => void save()}
        >
          {pending ? 'Saving…' : 'Save'}
        </Button>
      </div>
    </>
  )
}

type PermissionsDrawerProps = {
  /** The role to show; null closes the drawer. */
  role: MenuRole | null
  roleName: string
  menus: MenuKey[]
  onClose: () => void
  onSaved: (role: MenuRole, menus: MenuKey[]) => void
}

/** The menus one role has (BR-42): switches, saved together. */
export function PermissionsDrawer({ role, roleName, menus, onClose, onSaved }: PermissionsDrawerProps) {
  const [busy, setBusy] = useState(false)
  // Keep showing the last role while the drawer animates closed.
  const [shown, setShown] = useState({ role, roleName, menus })
  const [prevRole, setPrevRole] = useState(role)
  if (role !== prevRole) {
    setPrevRole(role)
    if (role) setShown({ role, roleName, menus })
  }

  return (
    <Drawer side="right" open={role !== null} onOpenChange={(open) => { if (!open && !busy) onClose() }}>
      <DrawerBackdrop className="shell-drawer__backdrop" />
      <DrawerContent className="user-drawer">
        <div className="user-drawer__head user-drawer__head--compact">
          <DrawerTitle className="user-drawer__title">{shown.roleName} menus</DrawerTitle>
          <DrawerClose className="shell-icon-button" aria-label="Close menus" title="Close" disabled={busy}>
            <X aria-hidden="true" size={20} />
          </DrawerClose>
        </div>
        {shown.role && (
          <PermissionsForm
            key={`${shown.role}-${role !== null}`}
            role={shown.role}
            menus={shown.menus}
            onCancel={onClose}
            onBusyChange={setBusy}
            onSaved={onSaved}
          />
        )}
      </DrawerContent>
    </Drawer>
  )
}
