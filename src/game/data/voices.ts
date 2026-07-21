/**
 * VOICE CASTING — the Gothic-2-style "who sounds like what" table.
 *
 * Every spoken line (dialogue + ambient SVM monolog) is voiced by a named
 * VOICE. A voice is a stable id plus the local Piper TTS model used to
 * synthesize it in each locale (see `scripts/gen-voice-over.ts` +
 * `voice-over-workflow.md`). Distinct casting is the whole point: Smith Gorlan
 * growls in a different voice than Alchemist Vera, who differs again from the
 * hero — exactly as Gothic 2 assigned a numbered voice to each speaker.
 *
 * MAXIMUM VARIETY: nearly every named character has its OWN voice. English draws
 * on ~15 distinct single-speaker Piper voices for the leads PLUS the 900-speaker
 * multi-speaker pool `en_US-libritts_r-medium` (selected by `#<speakerId>`) for
 * everyone else. German is capped by Piper's smaller German catalog — the six
 * single-speaker voices (thorsten / karlsson / pavoque / eva_k / kerstin /
 * ramona) go to the flagship + gender-critical roles, and the multi-speaker pool
 * `de_DE-mls-medium#<id>` supplies the rest (per-id gender is unknown, so re-tune
 * a mapping if a voice sounds wrong — that's the only knob here).
 *
 * Folder layout the generator writes into (and the runtime reads back):
 *   • dialogue → `public/speech/<locale>/<npcId>/<LINE_ID>.ogg`   (by NPC)
 *   • SVM      → `public/speech/<locale>/svm/<voiceId>/<LINE_ID>.ogg` (by voice)
 * so production recordings can be dropped in per-character to overwrite the TTS.
 *
 * A voice with EMPTY models (`{ en: '', de: '' }`) is NON-SPEECH — monster roars
 * and *stage-direction* barks. The generator skips those. `isNonSpeechVoice`
 * gates that.
 *
 * Piper model ids are the HuggingFace `rhasspy/piper-voices` names
 * (`<lang>-<name>-<quality>`), with an optional `#<speakerId>` to pick one voice
 * out of a multi-speaker model. `voice-over:setup` downloads each base model
 * once. Re-cast freely — change a mapping, delete the stale `.ogg`s, re-run
 * `voice-over:generate`.
 */

export interface VoiceModel {
  /** Piper model id (opt. `#speakerId`) for English. '' = non-speech. */
  en: string
  /** Piper model id (opt. `#speakerId`) for German. '' = non-speech. */
  de: string
}

/**
 * The cast. Keyed by voiceId — also the SVM sub-folder name.
 *
 * GENDER-CORRECT casting: every voice uses a KNOWN-gender single-speaker Piper
 * model — no multi-speaker "#speakerId" pools, whose per-id gender is
 * unpredictable and once handed a male trader (Bjoern) a female voice. That
 * caps variety at the free catalog's known voices — English is rich (≈9 male +
 * ≈9 female distinct), German is thin (3 male: thorsten/karlsson/pavoque · 3
 * female: eva_k/kerstin/ramona), so male/female roles SHARE within a language
 * (Gothic did the same). `# M`/`# F` marks each voice's gender.
 */
export const VOICES: Record<string, VoiceModel> = {
  // ── the player hero — clear, confident ──
  hero: { en: 'en_US-ryan-high', de: 'de_DE-thorsten-medium' }, // M
  // ── authority + court ──
  guildmaster: { en: 'en_US-lessac-medium', de: 'de_DE-pavoque-low' }, // M
  king: { en: 'en_GB-alan-medium', de: 'de_DE-thorsten-high' }, // M
  queen: { en: 'en_GB-southern_english_female-low', de: 'de_DE-ramona-low' }, // F
  princess: { en: 'en_GB-jenny_dioco-medium', de: 'de_DE-eva_k-x_low' }, // F
  noble: { en: 'en_US-hfc_male-medium', de: 'de_DE-pavoque-low' }, // M
  // ── guild + guard ──
  receptionist: { en: 'en_US-kristin-medium', de: 'de_DE-ramona-low' }, // F
  warden: { en: 'en_GB-cori-high', de: 'de_DE-kerstin-low' }, // F
  guard: { en: 'en_GB-northern_english_male-medium', de: 'de_DE-karlsson-low' }, // M
  // ── artisans / traders ──
  smith: { en: 'en_US-norman-medium', de: 'de_DE-karlsson-low' }, // M
  armorer: { en: 'en_US-joe-medium', de: 'de_DE-karlsson-low' }, // M
  alchemist: { en: 'en_US-hfc_female-medium', de: 'de_DE-eva_k-x_low' }, // F
  merchantM: { en: 'en_US-danny-low', de: 'de_DE-pavoque-low' }, // M — Bjoern & the general traders
  merchantF: { en: 'en_US-kathleen-low', de: 'de_DE-kerstin-low' }, // F — Isolde
  // ── teachers ──
  theodor: { en: 'en_US-kusal-medium', de: 'de_DE-thorsten-high' }, // M
  leoniras: { en: 'en_US-hfc_male-medium', de: 'de_DE-pavoque-low' }, // M
  konstantin: { en: 'en_US-lessac-medium', de: 'de_DE-thorsten-high' }, // M
  // ── the mage academy (north-west tower) — spread over the male voices ──
  haynold: { en: 'en_US-kusal-medium', de: 'de_DE-pavoque-low' }, // M
  mageVylan: { en: 'en_US-norman-medium', de: 'de_DE-karlsson-low' }, // M
  mageSerpentis: { en: 'en_US-joe-medium', de: 'de_DE-thorsten-high' }, // M
  mageZyron: { en: 'en_GB-alan-medium', de: 'de_DE-pavoque-low' }, // M
  mageAetheris: { en: 'en_US-hfc_male-medium', de: 'de_DE-karlsson-low' }, // M
  mageFontradis: { en: 'en_US-lessac-medium', de: 'de_DE-thorsten-medium' }, // M
  mageRykar: { en: 'en_GB-northern_english_male-medium', de: 'de_DE-pavoque-low' }, // M
  // ── the fountain preacher ──
  herald: { en: 'en_GB-alan-medium', de: 'de_DE-thorsten-high' }, // M
  // ── quest folk + ambient townsfolk ──
  child: { en: 'en_US-ljspeech-high', de: 'de_DE-eva_k-x_low' }, // F (young)
  townsfolkM: { en: 'en_US-danny-low', de: 'de_DE-karlsson-low' }, // M
  townsfolkF: { en: 'en_US-amy-medium', de: 'de_DE-ramona-low' }, // F
  townsfolkM2: { en: 'en_US-joe-medium', de: 'de_DE-pavoque-low' }, // M
  townsfolkF2: { en: 'en_GB-alba-medium', de: 'de_DE-kerstin-low' }, // F
  // ── NON-SPEECH: monster roars / *stage-direction* barks — never TTS'd ──
  monster: { en: '', de: '' }
}

