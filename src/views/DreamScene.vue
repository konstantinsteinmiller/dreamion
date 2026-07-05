<script setup lang="ts">
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { DreamEngine } from '@/dream/engine'
import { getState, setState } from '@/use/useEpicState'
import { DREAM_SHARDS_KEY, DREAM_COMPLETIONS_KEY } from '@/keys'
import { isGamePaused } from '@/use/useGamePause'
import { startGameplay, stopGameplay } from '@/use/useCrazyGames'
import useSounds from '@/use/useSound'
import { mobileCheck } from '@/utils/function'
import FMuteButton from '@/components/atoms/FMuteButton.vue'

const { t } = useI18n()
const { playSound } = useSounds()

// ─── State ──────────────────────────────────────────────────────────────────
const canvasRef = ref<HTMLCanvasElement | null>(null)
let engine: DreamEngine | null = null

const TOTAL_SHARDS = 6
const collectedIds = ref<string[]>(getState<string[]>(DREAM_SHARDS_KEY, []) ?? [])
const shardCount = computed(() => collectedIds.value.length)
const showComplete = ref(false)
const npcNear = ref(false)
const isPointerLocked = ref(false)
const isTouch = mobileCheck() || (typeof window !== 'undefined' && 'ontouchstart' in window)

// ─── Shard collection ───────────────────────────────────────────────────────
const onShardCollected = (id: string): void => {
  if (collectedIds.value.includes(id)) return
  collectedIds.value = [...collectedIds.value, id]
  setState(DREAM_SHARDS_KEY, collectedIds.value)
  playSound('level-up', 0.07)
  if (collectedIds.value.length >= TOTAL_SHARDS) {
    window.setTimeout(() => {
      showComplete.value = true
      playSound('win', 0.08)
      setState(DREAM_COMPLETIONS_KEY, getState<number>(DREAM_COMPLETIONS_KEY, 0) + 1)
      if (document.pointerLockElement) document.exitPointerLock()
    }, 700)
  }
}

const dreamAgain = (): void => {
  collectedIds.value = []
  setState(DREAM_SHARDS_KEY, [])
  engine?.resetShards()
  showComplete.value = false
}

// ─── Pointer lock (desktop mouse-look) ──────────────────────────────────────
const onCanvasClick = (): void => {
  if (isTouch || showComplete.value) return
  if (document.pointerLockElement !== canvasRef.value) {
    canvasRef.value?.requestPointerLock()
  }
}
const onPointerLockChange = (): void => {
  isPointerLocked.value = document.pointerLockElement === canvasRef.value
}

// ─── Touch controls: virtual joystick (left) + look drag (right) + jump ─────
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
  engine?.setTouchMove(dx / JOY_RADIUS, -dy / JOY_RADIUS)
}
const onJoyUp = (e: PointerEvent): void => {
  if (e.pointerId !== joyPointerId) return
  joyPointerId = null
  joyKnob.value = { x: 0, y: 0 }
  engine?.setTouchMove(0, 0)
}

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
  engine?.addTouchLook(e.clientX - lastLook.x, e.clientY - lastLook.y)
  lastLook = { x: e.clientX, y: e.clientY }
}
const onLookUp = (e: PointerEvent): void => {
  if (e.pointerId === lookPointerId) lookPointerId = null
}

const onJump = (): void => {
  engine?.pressJump()
}

// ─── Pause / CrazyGames gameplay lifecycle ──────────────────────────────────
const isLive = computed(() => !isGamePaused.value && !showComplete.value)
watch(isLive, (live) => {
  engine?.setPaused(!live)
  if (live) startGameplay()
  else stopGameplay()
}, { immediate: false })

// ─── Lifecycle ──────────────────────────────────────────────────────────────
onMounted(() => {
  const canvas = canvasRef.value
  if (!canvas) return
  engine = new DreamEngine(canvas, collectedIds.value, {
    onShardCollected,
    onNpcNear: (near) => { npcNear.value = near }
  })
  engine.setPaused(!isLive.value)
  engine.start()
  startGameplay()
  document.addEventListener('pointerlockchange', onPointerLockChange)
})

onUnmounted(() => {
  stopGameplay()
  document.removeEventListener('pointerlockchange', onPointerLockChange)
  if (document.pointerLockElement) document.exitPointerLock()
  engine?.dispose()
  engine = null
})
</script>

