import { watch } from 'vue'
import useUser from '@/use/useUser'
import { isMobileAudioMuted } from '@/use/useMobileAudioMute'
import { isMuted } from '@/use/useCrazyMuteSync'
import { prependBaseUrl } from '@/utils/function'
import { dialogueActive } from './dialogue'

/**
 * Voice-over loader — the drag-and-drop speech layer.
 *
 * A spoken line's audio lives at
 *   `public/speech/<locale>/<folder>/<LINE_ID>.ogg`
 * where `<folder>` is the host NPC id for dialogue lines, or `svm` for ambient
 * monolog (SVM) lines. Record an .ogg, name it exactly after the LINE_ID, drop
 * it in the folder — it plays automatically the next time that line fires. No
 * manifest, no code change. A missing file degrades gracefully to text-only
 * (the subtitle stays up for a text-length duration instead).
 *
 * Two independent channels: `dialog` (blocking conversation) and `svm` (ambient
 * barks). An SVM never cuts a running conversation line and vice versa. Volume
 * follows the dedicated NPC-voice slider; mobile mute silences it.
 *
 * SVMs are additionally LOCAL and DUCKED:
 *   • local  — full volume within `SVM_FULL_M` of the source, then a linear
 *     fall-off to 1% at `SVM_MAX_M`, silent beyond (scenes feed the listener
 *     position via `setSvmListener`, and the source via `playSvmSpeech`);
 *   • ducked — while a conversation is open, every SVM (already playing OR
 *     newly fired) drops to `SVM_DIALOGUE_DUCK` so barks don't talk over it.
 */

const { userVoiceVolume, userSvmVolume, userLanguage } = useUser()

/** True when audio is muted by EITHER mute button (desktop volume-mute or the
 *  mobile hard-silence). Voice-over/SVM play through HTMLAudio (outside the Web
 *  Audio gain), so they must honour this explicitly. */
const audioMuted = (): boolean => isMobileAudioMuted.value || isMuted.value

/** 2-letter speech locale folder (falls back to `en`). */
export const speechLocale = (): string => (userLanguage?.value || 'en').slice(0, 2).toLowerCase()

/** Absolute URL of a line's voice-over file (base-url aware). */
export const speechUrl = (folder: string, voiceId: string): string =>
  prependBaseUrl(`/speech/${speechLocale()}/${folder ? folder + '/' : ''}${voiceId}.ogg`)

/** Candidate URLs for a line, most-specific first: the full folder, then each
 *  PARENT folder, then the FLAT locale folder. A slashed folder (SVM's
 *  `svm/<voiceId>`) therefore resolves `svm/<voiceId>/<ID>.ogg` first, falling
 *  back to `svm/<ID>.ogg` and finally `speech/<locale>/<ID>.ogg` — LINE_IDs are
 *  globally unique, so a file dropped straight into `speech/<locale>/` works too. */
const speechCandidates = (folder: string, voiceId: string): string[] => {
  const urls: string[] = []
  const segs = folder ? folder.split('/').filter(Boolean) : []
  for (let n = segs.length; n >= 1; n--) urls.push(speechUrl(segs.slice(0, n).join('/'), voiceId))
  urls.push(speechUrl('', voiceId)) // flat locale folder (last resort)
  return urls
}

// ─── SVM spatialisation + dialogue ducking ───────────────────────────────────
export interface SvmSource { x: number; z: number }
export const SVM_FULL_M = 5 // full volume within this radius of the source
export const SVM_MAX_M = 30 // 1% at this distance; silent beyond
export const SVM_DIALOGUE_DUCK = 0.2 // SVM volume multiplier while a conversation is open
let svmListenerX = 0
let svmListenerZ = 0

/** SVM distance attenuation 0..1: 1.0 within 5 m, a straight line down to 0.01
 *  at 30 m, and 0 beyond 30 m. Pure function of distance (metres). */
export const svmGainAt = (distance: number): number => {
  if (distance <= SVM_FULL_M) return 1
  if (distance > SVM_MAX_M) return 0
  return 1 - 0.99 * ((distance - SVM_FULL_M) / (SVM_MAX_M - SVM_FULL_M))
}
/** Combined SVM multiplier: distance fall-off × dialogue duck (pure/testable). */
export const svmVolumeMultiplier = (distance: number, dialogueOpen: boolean): number =>
  svmGainAt(distance) * (dialogueOpen ? SVM_DIALOGUE_DUCK : 1)

