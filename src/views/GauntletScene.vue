<script setup lang="ts">
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { DreamEngine } from '@/dream/engine'
import {
  buildGauntletWorld,
  type GauntletWorld,
  GAUNTLET_STATIONS,
  GAUNTLET_PROPS,
  GAUNTLET_SHOWCASE,
  GAUNTLET_MONSTERS,
  DOOR_PEN_COLLIDER,
  stationX
} from '@/dream/gauntletWorld'
import { debugMode, showColliders, installCheatListener } from '@/game/systems/debug'
import { editorMode, installEditorListener, bindEditor, placeSelected, clearEditor, tickEditorPreview, rotatePreview, restorePlacements, setDoorTexts, setStationText, placedProps, removePlaced } from '@/game/systems/levelEditor'
import LevelEditorPanel from '@/components/game/LevelEditorPanel.vue'
import { validateWorld, makeColliderOverlay } from '@/dream/validateWorld'
import { defineMobsi, tryOpenMobsi, unlockMobsi, mobsiState } from '@/game/systems/mobsi'
import LockpickPanel from '@/components/game/LockpickPanel.vue'
import ContainerPanel from '@/components/game/ContainerPanel.vue'
import * as THREE from 'three'
import { cutoutMaterial } from '@/dream/textures'
import { tickFires, clearFires } from '@/dream/fireMesh'
import { setSkyTime } from '@/dream/worldKit'
import { createPlayerCombat, type PlayerCombat, type ProjectileSpawn } from '@/game/usePlayerCombat'
import { registerTarget, getTarget, allTargets, applyHit, reviveTarget, combatVersion, clearTargets, resistOf, type TargetState, type HitOutcome } from '@/game/combat/targets'
import type { DamageType } from '@/game/defs/ItemDef'
import { spellDef, SPELLS } from '@/game/data/spells'
import { buildSpellMesh, orientSpell } from '@/dream/spellVfx'
import { rangedDamage, spellDamage, piercedResist } from '@/game/systems/combat'
import { grantXp } from '@/game/systems/progression'
import { tiledMaterial } from '@/dream/textures'
import { buildChest3D } from '@/dream/chestMesh'
import { registerDialogue, startDialogue, dialogueActive, clearDialogues } from '@/game/systems/dialogue'
import { GAUNTLET_DIALOGUES } from '@/game/data/dialogues'
// REALISTIC-NPC EXPERIMENT — one import; remove with src/dream/realman/
import { spawnRealMan, type RealManInstance } from '@/dream/realman'
import { emitBark, tickBarks, activeBarks, clearBarks } from '@/game/systems/barks'
import { startTrade, tradeActive, closeTrade, restockMerchant } from '@/game/systems/trade'
import { Waynet } from '@/game/ai/waynet'
import { NpcAgent } from '@/game/ai/agent'
import { getAiState, setStatesWaynet, ZS_Warn } from '@/game/ai/states'
import { agentManager } from '@/game/ai/manager'
import { AgentSpriteSet } from '@/game/ai/agentSprites'
import { fightManager, TACTICS } from '@/game/ai/fightManager'
import { spawnSummonAlly, type SummonedAlly } from '@/game/ai/summonAlly'
import { separateBodies } from '@/game/ai/separation'
import {
  witnesses,
  reportCrime,
  payFine,
  factionFine,
  isFactionHostile
} from '@/game/systems/crime'
import { sleepUntil } from '@/game/systems/crafting'
import { useHotbarSlot, hotbarItem, hotbarCount } from '@/game/systems/hotbar'
import { quickSave, quickLoad } from '@/game/systems/persistence'
import { actionForEvent, bindToken, keybinds } from '@/game/systems/keybinds'
import SettingsMenu from '@/components/game/SettingsMenu.vue'
import type { StationKind } from '@/game/data/recipes'
import {
  startQuest,
  addQuestEntry,
  setQuestState,
  questState,
  hasQuest,
  activeQuests
} from '@/game/systems/quests'
import { advanceChapter, chapter, chapterCard, dismissChapterCard } from '@/game/systems/chapter'
import TrainerPanel from '@/components/game/TrainerPanel.vue'
import { GAUNTLET_TRAINERS, type TrainerInfo } from '@/game/data/trainers'
import CharacterSheet from '@/components/game/CharacterSheet.vue'
import DialogueBox from '@/components/game/DialogueBox.vue'
import DamageNumbers from '@/components/game/DamageNumbers.vue'
import { showHitAt, setSelfAnchor } from '@/game/systems/damageNumbers'
import TradePanel from '@/components/game/TradePanel.vue'
import CraftPanel from '@/components/game/CraftPanel.vue'
import SpellCraftPanel from '@/components/game/SpellCraftPanel.vue'
import { spellcraftEnabled } from '@/game/systems/spellcraft'
import SleepOverlay from '@/components/game/SleepOverlay.vue'
import JournalPanel from '@/components/game/JournalPanel.vue'
import { combatRuleset } from '@/game/systems/combat'
import { fistDamage } from '@/game/systems/combat'
import { effectiveStat } from '@/game/systems/equipment'
import { prependBaseUrl } from '@/utils/function'
import { detailAssetSuffix } from '@/use/useDetailLevel'
import {
  registerInteractable,
  clearInteractables,
  unregisterInteractable,
  getInteractable,
  type Interactable
} from '@/game/interactables'
import { tickClock, setClock, clockDay, clockHour, clockMinute, clockSpeed } from '@/game/clock'
import { playerStats, setAttribute, addAttribute, setSkill, type SkillId } from '@/game/stats'
import { deepestFloor } from '@/game/systems/dungeonProgress'
import { runWorldStartup } from '@/game/systems/worldStartup'
import { endWorldTransition } from '@/use/useWorldTransition'
import { gameEvents } from '@/game/events'
import { spawnWorldItem } from '@/game/worldItems'
import { itemDef } from '@/game/data/items'
import { addItem, goldCount, countOf } from '@/game/systems/inventory'
import { isGamePaused } from '@/use/useGamePause'
import { detailLevel, setDetailLevel, DETAIL_LEVELS } from '@/use/useDetailLevel'
import { isDebug } from '@/use/useMatch'
import { mobileCheck } from '@/utils/function'
import useSounds from '@/use/useSound'
import { lootToast } from '@/use/useLootToasts'
import TouchControls from '@/components/game/TouchControls.vue'
import MinigameHost from '@/components/game/MinigameHost.vue'
import { minigamesEnabled, openPicker, minigameActive } from '@/game/systems/minigames'
import { ARCADE_PROPS } from '@/dream/g2props/arcade'
import InventoryPanel from '@/components/game/InventoryPanel.vue'
import FMuteButton from '@/components/atoms/FMuteButton.vue'

/**
 * The Feature Gauntlet — permanent test scene for the Gothic 2 mechanics
 * reimplementation (gothic2-implementation-plan.md). Debug/dev only.
 * Station props and debug copy are tester-facing (not shipped to players),
 * so they stay English; shared ACTION VERBS route through i18n because the
 * real game reuses them.
 */

const { t } = useI18n()
const router = useRouter()
const { playSound } = useSounds()

const canvasRef = ref<HTMLCanvasElement | null>(null)
let engine: DreamEngine | null = null
const isTouch = mobileCheck() || (typeof window !== 'undefined' && 'ontouchstart' in window)

// ─── HUD state ──────────────────────────────────────────────────────────────
const focus = ref<{ name: string; prompt: string | null; actionable: boolean } | null>(null)
const focusDebugName = ref('')
const focusLabelEl = ref<HTMLElement | null>(null)
let cheatDispose: (() => void) | null = null
let editorDispose: (() => void) | null = null
let colliderOverlay: THREE.Group | null = null
watch(showColliders, (v) => { if (colliderOverlay) colliderOverlay.visible = v })
const showStats = ref(!isTouch)
const toasts = ref<Array<{ id: number; text: string }>>([])
let toastSeq = 0

const toast = (text: string): void => {
  const id = ++toastSeq
  toasts.value = [...toasts.value.slice(-3), { id, text }]
  window.setTimeout(() => {
    toasts.value = toasts.value.filter((tst) => tst.id !== id)
  }, 3200)
}

const clockText = computed(() => {
  const hh = String(clockHour.value).padStart(2, '0')
  const mm = String(clockMinute.value).padStart(2, '0')
  return `Day ${clockDay.value} · ${hh}:${mm}`
})

// ─── Station interactables (P0: signs + smoke-test props) ───────────────────
const lanternTaken = ref(false)

const registerStationInteractables = (world: GauntletWorld): void => {
  // ── the ARCADE MACHINE in the west nook (feature-flagged) ──
  if (minigamesEnabled) {
    const a = GAUNTLET_PROPS.arcade
    const cab = ARCADE_PROPS[0]!.build()
    cab.position.set(a.x, 0, a.z)
    cab.rotation.y = Math.PI / 2 // face +x, toward the doorway/player
    world.group.add(cab)
    world.colliders.push({ x0: a.x - 0.45, z0: a.z - 0.4, x1: a.x + 0.45, z1: a.z + 0.4 })
    registerInteractable({
      id: 'arcade', kind: 'mobsi', x: a.x + 0.8, z: a.z, labelY: 1.5, radius: 2.6,
      focusName: () => t('dream.minigames.title'),
      // the gauntlet HUD prepends "[E] " to the prompt (see template) — every other
      // gauntlet interactable's prompt omits it; this one wrongly included it → "[E] [E]"
      prompt: () => t('dream.minigames.play'),
      onInteract: () => { if (document.pointerLockElement) document.exitPointerLock(); openPicker() }
    })
  }
  for (const st of GAUNTLET_STATIONS) {
    registerInteractable({
      id: `sign-${st.n}`,
      kind: 'sign',
      x: stationX(st.n),
      z: -7.6,
      labelY: 1.8,
      radius: 3,
      focusName: () => `Station ${st.n}`,
      prompt: () => t('dream.actions.read'),
      onInteract: () => toast(`Station ${st.n} — ${st.title}`)
    })
  }
  // Gothic-2 prop showcase — a focus label naming each object + its usage;
  // every 'mob' (interactive) prop actually DOES something on [E]
  const CRAFT_KIND: Record<string, StationKind> = {
    forge: 'forge', smelter: 'forge', anvil: 'anvil', workbench: 'anvil',
    grindstone: 'grindstone', cauldron: 'cauldron', fireplace: 'cauldron'
  }
  const unlock = (): void => { if (document.pointerLockElement) document.exitPointerLock() }
  for (const s of GAUNTLET_SHOWCASE) {
    const kind = CRAFT_KIND[s.id]
    let onInteract: (() => void) | undefined
    if (s.kind === 'mob') {
      if (kind) onInteract = () => { craftStation.value = kind; craftStationName.value = s.name; showCraft.value = true; unlock() }
      else if (s.id === 'bed') onInteract = () => { showSleep.value = true; unlock() }
      else if (s.id === 'ladder') onInteract = undefined // climbed, not [E]-used
      else onInteract = () => toast(`${s.name}: ${s.usage}`)
    }
    registerInteractable({
      id: s.id,
      kind: s.kind === 'mob' ? 'mobsi' : 'prop',
      x: s.x,
      z: s.z,
      labelY: 1.2,
      radius: Math.max(2.4, s.footprint + 1.8),
      focusName: () => s.name,
      prompt: () => s.usage,
      onInteract
    })
  }
  registerInteractable({
    id: 'lantern',
    kind: 'item',
    x: GAUNTLET_PROPS.lantern.x,
    z: GAUNTLET_PROPS.lantern.z,
    labelY: 0.85,
    focusName: () => 'Old Lantern',
    prompt: () => t('dream.actions.pickUp'),
    enabled: () => !lanternTaken.value,
    onInteract: () => {
      lanternTaken.value = true
      const mesh = world.props.get('lantern')
      if (mesh) mesh.visible = false
      unregisterInteractable('lantern')
      playSound('level-up', 0.06)
      toast('Picked up: Old Lantern (inventory arrives in P1)')
    }
  })
  registerInteractable({
    id: 'crate',
    kind: 'mobsi',
    x: GAUNTLET_PROPS.crate.x,
    z: GAUNTLET_PROPS.crate.z,
    labelY: 1.3,
    focusName: () => 'Crate',
    prompt: () => t('dream.actions.open'),
    onInteract: () => toast('Locked tight. Containers arrive in P2.')
  })
  registerInteractable({
    id: 'npc-station0',
    kind: 'npc',
    x: GAUNTLET_PROPS.npc.x,
    z: GAUNTLET_PROPS.npc.z,
    labelY: 1.85,
    radius: 2.5,
    focusName: () => 'Sleepy Stranger',
    prompt: () => t('dream.actions.talk'),
    onInteract: () => toast('“Zzz… ask me again once dialogues exist (P6).”')
  })
}

// ─── Station 1: item tables, ground items, armor stand, gold pile ───────────
const itemName = (id: string, count = 1): string => {
  const def = itemDef(id)
  const name = def ? t(`dream.items.${def.nameKey}`) : id
  return count > 1 ? `${name} (${count})` : name
}

const spawnStationItem = (id: string, x: number, z: number, opts: { count?: number; y?: number } = {}): void => {
  if (!engine) return
  spawnWorldItem(engine, id, x, z, {
    count: opts.count,
    y: opts.y,
    label: () => itemName(id, opts.count ?? 1),
    prompt: () => t('dream.actions.pickUp'),
    onPickedUp: (pickedId, count) => {
      playSound('level-up', 0.05)
      lootToast(`+ ${itemName(pickedId, count)}`)
    }
  })
}

const spawnStation1Items = (): void => {
  const { table1, table2, armorStand, goldPile } = GAUNTLET_PROPS
  // table 1 — weapons
  const t1: Array<[string, number, number]> = [
    ['itmw_dagger', -0.8, -0.25], ['itmw_swordShort', 0, -0.25], ['itmw_swordWar', 0.8, -0.25],
    ['itmw_axeBattle', -0.8, 0.25], ['itrw_bowShort', 0, 0.25], ['itrw_crossbowLight', 0.8, 0.25]
  ]
  for (const [id, dx, dz] of t1) spawnStationItem(id, table1.x + dx, table1.z + dz, { y: table1.h })
  // table 2 — potions, magic, runes
  const t2: Array<[string, number, number, number?]> = [
    ['itpo_potionHp', -0.8, -0.25, 3], ['itpo_potionMana', 0, -0.25, 3], ['itpo_elixirStr', 0.8, -0.25],
    ['itri_ringStr', -0.8, 0.25], ['itri_ringDex', -0.27, 0.25], ['itam_amuletMana', 0.27, 0.25], ['itru_runeFire', 0.8, 0.25]
  ]
  for (const [id, dx, dz, count] of t2) spawnStationItem(id, table2.x + dx, table2.z + dz, { y: table2.h, count })
  // armor stand
  spawnStationItem('itar_armorLeather', armorStand.x - 0.3, armorStand.z, { y: 0.75 })
  spawnStationItem('itar_armorGuard', armorStand.x + 0.35, armorStand.z, { y: 0.75 })
  // ground row — food, docs, misc, ammo
  const ground: Array<[string, number, number, number?]> = [
    ['itfo_apple', stationX(1) - 2.6, -7.6, 2], ['itfo_bread', stationX(1) - 2.0, -7.9], ['itfo_meat', stationX(1) - 1.4, -7.6],
    ['itmu_arrow', stationX(1) - 0.6, -7.9, 20], ['itmu_bolt', stationX(1) - 0.1, -7.6, 20],
    ['itwr_map', stationX(1) + 0.6, -7.9], ['itwr_tabletDex', stationX(1) + 1.2, -7.6],
    ['itmi_keyRusty', stationX(1) + 1.8, -7.9], ['itmi_lockpick', stationX(1) + 2.4, -7.6, 3],
    ['itsc_scrollFire', stationX(1) + 3.0, -7.9, 2], ['itmi_torch', stationX(1) + 3.6, -7.6]
  ]
  for (const [id, x, z, count] of ground) spawnStationItem(id, x, z, { count })
  spawnStationItem('itmi_gold', goldPile.x, goldPile.z, { count: 100 })
}

// ─── Station 2: chests, lockpicking, locked door (P2) ────────────────────────
const showLockpick = ref(false)
const lockpickSequence = ref('')
const lockpickTarget = ref<string | null>(null)
const showContainer = ref(false)
const containerTarget = ref<string | null>(null)

// tiny rAF rotation tweener — independent of the sim loop so lids/doors
// still animate while a panel has the world paused
const animateRot = (obj: { rotation: Record<'x' | 'y' | 'z', number> }, axis: 'x' | 'y' | 'z', target: number, speed = 7): void => {
  let last = performance.now()
  const step = (now: number): void => {
    const dt = Math.min((now - last) / 1000, 0.05)
    last = now
    const cur = obj.rotation[axis]
    const next = cur + Math.sign(target - cur) * Math.min(Math.abs(target - cur), speed * dt)
    obj.rotation[axis] = next
    if (Math.abs(next - target) > 0.001) requestAnimationFrame(step)
    else obj.rotation[axis] = target
  }
  requestAnimationFrame(step)
}

/** Locked feedback: G2's T_S0_TRY wiggle. */
const wiggle = (obj: { rotation: Record<'x' | 'y' | 'z', number> } | undefined, axis: 'x' | 'y' | 'z'): void => {
  if (!obj) return
  animateRot(obj, axis, 0.09, 3)
  window.setTimeout(() => animateRot(obj, axis, 0, 3), 180)
}

