<script setup lang="ts">
import * as THREE from 'three'
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { DreamEngine } from '@/dream/engine'
import { buildDreamisWorld, type DreamisWorld, type NpcSpot } from '@/dream/dreamisWorld'
import { setSkyTime } from '@/dream/worldKit'
import { isGamePaused } from '@/use/useGamePause'
import { startGameplay, stopGameplay } from '@/use/useCrazyGames'
import useSounds from '@/use/useSound'
import { mobileCheck } from '@/utils/function'
import { detailLevel } from '@/use/useDetailLevel'
import { prependBaseUrl } from '@/utils/function'
import { detailAssetSuffix } from '@/use/useDetailLevel'
// game systems
import { registerInteractable, clearInteractables, getInteractable, type Interactable } from '@/game/interactables'
import { playerStats } from '@/game/stats'
import { effectiveStat } from '@/game/systems/equipment'
import { goldCount } from '@/game/systems/inventory'
import { itemDef } from '@/game/data/items'
import { registerDialogue, clearDialogues, startDialogue, dialogueActive } from '@/game/systems/dialogue'
import { GAUNTLET_DIALOGUES } from '@/game/data/dialogues'
import { TOWN_DIALOGUES } from '@/game/data/townDialogues'
import { startTrade, tradeActive, closeTrade } from '@/game/systems/trade'
import { chapterCard, dismissChapterCard } from '@/game/systems/chapter'
import { tickClock, clockHour, clockMinute, setClock, clockSpeed } from '@/game/clock'
import { NpcAgent } from '@/game/ai/agent'
import { getAiState, setStatesWaynet } from '@/game/ai/states'
import { agentManager } from '@/game/ai/manager'
import { AgentSpriteSet } from '@/game/ai/agentSprites'
import { registerTarget, getTarget, clearTargets, type TargetState } from '@/game/combat/targets'
import { emitBark, tickBarks, activeBarks, clearBarks } from '@/game/systems/barks'
import { useHotbarSlot, hotbarItem, hotbarCount } from '@/game/systems/hotbar'
import { npcLookVariant, npcLookTextures } from '@/game/systems/npcLooks'
import { defineMobsi, tryOpenMobsi, mobsiState } from '@/game/systems/mobsi'
import type { InvEntry } from '@/game/systems/inventory'
import ContainerPanel from '@/components/game/ContainerPanel.vue'
import { quickSave, quickLoad } from '@/game/systems/persistence'
import { actionForEvent, bindToken, keybinds } from '@/game/systems/keybinds'
import { gameEvents } from '@/game/events'
import { deepestFloor } from '@/game/systems/dungeonProgress'
import { poisForWorld, placePoi, removePoi, type Poi } from '@/game/systems/poi'
import { buildPoiMarker } from '@/dream/poiMarkers'
// panels
import FMuteButton from '@/components/atoms/FMuteButton.vue'
import TouchControls from '@/components/game/TouchControls.vue'
import InventoryPanel from '@/components/game/InventoryPanel.vue'
import CharacterSheet from '@/components/game/CharacterSheet.vue'
import JournalPanel from '@/components/game/JournalPanel.vue'
import DialogueBox from '@/components/game/DialogueBox.vue'
import TradePanel from '@/components/game/TradePanel.vue'
import SettingsMenu from '@/components/game/SettingsMenu.vue'

/**
 * Dreamis — the harbour-town world. Reuses the engine + the whole game
 * systems layer (inventory, journal, dialogue, trade, combat, AI, day/night,
 * hotbar, settings); this scene wires the town: it spawns the population as
 * AI agents with dialogue/trade, and makes the two fortress gates openable.
 */

const { t } = useI18n()
const { playSound } = useSounds()
const router = useRouter()

const canvasRef = ref<HTMLCanvasElement | null>(null)
let engine: DreamEngine | null = null
let world: DreamisWorld | null = null
let agentSprites: AgentSpriteSet | null = null

const isTouch = mobileCheck() || (typeof window !== 'undefined' && 'ontouchstart' in window)
const isPointerLocked = ref(false)

// panels
const showInventory = ref(false)
const showSheet = ref(false)
const showJournal = ref(false)
const showSettings = ref(false)
const torchDrawn = ref(false)

// focus HUD
const focusName = ref('')
const focusPrompt = ref('')
const focusScreen = ref({ x: 50, y: 50, visible: false })
const barkScreen = ref<Record<string, { x: number; y: number; visible: boolean }>>({})

