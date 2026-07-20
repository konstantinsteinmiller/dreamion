<script setup lang="ts">
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { createPickSession, pickStep, type PickSession, type PickInput } from '@/game/systems/lockpicking'
import { effectiveStat } from '@/game/systems/equipment'
import { countOf, removeItem } from '@/game/systems/inventory'
import { playSvm } from '@/game/systems/svm'
import useSounds from '@/use/useSound'

/**
 * The lockpicking minigame — Gothic 2's LR sequence guessing, reinterpreted
 * visually: a close-up lock plate with a pick that tilts left/right,
 * progress pins that click into place, and the pick SNAPPING on a failed
 * roll (P_break = 100 − DEX). Original G2 gave only audio feedback; the
 * pins row is our readability concession.
 *
 * Inputs: ← / → (or A / D) on desktop, the two big buttons on touch.
 */

const props = defineProps<{ open: boolean; sequence: string }>()
const emit = defineEmits<{
  close: []
  unlocked: []
  feedback: [text: string]
}>()

const { t } = useI18n()
const { playSound } = useSounds()

let session: PickSession = createPickSession(props.sequence)
const pos = ref(0)
const pickTilt = ref(0) // -1 | 0 | 1 (render)
const snapped = ref(false)
const picksLeft = computed(() => countOf('itmi_lockpick'))

watch(() => [props.open, props.sequence] as const, ([open, seq]) => {
  if (open) {
    session = createPickSession(seq)
    pos.value = 0
    snapped.value = false
  }
})

let tiltTimer = 0
const input = (dir: PickInput): void => {
  if (!props.open || snapped.value) return
  pickTilt.value = dir === 'L' ? -1 : 1
  window.clearTimeout(tiltTimer)
  tiltTimer = window.setTimeout(() => { pickTilt.value = 0 }, 140)

  const res = pickStep(session, dir, effectiveStat('dexterity'))
  if (res.kind === 'open') {
    pos.value = session.sequence.length
    playSound('level-up', 0.06)
    emit('unlocked')
    return
  }
  if (res.kind === 'advance') {
    pos.value = res.pos
    playSound('clash-2', 0.02, 1.4) // pin click
    return
  }
  // reset
  pos.value = 0
  playSound('clash-4', 0.03, 0.8)
  if (res.broke) {
    removeItem('itmi_lockpick', 1)
    snapped.value = true
    playSound('clash-5', 0.05, 0.6)
    playSvm('SVM_LOCKPICK_BROKE') // the hero curses — "Damn it!" / "Verdammt!"
    emit('feedback', t('dream.mobsi.lockpickBroke'))
    window.setTimeout(() => {
      snapped.value = false
      if (countOf('itmi_lockpick') < 1) {
        emit('feedback', t('dream.mobsi.noLockpicks'))
        emit('close')
      }
    }, 650)
  }
}

const onKey = (e: KeyboardEvent): void => {
  if (!props.open) return
  if (e.code === 'Escape') {
    emit('close')
  } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
    input('L')
  } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
    input('R')
  } else {
    return
  }
  e.preventDefault()
  e.stopPropagation()
}

onMounted(() => window.addEventListener('keydown', onKey, { capture: true }))
onUnmounted(() => {
  window.removeEventListener('keydown', onKey, { capture: true })
  window.clearTimeout(tiltTimer)
})
</script>