const CHEST_LIDS: Record<string, string> = {
  'chest-open': 'lid-chest-open',
  'chest-pick': 'lid-chest-pick',
  'chest-key': 'lid-chest-key'
}
const LID_OPEN_ROT = -1.85
const DOOR_OPEN_ROT = -1.9

const setDoorCollider = (world: GauntletWorld, closed: boolean): void => {
  const idx = world.colliders.indexOf(DOOR_PEN_COLLIDER)
  if (closed && idx < 0) world.colliders.push(DOOR_PEN_COLLIDER)
  if (!closed && idx >= 0) world.colliders.splice(idx, 1)
}

const openChestVisual = (world: GauntletWorld, id: string, instant = false): void => {
  const lid = world.props.get(`lid-${id}`)
  if (!lid) return
  if (instant) lid.rotation.x = LID_OPEN_ROT
  else { animateRot(lid, 'x', LID_OPEN_ROT); playSound('level-up', 0.04, 1.2) }
}

const setupStation2 = (world: GauntletWorld): void => {
  defineMobsi({ id: 'chest-open', kind: 'chest', loot: [{ id: 'itmi_gold', count: 50 }, { id: 'itfo_apple', count: 2 }] })
  defineMobsi({ id: 'chest-pick', kind: 'chest', lock: { sequence: 'LRRL' }, loot: [{ id: 'itmw_swordShort', count: 1 }, { id: 'itpo_potionHp', count: 2 }] })
  defineMobsi({ id: 'chest-key', kind: 'chest', lock: { keyId: 'itmi_keyRusty' }, loot: [{ id: 'itri_ringDex', count: 1 }, { id: 'itmi_gold', count: 120 }] })
  defineMobsi({ id: 'door-pen', kind: 'door', lock: { keyId: 'itmi_keyRusty' } })

  // restore persisted visual states
  for (const id of Object.keys(CHEST_LIDS)) {
    if (mobsiState(id)?.open) openChestVisual(world, id, true)
  }
  const door = world.props.get('door-pen')
  const doorOpen = mobsiState('door-pen')?.open === true
  if (door && doorOpen) door.rotation.y = DOOR_OPEN_ROT
  setDoorCollider(world, !doorOpen)

  const interactChest = (id: string): void => {
    const st = mobsiState(id)
    if (st?.open) {
      containerTarget.value = id
      showContainer.value = true
      return
    }
    const res = tryOpenMobsi(id)
    if (res.kind === 'opened' || res.kind === 'unlockedWithKey') {
      if (res.kind === 'unlockedWithKey') toast(t('dream.mobsi.keyUsed'))
      openChestVisual(world, id)
      playSound('clash-1', 0.03, 0.8)
      containerTarget.value = id
      showContainer.value = true
    } else if (res.kind === 'lockedPickable') {
      if (countOf('itmi_lockpick') > 0) {
        lockpickTarget.value = id
        lockpickSequence.value = 'LRRL'
        showLockpick.value = true
      } else {
        toast(t('dream.mobsi.noLockpicks'))
        wiggle(world.props.get(CHEST_LIDS[id] ?? ''), 'x')
      }
    } else if (res.kind === 'lockedNeedsKey') {
      toast(t('dream.mobsi.needKey'))
      wiggle(world.props.get(CHEST_LIDS[id] ?? ''), 'x')
    }
  }

  for (const [id, pos] of [
    ['chest-open', GAUNTLET_PROPS.chestOpen],
    ['chest-pick', GAUNTLET_PROPS.chestPick],
    ['chest-key', GAUNTLET_PROPS.chestKey]
  ] as const) {
    registerInteractable({
      id: `mobsi-${id}`,
      kind: 'mobsi',
      x: pos.x,
      z: pos.z,
      labelY: 1.1,
      focusName: () => t('dream.mobsi.chest'),
      prompt: () => {
        const st = mobsiState(id)
        return !st?.unlocked && id === 'chest-pick'
          ? t('dream.actions.pickLock')
          : t('dream.actions.open')
      },
      onInteract: () => interactChest(id)
    })
  }

  registerInteractable({
    id: 'mobsi-door-pen',
    kind: 'mobsi',
    x: GAUNTLET_PROPS.doorPen.x,
    z: GAUNTLET_PROPS.doorPen.z + 1.6,
    labelY: 2.0,
    radius: 2.4,
    focusName: () => t('dream.mobsi.door'),
    prompt: () => t('dream.actions.open'),
    onInteract: () => {
      const res = tryOpenMobsi('door-pen')
      const door = world.props.get('door-pen')
      if (res.kind === 'opened' || res.kind === 'unlockedWithKey') {
        if (res.kind === 'unlockedWithKey') toast(t('dream.mobsi.keyUsed'))
        if (door) animateRot(door, 'y', DOOR_OPEN_ROT)
        setDoorCollider(world, false)
        playSound('clash-1', 0.03, 0.7)
      } else if (res.kind === 'closed') {
        if (door) animateRot(door, 'y', 0)
        setDoorCollider(world, true)
      } else {
        toast(t('dream.mobsi.needKey'))
        wiggle(door, 'y')
      }
    }
  })

  // pickup props: lockpicks, the rusty key, and the pen's prize
  spawnStationItem('itmi_lockpick', GAUNTLET_PROPS.lockpickPile.x, GAUNTLET_PROPS.lockpickPile.z, { count: 5 })
  spawnStationItem('itmi_keyRusty', GAUNTLET_PROPS.keySpot.x, GAUNTLET_PROPS.keySpot.z)
  spawnStationItem('itwr_tabletDex', GAUNTLET_PROPS.doorPen.x, GAUNTLET_PROPS.doorPen.z - 0.4)
}

const onLockpickUnlocked = (): void => {
  showLockpick.value = false
  const id = lockpickTarget.value
  if (!id || !engine) return
  unlockMobsi(id)
  toast(t('dream.mobsi.unlockedToast'))
  const world = engine.getWorld() as GauntletWorld
  openChestVisual(world, id)
  containerTarget.value = id
  showContainer.value = true
}

// ─── Station 3: melee combat (P3) ────────────────────────────────────────────
// NOTE: `ref()` deep-unwraps the combat instance's nested refs, so the
// accesses below read plain values, not Refs.
const combatRef = ref<PlayerCombat | null>(null)
let combat: PlayerCombat | null = null // non-reactive alias for tick handlers
const weaponDrawn = computed(() => combatRef.value?.weaponDrawn ?? false)
const weaponMode = computed(() => combatRef.value?.mode ?? 'none')
const blocking = computed(() => combatRef.value?.blocking ?? false)
const swingTick = computed(() => combatRef.value?.swingTick ?? 0)
// show + swing the sword on the third-person avatar too
watch(weaponDrawn, (v) => { engine?.setArmed(v); if (v) engine?.setAvatarWeapon(combatRef.value?.weaponIcon ?? null, weaponMode.value) })
watch([weaponMode, () => combatRef.value?.weaponIcon ?? null], ([mode, icon]) => engine?.setAvatarWeapon(icon as string | null, mode))
watch(swingTick, (v, o) => { if (v !== o) { if (weaponMode.value === 'ranged') engine?.drawBow(); else engine?.swingWeapon() } })
const weaponOverlaySrc = computed(() => {
  const icon = combatRef.value?.weaponIcon
  return icon ? prependBaseUrl(`/images/dream/item-${icon}${detailAssetSuffix.value}.png`) : null
})

const focusedTargetId = ref<string | null>(null)
const enemyBar = computed(() => {
  void combatVersion.value // reactivity hook: re-read on combat mutations
  const id = focusedTargetId.value
  const target = id ? getTarget(id) : undefined
  if (!target || target.state === 'dead') return null
  return { hp: target.hp, hpMax: target.hpMax, ko: target.state === 'ko' }
})
const playerHpPct = computed(() => {
  const max = playerStats.value.hpMax
  return max > 0 ? Math.round((playerStats.value.hp / max) * 100) : 0
})
const playerManaPct = computed(() => {
  const max = effectiveStat('manaMax')
  return max > 0 ? Math.round((Math.min(playerStats.value.mana, max) / max) * 100) : 0
})
const combatMode = computed(() => combatRef.value?.mode ?? 'none')
const showSettings = ref(false)
const onExitGame = (): void => { showSettings.value = false; void router.replace('/') }

// ── torch + day/night (visual overlays over the unlit scene) ──
const torchDrawn = ref(false)
/** 0 = full daylight … 1 = deep night, smoothly ramped over dawn/dusk. */
const darkness = computed(() => {
  const tHr = clockHour.value + clockMinute.value / 60
  if (tHr >= 7 && tHr <= 18) return 0
  if (tHr > 18 && tHr < 21) return (tHr - 18) / 3 // dusk 18→21
  if (tHr >= 21 || tHr < 5) return 1 // night
  return 1 - (tHr - 5) / 2 // dawn 5→7
})
/** Night darkening overlay (multiply-blended blue). */
const nightStyle = computed(() => ({
  opacity: String(darkness.value * 0.42),
  background: 'linear-gradient(180deg, #0a1430 0%, #101a38 60%, #14203f 100%)'
}))
const torchGlowStyle = computed(() => ({
  opacity: torchDrawn.value ? String(0.35 + darkness.value * 0.5) : '0'
}))

const charging = computed(() => combatRef.value?.charging ?? false)
/** CSS colour of the currently-selected spell (drives the charge/cast VFX). */
const chargeColor = computed(() => {
  const id = combatRef.value?.selectedSpellId
  const spell = id ? spellDef(id) : null
  return spell ? '#' + spell.color.toString(16).padStart(6, '0') : '#88bbff'
})
/** Bumped each time a spell is actually released, to retrigger the cast flash. */
const castFlashTick = ref(0)
const modeIndicator = computed(() => {
  const c = combatRef.value
  if (!c) return null
  if (c.mode === 'ranged') return `🏹 ${c.ammoCount}`
  if (c.mode === 'magic' && c.selectedSpellId) {
    const spell = spellDef(c.selectedSpellId)
    return spell ? `✨ ${t(`dream.spells.${spell.nameKey}`)} (${spell.manaCost})` : null
  }
  return null
})

interface SparringState { timer: number }
const sparring: SparringState = { timer: 0 }
const targetMeshes = new Map<string, THREE.Mesh>()

const spawnCombatSprite = (world: GauntletWorld, id: string, texture: string, x: number, z: number, w: number, h: number): THREE.Mesh => {
  const geo = new THREE.PlaneGeometry(w, h)
  geo.translate(0, h / 2, 0)
  const mesh = new THREE.Mesh(geo, cutoutMaterial(texture, { doubleSide: true }))
  mesh.position.set(x, 0, z)
  world.group.add(mesh)
  world.billboards.push(mesh)
  targetMeshes.set(id, mesh)
  trackTargetAnim(id, x, z)
  return mesh
}

// per-target transient combat animation (hit flash + knockback jolt, block
// pose, idle bob) keyed by target id; the base pose comes from the state.
interface TargetAnim {
  baseX: number
  baseZ: number
  bob: number // idle phase
  flash: number // 0..1 red hit-flash, decays
  block: number // 0..1 blue block-flash, decays
  jolt: number // knockback offset magnitude, decays
  joltDx: number
  joltDz: number
  state: TargetState
}
const targetAnims = new Map<string, TargetAnim>()

const baseColorFor = (state: TargetState): number =>
  state === 'ko' ? 0x9a9a9a : state === 'dead' ? 0x555555 : 0xffffff

const applyTargetVisual = (id: string, state: TargetState): void => {
  const mesh = targetMeshes.get(id)
  if (!mesh) return
  const mat = mesh.material as { color?: { set: (c: number) => void } }
  mat.color?.set(baseColorFor(state))
  mesh.rotation.z = state === 'dead' ? 1.35 : 0
  const anim = targetAnims.get(id)
  if (anim) anim.state = state
}

/** Register a target's mesh for combat reactions (idle bob + flashes). */
const trackTargetAnim = (id: string, x: number, z: number): void => {
  targetAnims.set(id, {
    baseX: x, baseZ: z, bob: Math.random() * 6, flash: 0, block: 0, jolt: 0, joltDx: 0, joltDz: 0, state: 'alive'
  })
}

/** React to a resolved hit on a specific target (melee or projectile). */
// FLOATING DAMAGE NUMBER — project a world impact point to screen (white normal /
// orange crit); a melee hit resolves the target's position from its id.
const floatDmg = (x: number, y: number, z: number, value: number, crit: boolean): void => {
  if (!engine || value <= 0) return
  const p = engine.projectToScreen(x, y, z)
  if (p.visible) showHitAt(p.xPct, p.yPct, value, crit)
}
const floatDmgAt = (targetId: string, value: number, crit: boolean): void => {
  const tg = getTarget(targetId)
  if (!tg) return
  const it = getInteractable(`mob-${targetId}`)
  floatDmg(tg.x, (it?.labelY ?? 1.6) * 0.8, tg.z, value, crit)
}

const reactTarget = (id: string, outcome: HitOutcome): void => {
  // striking a bestiary display wakes it into a real fight (test its combat)
  if (bestiaryIds.has(id) && outcome !== 'ignored') engageBestiary(id)
  // arena fighters / monsters use the agent-sprite system, not targetMeshes
  if (agentSprites?.has(id)) {
    if (outcome === 'parried') agentSprites.react(id, 'block')
    else if (outcome !== 'ignored') agentSprites.react(id, 'hit')
    return
  }
  const anim = targetAnims.get(id)
  if (!anim || !engine) return
  if (outcome === 'parried') {
    anim.block = 1
    return
  }
  if (outcome === 'ignored') return
  anim.flash = 1
  // knock back away from the player
  const dx = anim.baseX - engine.player.x
  const dz = anim.baseZ - engine.player.z
  const d = Math.hypot(dx, dz) || 1
  anim.joltDx = dx / d
  anim.joltDz = dz / d
  anim.jolt = outcome === 'dead' || outcome === 'ko' ? 0.35 : 0.2
}

const _tmpCol = new THREE.Color()
const tickTargetSprites = (dt: number): void => {
  for (const [id, anim] of targetAnims) {
    const mesh = targetMeshes.get(id)
    if (!mesh) continue
    anim.bob += dt
    // decays
    anim.flash = Math.max(0, anim.flash - dt * 5)
    anim.block = Math.max(0, anim.block - dt * 4)
    anim.jolt = Math.max(0, anim.jolt - dt * 1.6)
    // position: base + knockback jolt + subtle idle sway (alive only)
    const sway = anim.state === 'alive' ? Math.sin(anim.bob * 1.8) * 0.02 : 0
    mesh.position.x = anim.baseX + anim.joltDx * anim.jolt + sway
    mesh.position.z = anim.baseZ + anim.joltDz * anim.jolt
    // vertical hop on idle (alive) + a downward dip on hit
    const idleHop = anim.state === 'alive' ? Math.abs(Math.sin(anim.bob * 1.8)) * 0.03 : 0
    mesh.position.y = idleHop - anim.flash * 0.05
    // colour: base, tinted red on hit-flash / blue on block
    const mat = mesh.material as THREE.MeshBasicMaterial
    if (mat.color) {
      _tmpCol.set(baseColorFor(anim.state))
      if (anim.flash > 0) _tmpCol.lerp(new THREE.Color(0xff4030), anim.flash * 0.8)
      else if (anim.block > 0) _tmpCol.lerp(new THREE.Color(0x60a0ff), anim.block * 0.7)
      mat.color.copy(_tmpCol)
    }
    // block pose: brief lean back; hit: recoil scale punch
    if (anim.state !== 'dead') {
      mesh.rotation.z = anim.block * -0.25
      const punch = 1 + anim.flash * 0.12
      mesh.scale.set(punch, 1 + anim.flash * 0.06, punch)
    }
  }
}

const setupStation3 = (world: GauntletWorld): void => {
  const x3 = stationX(3)
  const dummies: Array<[string, number, number]> = [
    ['dummy-0', x3 - 2.2, 0], ['dummy-20', x3, 20], ['dummy-40', x3 + 2.2, 40]
  ]
  for (const [id, dx, armor] of dummies) {
    spawnCombatSprite(world, id, 'dummy', dx, -4.6, 1.0, 1.55)
    registerTarget({
      id, x: dx, z: -4.6, hpMax: 80, hp: 80, armor, state: 'alive',
      onStateChange: (state) => applyTargetVisual(id, state)
    })
    registerInteractable({
      id, kind: 'npc', x: dx, z: -4.6, labelY: 1.75, radius: 3.2,
      focusName: () => `Training Dummy (${armor} armor)`,
      enabled: () => getTarget(id)?.state !== 'dead'
    })
  }
  // sparring partner: parries half the hits, fights back, KOs before dying
  spawnCombatSprite(world, 'sparring', 'npc', x3, -8.2, 0.95, 1.55)
  registerTarget({
    id: 'sparring', x: x3, z: -8.2, hpMax: 60, hp: 60, armor: 5,
    isHuman: true, parryChance: 0.5, state: 'alive',
    onStateChange: (state) => applyTargetVisual('sparring', state)
  })
  registerInteractable({
    id: 'sparring', kind: 'npc', x: x3, z: -8.2, labelY: 1.75, radius: 3.2,
    focusName: () => 'Sparring Partner',
    enabled: () => getTarget('sparring')?.state !== 'dead'
  })
}

