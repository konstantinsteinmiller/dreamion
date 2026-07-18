<script setup lang="ts">
import * as THREE from 'three'
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { DreamEngine } from '@/dream/engine'
import { getState, setState } from '@/use/useEpicState'
import { DREAM_SHARDS_KEY, DREAM_COMPLETIONS_KEY } from '@/keys'
import { isGamePaused } from '@/use/useGamePause'
import { startGameplay, stopGameplay } from '@/use/useCrazyGames'
import useSounds from '@/use/useSound'
import { mobileCheck } from '@/utils/function'
// applies the persisted asset detail level before the engine loads any
// texture (module side effect) + drives render-res changes below
import { detailLevel } from '@/use/useDetailLevel'
import { cutoutMaterial } from '@/dream/textures'
// ── game systems (P1-P12), folded into the real world here (P13) ──
import { registerInteractable, clearInteractables, type Interactable } from '@/game/interactables'
import { playerStats } from '@/game/stats'
import { tickLookHint, lookHintDone } from '@/game/systems/lookHint'
import { effectiveStat } from '@/game/systems/equipment'
import { goldCount } from '@/game/systems/inventory'
import { registerDialogue, clearDialogues, startDialogue, dialogueActive } from '@/game/systems/dialogue'
import { startTrade, tradeActive, closeTrade } from '@/game/systems/trade'
import { startQuest, setQuestState, questState, hasQuest } from '@/game/systems/quests'
import { chapterCard, dismissChapterCard } from '@/game/systems/chapter'
import FMuteButton from '@/components/atoms/FMuteButton.vue'
import TouchControls from '@/components/game/TouchControls.vue'
import InventoryPanel from '@/components/game/InventoryPanel.vue'
import CharacterSheet from '@/components/game/CharacterSheet.vue'
import DialogueBox from '@/components/game/DialogueBox.vue'
import TradePanel from '@/components/game/TradePanel.vue'
import JournalPanel from '@/components/game/JournalPanel.vue'
import SettingsMenu from '@/components/game/SettingsMenu.vue'
import { useRouter } from 'vue-router'

const { t } = useI18n()
const { playSound } = useSounds()
const router = useRouter()
void router // reserved for future menu routing
// no separate main menu in this web game — "Exit" restarts to a fresh load
const onExitGame = (): void => { showSettings.value = false; window.location.reload() }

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

// ─── Game UI panels + focus (P13 integration) ────────────────────────────────
const showInventory = ref(false)
const showSheet = ref(false)
const showJournal = ref(false)
const showSettings = ref(false)
const focusName = ref('')
const focusPrompt = ref('')
const focusScreen = ref({ x: 50, y: 50, visible: false })
const hpPct = computed(() => Math.round((playerStats.value.hp / Math.max(1, effectiveStat('hpMax'))) * 100))
const manaPct = computed(() => Math.round((playerStats.value.mana / Math.max(1, effectiveStat('manaMax'))) * 100))

const SHARD_QUEST = 'q_dreamShards'

/** Fold the shipped systems into the dream world: one Dream Warden who
 *  greets, offers the shard-gathering quest, and trades. */
const setupGameLayer = (): void => {
  if (!engine) return
  const world = engine.getWorld()
  const p = world.npcPos

  // dialogue: greet → quest → trade → exit
  registerDialogue({
    id: 'warden_greet', npcId: 'dream-warden', nr: 1, important: true,
    run: (api) => api.say('npc', 'warden.hello1'), descriptionKey: 'dia.warden.helloChoice'
  })
  registerDialogue({
    id: 'warden_quest', npcId: 'dream-warden', nr: 2,
    condition: () => !hasQuest(SHARD_QUEST),
    descriptionKey: 'dia.mara.questChoice',
    run: (api) => {
      api.say('npc', 'gwen.quest1')
      api.say('hero', 'gwen.accept')
      startQuest(SHARD_QUEST, 'quest.lostRing.name', 'quest.wolfHunt.e1')
    }
  })
  registerDialogue({
    id: 'warden_trade', npcId: 'dream-warden', nr: 3, permanent: true, trade: true,
    descriptionKey: 'dia.edgar.tradeChoice',
    run: (api) => { api.say('npc', 'edgar.trade1'); api.trade() }
  })
  registerDialogue({
    id: 'warden_exit', npcId: 'dream-warden', nr: 999, permanent: true,
    descriptionKey: 'dia.exit', run: (api) => api.end()
  })

  // sprite at the existing NPC anchor
  const geo = new THREE.PlaneGeometry(1.0, 1.7)
  geo.translate(0, 0.85, 0)
  const mesh = new THREE.Mesh(geo, cutoutMaterial('npc', { doubleSide: true }))
  mesh.position.set(p.x, 0, p.z)
  world.group.add(mesh)
  world.billboards.push(mesh)

  registerInteractable({
    id: 'dream-warden', kind: 'npc', x: p.x, z: p.z, labelY: 1.9, radius: 2.8,
    focusName: () => t('dream.crime.warden'), prompt: () => t('dream.actions.talk'),
    onInteract: () => {
      if (document.pointerLockElement) document.exitPointerLock()
      startDialogue({
        npcId: 'dream-warden',
        npcName: t('dream.crime.warden'),
        onTrade: () => startTrade('edgar', 'Edgar')
      })
    }
  })
}

