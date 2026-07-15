import useUser from '@/use/useUser'
import { isMobileAudioMuted } from '@/use/useMobileAudioMute'
import { prependBaseUrl } from '@/utils/function'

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
 * Two independent channels: `dialog` (blocking conversation) and `svm`
 * (ambient barks). An SVM never cuts a running conversation line and vice
 * versa. Volume follows the dedicated NPC-voice slider; mobile mute silences it.
 */

const { userVoiceVolume, userLanguage } = useUser()

/** 2-letter speech locale folder (falls back to `en`). */
export const speechLocale = (): string => (userLanguage?.value || 'en').slice(0, 2).toLowerCase()

/** Absolute URL of a line's voice-over file (base-url aware). */
export const speechUrl = (folder: string, voiceId: string): string =>
  prependBaseUrl(`/speech/${speechLocale()}/${folder ? folder + '/' : ''}${voiceId}.ogg`)

/** Candidate URLs for a line, most-specific first: the per-folder path, then the
 *  FLAT locale folder (LINE_IDs are globally unique, so `speech/en/<ID>.ogg`
 *  works too — dropping files straight into `speech/<locale>/` is supported). */
const speechCandidates = (folder: string, voiceId: string): string[] => {
  const urls = [speechUrl('', voiceId)]
  if (folder) urls.unshift(speechUrl(folder, voiceId))
  return urls
}

interface Channel {
  play: (folder: string, voiceId: string, onEnded?: () => void) => Promise<number | null>
  stop: () => void
}

const makeChannel = (): Channel => {
  let current: HTMLAudioElement | null = null
  const stop = (): void => {
    if (current) { current.pause(); current.src = ''; current = null }
  }
  /**
   * Play a line's voice-over, trying each candidate path in turn. Resolves the
   * moment playback status is known:
   *   • a NUMBER — a clip is PLAYING; the value is its length in ms (0 if the
   *     browser hasn't reported a duration yet). Callers should wait for
   *     `onEnded` (fired when it finishes) rather than a timer.
   *   • `null`   — NOTHING is playing (no file found on any path, autoplay
   *     blocked, or muted). Callers fall back to a text-length timer.
   * Resolution is gated on the real `play()` promise + the `error` event, so it
   * never falsely reports "no voice" while a clip is still loading.
   */
  const play = (folder: string, voiceId: string, onEnded?: () => void): Promise<number | null> => {
    stop()
    if (isMobileAudioMuted.value || userVoiceVolume.value <= 0) return Promise.resolve(null)
    const urls = speechCandidates(folder, voiceId)
    return new Promise((resolve) => {
      let settled = false
      const settle = (d: number | null): void => { if (!settled) { settled = true; resolve(d) } }
      let idx = 0
      const tryNext = (): void => {
        if (idx >= urls.length) { settle(null); return } // no file on any path → text-only
        const audio = new Audio(urls[idx++])
        audio.volume = Math.max(0, Math.min(1, userVoiceVolume.value))
        audio.preload = 'auto'
        current = audio
        let done = false
        const fail = (): void => { if (done) return; done = true; if (current === audio) current = null; tryNext() }
        audio.addEventListener('ended', () => { if (current === audio) current = null; onEnded?.() }, { once: true })
        audio.addEventListener('error', fail, { once: true }) // this path missing → try the next candidate
        audio.play()
          .then(() => { if (done) return; done = true; settle(Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration * 1000 : 0) })
          .catch(fail)
      }
      tryNext()
    })
  }
  return { play, stop }
}

const dialogChannel = makeChannel()
const svmChannel = makeChannel()

/** Play a conversation line's voice-over. `npcId` is the speech sub-folder. */
export const playDialogSpeech = (npcId: string, voiceId: string, onEnded?: () => void): Promise<number | null> =>
  dialogChannel.play(npcId, voiceId, onEnded)
export const stopDialogSpeech = (): void => dialogChannel.stop()

/** Play an ambient monolog (SVM) line. Folder `svm`, or a per-voice folder. */
export const playSvmSpeech = (voiceId: string, onEnded?: () => void, folder = 'svm'): Promise<number | null> =>
  svmChannel.play(folder, voiceId, onEnded)
export const stopSvmSpeech = (): void => svmChannel.stop()