const toasts = ref<{ id: number; text: string }[]>([])
let toastSeq = 0
const toast = (text: string): void => {
  const id = ++toastSeq
  toasts.value = [...toasts.value, { id, text }].slice(-4)
  window.setTimeout(() => { toasts.value = toasts.value.filter((x) => x.id !== id) }, 2600)
}

const hpPct = computed(() => Math.round((playerStats.value.hp / Math.max(1, effectiveStat('hpMax'))) * 100))
const manaPct = computed(() => Math.round((playerStats.value.mana / Math.max(1, effectiveStat('manaMax'))) * 100))

// day/night overlay (same model as the gauntlet)
const darkness = computed(() => {
  const tHr = clockHour.value + clockMinute.value / 60
  if (tHr >= 7 && tHr <= 18) return 0
  if (tHr > 18 && tHr < 21) return (tHr - 18) / 3
  if (tHr >= 21 || tHr < 5) return 1
  return 1 - (tHr - 5) / 2
})
const nightStyle = computed(() => ({ opacity: String(darkness.value * 0.42), background: 'linear-gradient(180deg, #0a1430 0%, #101a38 60%, #14203f 100%)' }))
const torchGlowStyle = computed(() => ({ opacity: torchDrawn.value ? String(0.35 + darkness.value * 0.5) : '0' }))

// ─── NPC population ──────────────────────────────────────────────────────────
const openGate = (id: string, open: boolean, silent = false): void => {
  if (!world) return
  const gate = world.gates.find((g) => g.id === id)
  if (!gate) return
  const cols = world.colliders
  const add = (a: (typeof gate.leaves)[number]['openAabb']): void => { if (cols.indexOf(a) < 0) cols.push(a) }
  const remove = (a: (typeof gate.leaves)[number]['openAabb']): void => { const i = cols.indexOf(a); if (i >= 0) cols.splice(i, 1) }
  for (const leaf of gate.leaves) {
    leaf.pivot.rotation.y = open ? leaf.openRot : 0
    // the leaf is solid where it stands: block its OPEN spot while open, and
    // rely on the centre collider (the shut gate) while closed
    if (open) add(leaf.openAabb)
    else remove(leaf.openAabb)
  }
  if (open) remove(gate.centerAabb)
  else add(gate.centerAabb)
  if (!silent) {
    emitBark(`gate-${id}`, 'greet', 0, 3, gate.z)
    toast(open ? t('dream.town.gateNowOpen') : t('dream.town.gateNowClosed'))
  }
}
const gateState = new Map<string, boolean>()

const applyAgentVisual = (id: string, state: TargetState): void => {
  const a = agentManager.get(id)
  if (!a) return
  if (state === 'dead') { a.routine = []; a.clearQueue(); a.setState(getAiState('ZS_MonsterSleep')!); agentSprites?.setTint(id, 0x555555) }
}

const npcAgents: NpcAgent[] = []
let talkingAgent: NpcAgent | null = null

// container UI
const showContainer = ref(false)
const containerTarget = ref<string | null>(null)

// deterministic per-container loot: small non-quest misc — food, small
// potions, a little gold, some arrows/bolts (some crates come up empty)
const rng32 = (seed: number): (() => number) => () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
const hashId = (s: string): number => {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) }
  return h >>> 0
}
const rollLoot = (id: string): InvEntry[] => {
  const rng = rng32(hashId(id))
  if (rng() < 0.15) return [] // some are empty
  const pool: Array<() => InvEntry> = [
    () => ({ id: 'gold', count: 5 + Math.floor(rng() * 36) }),
    () => ({ id: 'apple', count: 1 + Math.floor(rng() * 2) }),
    () => ({ id: 'bread', count: 1 + Math.floor(rng() * 2) }),
    () => ({ id: 'meat', count: 1 }),
    () => ({ id: 'stew', count: 1 }),
    () => ({ id: 'herb', count: 1 + Math.floor(rng() * 2) }),
    () => ({ id: 'potionHp', count: 1 }),
    () => ({ id: 'potionMana', count: 1 }),
    () => ({ id: 'arrow', count: 3 + Math.floor(rng() * 8) }),
    () => ({ id: 'bolt', count: 2 + Math.floor(rng() * 7) }),
    () => ({ id: 'torch', count: 1 })
  ]
  const n = 1 + Math.floor(rng() * 3)
  const used = new Set<number>()
  const out: InvEntry[] = []
  for (let i = 0; i < n; i++) {
    let k = Math.floor(rng() * pool.length)
    while (used.has(k)) k = (k + 1) % pool.length
    used.add(k)
    out.push(pool[k]!())
  }
  return out
}

