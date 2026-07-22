<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  dialogueActive,
  dialogueNpcName,
  dialogueNpcId,
  currentLine,
  currentChoices,
  dialogueSpeaking,
  advanceDialogue,
  selectChoice,
  closeDialogue
} from '@/game/systems/dialogue'
import type { DialogueChoice } from '@/game/systems/dialogue'
import type { DialogueLine } from '@/game/defs/DialogueDef'
import { playDialogSpeech, stopDialogSpeech } from '@/game/systems/speech'
import { translateDialogText, setDialogueLocale } from '@/game/systems/dialogueLang'
import useUser from '@/use/useUser'

/**
 * Dialogue overlay — Gothic 2's conversation UI: black letterbox bars, a
 * centered subtitle with the speaker tag while lines play (typewriter reveal,
 * synced to the line's voice-over), and the ascending-nr choice list once the
 * NPC finishes. A line auto-advances when its voice ends (or, with no recorded
 * voice, after a text-length beat). Click / Space skips the current line;
 * number keys pick a choice; Esc ends the conversation.
 */

const { t, te, locale } = useI18n()
const { userReadSpeed } = useUser()

// mirror the UI language into the (Vue-free) dialogue localisation layer so a
// dynamic `get text()` label can build itself in the right language
watch(locale, (l) => setDialogueLocale(String(l)), { immediate: true })

// light `{key}` interpolation for registry strings (vue-i18n does this for
// message keys; the translation registry stores raw strings, so we do it here)
const interpolate = (text: string, params?: Record<string, unknown>): string =>
  params ? text.replace(/\{(\w+)\}/g, (m, k) => (k in params ? String(params[k]) : m)) : text

// ── text resolution (source = the inline English script):
//    1) the active-locale translation registry (parallel-script localisation)
//    2) a legacy i18n override on the LINE_ID
//    3) the inline English source text
//    4) a legacy i18n text key ──
const lineText = (line: DialogueLine | null): string => {
  if (!line) return ''
  const tr = translateDialogText(line.voiceId, String(locale.value))
  if (tr != null) return interpolate(tr, line.params)
  const override = `dream.dia.${line.voiceId}`
  if (te(override)) return t(override, (line.params ?? {}) as Record<string, unknown>)
  if (line.text != null && line.text !== '') return line.text
  if (line.textKey) return t(`dream.dia.${line.textKey}`, (line.params ?? {}) as Record<string, unknown>)
  return line.voiceId
}
const choiceText = (c: DialogueChoice): string => {
  const tr = c.transId ? translateDialogText(c.transId, String(locale.value)) : undefined
  if (tr != null) return interpolate(tr, c.params)
  const dk = c.descriptionKey
  if (dk && te(`dream.${dk}`)) return t(`dream.${dk}`, (c.params ?? {}) as Record<string, unknown>)
  return c.text ?? dk ?? ''
}

// ── typewriter + voice-over driving auto-advance ──
const revealed = ref('') // the characters shown so far
const fullLine = ref('') // the whole line — rendered invisibly to lock the box size
let typeTimer: number | null = null
let typeIndex = 0 // reveal position in fullLine — hoisted so the rate can change MID-LINE
let advanceTimer: number | null = null
let lineToken = 0 // guards against a stale timer advancing a newer line

// stage/sound INSTRUCTIONS — (parenthetical) directions and *asterisk* cues —
// reveal INSTANTLY (the whole segment in one tick), never typed letter-by-letter:
// the voice-over doesn't speak them, so typing them out only delays the spoken
// words and lets the audio run ahead of the text. `instrStarts` maps each
// instruction's start index in `fullLine` → its end (exclusive).
const INSTRUCTION_RE = /\([^)]*\)|\*[^*]*\*/g
let instrStarts = new Map<number, number>()
let voicePaced = false // this line's reveal is paced to its VO clip, not userReadSpeed
const computeSegments = (full: string): void => {
  instrStarts = new Map()
  INSTRUCTION_RE.lastIndex = 0
  for (let m: RegExpExecArray | null; (m = INSTRUCTION_RE.exec(full)); ) instrStarts.set(m.index, m.index + m[0].length)
}
/** TEXT chars still to reveal from the cursor — instructions don't count (instant),
 *  so this is what the voice-over pacing is spread across. */
const textCharsRemaining = (): number => {
  const full = fullLine.value
  let n = 0
  for (let i = typeIndex; i < full.length; ) { const e = instrStarts.get(i); if (e != null) { i = e; continue } i++; n++ }
  return n
}

