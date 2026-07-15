<script setup lang="ts">
import { onMounted, onUnmounted } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  dialogueActive,
  dialogueNpcName,
  currentLine,
  currentChoices,
  dialogueSpeaking,
  advanceDialogue,
  selectChoice
} from '@/game/systems/dialogue'

/**
 * Dialogue overlay — Gothic 2's conversation UI reinterpreted: black
 * letterbox bars, a centered subtitle with the speaker's name tag while
 * lines play, and the ascending-nr choice list at the bottom once the NPC
 * finishes talking. Click / Space advances a line; number keys pick a
 * choice.
 */

const { t } = useI18n()

const onKey = (e: KeyboardEvent): void => {
  if (!dialogueActive.value) return
  if (e.code === 'Space' || e.code === 'Enter') {
    if (dialogueSpeaking.value) advanceDialogue()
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
onUnmounted(() => window.removeEventListener('keydown', onKey, { capture: true }))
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
        @click="advanceDialogue"
      )
        div.dlg-bubble.text-center(:class="currentLine.speaker === 'hero' ? 'dlg-bubble-hero' : 'dlg-bubble-npc'")
          div.dlg-speaker(:class="currentLine.speaker === 'hero' ? 'dlg-speaker-hero' : 'dlg-speaker-npc'")
            | {{ currentLine.speaker === 'hero' ? t('dream.dia.you') : dialogueNpcName }}
          div.dlg-line(:class="currentLine.speaker === 'hero' ? 'dlg-line-hero' : ''") {{ t(`dream.dia.${currentLine.textKey}`, currentLine.params || {}) }}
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
            span {{ t(`dream.${choice.descriptionKey}`, choice.params || {}) }}

      //- bottom letterbox bar
      div.dlg-bar(class="h-[16vh]")
</template>

<style scoped lang="sass">
.dlg-bar
  background: #000
  box-shadow: 0 0 40px rgba(0, 0, 0, 0.9)

// readable panel behind the subtitle text
.dlg-bubble
  max-width: 42rem
  padding: 0.7rem 1.2rem
  border-radius: 0.5rem
  background: rgba(10, 9, 14, 0.82)
  backdrop-filter: blur(2px)
  border: 1px solid rgba(255, 255, 255, 0.12)
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.55)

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

.dlg-line
  font-family: 'Courier New', ui-monospace, monospace
  font-weight: 700
  font-size: clamp(1rem, 3vmin, 1.35rem)
  color: #f2f2ee
  text-shadow: 2px 2px 0 #000
  line-height: 1.35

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
