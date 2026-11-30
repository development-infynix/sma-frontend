import { defineConfig, mergeConfig } from 'vitest/config'
import viteConfig from './vite.config.ts'

// vite.config.ts exports a function (it reads .env per mode), so call it first.
export default defineConfig((env) =>
  mergeConfig(
    viteConfig(env),
    defineConfig({
      test: {
        environment: 'jsdom',
        setupFiles: ['./src/test/setup.ts'],
        css: false,
        // The form specs type through userEvent in jsdom, which is slow (several
        // seconds per test). Files run in parallel, so the 5 s default flakes.
        testTimeout: 20_000,
      },
    }),
  ),
)
