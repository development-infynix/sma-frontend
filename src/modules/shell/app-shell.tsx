import { clearAuthContext } from '@/api/auth-context'
import { Link, Outlet, useNavigate, useRouterState } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { Button } from '@ui-sdk/react/button'
import {
  Drawer,
  DrawerBackdrop,
  DrawerClose,
  DrawerContent,
  DrawerTitle,
  DrawerTrigger,
} from '@ui-sdk/react/drawer'
import { LogOut, Menu as MenuIcon, PanelLeft, X } from 'lucide-react'
import { Tooltip, TooltipContent, TooltipTrigger } from '@ui-sdk/react/tooltip'
import { FaRegPenToSquare } from 'react-icons/fa6'
import { Alert } from '@/defaultcomponents/alert'
import { ThemeToggle } from '@/defaultcomponents/theme-toggle'
import { isDisabledMenu, menuLabel, screensFor, sidebarFor, type ScreenPath } from '@/lib/menus'
import { getMyPoints, pointsLabel } from '@/api/points'
import { ApiError, logout, type Actor, type Role } from '@/api/session'
import { useLoad } from '@/lib/use-load'
import { ChangePasswordDrawer } from './change-password-drawer'
import { MenuGlyph } from './menu-glyph'

const roleLabel: Record<Role, string> = {
  admin: 'Admin',
  cluster: 'Cluster',
  manager: 'Manager',
  staff: 'Staff',
  hr: 'HR',
}

const ICON_SIZE = 18
const COLLAPSE_KEY = 'shell:sidebar-collapsed'

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('')
}

function salonSummary(actor: Actor) {
  if (actor.role === 'admin') return 'All salons'
  const count = actor.salonIds.length
  return count === 1 ? '1 salon' : `${count} salons`
}

type NavItem = { key: ReturnType<typeof screensFor>[number]; label: string; to: ScreenPath; disabled: boolean }

type NavListProps = {
  items: NavItem[]
  onNavigate?: () => void
  /** Collapsed rail: rows are icons only, so each one names itself in a tooltip. */
  tips?: boolean
}

function NavList({ items, onNavigate, tips = false }: NavListProps) {
  return (
    <ul className="shell-nav__list">
      {items.map((item) => {
        const linkProps = {
          activeOptions: { exact: true },
          activeProps: { 'aria-current': 'page' as const },
          className: 'shell-nav__link',
          onClick: onNavigate,
          to: item.to,
        }
        const content = (
          <>
            <span className="shell-nav__icon">
              <MenuGlyph menu={item.key} size={ICON_SIZE} />
            </span>
            <span className="shell-nav__label">{item.label}</span>
          </>
        )

        // Not built yet: named, but greyed out and not a link.
        if (item.disabled) {
          return (
            <li key={item.to}>
              <span className="shell-nav__link" role="link" aria-disabled="true" title={`${item.label} is not available yet`}>
                {content}
              </span>
            </li>
          )
        }

        return (
          <li key={item.to}>
            {tips ? (
              <Tooltip type="label" delay={120} closeDelay={60}>
                <TooltipTrigger render={<Link {...linkProps} />}>{content}</TooltipTrigger>
                <TooltipContent className="shell-nav__tip" side="right" sideOffset={14}>
                  {item.label}
                </TooltipContent>
              </Tooltip>
            ) : (
              <Link {...linkProps}>{content}</Link>
            )}
          </li>
        )
      })}
    </ul>
  )
}

type AppShellProps = {
  actor: Actor
}