/** Sparring partner minimal AI (P9 replaces this with real fight tactics):
 *  within reach + alive → fist attack every 2.4 s. */
const station3Tick = (dt: number): void => {
  const engine0 = engine
  const partner = getTarget('sparring')
  if (!engine0 || !partner || partner.state !== 'alive' || !combat) return
  const dist = Math.hypot(partner.x - engine0.player.x, partner.z - engine0.player.z)
  if (dist > 2.2) {
    sparring.timer = 0
    return
  }
  sparring.timer += dt
  if (sparring.timer >= 2.4) {
    sparring.timer = 0
    const raw = fistDamage(25, 0).damage // partner STR 25; player armor applied inside
    combat.damagePlayer(raw)
  }
}

const onPlayerDeath = (): void => {
  toast(t('dream.combat.defeated'))
  setAttribute('hp', playerStats.value.hpMax)
  teleport(3)
}

// ─── Station 4: ranged & magic (P4) ─────────────────────────────────────────
interface Projectile {
  mesh: THREE.Mesh
  vx: number
  vy: number
  vz: number
  gravity: number
  life: number
  trackId?: string
  payload: ProjectileSpawn['payload']
}
const projectiles: Projectile[] = []

const buildProjectileMesh = (s: ProjectileSpawn): THREE.Object3D => {
  if (s.kind === 'arrow') {
    // an actual arrow: wooden shaft + steel head + fletching, laid along +Z
    // (local forward) so we can orient the whole group to the velocity
    const g = new THREE.Group()
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.014, 0.014, 0.72, 5),
      new THREE.MeshBasicMaterial({ color: 0x6b4a24, fog: false })
    )
    shaft.rotation.x = Math.PI / 2
    g.add(shaft)
    // head points along local -Z so Object3D.lookAt(travelTarget) aims it
    // forward along the flight path
    const head = new THREE.Mesh(
      new THREE.ConeGeometry(0.03, 0.1, 5),
      new THREE.MeshBasicMaterial({ color: 0xcfd4dc, fog: false })
    )
    head.rotation.x = -Math.PI / 2
    head.position.z = -0.4
    g.add(head)
    const fletch = new THREE.Mesh(
      new THREE.PlaneGeometry(0.11, 0.09),
      new THREE.MeshBasicMaterial({ color: 0xdadfe6, fog: false, side: THREE.DoubleSide })
    )
    fletch.position.z = 0.32
    g.add(fletch)
    const fletch2 = fletch.clone()
    fletch2.rotation.z = Math.PI / 2
    g.add(fletch2)
    return g
  }
  // spell: each spell gets its OWN distinct shape family (spellVfx) — no two alike
  if (s.payload.type === 'spell') return buildSpellMesh(s.payload.spellId)
  // fallback (non-arrow, non-spell): bright core + soft glow shell
  const g = new THREE.Group()
  const core = new THREE.Mesh(
    new THREE.SphereGeometry(0.13, 8, 8),
    new THREE.MeshBasicMaterial({ color: s.color, fog: false })
  )
  g.add(core)
  const glow = new THREE.Mesh(
    new THREE.SphereGeometry(0.26, 8, 8),
    new THREE.MeshBasicMaterial({ color: s.color, fog: false, transparent: true, opacity: 0.28, depthWrite: false })
  )
  g.add(glow)
  return g
}

const spawnProjectile = (s: ProjectileSpawn): void => {
  if (!engine) return
  if (s.kind === 'spell') castFlashTick.value++ // retrigger the cast-flash VFX
  const world = engine.getWorld() as GauntletWorld
  const mesh = buildProjectileMesh(s) as unknown as THREE.Mesh
  const p = engine.player
  mesh.position.set(p.x + s.dir.x * 0.5, p.y + 1.5, p.z + s.dir.z * 0.5)
  world.group.add(mesh)
  projectiles.push({
    mesh,
    vx: s.dir.x * s.speed,
    vy: s.dir.y * s.speed,
    vz: s.dir.z * s.speed,
    gravity: s.gravity,
    life: 3.5,
    trackId: s.trackTargetId,
    payload: s.payload
  })
}

/** QA counter: how many projectiles connected with a target (smoke tests
 *  measure accuracy spread with it). */
const projectileHits = ref(0)

const removeProjectile = (idx: number): void => {
  const pr = projectiles[idx]
  if (!pr || !engine) return
  ;(engine.getWorld() as GauntletWorld).group.remove(pr.mesh)
  // the mesh is a Group (arrow parts / spell core+glow) — dispose each child
  pr.mesh.traverse((o) => { if ((o as THREE.Mesh).geometry) (o as THREE.Mesh).geometry.dispose() })
  projectiles.splice(idx, 1)
}

// arrows that have hit and stuck into a surface, recoverable by the player
let stuckArrowSeq = 0
const stuckArrows = new Map<string, THREE.Object3D>()
/** Embed a spent arrow where it landed; 1/3 crack (worthless but the material
 *  reforges into fresh arrows). Both kinds are pickup-able (focus + E). */
const stickArrow = (mesh: THREE.Object3D, x: number, y: number, z: number): void => {
  if (!engine) return
  const world = engine.getWorld() as GauntletWorld
  const cracked = Math.random() < 1 / 3
  const id = `stuck-arrow-${stuckArrowSeq++}`
  mesh.position.set(x, Math.max(0.08, y), z)
  if (cracked) {
    mesh.rotation.z += 0.6 // snapped shaft lies askew
    mesh.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.MeshBasicMaterial | undefined
      if (m?.color) m.color.multiplyScalar(0.55)
    })
  }
  world.group.add(mesh)
  stuckArrows.set(id, mesh)
  const itemId = cracked ? 'itmi_crackedArrow' : 'itmu_arrow'
  registerInteractable({
    id, kind: 'item', x, z, labelY: Math.max(0.35, y), radius: 1.7,
    focusName: () => t(`dream.items.${itemId}`),
    prompt: () => t('dream.actions.pickUp'),
    onInteract: () => {
      addItem(itemId, 1)
      lootToast(`+1 ${t(`dream.items.${itemId}`)}`)
      world.group.remove(mesh)
      mesh.traverse((o) => { if ((o as THREE.Mesh).geometry) (o as THREE.Mesh).geometry.dispose() })
      unregisterInteractable(id)
      stuckArrows.delete(id)
    }
  })
}

const updateProjectiles = (dt: number): void => {
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const pr = projectiles[i]
    if (!pr) continue
    pr.life -= dt
    if (pr.life <= 0) {
      removeProjectile(i)
      continue
    }
    // spell homing (design doc: locked ranged spells track 100%)
    if (pr.trackId) {
      const target = getTarget(pr.trackId)
      if (target && target.state !== 'dead') {
        const speed = Math.hypot(pr.vx, pr.vy, pr.vz)
        const dx = target.x - pr.mesh.position.x
        const dy = 1.0 - pr.mesh.position.y
        const dz = target.z - pr.mesh.position.z
        const d = Math.hypot(dx, dy, dz) || 1
        const blend = Math.min(1, 6 * dt)
        pr.vx += (dx / d * speed - pr.vx) * blend
        pr.vy += (dy / d * speed - pr.vy) * blend
        pr.vz += (dz / d * speed - pr.vz) * blend
      }
    }
    pr.vy -= pr.gravity * dt
    pr.mesh.position.x += pr.vx * dt
    pr.mesh.position.y += pr.vy * dt
    pr.mesh.position.z += pr.vz * dt
    // arrows orient to their flight path; spells orient/tumble per their shape
    if (pr.payload.type === 'arrow') {
      pr.mesh.lookAt(pr.mesh.position.x + pr.vx, pr.mesh.position.y + pr.vy, pr.mesh.position.z + pr.vz)
    } else {
      orientSpell(pr.mesh, pr.vx, pr.vy, pr.vz, dt)
    }
    if (pr.mesh.position.y <= 0.03) {
      if (pr.payload.type === 'arrow') {
        projectiles.splice(i, 1) // keep the mesh — it sticks in the ground
        stickArrow(pr.mesh, pr.mesh.position.x, 0.1, pr.mesh.position.z)
      } else {
        removeProjectile(i)
      }
      continue
    }
    // impact check vs combat targets (torso sphere)
    for (const target of allTargets()) {
      if (target.state === 'dead') continue
      const dx = target.x - pr.mesh.position.x
      const dy = 0.9 - pr.mesh.position.y
      const dz = target.z - pr.mesh.position.z
      if (dx * dx + dy * dy + dz * dz > 0.42) continue
      let dmg = 0
      if (pr.payload.type === 'arrow') {
        dmg = rangedDamage(effectiveStat('dexterity'), pr.payload.weaponDamage, piercedResist(resistOf(target, 'pierce'), pr.payload.armorPierce)).damage
      } else {
        const spell = spellDef(pr.payload.spellId)
        if (spell) dmg = spellDamage(spell.damage, resistOf(target, 'magic')).damage
      }
      const outcome = applyHit(target, dmg, false)
      reactTarget(target.id, outcome)
      projectileHits.value++
      floatDmg(pr.mesh.position.x, pr.mesh.position.y, pr.mesh.position.z, dmg, false) // arrows/spells → white
      playSound('clash-1', 0.03, pr.payload.type === 'spell' ? 1.5 : 1.1)
      if (pr.payload.type === 'arrow') {
        // the arrow sticks where it struck; recover it (1/3 crack) afterwards
        projectiles.splice(i, 1)
        stickArrow(pr.mesh, pr.mesh.position.x, Math.max(0.4, pr.mesh.position.y), pr.mesh.position.z)
      } else {
        removeProjectile(i)
      }
      break
    }
  }
}

/** Nearest lockable target in the player's view cone (spell tracking). */
const findSpellTarget = (): string | null => {
  if (!engine) return null
  const p = engine.player
  const fx = -Math.sin(p.yaw)
  const fz = -Math.cos(p.yaw)
  let best: string | null = null
  let bestDist = 30
  for (const target of allTargets()) {
    if (target.state === 'dead') continue
    const dx = target.x - p.x
    const dz = target.z - p.z
    const dist = Math.hypot(dx, dz)
    if (dist > bestDist || dist < 0.5) continue
    if ((dx * fx + dz * fz) / dist < 0.85) continue
    best = target.id
    bestDist = dist
  }
  return best
}

const setupStation4 = (world: GauntletWorld): void => {
  // gear row: bow, arrows, crossbow, bolts, runes + scrolls
  const gear = GAUNTLET_PROPS.rangeGear
  const row: Array<[string, number, number?]> = [
    ['itrw_bowShort', 0], ['itmu_arrow', 0.7, 40], ['itrw_crossbowLight', 1.4], ['itmu_bolt', 2.1, 30],
    ['itru_runeFire', 2.9], ['itru_runeIce', 3.6], ['itsc_scrollFireball', 4.3, 3]
  ]
  for (const [id, dx, count] of row) spawnStationItem(id, gear.x + dx, gear.z, { count })
  // range dummies at increasing distance + one magic-warded
  const spots: Array<[string, { x: number; z: number }, number, Partial<Record<DamageType, number>> | undefined]> = [
    ['range-near', GAUNTLET_PROPS.rangeDummyNear, 0, undefined],
    ['range-far', GAUNTLET_PROPS.rangeDummyFar, 0, undefined],
    ['range-warded', GAUNTLET_PROPS.rangeDummyWarded, 0, { magic: 25 }]
  ]
  for (const [id, pos, armor, resist] of spots) {
    spawnCombatSprite(world, id, 'dummy', pos.x, pos.z, 1.0, 1.55)
    registerTarget({
      id, x: pos.x, z: pos.z, hpMax: 120, hp: 120, armor,
      resist,
      state: 'alive',
      onStateChange: (state) => applyTargetVisual(id, state)
    })
    registerInteractable({
      id, kind: 'npc', x: pos.x, z: pos.z, labelY: 1.75, radius: 3.4,
      focusName: () => (resist ? `Ward Dummy (magic ${resist.magic})` : `Range Dummy (${id === 'range-far' ? 'far' : 'near'})`),
      enabled: () => getTarget(id)?.state !== 'dead'
    })
  }
  // mana well: refill on interact
  registerInteractable({
    id: 'mana-well',
    kind: 'mobsi',
    x: GAUNTLET_PROPS.manaWell.x,
    z: GAUNTLET_PROPS.manaWell.z,
    labelY: 1.1,
    radius: 2.2,
    focusName: () => t('dream.combat.manaWell'),
    prompt: () => t('dream.actions.interact'),
    onInteract: () => {
      setAttribute('mana', effectiveStat('manaMax'))
      playSound('level-up', 0.05)
      lootToast(`+ Mana (${effectiveStat('manaMax')})`)
    }
  })
}

const resetStation4 = (): void => {
  for (const id of ['range-near', 'range-far', 'range-warded']) {
    reviveTarget(id)
    applyTargetVisual(id, 'alive')
  }
}

const resetStation3 = (): void => {
  for (const id of ['dummy-0', 'dummy-20', 'dummy-40', 'sparring']) {
    reviveTarget(id)
    applyTargetVisual(id, 'alive')
  }
  toast('Station 3 reset')
}

// ─── Station 5: progression (P5) ─────────────────────────────────────────────
const showTrainer = ref(false)
const activeTrainer = ref<TrainerInfo | null>(null)
const showSheet = ref(false)

// the sandbox trainers now live in `@/game/data/trainers` alongside the town's,
// so they route through the same `trainer:open` event the DIA layer uses
const TRAINERS: TrainerInfo[] = [GAUNTLET_TRAINERS.brutus!, GAUNTLET_TRAINERS.sylvia!]

// same handoff as WorldScene: whatever asks for a learning menu (an interactable
// here, a teacher's dialogue in town) goes through one typed event
const offTrainer = gameEvents.on('trainer:open', ({ id }) => {
  const trainer = GAUNTLET_TRAINERS[id]
  if (!trainer) { console.warn(`[trainer] no gauntlet trainer defined for id "${id}"`); return }
  if (document.pointerLockElement) document.exitPointerLock()
  activeTrainer.value = trainer
  showTrainer.value = true
})

// a summon spell conjures a fighting ally (one at a time — recasting replaces
// it); same wiring as WorldScene. Despawn always fires: lifetime timer here,
// unmount teardown below.
let summonAlly: SummonedAlly | null = null
// REALISTIC-NPC EXPERIMENT instance (see src/dream/realman)
let realMan: RealManInstance | null = null
const offSummon = gameEvents.on('spell:summon', ({ summonId, duration, x, z }) => {
  const world = engine?.getWorld() as GauntletWorld | null
  if (!world || !agentSprites) return
  summonAlly?.despawn(false)
  summonAlly = spawnSummonAlly({
    summonId, duration, x, z,
    sprites: agentSprites,
    worldGroup: world.group,
    playerPos: () => ({ x: engine?.player.x ?? 0, z: engine?.player.z ?? 0 }),
    playSound: (n, r, p) => playSound(n, r, p)
  })
})

const setupStation5 = (world: GauntletWorld): void => {
  const x5 = stationX(5)
  // XP shrine: stone plinth with a floating shard
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.0, 0.8), tiledMaterial('wall-stone', 1, 1))
  plinth.position.set(x5 - 2.2, 0.5, -4.6)
  world.group.add(plinth)
  world.colliders.push({ x0: x5 - 2.6, z0: -5.0, x1: x5 - 1.8, z1: -4.2 })
  const shardGeo = new THREE.PlaneGeometry(0.4, 0.6)
  shardGeo.translate(0, 0.3, 0)
  const shardMesh = new THREE.Mesh(shardGeo, cutoutMaterial('shard', { doubleSide: true }))
  shardMesh.position.set(x5 - 2.2, 1.05, -4.6)
  world.group.add(shardMesh)
  world.billboards.push(shardMesh)
  registerInteractable({
    id: 'xp-shrine',
    kind: 'mobsi',
    x: x5 - 2.2,
    z: -4.6,
    labelY: 1.9,
    radius: 2.4,
    focusName: () => 'XP Shrine (+250)',
    prompt: () => t('dream.actions.interact'),
    onInteract: () => {
      const levels = grantXp(250)
      playSound('level-up', 0.05)
      lootToast(levels > 0 ? t('dream.progress.levelUp') : '+250 XP')
    }
  })
  // trainers
  const spots: Array<[TrainerInfo, number]> = [[TRAINERS[0]!, 0.6], [TRAINERS[1]!, 2.6]]
  for (const [trainer, dx] of spots) {
    spawnCombatSprite(world, `trainer-${trainer.id}`, 'npc', x5 + dx, -4.8, 0.95, 1.55)
    registerInteractable({
      id: `trainer-${trainer.id}`,
      kind: 'npc',
      x: x5 + dx,
      z: -4.8,
      labelY: 1.8,
      radius: 2.4,
      focusName: () => trainer.name,
      prompt: () => t('dream.actions.talk'),
      onInteract: () => { gameEvents.emit('trainer:open', { id: trainer.id }) }
    })
  }
  // permanent-bonus pile (hoard-until-capped optimization playground)
  spawnStationItem('itwr_tabletDex', x5 - 0.8, -7.8, { count: 2 })
  spawnStationItem('itpo_elixirStr', x5 - 0.2, -7.8, { count: 2 })
}

// ─── Station 6: dialogue & barks (P6) ────────────────────────────────────────
interface BarkNpc { id: string; x: number; z: number }
const barkNpcs: BarkNpc[] = []
const barkScreen = ref<Record<string, { x: number; y: number; visible: boolean }>>({})

