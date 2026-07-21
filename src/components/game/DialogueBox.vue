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
import useUser, { DEFAULT_READ_SPEED } from '@/use/useUser'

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
let advanceTimer: number | null = null
let lineToken = 0 // guards against a stale timer advancing a newer line

const clearTimers = (): void => {
  if (typeTimer != null) { window.clearInterval(typeTimer); typeTimer = null }
  if (advanceTimer != null) { window.clearTimeout(advanceTimer); advanceTimer = null }
}

// Reading pace is player-adjustable (Settings → Gameplay): `userReadSpeed`
// characters/second, default 15 (13–60). It IS the typewriter reveal rate, and
// also feeds the no-voice auto-advance time.
const READ_BASE = 450 // a small fixed pause on top of the per-character time
// typewriter reveal: exactly `userReadSpeed` chars/second (a left click hurries
// it to the end; right-click / Esc skips the whole line — see the handlers below)
const typeMs = (): number => Math.max(6, Math.round(1000 / userReadSpeed.value))
// No-voice auto-advance = base + per-character time at the chosen speed. The
// extra 30% reading slack is applied ONLY at the DEFAULT speed; a player who
// deliberately picked a speed gets exactly that pace (no hidden slowdown).
const readingMs = (text: string): number => {
  const slack = userReadSpeed.value === DEFAULT_READ_SPEED ? 1.3 : 1
  return Math.round((READ_BASE + (text.length * 1000) / userReadSpeed.value) * slack)
}

// re-run on `locale` too, so switching language mid-conversation re-renders the
// current line's text (and reloads its localised voice-over)
watch([currentLine, locale], ([line]) => {
  clearTimers()
  stopDialogSpeech()
  if (!line) { revealed.value = ''; fullLine.value = ''; return }
  const token = ++lineToken
  const full = lineText(line)
  fullLine.value = full // reserve the final box size up-front
  revealed.value = ''
  // typewriter
  let i = 0
  const step = typeMs()
  typeTimer = window.setInterval(() => {
    if (i >= full.length) { if (typeTimer != null) { window.clearInterval(typeTimer); typeTimer = null } return }
    revealed.value += full[i++]
  }, step)

  const advance = (): void => { if (token === lineToken && currentLine.value === line) advanceDialogue() }
  // start the voice-over. If a clip is PLAYING → advance only when it FINISHES
  // ('ended' → advance); a generous safety timer (well past the clip) guards
  // against a missed 'ended' without ever cutting the audio off. If there's NO
  // voice → advance after the reading time above.
  void playDialogSpeech(dialogueNpcId.value, line.voiceId, advance).then((durMs) => {
    if (token !== lineToken) return
    if (advanceTimer != null) window.clearTimeout(advanceTimer)
    advanceTimer = window.setTimeout(advance, durMs == null ? readingMs(full) : durMs > 0 ? durMs + 2500 : 30000)
  })
})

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
    if (typeTimer != null) { window.clearInterval(typeTimer); typeTimer = null }
    revealed.value = fullLine.value // show the rest instantly; auto-advance/VO still runs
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
  font-family: 'Courier New', ui-monospace, monospace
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
  font-family: 'Courier New', ui-monospace, monospace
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
  font-family: 'Courier New', ui-monospace, monospace
  font-size: 0.7rem
  color: #f2f2ee
  opacity: 0.5
  margin-top: 0.6rem

.dlg-choice
  display: flex
  align-items: center
  gap: 0.6rem
  font-family: 'Courier New', ui-monospace, monospace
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
