/**
 * Shared voice-line enumeration for the voice-over tooling
 * (`gen-voice-over-todo.ts` + `gen-voice-over.ts`).
 *
 * Dry-runs every registered dialogue (`run`/`onFinished`) with a recording API
 * that captures each spoken line, and folds in every ambient SVM line. Returns a
 * flat list carrying everything the generator + the checklist need: the .ogg
 * base name, the speech sub-folder, the speaker, the source (English) text, and
 * the CAST voice (voices.ts) + its Piper model per locale.
 */
import type { DialogueApi, DialogueDef } from '@/game/defs/DialogueDef'
import { voiceIdFromKey, parseLineSpec } from '@/game/defs/DialogueDef'
import { TOWN_DIALOGUES } from '@/game/data/townDialogues'
import { GAUNTLET_DIALOGUES } from '@/game/data/dialogues'
import { NPC_DIALOGS } from '@/game/data/dialogs'
import { SVM_LINES } from '@/game/data/svmLines'
import { HERO_VOICE, npcVoice, svmVoice, voiceModel, isNonSpeechVoice } from '@/game/data/voices'
import enMessages from '@/i18n/locales/en'

export interface VoiceLine {
  kind: 'dialog' | 'svm'
  /** LINE_ID — the .ogg base name. */
  lineId: string
  /** Speech sub-folder under `public/speech/<locale>/`: the NPC id (dialogue) or
   *  `svm/<voiceCast>` (ambient monolog). */
  folder: string
  speaker: 'npc' | 'hero'
  /** English source text (the caption + what English TTS speaks). */
  enText: string
  /** voices.ts cast id (whose voice speaks this line). */
  voiceCast: string
  /** Resolved Piper model per locale ('' when non-speech). */
  piperEn: string
  piperDe: string
  /** Monster roar / *stage-direction* bark — never synthesized. */
  nonSpeech: boolean
  /** Dialogue host NPC id (undefined for SVM). */
  npcId?: string
}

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

const recorder = (npcId: string, out: Rec[]): DialogueApi => {
  const push = (speaker: 'npc' | 'hero', voiceId: string, text: string): void => { out.push({ npcId, voiceId, speaker, text }) }
  const api: DialogueApi = {
    npc: (id, text) => push('npc', id, text),
    hero: (id, text) => push('hero', id, text),
    say: (a, b) => {
      if ((a === 'npc' || a === 'hero') && typeof b === 'string') push(a, voiceIdFromKey(b), textFromKey(b))
      else { const l = parseLineSpec(a); push(l.speaker, l.voiceId, l.text ?? '') }
    },
    choice: (_label, handler) => { try { handler(api) } catch { /* branch may need live state */ } },
    end: () => {}, trade: () => {}, travel: () => {},
    knowsDia: () => false,
    setFlag: () => {}, getFlag: <T,>(_k: string, fb: T): T => fb,
    giveItem: () => {}, takeItem: () => false, hasItem: () => false, grantXp: () => {}
  }
  return api
}

const collectDialogRecs = (defs: DialogueDef[]): Rec[] => {
  const out: Rec[] = []
  for (const def of defs) {
    const api = recorder(def.npcId, out)
    try { def.run(api) } catch { /* keep whatever recorded before a throw */ }
    try { def.onFinished?.(api) } catch { /* onFinished rarely queues lines */ }
  }
  const seen = new Set<string>()
  return out.filter((r) => { const k = `${r.npcId}/${r.voiceId}`; if (seen.has(k)) return false; seen.add(k); return true })
}

/** Every voice line in the game (dialogue + SVM), with cast + model resolved. */
export const collectVoiceLines = (): VoiceLine[] => {
  const lines: VoiceLine[] = []

  for (const r of collectDialogRecs([...NPC_DIALOGS, ...TOWN_DIALOGUES, ...GAUNTLET_DIALOGUES])) {
    const voiceCast = r.speaker === 'hero' ? HERO_VOICE : npcVoice(r.npcId)
    lines.push({
      kind: 'dialog', lineId: r.voiceId, folder: r.npcId, speaker: r.speaker, enText: r.text,
      voiceCast, piperEn: voiceModel(voiceCast, 'en'), piperDe: voiceModel(voiceCast, 'de'),
      nonSpeech: isNonSpeechVoice(voiceCast), npcId: r.npcId
    })
  }

  for (const l of SVM_LINES) {
    const voiceCast = svmVoice(l.id)
    lines.push({
      kind: 'svm', lineId: l.id, folder: `svm/${voiceCast}`, speaker: 'npc', enText: l.text,
      voiceCast, piperEn: voiceModel(voiceCast, 'en'), piperDe: voiceModel(voiceCast, 'de'),
      nonSpeech: isNonSpeechVoice(voiceCast)
    })
  }

  return lines
}
