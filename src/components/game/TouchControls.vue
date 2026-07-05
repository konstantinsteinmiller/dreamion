<script setup lang="ts">
import { ref } from 'vue'

/**
 * Mobile first-person controls, shared by every 3D scene (DreamScene,
 * GauntletScene): virtual joystick (left), look-drag surface (right half),
 * jump button (bottom-right). Emits normalized inputs; the host scene wires
 * them into the engine (`setTouchMove` / `addTouchLook` / `pressJump`).
 */

const emit = defineEmits<{
  move: [x: number, y: number]
  look: [dx: number, dy: number]
  jump: []
}>()

const props = withDefaults(defineProps<{ jumpLabel?: string }>(), { jumpLabel: 'jump' })

// ── virtual joystick ──
const joyBase = ref<HTMLElement | null>(null)
const joyKnob = ref({ x: 0, y: 0 })
const JOY_RADIUS = 44
let joyPointerId: number | null = null
let joyCenter = { x: 0, y: 0 }

const onJoyDown = (e: PointerEvent): void => {
  if (joyPointerId !== null) return
  joyPointerId = e.pointerId
  const el = joyBase.value
  if (!el) return
  const r = el.getBoundingClientRect()
  joyCenter = { x: r.left + r.width / 2, y: r.top + r.height / 2 }
  el.setPointerCapture(e.pointerId)
  onJoyMove(e)
}
const onJoyMove = (e: PointerEvent): void => {
  if (e.pointerId !== joyPointerId) return
  let dx = e.clientX - joyCenter.x
  let dy = e.clientY - joyCenter.y
  const len = Math.hypot(dx, dy)
  if (len > JOY_RADIUS) {
    dx = (dx / len) * JOY_RADIUS
    dy = (dy / len) * JOY_RADIUS
  }
  joyKnob.value = { x: dx, y: dy }
  emit('move', dx / JOY_RADIUS, -dy / JOY_RADIUS)
}
const onJoyUp = (e: PointerEvent): void => {
  if (e.pointerId !== joyPointerId) return
  joyPointerId = null
  joyKnob.value = { x: 0, y: 0 }
  emit('move', 0, 0)
}

// ── look drag (right half) ──
let lookPointerId: number | null = null
let lastLook = { x: 0, y: 0 }
const onLookDown = (e: PointerEvent): void => {
  if (lookPointerId !== null) return
  lookPointerId = e.pointerId
  lastLook = { x: e.clientX, y: e.clientY }
  ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
}
const onLookMove = (e: PointerEvent): void => {
  if (e.pointerId !== lookPointerId) return
  emit('look', e.clientX - lastLook.x, e.clientY - lastLook.y)
  lastLook = { x: e.clientX, y: e.clientY }
}
const onLookUp = (e: PointerEvent): void => {
  if (e.pointerId === lookPointerId) lookPointerId = null
}
</script>

<template lang="pug">
  //- look-drag surface: right half of the screen
  div.absolute.top-0.bottom-0.right-0.touch-none(
    class="w-1/2"
    @pointerdown="onLookDown"
    @pointermove="onLookMove"
    @pointerup="onLookUp"
    @pointercancel="onLookUp"
  )
  //- virtual joystick
  div.absolute.touch-none(
    ref="joyBase"
    class="w-[7.5rem] h-[7.5rem] rounded-full border-2 border-white/25 bg-white/5"
    :style="{\
      bottom: 'calc(1.5rem + env(safe-area-inset-bottom, 0px))',\
      left: 'calc(1.5rem + env(safe-area-inset-left, 0px))'\
    }"
    @pointerdown="onJoyDown"
    @pointermove="onJoyMove"
    @pointerup="onJoyUp"
    @pointercancel="onJoyUp"
  )
    div.absolute.rounded-full(
      class="w-12 h-12 bg-white/30 border-2 border-white/40 left-1/2 top-1/2"
      :style="{ transform: `translate(calc(-50% + ${joyKnob.x}px), calc(-50% + ${joyKnob.y}px))` }"
    )
  //- jump button
  button.absolute.touch-none.rounded-full.border-2.flex.items-center.justify-center(
    class="w-16 h-16 border-white/30 bg-white/10 active:bg-white/25 text-2xl text-white"
    :style="{\
      bottom: 'calc(2.5rem + env(safe-area-inset-bottom, 0px))',\
      right: 'calc(1.5rem + env(safe-area-inset-right, 0px))'\
    }"
    :aria-label="props.jumpLabel"
    @pointerdown.prevent="emit('jump')"
  ) ↑
</template>
