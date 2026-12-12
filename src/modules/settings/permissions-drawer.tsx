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
import {
  ACTIVE_MENU_KEYS,
  isDisabledMenu,
  isLocked,
  isTabKey,
  lockedReason,
  MENU_KEYS,
  menuLabel,
  PERMISSION_KEYS,
  tabLabel,
  tabsOf,
  type MenuKey,
  type MenuRole,
  type PermissionKey,
} from '@/lib/menus'
import { MenuGlyph } from '@/modules/shell/menu-glyph'

type FormProps = {
  role: MenuRole
  menus: PermissionKey[]
  onCancel: () => void
  onBusyChange: (busy: boolean) => void
  onSaved: (role: MenuRole, menus: PermissionKey[]) => void
}

function PermissionsForm({ role, menus, onCancel, onBusyChange, onSaved }: FormProps) {
  const [on, setOn] = useState<ReadonlySet<PermissionKey>>(() => new Set(menus))
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const changed = on.size !== menus.length || menus.some((key) => !on.has(key))
  // Disabled menus keep their saved setting, but do not count as a menu left on.
  const noneOn = !ACTIVE_MENU_KEYS.some((key) => on.has(key))
  const salesWithoutTab = on.has('sales') && tabsOf('sales').every((tab) => !on.has(tab))

  function toggle(key: PermissionKey, checked: boolean) {
    setOn((current) => {
      const next = new Set(current)
      if (checked) {
        next.add(key)
      } else {
        next.delete(key)
        // A menu's tabs go with it.
        if (!isTabKey(key)) for (const tab of tabsOf(key as MenuKey)) next.delete(tab)
      }
      return next
    })
  }

  async function save() {
    setPending(true)
    onBusyChange(true)
    setError(null)
    try {
      onSaved(role, await savePermissions(role, PERMISSION_KEYS.filter((key) => on.has(key))))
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
              const unbuilt = isDisabledMenu(key)
              const locked = unbuilt || isLocked(role, key)
              const tabs = tabsOf(key)
              return (
                <li key={key} className="menu-switch-group">
                  <div className="menu-switch" data-disabled={unbuilt || undefined}>
                    <span className="menu-switch__icon" aria-hidden="true">
                      <MenuGlyph menu={key} size={18} />
                    </span>
                    <span className="menu-switch__text">
                      <span id={`menu-${key}`}>{menuLabel(key)}</span>
                      {locked && (
                        <span id={`menu-${key}-why`} className="menu-switch__why">
                          {unbuilt ? 'Not available yet.' : lockedReason(role, key)}
                        </span>
                      )}
                    </span>
                    <Switch
                      className="switch"
                      aria-labelledby={`menu-${key}`}
                      aria-describedby={locked ? `menu-${key}-why` : undefined}
                      checked={!unbuilt && on.has(key)}
                      disabled={locked || pending}
                      onCheckedChange={(checked) => toggle(key, checked)}
                    >
                      <SwitchThumb className="switch__thumb" />
                    </Switch>
                  </div>
                  {tabs.length > 0 && (
                    <ul className="menu-switches menu-switches--tabs" aria-label={`${menuLabel(key)} tabs`}>
                      {tabs.map((tab) => {
                        const tabLocked = isLocked(role, tab)
                        return (
                          <li key={tab} className="menu-switch menu-switch--tab">
                            <span className="menu-switch__text">
                              <span id={`menu-${tab}`}>{tabLabel(tab)}</span>
                              {tabLocked && (
                                <span id={`menu-${tab}-why`} className="menu-switch__why">
                                  {lockedReason(role, tab)}
                                </span>
                              )}
                            </span>
                            <Switch
                              className="switch"
                              aria-labelledby={`menu-${tab}`}
                              aria-describedby={tabLocked ? `menu-${tab}-why` : undefined}
                              checked={on.has(tab)}
                              disabled={tabLocked || pending || !on.has(key)}
                              onCheckedChange={(checked) => toggle(tab, checked)}
                            >
                              <SwitchThumb className="switch__thumb" />
                            </Switch>
                          </li>
                        )
                      })}
                    </ul>
                  )}
                </li>
              )
            })}
          </ul>
        </section>
      </div>
      {(error || noneOn || salesWithoutTab) && (
        <div className="menu-switches__note">
          {error && <p className="alert__error" role="alert">{error}</p>}
          {noneOn && <p role="status">Leave at least one menu on.</p>}
          {salesWithoutTab && !noneOn && <p role="status">Turn on at least one Sales tab.</p>}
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
          disabled={pending || !changed || noneOn || salesWithoutTab}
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
  menus: PermissionKey[]
  onClose: () => void
  onSaved: (role: MenuRole, menus: PermissionKey[]) => void
}

/** The menus and tabs one role has (BR-42): switches, saved together. */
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
