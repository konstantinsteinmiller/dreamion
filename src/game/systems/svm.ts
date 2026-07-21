import { ref } from 'vue'
import { SVM_LINES, type SvmLine } from '../data/svmLines'
import { svmVoice } from '../data/voices'
import { playSvmSpeech, stopSvmSpeech, speechLocale } from './speech'
import { translateDialogText } from './dialogueLang'

/**
 * Ambient monolog (SVM) runner. `playSvm(id)` shows a brief floating subtitle
 * and plays the matching voice-over (if recorded) on the ambient channel —
 * never interrupting an open conversation. Barks are rate-limited so a mob of
 * monsters doesn't shout in unison.
 */

const registry = new Map<string, SvmLine>(SVM_LINES.map((l) => [l.id, l]))

/** All SVM lines — used by the voice-over tooling. */
export const allSvmLines = (): SvmLine[] => [...registry.values()]

export interface ActiveSvm { id: string; text: string; speaker: string; x?: number; z?: number }
export const currentSvm = ref<ActiveSvm | null>(null)

let hideTimer: number | null = null
let lastAt = 0

export interface PlaySvmOpts {
  /** Speaker name shown before the line (e.g. the NPC / monster name). */
  speaker?: string
  /** Minimum ms between any two barks (default 900). */
  throttleMs?: number
  /** World position of the SVM source — SVMs are LOCAL sounds, so the voice-over
   *  attenuates with the listener's distance from here (full ≤5 m, silent >30 m).
   *  Omit for a non-positional bark (e.g. the hero's own combat shout). */
  x?: number
  z?: number
}

/** Bark an ambient monolog line by its LINE_ID. No-op for unknown ids. */
export const playSvm = (id: string, opts: PlaySvmOpts = {}): void => {
  const line = registry.get(id)
  if (!line) return
  const now = performance.now()
  if (now - lastAt < (opts.throttleMs ?? 900)) return
  lastAt = now

  // localise the subtitle so it matches the (localised) voice-over — the
  // hand-authored or machine (auto-de) German text, falling back to the English
  // source when none exists
  const text = translateDialogText(id, speechLocale()) ?? line.text
  currentSvm.value = { id, text, speaker: opts.speaker ?? '', x: opts.x, z: opts.z }
  if (hideTimer != null) window.clearTimeout(hideTimer)

  // subtitle stays up for the voice length, or a text-length fallback
  const fallbackMs = 1400 + text.length * 45
  const hide = (ms: number): void => {
    if (hideTimer != null) window.clearTimeout(hideTimer)
    hideTimer = window.setTimeout(() => { if (currentSvm.value?.id === id) currentSvm.value = null }, ms)
  }
  hide(fallbackMs)
  const src = opts.x !== undefined && opts.z !== undefined ? { x: opts.x, z: opts.z } : null
  // SVM voice-overs live under `svm/<voiceId>/` (per Gothic-style voice); the
  // loader falls back to a flat `svm/<id>.ogg` and the locale root, so older
  // flat drops still play.
  void playSvmSpeech(id, () => hide(150), `svm/${svmVoice(id)}`, src).then((durMs) => { if (durMs) hide(durMs + 200) })
}

/** Max distance (metres) at which a positional SVM's subtitle box is shown. */
export const SVM_SUBTITLE_RANGE = 10

/**
 * Whether the SVM subtitle box should be visible given the live player position.
 * Non-positional barks (no x/z) always show. Positional ones show only while the
 * player is within {@link SVM_SUBTITLE_RANGE} metres of the speaker, so the box
 * disappears as the player walks away and reappears if they return.
 */
export const svmSubtitleVisible = (
  svm: ActiveSvm | null,
  player: { x: number; z: number } | null | undefined,
): boolean => {
  if (!svm) return false
  if (svm.x === undefined || svm.z === undefined) return true
  if (!player) return true
  const dx = player.x - svm.x
  const dz = player.z - svm.z
  return dx * dx + dz * dz <= SVM_SUBTITLE_RANGE * SVM_SUBTITLE_RANGE
}

/** Pick a random SVM id from a set (e.g. greeting variants). */
export const randomSvm = (ids: string[]): string => ids[Math.floor(Math.random() * ids.length)]!

export const clearSvm = (): void => {
  if (hideTimer != null) window.clearTimeout(hideTimer)
  currentSvm.value = null
  stopSvmSpeech()
}
