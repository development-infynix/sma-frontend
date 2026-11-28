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
| `VITE_API_BASE_URL` | empty | Backend origin the browser calls, without `/api/v1` (e.g. `https://api.example.com`). Set it for production builds; it is baked in at build time, so changing it needs a rebuild. Empty means same-origin requests. |
| `API_PROXY_TARGET` | `http://localhost:4000` | Backend the dev server forwards `/api` to while `VITE_API_BASE_URL` is empty. Dev server only. |

Never put secrets in frontend env files: any `VITE_`-prefixed variable is built into the browser bundle. Secrets belong in the backend's `.env`.

### Production checklist (separate API domain)

- Deploy as a Node service with build command `npm run build` and start command `npm start`, or as a static site serving `dist/` with every route falling back to `index.html`.
- Set `VITE_API_BASE_URL` before the build runs; it is read at build time, not at start.

- Add the frontend's origin (e.g. `https://app.example.com`) to the backend's `CORS_ORIGINS`.
- Serve both over HTTPS.
- If the frontend and API are on unrelated domains (not subdomains of one site), the session cookie must be `SameSite=None; Secure`. With `SameSite=Lax`, the default, the browser drops it and sign-in will not persist.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the dev server with hot reload |
| `npm run build` | Typecheck and build to `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm start` | Serve `dist/` in production on `$PORT` (default 3000), with every route falling back to `index.html`. Run `npm run build` first. |
| `npm test` | Run the Vitest suite |
| `npm run lint` | Lint with Oxlint |

## Project layout

| Path | Contents |
| --- | --- |
| `src/routes/` | File-based routes (`routeTree.gen.ts` is generated) |
| `src/modules/` | Feature modules: `auth` (sign-in), `shell` (sidebar, top bar, navigation) |
| `src/api/` | API client and session helpers |
| `src/styles/` | `tokens.css` (design tokens) and `app.css` (component styles) |
| `src/lib/theme.ts` | Light, dark and system theme handling |
| `design/design.md` | Design system: colour, type, spacing, components and layout rules |
| `design/preview/` | Reference screenshots from design exploration |
