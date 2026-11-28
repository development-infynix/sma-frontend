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
| `API_PROXY_TARGET` | `http://localhost:4000` | Backend address the dev server forwards `/api` to. Dev server only; never reaches the browser. |

Never put secrets in frontend env files: any `VITE_`-prefixed variable is built into the browser bundle. Secrets belong in the backend's `.env`.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the dev server with hot reload |
| `npm run build` | Typecheck and build to `dist/` |
| `npm run preview` | Serve the production build locally |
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