const onFocusChange = (focus: Interactable | null): void => {
  focusName.value = focus?.focusName() ?? ''
  focusPrompt.value = focus?.prompt?.() ?? ''
}
const onFocusScreen = (x: number, y: number, visible: boolean): void => {
  focusScreen.value = { x, y, visible: visible && !!focusName.value }
}

const anyPanelOpen = computed(() =>
  showInventory.value || showSheet.value || showJournal.value || showSettings.value ||
  dialogueActive.value || tradeActive.value || chapterCard.value.visible
)
watch(anyPanelOpen, (open) => engine?.setPaused(open || !isLive.value))

/** ESC closes the top-most open panel instead of opening the settings menu over
 *  it. Mirrors `anyPanelOpen` minus showSettings — the toggle below closes it. */
const closeEscTopPanel = (): boolean => {
  if (chapterCard.value.visible) { dismissChapterCard(); return true }
  if (tradeActive.value) { closeTrade(); return true }
  if (dialogueActive.value) return true // DialogueBox's own Escape handler aborts the conversation
  if (showInventory.value) { showInventory.value = false; return true }
  if (showSheet.value) { showSheet.value = false; return true }
  if (showJournal.value) { showJournal.value = false; return true }
  return false
}

const onGameKey = (e: KeyboardEvent): void => {
  const tgt = e.target
  if (tgt instanceof HTMLElement && ['INPUT', 'TEXTAREA', 'SELECT'].includes(tgt.tagName)) return
  // a panel's own capture-phase Escape handler (inventory/dialogue) already
  // closed it this keypress — stopPropagation() can't stop OTHER window
  // listeners, so without this guard the same press would reopen settings on top
  if (e.code === 'Escape' && e.defaultPrevented) return
  if (e.code === 'Tab' || e.code === 'KeyI') {
    e.preventDefault(); showInventory.value = !showInventory.value
    if (showInventory.value && document.pointerLockElement) document.exitPointerLock()
  } else if (e.code === 'KeyB') {
    e.preventDefault(); showSheet.value = !showSheet.value
    if (showSheet.value && document.pointerLockElement) document.exitPointerLock()
  } else if (e.code === 'KeyJ') {
    e.preventDefault(); showJournal.value = !showJournal.value
    if (showJournal.value && document.pointerLockElement) document.exitPointerLock()
  } else if (e.code === 'Escape') {
    // ESC closes the top-most open panel first; only with nothing open does it
    // toggle the settings menu (which a second ESC then closes)
    e.preventDefault()
    if (closeEscTopPanel()) return
    showSettings.value = !showSettings.value
    if (showSettings.value && document.pointerLockElement) document.exitPointerLock()
  }
}

// ─── Shard collection ───────────────────────────────────────────────────────
const onShardCollected = (id: string): void => {
  if (collectedIds.value.includes(id)) return
  collectedIds.value = [...collectedIds.value, id]
  setState(DREAM_SHARDS_KEY, collectedIds.value)
  playSound('level-up', 0.07)
  // shard-gathering quest tracks the objective
  if (hasQuest(SHARD_QUEST) && questState(SHARD_QUEST) === 'running' && collectedIds.value.length >= TOTAL_SHARDS) {
    setQuestState(SHARD_QUEST, 'success', 'quest.wolfHunt.cleared')
  }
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

// Touch controls (virtual joystick + look drag + jump) live in the shared
// TouchControls component — see the template.

// detail level also changes the internal render resolution
watch(detailLevel, () => engine?.resize())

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
    onNpcNear: (near) => { npcNear.value = near },
    onFocusChange,
    onFocusScreen,
    onTick: (dt) => tickLookHint(dt) // retire the "click to look" hint after 2 min of play
  })
  engine.setPaused(!isLive.value)
  engine.start()
  setupGameLayer()
  // QA handle (mirrors the gauntlet's, for the P13 integration smoke)
  ;(window as unknown as Record<string, unknown>).__dreamEngine = engine
  ;(window as unknown as Record<string, unknown>).__dream = {
    stats: playerStats,
    questState: (id: string) => questState(id),
    hasQuest: (id: string) => hasQuest(id),
    npcPos: () => { const p = engine!.getWorld().npcPos; return { x: p.x, z: p.z } },
    toggleInventory: () => { showInventory.value = !showInventory.value },
    toggleJournal: () => { showJournal.value = !showJournal.value },
    giveItem: (id: string, n = 1) => import('@/game/systems/inventory').then((m) => m.addItem(id, n))
  }
  startGameplay()
  document.addEventListener('pointerlockchange', onPointerLockChange)
  window.addEventListener('keydown', onGameKey, { capture: true })
})

