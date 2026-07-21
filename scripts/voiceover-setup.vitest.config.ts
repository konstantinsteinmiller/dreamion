import { defineConfig } from 'vitest/config'
import path from 'path'

/**
 * Config for `pnpm voice-over:setup` — runs ONLY the toolchain bootstrap
 * (`vo-setup.ts`). Node environment (no DOM needed); long timeout because it
 * pip-installs + downloads voice models over the network.
 */
export default defineConfig({
  define: { APP_VERSION: JSON.stringify('tools') },
  resolve: {
    alias: { '@': path.resolve(__dirname, '../src') },
    extensions: ['.mjs', '.js', '.ts', '.jsx', '.tsx', '.json', '.vue']
  },
  test: {
    globals: true,
    environment: 'node',
    include: ['scripts/vo-setup.ts'],
    testTimeout: 3_600_000,
    hookTimeout: 3_600_000
  }
})