const svmDistanceOf = (src: SvmSource | null): number =>
  src ? Math.hypot(svmListenerX - src.x, svmListenerZ - src.z) : 0 // non-positional → full
/** Effective SVM volume: the SVM slider × distance × dialogue duck. */
const svmVolume = (src: SvmSource | null): number =>
  userSvmVolume.value * svmVolumeMultiplier(svmDistanceOf(src), dialogueActive.value)

interface Channel {
  play: (folder: string, voiceId: string, onEnded?: () => void, src?: SvmSource | null) => Promise<number | null>
  stop: () => void
  /** Re-apply the current volume to a still-playing clip (distance / duck moved). */
  refresh: () => void
}

const clamp01 = (v: number): number => Math.max(0, Math.min(1, v))

const makeChannel = (volumeOf: (src: SvmSource | null) => number): Channel => {
  let current: HTMLAudioElement | null = null
  let curSrc: SvmSource | null = null
  const stop = (): void => {
    if (current) { current.pause(); current.src = ''; current = null }
    curSrc = null
  }
  const refresh = (): void => { if (current) current.volume = audioMuted() ? 0 : clamp01(volumeOf(curSrc)) }
  /**
   * Play a line's voice-over, trying each candidate path in turn. Resolves the
   * moment playback status is known:
   *   • a NUMBER — a clip is PLAYING; the value is its length in ms (0 if the
   *     browser hasn't reported a duration yet). Callers should wait for
   *     `onEnded` (fired when it finishes) rather than a timer.
   *   • `null`   — NOTHING is playing (no file found on any path, autoplay
   *     blocked, muted, or the source is out of earshot).
   */
  const play = (folder: string, voiceId: string, onEnded?: () => void, src: SvmSource | null = null): Promise<number | null> => {
    stop()
    curSrc = src
    if (audioMuted() || volumeOf(src) <= 0) return Promise.resolve(null) // muted / silent / out of range
    const urls = speechCandidates(folder, voiceId)
    return new Promise((resolve) => {
      let settled = false
      const settle = (d: number | null): void => { if (!settled) { settled = true; resolve(d) } }
      let idx = 0
      const tryNext = (): void => {
        if (idx >= urls.length) { settle(null); return } // no file on any path → text-only
        const audio = new Audio(urls[idx++])
        audio.volume = clamp01(volumeOf(src))
        audio.preload = 'auto'
        current = audio
        let done = false
        const fail = (): void => { if (done) return; done = true; if (current === audio) current = null; tryNext() }
        audio.addEventListener('ended', () => { if (current === audio) { current = null; curSrc = null } onEnded?.() }, { once: true })
        audio.addEventListener('error', fail, { once: true }) // this path missing → try the next candidate
        audio.play()
          .then(() => { if (done) return; done = true; settle(Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration * 1000 : 0) })
          .catch(fail)
      }
      tryNext()
    })
  }
  return { play, stop, refresh }
}

const dialogChannel = makeChannel(() => userVoiceVolume.value)
const svmChannel = makeChannel(svmVolume)

// duck / un-duck a still-playing SVM the instant a conversation opens or closes
watch(dialogueActive, () => svmChannel.refresh())
// silence / restore any still-playing voice-over the instant either mute button
// toggles (HTMLAudio bypasses the Web Audio gain, so we re-apply volume here)
watch([isMuted, isMobileAudioMuted], () => { dialogChannel.refresh(); svmChannel.refresh() })
// live-update a playing SVM when its slider moves
watch(userSvmVolume, () => svmChannel.refresh())

/** Play a conversation line's voice-over. `npcId` is the speech sub-folder. */
export const playDialogSpeech = (npcId: string, voiceId: string, onEnded?: () => void): Promise<number | null> =>
  dialogChannel.play(npcId, voiceId, onEnded)
export const stopDialogSpeech = (): void => dialogChannel.stop()

/** Play an ambient monolog (SVM) line. Folder `svm`, or a per-voice folder.
 *  Pass `src` (the speaker's world position) so it attenuates with distance. */
export const playSvmSpeech = (voiceId: string, onEnded?: () => void, folder = 'svm', src: SvmSource | null = null): Promise<number | null> =>
  svmChannel.play(folder, voiceId, onEnded, src)
export const stopSvmSpeech = (): void => svmChannel.stop()

/** Update the listener (player) world position so LOCAL SVMs attenuate with
 *  distance. Scenes call this each frame; it also refreshes a playing SVM. */
export const setSvmListener = (x: number, z: number): void => {
  svmListenerX = x
  svmListenerZ = z
  svmChannel.refresh()
}