const clearTimers = (): void => {
  if (typeTimer != null) { window.clearInterval(typeTimer); typeTimer = null }
  if (advanceTimer != null) { window.clearTimeout(advanceTimer); advanceTimer = null }
}

// Reading pace is player-adjustable (Settings → Gameplay): `userReadSpeed`
// characters/second, default 15 (13–60). It IS the typewriter reveal rate, and
// also feeds the no-voice auto-advance time.
// typewriter reveal: exactly `userReadSpeed` chars/second (a left click hurries
// it to the end; right-click / Esc skips the whole line — see the handlers below)
const typeMs = (): number => Math.max(6, Math.round(1000 / userReadSpeed.value))
// (Re)start the typewriter for the CURRENT line, continuing from wherever it has
// revealed to (`typeIndex`) at the CURRENT userReadSpeed. Called at line start AND
// whenever the player changes the reading-speed setting mid-line (see the watch
// below), so the Settings slider takes effect immediately on the line on screen —
// not only on the next one. Without this restart the interval delay is fixed at
// line-start and a mid-conversation change reads as "no impact".
const runTypewriter = (msPerChar?: number): void => {
  if (typeTimer != null) { window.clearInterval(typeTimer); typeTimer = null }
  const full = fullLine.value
  const delay = Math.max(6, Math.round(msPerChar ?? typeMs()))
  typeTimer = window.setInterval(() => {
    // instant-reveal any (stage)/*sound* instruction sitting at the cursor — a
    // whole segment per pass, so it never eats typing time or trails the voice
    for (let e = instrStarts.get(typeIndex); e != null; e = instrStarts.get(typeIndex)) {
      revealed.value += full.slice(typeIndex, e); typeIndex = e
    }
    if (typeIndex >= full.length) {
      if (typeTimer != null) { window.clearInterval(typeTimer); typeTimer = null }
      if (lineVoiceless) scheduleHold?.(0) // anchored to the real end of typing
      return
    }
    revealed.value += full[typeIndex++] // one spoken TEXT char
  }, delay)
}
// A no-voice line holds READ_HOLD after the typewriter REALLY finishes (the
// reveal interval drifts, so a precomputed length×speed estimate would eat
// into the reading pause) — the box never vanishes mid-write and always
// leaves a beat to finish reading. Click/Esc always cut it shorter.
const READ_HOLD = 1500
// no-VO bookkeeping for the CURRENT line: whether the speech lookup came back
// voiceless, and how to schedule the post-typewriter hold (set per line below)
let lineVoiceless = false
let scheduleHold: ((remainingChars: number) => void) | null = null

// re-run on `locale` too, so switching language mid-conversation re-renders the
// current line's text (and reloads its localised voice-over)
watch([currentLine, locale], ([line]) => {
  clearTimers()
  stopDialogSpeech()
  lineVoiceless = false
  scheduleHold = null
  if (!line) { revealed.value = ''; fullLine.value = ''; return }
  const token = ++lineToken
  const full = lineText(line)
  fullLine.value = full // reserve the final box size up-front
  computeSegments(full) // find the instant-reveal instruction segments
  voicePaced = false
  revealed.value = ''
  const advance = (): void => { if (token === lineToken && currentLine.value === line) advanceDialogue() }
  // `remainingChars` lets a quick-finish click keep the un-hurried pace: the
  // hold starts where the typewriter WOULD have ended, not at the click
  scheduleHold = (remainingChars: number): void => {
    if (token !== lineToken) return
    if (advanceTimer != null) window.clearTimeout(advanceTimer)
    advanceTimer = window.setTimeout(advance, remainingChars * typeMs() + READ_HOLD)
  }
  // typewriter — reveal at the player's current reading speed (restartable so a
  // live setting change re-paces THIS line; see runTypewriter + the watch below)
  typeIndex = 0
  runTypewriter()

  // start the voice-over. If a clip is PLAYING → advance only when it FINISHES
  // ('ended' → advance); a generous safety timer (well past the clip) guards
  // against a missed 'ended' without ever cutting the audio off. If there's NO
  // voice → the typewriter completion above schedules the READ_HOLD advance.
  void playDialogSpeech(dialogueNpcId.value, line.voiceId, advance).then((durMs) => {
    if (token !== lineToken) return
    if (durMs == null) {
      lineVoiceless = true
      // a short line can finish typing before the (missing-)voice lookup
      // resolves — the interval is gone, so start the hold from here
      if (typeTimer == null) scheduleHold?.(0)
      return
    }
    // VOICED: re-pace the reveal so the remaining spoken TEXT finishes WITH the
    // clip — the words keep up with the (often fast) TTS instead of trailing it.
    // Instructions are already instant, so they don't count against the clip's
    // time. The reading-speed setting governs only voiceless lines.
    if (durMs > 0) {
      const remaining = textCharsRemaining()
      if (remaining > 0) { voicePaced = true; runTypewriter(durMs / remaining) }
    }
    if (advanceTimer != null) window.clearTimeout(advanceTimer)
    advanceTimer = window.setTimeout(advance, durMs > 0 ? durMs + 2500 : 30000)
  })
})

