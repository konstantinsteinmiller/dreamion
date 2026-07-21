// @vitest-environment jsdom
/* eslint-disable no-console */
/**
 * Voice-over GENERATOR — `pnpm voice-over:generate`.
 *
 * Walks every spoken line (dialogue + ambient SVM), and for each configured
 * locale synthesizes the MISSING voice-over files with the local Piper TTS voice
 * cast in `voices.ts`, encodes them to `.ogg` (ffmpeg), and drops them in the
 * folders the runtime reads:
 *   • dialogue → `public/speech/<loc>/<npcId>/<LINE_ID>.ogg`
 *   • SVM      → `public/speech/<loc>/svm/<voiceId>/<LINE_ID>.ogg`
 * Existing files are left untouched (idempotent — only fills gaps), so
 * production recordings dropped in by hand are never overwritten.
 *
 * German text that isn't hand-authored yet is machine-translated offline
 * (Argos, en→de), cached into `dialogs/auto-de.generated.ts` for review, and
 * used both for the audio and the in-game caption.
 *
 * Env:
 *   VO_LOCALES=en,de   which locales to render (default `en,de`)
 *   VO_DRY_RUN=1       report what WOULD be generated; touch nothing
 *   VO_LIMIT=N         cap NEW files per locale (0 = no cap) — for a quick proof
 *   PYTHON=python3     interpreter for piper / argos helpers
 *
 * Prereq: `pnpm voice-over:setup` (installs piper-tts + argos + downloads the
 * voice models into `tools/piper/`). Run under vitest for the TS + `@/` alias.
 */
import { test } from 'vitest'
import { existsSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { spawnSync } from 'node:child_process'
import { collectVoiceLines } from './lib/voiceLines'
import { translateDialogText } from '@/game/systems/dialogueLang'
import { AUTO_DE } from '@/game/data/dialogs/auto-de.generated'
import '@/game/data/dialogs' // side-effect: register hand + auto de translation tables

const ROOT = process.cwd()
// vitest intercepts console.log; mirror the report to stdout (bypassing the
// interceptor) AND to a file so it's always visible however the runner buffers.
const REPORT: string[] = []
const log = (s = ''): void => { REPORT.push(s); process.stdout.write(s + '\n') }
const PIPER_DIR = resolve(ROOT, 'tools/piper')
const PY = process.env.PYTHON || 'python'
const LOCALES = (process.env.VO_LOCALES || 'en,de').split(',').map((s) => s.trim()).filter(Boolean)
const DRY = process.env.VO_DRY_RUN === '1' || process.env.VO_DRY_RUN === 'true'
const LIMIT = Number(process.env.VO_LIMIT || 0)
// substring filter (folder / LINE_ID / cast voice) — regenerate one NPC or voice
// after re-casting, e.g. VO_FILTER=town-bjoern
const FILTER = (process.env.VO_FILTER || '').trim()
// delete existing .ogg for lines whose text carries a (stage direction) or
// *sound cue* so they re-synth from the cleaned text — VO_PRUNE_DIRECTIONS=1
const PRUNE_DIRECTIONS = process.env.VO_PRUNE_DIRECTIONS === '1' || process.env.VO_PRUNE_DIRECTIONS === 'true'

/** True if the authored line carries a `(stage direction)` or `*sound cue*`. */
const hasDirection = (s: string): boolean => /\([^)]*\)|\*[^*]*\*/.test(s)
/** What the TTS should actually SPEAK: the authored subtitle minus every
 *  `(stage direction)` and `*sound cue*` (those are meta, never voiced). The
 *  on-screen caption keeps them; only Piper's input is cleaned. Returns '' when
 *  the whole line was a direction/sound (e.g. "*a hungry snarl*"), so the caller
 *  skips synthesis for it. */
const speechText = (s: string): string => (s || '')
  .replace(/\*[^*]*\*/g, ' ') // *a hungry snarl*
  .replace(/\([^)]*\)/g, ' ') // (contemptuous)
  .replace(/[*()]/g, '') // stray unmatched markers
  .replace(/\s+([,.!?;:…])/g, '$1') // tidy space left before punctuation
  .replace(/\s{2,}/g, ' ')
  .trim()

const oggPath = (loc: string, folder: string, lineId: string): string =>
  resolve(ROOT, `public/speech/${loc}/${folder}/${lineId}.ogg`)
/** A line is already recorded if the .ogg sits in EITHER the per-folder path OR
 *  the flat locale folder (both are valid drop spots the runtime reads) — mirror
 *  the todo checklist so `generate` never duplicates a hand-recorded file. */
const alreadyHave = (loc: string, folder: string, lineId: string): boolean =>
  existsSync(oggPath(loc, folder, lineId)) || existsSync(resolve(ROOT, `public/speech/${loc}/${lineId}.ogg`))