<template lang="pug">
  Transition(name="lp-fade")
    div.fixed.inset-0.flex.items-center.justify-center(v-if="open" class="z-[105] bg-black/60 backdrop-blur-[2px]")
      div.lp-panel.flex.flex-col.items-center.gap-3.px-6.py-5
        div.lp-title {{ t('dream.mobsi.picking') }}
        //- lock plate + tilting pick (pure CSS shapes, pixel-styled)
        div.lp-lock
          div.lp-shackle
          div.lp-body
            div.lp-keyhole
          div.lp-pick(:class="{ 'lp-snap': snapped }" :style="{ transform: `rotate(${pickTilt * 22}deg)` }")
        //- progress pins (readability aid — G2 was audio-only)
        div.flex.gap-1
          div.lp-pin(
            v-for="(ch, i) in sequence.length"
            :key="i"
            :class="{ 'lp-pin-set': i < pos }"
          )
        div.lp-text {{ t('dream.mobsi.lockpicksLeft') }}: {{ picksLeft }}
        div.flex.gap-3
          button.lp-btn(@click="input('L')") ◀
          button.lp-btn(@click="input('R')") ▶
        button.lp-btn.lp-btn-dim(@click="emit('close')") {{ t('close') }}
</template>

<style scoped lang="sass">
.lp-panel
  background: linear-gradient(180deg, rgba(20, 17, 26, 0.97), rgba(9, 8, 14, 0.98))
  border: 2px solid rgba(232, 178, 58, 0.45)
  border-radius: 0.6rem
  box-shadow: 0 12px 40px rgba(0, 0, 0, 0.7)

.lp-title, .lp-text
  font-family: 'Courier New', ui-monospace, monospace
  font-weight: 700
  color: #e8e2d0
  text-shadow: 1px 1px 0 #000
.lp-title
  color: #e8b23a
  font-size: 1rem
.lp-text
  font-size: 0.75rem
  opacity: 0.85

.lp-lock
  position: relative
  width: 7rem
  height: 7.5rem

.lp-shackle
  position: absolute
  left: 50%
  top: 0
  width: 3.4rem
  height: 2.6rem
  transform: translateX(-50%)
  border: 0.55rem solid #6a707e
  border-bottom: none
  border-radius: 1.7rem 1.7rem 0 0

.lp-body
  position: absolute
  left: 50%
  top: 2.4rem
  width: 5.2rem
  height: 4.4rem
  transform: translateX(-50%)
  background: linear-gradient(160deg, #8a6248, #5a3a24 70%)
  border: 2px solid #241812
  border-radius: 0.4rem
  display: flex
  align-items: center
  justify-content: center

.lp-keyhole
  width: 0.7rem
  height: 0.7rem
  background: #14100c
  border-radius: 50%
  &::after
    content: ''
    display: block
    width: 0.3rem
    height: 0.8rem
    background: #14100c
    margin: 0.5rem auto 0

.lp-pick
  position: absolute
  left: 50%
  top: 4.1rem
  width: 0.28rem
  height: 3.4rem
  background: linear-gradient(#d8dce4, #868c9a)
  transform-origin: top center
  transition: transform 0.12s ease
  border-radius: 0.14rem

.lp-snap
  animation: lp-snap-anim 0.5s ease forwards

@keyframes lp-snap-anim
  30%
    transform: rotate(38deg)
  100%
    transform: rotate(58deg) translateY(1.4rem)
    opacity: 0

.lp-pin
  width: 0.85rem
  height: 0.85rem
  border-radius: 0.2rem
  border: 1px solid rgba(232, 178, 58, 0.5)
  background: rgba(255, 255, 255, 0.06)

.lp-pin-set
  background: #e8b23a
  box-shadow: 0 0 6px rgba(232, 178, 58, 0.7)

.lp-btn
  font-family: 'Courier New', ui-monospace, monospace
  font-weight: 700
  font-size: 1.1rem
  color: #e8e2d0
  background: rgba(60, 48, 28, 0.85)
  border: 1px solid rgba(232, 178, 58, 0.5)
  border-radius: 0.4rem
  padding: 0.5rem 1.6rem
  cursor: pointer
  &:hover
    background: rgba(90, 72, 40, 0.9)
  &:active
    transform: scale(0.94)

.lp-btn-dim
  font-size: 0.75rem
  padding: 0.3rem 0.9rem
  opacity: 0.75

.lp-fade-enter-active, .lp-fade-leave-active
  transition: opacity 0.2s ease
.lp-fade-enter-from, .lp-fade-leave-to
  opacity: 0
</style>