const populate = (w: DreamisWorld): void => {
  // one shared street net so every NPC pathfinds + claims freepoints on it
  setStatesWaynet(w.waynet)
  for (const d of [...GAUNTLET_DIALOGUES, ...TOWN_DIALOGUES]) registerDialogue(d)

  for (const spot of w.npcSpots) {
    const agent = new NpcAgent({ id: spot.id, x: spot.x, z: spot.z, waynet: w.waynet, species: 'human', routine: spot.routine })
    agent.colliders = w.colliders // slide along walls, don't clip through them
    agent.yaw = spot.z > 0 ? 0 : Math.PI
    // the manager seeds the routine for the current hour on add(); NPCs with
    // no routine just idle in place
    if (!spot.routine) agent.setState(getAiState(spot.kind === 'prisoner' ? 'ZS_SitAround' : 'ZS_Talk')!)
    agentManager.add(agent)
    npcAgents.push(agent)
    // each NPC wears a persisted random appearance variant (face/hair/clothes)
    const [idle, walkTex, backTex] = npcLookTextures(npcLookVariant(spot.id))
    agentSprites?.add(agent, idle, walkTex, 0.95, 1.55, backTex)

    registerInteractable({
      id: spot.id, kind: 'npc', x: spot.x, z: spot.z, labelY: 1.8, radius: 2.6,
      focusName: () => spot.name,
      ...(spot.dialogue
        ? {
            prompt: () => `[E] ${t('dream.actions.talk')}`,
            onInteract: () => {
              if (document.pointerLockElement) document.exitPointerLock()
              // stop + face the player while talking; resume routine on close
              talkingAgent = agent
              agent.clearQueue()
              agent.setState(getAiState('ZS_Talk')!)
              agent.yaw = Math.atan2(-(engine!.player.x - agent.x), -(engine!.player.z - agent.z))
              startDialogue({
                npcId: spot.dialogue!,
                npcName: spot.name,
                onTrade: spot.merchant ? () => startTrade(spot.merchant!, spot.name) : undefined
              })
            }
          }
        : {})
    })
    // guards are also fightable (crime/defence hooks reuse combat targets)
    if (spot.kind === 'guard') {
      registerTarget({ id: spot.id, x: spot.x, z: spot.z, hpMax: 80, hp: 80, armor: 10, isHuman: true, state: 'alive', onStateChange: (s) => applyAgentVisual(spot.id, s) })
    }
  }

  // gate interactables — gates start OPEN so the town is enterable (the open
  // leaves get their own colliders so you can't walk through them)
  for (const g of w.gates) {
    gateState.set(g.id, true)
    openGate(g.id, true, true)
    registerInteractable({
      id: `gate-${g.id}`, kind: 'mobsi', x: g.x, z: g.z, labelY: 3, radius: 3.2,
      focusName: () => t('dream.mobsi.door'),
      prompt: () => `[E] ${gateState.get(g.id) ? t('dream.town.gateClose') : t('dream.town.gateOpen')}`,
      onInteract: () => { const open = !gateState.get(g.id); gateState.set(g.id, open); openGate(g.id, open) }
    })
  }

  // openable house doors — the door also shows the building's name on focus
  // (one interactable per doorway; no separate sign to steal focus)
  for (const dr of w.doors) {
    const key = LABEL_KEY[dr.label]
    doorRuntime.set(dr.id, { open: false, auto: false })
    registerInteractable({
      id: dr.id, kind: 'mobsi', x: dr.x, z: dr.z, labelY: 2.4, radius: 2.6,
      focusName: () => (key ? t(`dream.town.labels.${key}`) : dr.label),
      prompt: () => `[E] ${doorRuntime.get(dr.id)!.open ? t('dream.town.doorClose') : t('dream.town.doorOpen')}`,
      onInteract: () => setDoor(dr, !doorRuntime.get(dr.id)!.open, false)
    })
  }

  // the dungeon portal — enter it to descend to Floor 1
  registerInteractable({
    id: 'dungeon-portal', kind: 'mobsi', x: w.dungeonPortal.x, z: w.dungeonPortal.z + 1, labelY: 3, radius: 2.6,
    focusName: () => t('dream.dungeon.portal'),
    prompt: () => `[E] ${t('dream.dungeon.enter')}`,
    onInteract: () => { if (document.pointerLockElement) document.exitPointerLock(); void router.push({ path: '/dungeon', query: { f: 1 } }) }
  })

  // lootable crate/barrel containers (mobsi loot persists once looted)
  for (const c of w.containers) {
    defineMobsi({ id: c.id, kind: 'chest', loot: rollLoot(c.id) })
    registerInteractable({
      id: c.id, kind: 'mobsi', x: c.x, z: c.z, labelY: 1, radius: 2.2,
      focusName: () => t(`dream.mobsi.${c.kind}`),
      prompt: () => `[E] ${t('dream.mobsi.search')}`,
      onInteract: () => {
        tryOpenMobsi(c.id)
        containerTarget.value = c.id
        showContainer.value = true
        if (document.pointerLockElement) document.exitPointerLock()
      }
    })
  }
}

