/**
 * Cloudflare Pages Function: the quick login accounts for the sign-in page's pills, read at run time
 * (Pages variables of type Text reach Functions, not the build). Returns [] unless VITE_QUICK_LOGIN is
 * "true". VITE_QUICK_LOGIN_ACCOUNTS is JSON [{label, username, password}].
 *
 * Anyone who opens the site can read this, and sign in with it: turn it off for real use.
 *
 * @param {{ env: { VITE_QUICK_LOGIN?: string, VITE_QUICK_LOGIN_ACCOUNTS?: string } }} context
 */
export function onRequestGet({ env }) {
  let accounts = []
  if (env.VITE_QUICK_LOGIN === 'true' && env.VITE_QUICK_LOGIN_ACCOUNTS) {
    try {
      const list = JSON.parse(env.VITE_QUICK_LOGIN_ACCOUNTS)
      if (Array.isArray(list)) accounts = list
    } catch {
      accounts = []
    }
  }
  return Response.json(accounts, { headers: { 'cache-control': 'no-store' } })
}