// A live change to the reading-speed setting (Settings → Gameplay) re-paces the
// line CURRENTLY being typed — but NOT a voice-paced line, whose reveal is tied
// to its clip's duration (the setting governs voiceless lines only).
watch(userReadSpeed, () => { if (typeTimer != null && !voicePaced) runTypewriter() })

// SKIP the current line — cut the voice + typewriter and advance to the next
// (right-click or Esc while a line is playing).
const skipLine = (): void => {
  if (!dialogueSpeaking.value) return
  clearTimers()
  stopDialogSpeech()
  advanceDialogue()
}

// LEFT-CLICK: quick-finish the typewriter (reveal the whole line at once) if it's
// still typing; a second click — once the line is fully shown — advances it.
const finishOrAdvance = (): void => {
  if (!dialogueSpeaking.value) return
  if (revealed.value.length < fullLine.value.length) {
    const remaining = fullLine.value.length - revealed.value.length
    if (typeTimer != null) { window.clearInterval(typeTimer); typeTimer = null }
    typeIndex = fullLine.value.length // fully revealed — a speed change won't re-type it
    revealed.value = fullLine.value // show the rest instantly; a VO keeps playing
    // no voice: the killed typewriter can no longer schedule the hold — do it
    // here, paced as if typing had run on (the reveal click buys reading time,
    // it doesn't shorten it; a second click advances immediately)
    if (lineVoiceless) scheduleHold?.(remaining)
  } else {
    skipLine()
  }
}

const onKey = (e: KeyboardEvent): void => {
  if (!dialogueActive.value) return
  if (e.code === 'Escape') {
    // Esc SKIPS the current line while one is playing; at the choice list it exits
    if (dialogueSpeaking.value) skipLine()
    else { stopDialogSpeech(); closeDialogue() }
  } else if (e.code === 'Space' || e.code === 'Enter') {
    if (dialogueSpeaking.value) finishOrAdvance()
    else if (currentChoices.value.length === 1) selectChoice(0)
  } else if (/^Digit[1-9]$/.test(e.code) && !dialogueSpeaking.value) {
    selectChoice(Number(e.code.slice(-1)) - 1)
  } else {
    return
  }
  e.preventDefault()
  e.stopPropagation()
}

onMounted(() => window.addEventListener('keydown', onKey, { capture: true }))
onUnmounted(() => {
  window.removeEventListener('keydown', onKey, { capture: true })
  clearTimers()
  stopDialogSpeech()
})
watch(dialogueActive, (active) => { if (!active) { clearTimers(); stopDialogSpeech(); revealed.value = ''; fullLine.value = '' } })
</script>

<template lang="pug">
  Transition(name="dlg-fade")
    div.fixed.inset-0.flex.flex-col.justify-between(v-if="dialogueActive" class="z-[108] pointer-events-auto")
      //- top letterbox bar
      div.dlg-bar(class="h-[16vh]")

      //- subtitle line (while speaking) — the PLAYER's lines sit in the top
      //- half + gold, the NPC's lower + amber, so it's clear who is talking
      div.flex-1.flex.justify-center.px-6(
        v-if="dialogueSpeaking && currentLine"
        :class="currentLine.speaker === 'hero' ? 'items-start pt-6' : 'items-end pb-4'"
        @click="finishOrAdvance"
        @contextmenu.prevent.stop="skipLine"
      )
        div.dlg-bubble(:class="currentLine.speaker === 'hero' ? 'dlg-bubble-hero' : 'dlg-bubble-npc'")
          div.dlg-speaker(:class="currentLine.speaker === 'hero' ? 'dlg-speaker-hero' : 'dlg-speaker-npc'")
            | {{ currentLine.speaker === 'hero' ? t('dream.dia.you') : dialogueNpcName }}
          //- the box is sized to the FULL line up-front (invisible sizer), and the
          //- visible text is overlaid + typed in place — so it never grows and the
          //- already-written text never reflows (reads top-left → bottom-right)
          div.dlg-line-box
            div.dlg-line.dlg-line-sizer(:class="currentLine.speaker === 'hero' ? 'dlg-line-hero' : ''" aria-hidden="true") {{ fullLine }}
            div.dlg-line.dlg-line-text(:class="currentLine.speaker === 'hero' ? 'dlg-line-hero' : ''") {{ revealed }}
          div.dlg-hint {{ t('dream.dia.advance') }}

      //- choice list (once the NPC stops talking)
      div.flex-1.flex.items-end.justify-center.px-6.pb-2(v-else)
        div.flex.flex-col.gap-1.w-full(class="max-w-2xl")
          button.dlg-choice(
            v-for="(choice, i) in currentChoices"
            :key="choice.infoId + i"
            @click="selectChoice(i)"
          )
            span.dlg-choice-nr {{ i + 1 }}
            span {{ choiceText(choice) }}

      //- bottom letterbox bar
      div.dlg-bar(class="h-[16vh]")