const setupStation6 = (world: GauntletWorld): void => {
  for (const d of GAUNTLET_DIALOGUES) registerDialogue(d)
  const x6 = stationX(6)
  const talkers: Array<[string, string, number]> = [
    ['npc-gwen', 'Gwen', -1.6],
    ['npc-rook', 'Rook', 1.4]
  ]
  for (const [id, name, dx] of talkers) {
    spawnCombatSprite(world, id, 'npc', x6 + dx, -5.2, 0.95, 1.55)
    registerInteractable({
      id,
      kind: 'npc',
      x: x6 + dx,
      z: -5.2,
      labelY: 1.8,
      radius: 2.6,
      focusName: () => name,
      prompt: () => t('dream.actions.talk'),
      onInteract: () => {
        if (document.pointerLockElement) document.exitPointerLock()
        startDialogue({ npcId: id, npcName: name })
      }
    })
  }
  // a guard who barks when the player draws a weapon nearby (SVM)
  spawnCombatSprite(world, 'npc-guard6', 'npc', x6 + 3.4, -7.6, 0.95, 1.55)
  barkNpcs.push({ id: 'npc-guard6', x: x6 + 3.4, z: -7.6 })
  registerInteractable({
    id: 'npc-guard6',
    kind: 'npc',
    x: x6 + 3.4,
    z: -7.6,
    labelY: 1.8,
    radius: 2.6,
    focusName: () => 'Town Guard',
    prompt: () => t('dream.actions.talk'),
    onInteract: () => emitBark('npc-guard6', 'greet', x6 + 3.4, 1.85, -7.6)
  })
}

// ─── Station 7: trading (P7) ─────────────────────────────────────────────────
const setupStation7 = (world: GauntletWorld): void => {
  const x7 = stationX(7)
  // Edgar the merchant behind a market stand (reuse the crate look)
  spawnCombatSprite(world, 'npc-edgar', 'npc', x7, -5.4, 0.95, 1.55)
  const stand = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.9, 0.7), tiledMaterial('crate-a'))
  stand.position.set(x7, 0.45, -4.6)
  world.group.add(stand)
  world.colliders.push({ x0: x7 - 1.2, z0: -4.95, x1: x7 + 1.2, z1: -4.25 })
  registerInteractable({
    id: 'npc-edgar',
    kind: 'npc',
    x: x7,
    z: -5.4,
    labelY: 1.8,
    radius: 2.8,
    focusName: () => 'Edgar the Trader',
    prompt: () => t('dream.actions.talk'),
    onInteract: () => {
      if (document.pointerLockElement) document.exitPointerLock()
      startDialogue({
        npcId: 'npc-edgar',
        npcName: 'Edgar',
        onTrade: () => startTrade('edgar', 'Edgar')
      })
    }
  })
  // a restock lever (proves chapter/time restock)
  registerInteractable({
    id: 'edgar-restock',
    kind: 'mobsi',
    x: x7 + 2.6,
    z: -7.2,
    labelY: 1.2,
    radius: 2.2,
    focusName: () => 'Restock Lever (debug)',
    prompt: () => t('dream.actions.interact'),
    onInteract: () => {
      restockMerchant('edgar')
      toast('Edgar restocked')
    }
  })
  // a little starting gold so the tester can buy
  spawnStationItem('itmi_gold', x7 - 2.2, -7.6, { count: 500 })
}

/** PERC_DRAWWEAPON: nearby guards bark a warning when the player draws
 *  a weapon within ~10 m (design doc's weapon-warning radius). */
const BARK_DRAW_RADIUS = 10
const onWeaponModeChange = (armed: boolean): void => {
  if (!armed || !engine) return
  for (const g of barkNpcs) {
    const dist = Math.hypot(g.x - engine.player.x, g.z - engine.player.z)
    if (dist <= BARK_DRAW_RADIUS) {
      if (emitBark(g.id, 'weaponsDown', g.x, 1.85, g.z)) playSound('clash-3', 0.02, 0.7)
    }
  }
}

const projectBarks = (): void => {
  if (!engine || activeBarks.value.length === 0) {
    if (Object.keys(barkScreen.value).length > 0) barkScreen.value = {}
    return
  }
  const next: Record<string, { x: number; y: number; visible: boolean }> = {}
  for (const b of activeBarks.value) {
    const p = engine.projectToScreen(b.x, b.y, b.z)
    next[b.id] = { x: p.xPct, y: p.yPct, visible: p.visible }
  }
  barkScreen.value = next
}

// ─── Station 8: NPC AI — routines, perception, monsters (P8) ─────────────────
let agentSprites: AgentSpriteSet | null = null
const sneaking = ref(false)
const beastState = ref<'idle' | 'warn' | 'attack'>('idle')
/** Interactable id → agent, so the focus anchor tracks the moving NPC. */
const villagerAnchors: Array<{ interactableId: string; agent: NpcAgent }> = []

const setupStation8 = (world: GauntletWorld): void => {
  const x8 = stationX(8)
  const waynet = new Waynet()
  setStatesWaynet(waynet)
  agentSprites = new AgentSpriteSet(world.group, world.billboards)
  agentSprites.setSurfaces(world.surfaces ?? []) // NPCs stand on raised floors

  // ── village waypoints: bed (west), cauldron (center), bench (east) ──
  waynet.addChain([
    ['WP_BED', x8 - 3, -5],
    ['WP_CAULDRON', x8, -6],
    ['WP_BENCH', x8 + 3, -5]
  ])
  // freepoints (two of each so both villagers claim distinct spots)
  waynet.addFreepoint('BED_1', 'SLEEP', x8 - 3.4, -5, 0, 'WP_BED')
  waynet.addFreepoint('BED_2', 'SLEEP', x8 - 2.4, -5.4, 0, 'WP_BED')
  waynet.addFreepoint('COOK_1', 'COOK', x8 - 0.5, -6, Math.PI, 'WP_CAULDRON')
  waynet.addFreepoint('COOK_2', 'COOK', x8 + 0.5, -6, Math.PI, 'WP_CAULDRON')
  waynet.addFreepoint('BENCH_1', 'SIT', x8 + 2.6, -5, 0, 'WP_BENCH')
  waynet.addFreepoint('BENCH_2', 'SIT', x8 + 3.4, -5, 0, 'WP_BENCH')

  // props: bed pallet, cauldron, bench
  const woodMat = tiledMaterial('floor-wood', 1, 1)
  const bed = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.3, 1.0), woodMat)
  bed.position.set(x8 - 3, 0.15, -5.2)
  world.group.add(bed)
  const cauldron = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.5, 0.6, 8), new THREE.MeshBasicMaterial({ color: 0x2a2a30 }))
  cauldron.position.set(x8, 0.3, -6.4)
  world.group.add(cauldron)
  const bench = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.25, 0.5), new THREE.MeshBasicMaterial({ color: 0x6e4523 }))
  bench.position.set(x8 + 3, 0.35, -5.4)
  world.group.add(bench)

  // ── two villagers on complementary daily routines ──
  const villagerRoutine = [
    { fromH: 22, toH: 6, stateId: 'ZS_Sleep', wp: 'WP_BED', fpPrefix: 'SLEEP' },
    { fromH: 6, toH: 11, stateId: 'ZS_Cook', wp: 'WP_CAULDRON', fpPrefix: 'COOK' },
    { fromH: 11, toH: 22, stateId: 'ZS_SitAround', wp: 'WP_BENCH', fpPrefix: 'SIT' }
  ]
  for (const [i, name] of [[0, 'Mabel'], [1, 'Old Tam']] as const) {
    const id = `villager-${i}`
    const agent = new NpcAgent({
      id, x: x8 - 3 + i * 1.5, z: -5, waynet, species: 'human',
      routine: villagerRoutine.map((r) => ({ ...r }))
    })
    agentManager.add(agent)
    agentSprites.add(agent, 'npc', 'npc-walk', 0.95, 1.55, 'npc-back')
    const interactableId = `villager-npc-${i}`
    registerInteractable({
      id: interactableId,
      kind: 'npc',
      x: agent.x,
      z: agent.z,
      labelY: 1.8,
      radius: 2.4,
      focusName: () => name,
      prompt: () => t('dream.actions.talk'),
      onInteract: () => {
        agent.interruptWith(getAiState('ZS_Talk')!)
        agent.yaw = Math.atan2(-((engine?.player.x ?? 0) - agent.x), -((engine?.player.z ?? 0) - agent.z))
        toast(`${name}: ${t('dream.svm.greet')}`)
        window.setTimeout(() => agent.continueRoutine(getAiState, clockHour.value), 1400)
      }
    })
    villagerAnchors.push({ interactableId, agent })
  }

  // ── wolf pack: two wolves wandering a den, sleeping at night ──
  const wolfRoutine = [
    { fromH: 22, toH: 6, stateId: 'ZS_MonsterSleep', wp: 'WP_BED' },
    { fromH: 6, toH: 22, stateId: 'ZS_Wander', wp: 'WP_BED' }
  ]
  for (let i = 0; i < 2; i++) {
    const wid = `wolf-${i}`
    const wolf = new NpcAgent({
      id: wid, x: x8 - 6 - i, z: -9.5, waynet, species: 'wolf',
      routine: wolfRoutine.map((r) => ({ ...r })), sightRadius: 9
    })
    agentManager.add(wolf)
    agentSprites.add(wolf, 'wolf', 'wolf-walk', 1.3, 0.85)
    // huntable: register a combat target so the player can kill it (position
    // syncs to the agent each tick in tickAgents)
    registerTarget({
      id: wid, x: wolf.x, z: wolf.z, hpMax: 45, hp: 45, armor: 2, isHuman: false,
      state: 'alive', onStateChange: (s) => applyAgentTargetVisual(wid, s)
    })
  }

  // ── territorial beast: warns for 3-4 s, attacks only if you keep coming ──
  const beast = new NpcAgent({
    id: 'beast', x: x8 + 6, z: -10, waynet, species: 'beast', sightRadius: 7
  })
  beast.setState(getAiState('ZS_Wander')!)
  registerTarget({
    id: 'beast', x: beast.x, z: beast.z, hpMax: 160, hp: 160, armor: 12, isHuman: false,
    state: 'alive', onStateChange: (s) => { applyAgentTargetVisual('beast', s); if (s === 'dead') beastState.value = 'idle' }
  })
  beast.perceptions.push({
    id: 'territory',
    kind: 'sight',
    radius: 7,
    handler: (a) => {
      if (a.currentStateId !== 'ZS_Warn' && beastState.value === 'idle') {
        a.interruptWith(ZS_Warn)
        beastState.value = 'warn'
        emitBark('beast', 'trespass', a.x, 1.9, a.z)
      }
    }
  })
  agentManager.add(beast)
  agentSprites.add(beast, 'beast', 'beast', 2.0, 1.3)
}

/** Death/KO visual for agent-sprite enemies (wolves, beast) — freeze them,
 *  lie them flat via the monster-sleep pose, and grey them out. */
const applyAgentTargetVisual = (id: string, state: TargetState): void => {
  const agent = agentManager.get(id)
  if (!agent) return
  if (state === 'dead') {
    agent.routine = []
    agent.clearQueue()
    agent.setState(getAiState('ZS_MonsterSleep')!) // enter() sets the lie-flat pose
    agentSprites?.setTint(id, 0x555555)
    if (id === 'beast') beastState.value = 'idle'
  } else if (state === 'ko') {
    agentSprites?.setTint(id, 0x9a9a9a)
  } else {
    agentSprites?.setTint(id, 0xffffff)
  }
}

/** Beast escalation: warn → attack if the player stays close past ~3.5 s,
 *  else calm back down when they leave. Called each tick. */
const tickBeast = (dt: number): void => {
  const beast = agentManager.get('beast')
  if (!beast || !engine) return
  const dist = Math.hypot(beast.x - engine.player.x, beast.z - engine.player.z)
  if (beastState.value === 'warn') {
    const warnT = (beast.vars.warnTimer as number) ?? 0
    if (dist > 9) {
      beastState.value = 'idle'
      beast.continueRoutine(getAiState, clockHour.value)
      beast.setState(getAiState('ZS_Wander')!)
    } else if (warnT > 3.5 && dist < 6) {
      beastState.value = 'attack'
      agentSprites?.setTint('beast', 0xff8866)
      emitBark('beast', 'murder', beast.x, 1.9, beast.z)
    }
  } else if (beastState.value === 'attack') {
    // charge, but hold a fair standoff so the huge sprite never clips the
    // camera; lunge-attack on a cadence when in range
    const STANDOFF = 2.3
    beast.clearQueue()
    if (dist > STANDOFF) {
      const dx = engine.player.x - beast.x
      const dz = engine.player.z - beast.z
      const d = Math.hypot(dx, dz) || 1
      beast.gotoPoint(engine.player.x - (dx / d) * STANDOFF, engine.player.z - (dz / d) * STANDOFF)
    } else {
      // in range: face the player and lunge-attack every ~1.4 s
      beast.yaw = Math.atan2(-(engine.player.x - beast.x), -(engine.player.z - beast.z))
      beast.vars.atkTimer = ((beast.vars.atkTimer as number) ?? 0) + dt
      if ((beast.vars.atkTimer as number) >= 1.4) {
        beast.vars.atkTimer = 0
        agentSprites?.react('beast', 'attack')
        window.setTimeout(() => {
          if (beastState.value === 'attack' && engine) {
            const d2 = Math.hypot(beast.x - engine.player.x, beast.z - engine.player.z)
            if (d2 < STANDOFF + 0.8) combat?.damagePlayer(18)
          }
        }, 260)
      }
    }
    if (dist > 14) {
      beastState.value = 'idle'
      agentSprites?.setTint('beast', 0xffffff)
      beast.setState(getAiState('ZS_Wander')!)
    }
  }
}

// ─── Station 12: quests, journal & chapters (P12) ────────────────────────────
const showJournal = ref(false)
let wolfHuntTargets: string[] = []

const setupStation12 = (world: GauntletWorld): void => {
  const x12 = stationX(12)
  // two quest-givers (dialogues already registered via GAUNTLET_DIALOGUES).
  // Kept within ±1.5 of centre so they don't overlap the neighbouring
  // stations' edge props (station spacing 6, props reach ±4).
  const givers: Array<[string, string, number]> = [
    ['npc-mara', 'Mara', -1.5],
    ['npc-bran', 'Bran', 1.5]
  ]
  for (const [id, name, dx] of givers) {
    spawnCombatSprite(world, id, 'npc', x12 + dx, -5.4, 0.95, 1.55)
    registerInteractable({
      id, kind: 'npc', x: x12 + dx, z: -5.4, labelY: 1.8, radius: 2.6,
      focusName: () => name, prompt: () => t('dream.actions.talk'),
      onInteract: () => {
        if (document.pointerLockElement) document.exitPointerLock()
        startDialogue({ npcId: id, npcName: name })
      }
    })
  }
  // wolf-hunt targets: 2 wolves the player must kill for Bran's quest
  wolfHuntTargets = []
  for (let i = 0; i < 2; i++) {
    const wid = `huntwolf-${i}`
    const wx = x12 - 3 + i * 6
    const wz = -9
    const agent = new NpcAgent({ id: wid, x: wx, z: wz, waynet: new Waynet(), species: 'wolf' })
    agent.setState(getAiState('ZS_Wander')!)
    agentManager.add(agent)
    agentSprites?.add(agent, 'wolf', 'wolf-walk', 1.3, 0.85)
    registerTarget({
      id: wid, x: wx, z: wz, hpMax: 40, hp: 40, armor: 3, isHuman: false, state: 'alive',
      onStateChange: (s) => { applyAgentTargetVisual(wid, s); if (s === 'dead') onWolfKilled() }
    })
    wolfHuntTargets.push(wid)
  }
  // a ring the player can fetch for Mara's quest
  spawnStationItem('itri_ringDex', x12 - 3, -7.6, { count: 1 })
  // chapter-advance obelisk (debug/trigger)
  const obelisk = new THREE.Mesh(new THREE.ConeGeometry(0.4, 1.6, 4), new THREE.MeshBasicMaterial({ color: 0x6a4fb0 }))
  obelisk.position.set(x12 + 3, 0.8, -7.5)
  world.group.add(obelisk)
  registerInteractable({
    id: 'chapter-obelisk', kind: 'mobsi', x: x12 + 3, z: -6.9, labelY: 1.8, radius: 2.2,
    focusName: () => t('dream.journal.chapterAdvance'), prompt: () => t('dream.actions.interact'),
    onInteract: () => advanceChapter()
  })
}

/** Bran's kill quest: when both hunt-wolves die, mark it success. */
const onWolfKilled = (): void => {
  if (questState('q_wolfHunt') !== 'running') return
  const alive = wolfHuntTargets.filter((id) => getTarget(id)?.state === 'alive').length
  addQuestEntry('q_wolfHunt', 'quest.wolfHunt.progress', { n: wolfHuntTargets.length - alive, total: wolfHuntTargets.length })
  if (alive === 0) {
    setQuestState('q_wolfHunt', 'success', 'quest.wolfHunt.cleared')
    toast(t('dream.journal.questDone'))
  }
}

const onChapterCardDismiss = (): void => {
  dismissChapterCard()
  toast(t('dream.journal.chapterNow', { n: chapter.value }))
}

