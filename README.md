# sma-frontend

Frontend for Salon Manager: a phone-first operations console for salon managers, cluster managers and head-office admins.

Built with React 19, Vite, TanStack Router and ui-sdk, styled with plain CSS design tokens.

## Getting started

```bash
npm install
npm run dev
```

Open http://localhost:5173. Use `localhost`, not `127.0.0.1`: the API only accepts requests from the origins listed in its `CORS_ORIGINS` setting.

The dev server proxies `/api` to the backend, which must be running for sign-in to work.

## Environment

Copy `.env.example` to `.env` (git-ignored) and adjust:

| Variable | Default | Purpose |
| --- | --- | --- |
| `VITE_API_BASE_URL` | empty | Leave empty: requests stay same-origin and `/api` is forwarded to the backend. Only for a backend on the same site; built in at build time. |
| `API_PROXY_TARGET` | `http://localhost:4000` | Backend that `/api` is forwarded to: by the Vite dev server locally, and by the Pages Function in production (set in Cloudflare). |

Never put secrets in frontend env files: any `VITE_`-prefixed variable is built into the browser bundle. Secrets belong in the backend's `.env`.

### Production (Cloudflare Pages)

The browser only talks to the frontend's own domain. `functions/api/[[path]].js` forwards `/api/*` to the backend, so the session cookie is first-party and sign-in works in every browser, including Safari and iOS.

In the Pages project settings:

| Variable | Value |
| --- | --- |
| `API_PROXY_TARGET` | Backend origin, e.g. `https://api.example.com` (read at run time; not in the repo or the bundle) |
| `VITE_API_BASE_URL` | Leave unset or empty |

Build command `npm run build`, output directory `dist`. On the backend, set `CORS_ORIGINS` to the Pages URL: the backend still checks the `Origin` header on sign-in and other writes.

Avoid pointing `VITE_API_BASE_URL` at a backend on another site: the browser will not send the `SameSite=Lax` session cookie cross-site, so users are signed out right after signing in.
