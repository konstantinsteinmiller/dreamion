<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { currentSvm, svmSubtitleVisible } from '@/game/systems/svm'

/**
 * Ambient monolog (SVM) caption — a small, non-blocking subtitle that fades in
 * near the top of the screen when an NPC or monster barks a one-liner. Purely
 * presentational; timing + voice-over live in `svm.ts` / `speech.ts`.
 *
 * A positional SVM (speaker with world x/z) is only shown while the live player
 * is within range of the speaker — the box vanishes as the player walks away
 * and reappears if they come back while the line is still up. Non-positional
 * barks (e.g. the hero's own combat shout) always show. We poll the live player
 * position each frame via rAF into a reactive `visible` flag; the DOM node only
 * exists while a line is active (`currentSvm`), so this is cheap.
 */
const visible = ref(false)
let raf = 0

const tick = (): void => {
  const player = (window as unknown as { __dreamEngine?: { player?: { x: number; z: number } } }).__dreamEngine?.player
  visible.value = svmSubtitleVisible(currentSvm.value, player ?? null)
  raf = requestAnimationFrame(tick)
}

onMounted(() => { raf = requestAnimationFrame(tick) })
onBeforeUnmount(() => { if (raf) cancelAnimationFrame(raf) })
</script>

<template lang="pug">
  Transition(name="svm-fade")
    div.svm-wrap.pointer-events-none(v-if="currentSvm && visible" class="z-[104]")
      div.svm-caption
        span.svm-speaker(v-if="currentSvm.speaker") {{ currentSvm.speaker }}:&nbsp;
        span.svm-text {{ currentSvm.text }}
</template>

<style scoped lang="sass">
.svm-wrap
  position: fixed
  top: 9%
  left: 0
  right: 0
  display: flex
  justify-content: center
  padding: 0 8%

.svm-caption
  max-width: 44rem
  padding: 0.3rem 0.9rem
  border-radius: 0.4rem
  background: rgba(8, 7, 12, 0.6)
  backdrop-filter: blur(2px)
  border: 1px solid rgba(255, 255, 255, 0.08)
  font-family: 'Courier New', ui-monospace, monospace
  font-size: clamp(0.8rem, 2vmin, 1rem)
  text-align: center
  text-shadow: 1px 1px 0 #000

.svm-speaker
  color: #9fd8ff
  font-weight: 700

.svm-text
  color: #d8d4ea
  font-style: italic

.svm-fade-enter-active, .svm-fade-leave-active
  transition: opacity 0.35s ease, transform 0.35s ease
.svm-fade-enter-from, .svm-fade-leave-to
  opacity: 0
  transform: translateY(-6px)
</style>