// ─── doors: collider follows the open/closed state ───────────────────────────
const doorRuntime = new Map<string, { open: boolean; auto: boolean }>()
const setDoor = (dr: DreamisWorld['doors'][number], open: boolean, auto: boolean): void => {
  const rt = doorRuntime.get(dr.id)
  if (!rt || !world || rt.open === open) return
  rt.open = open
  rt.auto = auto
  dr.hinge.rotation.y = open ? dr.dir * 1.3 : 0
  const cols = world.colliders
  const idx = cols.indexOf(dr.aabb)
  if (open && idx >= 0) cols.splice(idx, 1) // remove the doorway blocker
  else if (!open && idx < 0) cols.push(dr.aabb) // block the doorway again
  playSound('clash-3', 0.02, open ? 1.6 : 1.2)
}
/** Auto-open a door as an NPC approaches (so routed NPCs aren't blocked by a
 *  shut door) and auto-close it once they've passed. The player opens doors
 *  themselves with E, so a closed door stays a solid barrier for them. */
const tickDoors = (): void => {
  if (!world) return
  for (const dr of world.doors) {
    const rt = doorRuntime.get(dr.id)
    if (!rt) continue
    const near = (a: { x: number; z: number }, r: number): boolean => (a.x - dr.x) ** 2 + (a.z - dr.z) ** 2 < r * r
    const npcNear = npcAgents.some((a) => near(a, 1.9))
    if (npcNear && !rt.open) setDoor(dr, true, true)
    else if (rt.open && rt.auto && !npcAgents.some((a) => near(a, 2.8))) setDoor(dr, false, true)
  }
}

// map the world builder's English label to its i18n key
const LABEL_KEY: Record<string, string> = {
  Barracks: 'barracks', Prison: 'prison', Trader: 'trader', Smithy: 'smithy',
  Armoury: 'armoury', Alchemist: 'alchemist', Courthouse: 'courthouse',
  'Mayor Manor': 'mayorManor', 'Fine Goods': 'fineGoods', Estate: 'estate', Tavern: 'tavern'
}

// ─── points of interest (player-placed markers) ──────────────────────────────
const WORLD_ID = 'dreamis'
const poiMeshes = new Map<string, THREE.Group>()
const poiInput = ref<{ x: number; y: number; z: number; name: string } | null>(null)
const poiInputEl = ref<HTMLInputElement | null>(null)
let currentFocusId = ''

const addPoiMarker = (poi: Poi): void => {
  if (!world) return
  const g = buildPoiMarker(poi)
  world.group.add(g)
  poiMeshes.set(poi.id, g)
  registerInteractable({
    id: `poi-${poi.id}`, kind: 'sign', x: poi.x, z: poi.z, labelY: 3.1, radius: 3,
    focusName: () => poi.name,
    prompt: () => `[X] ${t('dream.poi.delete')}`
  })
}
const dropPoiMarker = (id: string): void => {
  const g = poiMeshes.get(id)
  if (g && world) world.group.remove(g)
  poiMeshes.delete(id)
}
const beginPlacePoi = (): void => {
  if (!engine) return
  // drop the marker ~3m ahead of the player on the ground
  const p = engine.player
  const x = p.x - Math.sin(p.yaw) * 3
  const z = p.z - Math.cos(p.yaw) * 3
  poiInput.value = { x, y: 0, z, name: `${t('dream.poi.default')} ${poisForWorld(WORLD_ID).length + 1}` }
  if (document.pointerLockElement) document.exitPointerLock()
  requestAnimationFrame(() => poiInputEl.value?.focus())
}
const confirmPlacePoi = (): void => {
  const inp = poiInput.value
  if (!inp) return
  const name = inp.name.trim() || t('dream.poi.default')
  const poi = placePoi(WORLD_ID, inp.x, inp.y, inp.z, name)
  addPoiMarker(poi)
  poiInput.value = null
  toast(t('dream.poi.placed'))
}
const deleteFocusedPoi = (): void => {
  if (!currentFocusId.startsWith('poi-')) return
  const id = currentFocusId.slice(4)
  removePoi(id)
  dropPoiMarker(id)
  toast(t('dream.poi.deleted'))
}