const modelPath = (model: string): string => resolve(PIPER_DIR, `${model}.onnx`)

const AUTO_DE_FILE = resolve(ROOT, 'src/game/data/dialogs/auto-de.generated.ts')
const rewriteAutoDe = (map: Record<string, string>): void => {
  const entries = Object.keys(map).sort()
    .map((k) => `  ${JSON.stringify(k)}: ${JSON.stringify(map[k])}`).join(',\n')
  const header = `/**\n * AUTO-GENERATED — machine (offline Argos) en→de translations for voice-over.\n *\n * Written by \`pnpm voice-over:generate\` for any dialogue LINE_ID / SVM LINE_ID\n * that has NO hand-authored German yet, so the generated German audio has\n * matching German text. REVIEW + promote good lines into the hand-authored\n * \`DIA_<NPC>.de.ts\` scripts (which OVERRIDE this — registered afterwards).\n *\n * Do not edit by hand; re-run the generator to refresh. Kept in git so German\n * audio + subtitles stay reproducible and reviewable.\n */\nimport { registerDialogueTranslations } from '@/game/systems/dialogueLang'\n\n`
  const body = `export const AUTO_DE: Record<string, string> = {\n${entries}\n}\n\n// registered FIRST (before the hand-authored DIA_*.de.ts) so any human\n// translation wins over the machine one for the same id\nregisterDialogueTranslations('de', AUTO_DE)\n`
  writeFileSync(AUTO_DE_FILE, header + body)
}

/** `en_US-libritts_r-medium#42` → { base, speaker: '42' }; plain id → speaker ''. */
const parseModel = (model: string): { base: string; speaker: string } => {
  const [base, speaker = ''] = model.split('#')
  return { base: base!, speaker }
}

interface Job { text: string; speaker: string; ogg: string }
const WAV_DIR = resolve(PIPER_DIR, '_wav')

/**
 * Render every job that shares ONE base model in a single Piper process — the
 * model is loaded once (the slow part) and reused for all lines, instead of
 * re-loading per line (which made a full run take hours). Then ffmpeg-encodes
 * each WAV → .ogg. Returns how many .ogg files were written.
 */
const runModelBatch = (base: string, jobs: Job[]): number => {
  mkdirSync(WAV_DIR, { recursive: true })
  const manifest = jobs.map((j, i) => ({ text: j.text, wav: resolve(WAV_DIR, `${i}.wav`), speaker_id: j.speaker || null }))
  const mf = resolve(WAV_DIR, 'manifest.json')
  writeFileSync(mf, JSON.stringify(manifest))
  // stdio inherit → Piper's `i/N` progress is visible live in the terminal
  const p = spawnSync(PY, [resolve(ROOT, 'scripts/tts/piper_batch.py'), modelPath(base), mf], { stdio: ['ignore', 'inherit', 'inherit'] })
  if (p.error) log(`  ✗ piper batch (${base}): ${p.error.message}`)
  let made = 0
  jobs.forEach((j, i) => {
    const wav = manifest[i]!.wav
    if (!existsSync(wav)) return // this line failed to synthesize
    mkdirSync(dirname(j.ogg), { recursive: true })
    const f = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', wav, '-c:a', 'libvorbis', '-q:a', '4', j.ogg], { encoding: 'utf8' })
    rmSync(wav, { force: true })
    if (f.status === 0) made++
    else log(`  ✗ ffmpeg ${j.ogg}: ${f.stderr || f.error?.message || 'failed'}`)
  })
  rmSync(mf, { force: true })
  return made
}

