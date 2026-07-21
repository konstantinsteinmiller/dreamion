import { defineConfig } from 'vitest/config'
import path from 'path'

/**
 * Config for `pnpm voice-over:generate` — runs ONLY the generator
 * (`gen-voice-over.ts`), never the normal test suite. Same alias + jsdom +
 * APP_VERSION define as `vitest.config.ts`. A long testTimeout because a full
 * render spawns Piper + ffmpeg per line.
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
    include: ['scripts/gen-voice-over.ts'],
    testTimeout: 3_600_000,
    hookTimeout: 3_600_000
  }
})