/** The hero's voice id — used for every hero (player) line, in ANY dialogue. */
export const HERO_VOICE = 'hero'
/** Default when an NPC isn't cast explicitly below. */
const FALLBACK_NPC_VOICE = 'townsfolkM'

/** Dialogue NPC id → voiceId. NPC ids come from the `DIA_*` files (their
 *  `const npcId`) plus the ambient town/gauntlet speakers. */
const NPC_VOICE: Record<string, string> = {
  guildmaster: 'guildmaster',
  'guild-receptionist': 'receptionist',
  'dungeon-guide': 'warden',
  'npc-warden': 'warden',
  smith: 'smith',
  'town-smith': 'smith',
  armorer: 'armorer',
  alchemist: 'alchemist',
  'merchant-trader': 'merchantM',
  'town-merchant': 'merchantM',
  'town-bjoern': 'merchantM', // Bjoern — the (male) weapons specialist
  'fine-trader': 'merchantF',
  king: 'king',
  queen: 'queen',
  princess: 'princess',
  'town-mayor': 'noble',
  'town-noble': 'noble',
  'town-guard': 'guard',
  'barracks-officer': 'guard',
  theodor: 'theodor',
  leoniras: 'leoniras',
  konstantin: 'konstantin',
  haynold: 'haynold',
  vylan: 'mageVylan',
  serpentis: 'mageSerpentis',
  zyron: 'mageZyron',
  aetheris: 'mageAetheris',
  fontradis: 'mageFontradis',
  rykar: 'mageRykar',
  'hostage-girl': 'child',
  'town-citizen': 'townsfolkM',
  'npc-gwen': 'townsfolkF',
  'npc-mara': 'townsfolkF2',
  'npc-rook': 'townsfolkM2',
  'npc-edgar': 'townsfolkM',
  'npc-bran': 'townsfolkM2',
  herald: 'herald'
}

/** The voiceId for a dialogue NPC (its own lines). Hero lines always use
 *  {@link HERO_VOICE} regardless of which NPC's conversation they sit in. */
export const npcVoice = (npcId: string): string => NPC_VOICE[npcId] ?? FALLBACK_NPC_VOICE

/** The voiceId for an ambient SVM monolog line, keyed off its LINE_ID prefix. */
export const svmVoice = (svmId: string): string => {
  if (/^SVM_(HERO|HIT|KNOCKED)/.test(svmId)) return HERO_VOICE
  if (svmId.startsWith('SVM_HERALD')) return 'herald'
  if (svmId.startsWith('SVM_GUARD')) return 'guard'
  if (svmId.startsWith('SVM_IDLE')) return 'townsfolkM2'
  // roars / *stage-direction* barks: no words to synthesize
  if (/^SVM_(MONSTER|WOLF|ICEGOLEM|ICEBEAR|BEAST|DRAGON|HYDRA)/.test(svmId)) return 'monster'
  // generic townsfolk greetings
  return 'townsfolkM'
}

/** True for a voice that must NOT be synthesized (monster roars, SFX barks). */
export const isNonSpeechVoice = (voiceId: string): boolean => {
  const v = VOICES[voiceId]
  return !v || (!v.en && !v.de)
}

/** The Piper model (opt. `#speakerId`) for a voiceId in a locale, or '' when
 *  non-speech / unknown. */
export const voiceModel = (voiceId: string, locale: string): string => {
  const v = VOICES[voiceId]
  if (!v) return ''
  return locale.startsWith('de') ? v.de : v.en
}

/** Every distinct, speakable BASE Piper model referenced by the cast (speaker
 *  suffixes stripped + deduped) — for `voice-over:setup` to pre-download. */
export const allPiperModels = (): string[] => {
  const set = new Set<string>()
  for (const v of Object.values(VOICES)) {
    if (v.en) set.add(v.en.split('#')[0]!)
    if (v.de) set.add(v.de.split('#')[0]!)
  }
  return [...set].sort()
}