onUnmounted(() => {
  stopGameplay()
  document.removeEventListener('pointerlockchange', onPointerLockChange)
  window.removeEventListener('keydown', onGameKey, { capture: true })
  if (document.pointerLockElement) document.exitPointerLock()
  clearInteractables()
  clearDialogues()
  closeTrade()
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

      //- floating focus label ([E] Talk over the warden)
      div.absolute.text-center(
        v-if="focusScreen.visible"
        class="-translate-x-1/2 -translate-y-full"
        :style="{ left: focusScreen.x + '%', top: focusScreen.y + '%' }"
      )
        div.dream-focus-name {{ focusName }}
        div.dream-focus-prompt(v-if="focusPrompt") [E] {{ focusPrompt }}

      //- vitals HUD (top-right): HP / mana / gold
      div.absolute.flex.flex-col.gap-1(
        :style="{\
          top: 'calc(1rem + env(safe-area-inset-top, 0px))',\
          right: 'calc(1rem + env(safe-area-inset-right, 0px))'\
        }"
      )
        div.dream-bar
          div.dream-bar-fill.dream-bar-hp(:style="{ width: hpPct + '%' }")
        div.dream-bar
          div.dream-bar-fill.dream-bar-mana(:style="{ width: manaPct + '%' }")
        div.dream-text.text-right(class="!text-xs") {{ goldCount }} ⛃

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
        v-if="!isTouch && !isPointerLocked && !showComplete && !anyPanelOpen && !lookHintDone"
        class="top-[62%]"
      ) {{ t('dream.clickToLook') }}

      //- NPC speech bubble (ambient — hidden while in a real conversation)
      Transition(name="dream-fade")
        div.absolute.left-0.right-0.flex.justify-center(v-if="npcNear && !showComplete && !anyPanelOpen" class="top-[30%]")
          div.dream-bubble {{ t('dream.npcLine') }}

      //- chapter title card
      Transition(name="dream-fade")
        div.fixed.inset-0.flex.items-center.justify-center.pointer-events-auto(
          v-if="chapterCard.visible"
          class="z-[110] bg-black/80"
          @click="dismissChapterCard"
        )
          div.dream-text(class="!text-3xl text-[#e8b23a]") {{ t('dream.journal.chapter') }} {{ chapterCard.chapter }}

    //- ── game panels (P13) ─────────────────────────────────────────────
    InventoryPanel(:open="showInventory" @close="showInventory = false")
    CharacterSheet(:open="showSheet" @close="showSheet = false")
    JournalPanel(:open="showJournal" @close="showJournal = false")
    SettingsMenu(:open="showSettings" @close="showSettings = false" @exit="onExitGame")
    DialogueBox
    TradePanel

    //- interact button (touch)
    button.dream-interact.absolute.pointer-events-auto(
      v-if="isTouch && focusScreen.visible"
      :style="{\
        bottom: 'calc(9rem + env(safe-area-inset-bottom, 0px))',\
        right: 'calc(0.75rem + env(safe-area-inset-right, 0px))'\
      }"
      @click="engine && engine.interact()"
    ) E

    //- ── touch controls (shared component) ─────────────────────────────
    TouchControls(
      v-if="isTouch"
      :jump-label="t('dream.hints.jumpTouch')"
      @move="(x, y) => engine && engine.setTouchMove(x, y)"
      @look="(dx, dy) => engine && engine.addTouchLook(dx, dy)"
      @jump="engine && engine.pressJump()"
    )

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

.dream-focus-name
  font-family: 'Courier New', ui-monospace, monospace
  font-weight: 700
  font-size: 0.85rem
  color: #f2f2ee
  text-shadow: 1px 1px 0 #000, -1px -1px 0 #000
  white-space: nowrap

.dream-focus-prompt
  font-family: 'Courier New', ui-monospace, monospace
  font-weight: 700
  font-size: 0.72rem
  color: #e8b23a
  text-shadow: 1px 1px 0 #000

.dream-bar
  width: 8rem
  height: 0.55rem
  background: rgba(0, 0, 0, 0.55)
  border: 1px solid rgba(255, 255, 255, 0.3)
  border-radius: 0.2rem
  overflow: hidden

.dream-bar-fill
  height: 100%
  transition: width 0.2s ease

.dream-bar-hp
  background: linear-gradient(90deg, #b02a2a, #e85a5a)

.dream-bar-mana
  background: linear-gradient(90deg, #2a4fb0, #5a8ae8)

.dream-interact
  width: 3.2rem
  height: 3.2rem
  border-radius: 9999px
  background: rgba(232, 178, 58, 0.85)
  border: 2px solid #fff
  color: #0a0a10
  font-family: 'Courier New', ui-monospace, monospace
  font-weight: 700
  font-size: 1.1rem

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