export function AppShell({ actor }: AppShellProps) {
  const navigate = useNavigate()
  const pathname = useRouterState({ select: (state) => state.location.pathname })
  const [confirmingLogout, setConfirmingLogout] = useState(false)
  const [changingPassword, setChangingPassword] = useState(false)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [collapsed, setCollapsed] = useState(
    () => typeof window !== 'undefined' && localStorage.getItem(COLLAPSE_KEY) === '1',
  )

  useEffect(() => {
    localStorage.setItem(COLLAPSE_KEY, collapsed ? '1' : '0')
  }, [collapsed])

  // Failures show inside the confirmation, which stays open.
  async function handleLogout() {
    try {
      await logout()
      clearAuthContext()
      await navigate({ to: '/login', replace: true })
    } catch (error) {
      throw error instanceof ApiError ? error : new Error('Unable to sign out. Try again.')
    }
  }

  const items: NavItem[] = sidebarFor(actor).map((key) => ({
    key,
    label: menuLabel(key, actor.role),
    to: `/${key}`,
    disabled: isDisabledMenu(key),
  }))
  const current = items.find((item) => !item.disabled && item.to === pathname)
  const pageTitle = current?.label ?? 'Salon Manager'
  const unallocated =
    (actor.role === 'manager' || actor.role === 'staff') && actor.salonIds.length === 0
  // Everyone but admin earns points; this month's total, read again on each page change.
  const points = useLoad(actor.role === 'admin' ? null : `points:${pathname}`, () => getMyPoints())

  const account = (
    <div className="shell-account">
      <div className="shell-account__card">
        <span className="shell-account__avatar" aria-hidden="true">
          {initials(actor.name)}
        </span>
        <span className="shell-account__text">
          <span className="shell-account__name" title={actor.name}>
            {actor.name}
          </span>
          <span className="shell-account__meta">
            <span className="shell-account__role">{roleLabel[actor.role]}</span>
            <span aria-hidden="true"> · </span>
            {salonSummary(actor)}
          </span>
          {points.data && (
            <span className="shell-account__points" title="Points earned this month">
              {pointsLabel(points.data.total)} this month
            </span>
          )}
        </span>
      </div>
      <div className="shell-account__actions">
        <Button
          className="btn shell-account__action shell-account__password"
          data-variant="secondary"
          aria-label="Change password"
          onClick={() => {
            setDrawerOpen(false)
            setChangingPassword(true)
          }}
          title="Change password"
        >
          <FaRegPenToSquare aria-hidden="true" size={ICON_SIZE} />
        </Button>
        <Button
          className="btn shell-account__action shell-account__logout"
          data-variant="danger"
          onClick={() => setConfirmingLogout(true)}
          title="Sign out"
        >
          <LogOut aria-hidden="true" size={ICON_SIZE} />
          <span className="shell-account__action-label">Sign out</span>
        </Button>
      </div>
    </div>
  )

  return (
    <div className="app-shell" data-collapsed={collapsed || undefined}>
      <aside className="shell-sidebar">
        <div className="shell-sidebar__brand">
          <Link className="shell-brand" to="/">
            <span className="shell-brand__mark" aria-hidden="true">
              S<span className="wordmark__dot">.</span>
            </span>
            <span className="shell-brand__full">
              Salon Manager<span className="wordmark__dot" aria-hidden="true">.</span>
            </span>
          </Link>
          <Button
            className="shell-icon-button shell-sidebar__collapse"
            onClick={() => setCollapsed((value) => !value)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-pressed={collapsed}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            <PanelLeft aria-hidden="true" size={ICON_SIZE} />
          </Button>
        </div>

        <nav className="shell-nav" aria-label="Primary navigation">
          <NavList items={items} tips={collapsed} />
        </nav>

        {account}
      </aside>

      <div className="shell-main">
        <header className="shell-topbar">
          <h1 className="shell-topbar__title">{pageTitle}</h1>
          <div className="shell-topbar__actions">
            <ThemeToggle placement="inline" />
            <span className="shell-topbar__divider" aria-hidden="true" />
            {/* Phone/tablet only: opens the full sidebar menu as a side panel. */}
            <Drawer side="left" open={drawerOpen} onOpenChange={setDrawerOpen}>
              <DrawerTrigger className="shell-icon-button shell-menu-button" aria-label="Open menu" title="Menu">
                <MenuIcon aria-hidden="true" size={22} />
              </DrawerTrigger>
              <DrawerBackdrop className="shell-drawer__backdrop" />
              <DrawerContent className="shell-drawer">
                <div className="shell-drawer__head">
                  <DrawerTitle className="shell-drawer__title">Menu</DrawerTitle>
                  <DrawerClose className="shell-icon-button" aria-label="Close menu" title="Close">
                    <X aria-hidden="true" size={20} />
                  </DrawerClose>
                </div>
                <nav className="shell-nav" aria-label="All screens">
                  <NavList
                    items={items}
                    onNavigate={() => setDrawerOpen(false)}
                  />
                </nav>
                {account}
              </DrawerContent>
            </Drawer>
          </div>
        </header>

        <main className="shell-content">
          {screensFor(actor).length === 0 ? (
            <section className="app-shell__empty" aria-labelledby="no-menus-title">
              <h2 id="no-menus-title">No menus</h2>
              <p>No menus are turned on for you. Ask your admin.</p>
            </section>
          ) : unallocated ? (
            <section className="app-shell__empty" aria-labelledby="empty-title">
              <h2 id="empty-title">No salon allocated</h2>
              <p>You are not allocated to a salon yet. Ask your admin.</p>
            </section>
          ) : (
            <Outlet />
          )}
        </main>
      </div>

      <ChangePasswordDrawer open={changingPassword} onOpenChange={setChangingPassword} />

      {/* Outside the menu drawer so it stacks above it. */}
      <Alert
        open={confirmingLogout}
        onOpenChange={setConfirmingLogout}
        title="Sign out?"
        description="You will need your username and password to sign in again."
        confirmLabel="Sign out"
        pendingLabel="Signing out…"
        onConfirm={handleLogout}
      />
    </div>
  )
}
