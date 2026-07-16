// @vitest-environment jsdom
/**
 * Voice-over TODO generator.
 *
 *   pnpm voice-over:todo
 *
 * Walks EVERY registered dialogue (town, gauntlet, and the hand-authored
 * `DIA_*` files) plus every ambient SVM line, enumerates each spoken line by
 * dry-running the Gothic-style `run` bodies with a recording API, checks which
 * voice-over `.ogg` files already exist under `public/speech/<locale>/…`, and
 * writes `voice-over-todo.md` — a record-ready checklist (checkbox + strike-
 * through once the file exists) of LINE_ID · file path · speaker · text.
 *
 * Run under vitest purely to reuse its TS + `@/` alias + jsdom (localStorage)
 * environment — it is a generator, not a unit test.
 */
import { test } from 'vitest'
import { writeFileSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'
import type { DialogueApi, DialogueDef } from '@/game/defs/DialogueDef'
import { voiceIdFromKey, parseLineSpec } from '@/game/defs/DialogueDef'
import { TOWN_DIALOGUES } from '@/game/data/townDialogues'
import { GAUNTLET_DIALOGUES } from '@/game/data/dialogues'
import { NPC_DIALOGS } from '@/game/data/dialogs'
import { SVM_LINES } from '@/game/data/svmLines'
import enMessages from '@/i18n/locales/en'

const LOCALE = process.env.VO_LOCALE || 'en'
const ROOT = process.cwd()

// Friendly speaker names per NPC id (the dialogue host). Fallback: title-case.
const NPC_NAMES: Record<string, string> = {
  guildmaster: 'Guildmaster Aldwin',
  'guild-receptionist': 'Guildmistress Aria',
  'dungeon-guide': 'Warden Ksenia',
  'town-merchant': 'Merchant Bartok',
  'town-smith': 'Smith Gorlan',
  'town-citizen': 'Townsfolk',
  'town-guard': 'Town Guard',
  'town-noble': 'Noble',
  'town-mayor': 'Mayor Aldric',
  // the teachers
  theodor: 'Theodor (Weapons Master)',
  leoniras: 'Leoniras (Archer)',
  konstantin: 'Konstantin (Magus)',
  armorer: 'The Armourer',
  'npc-gwen': 'Gwen', 'npc-rook': 'Rook', 'npc-edgar': 'Edgar',
  'npc-warden': 'Warden Halbrecht', 'npc-mara': 'Mara', 'npc-bran': 'Bran'
}
const titleCase = (s: string): string => s.replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
const npcName = (npcId: string): string => NPC_NAMES[npcId] ?? titleCase(npcId)

// Resolve an English line from a legacy i18n key under `dream.dia.<key>`.
const getPath = (obj: unknown, path: string): string | undefined => {
  let cur: unknown = obj
  for (const seg of path.split('.')) {
    if (cur && typeof cur === 'object' && seg in (cur as Record<string, unknown>)) cur = (cur as Record<string, unknown>)[seg]
    else return undefined
  }
  return typeof cur === 'string' ? cur : undefined
}
const textFromKey = (key: string): string => getPath(enMessages as unknown, `dream.dia.${key}`) ?? `(dream.dia.${key})`

interface Rec { npcId: string; voiceId: string; speaker: 'npc' | 'hero'; text: string }

/** Build a recording API that captures spoken lines (and dives into choices /
 *  onFinished) while no-op'ing every side effect. */
const recorder = (npcId: string, out: Rec[]): DialogueApi => {
  const push = (speaker: 'npc' | 'hero', voiceId: string, text: string): void => { out.push({ npcId, voiceId, speaker, text }) }
  const api: DialogueApi = {
    npc: (id, text) => push('npc', id, text),
    hero: (id, text) => push('hero', id, text),
    say: (a, b) => {
      if ((a === 'npc' || a === 'hero') && typeof b === 'string') push(a, voiceIdFromKey(b), textFromKey(b))
      else { const l = parseLineSpec(a); push(l.speaker, l.voiceId, l.text ?? '') }
    },
    choice: (_label, handler) => { try { handler(api) } catch { /* branch may need live state — capture what we can */ } },
    end: () => {}, trade: () => {}, travel: () => {},
    // MUST be present: a DIA calling `d.knowsDia(...)` would otherwise throw a
    // TypeError that the `try/catch` around `def.run` swallows, silently dropping
    // every line after that call from the checklist. `false` = the first-visit
    // branch, which is the one worth recording first.
    knowsDia: () => false,
    setFlag: () => {}, getFlag: <T,>(_k: string, fb: T): T => fb,
    giveItem: () => {}, takeItem: () => false, hasItem: () => false, grantXp: () => {}
  }
  return api
}

const collectDialogLines = (defs: DialogueDef[]): Rec[] => {
  const out: Rec[] = []
  for (const def of defs) {
    const api = recorder(def.npcId, out)
    try { def.run(api) } catch { /* keep whatever was recorded before a throw */ }
    try { def.onFinished?.(api) } catch { /* onFinished rarely queues lines */ }
  }
  // de-dupe by folder+voiceId (factories reuse keys), keep first
  const seen = new Set<string>()
  return out.filter((r) => { const k = `${r.npcId}/${r.voiceId}`; if (seen.has(k)) return false; seen.add(k); return true })
}

const svmSpeaker = (category: string, id: string): string =>
  category === 'combat' && id.startsWith('SVM_HERO') ? 'Player' : category === 'monster' ? 'Monster' : 'NPC'

const esc = (s: string): string => s.replace(/\r?\n/g, ' ').replace(/\|/g, '\\|').trim()
const oggPathNested = (folder: string, voiceId: string): string => `public/speech/${LOCALE}/${folder}/${voiceId}.ogg`
const oggPathFlat = (voiceId: string): string => `public/speech/${LOCALE}/${voiceId}.ogg`
// the loader accepts EITHER the per-NPC subfolder OR the flat locale folder, so a
// line counts as recorded if the .ogg is in EITHER spot (this is why files dropped
// straight into `public/speech/<locale>/` now tick off).
const fileExists = (folder: string, voiceId: string): boolean =>
  existsSync(resolve(ROOT, oggPathNested(folder, voiceId))) || existsSync(resolve(ROOT, oggPathFlat(voiceId)))

// The "Player" speaker badge — BLUE text on a GOLD background so hero lines are
// instantly distinguishable from NPC lines (`<<Name>>`) when scanning to record.
const PLAYER_BADGE = '<span style="color:#1d4ed8;background:#e8c86a;padding:1px 6px;border-radius:4px;font-weight:700;">Player</span>'

interface Entry { voiceId: string; speaker: string; text: string; folder: string; exists: boolean }
const toEntry = (voiceId: string, speaker: string, text: string, folder: string): Entry => ({
  voiceId, speaker, text, folder, exists: fileExists(folder, voiceId)
})

const renderEntry = (e: Entry): string => {
  const speakerTag = e.speaker === 'Player' ? PLAYER_BADGE : `<<${e.speaker}>>`
  // show the FLAT path — the simplest drop location (the per-NPC subfolder also works)
  const body = `\`${e.voiceId}\` — ${speakerTag}: "${esc(e.text)}"  ·  \`${oggPathFlat(e.voiceId)}\``
  return e.exists ? `- [x] ~~${body}~~` : `- [ ] ${body}`
}

test('generate voice-over-todo.md', () => {
  const dialogLines = collectDialogLines([...NPC_DIALOGS, ...TOWN_DIALOGUES, ...GAUNTLET_DIALOGUES])

  // group dialogue lines by NPC (folder = npcId)
  const byNpc = new Map<string, Entry[]>()
  for (const r of dialogLines) {
    const e = toEntry(r.voiceId, r.speaker === 'hero' ? 'Player' : npcName(r.npcId), r.text, r.npcId)
    if (!byNpc.has(r.npcId)) byNpc.set(r.npcId, [])
    byNpc.get(r.npcId)!.push(e)
  }
  const svmEntries = SVM_LINES.map((l) => toEntry(l.id, svmSpeaker(l.category, l.id), l.text, 'svm'))

  const all = [...[...byNpc.values()].flat(), ...svmEntries]
  const total = all.length
  const done = all.filter((e) => e.exists).length

  const lines: string[] = []
  lines.push('# Voice-over TODO')
  lines.push('')
  lines.push(`> Auto-generated by \`pnpm voice-over:todo\` — **do not edit by hand** (re-run to refresh).`)
  lines.push(`> Locale: \`${LOCALE}\`  ·  **${done} / ${total}** lines recorded  ·  **${total - done}** remaining.`)
  lines.push('')
  lines.push('To add a voice-over: record the line, save it as an **`.ogg`** named exactly after the')
  lines.push(`LINE_ID, and drop it into \`public/speech/${LOCALE}/\` (flat — the simplest) **or** the per-NPC`)
  lines.push('subfolder shown per line. Re-run the command — the entry ticks itself off automatically.')
  lines.push(`The ${PLAYER_BADGE} badge marks a HERO (player) line; \`<<Name>>\` marks the NPC / monster —`)
  lines.push('so you can instantly tell who speaks each line. Each `LINE_ID` is globally unique.')
  lines.push('')

  const npcIds = [...byNpc.keys()].sort((a, b) => npcName(a).localeCompare(npcName(b)))
  for (const npcId of npcIds) {
    const entries = byNpc.get(npcId)!
    const d = entries.filter((e) => e.exists).length
    lines.push(`## ${npcName(npcId)}  ·  ${d}/${entries.length}  ·  <sub>subfolder \`speech/${LOCALE}/${npcId}/\`</sub>`)
    lines.push('')
    for (const e of entries) lines.push(renderEntry(e))
    lines.push('')
  }

  const sd = svmEntries.filter((e) => e.exists).length
  lines.push(`## Ambient monolog — SVM  ·  \`public/speech/${LOCALE}/svm/\`  ·  ${sd}/${svmEntries.length}`)
  lines.push('')
  for (const e of svmEntries) lines.push(renderEntry(e))
  lines.push('')

  writeFileSync(resolve(ROOT, 'voice-over-todo.md'), lines.join('\n'))
  // eslint-disable-next-line no-console
  console.log(`voice-over-todo.md — ${done}/${total} recorded, ${total - done} remaining`)
})
