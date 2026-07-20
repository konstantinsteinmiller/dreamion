<template lang="pug">
  Transition(name="world-fade")
    div.world-transition.no-os-ui(v-if="worldLoading" :class="{ 'wt-cover': !!coverSrc }" :style="coverStyle")
      div.wt-inner
        //- with a destination cover the art IS the screen; without one, the logo brands the plain fallback
        img.wt-logo(v-if="!coverSrc" :src="logoSrc" alt="dreamion" draggable="false")
        div.wt-dots
          span
          span
          span
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { prependBaseUrl } from '@/utils/function'
import { useWorldTransition } from '@/use/useWorldTransition'

// Cover loading screen shown between in-game world switches (town ⇄ dungeon,
// floor → floor, → gauntlet). The full-bleed cover art is chosen by the
// DESTINATION world (dreamis / dungeon — see the router guard); when none is set
// it falls back to the tiled background + the logo. Text-free — needs no locale.
const { worldLoading, coverSrc } = useWorldTransition()
const logoSrc = prependBaseUrl('images/logo/logo_256x256.webp')
const coverStyle = computed(() => (coverSrc.value ? { backgroundImage: `url('${prependBaseUrl(coverSrc.value)}')` } : {}))
</script>

<style scoped lang="sass">
.no-os-ui
  caret-color: transparent
  user-select: none
  -webkit-user-select: none
  -webkit-touch-callout: none
  -webkit-tap-highlight-color: transparent

  &, & *
    -webkit-user-drag: none

.world-transition
  position: fixed
  inset: 0
  z-index: 300
  display: flex
  align-items: center
  justify-content: center
  background-color: #0d2a18
  background-image: url('/images/bg/bg-tile_1280x720.webp')
  background-repeat: no-repeat
  background-position: center
  background-size: cover

// with a destination cover the art fills the screen (inline background-image wins
// over the tiled fallback); drop the loading dots to the bottom so they don't sit
// on top of the artwork
.wt-cover
  align-items: flex-end
  padding-bottom: 8vh

.wt-inner
  display: flex
  flex-direction: column
  align-items: center
  gap: 1.4rem

.wt-logo
  width: min(34vmin, 220px)
  height: min(34vmin, 220px)
  object-fit: contain
  filter: drop-shadow(0 4px 18px rgba(0, 0, 0, 0.55))
  animation: wt-pulse 1.6s ease-in-out infinite

.wt-dots
  display: flex
  gap: 0.5rem

  span
    width: 0.6rem
    height: 0.6rem
    border-radius: 50%
    background: #5cd16d
    opacity: 0.35
    animation: wt-bounce 1.1s ease-in-out infinite

    &:nth-child(2)
      animation-delay: 0.15s

    &:nth-child(3)
      animation-delay: 0.3s

@keyframes wt-pulse
  0%, 100%
    transform: scale(1)
    opacity: 0.9
  50%
    transform: scale(1.05)
    opacity: 1

@keyframes wt-bounce
  0%, 100%
    opacity: 0.3
    transform: translateY(0)
  40%
    opacity: 1
    transform: translateY(-0.35rem)

.world-fade-enter-active
  transition: opacity 0.12s ease-in

.world-fade-leave-active
  transition: opacity 0.4s ease-out
  pointer-events: none

.world-fade-enter-from,
.world-fade-leave-to
  opacity: 0
</style>