test('generate voice-overs', () => {
  const lines = collectVoiceLines()
  const speakable = lines.filter((l) => !l.nonSpeech)
    .filter((l) => !FILTER || l.folder.includes(FILTER) || l.lineId.includes(FILTER) || l.voiceCast.includes(FILTER))
  if (FILTER) log(`▶ filter: "${FILTER}" → ${speakable.length} matching line(s)`)
  log(`\n▶ voice-over:generate ${DRY ? '(DRY RUN)' : ''} — ${lines.length} lines (${lines.length - speakable.length} non-speech skipped), locales: ${LOCALES.join(', ')}\n`)

  // ── resolve German text (hand > existing auto > fresh machine translation) ──
  const deText = new Map<string, string>()
  const needTranslate: Record<string, string> = {}
  if (LOCALES.includes('de')) {
    for (const l of speakable) {
      if (!l.piperDe) continue
      const t = translateDialogText(l.lineId, 'de')
      if (t) deText.set(l.lineId, t)
      else needTranslate[l.lineId] = l.enText
    }
    const missing = Object.keys(needTranslate).length
    if (missing && !DRY) {
      log(`▶ auto-translating ${missing} missing German line(s) (Argos en→de) …`)
      const r = spawnSync(PY, [resolve(ROOT, 'scripts/tts/translate_ende.py')], { input: JSON.stringify(needTranslate), encoding: 'utf8', maxBuffer: 1 << 26, env: { ...process.env, PYTHONIOENCODING: 'utf-8', PYTHONUTF8: '1' } })
      if (r.status !== 0) throw new Error(`argos translate failed: ${r.stderr || r.error?.message}`)
      const got = JSON.parse(r.stdout) as Record<string, string>
      for (const [id, de] of Object.entries(got)) deText.set(id, de)
      rewriteAutoDe({ ...AUTO_DE, ...got })
      log(`  ✓ cached to dialogs/auto-de.generated.ts (review + promote to DIA_*.de.ts)\n`)
    } else if (missing) {
      log(`▶ ${missing} German line(s) have no translation yet → would auto-translate (Argos en→de)\n`)
    }
  }

  const textFor = (loc: string, lineId: string, enText: string): string | undefined =>
    loc === 'de' ? deText.get(lineId) ?? (DRY && needTranslate[lineId] !== undefined ? '(→de)' : undefined) : enText

  let totalNew = 0
  const missingModels = new Set<string>()
  for (const loc of LOCALES) {
    // PRUNE: drop .ogg for any line carrying a (stage direction) / *sound cue* so
    // it re-synths from the cleaned text (or, if it was ALL direction, stays gone)
    let pruned = 0
    if (PRUNE_DIRECTIONS && !DRY) {
      for (const l of speakable) {
        if (!(loc === 'de' ? l.piperDe : l.piperEn)) continue
        const raw = textFor(loc, l.lineId, l.enText)
        if (!raw || !hasDirection(raw)) continue
        const ogg = oggPath(loc, l.folder, l.lineId)
        if (existsSync(ogg)) { rmSync(ogg, { force: true }); pruned++ }
      }
      if (pruned) log(`▶ ${loc.toUpperCase()}: pruned ${pruned} direction-tainted file(s) for re-synth`)
    }

    let exist = 0, toGen = 0, noText = 0, noModel = 0, dirOnly = 0, collected = 0
    const samples: string[] = []
    const byModel = new Map<string, Job[]>() // base model → its pending jobs
    for (const l of speakable) {
      const model = loc === 'de' ? l.piperDe : l.piperEn
      if (!model) { noModel++; continue }
      const raw = textFor(loc, l.lineId, l.enText)
      if (!raw) { noText++; continue }
      if (alreadyHave(loc, l.folder, l.lineId)) { exist++; continue }
      // SPEAK the cleaned text — never the stage directions / sound cues
      const text = speechText(raw)
      if (!text) { dirOnly++; continue } // whole line was a direction/sound → not voiced
      toGen++
      if (samples.length < 6) samples.push(`${l.folder}/${l.lineId}.ogg  ·  ${l.voiceCast} (${model})`)
      if (DRY) continue
      if (LIMIT && collected >= LIMIT) continue // quick-proof cap
      const { base, speaker } = parseModel(model)
      if (!existsSync(modelPath(base))) { missingModels.add(base); continue }
      if (!byModel.has(base)) byModel.set(base, [])
      byModel.get(base)!.push({ text, speaker, ogg: oggPath(loc, l.folder, l.lineId) })
      collected++
    }

    // render, one loaded model at a time (the whole point — no per-line reload)
    let made = 0
    if (!DRY && byModel.size) {
      const totalJobs = [...byModel.values()].reduce((n, j) => n + j.length, 0)
      log(`▶ ${loc.toUpperCase()}: rendering ${totalJobs} line(s) across ${byModel.size} voice model(s) …`)
      for (const [base, jobs] of byModel) {
        log(`   · ${base} — ${jobs.length} line(s)`)
        made += runModelBatch(base, jobs)
      }
      totalNew += made
    }

    log(`── ${loc.toUpperCase()} ── existing: ${exist} · ${DRY ? 'to generate' : 'generated'}: ${DRY ? toGen : made}/${toGen} · no-text: ${noText} · direction-only(skipped): ${dirOnly} · no-model-for-locale: ${noModel}`)
    for (const s of samples) log(`     ${DRY ? '·' : '+'} ${s}`)
    log('')
  }
  rmSync(WAV_DIR, { recursive: true, force: true })

  if (missingModels.size) {
    log(`⚠ ${missingModels.size} voice model(s) missing from tools/piper/ — run \`pnpm voice-over:setup\`:`)
    for (const m of missingModels) log(`   ${m}`)
  }
  log(DRY ? '✓ dry run complete — no files written.' : `✓ generated ${totalNew} new voice-over file(s).`)
})
