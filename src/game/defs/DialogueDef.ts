/**
 * TypeScript port of Gothic's `C_INFO` dialogue class (see the modkit's
 * `Content\Story\Dialoge\DIA_*.d` and `Gothic 2 game design.md`), extended with
 * a Gothic-2-authentic **inline authoring** layer and **per-line voice-over**.
 *
 * Two authoring styles are supported (see `dialog-system.md`):
 *
 *  1. Inline (Gothic 2 / the recommended style) — the line's text is written
 *     right in the `run` body and every line carries a stable LINE_ID that
 *     doubles as its voice-over file name:
 *
 *        run: (d) => {
 *          d.npc ('DIA_GUILDMASTER_HELLO_01', 'Well met, adventurer.')
 *          d.hero('DIA_GUILDMASTER_HELLO_02', 'I am looking for work.')
 *          // or the Daedalus-style one-liner (`>` = the hero speaks):
 *          d.say ('DIA_GUILDMASTER_HELLO_03 // > What can you offer me?')
 *          d.end()   // AI_StopProcessInfos — closes the whole conversation
 *        }
 *
 *  2. Legacy i18n keys — `d.say('npc'|'hero', 'guild.hello1')` renders
 *     `t('dream.dia.guild.hello1')`. Still fully supported; the voice-over file
 *     name is derived from the key (`guild.hello1` → `DIA_GUILD_HELLO1`).
 *
 * Voice-over: each spoken line resolves to
 *   `public/speech/<locale>/<npcId>/<LINE_ID>.ogg`
 * Drop an .ogg with that exact name in and it plays automatically — no code
 * change, no manifest. Missing files degrade gracefully to text-only.
 *
 * Mapping to the original C_INFO:
 *   C_INFO.npc         → `npcId`         (host NPC — also the speech sub-folder)
 *   C_INFO.nr          → `nr`            (ascending sort; EXIT = 999)
 *   C_INFO.important   → `important`     (auto-runs on perception / greeting)
 *   C_INFO.permanent   → `permanent`     (stays selectable after being told)
 *   C_INFO.condition() → `condition(d)`  (returns boolean)
 *   C_INFO.information()→ `run(d)`        (queues AI_Output lines / choices / end)
 *   C_INFO.description → `text` (inline)  or `descriptionKey` (i18n)
 *   C_INFO.trade       → `trade`         (opens the trade screen)
 */

export type Speaker = 'npc' | 'hero'

/** One spoken line queued by `run`. Carries the voice-over id + either inline
 *  source text (`text`) or a legacy i18n key (`textKey`). */
export interface DialogueLine {
  speaker: Speaker
  /** LINE_ID — the voice-over file base name (…/<npcId>/<voiceId>.ogg). */
  voiceId: string
  /** Inline source text (Gothic-2 authoring). */
  text?: string
  /** Legacy i18n key, resolved under `dream.dia.<textKey>`. */
  textKey?: string
  params?: Record<string, unknown>
}

export interface DialogueApi {
  /** Queue an NPC spoken line. `id` is the LINE_ID / voice-over file name. */
  npc(id: string, text: string, params?: Record<string, unknown>): void
  /** Queue a hero (player) spoken line. */
  hero(id: string, text: string, params?: Record<string, unknown>): void
  /**
   * Flexible line author:
   *  • `say('DIA_X // text')`      → NPC line, voice `DIA_X`
   *  • `say('DIA_X // > text')`    → hero line (the `>` marks the player)
   *  • `say('npc'|'hero', key)`    → LEGACY i18n key (`dream.dia.<key>`)
   */
  say(specOrSpeaker: string, textKeyOrParams?: string | Record<string, unknown>, params?: Record<string, unknown>): void
  /** Add a sub-choice (Info_AddChoice) shown after this info's lines play.
   *  `label` is inline text; give it a stable translation ID with the spec form
   *  `'CHOICE_ID // Label text'` so it can be localised like a line (see
   *  `dialogueLang.ts`). A plain string is also treated as a legacy i18n key
   *  under `dream.<label>` if one exists. */
  choice(label: string, handler: (api: DialogueApi) => void, params?: Record<string, unknown>): void
  /** End the conversation (AI_StopProcessInfos) once the queued lines finish. */
  end(): void
  /** Fast-travel to a dungeon floor (the portal warden's shortcut). */
  travel(floor: number): void
  /** Open the merchant trade screen after the lines play (C_INFO.trade). */
  trade(): void
  /** Has a dialog already been played/read? (Gothic's `Npc_KnowsInfo`.)
   *  Accepts an INFO id (a `DialogueDef.id`, marked known after its `run`) or a
   *  spoken LINE id (a LINE_ID / voiceId, marked known once shown). Use it in a
   *  `condition` or inside `run` to branch on what the player has already seen:
   *    condition: (d) => d.knowsDia('DIA_GUILDMASTER_HELLO'),
   *    run: (d) => d.knowsDia('DIA_X_INTRO') ? d.npc('DIA_X_AGAIN', 'As I said…')
   *                                          : d.npc('DIA_X_INTRO', 'Listen…') */
  knowsDia(dialogId: string): boolean
  /** Persistent dialogue/quest flags (stored in `g2_dialogue`). */
  setFlag(key: string, value: unknown): void
  getFlag<T = unknown>(key: string, fallback: T): T
  /** Inventory side effects. */
  giveItem(id: string, count?: number): void
  takeItem(id: string, count?: number): boolean
  hasItem(id: string, count?: number): boolean
  /** XP reward. */
  grantXp(amount: number): void
}

export interface DialogueDef {
  id: string
  npcId: string
  nr: number
  important?: boolean
  permanent?: boolean
  trade?: boolean
  /** Inline choice label (Gothic-2 authoring). */
  text?: string
  /** Legacy i18n choice key (resolved under `dream.<descriptionKey>`). */
  descriptionKey?: string
  condition?: (api: DialogueApi) => boolean
  run: (api: DialogueApi) => void
  /** Runs after every queued line of this info has finished playing (rewards,
   *  world events). Mirrors Zora's `onFinished`. */
  onFinished?: (api: DialogueApi) => void
}

/** Derive a stable voice-over LINE_ID from a legacy i18n key, e.g.
 *  `guild.hello1` → `DIA_GUILD_HELLO1`. Kept deterministic so the same key
 *  always maps to the same .ogg file name. */
export const voiceIdFromKey = (key: string): string =>
  'DIA_' + key.replace(/[^A-Za-z0-9]+/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, '').toUpperCase()

/** Parse a Daedalus-style one-liner `'LINE_ID // [>] text'` into a line.
 *  A leading `>` on the text marks the hero (player) as the speaker. */
export const parseLineSpec = (spec: string): DialogueLine => {
  const m = spec.match(/^\s*([^/]+?)\s*\/\/\s*(.*)$/)
  const voiceId = (m?.[1] ?? spec).trim()
  let text = (m?.[2] ?? '').trim()
  const hero = text.startsWith('>')
  if (hero) text = text.replace(/^>\s*/, '')
  return { speaker: hero ? 'hero' : 'npc', voiceId, text }
}

/** Parse a sub-choice label. `'CHOICE_ID // Label text'` gives the choice a
 *  stable translation ID (so it can be localised like a line); a plain string is
 *  used verbatim (and, for back-compat, also treated as a legacy i18n key). */
export const parseChoiceSpec = (label: string): { transId?: string; text: string } => {
  const m = label.match(/^\s*([^/]+?)\s*\/\/\s*(.*)$/)
  if (m) return { transId: m[1]!.trim(), text: m[2]!.trim() }
  return { text: label }
}
