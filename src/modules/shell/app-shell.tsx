import { Link, Outlet, useNavigate, useRouterState } from '@tanstack/react-router'
import { useEffect, useState, type ComponentType } from 'react'
import { Button } from '@ui-sdk/react/button'
import {
  Drawer,
  DrawerBackdrop,
  DrawerContent,
  DrawerTitle,
  DrawerTrigger,
} from '@ui-sdk/react/drawer'
import { LogOut, PanelLeft } from 'lucide-react'
import { BiSolidStore, BiTask } from 'react-icons/bi'
import { FaFolderOpen, FaListUl } from 'react-icons/fa'
import { GiBroom } from 'react-icons/gi'
import { IoPeople } from 'react-icons/io5'
import {
  MdCampaign,
  MdEmojiEvents,
  MdHistory,
  MdMoreHoriz,
  MdNotifications,
  MdRedeem,
  MdSettings,
  MdSpaceDashboard,
  MdToday,
} from 'react-icons/md'
import { SiMoneygram, SiTicktick } from 'react-icons/si'
import { ThemeToggle } from '@/defaultcomponents/theme-toggle'
import { ApiError, logout, type Actor, type Role } from '@/api/session'

type ScreenPath =
  | '/dashboard'
  | '/today'
  | '/sales'
  | '/notifications'
  | '/tasks'
  | '/deepclean'
  | '/contests'
  | '/history'
  | '/approvals'
  | '/notices'
  | '/records'
  | '/incentives'
  | '/salons'
  | '/people'
  | '/checklists'
  | '/settings'

type NavItem = { label: string; to: ScreenPath }

const navigation = {
  manager: [
    { label: 'Today', to: '/today' },
    { label: 'Sales', to: '/sales' },
    { label: 'Notifications', to: '/notifications' },
    { label: 'Tasks', to: '/tasks' },
    { label: 'Deep clean', to: '/deepclean' },
    { label: 'Contests', to: '/contests' },
    { label: 'History', to: '/history' },
  ],
  cluster: [
    { label: 'Dashboard', to: '/dashboard' },
    { label: 'Sales', to: '/sales' },
    { label: 'Notifications', to: '/notifications' },
    { label: 'Approvals', to: '/approvals' },
    { label: 'Tasks', to: '/tasks' },
    { label: 'Deep clean', to: '/deepclean' },
    { label: 'Notices', to: '/notices' },
    { label: 'Records', to: '/records' },
    { label: 'Contests', to: '/contests' },
    { label: 'Incentives', to: '/incentives' },
    { label: 'Salons', to: '/salons' },
  ],
  admin: [
    { label: 'Dashboard', to: '/dashboard' },
    { label: 'Sales', to: '/sales' },
    { label: 'Approvals', to: '/approvals' },
    { label: 'Records', to: '/records' },
    { label: 'Tasks', to: '/tasks' },
    { label: 'Notices', to: '/notices' },
    { label: 'Deep clean', to: '/deepclean' },
    { label: 'Contests', to: '/contests' },
    { label: 'Incentives', to: '/incentives' },
    { label: 'Salons', to: '/salons' },
    { label: 'People', to: '/people' },
    { label: 'Checklists', to: '/checklists' },
    { label: 'Settings', to: '/settings' },
  ],
} satisfies Record<Role, NavItem[]>

type NavIcon = ComponentType<{
  size?: number
  className?: string
  'aria-hidden'?: boolean | 'true' | 'false'
}>

/**
 * Icons come from several libraries that pad their artwork differently, so one
 * `size` renders visibly different shapes (12px to 18px). `scale` evens them out:
 * each value is 14.5px divided by the icon's measured visible size at 18px
 * (the square root of its width times its height). Re-measure when swapping an icon.
 */
type NavIconSpec = { icon: NavIcon; scale: number }

const icons: Record<ScreenPath, NavIconSpec> = {
  '/dashboard': { icon: MdSpaceDashboard, scale: 1.07 },
  '/today': { icon: MdToday, scale: 1.02 },
  '/sales': { icon: SiMoneygram, scale: 0.81 },
  '/notifications': { icon: MdNotifications, scale: 1.1 },
  '/tasks': { icon: BiTask, scale: 1.02 },
  '/deepclean': { icon: GiBroom, scale: 1 },
  '/contests': { icon: MdEmojiEvents, scale: 1.07 },
  '/history': { icon: MdHistory, scale: 0.99 },
  '/approvals': { icon: SiTicktick, scale: 0.81 },
  '/notices': { icon: MdCampaign, scale: 1.08 },
  '/records': { icon: FaFolderOpen, scale: 0.99 },
  '/incentives': { icon: MdRedeem, scale: 0.99 },
  '/salons': { icon: BiSolidStore, scale: 0.99 },
  '/people': { icon: IoPeople, scale: 1 },
  '/checklists': { icon: FaListUl, scale: 0.9 },
  '/settings': { icon: MdSettings, scale: 1.02 },
}