// ─── Station 11: interactables & crafting (P11) ──────────────────────────────
const showCraft = ref(false)
const craftStation = ref<StationKind | null>(null)
const craftStationName = ref('')
// SPELL CREATION panel (the crystal-ball station) — see SpellCraftPanel.vue
const showSpellCraft = ref(false)
const showSleep = ref(false)
// an editor-placed crafting station opens the CraftPanel scoped to its kind —
// same panel the showcase stations open, just reached via the event bus. The
// SPELL-CRYSTAL station opens the SpellCraftPanel instead, gated on the feature
// flag and the learned `spellcraft` skill (untaught players get a hint toast).
const offCraft = gameEvents.on('craft:open', ({ kind }) => {
  if (kind === 'spellCrystal') {
    if (!spellcraftEnabled()) return
    if ((playerStats.value.skills.spellcraft ?? 0) < 1) { toast(t('dream.spellcraft.noIdea')); return }
    if (document.pointerLockElement) document.exitPointerLock()
    showSpellCraft.value = true
    return
  }
  if (document.pointerLockElement) document.exitPointerLock()
  craftStation.value = kind
  craftStationName.value = t(`dream.craft.${kind}`)
  showCraft.value = true
})
// ── spellcraft TEST MODE narration ───────────────────────────────────────────
// usePlayerCombat owns the actual free-cast window: it subscribes to
// `spellcraft:test` itself (startSpellTest/stopSpellTest — 20 s, no mana, no
// item, then the previous selection returns). The scene only NARRATES it: a
// "readied" toast now, a "test over" toast when the window lapses.
const SPELL_TEST_MS = 20000 // mirrors usePlayerCombat's test window
let testToastTimer = 0
const clearSpellTestToast = (): void => {
  if (testToastTimer) { window.clearTimeout(testToastTimer); testToastTimer = 0 }
}
const offSpellTest = gameEvents.on('spellcraft:test', () => {
  if (!spellcraftEnabled()) return
  clearSpellTestToast()
  toast(t('dream.spellcraft.testStart'))
  testToastTimer = window.setTimeout(() => { testToastTimer = 0; toast(t('dream.spellcraft.testOver')) }, SPELL_TEST_MS)
})
// ── spellcraft LIGHT ORB: a glowing companion light while a light spell runs ─
let lightOrb: { group: THREE.Group; light: THREE.PointLight; mat: THREE.MeshBasicMaterial; geo: THREE.SphereGeometry; until: number } | null = null
const removeLightOrb = (): void => {
  if (!lightOrb) return
  lightOrb.group.parent?.remove(lightOrb.group)
  lightOrb.geo.dispose()
  lightOrb.mat.dispose()
  lightOrb = null
}
const offLightOrb = gameEvents.on('spellcraft:lightorb', ({ duration, color }) => {
  const world = engine?.getWorld() as GauntletWorld | null
  if (!spellcraftEnabled() || !world || !engine) return
  removeLightOrb() // recasting replaces the orb
  const geo = new THREE.SphereGeometry(0.09, 10, 8)
  const mat = new THREE.MeshBasicMaterial({ color })
  const group = new THREE.Group()
  group.add(new THREE.Mesh(geo, mat))
  const light = new THREE.PointLight(color, 1.6, 14)
  group.add(light)
  group.position.set(engine.player.x, 2.1, engine.player.z)
  world.group.add(group)
  lightOrb = { group, light, mat, geo, until: performance.now() + duration * 1000 }
})
const orbTarget = new THREE.Vector3()
const tickLightOrb = (): void => {
  if (!lightOrb || !engine) return
  if (performance.now() > lightOrb.until) { removeLightOrb(); return }
  // soft-follow the player at head height (a trailing lerp reads as a familiar)
  orbTarget.set(engine.player.x, 2.1, engine.player.z)
  lightOrb.group.position.lerp(orbTarget, 0.12)
  lightOrb.light.intensity = 1.4 + Math.sin(performance.now() * 0.004) * 0.3
}

const setupStation11 = (world: GauntletWorld): void => {
  const x11 = stationX(11)
  const openCraft = (kind: StationKind, nameKey: string): void => {
    craftStation.value = kind
    craftStationName.value = t(nameKey)
    showCraft.value = true
    if (document.pointerLockElement) document.exitPointerLock()
  }
  // the five craft stations along the workshop bench
  const stations: Array<[StationKind, string, number, number, number]> = [
    ['forge', 'dream.craft.forge', -4, 0xc85a2a, 0.7],
    ['anvil', 'dream.craft.anvil', -2, 0x3a3d46, 0.6],
    ['grindstone', 'dream.craft.grindstone', 0, 0x8a8e98, 0.6],
    ['alchemy', 'dream.craft.alchemy', 2, 0x4a7fd4, 0.7],
    ['cauldron', 'dream.craft.cauldron', 4, 0x2a2a30, 0.7]
  ]
  for (const [kind, nameKey, dx, color, h] of stations) {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(1.0, h, 0.8),
      new THREE.MeshBasicMaterial({ color })
    )
    mesh.position.set(x11 + dx, h / 2, -5.5)
    world.group.add(mesh)
    world.colliders.push({ x0: x11 + dx - 0.5, z0: -5.9, x1: x11 + dx + 0.5, z1: -5.1 })
    registerInteractable({
      id: `craft-${kind}`, kind: 'mobsi', x: x11 + dx, z: -4.9, labelY: h + 0.3, radius: 2.2,
      focusName: () => t(nameKey), prompt: () => t('dream.actions.interact'),
      onInteract: () => openCraft(kind, nameKey)
    })
  }
  // a bed for sleeping
  const bed = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.35, 1.0), tiledMaterial('floor-wood', 1, 1))
  bed.position.set(x11 - 4, 0.18, -8)
  world.group.add(bed)
  world.colliders.push({ x0: x11 - 4.85, z0: -8.5, x1: x11 - 3.15, z1: -7.5 })
  registerInteractable({
    id: 'bed11', kind: 'mobsi', x: x11 - 4, z: -7.3, labelY: 0.8, radius: 2.2,
    focusName: () => t('dream.craft.bed'), prompt: () => t('dream.craft.sleep'),
    onInteract: () => { showSleep.value = true; if (document.pointerLockElement) document.exitPointerLock() }
  })
  // starter crafting materials so the tester can run the chains
  spawnStationItem('itmi_rawSteel', x11 - 2, -7.6, { count: 2 })
  spawnStationItem('itfo_herb', x11, -7.6, { count: 4 })
  spawnStationItem('itmi_flask', x11 + 1, -7.6, { count: 2 })
  spawnStationItem('itfo_meat', x11 + 2.5, -7.6, { count: 4 })
}

const onSleep = (hour: number): void => {
  const hours = sleepUntil(hour)
  showSleep.value = false
  toast(t('dream.craft.slept', { n: hours }))
}

// ─── Station 10: crime, ownership & factions (P10) ───────────────────────────
const CRIME_FACTION = 'townsfolk'
interface WitnessNpc { id: string; agent: NpcAgent }
const crimeWitnesses: WitnessNpc[] = []
let privateZone: { x0: number; z0: number; x1: number; z1: number } | null = null
let intrusionTimer = 0
let intrusionAlarmed = false
let guardHostile = false

/** Is a crime at (px,pz) seen by any resident witness? */
const crimeWitnessed = (px: number, pz: number): boolean => {
  for (const w of crimeWitnesses) {
    if (witnesses(w.agent.x, w.agent.z, w.agent.yaw, px, pz, { sneaking: sneaking.value })) return true
  }
  return false
}

/** Turn the town guard hostile: enrol it in the fight manager against the
 *  player (design doc: witnessed crime → guards hostile). */
const makeGuardHostile = (): void => {
  if (guardHostile) return
  guardHostile = true
  const guard = agentManager.get('guard10')
  if (!guard) return
  // register a combat target + fighter for the guard
  registerTarget({
    id: 'guard10', x: guard.x, z: guard.z, hpMax: 80, hp: 80, armor: 10,
    isHuman: true, state: 'alive', onStateChange: (s) => applyAgentTargetVisual('guard10', s)
  })
  fightManager.add({
    agent: guard, targetId: 'guard10', tactic: TACTICS.fighter!, damage: 14, enemy: 'player', side: 'a'
  })
  // stop its patrol routine so the fight manager owns it
  guard.routine = []
  guard.clearQueue()
  emitBark('guard10', 'theft', guard.x, 1.85, guard.z)
  toast(t('dream.crime.guardsHostile'))
}

const commitCrime = (kind: 'theft' | 'assault' | 'murder'): void => {
  reportCrime(CRIME_FACTION, kind)
  makeGuardHostile()
}

const setupStation10 = (world: GauntletWorld): void => {
  const x10 = stationX(10)
  const wallMat = tiledMaterial('wall-planks', 2, 1.5)
  // a small private house (3 walls + doorway on the south) = a portal zone
  const hx = x10 - 1
  const hz = -8
  const box3 = (cx: number, cy: number, cz: number, sx: number, sy: number, sz: number) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), wallMat)
    m.position.set(cx, cy, cz)
    world.group.add(m)
    world.colliders.push({ x0: cx - sx / 2, z0: cz - sz / 2, x1: cx + sx / 2, z1: cz + sz / 2 })
  }
  box3(hx, 1.4, hz - 2, 5, 2.8, 0.3) // north
  box3(hx - 2.4, 1.4, hz, 0.3, 2.8, 4) // west
  box3(hx + 2.4, 1.4, hz, 0.3, 2.8, 4) // east
  box3(hx - 1.7, 1.4, hz + 2, 1.4, 2.8, 0.3) // south-left (doorway gap in middle)
  box3(hx + 1.7, 1.4, hz + 2, 1.4, 2.8, 0.3) // south-right
  privateZone = { x0: hx - 2.4, z0: hz - 2, x1: hx + 2.4, z1: hz + 2 }

  // resident witness inside — registered with agentManager so it is
  // reachable (and could be given a routine later); no routine = stands still
  const resident = new NpcAgent({ id: 'resident10', x: hx + 1, z: hz - 1, waynet: new Waynet(), species: 'human' })
  resident.yaw = Math.PI // face the doorway (south)
  agentManager.add(resident)
  crimeWitnesses.push({ id: 'resident10', agent: resident })
  agentSprites?.add(resident, 'npc', 'npc-walk', 0.95, 1.55, 'npc-back')
  registerInteractable({
    id: 'resident10', kind: 'npc', x: resident.x, z: resident.z, labelY: 1.8, radius: 2.2,
    focusName: () => t('dream.crime.resident'), prompt: () => t('dream.actions.talk'),
    onInteract: () => toast(`${t('dream.crime.resident')}: ${t('dream.svm.trespass')}`)
  })

  // owned chest inside the house — looting it while seen = theft. Valuable
  // contents → the gold chest.
  defineMobsi({ id: 'chest-owned', kind: 'chest', loot: [{ id: 'itmi_gold', count: 80 }, { id: 'itri_ringStr', count: 1 }] })
  const ownedChest = buildChest3D(true)
  ownedChest.root.position.set(hx - 1.4, 0, hz - 1.4)
  world.group.add(ownedChest.root)
  world.props.set('lid-chest-owned', ownedChest.lidPivot)
  registerInteractable({
    id: 'mobsi-chest-owned', kind: 'mobsi', x: hx - 1.4, z: hz - 1.4, labelY: 1.1, radius: 2.0,
    focusName: () => t('dream.mobsi.chest'), prompt: () => t('dream.actions.open'),
    onInteract: () => {
      const seenBefore = crimeWitnessed(engine?.player.x ?? 0, engine?.player.z ?? 0)
      tryOpenMobsi('chest-owned')
      openChestVisual(world, 'chest-owned')
      containerTarget.value = 'chest-owned'
      showContainer.value = true
      if (seenBefore) {
        commitCrime('theft')
        toast(t('dream.crime.theftSeen'))
      }
    }
  })
  if (mobsiState('chest-owned')?.open) openChestVisual(world, 'chest-owned', true)

  // patrolling guard outside (patrols between two points until hostile)
  const guard = new NpcAgent({
    id: 'guard10', x: x10 + 3, z: -5, waynet: new Waynet(), species: 'human',
    routine: []
  })
  guard.setState(getAiState('ZS_Wander')!)
  agentManager.add(guard)
  agentSprites?.add(guard, 'npc', 'npc-walk', 0.95, 1.55, 'npc-back')
  registerInteractable({
    id: 'guard10-npc', kind: 'npc', x: guard.x, z: guard.z, labelY: 1.8, radius: 2.4,
    focusName: () => t('dream.crime.guard'), prompt: () => t('dream.actions.talk'),
    onInteract: () => toast(`${t('dream.crime.guard')}: ${isFactionHostile(CRIME_FACTION) ? t('dream.svm.theft') : t('dream.svm.greet')}`)
  })
  villagerAnchors.push({ interactableId: 'guard10-npc', agent: guard })

  // authority (Warden) who takes fines — override the payfine dialogue body
  const warden = new NpcAgent({ id: 'warden', x: x10 - 4, z: -5, waynet: new Waynet(), species: 'human' })
  warden.yaw = 0
  agentSprites?.add(warden, 'npc', 'npc-walk', 0.95, 1.55, 'npc-back')
  registerInteractable({
    id: 'warden-npc', kind: 'npc', x: warden.x, z: warden.z, labelY: 1.8, radius: 2.6,
    focusName: () => t('dream.crime.warden'), prompt: () => t('dream.actions.talk'),
    onInteract: () => {
      if (document.pointerLockElement) document.exitPointerLock()
      startDialogue({ npcId: 'npc-warden', npcName: t('dream.crime.warden') })
    }
  })
  // re-register the warden payfine info with a live body
  registerDialogue({
    id: 'warden_payfine',
    npcId: 'npc-warden',
    nr: 2,
    permanent: true,
    descriptionKey: 'dia.warden.payChoice',
    run: (api) => {
      const fine = factionFine(CRIME_FACTION)
      if (fine === 0) {
        api.say('npc', 'warden.noCrime')
        return
      }
      const res = payFine(CRIME_FACTION)
      if (res.ok) {
        guardHostile = false
        const guardFighter = fightManager.get('guard10')
        if (guardFighter) guardFighter.active = false
        api.say('npc', 'warden.paid', { n: res.paid })
      } else if (res.reason === 'noGold') {
        api.say('npc', 'warden.noGold', { n: fine })
      } else {
        api.say('npc', 'warden.noCrime')
      }
    }
  })
}

/** Per-frame crime checks: private-zone intrusion warn→alarm. */
const tickCrime = (dt: number): void => {
  if (!engine || !privateZone) return
  const p = engine.player
  const inside = p.x >= privateZone.x0 && p.x <= privateZone.x1 && p.z >= privateZone.z0 && p.z <= privateZone.z1
  if (inside) {
    intrusionTimer += dt
    if (intrusionTimer > 0.5 && !intrusionAlarmed && crimeWitnessed(p.x, p.z)) {
      const resident = crimeWitnesses[0]
      if (resident) emitBark(resident.id, 'trespass', resident.agent.x, 1.85, resident.agent.z)
    }
    if (intrusionTimer > 4 && !intrusionAlarmed) {
      intrusionAlarmed = true
      makeGuardHostile()
      toast(t('dream.crime.intrusionAlarm'))
    }
  } else {
    intrusionTimer = 0
  }
}

// ─── Station 9: combat AI arena (P9) ─────────────────────────────────────────
let arenaSeq = 0
const arenaAgentIds: string[] = []

const setupStation9 = (world: GauntletWorld): void => {
  // fight manager: NPCs attack the player through the P3 damage pipeline
  fightManager.init({
    playerPos: () => ({ x: engine?.player.x ?? 0, z: engine?.player.z ?? 0 }),
    playerYaw: () => engine?.player.yaw ?? 0,
    damagePlayer: (raw) => combat?.damagePlayer(raw),
    playerAttacking: () => combatRef.value?.attacking ?? false,
    onFighterAttack: (id) => agentSprites?.react(id, 'attack'),
    playSound: (n, r, p) => playSound(n, r, p),
    worldColliders: () => engine?.getWorld()?.colliders ?? [] // no hitting through walls
  })
}

/** Spawn an arena combatant and enrol it in the fight manager. `enemy` is
 *  'player' or another combatant's id (NPC-vs-NPC). */
const spawnArenaFighter = (
  species: 'human' | 'wolf' | 'beast',
  tacticId: keyof typeof TACTICS,
  x: number,
  z: number,
  enemy: string,
  side: 'a' | 'b'
): string => {
  if (!engine || !agentSprites) return ''
  const world = engine.getWorld() as GauntletWorld
  const id = `arena-${++arenaSeq}`
  // arena fighters are driven ENTIRELY by the fight manager (position +
  // anim), so they are NOT registered with agentManager — otherwise a ZS
  // routine state would fight the combat AI for movement control.
  const agent = new NpcAgent({ id, x, z, waynet: new Waynet(), species })
  const tex = species === 'wolf' ? 'wolf' : species === 'beast' ? 'beast' : 'npc'
  const walkTex = species === 'wolf' ? 'wolf-walk' : species === 'beast' ? 'beast' : 'npc-walk'
  const w = species === 'wolf' ? 1.3 : species === 'beast' ? 2.0 : 0.95
  const h = species === 'wolf' ? 0.85 : species === 'beast' ? 1.3 : 1.55
  agentSprites.add(agent, tex, walkTex, w, h, species === 'human' ? 'npc-back' : undefined, species === 'human' ? 'weapon-sword' : undefined)
  if (species === 'human') agentSprites.setWeaponDrawn(id, true) // arena duellists fight sword-drawn
  registerTarget({
    id, x, z, hpMax: species === 'human' ? 60 : 45, hp: species === 'human' ? 60 : 45,
    armor: 5, isHuman: species === 'human', state: 'alive',
    onStateChange: (state) => applyAgentTargetVisual(id, state)
  })
  fightManager.add({
    agent, targetId: id, tactic: TACTICS[tacticId] ?? TACTICS.fighter!, damage: species === 'beast' ? 18 : 12, enemy, side
  })
  arenaAgentIds.push(id)
  return id
}

