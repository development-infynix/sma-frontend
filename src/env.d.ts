interface ImportMetaEnv {
  /** Backend origin without /api/v1, e.g. https://api.example.com. Empty = same origin. */
  readonly VITE_API_BASE_URL?: string
  /** 'true' shows the quick login pills (with passwords) in a production build. Off by default. */
  readonly VITE_QUICK_LOGIN?: string
  /** Quick login accounts, JSON [{label, username, password}]. Local .env only, never committed. */
  readonly VITE_QUICK_LOGIN_ACCOUNTS?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
