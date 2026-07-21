// @vitest-environment node
/**
 * Voice-over toolchain setup — `pnpm voice-over:setup`.
 *
 * One-time, idempotent bootstrap for `voice-over:generate`:
 *   1. pip-installs `piper-tts` (local neural TTS) + `argostranslate` (offline
 *      en→de) into the current Python.
 *   2. installs the Argos en→de model.
 *   3. downloads every distinct Piper voice model the cast (`voices.ts`)
 *      references into `tools/piper/` (git-ignored) — skipping any already there.
 *
 * Run under vitest purely to reuse the `@/` alias so the model list stays DRY
 * (imported from `voices.ts`); it is a setup task, not a unit test. Needs
 * network + Python on PATH (`PYTHON` env overrides the interpreter).
 */
import { test } from 'vitest'
import { existsSync, mkdirSync, writeFileSync, statSync } from 'node:fs'
import { resolve } from 'node:path'
import { spawnSync } from 'node:child_process'
import { allPiperModels } from '@/game/data/voices'

const ROOT = process.cwd()
const PIPER_DIR = resolve(ROOT, 'tools/piper')
const PY = process.env.PYTHON || 'python'
const HF = 'https://huggingface.co/rhasspy/piper-voices/resolve/main'

/** `en_US-ryan-high` → `en/en_US/ryan/high/en_US-ryan-high` (HF repo layout). */
const hfBase = (model: string): string => {
  const [region, name, quality] = model.split('-')
  const lang = region!.split('_')[0]
  return `${lang}/${region}/${name}/${quality}/${model}`
}

const run = (cmd: string, args: string[]): boolean => {
  const r = spawnSync(cmd, args, { stdio: 'inherit', cwd: ROOT })
  if (r.error) { console.error(`  ✗ ${cmd} failed: ${r.error.message}`); return false }
  return r.status === 0
}

const download = async (url: string, dest: string): Promise<void> => {
  if (existsSync(dest) && statSync(dest).size > 0) { console.log(`  · exists ${dest.replace(ROOT, '.')}`); return }
  // curl handles HuggingFace's 307 → LFS-CDN redirects + retries far more
  // reliably than node fetch did (which transiently half-failed the model set)
  const c = spawnSync('curl', ['-fsSL', '--retry', '3', '--retry-delay', '2', '-o', dest, url], { stdio: 'inherit' })
  if (!c.error && c.status === 0 && existsSync(dest) && statSync(dest).size > 0) { console.log(`  ↓ ${dest.replace(ROOT, '.')}`); return }
  // fallback: node fetch (in case curl isn't on PATH)
  const res = await fetch(url)
  if (!res.ok) throw new Error(`${res.status} ${res.statusText} — ${url}`)
  writeFileSync(dest, Buffer.from(await res.arrayBuffer()))
  console.log(`  ↓ ${dest.replace(ROOT, '.')} (fetch)`)
}

test('voice-over toolchain setup', async () => {
  mkdirSync(PIPER_DIR, { recursive: true })

  console.log('▶ installing piper-tts + argostranslate …')
  run(PY, ['-m', 'pip', 'install', '--quiet', '--upgrade', 'piper-tts', 'argostranslate'])

  console.log('▶ installing Argos en→de model …')
  run(PY, [resolve(ROOT, 'scripts/tts/setup_argos.py')])

  const models = allPiperModels()
  console.log(`▶ downloading ${models.length} Piper voice models → tools/piper/ …`)
  for (const m of models) {
    const base = hfBase(m)
    try {
      await download(`${HF}/${base}.onnx`, resolve(PIPER_DIR, `${m}.onnx`))
      await download(`${HF}/${base}.onnx.json`, resolve(PIPER_DIR, `${m}.onnx.json`))
    } catch (e) {
      console.error(`  ✗ ${m}: ${(e as Error).message}\n    (check the model id in src/game/data/voices.ts against huggingface.co/rhasspy/piper-voices)`)
    }
  }
  console.log('✓ setup done — run `pnpm voice-over:generate`')
}, 600_000)