// ─── engine callbacks ────────────────────────────────────────────────────────
const onFocusChange = (focus: Interactable | null): void => {
  focusName.value = focus?.focusName() ?? ''
  focusPrompt.value = focus?.prompt?.() ?? ''
  currentFocusId = focus?.id ?? ''
}
const onFocusScreen = (x: number, y: number, visible: boolean): void => {
  focusScreen.value = { x, y, visible: visible && !!focusName.value }
}
const projectBarks = (): void => {
  if (!engine || activeBarks.value.length === 0) { if (Object.keys(barkScreen.value).length) barkScreen.value = {}; return }
  const next: Record<string, { x: number; y: number; visible: boolean }> = {}
  for (const b of activeBarks.value) {
    const p = engine.projectToScreen(b.x, b.y, b.z)
    next[b.id] = { x: p.xPct, y: p.yPct, visible: p.visible }
  }
  barkScreen.value = next
}

const anyPanelOpen = computed(() =>
  showInventory.value || showSheet.value || showJournal.value || showSettings.value ||
  dialogueActive.value || tradeActive.value || chapterCard.value.visible || !!poiInput.value || showContainer.value
)

const onCanvasClick = (): void => {
  if (isTouch || anyPanelOpen.value) return
  if (document.pointerLockElement !== canvasRef.value) canvasRef.value?.requestPointerLock()
}
const onPointerLockChange = (): void => { isPointerLocked.value = document.pointerLockElement === canvasRef.value }

const onExitGame = (): void => { showSettings.value = false; window.location.reload() }

const onGameKey = (e: KeyboardEvent): void => {
  const tgt = e.target
  if (tgt instanceof HTMLElement && ['INPUT', 'TEXTAREA', 'SELECT'].includes(tgt.tagName)) return
  // delete the focused POI marker with X (not a rebindable action)
  if (e.code === 'KeyX' && currentFocusId.startsWith('poi-')) { e.preventDefault(); deleteFocusedPoi(); return }
  const action = actionForEvent(e)
  if (!action) return
  if (action === 'camera' || action === 'sprint' || action === 'lookBack') return // engine handles these
  const exitLock = (v: boolean): void => { if (v && document.pointerLockElement) document.exitPointerLock() }
  e.preventDefault()
  switch (action) {
    case 'placePoi': beginPlacePoi(); break
    case 'inventory': showInventory.value = !showInventory.value; exitLock(showInventory.value); break
    case 'character': showSheet.value = !showSheet.value; exitLock(showSheet.value); break
    case 'journal': showJournal.value = !showJournal.value; exitLock(showJournal.value); break
    case 'settings': showSettings.value = !showSettings.value; exitLock(showSettings.value); break
    case 'torch': torchDrawn.value = !torchDrawn.value; break
    case 'hotbar1': case 'hotbar2': case 'hotbar3': case 'hotbar4': {
      const res = useHotbarSlot(Number(action.slice(-1)) - 1)
      toast(res.ok && res.itemId ? `${t(`dream.items.${itemDef(res.itemId)?.nameKey ?? ''}`)} ✓` : t('dream.hotbar.empty'))
      break
    }
    case 'quickSave': quickSave(); toast(t('dream.save.saved')); break
    case 'quickLoad': toast(quickLoad() ? t('dream.save.loaded') : t('dream.save.none')); break
  }
}

const isLive = computed(() => !isGamePaused.value && !anyPanelOpen.value)
watch(isLive, (live) => { engine?.setPaused(!live); if (live) startGameplay(); else stopGameplay() })
watch(detailLevel, () => engine?.resize())
watch(keybinds, () => engine?.setCameraKeys(bindToken('camera'), bindToken('lookBack'), [bindToken('sprint')]), { deep: true })
// a Scroll of Return used in town teleports the player into the dungeon
const offTravel = gameEvents.on('travel', ({ dest }) => { if (dest === 'dungeon') { if (document.pointerLockElement) document.exitPointerLock(); void router.push({ path: '/dungeon', query: { f: deepestFloor.value } }) } })
// resume an NPC's daily routine once the player closes the dialogue
watch(dialogueActive, (active) => {
  if (!active && talkingAgent) { talkingAgent.applyRoutine(getAiState, clockHour.value, true); talkingAgent = null }
})

