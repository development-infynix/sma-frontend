import { bootstrapQuery, sessionQuery, type Actor, type BootstrapData } from './session'

export type AuthContext = { actor: Actor; bootstrap: BootstrapData }

let authCache: Promise<AuthContext | null> | null = null
let checking = false
const authListeners = new Set<() => void>()

async function fetchAuthContext(): Promise<AuthContext | null> {
  // Both at once; a signed-out bootstrap fails, and the null session is what counts then.
  const [actor, bootstrap] = await Promise.all([
    sessionQuery(),
    bootstrapQuery().catch((error: unknown) => error),
  ])
  if (!actor) return null
  if (!(bootstrap && typeof bootstrap === 'object' && 'salons' in bootstrap)) throw bootstrap
  return { actor, bootstrap: bootstrap as BootstrapData }
}

function startAuthContext(): Promise<AuthContext | null> {
  const value = fetchAuthContext()
  authCache = value
  // A failed load is not kept: the next navigation tries again.
  value.catch(() => {
    if (authCache === value) authCache = null
  })
  return value
}

/** Checks the cached context against the server; on any difference, replaces it and tells the listeners. */
async function recheckAuthContext(inHand: Promise<AuthContext | null>): Promise<void> {
  if (checking) return
  checking = true
  try {
    const [before, fresh] = await Promise.all([inHand, fetchAuthContext()])
    if (authCache !== inHand || JSON.stringify(before) === JSON.stringify(fresh)) return
    authCache = Promise.resolve(fresh)
    for (const listener of authListeners) listener()
  } catch {
    // Offline or a server error: keep what we have; the next navigation checks again.
  } finally {
    checking = false
  }
}

/**
 * The signed-in person and their bootstrap for every screen change. The first load waits for
 * them; after that a menu switch uses the copy in hand at once (no waiting on /auth/me and
 * /bootstrap before the next screen's loader starts) and checks it behind the scenes. A change —
 * a menu turned off, a new salon, a signed-out session — replaces the copy and calls the
 * listeners (the router reloads, so BR-42 still moves the person off a screen they lost).
 */
export function authContext(): Promise<AuthContext | null> {
  if (!authCache) return startAuthContext()
  const inHand = authCache
  void recheckAuthContext(inHand)
  return inHand
}

/** Runs `listener` when the background check finds the signed-in context changed. */
export function onAuthContextChange(listener: () => void): () => void {
  authListeners.add(listener)
  return () => authListeners.delete(listener)
}

/** Forget the cached context: after sign-in or sign-out, and after a change to users or salons. */
export function clearAuthContext(): void {
  authCache = null
}