const spawnArena = (kind: 'rookie' | 'master' | 'wolves' | 'duel'): void => {
  if (!engine) return
  const x9 = stationX(9)
  const px = engine.player.x
  const pz = engine.player.z
  if (kind === 'rookie') {
    spawnArenaFighter('human', 'rookie', x9, -8, 'player', 'a')
    toast('Spawned: Rookie (attacks the player)')
  } else if (kind === 'master') {
    spawnArenaFighter('human', 'master', x9, -8, 'player', 'a')
    toast('Spawned: Master (attacks the player)')
  } else if (kind === 'wolves') {
    for (let i = 0; i < 3; i++) spawnArenaFighter('wolf', 'wolf', x9 - 3 + i * 3, -9, 'player', 'a')
    toast('Spawned: 3 wolves (circle the player)')
  } else if (kind === 'duel') {
    // NPC-vs-NPC: rookie (side a) vs master (side b)
    const rookie = spawnArenaFighter('human', 'rookie', x9 - 3, -8, '', 'a')
    const master = spawnArenaFighter('human', 'master', x9 + 3, -8, '', 'b')
    const rf = fightManager.get(rookie)
    const mf = fightManager.get(master)
    if (rf) rf.enemy = master
    if (mf) mf.enemy = rookie
    toast('Spawned: Rookie vs Master duel')
  }
}

const clearArena = (): void => {
  fightManager.clear()
  for (const id of arenaAgentIds) {
    // agents/targets/sprites are torn down with the scene; just drop refs
  }
  arenaAgentIds.length = 0
  toast('Arena cleared (reload station to fully reset sprites)')
}

/** Debug: jump the clock (routines re-evaluate on the hour edge). */
const jumpToHour = (h: number): void => {
  setClock(h, 0)
  toast(`Clock → ${h}:00`)
}

// ─── Bestiary: a live gallery of every monster MODEL (south plaza). Each stands
//     labeled on its pedestal and turns to watch you (DISCOVER); strike one and
//     it wakes into the fight manager and battles back (TEST). Killed ones revive
//     after a few seconds so the gallery repopulates. ────────────────────────────
const bestiaryIds = new Set<string>()
const bestiaryEngaged = new Set<string>()
const bestiaryHome = new Map<string, { x: number; z: number; dmg: number }>()

const buildBestiary = (world: GauntletWorld): void => {
  for (const m of GAUNTLET_MONSTERS) {
    const id = `bestiary-${m.id}`
    bestiaryIds.add(id)
    bestiaryHome.set(id, { x: m.x, z: m.z, dmg: Math.max(6, Math.round(m.hp / 9)) })
    const agent = new NpcAgent({ id, x: m.x, z: m.z, waynet: new Waynet(), species: 'beast' })
    agent.setState(getAiState('ZS_Talk')!) // stand still + idle (facing driven per-tick)
    agentManager.add(agent)
    agentSprites?.add(agent, m.tex, m.walk, m.w, m.h, m.back)
    registerTarget({
      id, x: m.x, z: m.z, hpMax: m.hp, hp: m.hp, armor: 2, isHuman: false, state: 'alive',
      onStateChange: (s) => onBestiaryState(id, s)
    })
    const labelId = `best-label-${id}`
    registerInteractable({ id: labelId, kind: 'npc', x: m.x, z: m.z, labelY: m.h + 0.25, radius: 15, focusName: () => m.name })
    villagerAnchors.push({ interactableId: labelId, agent }) // keep the label on the moving creature
  }
  void world
}

const onBestiaryState = (id: string, s: TargetState): void => {
  applyAgentTargetVisual(id, s) // grey + lie flat on death, restore on alive
  if (s === 'dead') {
    bestiaryEngaged.delete(id)
    fightManager.remove(id)
    window.setTimeout(() => reviveBestiary(id), 5000)
  }
}

const engageBestiary = (id: string): void => {
  if (bestiaryEngaged.has(id)) return
  const agent = agentManager.get(id); const home = bestiaryHome.get(id)
  if (!agent || !home) return
  bestiaryEngaged.add(id)
  agent.clearQueue()
  fightManager.add({ agent, targetId: id, tactic: TACTICS.fighter!, damage: home.dmg, enemy: 'player', side: 'a' })
}

const reviveBestiary = (id: string): void => {
  const agent = agentManager.get(id); const home = bestiaryHome.get(id)
  if (!agent || !home) return
  agent.x = home.x; agent.z = home.z
  agent.setState(getAiState('ZS_Talk')!) // stand back up out of the lie-flat pose
  reviveTarget(id)
  const tg = getTarget(id); if (tg) { tg.x = home.x; tg.z = home.z }
  applyAgentTargetVisual(id, 'alive')
}

const tickAgents = (dt: number): void => {
  if (!engine) return
  const p = engine.player
  agentManager.tick(dt, { x: p.x, z: p.z, sneaking: sneaking.value, loud: p.speed > 6 })
  // idle bestiary creatures turn to watch the player (engaged ones let the fight
  // manager aim them); dead ones stay collapsed
  for (const id of bestiaryIds) {
    if (bestiaryEngaged.has(id)) continue
    const a = agentManager.get(id); const tg = getTarget(id)
    if (a && tg && tg.state === 'alive') a.yaw = Math.atan2(-(p.x - a.x), -(p.z - a.z))
  }
  // keep any agent-driven combat target (hunt wolves, guards…) tracking its
  // moving agent so the player's melee arc can connect
  for (const a of agentManager.all()) {
    const tgt = getTarget(a.id)
    if (tgt && tgt.state !== 'dead') { tgt.x = a.x; tgt.z = a.z }
  }
  fightManager.tick(dt)
  // keep the crowd from stacking on one spot (camera-plane overlap flicker)
  const sepMap = new Map<NpcAgent, number>()
  for (const a of agentManager.all()) { const tg = getTarget(a.id); if (!tg || tg.state !== 'dead') sepMap.set(a, 0.42) }
  for (const f of fightManager.all()) { const tg = getTarget(f.targetId); if (tg && tg.state === 'alive') sepMap.set(f.agent, 0.55) }
  separateBodies([...sepMap].map(([body, r]) => ({ body, r })))
  for (const a of agentManager.all()) { const tg = getTarget(a.id); if (tg && tg.state !== 'dead') { tg.x = a.x; tg.z = a.z } }
  agentSprites?.setCamera(p.x, p.z)
  agentSprites?.update(dt)
  if (summonAlly) { summonAlly.tick(dt); if (summonAlly.done) summonAlly = null }
  tickBeast(dt)
  // keep villager interactables anchored to their moving agents
  for (const { interactableId, agent } of villagerAnchors) {
    const it = getInteractable(interactableId)
    if (it) { it.x = agent.x; it.z = agent.z }
  }
}

// ─── Inventory panel ─────────────────────────────────────────────────────────
const showInventory = ref(false)

const toggleInventory = (): void => {
  showInventory.value = !showInventory.value
  if (showInventory.value && document.pointerLockElement) document.exitPointerLock()
}

const openPanelExitLock = (setter: (v: boolean) => void, cur: boolean): void => {
  setter(!cur)
  if (!cur && document.pointerLockElement) document.exitPointerLock()
}

// feed the rebindable camera/sprint/look-back keys to the engine
const applyCameraKeys = (): void => {
  engine?.setCameraKeys(bindToken('camera'), bindToken('lookBack'), [bindToken('sprint')])
}
watch(keybinds, applyCameraKeys, { deep: true })

/** ESC closes the top-most open panel (highest overlay first) instead of opening
 *  the settings menu over it. Mirrors `isSimPaused`'s panel list minus
 *  showSettings — the toggle in onInventoryKey closes that one. */
const closeEscTopPanel = (): boolean => {
  if (chapterCard.value.visible) { dismissChapterCard(); return true }
  if (tradeActive.value) { closeTrade(); return true }
  if (dialogueActive.value) return true // DialogueBox's own Escape handler aborts the conversation
  if (showContainer.value) { showContainer.value = false; return true }
  if (showLockpick.value) { showLockpick.value = false; return true }
  if (showTrainer.value) { showTrainer.value = false; return true }
  if (showSpellCraft.value) { showSpellCraft.value = false; return true }
  if (showCraft.value) { showCraft.value = false; return true }
  if (showSleep.value) { showSleep.value = false; return true }
  if (showInventory.value) { showInventory.value = false; return true }
  if (showSheet.value) { showSheet.value = false; return true }
  if (showJournal.value) { showJournal.value = false; return true }
  return false
}

const onInventoryKey = (e: KeyboardEvent): void => {
  const tgt = e.target
  if (tgt instanceof HTMLElement && ['INPUT', 'TEXTAREA', 'SELECT'].includes(tgt.tagName)) return
  // a panel's own capture-phase Escape handler (inventory/dialogue/container/…)
  // already closed it this keypress — stopPropagation() can't stop OTHER window
  // listeners, so without this guard the same press would reopen settings on top
  if (e.code === 'Escape' && e.defaultPrevented) return
  // level editor: G places the selected object at the crosshair
  if (editorMode.value && e.code === 'KeyG') { e.preventDefault(); const n = placeSelected(); toast(n ? `Placed ${n}` : 'Pick an object from the palette'); return }
  if (editorMode.value && (e.code === 'KeyQ' || e.code === 'KeyE')) { e.preventDefault(); rotatePreview(e.code === 'KeyE' ? 90 : -90); return }
  // editor: swallow keys whose normal action (sneak on Ctrl, torch on F, …) would
  // disrupt placement — Ctrl+Click placement still works (it reads e.ctrlKey directly)
  if (editorMode.value && (e.code === 'ControlLeft' || e.code === 'ControlRight' || e.code === 'KeyF')) { e.preventDefault(); return }
  // route through the rebindable key map
  const action = actionForEvent(e)
  if (!action) return
  // camera/sprint/look-back are handled inside the engine — don't swallow
  if (action === 'camera' || action === 'sprint' || action === 'lookBack') return
  e.preventDefault()
  switch (action) {
    case 'inventory': toggleInventory(); break
    case 'character': openPanelExitLock((v) => { showSheet.value = v }, showSheet.value); break
    case 'journal': openPanelExitLock((v) => { showJournal.value = v }, showJournal.value); break
    // ESC closes the top-most open panel first; only with nothing open does it
    // toggle the settings menu (which a second ESC then closes)
    case 'settings': if (!closeEscTopPanel()) openPanelExitLock((v) => { showSettings.value = v }, showSettings.value); break
    case 'sneak':
      sneaking.value = !sneaking.value
      engine?.setSneaking(sneaking.value)
      toast(sneaking.value ? t('dream.ai.sneakOn') : t('dream.ai.sneakOff'))
      break
    case 'torch': torchDrawn.value = !torchDrawn.value; break
    case 'hotbar1': case 'hotbar2': case 'hotbar3': case 'hotbar4':
    case 'hotbar5': case 'hotbar6': case 'hotbar7': case 'hotbar8': {
      const res = useHotbarSlot(Number(action.slice(-1)) - 1)
      toast(res.ok && res.itemId ? `${t(`dream.items.${itemDef(res.itemId)?.nameKey ?? ''}`)} ✓` : t('dream.hotbar.empty'))
      break
    }
    case 'quickSave': void quickSave(t('dream.save.quick')).then(() => toast(t('dream.save.saved'))); break
    // a successful quick-load reboots the page — only the failure toast can show
    case 'quickLoad': void quickLoad().then((ok) => { if (!ok) toast(t('dream.save.none')) }); break
  }
}

const onDropItem = (id: string): void => {
  if (!engine) return
  // drop 1.4 m in front of the player, back into the world
  const dx = -Math.sin(engine.player.yaw) * 1.4
  const dz = -Math.cos(engine.player.yaw) * 1.4
  spawnStationItem(id, engine.player.x + dx, engine.player.z + dz)
  toast(`− ${itemName(id)}`)
}

// ─── Teleport ───────────────────────────────────────────────────────────────
const teleport = (n: number): void => {
  if (!engine) return
  engine.player.x = stationX(n)
  engine.player.z = 1.5
  engine.player.yaw = 0 // stations sit north of the walkway → face them
  toast(`→ Station ${n} — ${GAUNTLET_STATIONS[n]?.title ?? ''}`)
}

// ─── Pointer lock (desktop) ─────────────────────────────────────────────────
const isPointerLocked = ref(false)
const onCanvasClick = (): void => {
  if (isTouch) return
  if (document.pointerLockElement !== canvasRef.value) canvasRef.value?.requestPointerLock()
}
const onPointerLockChange = (): void => {
  isPointerLocked.value = document.pointerLockElement === canvasRef.value
}

// ─── Pause bridge (platform pause OR any panel open) ────────────────────────
const isSimPaused = computed(() =>
  isGamePaused.value || showInventory.value || showLockpick.value || showContainer.value ||
  showTrainer.value || showSheet.value || dialogueActive.value || tradeActive.value ||
  showCraft.value || showSpellCraft.value || showSleep.value || showJournal.value || chapterCard.value.visible ||
  showSettings.value || minigameActive.value
)
watch(isSimPaused, (paused) => {
  engine?.setPaused(paused)
  // a panel over a pointer-locked view would swallow clicks into swings
  if (paused && document.pointerLockElement) document.exitPointerLock()
})

// detail level also changes the internal render resolution
watch(detailLevel, () => engine?.resize())