onMounted(() => {
  const canvas = canvasRef.value
  if (!canvas) return
  engine = new DreamEngine(canvas, [], {
    onShardCollected: () => {},
    onNpcNear: () => {},
    onTick: (dt) => {
      tickClock(dt)
      setSkyTime(darkness.value)
      agentManager.tick(dt, { x: engine!.player.x, z: engine!.player.z, sneaking: false, loud: engine!.player.speed > 6 })
      // NPCs roam their routines — keep their talk/fight anchors on the agent
      for (const a of npcAgents) {
        const it = getInteractable(a.id)
        if (it) { it.x = a.x; it.z = a.z }
        const tg = getTarget(a.id)
        if (tg) { tg.x = a.x; tg.z = a.z }
      }
      agentSprites?.setCamera(engine!.player.x, engine!.player.z)
      agentSprites?.update(dt)
      tickDoors()
      tickBarks()
      if (world?.waterTexture) { world.waterTexture.offset.x = performance.now() * 0.00002 }
    },
    onAfterRender: projectBarks,
    onFocusChange,
    onFocusScreen
  }, buildDreamisWorld)
  world = engine.getWorld() as DreamisWorld
  agentSprites = new AgentSpriteSet(world.group, world.billboards)
  populate(world)
  for (const poi of poisForWorld(WORLD_ID)) addPoiMarker(poi) // restore saved markers
  // spawn the player at the harbour dock
  engine.player.x = world.spawn.x
  engine.player.z = world.spawn.z
  engine.player.yaw = world.spawn.yaw
  engine.setPaused(!isLive.value)
  engine.start()
  engine.setCameraKeys(bindToken('camera'), bindToken('lookBack'), [bindToken('sprint')])
  ;(window as unknown as Record<string, unknown>).__dreamEngine = engine
  ;(window as unknown as Record<string, unknown>).__town = {
    agents: () => npcAgents.map((a) => ({ id: a.id, x: a.x, z: a.z, yaw: a.yaw, anim: a.anim, state: a.currentStateId, wp: a.routineWp })),
    setHour: (h: number) => setClock(h, 5),
    freeze: () => { clockSpeed.value = 0 }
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
  agentManager.clear()
  agentSprites?.dispose()
  clearInteractables()
  clearDialogues()
  clearTargets()
  clearBarks()
  closeTrade()
  offTravel()
  engine?.dispose()
  engine = null
  world = null
})
</script>

<template lang="pug">
  div.world-scene.relative.w-screen.overflow-hidden.select-none(class="h-screen h-dvh bg-[#05080f]")
    canvas.world-canvas.block.absolute.inset-0.w-full.h-full.touch-none(ref="canvasRef" @click="onCanvasClick" @contextmenu.prevent)

    div.absolute.inset-0.pointer-events-none(class="mix-blend-multiply transition-opacity duration-1000" :style="nightStyle")
    div.torch-glow.absolute.inset-0.pointer-events-none(class="transition-opacity duration-300" :style="torchGlowStyle")

    //- HUD
    div.absolute.inset-0.pointer-events-none
      div.dream-crosshair.absolute(class="left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2")

      //- title
      div.world-text.absolute(class="!text-xs" style="top:calc(1rem + env(safe-area-inset-top,0px));left:calc(1rem + env(safe-area-inset-left,0px))") DREAMIS

      //- barks
      div.absolute(v-for="bark in activeBarks" :key="bark.id" v-show="barkScreen[bark.id] && barkScreen[bark.id].visible" class="-translate-x-1/2 -translate-y-full" :style="{ left: (barkScreen[bark.id] ? barkScreen[bark.id].x : 0) + '%', top: (barkScreen[bark.id] ? barkScreen[bark.id].y : 0) + '%' }")
        div.world-bubble(class="!text-xs whitespace-nowrap") {{ t(bark.textKey) }}

      //- focus label
      div.absolute.text-center(v-if="focusScreen.visible" class="-translate-x-1/2 -translate-y-full" :style="{ left: focusScreen.x + '%', top: focusScreen.y + '%' }")
        div.world-focus-name {{ focusName }}
        div.world-focus-prompt(v-if="focusPrompt") {{ focusPrompt }}

      //- vitals
      div.absolute.flex.flex-col.gap-1(style="top:calc(1rem + env(safe-area-inset-top,0px));right:calc(1rem + env(safe-area-inset-right,0px))")
        div.world-bar
          div.world-bar-fill.world-bar-hp(:style="{ width: hpPct + '%' }")
        div.world-bar
          div.world-bar-fill.world-bar-mana(:style="{ width: manaPct + '%' }")
        div.world-text.text-right(class="!text-xs") {{ goldCount }} ⛃

      //- toasts
      div.absolute.left-0.right-0.flex.flex-col.items-center.gap-1(class="top-[64%]")
        div.world-bubble(v-for="tst in toasts" :key="tst.id" class="!text-xs") {{ tst.text }}

      //- click hint
      div.world-text.absolute.left-0.right-0.text-center.animate-pulse(v-if="!isTouch && !isPointerLocked && !anyPanelOpen" class="top-[62%]") {{ t('dream.clickToLook') }}

      //- hotbar
      div.absolute.flex.gap-1(style="bottom:calc(0.6rem + env(safe-area-inset-bottom,0px));left:50%;transform:translateX(-50%)")
        div.hotbar-slot(v-for="s in 4" :key="s" :class="{ 'hotbar-empty': hotbarCount(s - 1) === 0 }")
          div.hotbar-key F{{ s }}
          img.hotbar-icon(v-if="hotbarItem(s - 1)" :src="prependBaseUrl(`/images/dream/item-${itemDef(hotbarItem(s - 1)).icon}${detailAssetSuffix}.png`)" alt="")
          span.hotbar-count(v-if="hotbarCount(s - 1) > 0") {{ hotbarCount(s - 1) }}

    //- panels
    InventoryPanel(:open="showInventory" @close="showInventory = false")
    CharacterSheet(:open="showSheet" @close="showSheet = false")
    JournalPanel(:open="showJournal" @close="showJournal = false")
    SettingsMenu(:open="showSettings" @close="showSettings = false" @exit="onExitGame")
    DialogueBox
    TradePanel
    ContainerPanel(:open="showContainer" :mobsi-id="containerTarget" :title-key="containerTarget && containerTarget.includes('barrel') ? 'dream.mobsi.barrel' : 'dream.mobsi.crate'" @close="showContainer = false" @taken="toast")

    //- POI name input modal
    Transition(name="dream-fade")
      div.fixed.inset-0.flex.items-center.justify-center.p-4.pointer-events-auto(v-if="poiInput" class="z-[120] bg-black/70" @click.self="poiInput = null")
        div.poi-modal.flex.flex-col.gap-3.px-5.py-4
          div.poi-title {{ t('dream.poi.placeTitle') }}
          input.poi-field(ref="poiInputEl" v-model="poiInput.name" :placeholder="t('dream.poi.placeholder')" maxlength="28" @keydown.enter="confirmPlacePoi" @keydown.esc="poiInput = null")
          div.flex.gap-2
            button.poi-btn.flex-1(@click="confirmPlacePoi") {{ t('dream.poi.save') }}
            button.poi-btn.flex-1(@click="poiInput = null") {{ t('dream.settings.back') }}

    Transition(name="dream-fade")
      div.fixed.inset-0.flex.items-center.justify-center.pointer-events-auto(v-if="chapterCard.visible" class="z-[110] bg-black/80" @click="dismissChapterCard")
        div.world-text(class="!text-3xl text-[#e8b23a]") {{ t('dream.journal.chapter') }} {{ chapterCard.chapter }}

    //- interact button (touch)
    button.world-interact.absolute.pointer-events-auto(v-if="isTouch && focusScreen.visible" style="bottom:calc(9rem + env(safe-area-inset-bottom,0px));right:calc(0.75rem + env(safe-area-inset-right,0px))" @click="engine && engine.interact()") E

    TouchControls(v-if="isTouch" :jump-label="t('dream.hints.jumpTouch')" @move="(x, y) => engine && engine.setTouchMove(x, y)" @look="(dx, dy) => engine && engine.addTouchLook(dx, dy)" @jump="engine && engine.pressJump()")

    div.absolute.pointer-events-auto(style="bottom:calc(1rem + env(safe-area-inset-bottom,0px));right:calc(0.75rem + env(safe-area-inset-right,0px))")
      FMuteButton
</template>

<style scoped lang="sass">
.world-canvas
  image-rendering: pixelated

.world-text, .world-text :deep(*)
  font-family: 'Courier New', ui-monospace, monospace
  font-weight: 700
  font-size: clamp(0.8rem, 2.4vmin, 1.05rem)
  color: #f2f2ee
  text-shadow: 1px 1px 0 #000, -1px 1px 0 #000, 1px -1px 0 #000, -1px -1px 0 #000

.dream-crosshair
  width: 14px
  height: 14px
  opacity: 0.8
  border: 2px solid transparent
  &::before, &::after
    content: ''
    position: absolute
    background: #e8e8e8
  &::before
    left: 50%
    top: 0
    width: 2px
    height: 100%
    margin-left: -1px
  &::after
    top: 50%
    left: 0
    height: 2px
    width: 100%
    margin-top: -1px

.world-bubble
  font-family: 'Courier New', ui-monospace, monospace
  font-weight: 700
  font-size: 0.8rem
  color: #1a1a22
  background: #f4f1e4
  border: 2px solid #1a1a22
  border-radius: 0.4rem
  padding: 0.2rem 0.6rem

.world-focus-name
  font-family: 'Courier New', ui-monospace, monospace
  font-weight: 700
  font-size: 0.85rem
  color: #f2f2ee
  text-shadow: 1px 1px 0 #000, -1px -1px 0 #000
  white-space: nowrap

.world-focus-prompt
  font-family: 'Courier New', ui-monospace, monospace
  font-weight: 700
  font-size: 0.72rem
  color: #e8b23a
  text-shadow: 1px 1px 0 #000

.world-bar
  width: 8rem
  height: 0.55rem
  background: rgba(0, 0, 0, 0.55)
  border: 1px solid rgba(255, 255, 255, 0.3)
  border-radius: 0.2rem
  overflow: hidden

.world-bar-fill
  height: 100%
  transition: width 0.2s ease
.world-bar-hp
  background: linear-gradient(90deg, #b02a2a, #e85a5a)
.world-bar-mana
  background: linear-gradient(90deg, #2a4fb0, #5a8ae8)

.torch-glow
  background: radial-gradient(ellipse 55% 55% at 50% 58%, rgba(255, 170, 70, 0.55) 0%, rgba(255, 140, 50, 0.22) 35%, transparent 68%)
  mix-blend-mode: screen

.hotbar-slot
  position: relative
  width: 2.6rem
  height: 2.6rem
  border-radius: 0.35rem
  background: rgba(12, 10, 18, 0.72)
  border: 1px solid rgba(232, 178, 58, 0.4)
  display: flex
  align-items: center
  justify-content: center
.hotbar-empty
  opacity: 0.4
.hotbar-key
  position: absolute
  top: -0.05rem
  left: 0.15rem
  font-family: 'Courier New', ui-monospace, monospace
  font-weight: 700
  font-size: 0.55rem
  color: #e8b23a
  text-shadow: 1px 1px 0 #000
.hotbar-icon
  width: 74%
  height: 74%
  image-rendering: pixelated
.hotbar-count
  position: absolute
  bottom: 0
  right: 0.2rem
  font-family: 'Courier New', ui-monospace, monospace
  font-weight: 700
  font-size: 0.6rem
  color: #fff
  text-shadow: 1px 1px 0 #000

.world-interact
  width: 3.2rem
  height: 3.2rem
  border-radius: 9999px
  background: rgba(232, 178, 58, 0.85)
  border: 2px solid #fff
  color: #0a0a10
  font-family: 'Courier New', ui-monospace, monospace
  font-weight: 700
  font-size: 1.1rem

.dream-fade-enter-active, .dream-fade-leave-active
  transition: opacity 0.3s ease
.dream-fade-enter-from, .dream-fade-leave-to
  opacity: 0

.poi-modal
  width: 100%
  max-width: 22rem
  background: linear-gradient(180deg, rgba(18, 15, 24, 0.98), rgba(8, 8, 14, 0.99))
  border: 2px solid rgba(232, 178, 58, 0.45)
  border-radius: 0.7rem
  box-shadow: 0 14px 50px rgba(0, 0, 0, 0.8)
.poi-title
  font-family: 'Courier New', ui-monospace, monospace
  font-weight: 700
  color: #e8b23a
  font-size: 1rem
  text-align: center
  text-shadow: 1px 1px 0 #000
.poi-field
  font-family: 'Courier New', ui-monospace, monospace
  font-weight: 700
  font-size: 0.9rem
  color: #f2f2ee
  background: rgba(40, 34, 26, 0.9)
  border: 1px solid rgba(232, 178, 58, 0.5)
  border-radius: 0.35rem
  padding: 0.5rem 0.7rem
  outline: none
  &:focus
    border-color: #e8b23a
.poi-btn
  font-family: 'Courier New', ui-monospace, monospace
  font-weight: 700
  font-size: 0.85rem
  color: #e8e2d0
  background: rgba(50, 40, 24, 0.85)
  border: 1px solid rgba(232, 178, 58, 0.4)
  border-radius: 0.35rem
  padding: 0.5rem 0.7rem
  cursor: pointer
  &:hover
    background: rgba(80, 64, 36, 0.9)
    border-color: #e8b23a
</style>
