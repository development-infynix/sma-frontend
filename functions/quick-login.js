/**
 * Cloudflare Pages Function: the quick login accounts for the sign-in page's pills, read at run time.
 * Returns [] unless VITE_QUICK_LOGIN is "true". VITE_QUICK_LOGIN_ACCOUNTS is JSON
 * [{label, username, password}]. The x-quick-login header says why the list is empty, never a value.
 *
 * Anyone who opens the site can read this, and sign in with it: turn it off for real use.
 *
 * @param {{ env: Record<string, string | undefined> }} context
 */
export function onRequestGet({ env }) {
  const { accounts, state } = read(env)
  return Response.json(accounts, { headers: { 'cache-control': 'no-store', 'x-quick-login': state } })
}

function read(env) {
  const flag = env.VITE_QUICK_LOGIN
  if (flag === undefined) return { accounts: [], state: 'flag-missing' }
  // The dashboard's value box is multi-line: a pasted value may carry spaces or line breaks.
  if (flag.trim().toLowerCase() !== 'true') return { accounts: [], state: 'flag-off' }
  const raw = env.VITE_QUICK_LOGIN_ACCOUNTS ?? env.VITE_QUICK_LOGIN_ACCOUNT
  if (!raw) return { accounts: [], state: 'accounts-missing' }
  try {
    const list = JSON.parse(raw.replace(/[\r\n]+/g, ' ').trim().replace(/^'|'$/g, ''))
    return Array.isArray(list) ? { accounts: list, state: 'ok' } : { accounts: [], state: 'accounts-not-a-list' }
  } catch {
    return { accounts: [], state: 'accounts-invalid-json' }
  }
}