/** Renders a nav icon at its optically corrected size. */
function NavGlyph({ to, size }: { to: ScreenPath; size: number }) {
  const { icon: Icon, scale } = icons[to]
  return <Icon aria-hidden="true" size={Math.round(size * scale * 10) / 10} />
}


const roleLabel: Record<Role, string> = {
  admin: 'Admin',
  cluster: 'Cluster',
  manager: 'Manager',
}

/** Items shown in the phone bottom tab bar; the rest live behind "More". */
const BOTTOM_TAB_COUNT = 4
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

type NavListProps = {
  items: NavItem[]
  unreadCount: number
  onNavigate?: () => void
}

function NavList({ items, unreadCount, onNavigate }: NavListProps) {
  return (
    <ul className="shell-nav__list">
      {items.map((item) => {
        return (
          <li key={item.to}>
            <Link
              activeOptions={{ exact: true }}
              activeProps={{ 'aria-current': 'page' }}
              className="shell-nav__link"
              onClick={onNavigate}
              title={item.label}
              to={item.to}
            >
              <span className="shell-nav__icon">
                <NavGlyph to={item.to} size={ICON_SIZE} />
              </span>
              <span className="shell-nav__label">{item.label}</span>
              {item.to === '/notifications' && unreadCount > 0 && (
                <span className="shell-nav__badge">{unreadCount}</span>
              )}
            </Link>
          </li>
        )
      })}
    </ul>
  )
}

type AppShellProps = {
  actor: Actor
  unreadCount: number
}

export function AppShell({ actor, unreadCount }: AppShellProps) {
  const navigate = useNavigate()
  const pathname = useRouterState({ select: (state) => state.location.pathname })
  const [logoutError, setLogoutError] = useState<string | null>(null)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [collapsed, setCollapsed] = useState(
    () => typeof window !== 'undefined' && localStorage.getItem(COLLAPSE_KEY) === '1',
  )

  useEffect(() => {
    localStorage.setItem(COLLAPSE_KEY, collapsed ? '1' : '0')
  }, [collapsed])

  async function handleLogout() {
    setLogoutError(null)
    try {
      await logout()
      await navigate({ to: '/login', replace: true })
    } catch (error) {
      setLogoutError(
        error instanceof ApiError
          ? error.message
          : 'Unable to sign out. Try again.',
      )
      throw error
    }
  }

  const items: NavItem[] = navigation[actor.role]
  const current = items.find((item) => item.to === pathname)
  const pageTitle = current?.label ?? 'Salon Manager'
  const bottomTabs = items.slice(0, BOTTOM_TAB_COUNT)
  const unallocatedManager =
    actor.role === 'manager' && actor.salonIds.length === 0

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
        </span>
      </div>
      <Button
        className="btn shell-account__logout"
        data-variant="danger"
        onClick={handleLogout}
        pendingAnnouncement="Signing out"
        title="Sign out"
      >
        <LogOut aria-hidden="true" size={ICON_SIZE} />
        <span className="shell-account__logout-label">Sign out</span>
      </Button>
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
          <NavList items={items} unreadCount={unreadCount} />
        </nav>

        {account}
      </aside>

      <div className="shell-main">
        <header className="shell-topbar">
          <h1 className="shell-topbar__title">{pageTitle}</h1>
          <ThemeToggle placement="inline" />
        </header>

        {logoutError && (
          <p className="app-shell__error" role="alert">
            {logoutError}
          </p>
        )}

        <main className="shell-content">
          {unallocatedManager ? (
            <section className="app-shell__empty" aria-labelledby="empty-title">
              <h2 id="empty-title">No salon allocated</h2>
              <p>You are not allocated to a salon yet. Ask your admin.</p>
            </section>
          ) : (
            <Outlet />
          )}
        </main>
      </div>

      <Drawer side="left" open={drawerOpen} onOpenChange={setDrawerOpen}>
        <nav className="shell-tabs" aria-label="Quick navigation">
          {bottomTabs.map((item) => {
            return (
              <Link
                activeOptions={{ exact: true }}
                activeProps={{ 'aria-current': 'page' }}
                className="shell-tabs__link"
                key={item.to}
                to={item.to}
              >
                <span className="shell-tabs__icon">
                  <NavGlyph to={item.to} size={20} />
                </span>
                <span className="shell-tabs__label">{item.label}</span>
              </Link>
            )
          })}
          <DrawerTrigger className="shell-tabs__link">
            <span className="shell-tabs__icon">
              <MdMoreHoriz aria-hidden="true" size={20} />
            </span>
            <span className="shell-tabs__label">More</span>
          </DrawerTrigger>
        </nav>
        <DrawerBackdrop className="shell-drawer__backdrop" />
        <DrawerContent className="shell-drawer">
          <DrawerTitle className="shell-drawer__title">Menu</DrawerTitle>
          <nav className="shell-nav" aria-label="All screens">
            <NavList
              items={items}
              unreadCount={unreadCount}
              onNavigate={() => setDrawerOpen(false)}
            />
          </nav>
          {account}
        </DrawerContent>
      </Drawer>
    </div>
  )
}
