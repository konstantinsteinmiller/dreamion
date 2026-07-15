import { defineConfig } from 'vitest/config'
import path from 'path'

/**
 * Dedicated config so `pnpm dia:translate` runs ONLY the translation-stub
 * generator (`gen-dialogue-translations.ts`), never the normal test suite.
 * Reuses the same alias + jsdom + APP_VERSION define as `vitest.config.ts`.
 */
export default defineConfig({
  define: { APP_VERSION: JSON.stringify('tools') },
  resolve: {
    alias: { '@': path.resolve(__dirname, '../src') },
    extensions: ['.mjs', '.js', '.ts', '.jsx', '.tsx', '.json', '.vue']
  },
  test: {
    globals: true,
    environment: 'jsdom',
    include: ['scripts/gen-dialogue-translations.ts']
  }
})
