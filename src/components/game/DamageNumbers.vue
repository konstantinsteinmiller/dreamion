<script setup lang="ts">
import { onUnmounted } from 'vue'
import { floatingNumbers, removeFloatingNumber, clearFloatingNumbers, type FloatingNumber } from '@/game/systems/damageNumbers'

/**
 * Renders the floating combat numbers (see `damageNumbers.ts`). Each entry is an
 * absolutely-positioned span at its screen % that runs the `dmgfloat` CSS
 * animation — a pop-in, a wobbling rise along its random angle, then a fade —
 * and removes itself on `animationend`. Pointer-events off; purely cosmetic.
 */

const label = (n: FloatingNumber): string => (n.kind === 'heal' ? `+${n.value}` : `${n.value}`)

// per-entry inline CSS custom properties driving the keyframes
const styleFor = (n: FloatingNumber): Record<string, string> => ({
  left: `${n.xPct}%`,
  top: `${n.yPct}%`,
  '--drift': `${n.driftPx.toFixed(1)}px`,
  '--rise': `${n.risePx.toFixed(1)}px`,
  '--wob': `${n.wobblePx.toFixed(1)}px`
})

const onEnd = (id: number): void => removeFloatingNumber(id)

onUnmounted(() => clearFloatingNumbers()) // never carry stale numbers across a scene switch
</script>

<template lang="pug">
  div.dmg-layer.fixed.inset-0.pointer-events-none(class="z-[120]")
    span.dmg-num(
      v-for="n in floatingNumbers"
      :key="n.id"
      :class="`dmg--${n.kind}`"
      :style="styleFor(n)"
      @animationend="onEnd(n.id)"
    ) {{ label(n) }}
</template>

<style scoped lang="sass">
.dmg-num
  position: absolute
  font-family: var(--font-ui)
  font-weight: 900
  line-height: 1
  white-space: nowrap
  // heavy black outline for contrast on ANY background
  text-shadow: 1px 1px 0 #000, -1px 1px 0 #000, 1px -1px 0 #000, -1px -1px 0 #000, 0 0 3px #000, 0 2px 4px rgba(0, 0, 0, 0.7)
  transform: translate(-50%, -50%)
  will-change: transform, opacity
  animation: dmgfloat 1.1s cubic-bezier(0.22, 0.9, 0.3, 1) forwards
  // slightly bigger than body UI text; each kind tunes size + colour below
  font-size: 1.55rem

// normal player hit — white, from the impact point
.dmg--normal
  color: #ffffff
// critical / weak-point hit — orange, a touch bigger so it reads as the big one
.dmg--crit
  color: #ff9a2e
  font-size: 1.95rem
// heal — greenish
.dmg--heal
  color: #7bee88
// the player took damage — reddish, from the bottom-left quarter
.dmg--playerHit
  color: #ff5a4a
  font-size: 1.7rem

// pop in, wobble-rise along the random angle (--drift / --rise), then fade.
// the intermediate frames sway by ±--wob so a flurry never rises in lockstep.
@keyframes dmgfloat
  0%
    opacity: 0
    transform: translate(-50%, -50%) scale(0.55)
  12%
    opacity: 1
    transform: translate(calc(-50% + var(--wob)), calc(-50% - 8px)) scale(1.18)
  32%
    opacity: 1
    transform: translate(calc(-50% - var(--wob)), calc(-50% + var(--rise) * 0.3)) scale(1)
  58%
    opacity: 1
    transform: translate(calc(-50% + var(--wob)), calc(-50% + var(--rise) * 0.58)) scale(1)
  80%
    opacity: 0.9
    transform: translate(calc(-50% - var(--wob) * 0.6), calc(-50% + var(--rise) * 0.82)) scale(0.98)
  100%
    opacity: 0
    transform: translate(calc(-50% + var(--drift)), calc(-50% + var(--rise))) scale(0.9)

// respect reduced-motion: no wobble/scale drama, just a gentle fade-up
@media (prefers-reduced-motion: reduce)
  .dmg-num
    animation: dmgfade 1s ease-out forwards
@keyframes dmgfade
  0%
    opacity: 0
    transform: translate(-50%, -50%)
  15%
    opacity: 1
  100%
    opacity: 0
    transform: translate(-50%, calc(-50% + var(--rise)))
</style>