// ─── Lifecycle ──────────────────────────────────────────────────────────────
onMounted(() => {
  // third-person: the player's own hit/heal numbers pop off the avatar (else the
  // HP-bar corner). Reads `engine` lazily — assigned later in this handler.
  setSelfAnchor(() => engine?.playerScreenAnchor() ?? null)
  // debug/dev gate: the gauntlet never faces players
  if (!import.meta.env.DEV && !isDebug.value) {
    void router.replace('/')
    return
  }
  const canvas = canvasRef.value
  if (!canvas) return
  engine = new DreamEngine(
    canvas,
    [],
    {
      onShardCollected: () => {},
      onNpcNear: () => {},
      onTick: (dt) => {
        tickClock(dt)
        setSkyTime(darkness.value)
        station3Tick(dt)
        updateProjectiles(dt)
        tickTargetSprites(dt)
        tickFires(dt) // animate the showcase forge/fireplace/candle flames
        tickEditorPreview()
        tickBarks()
        tickAgents(dt)
        tickCrime(dt)
        tickLightOrb() // the spellcraft light-orb follows the player while it lasts
        realMan?.tick(dt) // REALISTIC-NPC EXPERIMENT (src/dream/realman)
      },
      onAfterRender: projectBarks,
      onFocusChange: (f: Interactable | null) => {
        focus.value = f ? { name: f.focusName(), prompt: f.prompt ? f.prompt() : null, actionable: !!f.onInteract } : null
        focusDebugName.value = f?.id ?? ''
        focusedTargetId.value = f && getTarget(f.id) ? f.id : null
      },
      onFocusScreen: (xPct, yPct, visible) => {
        const el = focusLabelEl.value
        if (!el) return
        el.style.opacity = visible && focus.value ? '1' : '0'
        el.style.left = `${xPct}%`
        el.style.top = `${yPct}%`
      }
    },
    buildGauntletWorld
  )
  const world = engine.getWorld() as GauntletWorld
  if (import.meta.env.DEV) validateWorld('gauntlet', world.colliders)
  colliderOverlay = makeColliderOverlay(world.colliders)
  colliderOverlay.visible = showColliders.value
  world.group.add(colliderOverlay)
  engine.player.x = stationX(0)
  engine.player.z = 3
  engine.player.yaw = 0
  registerStationInteractables(world)
  spawnStation1Items()
  setupStation2(world)
  setupStation3(world)
  setupStation4(world)
  setupStation5(world)
  setupStation6(world)
  // ── REALISTIC-NPC EXPERIMENT ("Real Man") — remove by deleting this block
  //    plus src/dream/realman/ (his dialogues register inside spawnRealMan) ──
  realMan = spawnRealMan({
    worldGroup: world.group,
    x: stationX(6) + 4.5,
    z: 3.5, // open ground south of the walkway — room for his showcase run
    playerPos: () => ({ x: engine?.player.x ?? 0, z: engine?.player.z ?? 0 }),
    talkPrompt: () => t('dream.actions.talk')
  })
  if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).__realman = {
    info: () => realMan?.info(),
    pose: (state: string | null, p = 0) => realMan?.qaPose(state as never, p),
    demo: () => realMan?.qaDemo()
  }
  setupStation7(world)
  setupStation8(world)
  setupStation9(world)
  setupStation10(world)
  setupStation11(world)
  setupStation12(world)
  buildBestiary(world)
  combat = createPlayerCombat({
    engine: () => engine,
    playSound: (n, r, p) => playSound(n, r, p),
    spawnProjectile,
    findSpellTarget,
    onTargetReact: reactTarget,
    onWeaponModeChange,
    onFeedback: (key) => toast(t(`dream.combat.${key}`)),
    onOutcome: (outcome, damage, crit, targetId) => {
      if (outcome === 'parried') toast(t('dream.combat.parried'))
      else if ((outcome === 'dead' || outcome === 'ko' || outcome === 'hit') && targetId) floatDmgAt(targetId, damage, crit)
    },
    onPlayerDeath
  })
  combatRef.value = combat
  engine.setPaused(isSimPaused.value)
  engine.start()
  applyCameraKeys()
  cheatDispose = installCheatListener((on) => toast(on ? 'Cheat mode ON — focus shows object names' : 'Cheat mode OFF'))
  bindEditor(engine, 'gauntlet')
  setDoorTexts(() => ({ // i18n for placement-door prompts (rich houses placed here)
    open: t('dream.town.doorOpen'), close: t('dream.town.doorClose'),
    locked: t('dream.mobsi.locked'), pick: t('dream.town.doorPick'),
    noPicks: t('dream.mobsi.noLockpicks')
  }))
  // i18n "[E] Create spell" for a placed crystal ball (spellcraft station)
  setStationText((kind) => (kind === 'spellCrystal' && spellcraftEnabled() ? t('dream.spellcraft.create') : null))
  restorePlacements() // re-spawn any editor-placed objects saved for this scene
  editorDispose = installEditorListener((on) => { toast(on ? 'Level editor ON — pick an object, aim, press G' : 'Level editor OFF'); if (on && document.pointerLockElement) document.exitPointerLock() })
  document.addEventListener('pointerlockchange', onPointerLockChange)
  window.addEventListener('keydown', onInventoryKey)

  // QA handle for smoke scripts + manual console testing
  // TESTING: the gauntlet is the spell proving-ground — grant EVERY spell (all
  // four trees) as both rune and scroll, unlock all magic circles, and drop in
  // the spell bag, so any rune/scroll can be cast and inspected here.
  for (const s of Object.values(SPELLS)) {
    if (s.runeItem && countOf(s.runeItem) < 1) addItem(s.runeItem, 1)
    if (s.scrollItem && countOf(s.scrollItem) < 10) addItem(s.scrollItem, 10)
  }
  if (playerStats.value.magicCircle < 6) setAttribute('magicCircle', 6)
  if (countOf('itmi_bagSpells') < 1) addItem('itmi_bagSpells', 1)
  ;(window as unknown as { __gauntlet?: unknown }).__gauntlet = {
    teleport,
    setClock,
    setStat: setAttribute,
    addStat: addAttribute,
    setSkill: (s: SkillId, v: number) => setSkill(s, v),
    giveItem: (id: string, count = 1) => {
      if (addItem(id, count)) lootToast(`+ ${itemName(id, count)}`)
      else toast(`unknown item id: ${id}`)
    },
    toggleInventory,
    setDetail: setDetailLevel,
    setCombatMode: (m: 'notr' | 'classic') => { combatRuleset.value = m },
    agent: (id: string) => agentManager.get(id),
    setSneaking: (v: boolean) => { sneaking.value = v },
    beastState: () => beastState.value,
    jumpToHour,
    spawnArena,
    fighter: (id: string) => fightManager.get(id),
    fighters: () => fightManager.all().map((f) => ({ id: f.targetId, tactic: f.tactic.id, counts: f.vars.counts, enemy: f.enemy })),
    commitCrime,
    factionFine: () => factionFine(CRIME_FACTION),
    isHostile: () => isFactionHostile(CRIME_FACTION),
    toggleJournal: () => { showJournal.value = !showJournal.value },
    questState: (id: string) => questState(id),
    hasQuest: (id: string) => hasQuest(id),
    activeQuests: () => activeQuests.value.map((q) => ({ id: q.id, entries: q.entries.length })),
    advanceChapter: () => advanceChapter(),
    chapter: () => chapter.value,
    dismissChapterCard: onChapterCardDismiss,
    killHuntWolves: () => { for (const id of wolfHuntTargets) { const tgt = getTarget(id); if (tgt) applyHit(tgt, 999, false) } },
    resetStation3,
    resetStation4,
    projectileHits,
    grantXp,
    projectileProbe: () => projectiles.map((pr) => ({
      x: pr.mesh.position.x, y: pr.mesh.position.y, z: pr.mesh.position.z, life: pr.life
    })),
    stuckArrowProbe: () => [...stuckArrows.keys()].map((id) => {
      const it = getInteractable(id)
      return { id, x: it?.x ?? 0, z: it?.z ?? 0 }
    }),
    getTarget,
    combat: () => combatRef.value,
    stats: playerStats,
    stations: GAUNTLET_STATIONS,
    events: gameEvents,
    // editor QA: list the live placements / remove one by its placement id
    placedProps,
    removePlaced
  }
  // same QA engine handle the other scenes expose (headless probes/screenshots)
  ;(window as unknown as Record<string, unknown>).__dreamEngine = engine

  // per-world STARTUP hook — scripted events for the gauntlet test scene
  runWorldStartup('gauntlet', {
    playerLevel: playerStats.value.level,
    deepestFloor: deepestFloor.value,
    clockHour: clockHour.value,
    spawnAhead: (dist) => ({ x: engine!.player.x - Math.sin(engine!.player.yaw) * dist, z: engine!.player.z - Math.cos(engine!.player.yaw) * dist }),
    engine,
    world,
    toast
  })
  endWorldTransition() // clear the between-worlds loading cover — the scene is built
})

onUnmounted(() => {
  setSelfAnchor(null) // stop resolving self-numbers against this scene's engine
  realMan?.dispose() // REALISTIC-NPC EXPERIMENT
  realMan = null
  cheatDispose?.()
  editorDispose?.()
  clearEditor()
  clearFires()
  window.removeEventListener('keydown', onInventoryKey)
  document.removeEventListener('pointerlockchange', onPointerLockChange)
  if (document.pointerLockElement) document.exitPointerLock()
  combat?.dispose()
  combat = null
  combatRef.value = null
  clearTargets()
  targetAnims.clear()
  clearBarks()
  clearDialogues()
  offTrainer()
  offCraft()
  clearSpellTestToast()
  offSpellTest()
  removeLightOrb()
  offLightOrb()
  setStationText(null)
  closeTrade()
  summonAlly?.despawn(false) // the ally never outlives its scene
  summonAlly = null
  offSummon()
  agentManager.clear()
  fightManager.clear()
  agentSprites?.dispose()
  agentSprites = null
  villagerAnchors.length = 0
  bestiaryIds.clear()
  bestiaryEngaged.clear()
  bestiaryHome.clear()
  arenaAgentIds.length = 0
  crimeWitnesses.length = 0
  privateZone = null
  wolfHuntTargets = []
  clearInteractables()
  delete (window as unknown as { __gauntlet?: unknown }).__gauntlet
  engine?.dispose()
  engine = null
})
</script>

<template lang="pug">
  div.gauntlet-scene.relative.w-screen.overflow-hidden.select-none(class="h-screen h-dvh bg-[#05080f]")
    canvas.dream-canvas.block.absolute.inset-0.w-full.h-full.touch-none(
      ref="canvasRef"
      @click="onCanvasClick"
      @contextmenu.prevent
    )

    //- day/night darkening overlay (over the unlit scene)
    div.absolute.inset-0.pointer-events-none(class="mix-blend-multiply transition-opacity duration-1000" :style="nightStyle")
    //- torch light pool (warm radial glow that lifts the darkness near you)
    div.torch-glow.absolute.inset-0.pointer-events-none(class="transition-opacity duration-300" :style="torchGlowStyle")

    //- ── HUD ────────────────────────────────────────────────────────────
    div.absolute.inset-0.pointer-events-none
      div.dream-crosshair.absolute(class="left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2")

      //- spell CHARGE VFX: a growing, pulsing ring at screen centre in the
      //- spell's colour while the player charges a cast
      div.cast-charge.absolute(
        v-if="charging && weaponMode === 'magic'"
        class="left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
        :style="{ '--spell': chargeColor }"
      )
        div.cast-ring
        div.cast-ring.cast-ring-2
        div.cast-core
      //- CAST BURST: a quick flash on release
      div.cast-burst.absolute(
        v-if="castFlashTick > 0"
        :key="castFlashTick"
        class="left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
        :style="{ '--spell': chargeColor }"
      )

      //- SVM barks — floating pixel lines above NPC heads (no world freeze)
      div.absolute(
        v-for="bark in activeBarks"
        :key="bark.id"
        v-show="barkScreen[bark.id] && barkScreen[bark.id].visible"
        class="-translate-x-1/2 -translate-y-full"
        :style="{ left: (barkScreen[bark.id] ? barkScreen[bark.id].x : 0) + '%', top: (barkScreen[bark.id] ? barkScreen[bark.id].y : 0) + '%' }"
      )
        div.dream-bubble(class="!text-xs whitespace-nowrap") {{ t(bark.textKey) }}

      //- floating focus label (moved per-frame via direct style writes)
      div.absolute.pointer-events-none.text-center(
        ref="focusLabelEl"
        class="-translate-x-1/2 -translate-y-full transition-opacity duration-100"
        style="opacity: 0"
      )
        div.dream-text(v-if="focus") {{ focus.name }}
        div.dream-text(v-if="focus && focus.prompt" class="!text-xs opacity-80")
          | {{ (isTouch || !focus.actionable) ? focus.prompt : `[E] ${focus.prompt}` }}
        div.dream-text.g-focus-debug(v-if="debugMode && focusDebugName" class="!text-xs") {{ focusDebugName }}

      //- clock (top-center)
      div.dream-text.absolute.left-0.right-0.text-center(
        :style="{ top: 'calc(0.75rem + env(safe-area-inset-top, 0px))' }"
      ) {{ clockText }}

      //- title (top-left, desktop only — collides with the clock on 320px)
      div.dream-text.absolute(
        class="!text-xs opacity-70 hidden sm:block"
        :style="{\
          top: 'calc(0.75rem + env(safe-area-inset-top, 0px))',\
          left: 'calc(0.75rem + env(safe-area-inset-left, 0px))'\
        }"
      ) FEATURE GAUNTLET

      //- toasts (bottom-center)
      div.absolute.left-0.right-0.flex.flex-col.items-center.gap-1(
        :style="{ bottom: 'calc(7rem + env(safe-area-inset-bottom, 0px))' }"
      )
        TransitionGroup(name="dream-fade")
          div.dream-bubble(v-for="tst in toasts" :key="tst.id" class="!text-xs") {{ tst.text }}

      //- enemy HP bar (G2: focused enemy, top-center under the clock)
      div.absolute.flex.justify-center.left-0.right-0(
        v-if="enemyBar"
        :style="{ top: 'calc(2.6rem + env(safe-area-inset-top, 0px))' }"
      )
        div.hp-frame(class="w-[40vw] max-w-[16rem]")
          div.hp-fill.hp-fill-enemy(:style="{ width: (enemyBar.hpMax ? (enemyBar.hp / enemyBar.hpMax) * 100 : 0) + '%' }")
          div.dream-text.hp-ko(v-if="enemyBar.ko" class="!text-[0.6rem]") KO

      //- player HP + mana bars (G2: bottom-left)
      div.absolute.flex.flex-col.gap-1(
        :style="{\
          bottom: 'calc(4.6rem + env(safe-area-inset-bottom, 0px))',\
          left: 'calc(0.75rem + env(safe-area-inset-left, 0px))'\
        }"
      )
        div.hp-frame(class="w-[30vw] max-w-[12rem]")
          div.hp-fill(:style="{ width: playerHpPct + '%' }")
        div.hp-frame(class="w-[30vw] max-w-[12rem] !h-[0.55rem]")
          div.hp-fill.hp-fill-mana(:style="{ width: playerManaPct + '%' }")

      //- sneak indicator
      div.dream-text.absolute(
        v-if="sneaking"
        class="!text-xs text-cyan-200"
        :style="{\
          bottom: 'calc(7rem + env(safe-area-inset-bottom, 0px))',\
          left: 'calc(0.75rem + env(safe-area-inset-left, 0px))'\
        }"
      ) {{ t('dream.ai.sneaking') }}

      //- combat mode indicator (ammo count / selected spell)
      div.dream-text.absolute(
        v-if="modeIndicator"
        class="!text-sm"
        :style="{\
          bottom: 'calc(2.6rem + env(safe-area-inset-bottom, 0px))',\
          right: 'calc(4rem + env(safe-area-inset-right, 0px))'\
        }"
      ) {{ modeIndicator }}

      //- held-weapon overlay (retro-FPS style, swings on attack)
      div.weapon-overlay(
        v-if="weaponDrawn"
        :key="swingTick"
        :class="{ 'wo-swing': swingTick > 0, 'wo-block': blocking, 'wo-charge': charging }"
      )
        //- slash arc that sweeps across the screen on a melee swing
        div.wo-slash(v-if="swingTick > 0 && !blocking && (weaponMode === 'melee')")
        img.wo-img(v-if="weaponOverlaySrc" :src="weaponOverlaySrc" alt="")
        div.wo-fist(v-else) ✊

    //- settings / ESC menu (pauses the game)
    SettingsMenu(:open="showSettings" @close="showSettings = false" @exit="onExitGame")

    div.absolute.inset-0.pointer-events-none
      //- torch viewmodel (held in the off-hand, flickering)
      div.torch-vm(v-if="torchDrawn")
        div.torch-stick
        div.torch-flame

      //- consumable hotbar (F1-F4)
      div.hotbar.absolute.flex.gap-1(
        :style="{\
          bottom: 'calc(0.6rem + env(safe-area-inset-bottom, 0px))',\
          left: '50%',\
          transform: 'translateX(-50%)'\
        }"
      )
        div.hotbar-slot(v-for="s in 8" :key="s" :class="{ 'hotbar-empty': hotbarCount(s - 1) === 0 }")
          div.hotbar-key F{{ s }}
          img.hotbar-icon(v-if="hotbarItem(s - 1)" :src="prependBaseUrl(`/images/dream/item-${itemDef(hotbarItem(s - 1)).icon}${detailAssetSuffix}.png`)" alt="")
          span.hotbar-count(v-if="hotbarCount(s - 1) > 0") {{ hotbarCount(s - 1) }}

    //- ── stats debug panel (top-right) ──────────────────────────────────
    div.absolute.pointer-events-auto(
      :style="{\
        top: 'calc(0.75rem + env(safe-area-inset-top, 0px))',\
        right: 'calc(0.75rem + env(safe-area-inset-right, 0px))'\
      }"
    )
      button.gauntlet-btn(@click="showStats = !showStats") {{ showStats ? '×' : 'STATS' }}
      div.gauntlet-panel.mt-1(v-if="showStats")
        div HP {{ playerStats.hp }}/{{ playerStats.hpMax }} · MP {{ playerStats.mana }}/{{ playerStats.manaMax }}
        div STR {{ playerStats.strength }} · DEX {{ playerStats.dexterity }}
        div LVL {{ playerStats.level }} · XP {{ playerStats.xp }} · LP {{ playerStats.lp }}
        div Gold {{ goldCount }}
        div.mt-1.opacity-70 1H {{ playerStats.skills.oneHand }}% · 2H {{ playerStats.skills.twoHand }}%
        div.opacity-70 Bow {{ playerStats.skills.bow }}% · Xbow {{ playerStats.skills.crossbow }}%
        div.mt-1.flex.flex-wrap.items-center.gap-1
          span.opacity-70.mr-1 Clock
          button.gauntlet-btn(v-for="s in [1, 10, 60]" :key="s" :class="{ 'ring-1 ring-white': clockSpeed === s }" @click="clockSpeed = s") ×{{ s }}
        div.mt-1.flex.flex-wrap.items-center.gap-1
          span.opacity-70.mr-1 Detail
          button.gauntlet-btn(
            v-for="lvl in DETAIL_LEVELS"
            :key="lvl"
            :class="{ 'ring-1 ring-white': detailLevel === lvl }"
            @click="setDetailLevel(lvl)"
          ) {{ lvl === 'low' ? 'L' : lvl === 'medium' ? 'M' : 'H' }}
        div.mt-1.flex.flex-wrap.items-center.gap-1
          span.opacity-70.mr-1 Rules
          button.gauntlet-btn(
            v-for="m in ['notr', 'classic']"
            :key="m"
            :class="{ 'ring-1 ring-white': combatRuleset === m }"
            @click="combatRuleset = m"
          ) {{ m === 'notr' ? 'NotR' : 'Classic' }}
          button.gauntlet-btn(@click="resetStation3") Reset S3
          button.gauntlet-btn(@click="resetStation4") Reset S4
        div.mt-1.flex.flex-wrap.items-center.gap-1
          span.opacity-70.mr-1 Set hour
          button.gauntlet-btn(v-for="h in [3, 8, 14, 23]" :key="h" @click="jumpToHour(h)") {{ h }}:00
          button.gauntlet-btn(:class="{ 'ring-1 ring-white': sneaking }" @click="sneaking = !sneaking") Sneak
        div.mt-1.flex.flex-wrap.items-center.gap-1
          span.opacity-70.mr-1 Arena
          button.gauntlet-btn(@click="spawnArena('rookie')") Rookie
          button.gauntlet-btn(@click="spawnArena('master')") Master
          button.gauntlet-btn(@click="spawnArena('wolves')") Wolves
          button.gauntlet-btn(@click="spawnArena('duel')") Duel
        div.mt-1.flex.flex-wrap.items-center.gap-1
          span.opacity-70.mr-1 Journal
          button.gauntlet-btn(@click="showJournal = !showJournal") Log (J)
          button.gauntlet-btn(@click="advanceChapter()") Ch. {{ chapter + 1 }}

    //- ── teleport bar (desktop: bottom-center; touch: top, clear of the
    //- joystick/jump zones) ───────────────────────────────────────────────
    div.absolute.left-0.right-0.flex.justify-center.pointer-events-auto(
      :style="isTouch\
        ? { top: 'calc(2.6rem + env(safe-area-inset-top, 0px))' }\
        : { bottom: 'calc(0.75rem + env(safe-area-inset-bottom, 0px))' }"
    )
      div.flex.flex-wrap.justify-center.gap-1.px-2(class="max-w-[92vw]")
        button.gauntlet-btn(
          v-for="st in GAUNTLET_STATIONS"
          :key="st.n"
          :title="st.title"
          @click="teleport(st.n)"
        ) {{ st.n }}

    //- mobile combat buttons: mode toggles / attack / block
    template(v-if="isTouch")
      button.absolute.pointer-events-auto.touch-none.rounded-full.border-2.flex.items-center.justify-center.dream-text(
        class="w-12 h-12 border-white/30 bg-white/10 active:bg-white/25 !text-lg"
        :class="{ 'ring-2 ring-yellow-300': combatMode === 'melee' }"
        :style="{\
          bottom: 'calc(17rem + env(safe-area-inset-bottom, 0px))',\
          right: 'calc(1.5rem + env(safe-area-inset-right, 0px))'\
        }"
        aria-label="melee"
        @pointerdown.prevent="combatRef && combatRef.setMode('melee')"
      ) ⚔
      button.absolute.pointer-events-auto.touch-none.rounded-full.border-2.flex.items-center.justify-center.dream-text(
        class="w-12 h-12 border-white/30 bg-white/10 active:bg-white/25 !text-lg"
        :class="{ 'ring-2 ring-yellow-300': combatMode === 'ranged' }"
        :style="{\
          bottom: 'calc(17rem + env(safe-area-inset-bottom, 0px))',\
          right: 'calc(5.5rem + env(safe-area-inset-right, 0px))'\
        }"
        aria-label="ranged"
        @pointerdown.prevent="combatRef && combatRef.setMode('ranged')"
      ) 🏹
      button.absolute.pointer-events-auto.touch-none.rounded-full.border-2.flex.items-center.justify-center.dream-text(
        class="w-12 h-12 border-white/30 bg-white/10 active:bg-white/25 !text-lg"
        :class="{ 'ring-2 ring-yellow-300': combatMode === 'magic' }"
        :style="{\
          bottom: 'calc(17rem + env(safe-area-inset-bottom, 0px))',\
          right: 'calc(9.5rem + env(safe-area-inset-right, 0px))'\
        }"
        aria-label="magic"
        @pointerdown.prevent="combatRef && combatRef.selectSpell('fireBolt')"
      ) ✨
      template(v-if="weaponDrawn")
        button.absolute.pointer-events-auto.touch-none.rounded-full.border-2.flex.items-center.justify-center.dream-text(
          class="w-16 h-16 border-red-300/50 bg-red-400/15 active:bg-red-400/30 !text-xl"
          :style="{\
            bottom: 'calc(21.5rem + env(safe-area-inset-bottom, 0px))',\
            right: 'calc(1.5rem + env(safe-area-inset-right, 0px))'\
          }"
          aria-label="attack"
          @pointerdown.prevent="combatRef && combatRef.primaryDown()"
          @pointerup.prevent="combatRef && combatRef.primaryUp()"
          @pointercancel="combatRef && combatRef.primaryUp()"
        ) ⚡
        button.absolute.pointer-events-auto.touch-none.rounded-full.border-2.flex.items-center.justify-center.dream-text(
          v-if="combatMode === 'melee'"
          class="w-12 h-12 border-blue-300/50 bg-blue-400/15 active:bg-blue-400/30 !text-lg"
          :style="{\
            bottom: 'calc(21.5rem + env(safe-area-inset-bottom, 0px))',\
            right: 'calc(6.5rem + env(safe-area-inset-right, 0px))'\
          }"
          aria-label="block"
          @pointerdown.prevent="combatRef && combatRef.setBlocking(true)"
          @pointerup.prevent="combatRef && combatRef.setBlocking(false)"
          @pointercancel="combatRef && combatRef.setBlocking(false)"
        ) 🛡

    //- interact button (mobile, only while something is focused)
    button.absolute.pointer-events-auto.touch-none.rounded-full.border-2.flex.items-center.justify-center.dream-text(
      v-if="isTouch && focus && focus.prompt"
      class="w-16 h-16 border-yellow-200/60 bg-yellow-200/15 active:bg-yellow-200/30 !text-xl"
      :style="{\
        bottom: 'calc(7.5rem + env(safe-area-inset-bottom, 0px))',\
        right: 'calc(1.5rem + env(safe-area-inset-right, 0px))'\
      }"
      :aria-label="focus.prompt"
      @pointerdown.prevent="engine && engine.interact()"
    ) ✋

    DamageNumbers

    TouchControls(
      v-if="isTouch"
      @move="(x, y) => engine && engine.setTouchMove(x, y)"
      @look="(dx, dy) => engine && engine.addTouchLook(dx, dy)"
      @jump="engine && engine.pressJump()"
    )

    div.absolute.pointer-events-auto(
      :style="{\
        bottom: isTouch ? 'calc(12rem + env(safe-area-inset-bottom, 0px))' : 'calc(3rem + env(safe-area-inset-bottom, 0px))',\
        right: 'calc(0.75rem + env(safe-area-inset-right, 0px))'\
      }"
    )
      FMuteButton

    //- inventory bag button (TAB / I on desktop)
    button.absolute.pointer-events-auto.gauntlet-btn(
      class="!text-base !px-3 !py-1.5"
      :style="{\
        bottom: isTouch ? 'calc(12rem + env(safe-area-inset-bottom, 0px))' : 'calc(3rem + env(safe-area-inset-bottom, 0px))',\
        left: 'calc(0.75rem + env(safe-area-inset-left, 0px))'\
      }"
      :aria-label="t('dream.inv.title')"
      @click="toggleInventory"
    ) 🎒

    InventoryPanel(
      :open="showInventory"
      @close="showInventory = false"
      @drop="onDropItem"
      @feedback="toast"
    )

    LockpickPanel(
      :open="showLockpick"
      :sequence="lockpickSequence"
      @close="showLockpick = false"
      @unlocked="onLockpickUnlocked"
      @feedback="toast"
    )

    ContainerPanel(
      :open="showContainer"
      :mobsi-id="containerTarget"
      @close="showContainer = false"
      @taken="toast"
    )

    TrainerPanel(
      :open="showTrainer"
      :trainer="activeTrainer"
      @close="showTrainer = false"
      @feedback="toast"
    )

    CharacterSheet(
      :open="showSheet"
      @close="showSheet = false"
    )

    DialogueBox

    TradePanel

    SpellCraftPanel(:open="showSpellCraft" @close="showSpellCraft = false" @feedback="toast")
    MinigameHost(v-if="minigamesEnabled")

    CraftPanel(
      :open="showCraft"
      :station="craftStation"
      :station-name="craftStationName"
      @close="showCraft = false"
      @crafted="lootToast"
    )

    SleepOverlay(
      :open="showSleep"
      @close="showSleep = false"
      @sleep="onSleep"
    )

    LevelEditorPanel(v-if="editorMode")

    JournalPanel(
      :open="showJournal"
      @close="showJournal = false"
    )

    //- chapter title card
    Transition(name="dream-fade")
      div.fixed.inset-0.flex.items-center.justify-center(
        v-if="chapterCard.visible"
        class="z-[110] bg-black/80"
        @click="onChapterCardDismiss"
      )
        div.flex.flex-col.items-center.gap-2
          div.chapter-roman {{ t('dream.journal.chapter') }} {{ chapterCard.chapter }}
          div.chapter-tap {{ t('dream.actions.interact') }}