<template lang="pug">
  div.dream-scene.relative.w-screen.overflow-hidden.select-none(class="h-screen h-dvh bg-[#05080f]")
    canvas.dream-canvas.block.absolute.inset-0.w-full.h-full.touch-none(
      ref="canvasRef"
      @click="onCanvasClick"
      @contextmenu.prevent
    )

    //- ── HUD ────────────────────────────────────────────────────────────
    div.absolute.inset-0.pointer-events-none
      //- crosshair (corner brackets, like the reference)
      div.dream-crosshair.absolute(class="left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2")

      //- top-left control hints (reference style: "- (Shift) Run")
      div.dream-text.absolute.flex.flex-col.gap-1(
        :style="{\
          top: 'calc(1rem + env(safe-area-inset-top, 0px))',\
          left: 'calc(1rem + env(safe-area-inset-left, 0px))'\
        }"
      )
        template(v-if="!isTouch")
          div - {{ t('dream.hints.move') }}
          div - {{ t('dream.hints.run') }}
          div - {{ t('dream.hints.jump') }}
        template(v-else)
          div - {{ t('dream.hints.joystick') }}
          div - {{ t('dream.hints.dragLook') }}

      //- bottom-left objective + shard counter
      div.dream-text.absolute(
        :style="{\
          bottom: 'calc(1rem + env(safe-area-inset-bottom, 0px))',\
          left: 'calc(1rem + env(safe-area-inset-left, 0px))'\
        }"
      )
        div - {{ t('dream.objective') }} ({{ shardCount }}/{{ TOTAL_SHARDS }})

      //- "click to look around" prompt (desktop, before pointer lock)
      div.dream-text.absolute.left-0.right-0.text-center.animate-pulse(
        v-if="!isTouch && !isPointerLocked && !showComplete"
        class="top-[62%]"
      ) {{ t('dream.clickToLook') }}

      //- NPC speech bubble
      Transition(name="dream-fade")
        div.absolute.left-0.right-0.flex.justify-center(v-if="npcNear && !showComplete" class="top-[30%]")
          div.dream-bubble {{ t('dream.npcLine') }}

    //- ── touch controls ────────────────────────────────────────────────
    template(v-if="isTouch")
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
      button.absolute.touch-none.rounded-full.border-2.flex.items-center.justify-center.dream-text(
        class="w-16 h-16 border-white/30 bg-white/10 active:bg-white/25 !text-2xl"
        :style="{\
          bottom: 'calc(2.5rem + env(safe-area-inset-bottom, 0px))',\
          right: 'calc(1.5rem + env(safe-area-inset-right, 0px))'\
        }"
        :aria-label="t('dream.hints.jumpTouch')"
        @pointerdown.prevent="onJump"
      ) ↑

    //- mute (bottom-right, above the jump button on touch)
    div.absolute.pointer-events-auto(
      :style="{\
        bottom: isTouch ? 'calc(7.5rem + env(safe-area-inset-bottom, 0px))' : 'calc(1rem + env(safe-area-inset-bottom, 0px))',\
        right: 'calc(0.75rem + env(safe-area-inset-right, 0px))'\
      }"
    )
      FMuteButton

    //- ── completion overlay ─────────────────────────────────────────────
    Transition(name="dream-fade")
      div.fixed.inset-0.flex.items-center.justify-center.p-4(
        v-if="showComplete"
        class="z-[110] bg-black/70 backdrop-blur-sm"
      )
        div.flex.flex-col.items-center.gap-4.rounded-2xl.border-2.px-8.py-6.max-w-sm.text-center(
          class="bg-gradient-to-b from-[#141c3a] to-[#080c22] border-[#7ff0ff]/60 shadow-2xl"
        )
          div.dream-text(class="!text-2xl sm:!text-3xl text-[#9df2ff]") {{ t('dream.complete.title') }}
          div.dream-text.opacity-80(class="!text-sm sm:!text-base") {{ t('dream.complete.body') }}
          button.dream-text.cursor-pointer.transition-transform.rounded-lg.border-2.px-6.py-2(
            class="border-[#7ff0ff]/70 bg-[#1a2c55] hover:scale-[103%] active:scale-95"
            @click="dreamAgain"
          ) {{ t('dream.complete.again') }}
</template>

<style scoped lang="sass">
.dream-canvas
  image-rendering: pixelated
  image-rendering: crisp-edges

.dream-text, .dream-text :deep(*)
  // beat the app-wide `* { font-family: 'Angry' }` rule on child nodes too
  font-family: 'Courier New', ui-monospace, monospace
  font-weight: 700
  font-size: clamp(0.8rem, 2.4vmin, 1.05rem)
  color: #f2f2ee
  text-shadow: 1px 1px 0 #000, -1px 1px 0 #000, 1px -1px 0 #000, -1px -1px 0 #000

.dream-crosshair
  width: 14px
  height: 14px
  opacity: 0.85
  &::before, &::after
    content: ''
    position: absolute
    inset: 0
  // four corner brackets like the reference crosshair
  &::before
    border-left: 2px solid #e8e8e8
    border-right: 2px solid #e8e8e8
    clip-path: polygon(0 0, 100% 0, 100% 30%, 0 30%, 0 70%, 100% 70%, 100% 100%, 0 100%)
  &::after
    border-top: 2px solid #e8e8e8
    border-bottom: 2px solid #e8e8e8
    clip-path: polygon(0 0, 30% 0, 30% 100%, 0 100%, 70% 0, 100% 0, 100% 100%, 70% 100%)

.dream-bubble
  font-family: 'Courier New', ui-monospace, monospace
  font-weight: 700
  font-size: clamp(0.75rem, 2.2vmin, 0.95rem)
  color: #1a1a22
  background: #f4f1e4
  border: 2px solid #1a1a22
  border-radius: 0.6rem
  padding: 0.4rem 0.8rem
  max-width: min(78vw, 22rem)
  box-shadow: 3px 3px 0 rgba(0, 0, 0, 0.45)

.dream-fade-enter-active, .dream-fade-leave-active
  transition: opacity 0.35s ease
.dream-fade-enter-from, .dream-fade-leave-to
  opacity: 0
</style>
