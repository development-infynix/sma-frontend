import { describe, expect, it } from 'vitest'
import type { Actor, Role } from '@/api/session'
import { landingRoute, mayOpen, menuLabel, screensFor, type MenuKey } from './menus'

const who = (role: Role, menus: MenuKey[] = []): Actor => ({
  id: 'x', name: 'X', role, salonIds: ['s1'], clusterSalonIds: [], menus,
})

describe('BR-42 menus', () => {
  it('lands on the usual screen, or the first one still allowed', () => {
    expect(landingRoute(who('admin'))).toBe('/dashboard')
    expect(landingRoute(who('cluster', ['sales', 'dashboard']))).toBe('/dashboard')
    expect(landingRoute(who('manager', ['checklists', 'sales']))).toBe('/checklists')
    expect(landingRoute(who('staff', ['calendar']))).toBe('/calendar')
    expect(landingRoute(who('manager', ['contests', 'calendar']))).toBe('/calendar')
    expect(landingRoute(who('staff', ['contests']))).toBe('/contests')
  })

  it('keeps the usual order, with other menus after', () => {
    expect(screensFor(who('manager', ['dashboard', 'staff', 'checklists', 'approvals']))).toEqual(['checklists', 'staff', 'dashboard', 'approvals'])
  })

  it('gives cluster managers the fixed Settings view without a salons permission', () => {
    const cluster = who('cluster', ['dashboard'])
    expect(screensFor(cluster)).toContain('settings')
    expect(menuLabel('settings', 'cluster')).toBe('Salons & Staffs')
    expect(mayOpen(cluster, '/settings')).toBe(true)
  })

  it('opens only allowed screens; Settings is admin only', () => {
    const manager = who('manager', ['calendar'])
    expect(mayOpen(manager, '/calendar/')).toBe(true)
    expect(mayOpen(manager, '/sales')).toBe(false)
    expect(mayOpen(manager, '/settings')).toBe(false)
    expect(mayOpen(manager, '/unknown')).toBe(true)
    expect(mayOpen(who('admin'), '/settings')).toBe(true)
    expect(mayOpen(who('admin'), '/staff')).toBe(false)
  })
})