</template>

<style scoped lang="sass">
.dream-canvas
  image-rendering: pixelated
  image-rendering: crisp-edges

.dream-text, .dream-text :deep(*)
  font-family: var(--font-ui)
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
  &::before
    border-left: 2px solid #e8e8e8
    border-right: 2px solid #e8e8e8
    clip-path: polygon(0 0, 100% 0, 100% 30%, 0 30%, 0 70%, 100% 70%, 100% 100%, 0 100%)
  &::after
    border-top: 2px solid #e8e8e8
    border-bottom: 2px solid #e8e8e8
    clip-path: polygon(0 0, 30% 0, 30% 100%, 0 100%, 70% 0, 100% 0, 100% 100%, 70% 100%)

.dream-bubble
  font-family: var(--font-ui)
  font-weight: 700
  font-size: clamp(0.75rem, 2.2vmin, 0.95rem)
  color: #1a1a22
  background: #f4f1e4
  border: 2px solid #1a1a22
  border-radius: 0.6rem
  padding: 0.3rem 0.7rem
  max-width: min(82vw, 24rem)
  box-shadow: 3px 3px 0 rgba(0, 0, 0, 0.45)

.gauntlet-btn
  font-family: var(--font-ui)
  font-weight: 700
  font-size: 0.72rem
  color: #f2f2ee
  background: rgba(20, 28, 58, 0.85)
  border: 1px solid rgba(255, 255, 255, 0.35)
  border-radius: 0.35rem
  padding: 0.2rem 0.5rem
  cursor: pointer
  &:hover
    background: rgba(40, 52, 96, 0.9)
  &:active
    transform: scale(0.94)

.chapter-roman
  font-family: var(--font-ui)
  font-weight: 700
  font-size: clamp(1.6rem, 6vmin, 3rem)
  color: #e8b23a
  letter-spacing: 0.1em
  text-shadow: 3px 3px 0 #000, 0 0 30px rgba(232, 178, 58, 0.5)

.chapter-tap
  font-family: var(--font-ui)
  font-size: 0.72rem
  color: #f2f2ee
  opacity: 0.55

.gauntlet-panel
  font-family: var(--font-ui)
  font-weight: 700
  font-size: 0.7rem
  line-height: 1.35
  color: #f2f2ee
  background: rgba(10, 14, 30, 0.88)
  border: 1px solid rgba(255, 255, 255, 0.25)
  border-radius: 0.4rem
  padding: 0.5rem 0.65rem
  min-width: 11rem

.dream-fade-enter-active, .dream-fade-leave-active
  transition: opacity 0.3s ease
.dream-fade-enter-from, .dream-fade-leave-to
  opacity: 0

// ─── P3 combat HUD ───────────────────────────────────────────────────────
.hp-frame
  position: relative
  height: 0.85rem
  background: rgba(10, 10, 16, 0.75)
  border: 2px solid #1a1a22
  box-shadow: 0 0 0 1px rgba(232, 178, 58, 0.35), 2px 2px 0 rgba(0, 0, 0, 0.5)

.hp-fill
  height: 100%
  background: linear-gradient(180deg, #4fae3f, #2c6e22)
  transition: width 0.15s ease

.hp-fill-enemy
  background: linear-gradient(180deg, #c33f34, #7d1f18)

.g-focus-debug, .g-focus-debug :deep(*)
  color: #4aa8ff !important

.hp-fill-mana
  background: linear-gradient(180deg, #4a7fd4, #24448a)

.hp-ko
  position: absolute
  right: 0.25rem
  top: -0.1rem
  color: #ffd23c

// ── spell charge / cast VFX ──
.cast-charge
  width: 0
  height: 0

.cast-ring
  position: absolute
  left: 50%
  top: 50%
  width: 2.2rem
  height: 2.2rem
  margin: -1.1rem 0 0 -1.1rem
  border-radius: 9999px
  border: 3px solid var(--spell)
  opacity: 0.9
  box-shadow: 0 0 14px var(--spell), inset 0 0 10px var(--spell)
  animation: cast-ring-anim 0.9s ease-out infinite

.cast-ring-2
  animation-delay: 0.45s

.cast-core
  position: absolute
  left: 50%
  top: 50%
  width: 0.9rem
  height: 0.9rem
  margin: -0.45rem 0 0 -0.45rem
  border-radius: 9999px
  background: var(--spell)
  box-shadow: 0 0 22px 6px var(--spell)
  animation: cast-core-anim 0.7s ease-in-out infinite

.cast-burst
  width: 3rem
  height: 3rem
  margin: -1.5rem 0 0 -1.5rem
  border-radius: 9999px
  background: radial-gradient(circle, var(--spell) 0%, transparent 70%)
  animation: cast-burst-anim 0.35s ease-out forwards

@keyframes cast-ring-anim
  0%
    transform: scale(0.4)
    opacity: 0.9
  100%
    transform: scale(2.4)
    opacity: 0

@keyframes cast-core-anim
  50%
    transform: scale(1.4)

@keyframes cast-burst-anim
  0%
    transform: scale(0.5)
    opacity: 0.95
  100%
    transform: scale(3)
    opacity: 0

// ── torch light pool ──
.torch-glow
  background: radial-gradient(ellipse 55% 55% at 50% 58%, rgba(255, 170, 70, 0.55) 0%, rgba(255, 140, 50, 0.22) 35%, transparent 68%)
  mix-blend-mode: screen
  animation: torch-flicker 0.5s ease-in-out infinite

@keyframes torch-flicker
  0%, 100%
    filter: brightness(1)
  50%
    filter: brightness(1.12)

// ── torch viewmodel (off-hand) ──
.torch-vm
  position: absolute
  left: 8%
  bottom: 0
  width: 3rem
  height: 11rem
  transform: rotate(-14deg)
  animation: torch-sway 2.4s ease-in-out infinite

.torch-stick
  position: absolute
  left: 50%
  bottom: 0
  width: 0.5rem
  height: 8rem
  margin-left: -0.25rem
  background: linear-gradient(90deg, #4a3018, #6b4a24, #4a3018)
  border-radius: 0.2rem

.torch-flame
  position: absolute
  left: 50%
  top: 0
  width: 2.2rem
  height: 3rem
  margin-left: -1.1rem
  border-radius: 50% 50% 45% 45%
  background: radial-gradient(ellipse at 50% 70%, #fff2b0 0%, #ffb23a 45%, #ff6a20 80%, transparent 100%)
  filter: blur(1px) drop-shadow(0 0 14px rgba(255, 150, 60, 0.9))
  animation: torch-flame-anim 0.32s ease-in-out infinite

@keyframes torch-flame-anim
  0%, 100%
    transform: scaleY(1) scaleX(1)
  50%
    transform: scaleY(1.14) scaleX(0.92)

@keyframes torch-sway
  50%
    transform: rotate(-11deg) translateY(-2%)

// ── consumable hotbar ──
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
  font-family: var(--font-ui)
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
  font-family: var(--font-ui)
  font-weight: 700
  font-size: 0.6rem
  color: #fff
  text-shadow: 1px 1px 0 #000

.weapon-overlay
  position: absolute
  right: 6%
  bottom: -2%
  width: clamp(9rem, 26vmin, 15rem)
  height: clamp(9rem, 26vmin, 15rem)
  pointer-events: none
  transform: rotate(12deg)
  animation: wo-idle 2.6s ease-in-out infinite

.wo-img
  width: 100%
  height: 100%
  image-rendering: pixelated
  filter: drop-shadow(0 6px 8px rgba(0, 0, 0, 0.55))

.wo-fist
  font-size: clamp(5rem, 14vmin, 8rem)
  text-align: center
  line-height: 1.6

.wo-swing
  animation: wo-swing-anim 0.34s cubic-bezier(0.3, 0.9, 0.3, 1)

// a bright arc that sweeps across the view on a melee swing
.wo-slash
  position: absolute
  left: -60%
  top: 8%
  width: 150%
  height: 90%
  pointer-events: none
  border-radius: 50%
  border-top: 0.5rem solid rgba(255, 255, 255, 0.0)
  border-right: 0.5rem solid rgba(255, 255, 255, 0.85)
  border-bottom: 0.5rem solid rgba(200, 225, 255, 0.55)
  border-left: 0.5rem solid rgba(255, 255, 255, 0.0)
  filter: drop-shadow(0 0 6px rgba(180, 215, 255, 0.8))
  transform-origin: 60% 50%
  animation: wo-slash-anim 0.28s ease-out forwards

.wo-block
  transform: rotate(78deg) translate(6%, -14%)
  animation: none

.wo-charge
  animation: wo-charge-anim 0.7s ease-in-out infinite
  filter: drop-shadow(0 0 14px rgba(160, 200, 255, 0.9))

@keyframes wo-charge-anim
  50%
    transform: rotate(8deg) scale(1.07) translateY(-3%)

@keyframes wo-idle
  50%
    transform: rotate(12deg) translateY(1.5%)

@keyframes wo-swing-anim
  0%
    transform: rotate(34deg) translate(28%, 8%)
  30%
    transform: rotate(-62deg) translate(-34%, 4%)
  55%
    transform: rotate(-40deg) translate(-18%, 10%)
  100%
    transform: rotate(12deg)

@keyframes wo-slash-anim
  0%
    opacity: 0
    transform: rotate(60deg) scale(0.7)
  25%
    opacity: 1
  100%
    opacity: 0
    transform: rotate(-45deg) scale(1.1)
</style>