</template>

<style scoped lang="sass">
.dlg-bar
  background: #000
  box-shadow: 0 0 40px rgba(0, 0, 0, 0.9)

// readable panel behind the subtitle text — a FIXED width so a line never
// changes how it wraps as it types (the text stays put, reads top-left → down)
.dlg-bubble
  width: min(42rem, 88vw)
  padding: 0.7rem 1.2rem
  border-radius: 0.5rem
  background: rgba(10, 9, 14, 0.82)
  backdrop-filter: blur(2px)
  border: 1px solid rgba(255, 255, 255, 0.12)
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.55)
  text-align: center // speaker + hint stay centred; the line itself is left-aligned

.dlg-bubble-npc
  border-color: rgba(232, 178, 58, 0.4)

.dlg-bubble-hero
  border-color: rgba(232, 178, 58, 0.75)
  background: rgba(24, 18, 8, 0.85)
  box-shadow: 0 6px 24px rgba(0, 0, 0, 0.6), 0 0 18px rgba(232, 178, 58, 0.25)

.dlg-speaker
  font-family: var(--font-ui)
  font-weight: 700
  font-size: 0.85rem
  letter-spacing: 0.05em
  margin-bottom: 0.25rem
  text-shadow: 1px 1px 0 #000

.dlg-speaker-npc
  color: #e8b23a

.dlg-speaker-hero
  color: #f0c040

// the line box reserves its final height (via the invisible sizer) so the
// bubble is full-size from the first character and never resizes mid-type
.dlg-line-box
  position: relative
  text-align: left

.dlg-line
  font-family: var(--font-ui)
  font-weight: 700
  font-size: clamp(1rem, 3vmin, 1.35rem)
  color: #f2f2ee
  text-shadow: 2px 2px 0 #000
  line-height: 1.35
  white-space: pre-wrap
  overflow-wrap: break-word

// the invisible full-text copy that fixes the box size
.dlg-line-sizer
  visibility: hidden

// the visible, typed-in text overlaid exactly on top of the sizer
.dlg-line-text
  position: absolute
  top: 0
  left: 0
  right: 0

// the player's own lines read in gold
.dlg-line-hero
  color: #f0c040
  text-shadow: 2px 2px 0 #000, 0 0 10px rgba(240, 192, 64, 0.35)

.dlg-hint
  font-family: var(--font-ui)
  font-size: 0.7rem
  color: #f2f2ee
  opacity: 0.5
  margin-top: 0.6rem

.dlg-choice
  display: flex
  align-items: center
  gap: 0.6rem
  font-family: var(--font-ui)
  font-weight: 700
  font-size: clamp(0.85rem, 2.2vmin, 1.05rem)
  color: #e8e2d0
  text-align: left
  background: rgba(20, 17, 26, 0.85)
  border: 1px solid rgba(232, 178, 58, 0.35)
  border-radius: 0.3rem
  padding: 0.4rem 0.8rem
  cursor: pointer
  text-shadow: 1px 1px 0 #000
  &:hover
    background: rgba(60, 48, 28, 0.9)
    border-color: #e8b23a
  &:active
    transform: scale(0.99)

.dlg-choice-nr
  display: inline-flex
  align-items: center
  justify-content: center
  width: 1.3rem
  height: 1.3rem
  flex-shrink: 0
  color: #0a0a10
  background: #e8b23a
  border-radius: 0.2rem
  font-size: 0.8rem

.dlg-fade-enter-active, .dlg-fade-leave-active
  transition: opacity 0.25s ease
.dlg-fade-enter-from, .dlg-fade-leave-to
  opacity: 0
</style>
