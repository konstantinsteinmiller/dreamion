<script setup lang="ts">
import * as THREE from 'three'
import { cutoutMaterial } from '@/dream/textures'
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter, useRoute } from 'vue-router'
import { DreamEngine } from '@/dream/engine'
import { buildDreamisWorld, type DreamisWorld, type DreamisTree, type WorldTreeKind, type NpcSpot } from '@/dream/dreamisWorld'
import { setSkyTime } from '@/dream/worldKit'
import { tweenRotY, DOOR_SWING_SEC } from '@/dream/tween'
import { buildIntroShip, INTRO_SHIP_DECK_Y, INTRO_SHIP_SINK } from '@/dream/introShip'
import { isGamePaused } from '@/use/useGamePause'
import { startGameplay, stopGameplay } from '@/use/useCrazyGames'
import useSounds, { startAmbientMusic, stopAmbientMusic } from '@/use/useSound'
import { lootToast } from '@/use/useLootToasts'
import { mobileCheck } from '@/utils/function'
import { detailLevel } from '@/use/useDetailLevel'
import { prependBaseUrl } from '@/utils/function'
import { detailAssetSuffix } from '@/use/useDetailLevel'
// game systems
import { registerInteractable, unregisterInteractable, clearInteractables, getInteractable, type Interactable } from '@/game/interactables'
import MinigameHost from '@/components/game/MinigameHost.vue'
import { minigamesEnabled, openPicker, minigameActive } from '@/game/systems/minigames'
import { playerStats } from '@/game/stats'
import { effectiveStat, equipped, equipItem, unequipItem } from '@/game/systems/equipment'
import { tickBuffs, speedMultiplier, clearBuffs } from '@/game/systems/buffs'
import { goldCount, addGold, addItem, countOf, inventory, removeItem } from '@/game/systems/inventory'
import { grantLp, grantXp } from '@/game/systems/progression'
import { defineTree, chopStep, treeState } from '@/game/systems/lumber'
import { townMap, mapById } from '@/game/data/maps'
import { tickLookHint, lookHintDone } from '@/game/systems/lookHint'
import { bookById } from '@/game/data/books'
import { ALL_G2_PROPS } from '@/dream/g2props'
import { hasGuestPass, grantGuestPass, INN_NIGHT_COST, INN_PASS_COST, refreshSomeBounties } from '@/game/systems/guild'
import { itemDef } from '@/game/data/items'
import { tickFires, clearFires } from '@/dream/fireMesh'
import { tickPortals, clearPortals } from '@/dream/portalMesh'
import { sleepUntil } from '@/game/systems/crafting'
import { spawnForage, forageItemId, spawnDrop } from '@/game/systems/forage'
import { isForageAvailable } from '@/game/systems/forageState'
import type { StationKind } from '@/game/data/recipes'
import CraftPanel from '@/components/game/CraftPanel.vue'
import SpellCraftPanel from '@/components/game/SpellCraftPanel.vue'
import { spellcraftEnabled } from '@/game/systems/spellcraft'
import SleepOverlay from '@/components/game/SleepOverlay.vue'
import { createPlayerCombat, type PlayerCombat, type ProjectileSpawn } from '@/game/usePlayerCombat'
import { allTargets, applyHit, resistOf, isLethalType, type HitOutcome } from '@/game/combat/targets'
import type { DamageType } from '@/game/defs/ItemDef'
import { rangedDamage, spellDamage, piercedResist } from '@/game/systems/combat'
import { spellDef } from '@/game/data/spells'
import { fightManager, TACTICS } from '@/game/ai/fightManager'
import { spawnSummonAlly, type SummonedAlly } from '@/game/ai/summonAlly'
import { debugMode, showColliders, installCheatListener } from '@/game/systems/debug'
import { editorMode, editorSelected, installEditorListener, bindEditor, placeSelected, clearEditor, tickEditorPreview, rotatePreview, restorePlacements, registerSceneDefaults, grabFocused, dropHeld, deleteHeld, isHolding, removePlaced, isPlaced, placedProps, HOUSE_PROP_IDS, setHouseSignResolver, setDoorTexts, setBookStandTexts, setBedText, setChestText, setStationText, openPlacedDoor, placedLectern, assignBookToPlacement, placedChest, setChestLoot, setContainerLoot, containerLootFor, registerContainerLootBase } from '@/game/systems/levelEditor'
import { setHousingChestText } from '@/game/systems/housing'
import ChestEditorModal from '@/components/game/ChestEditorModal.vue'
import { awardFirstRead } from '@/game/systems/booksRead'
import BookStandPicker from '@/components/game/BookStandPicker.vue'
import { WORLD_PLACEMENTS, WORLD_FURNISH_VERSION, WORLD_CONTAINER_LOOT } from '@/dream/worldFurnishings'
import LevelEditorPanel from '@/components/game/LevelEditorPanel.vue'
import HousePurchasePanel from '@/components/game/HousePurchasePanel.vue'
import HousingEditor from '@/components/game/HousingEditor.vue'
import {
  bindHousing, syncHouses, houseContaining, nearestHouseTo, isOwned, hasAnyFurniture,
  houseIdAt, buyHouse, buyFurniture, sellHouse, setFurnitureNamer, FURNITURE, housePrice,
  activeHouseId, housingEditorActive, placeHousingSelected, grabHousing, dropHousing,
  deleteHousingHeld, removeHousing, isHoldingHousing, isPlacedHousing, rotateHousing,
  tickHousingPreview, clearHousing, housingSelected, housingPlacedIds,
  availableFurniture, ownedFurniture, housePlacements, interiorBoundsOf
} from '@/game/systems/housing'
import GuildBoardPanel from '@/components/game/GuildBoardPanel.vue'
import InnPanel from '@/components/game/InnPanel.vue'
import { validateWorld, makeColliderOverlay } from '@/dream/validateWorld'
import { separateBodies } from '@/game/ai/separation'
import { witnesses } from '@/game/systems/crime'
import { townWanted, townFine, chargeRaisedArms, chargeTownKill, payTownFine, witnessMurder, isMurderWitness, murderUnpaid, forgetMurderWitness, onTownFinePaid } from '@/game/systems/townArms'
import { isTownNpcDead, markTownNpcDead } from '@/game/systems/townDead'
import { npcLoadout, npcDrops, type NpcLoadout } from '@/game/ai/npcCombat'
import { BOW_MS, BOW_RELEASE } from '@/dream/bowAnim'
import { buildSpellMesh, orientSpell } from '@/dream/spellVfx'
import { registerDialogue, clearDialogues, startDialogue, dialogueActive, knowsDia } from '@/game/systems/dialogue'
import { GAUNTLET_DIALOGUES } from '@/game/data/dialogues'
import { TOWN_DIALOGUES } from '@/game/data/townDialogues'
import { NPC_DIALOGS } from '@/game/data/dialogs'
import { startTrade, tradeActive, closeTrade } from '@/game/systems/trade'
import { chapterCard, dismissChapterCard } from '@/game/systems/chapter'
import { tickClock, clockHour, clockMinute, setClock, clockSpeed } from '@/game/clock'
import { NpcAgent } from '@/game/ai/agent'
import { getAiState, setStatesWaynet } from '@/game/ai/states'
import { agentManager } from '@/game/ai/manager'
import { AgentSpriteSet } from '@/game/ai/agentSprites'
import { registerTarget, getTarget, clearTargets, type TargetState } from '@/game/combat/targets'
import { emitBark, tickBarks, activeBarks, clearBarks } from '@/game/systems/barks'
import { playSvm, clearSvm } from '@/game/systems/svm'
import { setSvmListener } from '@/game/systems/speech'
import { HERALD_SVM_IDS } from '@/game/data/svmLines'
import { useHotbarSlot, hotbarItem, hotbarCount } from '@/game/systems/hotbar'
import { npcLookVariant, npcLookTextures, MILITIA_TEXTURES } from '@/game/systems/npcLooks'
import { mobsiState, defineMobsi, tryOpenMobsi } from '@/game/systems/mobsi'
import type { InvEntry } from '@/game/systems/inventory'
import ContainerPanel from '@/components/game/ContainerPanel.vue'
import LockpickPanel from '@/components/game/LockpickPanel.vue'
import { isDoorLocked, doorLockSequence, markDoorPicked, tickLockWindow } from '@/game/systems/doorLocks'
import { quickSave, quickLoad } from '@/game/systems/persistence'
import { setScenePosProvider, consumePendingSpawn, writeSave } from '@/game/saves/saveSystem'
import { startAutosave } from '@/game/saves/useAutosave'
import { actionForEvent, bindToken, keybinds } from '@/game/systems/keybinds'
import { gameEvents } from '@/game/events'
import { deepestFloor } from '@/game/systems/dungeonProgress'
import { poisForWorld, placePoi, removePoi, type Poi } from '@/game/systems/poi'
import { buildPoiMarker } from '@/dream/poiMarkers'
import { runWorldStartup, worldVisitCount, setWorldFlag } from '@/game/systems/worldStartup'
import { bindPartyScene, unbindPartyScene, tickParty, partyCompanionShoot, notePlayerHitCompanion, partyBodies } from '@/game/systems/partyScene'
import { betrayCompanion } from '@/game/systems/party'
import { pendingRescue } from '@/game/systems/rescue'
import { endWorldTransition } from '@/use/useWorldTransition'
// panels
import FMuteButton from '@/components/atoms/FMuteButton.vue'
import TouchControls from '@/components/game/TouchControls.vue'
import InventoryPanel from '@/components/game/InventoryPanel.vue'
import MapOverlay from '@/components/game/MapOverlay.vue'
import BookOverlay from '@/components/game/BookOverlay.vue'
import CharacterSheet from '@/components/game/CharacterSheet.vue'
import TrainerPanel from '@/components/game/TrainerPanel.vue'
import { TRAINERS, type TrainerInfo } from '@/game/data/trainers'
import { TROPHY_TEACH_SKILL_IDS } from '@/game/data/dialogs/trophyTeachShared'
import { setPpTarget } from '@/game/systems/pickpocket'
import { pickpocketInfo } from '@/game/data/dialogs/pickpocketShared'
import JournalPanel from '@/components/game/JournalPanel.vue'
import DialogueBox from '@/components/game/DialogueBox.vue'
import SvmSubtitle from '@/components/game/SvmSubtitle.vue'
import DamageNumbers from '@/components/game/DamageNumbers.vue'
import { showHitAt, setSelfAnchor } from '@/game/systems/damageNumbers'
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
const route = useRoute()

const canvasRef = ref<HTMLCanvasElement | null>(null)
let engine: DreamEngine | null = null
let world: DreamisWorld | null = null
let agentSprites: AgentSpriteSet | null = null

const isTouch = mobileCheck() || (typeof window !== 'undefined' && 'ontouchstart' in window)
const isPointerLocked = ref(false)

// panels
const showInventory = ref(false)
const showSheet = ref(false)
const showTrainer = ref(false)
const activeTrainer = ref<TrainerInfo | null>(null)
const showJournal = ref(false)
// map (M) — the town parchment map, gated on owning it
const showMap = ref(false)
const activeMapId = ref<string | null>(null)
const mapPose = ref({ x: 0, z: 0, yaw: 0 })
// book / message-scroll reader (opened from the inventory)
const showBook = ref(false)
const activeBookId = ref<string | null>(null)
// draw-from-pocket viewmodel: an item slides up before its overlay opens
const drawingItem = ref<string | null>(null)
let drawTimer: number | undefined
const playDrawThen = (icon: string, then: () => void): void => {
  drawingItem.value = icon
  if (drawTimer) clearTimeout(drawTimer)
  drawTimer = window.setTimeout(() => { drawingItem.value = null; then() }, 300)
}
const openMapById = (mapId: string): void => {
  const def = mapById(mapId)
  if (!def) return
  if (countOf(def.itemId) < 1) { toast(t('dream.map.none')); return }
  // the map is a full-screen overlay — the browsable HUD panels hand off to it
  // (close so only one overlay shows). Runs AFTER the ownership check, so a
  // mapless M never closes them for nothing.
  showInventory.value = false
  showJournal.value = false
  if (document.pointerLockElement) document.exitPointerLock()
  mapPose.value = { x: engine?.player.x ?? 0, z: engine?.player.z ?? 0, yaw: engine?.player.yaw ?? 0 }
  activeMapId.value = mapId
  playDrawThen('map', () => { showMap.value = true })
}
// M in town always means the town map; toggle if already open
const openTownMap = (): void => { if (showMap.value) { showMap.value = false; return } openMapById(townMap().id) }
// open a book/scroll (from using its item) — leaves the inventory for the reader
const openBook = (bookId: string): void => {
  showInventory.value = false
  if (document.pointerLockElement) document.exitPointerLock()
  activeBookId.value = bookId
  // first time this book is read (from a bookstand OR the inventory) pays a fixed
  // XP bonus — once only, persisted; every later read pays nothing
  const award = awardFirstRead(bookId)
  if (award) lootToast(award.levels > 0 ? t('dream.progress.levelUp') : t('dream.progress.xpGain', { n: award.xp }))
  playDrawThen(bookById(bookId)?.kind === 'scroll' ? 'note' : 'book', () => { showBook.value = true })
}

// LEVEL-EDITOR bookstand binding: aim at a placed lectern + press R to pick which
// book it reads (or clear it back to decor). The binding rides on the placement
// descriptor, so it persists (and reaches every browser via "Save to code").
const showBookPicker = ref(false)
const bookPickerTargetId = ref('')
const bookPickerCurrent = computed(() => placedLectern(bookPickerTargetId.value)?.bookId)
const openBookStandPicker = (id: string): void => {
  if (!placedLectern(id)) { toast('Aim at a placed lectern to bind a book'); return }
  bookPickerTargetId.value = id
  if (document.pointerLockElement) document.exitPointerLock()
  showBookPicker.value = true
}
const assignBookStand = (bookId: string | null): void => {
  if (assignBookToPlacement(bookPickerTargetId.value, bookId)) {
    toast(bookId ? `Bookstand → ${t(`dream.books.${bookById(bookId)?.titleKey}`)}` : 'Bookstand cleared')
  }
  showBookPicker.value = false
  bookPickerTargetId.value = ''
}

// LevelEditor chest-fill: focus a chest/crate/barrel + R → pick items & amounts.
// Works on BOTH an editor-placed prop (loot rides the placement descriptor) and
// a hard-built world container (loot rides the container-loot override). Either
// way it persists + "Save to code" ships it to everyone.
const showChestEditor = ref(false)
const chestEditorTargetId = ref('')
const chestEditorKind = ref<'placement' | 'container'>('placement')
const chestEditorInitial = ref<InvEntry[]>([])
/** True when the focused interactable is a hard-built world container. */
const isWorldContainer = (id: string): boolean => !!world?.containers.some((c) => c.id === id)
/** Editable via R? A placed storage prop OR a hard-built world container. */
const chestFillable = (id: string): boolean => !!placedChest(id) || isWorldContainer(id)
const openChestEditor = (id: string): void => {
  if (placedChest(id)) {
    chestEditorKind.value = 'placement'
    chestEditorInitial.value = placedChest(id)!.loot
  } else if (isWorldContainer(id)) {
    chestEditorKind.value = 'container'
    chestEditorInitial.value = (mobsiState(id)?.loot ?? []).map((e) => ({ ...e }))
  } else {
    toast('Aim at a chest, crate or barrel to fill it'); return
  }
  chestEditorTargetId.value = id
  if (document.pointerLockElement) document.exitPointerLock()
  showChestEditor.value = true
}
const onChestLoot = (loot: InvEntry[]): void => {
  if (chestEditorKind.value === 'placement') setChestLoot(chestEditorTargetId.value, loot)
  else setContainerLoot(chestEditorTargetId.value, loot)
}

const showSettings = ref(false)
const torchDrawn = ref(false)

// ─── housing (buy / sell / furnish town houses) ───────────────────────────────
const showHousePanel = ref(false)
const housePanelHouseId = ref('')
const housePanelPropId = ref('')
// which owned house has had its sign read — the HousingEditor shows on entering it
const armedHouseId = ref('')
type PlacedHouse = { propId: string; x: number; z: number; rot: number; y: number }
const currentHouses = (): PlacedHouse[] => placedProps().filter((p) => HOUSE_PROP_IDS.includes(p.propId))
const refreshHouses = (): void => {
  syncHouses(currentHouses())
  if (armedHouseId.value && !isOwned(armedHouseId.value)) armedHouseId.value = ''
}
const onHouseChanged = (msg: string): void => {
  toast(msg)
  refreshHouses()
  if (isOwned(housePanelHouseId.value)) armedHouseId.value = housePanelHouseId.value // reading an owned sign arms the editor
}
const closeHousingEditor = (): void => { housingEditorActive.value = false; armedHouseId.value = '' }
// entering an owned+furnished+armed house shows the editor; leaving it hides it
const tickHousing = (): void => {
  if (!engine || editorMode.value) { if (housingEditorActive.value) housingEditorActive.value = false; return }
  const inside = houseContaining(engine.player.x, engine.player.z)
  if (housingEditorActive.value) {
    if (inside !== activeHouseId.value) housingEditorActive.value = false
    return
  }
  if (armedHouseId.value && inside === armedHouseId.value && hasAnyFurniture(armedHouseId.value)) {
    activeHouseId.value = armedHouseId.value
    housingEditorActive.value = true
  }
}

// focus HUD
const focusName = ref('')
const focusPrompt = ref('')
const focusScreen = ref({ x: 50, y: 50, visible: false })
const focusDebugName = ref('') // render-object name shown in blue when cheat/debug is on
const enemyBars = ref<Array<{ id: string; hp: number; hpMax: number; x: number; y: number }>>([])
const barkScreen = ref<Record<string, { x: number; y: number; visible: boolean }>>({})
let cheatDispose: (() => void) | null = null
let editorDispose: (() => void) | null = null
let colliderOverlay: THREE.Group | null = null
watch(showColliders, (v) => { if (colliderOverlay) colliderOverlay.visible = v })

const toasts = ref<{ id: number; text: string }[]>([])
let toastSeq = 0
const toast = (text: string): void => {
  const id = ++toastSeq
  toasts.value = [...toasts.value, { id, text }].slice(-4)
  window.setTimeout(() => { toasts.value = toasts.value.filter((x) => x.id !== id) }, 2600)
}

const hpPct = computed(() => Math.round((playerStats.value.hp / Math.max(1, effectiveStat('hpMax'))) * 100))
const manaPct = computed(() => Math.round((playerStats.value.mana / Math.max(1, effectiveStat('manaMax'))) * 100))

// ─── player combat (drawable in town — the militia reacts, see townArms) ──────
let combat: PlayerCombat | null = null
const combatRef = ref<PlayerCombat | null>(null)
const weaponIconSrc = computed(() => {
  const icon = combatRef.value?.weaponIcon
  return icon ? prependBaseUrl(`/images/dream/item-${icon}${detailAssetSuffix.value}.png`) : ''
})
const weaponMode = computed(() => combatRef.value?.mode ?? 'none')
// top-screen flash of the spell name on drawing/switching a spell (1.5 s)
const readiedSpellName = ref('')
let readiedTimer = 0
const flashSpellName = (spellId: string): void => {
  const s = spellDef(spellId)
  readiedSpellName.value = s ? t(`dream.spells.${s.nameKey}`) : ''
  if (readiedTimer) window.clearTimeout(readiedTimer)
  readiedTimer = window.setTimeout(() => { readiedSpellName.value = '' }, 1500)
}
const offSpellReadied = gameEvents.on('spell:readied', ({ spellId }) => flashSpellName(spellId))
/** The lumber axe is up: chopping borrows the melee viewmodel + avatar slots for
 *  the swing, since a tool is never `equipped` and so never `weaponDrawn`. The
 *  exact mirror of DungeonScene's `pickDrawn`. */
const axeDrawn = ref(false)
const fpArmSrc = computed(() =>
  prependBaseUrl(`/images/dream/fp-arm-${axeDrawn.value ? 'lumberaxe' : 'sword'}${detailAssetSuffix.value}.png`)
)
const charging = computed(() => combatRef.value?.charging ?? false)
const chargeProgress = computed(() => combatRef.value?.chargeProgress ?? 0)
// ammunition left for the DRAWN ranged weapon (arrows/bolts) — shown in the HUD
const ammoLeft = computed(() => combatRef.value?.ammoCount ?? 0)
const armed = computed(() => combatRef.value?.weaponDrawn ?? false)
const thirdPersonView = ref(false)
const vmSwinging = ref(false)
let vmSwingTimer: number | undefined
// While the axe is up it OWNS the avatar slots — a weapon watcher firing
// mid-swing would yank the tool out of the player's hand. `stowAxe` reasserts
// the real weapon when the tool goes away, so nothing is lost by skipping here.
watch(armed, (v) => {
  if (axeDrawn.value) return
  engine?.setArmed(v)
  if (v) engine?.setAvatarWeapon(combatRef.value?.weaponIcon ?? null, weaponMode.value)
})
// keep the third-person avatar holding the ACTUAL drawn weapon (sword/bow/rune)
watch([weaponMode, () => combatRef.value?.weaponIcon ?? null], ([mode, icon]) => {
  if (axeDrawn.value) return
  engine?.setAvatarWeapon(icon as string | null, mode)
})
// a melee weapon equipped (in the slot) hangs sheathed at the hip until drawn
watch(() => equipped.value.melee, (m) => engine?.setEquippedMelee(!!m))
watch(() => combatRef.value?.swingTick ?? 0, (v, o) => {
  if (v === o) return
  // ranged shots play the bow draw+loose; melee/magic use the swing arc
  if (weaponMode.value === 'ranged') engine?.drawBow()
  else engine?.swingWeapon()
  vmSwinging.value = true
  if (vmSwingTimer) clearTimeout(vmSwingTimer)
  vmSwingTimer = window.setTimeout(() => { vmSwinging.value = false }, 260)
})
// FLOATING DAMAGE NUMBER — project a world impact point to screen (white normal /
// orange crit); a melee hit resolves the target position from its id.
const floatDmg = (x: number, y: number, z: number, value: number, crit: boolean): void => {
  if (!engine || value <= 0) return
  const p = engine.projectToScreen(x, y, z)
  if (p.visible) showHitAt(p.xPct, p.yPct, value, crit)
}
const floatDmgAt = (targetId: string, value: number, crit: boolean): void => {
  const tg = getTarget(targetId)
  if (!tg) return
  const it = getInteractable(targetId) ?? getInteractable(`mob-${targetId}`)
  floatDmg(tg.x, (it?.labelY ?? 1.6) * 0.8, tg.z, value, crit)
}

const reactTarget = (id: string, outcome: HitOutcome): void => {
  agentSprites?.react(id, outcome === 'parried' ? 'block' : 'hit')
  // striking a party COMPANION: remember whose hand it was — a resulting
  // KO/death then burns the trust forever (partyScene's state hook)
  notePlayerHitCompanion(id)
  // a landed blow on a peaceful townsperson is an ASSAULT — the street mobs the
  // aggressor to knock him out. A fatal blow ('dead') escalates to a murder hunt
  // instead, handled by the victim's death hook (handleNpcDeath).
  if (outcome === 'hit' || outcome === 'ko') registerAssault(id)
}

// ─── projectiles (arrows + spell bolts) ──────────────────────────────────────
// `vsPlayer` arrows are loosed by enemy ARCHERS and carry `dmg` to the hero on
// impact (the player's own shots scan the NPC targets instead).
interface Proj { mesh: THREE.Object3D; vx: number; vy: number; vz: number; gravity: number; life: number; trackId?: string; payload: ProjectileSpawn['payload']; vsPlayer?: boolean; dmg?: number; hitType?: DamageType }
const projectiles: Proj[] = []
const buildProjMesh = (s: ProjectileSpawn): THREE.Object3D => {
  const g = new THREE.Group()
  if (s.kind === 'arrow') {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.7, 5), new THREE.MeshBasicMaterial({ color: 0x6a4a28, fog: false }))
    shaft.rotation.x = Math.PI / 2; g.add(shaft)
    const head = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.1, 5), new THREE.MeshBasicMaterial({ color: 0xcfd4dc, fog: false }))
    head.rotation.x = -Math.PI / 2; head.position.z = -0.4; g.add(head)
  } else if (s.payload.type === 'spell') {
    // each spell gets its OWN distinct shape family (spellVfx) — no two alike
    g.add(buildSpellMesh(s.payload.spellId))
  } else {
    g.add(new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 8), new THREE.MeshBasicMaterial({ color: s.color, fog: false })))
    g.add(new THREE.Mesh(new THREE.SphereGeometry(0.26, 8, 8), new THREE.MeshBasicMaterial({ color: s.color, fog: false, transparent: true, opacity: 0.3, depthWrite: false })))
  }
  return g
}
const spawnProjectile = (s: ProjectileSpawn): void => {
  if (!engine || !world) return
  const mesh = buildProjMesh(s)
  const p = engine.player
  mesh.position.set(p.x + s.dir.x * 0.5, p.y + 1.5, p.z + s.dir.z * 0.5)
  world.group.add(mesh)
  projectiles.push({ mesh, vx: s.dir.x * s.speed, vy: s.dir.y * s.speed, vz: s.dir.z * s.speed, gravity: s.gravity, life: 3, trackId: s.trackTargetId, payload: s.payload })
}
// An enemy ARCHER looses at the player: play the bow draw+release on its sprite,
// then loose the arrow at the release beat (matching the hero's timing) toward
// wherever the player is THEN. The arrow carries the archer's damage (vsPlayer).
const shootArrowAtPlayer = (id: string): void => {
  const a = agentManager.get(id)
  if (!a || !engine || !world) return
  agentSprites?.shoot(id)
  const dmg = npcLoadouts.get(id)?.damage ?? 8
  // a subdue archer's arrow can only KO (non-lethal type); a murder-witness's
  // flies to kill — mirrors the melee gating in engageFighter/playerHitType
  const hitType: DamageType = fightManager.get(id)?.damageType ?? 'pierce'
  window.setTimeout(() => {
    if (!engine || !world || getTarget(id)?.state !== 'alive') return
    const p = engine.player
    const fromY = (a.y ?? 0) + 1.4
    const dx = p.x - a.x, dy = p.y + 1.15 - fromY, dz = p.z - a.z
    const d = Math.hypot(dx, dy, dz) || 1
    const speed = 24
    const mesh = buildProjMesh({ kind: 'arrow' } as ProjectileSpawn)
    mesh.position.set(a.x, fromY, a.z)
    world.group.add(mesh)
    projectiles.push({ mesh, vx: (dx / d) * speed, vy: (dy / d) * speed, vz: (dz / d) * speed, gravity: 2, life: 3, payload: { type: 'arrow', weaponDamage: dmg }, vsPlayer: true, dmg, hitType })
    playSound('clash-2', 0.03, 1.5)
  }, BOW_MS * BOW_RELEASE)
}
const removeProjectile = (i: number): void => {
  const pr = projectiles[i]
  if (!pr || !world) return
  world.group.remove(pr.mesh)
  pr.mesh.traverse((o) => { const m = o as THREE.Mesh; if (m.geometry) m.geometry.dispose() })
  projectiles.splice(i, 1)
}
const updateProjectiles = (dt: number): void => {
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const pr = projectiles[i]!
    pr.life -= dt
    if (pr.life <= 0) { removeProjectile(i); continue }
    if (pr.trackId) {
      const tgt = getTarget(pr.trackId)
      if (tgt && tgt.state !== 'dead') {
        const sp = Math.hypot(pr.vx, pr.vy, pr.vz)
        const dx = tgt.x - pr.mesh.position.x, dy = 1 - pr.mesh.position.y, dz = tgt.z - pr.mesh.position.z
        const d = Math.hypot(dx, dy, dz) || 1
        const bl = Math.min(1, 6 * dt)
        pr.vx += (dx / d * sp - pr.vx) * bl; pr.vy += (dy / d * sp - pr.vy) * bl; pr.vz += (dz / d * sp - pr.vz) * bl
      }
    }
    pr.vy -= pr.gravity * dt
    pr.mesh.position.x += pr.vx * dt; pr.mesh.position.y += pr.vy * dt; pr.mesh.position.z += pr.vz * dt
    if (pr.payload.type === 'arrow') pr.mesh.lookAt(pr.mesh.position.x + pr.vx, pr.mesh.position.y + pr.vy, pr.mesh.position.z + pr.vz)
    else orientSpell(pr.mesh, pr.vx, pr.vy, pr.vz, dt)
    if (pr.mesh.position.y <= 0.05) { removeProjectile(i); continue }
    // ENEMY arrow → the hero: hit when it reaches the player's body column
    if (pr.vsPlayer) {
      const p = engine?.player
      if (p) {
        const dx = p.x - pr.mesh.position.x, dy = p.y + 1.1 - pr.mesh.position.y, dz = p.z - pr.mesh.position.z
        if (dx * dx + dy * dy + dz * dz <= 0.55) {
          combat?.damagePlayer(pr.dmg ?? 8, pr.hitType ?? 'pierce') // block/resist; type gates lethality (subdue archer → non-lethal)
          playSound('clash-1', 0.04, 0.7)
          removeProjectile(i)
        }
      }
      continue // an enemy arrow never damages other NPCs
    }
    for (const target of allTargets()) {
      if (target.state === 'dead') continue
      const dx = target.x - pr.mesh.position.x, dy = 0.9 - pr.mesh.position.y, dz = target.z - pr.mesh.position.z
      if (dx * dx + dy * dy + dz * dz > 0.5) continue
      let dmg = 0
      const projType: DamageType = pr.payload.type === 'arrow' ? 'pierce' : 'magic'
      if (pr.payload.type === 'arrow') dmg = rangedDamage(effectiveStat('dexterity'), pr.payload.weaponDamage, piercedResist(resistOf(target, 'pierce'), pr.payload.armorPierce)).damage
      else { const sp = spellDef(pr.payload.spellId); if (sp) dmg = spellDamage(sp.damage, resistOf(target, 'magic')).damage }
      // arrow (pierce) & spell (magic) are lethal types → a killing blow KILLS
      // the NPC outright rather than knocking out (see targets.ts#isLethalType)
      const outcome = applyHit(target, dmg, false, undefined, projType)
      reactTarget(target.id, outcome)
      floatDmg(pr.mesh.position.x, pr.mesh.position.y, pr.mesh.position.z, dmg, false) // arrows/spells → white
      playSound('clash-1', 0.03, pr.payload.type === 'spell' ? 1.5 : 1.1)
      removeProjectile(i)
      break
    }
  }
}
const findSpellTarget = (): string | null => {
  if (!engine) return null
  const p = engine.player
  const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw)
  let best: string | null = null, bestD = 30
  for (const target of allTargets()) {
    if (target.state === 'dead') continue
    const dx = target.x - p.x, dz = target.z - p.z
    const d = Math.hypot(dx, dz)
    if (d > 30 || d < 0.1) continue
    if ((dx * fx + dz * fz) / d < 0.85) continue
    if (d < bestD) { bestD = d; best = target.id }
  }
  return best
}

// ─── town justice (draw → warned → beaten down · attack → mobbed · murder → hunted) ──
const PLAYER_GUILD = 'none' // the player joins no guild → every townsperson is foreign
const npcGuild = new Map<string, string>()
const npcName = new Map<string, string>()
/** id → re-run the NPC's talk/focus interactable registration (dropped while the
 *  NPC is downed so the plunder prompt wins; restored when he stands up). */
const npcTalkReg = new Map<string, () => void>()
// per-NPC combat gear (weapon damage + tactic) and the spawn point each one
// leashes back to when it breaks off a chase
const npcLoadouts = new Map<string, NpcLoadout>()
const npcHome = new Map<string, { x: number; z: number }>()
const guildForKind = (kind: NpcSpot['kind']): string | undefined =>
  kind === 'guard' || kind === 'recruit' ? 'militia' : kind === 'prisoner' ? undefined : 'town'

let armsTimer = 0 // seconds the player has stayed armed among witnesses
let calmTimer = 0 // seconds since the confrontation last had cause
let armsStage = 0 // 0 calm · 1 warned · 2 drawn+closing · 3 attacking
const angryNpcs = new Set<string>()
// true while the current mob means to KILL (and rob) the player, not merely beat
// him unconscious — set by a witnessed murder, cleared when the mob stands down
let mobLethal = false
// TWO spoken warnings BEFORE any steel: the first the instant they see the drawn
// weapon, the second WARN2_AT later. WARN2_AT sits past the 3.2 s bark cooldown
// (was 3 s → a lone guard's 2nd warning got swallowed and he seemed to attack
// out of nowhere). Only when both warnings have gone unheeded (ATTACK_AT) do the
// blades come out — the draw + close-in is NO LONGER folded into warning #2.
const WARN2_AT = 4 // 2nd spoken warning
const ATTACK_AT = 9 // grace over: two warnings given, THEN draw + close + subdue
const HELP_RADIUS = 20 // how far the alarm carries to same-guild NPCs when the mob rallies
// how far a hunter chases before it gives up and heads home (like a dungeon
// monster's leash). Relentless while the blood-price is UNPAID; short once the
// fine is settled — a paid-off murderer is attacked on sight but not pursued.
const LEASH_UNPAID = 40
const LEASH_PAID = 14

/** Foreign, living townsfolk who can perceive the player right now. */
const foreignSeers = (px: number, pz: number, loud = true): NpcAgent[] => {
  const out: NpcAgent[] = []
  for (const a of npcAgents) {
    const g = npcGuild.get(a.id)
    if (!g || g === PLAYER_GUILD) continue
    const tg = getTarget(a.id)
    if (!tg || tg.state === 'dead' || tg.state === 'ko') continue // a downed/dead NPC neither sees nor fights
    if (witnesses(a.x, a.z, a.yaw, px, pz, { loud })) out.push(a)
  }
  return out
}

const nearestAngry = (px: number, pz: number): NpcAgent | null => {
  let best: NpcAgent | null = null, bd = Infinity
  for (const a of npcAgents) {
    if (!angryNpcs.has(a.id)) continue
    const d = (a.x - px) ** 2 + (a.z - pz) ** 2
    if (d < bd) { bd = d; best = a }
  }
  return best
}

/** The damage TYPE an NPC lands on the player, gated by mob intent (the rule:
 *  only a murder-witness may kill; a subdue mob only ever knocks out). A lethal
 *  engager strikes to kill (pierce); a subdue engager is forced to a NON-lethal
 *  type — a bowman "switches weapons" to a strike rather than an arrow — so its
 *  finishing blow can only ever KO (see targets.ts#isLethalType, damagePlayer). */
const playerHitType = (id: string, lethal: boolean): DamageType => {
  if (lethal) return 'pierce'
  const raw = npcLoadouts.get(id)?.dmgType
  return raw && !isLethalType(raw) ? raw : 'strike'
}

/** Draw a townsperson into the mob against the player. `hold` menaces without
 *  landing blows (the militia's warning stage); `lethal` marks the whole mob as
 *  out for blood. Idempotent — re-calling only updates the hold flag. */
const engageFighter = (id: string, hold: boolean, lethal: boolean): void => {
  const a = agentManager.get(id)
  const tg = getTarget(id)
  if (!a || !tg || tg.state === 'dead') return
  if (lethal) mobLethal = true
  if (!angryNpcs.has(id)) { a.clearQueue(); a.setState(getAiState('ZS_Talk')!) }
  angryNpcs.add(id)
  const lo = npcLoadouts.get(id)
  const existing = fightManager.get(id)
  // ESCALATION: a subdue fighter that turns lethal switches to a killing (pierce)
  // attack; lethality never downgrades once a fight has turned to murder.
  if (existing) { existing.hold = hold; if (lethal) existing.damageType = playerHitType(id, true); return }
  fightManager.add({
    agent: a,
    targetId: id,
    tactic: TACTICS[lo?.tacticId ?? 'fighter'] ?? TACTICS.fighter!,
    damage: lo?.damage ?? 12,
    damageType: playerHitType(id, lethal),
    enemy: 'player',
    side: 'b',
    hold,
    ranged: lo?.ranged,
    shootRange: lo?.ranged ? 20 : undefined
  })
  agentSprites?.setWeaponDrawn(id, true) // draw the blade / raise the bow as they engage
}

/** Grace expired: the confronting NPC(s) raise the alarm and same-guild townsfolk
 *  in the near quarter rush in to help subdue the armed intruder (non-lethal). */
const callForHelp = (): void => {
  if (!engine) return
  const p = engine.player
  const guilds = new Set([...angryNpcs].map((id) => npcGuild.get(id)).filter((g): g is string => !!g))
  for (const a of npcAgents) {
    if (angryNpcs.has(a.id)) continue
    const g = npcGuild.get(a.id)
    if (!g || !guilds.has(g)) continue // only the intruder's-witness guild answers
    const tg = getTarget(a.id)
    if (!tg || tg.state === 'dead') continue
    if (Math.hypot(a.x - p.x, a.z - p.z) <= HELP_RADIUS) engageFighter(a.id, false, false)
  }
}

/** Break one NPC off the mob (calmed / leashed home / died). */
const disengage = (id: string, resume = true): void => {
  fightManager.remove(id)
  agentSprites?.setWeaponDrawn(id, false) // sheathe again
  angryNpcs.delete(id)
  if (resume) agentManager.get(id)?.applyRoutine(getAiState, clockHour.value, true)
}

const resetTownAnger = (): void => {
  if (armsStage === 0 && angryNpcs.size === 0 && !mobLethal) return
  for (const id of [...angryNpcs]) disengage(id)
  angryNpcs.clear()
  armsStage = 0
  armsTimer = 0
  mobLethal = false
}

/** A landed blow on a peaceful townsperson: the whole street turns on the
 *  aggressor AT ONCE to beat him down — no warning countdown (he already swung). */
const registerAssault = (victimId: string): void => {
  if (!engine || !npcGuild.get(victimId)) return // unguilded (prisoner/dummy) = no crime
  chargeRaisedArms()
  armsStage = 3 // violence answered with violence — straight to blows
  calmTimer = 0
  const p = engine.player
  const victim = getTarget(victimId)
  if (victim && victim.state === 'alive') engageFighter(victimId, false, false)
  for (const a of foreignSeers(p.x, p.z)) engageFighter(a.id, false, false)
}

// The barracks officer is the fine-COLLECTOR: he books the crime and reminds you
// to pay, but he never joins the crime-witness manhunt (a mob member who hunts you
// on sight forever makes his own fine impossible to pay). So he is exempt from the
// murder-witness / lethal-hunt engagement and never recorded as a witness — he
// always drops crime-aggro once the player flees or changes worlds. (Attacking him
// DIRECTLY still triggers self-defence via registerAssault — that's not this.)
const BARRACKS_OFFICER_ID = 'barracks-officer'

const tickJustice = (dt: number): void => {
  if (!engine || !combat) return
  const p = engine.player
  // a wanted player is reminded by any nearby guard to settle up at the barracks
  if (townWanted.value) {
    for (const a of npcAgents) {
      if (npcGuild.get(a.id) !== 'militia') continue
      if (Math.hypot(a.x - p.x, a.z - p.z) < 7 && witnesses(a.x, a.z, a.yaw, p.x, p.z, {})) { emitBark(a.id, 'payFineFirst', a.x, 1.9, a.z); break }
    }
  }

  const seers = foreignSeers(p.x, p.z)

  // ── lethal manhunt: while a witnessed murder is UNPAID every foreign seer
  //    hunts the murderer to kill (and rob) him ──
  if (murderUnpaid.value) {
    calmTimer = 0
    for (const a of seers) if (a.id !== BARRACKS_OFFICER_ID) engageFighter(a.id, false, true)
  } else {
    // fine paid (or no murder): only sworn witnesses still come, on SIGHT — and
    // they give up quickly (short leash) once he is out of view. The barracks
    // officer never joins this — you must be able to walk up and pay him.
    for (const a of seers) if (a.id !== BARRACKS_OFFICER_ID && isMurderWitness(a.id)) engageFighter(a.id, false, true)
  }

  // ── raised-arms escalation (armed among foreigners, no violence yet) ──
  // skipped once the mob is already out for blood — a murderer gets no warning
  if (armed.value && seers.length > 0 && !mobLethal) {
    calmTimer = 0
    armsTimer += dt
    for (const a of seers) {
      if (!angryNpcs.has(a.id)) { angryNpcs.add(a.id); a.clearQueue(); a.setState(getAiState('ZS_Talk')!) }
    }
    if (armsStage < 1) { // FIRST spoken warning — they hold their ground, weapons sheathed
      armsStage = 1
      const w = nearestAngry(p.x, p.z)
      if (w) emitBark(w.id, 'weaponWarn1', w.x, 1.9, w.z)
    }
    if (armsStage < 2 && armsTimer >= WARN2_AT) { // SECOND spoken warning — still only words, no steel
      armsStage = 2
      const w = nearestAngry(p.x, p.z)
      if (w) emitBark(w.id, 'weaponWarn2', w.x, 1.9, w.z)
    }
    if (armsStage < 3 && armsTimer >= ATTACK_AT) { // two warnings unheeded: NOW draw, close in + subdue
      armsStage = 3
      chargeRaisedArms() // fine only bites NOW — sheathing during either warning is free
      for (const a of seers) engageFighter(a.id, false, false) // draw + close + subdue (non-lethal)
      callForHelp() // same-guild townsfolk nearby rush in to help subdue
    }
  }

  // ── upkeep: face the player, and leash chasers back home once they lose him ──
  const leash = murderUnpaid.value ? LEASH_UNPAID : LEASH_PAID
  const seeing = new Set(seers.map((s) => s.id))
  for (const id of [...angryNpcs]) {
    const a = agentManager.get(id)
    const tg = getTarget(id)
    if (!a || !tg || tg.state === 'dead') { disengage(id, false); continue }
    a.yaw = Math.atan2(-(p.x - a.x), -(p.z - a.z))
    const home = npcHome.get(id)
    if (home && !seeing.has(id) && Math.hypot(a.x - home.x, a.z - home.z) > leash) disengage(id)
  }

  // ── stand down when nothing gives cause (the fine still stands) ──
  const cause = murderUnpaid.value || (armed.value && seers.length > 0) || (mobLethal && seers.length > 0)
  if (cause) { calmTimer = 0 } else {
    calmTimer += dt
    if (calmTimer > 1.2) resetTownAnger()
  }
}

const handleNpcDeath = (id: string): void => {
  disengage(id, false) // it's a corpse now — no routine to resume
  markTownNpcDead(id) // persist: it must not respawn alive on the next (hot-)reload
  forgetMurderWitness(id)
  // XP (once), a searchable corpse, and his steel spilled on the ground. A KO
  // that was then finished off already paid XP + made the body — those are
  // id-guarded, so this only adds the weapon drop in that case.
  const body = agentManager.get(id)
  const bx = body?.x ?? getTarget(id)?.x ?? 0
  const bz = body?.z ?? getTarget(id)?.z ?? 0
  awardNpcXp(id)
  ensureNpcCorpse(id, bx, bz)
  dropNpcWeapons(id, bx, bz)
  if (!engine || !npcGuild.get(id)) return // unguilded kill = no town crime
  const p = engine.player
  const seers = foreignSeers(p.x, p.z) // the dead one is excluded (state 'dead')
  if (seers.length === 0) return // an unwitnessed kill is not a crime (G2 rule)
  chargeTownKill() // +200 gold, owed at the barracks
  mobLethal = true
  let cried = false
  for (const a of seers) {
    if (a.id === BARRACKS_OFFICER_ID) continue // he books the fine; he doesn't hunt (see BARRACKS_OFFICER_ID)
    witnessMurder(a.id)
    engageFighter(a.id, false, true)
    if (!cried) cried = emitBark(a.id, 'murderCall', a.x, 1.9, a.z) // one witness rallies the rest
  }
}

/** The mob strips a downed murderer of everything he CARRIES (gold + loose
 *  loot) but leaves what he WEARS/WIELDS — thugs take the purse, not the shirt
 *  off his back (and a hero robbed to the skin every death would rage-quit).
 *  Returns the gold taken (for the toast). */
const robPlayer = (): number => {
  const worn = new Set(Object.values(equipped.value).filter((v): v is string => !!v))
  const goldTaken = goldCount.value
  for (const entry of [...inventory.value]) {
    if (worn.has(entry.id)) continue
    removeItem(entry.id, entry.count)
  }
  return goldTaken
}

/** Player HP hit 0. A subdue mob just knocks him out; a murder mob kills AND
 *  robs him. Either way he comes to at the town spawn and the live mob stands
 *  down (any unpaid fine — and the witnesses' grudge — still stand). */
const handlePlayerDefeat = (lethal: boolean): void => {
  // the finishing blow's type is authoritative (pierce/magic = a kill); the
  // mob-wide intent flag is the fallback for any typeless legacy caller
  if (lethal || mobLethal) {
    // MURDER mob: cut down + robbed → wake full at the town spawn.
    const goldTaken = robPlayer()
    toast(t('dream.town.murderedRobbed', { n: goldTaken }))
    playerStats.value.hp = effectiveStat('hpMax')
    if (engine && world) { engine.player.x = world.spawn.x; engine.player.z = world.spawn.z }
    resetTownAnger()
    return
  }
  // SUBDUE mob: knocked out, NOT killed. Drop the melee weapon, collapse onto the
  // back (a first-person fall), lie clutching for ~6 s, then come to with 1 HP —
  // in place, no respawn. The mob stands down while he's down.
  toast(t('dream.town.knockedOut'))
  const meleeId = equipped.value.melee
  if (meleeId && engine) {
    const def = itemDef(meleeId)
    const kx = engine.player.x, kz = engine.player.z
    unequipItem(meleeId)
    removeItem(meleeId, 1)
    spawnDrop(engine, meleeId, `item-${def?.icon ?? 'sword-short'}`, kx, kz, {
      label: () => t(`dream.items.${def?.nameKey ?? ''}`),
      prompt: () => `[E] ${t('dream.actions.pickUp')}`
    })
    toast(t('dream.town.weaponDropped', { name: t(`dream.items.${def?.nameKey ?? ''}`) }))
  }
  resetTownAnger()
  playerKoCollapse()
}

/** First-person knockout: lock input, tip the view back (you're flat on your
 *  back staring up), hold ~6 s with a faint pained sway, then rise — coming to
 *  with 1 HP. Uses the camera pitch (`player.pitch`) so it needs no engine rig. */
let playerKoTimer = 0
const playerKoCollapse = (): void => {
  if (!engine) return
  playSvm('SVM_KNOCKED_OUT') // a ~2 s pained whine — "Aargh…"
  const p = engine.player
  const base = p.pitch
  const UP = 1.45 // flat on your back, face to the sky
  const FALL = 500, HOLD = 6000, RISE = 500
  engine.lockControls(FALL + HOLD + RISE + 200)
  const smooth = (k: number): number => k * k * (3 - 2 * k)
  const t0 = performance.now()
  let revived = false
  const step = (): void => {
    const el = performance.now() - t0
    if (el < FALL) {
      p.pitch = base + (UP - base) * smooth(el / FALL)
    } else if (el < FALL + HOLD) {
      p.pitch = UP + Math.sin(el * 0.003) * 0.03 // faint pained sway while down
    } else if (el < FALL + HOLD + RISE) {
      if (!revived) { revived = true; playerStats.value.hp = 1 } // comes to with 1 HP
      p.pitch = UP + (base - UP) * smooth((el - FALL - HOLD) / RISE)
    } else {
      p.pitch = base
      if (!revived) playerStats.value.hp = 1
      return
    }
    playerKoTimer = requestAnimationFrame(step)
  }
  playerKoTimer = requestAnimationFrame(step)
}
/** Fallback for a barracks officer with no dialogue authored — normally the fine
 *  is settled inside DIA_BARRACKS_OFFICER (see the interact handler). */
const payFineAtBarracks = (): void => {
  if (townFine.value <= 0) { toast(t('dream.town.noFine')); return }
  const owed = townFine.value
  const res = payTownFine()
  if (res.ok) { toast(t('dream.town.finePaid', { n: res.paid })) }
  else toast(t('dream.town.fineNoGold', { n: owed }))
}
// The town stands down the moment nothing is owed — whoever cleared the book
// (the officer's dialogue, the fallback above, a debug reset). Paying is the
// only thing that ends the absolute anger, so this belongs on the fine itself
// rather than at each pay site.
watch(townWanted, (wanted) => { if (!wanted) resetTownAnger() })
// …and the instant the fine is paid, stand the mob down SYNCHRONOUSLY (the watch
// above flushes on a microtask, one tickJustice frame too late — a witness could
// land a blow the moment the barracks dialogue closes). onTownFinePaid fires
// inside payTownFine itself. Also drop the murder-hunt intent so tickJustice's
// `cause` can't re-engage this frame.
const offFinePaid = onTownFinePaid(() => { mobLethal = false; resetTownAnger() })
// a CAUGHT pickpocket (the dex check failed): the mark and his same-guild
// neighbours draw on you, and the raised-arms fine marks you a wanted thief
// (cleared at the barracks). registerAssault runs the whole mob; a "Thief!" bark
// sells it. Fleeing calms the mob (leash), but the fine keeps NPCs from talking
// to you — except the officer — until you pay.
const offPickpocketCaught = gameEvents.on('pickpocket:caught', ({ spotId }) => {
  const tg = getTarget(spotId)
  if (tg) emitBark(spotId, 'theft', tg.x, 1.9, tg.z)
  // caught with a hand in a COMPANION's purse: the trust is gone for good
  if (betrayCompanion(spotId)) toast(t('dream.party.betrayedToast'))
  registerAssault(spotId)
})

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
    // silent = world setup restoring the gate's state — snap, don't swing
    tweenRotY(leaf.pivot, open ? leaf.openRot : 0, DOOR_SWING_SEC, silent)
    // the leaf is solid where it stands: block its OPEN spot while open, and
    // rely on the centre collider (the shut gate) while closed
    if (open) add(leaf.openAabb)
    else remove(leaf.openAabb)
  }
  if (open) remove(gate.centerAabb)
  else add(gate.centerAabb)
  if (!silent) {
    emitBark(`gate-${id}`, 'greet', gate.x, 3, gate.z)
    toast(open ? t('dream.town.gateNowOpen') : t('dream.town.gateNowClosed'))
  }
}
const gateState = new Map<string, boolean>()

/** Where a lying body rests on a bed: mattress top (0.55) + quilt (to 0.61). */
const BED_LIE_Y = 0.58
/** How near a bed an NPC must settle for that bed to be the one it lies on. A
 *  bed is 2.0 × 1.1 m AND a collider, so the NPC beds down alongside it. */
const BED_CLAIM_R = 1.5

const applyAgentVisual = (id: string, state: TargetState): void => {
  const a = agentManager.get(id)
  if (!a) return
  if (state === 'ko') {
    // KNOCKED OUT (not killed): freeze + drop out of the mob, tip onto the back,
    // clutch the stomach for 6 s, then stand back up with 1 HP (see standUpNpc).
    a.clearQueue()
    a.setState(getAiState('ZS_MonsterSleep')!) // no routine / no perception while down
    disengage(id, false)
    // a beating is worth XP (once) and the downed body can be searched while it
    // lies there — a KO'd man can be robbed of his purse, but not his armour
    awardNpcXp(id)
    ensureNpcCorpse(id, a.x, a.z)
    agentSprites?.startKnockout(id, 6000, () => standUpNpc(id))
  } else if (state === 'dead') {
    a.routine = []
    a.clearQueue()
    a.setState(getAiState('ZS_MonsterSleep')!) // freeze it — no routine, no perception
    // …but drop it as a CORPSE, not a sleeper. Sleepers now lie down over time
    // and climb onto any bed they died next to; a body must just fall flat.
    agentSprites?.setDead(id)
    agentSprites?.setTint(id, 0x555555)
    spawnBlood(a.x, a.z, a.yaw) // a killed humanoid bleeds — dead for good
  }
}

/** A knocked-out NPC comes to: back on its feet with 1 HP (never dead from a KO)
 *  and back to its routine. If it was FINISHED off while down (state now 'dead'),
 *  the stand-up is abandoned — a killing blow is permanent. */
const standUpNpc = (id: string): void => {
  const tg = getTarget(id)
  if (!tg || tg.state === 'dead') return
  tg.hp = 1
  tg.state = 'alive'
  // he's on his feet again — drop the "search body" prompt where he lay (his
  // purse, if unlooted, stays on him: the SAME mobsi is re-shown next time he's
  // downed, so a KO can't be farmed for fresh loot) and restore his talk focus
  unregisterInteractable(`plunder-${id}`)
  npcTalkReg.get(id)?.()
  agentManager.get(id)?.applyRoutine(getAiState, clockHour.value, true)
}

// ── beating an NPC: XP once, a searchable body, and dropped weapons ───────────
// A defeated townsman (KO or killed) is worth XP the FIRST time only, becomes a
// plunder-able body (purse / rations / a scrap or two — never his worn armour),
// and, when KILLED, spills his weapon(s) onto the ground. All keyed off his id so
// nothing double-pays and a knockout can't be farmed.
const npcDefeatXp = new Set<string>() // XP credited for this NPC's first defeat
const npcCorpseReady = new Set<string>() // its plunder mobsi has been created
const npcWeaponsDropped = new Set<string>() // its weapon(s) have hit the ground

/** XP = NPC level × 10, once per NPC, on its first knockout OR kill. */
const awardNpcXp = (id: string): void => {
  if (npcDefeatXp.has(id)) return
  const lo = npcLoadouts.get(id)
  if (!lo) return
  npcDefeatXp.add(id)
  const levels = grantXp(lo.level * 10)
  toast(levels > 0 ? t('dream.progress.levelUp') : t('dream.progress.xpGain', { n: lo.level * 10 }))
}

/** Make the downed body searchable: define its loot mobsi ONCE (so re-KO shows
 *  the same, already-emptied purse — no farming), then (re)register the
 *  `[E] Plunder` focus where the body lies. */
const openNpcPlunder = (cid: string): void => {
  tryOpenMobsi(cid)
  containerTarget.value = cid
  showContainer.value = true
  if (document.pointerLockElement) document.exitPointerLock()
}
const ensureNpcCorpse = (id: string, x: number, z: number): void => {
  const lo = npcLoadouts.get(id)
  if (!lo) return
  const cid = `npc-corpse-${id}`
  if (!npcCorpseReady.has(id)) {
    npcCorpseReady.add(id)
    defineMobsi({ id: cid, kind: 'chest', loot: npcDrops(lo, id).loot }) // persistent: emptied stays emptied
  }
  // drop his talk focus so the plunder prompt wins on the body (restored on
  // stand-up); dead men keep it dropped for good
  unregisterInteractable(id)
  registerInteractable({
    id: `plunder-${id}`, kind: 'mobsi', x, z, labelY: 0.5, radius: 2,
    focusName: () => npcName.get(id) ?? t('dream.dungeon.plunder'),
    prompt: () => `[E] ${t('dream.dungeon.plunder')}`,
    onInteract: () => openNpcPlunder(cid)
  })
}

/** A KILLED NPC spills his weapon(s) onto the ground as pickups (once). */
const dropNpcWeapons = (id: string, x: number, z: number): void => {
  if (npcWeaponsDropped.has(id) || !engine) return
  const lo = npcLoadouts.get(id)
  if (!lo) return
  npcWeaponsDropped.add(id)
  const weapons = npcDrops(lo, id).weapons
  weapons.forEach((wid, i) => {
    const def = itemDef(wid)
    // fan multiple weapons apart a little so they don't stack on one spot
    const ang = (i / Math.max(1, weapons.length)) * Math.PI * 2
    const ox = weapons.length > 1 ? Math.cos(ang) * 0.5 : 0
    const oz = weapons.length > 1 ? Math.sin(ang) * 0.5 : 0
    spawnDrop(engine!, wid, `item-${def?.icon ?? 'sword-short'}`, x + ox, z + oz, {
      label: () => t(`dream.items.${def?.nameKey ?? ''}`),
      prompt: () => `[E] ${t('dream.actions.pickUp')}`
    })
  })
}

/** Blood decals under a slain humanoid: a spreading pool beneath the head (on the
 *  ground) and a spatter on the up-facing chest/stomach — so a body that bled is
 *  visibly dead-for-good, unlike a knocked-out one that gets up. */
const bloodDecals: THREE.Mesh[] = []
const spawnBlood = (x: number, z: number, yaw: number): void => {
  if (!world) return
  const decal = (tex: string, ox: number, oz: number, size: number, y: number): void => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), cutoutMaterial(tex, { doubleSide: true }))
    m.rotation.x = -Math.PI / 2
    m.rotation.z = Math.random() * Math.PI
    m.position.set(x + ox, y, z + oz)
    world!.group.add(m)
    bloodDecals.push(m)
  }
  // the head fell BEHIND the facing direction; the pool seeps there on the ground
  decal('blood-pool', Math.sin(yaw) * 0.55, Math.cos(yaw) * 0.55, 1.5, 0.03)
  // the chest/stomach spatter sits ON the up-facing supine body (lifted slightly)
  decal('blood-splat', -Math.sin(yaw) * 0.2, -Math.cos(yaw) * 0.2, 0.85, 0.12)
}

/**
 * Open-world monsters bed down on the ground at 22:00 and rouse at 06:00
 * (the agent manager already drops a sleeping monster's sight cone to 25%).
 *
 * WORLD-SCENE ONLY, deliberately: DungeonScene has no equivalent hook, so
 * dungeon monsters stay hostile around the clock whatever the hour says.
 *
 * INERT TODAY: dreamisWorld spawns no monsters and `populate` only walks
 * `w.npcSpots` (all `species: 'human'`), so this loop currently matches
 * nothing. It starts working the instant an open-world monster is spawned —
 * no further wiring needed.
 */
const worldMonstersSleep = (): void => {
  const night = clockHour.value >= 22 || clockHour.value < 6
  const want = night ? 'ZS_MonsterSleep' : 'ZS_Wander'
  for (const a of agentManager.all()) {
    if (a.species === 'human') continue // townsfolk keep their own daily routine
    if (a.routine.length) continue // an authored routine table wins over this
    if (getTarget(a.id)?.state === 'dead') continue // let the dead lie
    if (fightManager.get(a.id)) continue // never doze off mid-fight
    if (a.currentStateId === want) continue
    a.setState(getAiState(want)!)
  }
}
const offMonsterSleep = gameEvents.on('clock:hour', worldMonstersSleep)

const npcAgents: NpcAgent[] = []
let talkingAgent: NpcAgent | null = null

// container UI
const showContainer = ref(false)
const containerTarget = ref<string | null>(null)
// a plundered NPC body titles with the townsman's name ("Plunder Porter"); a
// crate/barrel/chest keeps its own generic label.
const isCorpseTarget = computed(() => !!containerTarget.value?.startsWith('npc-corpse-'))
const containerTitleName = computed(() =>
  isCorpseTarget.value ? npcName.get(containerTarget.value!.slice('npc-corpse-'.length)) ?? '' : '')

// spawn ONE town NPC (agent + sprite + interactable + fightable target). Used
// by the initial `populate` loop and by scripted world-startup spawns.
const spawnTownNpc = (spot: NpcSpot): string => {
  // an NPC the player killed in a previous life of the scene stays dead — don't
  // resurrect it on (hot-)reload. Skipping the living spawn is what keeps a slain
  // townsperson from popping back up and (with a fine on the books) re-attacking.
  if (isTownNpcDead(spot.id)) return spot.id
  {
    const agent = new NpcAgent({ id: spot.id, x: spot.x, z: spot.z, waynet: world!.waynet, species: 'human', routine: spot.routine, y: spot.y })
    agent.colliders = world!.colliders // slide along walls, don't clip through them
    agent.surfaces = world!.surfaces ?? [] // track floors so NPCs can climb to the mezzanine/office
    agent.yaw = spot.z > 0 ? 0 : Math.PI
    // the manager seeds the routine for the current hour on add(); NPCs with
    // no routine just idle in place
    if (!spot.routine) agent.setState(getAiState(spot.kind === 'prisoner' ? 'ZS_SitAround' : 'ZS_Talk')!)
    agentManager.add(agent)
    npcAgents.push(agent)
    // guards wear the militia gambeson; everyone else a random villager look.
    const [idle, walkTex, backTex] = spot.kind === 'guard' ? MILITIA_TEXTURES : npcLookTextures(npcLookVariant(spot.id))
    // EVERY townsperson is armed to their station (npcCombat) — struck, they
    // draw and fight with a real blade instead of the creature "bite" fallback.
    // Only the militia wear a visible scabbard; civilians produce the weapon
    // when they draw (a sword permanently on a merchant's hip reads wrong).
    const isMilitia = spot.kind === 'guard' || spot.kind === 'recruit'
    const loadout: NpcLoadout | null = spot.kind === 'prisoner' ? null : npcLoadout(spot.kind, spot.id)
    if (loadout) npcLoadouts.set(spot.id, loadout)
    npcHome.set(spot.id, { x: spot.x, z: spot.z })
    // archers carry a bow (built as the ranged rig); melee folk carry the sword
    const npcWeapon = loadout && !loadout.ranged ? 'weapon-sword' : undefined
    // the Guildmistress is a touch taller with rich gilt robes so she stands out
    const isReceptionist = spot.id === 'guild-receptionist'
    agentSprites?.add(agent, idle, walkTex, isReceptionist ? 1.05 : 0.95, isReceptionist ? 1.75 : 1.55, backTex, npcWeapon, !isMilitia, !!loadout?.ranged)
    if (isReceptionist) agentSprites?.setTint(spot.id, 0xe8b24a) // warm gold — unmistakable from afar
    if (spot.id === 'herald') agentSprites?.setTint(spot.id, 0x9a6ad8) // the mage-priest's violet robes

    // guild membership drives the town-arms reaction (guild-less player ≠ them)
    const guild = spot.guild ?? guildForKind(spot.kind)
    if (guild) npcGuild.set(spot.id, guild)
    npcName.set(spot.id, spot.name)
    const isOfficer = spot.id === 'barracks-officer'
    const isGuard = spot.kind === 'guard' && !isOfficer

    // the talk/focus interactable is wrapped in a re-runnable thunk so a downed
    // NPC can drop it (letting the "[E] Plunder" body prompt win) and restore it
    // verbatim if he comes to from a knockout (see standUpNpc / ensureNpcCorpse)
    const registerNpcTalk = () => registerInteractable({
      // wider reach than before so you can talk across a counter/table; the
      // Guildmistress sits behind the deep bar, so she gets extra range
      id: spot.id, kind: 'npc', x: spot.x, z: spot.z, y: spot.y ?? 0, labelY: 1.8, radius: isReceptionist ? 4.4 : 3.6,
      focusName: () => spot.name,
      prompt: () => (isOfficer && !spot.dialogue ? `[E] ${t(townWanted.value ? 'dream.town.payFine' : 'dream.actions.talk')}` : spot.dialogue || isGuard || spot.trainer ? `[E] ${t('dream.actions.talk')}` : ''),
      ...(isOfficer || spot.dialogue || isGuard || spot.trainer
        ? {
            onInteract: () => {
              // THE OFFICER: dialogue wins, exactly as it does for the teachers
              // below. The fine is settled IN CONVERSATION ("I am here to pay
              // the fine (XX gold)" → DIA_BARRACKS_OFFICER), not by bumping into
              // him. Only an officer with no dialogue authored falls back to the
              // bare pay-on-interact, so he can never go mute.
              if (isOfficer && !spot.dialogue) { payFineAtBarracks(); return }
              // ordinary guards: a drawn blade or an open fine is barked down
              // first (no chatting to an armed/wanted man); otherwise every guard
              // opens the SAME shared conversation (DIA_TOWN_GUARD, npcId
              // 'town-guard') — money / work / news, under this guard's own name.
              if (isGuard) {
                if (armed.value) { emitBark(spot.id, 'weaponWarn1', agent.x, 1.9, agent.z); toast(t('dream.town.sheatheFirst')); return }
                if (townWanted.value) { emitBark(spot.id, 'payFineFirst', agent.x, 1.9, agent.z); toast(t('dream.town.guardFine', { n: townFine.value })); return }
                if (document.pointerLockElement) document.exitPointerLock()
                talkingAgent = agent
                agent.clearQueue()
                agent.setState(getAiState('ZS_Talk')!)
                agent.yaw = Math.atan2(-(engine!.player.x - agent.x), -(engine!.player.z - agent.z))
                setPpTarget(spot.id) // this guard is the pickpocket mark
                startDialogue({ npcId: 'town-guard', npcName: spot.name })
                return
              }
              // townsfolk refuse to deal with a drawn weapon or an unpaid fine
              if (armed.value) { emitBark(spot.id, guild === 'militia' ? 'weaponWarn1' : 'weaponsDown', agent.x, 1.9, agent.z); toast(t('dream.town.sheatheFirst')); return }
              // …but NEVER the officer: he is the man you settle it with, so an
              // unpaid fine cannot be what stops you talking to him
              if (townWanted.value && guild && !isOfficer) { emitBark(spot.id, 'payFineFirst', agent.x, 1.9, agent.z); toast(t('dream.town.wantedNoTalk')); return }
              // TEACHERS: dialogue wins. In Gothic 2 you never walked into a
              // learning menu — you asked "Can you teach me something?", the
              // teacher answered, and their DIA opened the menu via
              // `trainer:open` (see the listener below). Only a teacher with no
              // dialogue authored yet falls back to the bare panel.
              if (spot.trainer && !spot.dialogue) {
                if (document.pointerLockElement) document.exitPointerLock()
                activeTrainer.value = TRAINERS[spot.trainer] ?? null
                showTrainer.value = true
                return
              }
              if (!spot.dialogue) return
              if (document.pointerLockElement) document.exitPointerLock()
              // stop + face the player while talking; resume routine on close
              talkingAgent = agent
              agent.clearQueue()
              agent.setState(getAiState('ZS_Talk')!)
              agent.yaw = Math.atan2(-(engine!.player.x - agent.x), -(engine!.player.z - agent.z))
              setPpTarget(spot.id) // this NPC is the pickpocket mark for the pickpocket topic
              startDialogue({
                npcId: spot.dialogue,
                npcName: spot.name,
                onTrade: spot.merchant ? () => startTrade(spot.merchant!, spot.name) : undefined,
                // the dungeon warden's shortcut: open the portal straight to a floor
                onTravel: (floor) => { if (document.pointerLockElement) document.exitPointerLock(); void router.push({ path: '/dungeon', query: { f: floor } }) }
              })
            }
          }
        : {})
    })
    registerNpcTalk()
    npcTalkReg.set(spot.id, registerNpcTalk)
    // every townsperson is fightable (HP/armor scale with their station via the
    // combat loadout); prisoners aren't
    if (loadout) {
      registerTarget({ id: spot.id, x: spot.x, z: spot.z, hpMax: loadout.hp, hp: loadout.hp, armor: loadout.armor, resist: loadout.resist, isHuman: true, state: 'alive', onStateChange: (s) => { applyAgentVisual(spot.id, s); if (s === 'dead') handleNpcDeath(spot.id) } })
    }
  }
  return spot.id
}

// ─── LUMBERJACKING ───────────────────────────────────────────────────────────
// A choppable tree is a repeated-swing interactable — mining's ore seam, above
// ground. Each [E] is ONE axe strike (control-locked + a chop), every
// HITS_PER_STEM strikes cuts a stem piece loose, and the tree comes down once its
// stems are spent. Where a spent SEAM must keep its rock (pulling the mesh would
// leave its collider standing as an invisible wall), a felled TREE loses its
// sprites entirely and gains a stump: the ring's trees carry no colliders at all,
// so there is nothing left behind to become a wall. The stump is likewise
// collider-free, which is why it can be dropped in without one.
const TREE_NAME: Record<WorldTreeKind, string> = {
  pine: 'dream.lumber.treePine', oak: 'dream.lumber.treeOak'
}
const treeUid = (id: string): string => `tree-${id}`
/** The catalog stump — the SAME builder the level-editor palette uses, so the
 *  felled tree leaves behind the exact prop a designer would place by hand. */
const buildStump = (): THREE.Group | null => {
  const prop = ALL_G2_PROPS.find((p) => p.id === 'treeStump')
  return prop ? prop.build() : null
}
/** Take the tree down: drop its sprites, plant a stump, drop the prompt. */
const fellTree = (tr: DreamisTree): void => {
  if (tr.mesh.parent) {
    const stump = buildStump()
    if (stump) {
      stump.position.set(tr.x, 0, tr.z)
      stump.rotation.y = tr.x * 1.7 + tr.z * 0.9 // deterministic per-tree spin
      tr.mesh.parent.add(stump)
    }
    tr.mesh.parent.remove(tr.mesh)
    // the tree's sprites/shadow are gone for good — release their geometry
    tr.mesh.traverse((o) => { const m = o as THREE.Mesh; if (m.geometry) m.geometry.dispose() })
  }
  unregisterInteractable(treeUid(tr.id))
}
const AXE_STOW_MS = 1400 // keep the tool up between quick successive strikes
/** The swing arc: `.dg-slash` and the engine's avatar tween both run 260 ms, so
 *  the axe bites the trunk at the END of the arc — that is when the strike lands
 *  and the stem splits, not when the key was pressed. */
const AXE_HIT_MS = 240
/** Total beat before another strike is allowed. Longer than the arc so the tool
 *  visibly recovers; the pickaxe's exact cadence (mirrors usePlayerCombat's
 *  SWING_HIT_MS/SWING_COOLDOWN_MS split). */
const AXE_COOLDOWN_MS = 460
let axeStowTimer: number | undefined
let axeHitTimer: number | undefined
let axeCooldownTimer: number | undefined
/** A strike is in flight — further [E] is ignored until it lands AND recovers.
 *  Without this, mashing [E] restarts the animation every press (so it never
 *  plays) while `chopStep` resolves instantly on each one. */
let axeSwinging = false
/**
 * One axe strike: put the TOOL in the player's hand, freeze them for the
 * animation beat, drive the same procedural/CSS swing the weapons use, and bite
 * the trunk. A drawn sword is SHEATHED first — you cannot hold a blade and an axe
 * at once, and the `armed` watcher reasserts the real weapon afterwards.
 */
const swingAxe = (): void => {
  if (combatRef.value?.weaponDrawn) combatRef.value.setMode('none') // sheathe the blade
  axeDrawn.value = true
  engine?.setAvatarTool('axe') // hold the LUMBER AXE, not the sword, for the swing
  engine?.setArmed(true)
  engine?.lockControls(420)
  engine?.swingWeapon()
  vmSwinging.value = true
  if (vmSwingTimer) clearTimeout(vmSwingTimer)
  vmSwingTimer = window.setTimeout(() => { vmSwinging.value = false }, 260)
  // stow the tool once the player stops working the tree
  if (axeStowTimer) clearTimeout(axeStowTimer)
  axeStowTimer = window.setTimeout(stowAxe, AXE_STOW_MS)
}
/** Put the axe away and hand the avatar back to the combat controller. */
const stowAxe = (): void => {
  if (axeStowTimer) { clearTimeout(axeStowTimer); axeStowTimer = undefined }
  if (!axeDrawn.value) return
  axeDrawn.value = false
  engine?.setAvatarTool(null) // put the axe away, revert to the equipped weapon
  const drawn = combatRef.value?.weaponDrawn ?? false
  engine?.setArmed(drawn)
  engine?.setAvatarWeapon(drawn ? (combatRef.value?.weaponIcon ?? null) : null, weaponMode.value)
}
/**
 * One [E] on a tree = one COMPLETE strike. The step resolves at the contact frame
 * rather than on the keypress, and the next strike is refused until the arc has
 * played and recovered — so holding/mashing [E] works the tree at a steady rhythm
 * instead of stuttering a restarted animation while stems fell out anyway.
 *
 * No axe never even reaches here: unlike mining (which toasts "You need a
 * pickaxe" after the fact), the tree's PROMPT itself says the axe is required, so
 * the requirement is visible before the player ever presses the key. The guard
 * stays as the authority.
 */
const chopTree = (tr: DreamisTree): void => {
  if (axeSwinging) return
  // a tool, never equipped — the same ownership check the prompt reads
  if (countOf('itmi_lumberAxe') <= 0) return
  if ((treeState(tr.id)?.remaining ?? 0) <= 0) { fellTree(tr); return }

  axeSwinging = true
  swingAxe()
  if (axeHitTimer) clearTimeout(axeHitTimer)
  axeHitTimer = window.setTimeout(() => {
    playSound('axe-chop', 0.06, 0.92 + Math.random() * 0.16) // steel biting wood (scripts/audio/gen-axe-chop.mjs)
    const res = chopStep(tr.id)
    if (res.kind === 'felled') { fellTree(tr); return }
    if (res.kind !== 'yield') return
    // the Tree Cutting talent (Gorlan) DOUBLES the wood a successful chop yields
    const qty = playerStats.value.skills.treeCutting >= 1 ? 2 : 1
    addItem(res.itemId, qty)
    lootToast(t('dream.lumber.got', { item: t(`dream.items.${itemDef(res.itemId)?.nameKey ?? res.itemId}`) }) + (qty > 1 ? ' ×2' : ''))
    if (res.felled) { toast(t('dream.lumber.felled')); fellTree(tr) }
  }, AXE_HIT_MS)
  if (axeCooldownTimer) clearTimeout(axeCooldownTimer)
  axeCooldownTimer = window.setTimeout(() => { axeSwinging = false }, AXE_COOLDOWN_MS)
}
const setupTrees = (w: DreamisWorld): void => {
  for (const tr of w.trees) {
    defineTree({ id: tr.id, kind: tr.kind, stems: tr.stems })
    // already felled in an earlier session — it stands as a stump, no prompt
    if ((treeState(tr.id)?.remaining ?? 0) <= 0) { fellTree(tr); continue }
    registerInteractable({
      id: treeUid(tr.id), kind: 'mobsi', x: tr.x, z: tr.z, labelY: 2.2, radius: 2.4,
      focusName: () => t(TREE_NAME[tr.kind]),
      // the REQUIREMENT lives in the prompt: with no axe the player is told why
      // the tree won't budge before spending a keypress on it
      prompt: () => (countOf('itmi_lumberAxe') > 0 ? `[E] ${t('dream.lumber.chop')}` : t('dream.lumber.needAxe')),
      onInteract: () => chopTree(tr)
    })
  }
}

const populate = (w: DreamisWorld): void => {
  // one shared street net so every NPC pathfinds + claims freepoints on it
  setStatesWaynet(w.waynet)
  for (const d of [...GAUNTLET_DIALOGUES, ...TOWN_DIALOGUES, ...NPC_DIALOGS]) registerDialogue(d)
  // a "Pickpocket (difficulty)" topic per pickpocketable NPC (has a dialogue +
  // real stats; skip prisoners and the fine-collecting barracks officer). The
  // difficulty + take scale with the mark's dexterity; ppTarget (set on talk)
  // keeps a shared-dialogue-id topic on the NPC actually being robbed.
  for (const spot of w.npcSpots) {
    // guards carry no per-spot dialogue id — they share the 'town-guard' talk
    const dialogueId = spot.dialogue ?? (spot.kind === 'guard' ? 'town-guard' : null)
    if (!dialogueId || spot.kind === 'prisoner' || spot.id === BARRACKS_OFFICER_ID) continue
    const dex = npcLoadout(spot.kind, spot.id)?.dexterity
    if (dex != null) registerDialogue(pickpocketInfo(spot.id, dialogueId, dex))
  }

  for (const spot of w.npcSpots) spawnTownNpc(spot)

  // gate interactables — gates start OPEN so the town is enterable (the open
  // leaves get their own colliders so you can't walk through them)
  for (const g of w.gates) {
    gateState.set(g.id, true)
    openGate(g.id, true, true)
    registerInteractable({
      id: `gate-${g.id}`, kind: 'mobsi', x: g.x, z: g.z, labelY: (g.y ?? 0) + 3, radius: 3.2,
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
      prompt: () => {
        if (doorLockedForPlayer(dr)) return countOf('itmi_lockpick') > 0 ? `[E] ${t('dream.town.doorPick')}` : t('dream.mobsi.locked')
        return `[E] ${doorRuntime.get(dr.id)!.open ? t('dream.town.doorClose') : t('dream.town.doorOpen')}`
      },
      onInteract: () => {
        if (doorLockedForPlayer(dr)) {
          if (playerStats.value.skills.lockpicking < 1) { playSvm('SVM_LOCKPICKING_NEED_LEARN'); return } // learn lockpicking first (Tropher)
          // same entry rule as the dungeon's pickable chests: no picks, no panel
          if (countOf('itmi_lockpick') < 1) { toast(t('dream.mobsi.noLockpicks')); playSvm('SVM_DOOR_LOCKED'); return }
          lockpickDoor = dr
          lockpickPlacedId = null
          lockpickSequence.value = doorLockSequence(dr.id)
          showLockpick.value = true
          if (document.pointerLockElement) document.exitPointerLock()
          return
        }
        setDoor(dr, !doorRuntime.get(dr.id)!.open, false)
      }
    })
  }

  // the dungeon portal — enter it to descend to Floor 1
  registerInteractable({
    id: 'dungeon-portal', kind: 'mobsi', x: w.dungeonPortal.x, z: w.dungeonPortal.z + 1, labelY: 3, radius: 2.6,
    focusName: () => t('dream.dungeon.portal'),
    prompt: () => `[E] ${t('dream.dungeon.enter')}`,
    onInteract: () => { if (document.pointerLockElement) document.exitPointerLock(); void router.push({ path: '/dungeon', query: { f: 1 } }) }
  })

  // the Adventurers' Guild notice board — open the bounty + rank board
  registerInteractable({
    id: 'guild-board', kind: 'mobsi', x: w.guildBoard.x, z: w.guildBoard.z, labelY: 2, radius: 2.4,
    focusName: () => t('dream.guild.board'),
    prompt: () => `[E] ${t('dream.guild.read')}`,
    onInteract: () => { showGuild.value = true; if (document.pointerLockElement) document.exitPointerLock() }
  })

  // (lootable crates/barrels/wardrobes are editor placements now — spawned with
  //  baked loot by restorePlacements(), openable + fillable via the placement
  //  path; no hard-built `w.containers` remain.)

  // craft stations (forge/anvil/grindstone/alchemy/cauldron) — open the craft
  // panel scoped to that station's kind
  for (const st of w.stations) {
    registerInteractable({
      // st.y: an upper-floor station (the mage tower's spell crystal, deck y
      // 9.5) must carry its height or the focus prompt leaks to the ground lab
      id: st.id, kind: 'mobsi', x: st.x, z: st.z, y: st.y ?? 0, labelY: 1.2, radius: 2.2,
      focusName: () => t(st.nameKey),
      // the rune shrine and the spell crystal name their verbs ("[E] Create
      // rune" / "[E] Create spell"); every other station keeps the generic
      // interact prompt
      prompt: () => `[E] ${st.kind === 'runeShrine' ? t('dream.craft.createRune') : st.kind === 'spellCrystal' ? t('dream.spellcraft.create') : t('dream.actions.interact')}`,
      onInteract: () => {
        // the SPELL CRYSTAL routes through the same `craft:open` gate the
        // placed crystal ball uses (feature flag + spellcraft-skill toast →
        // SpellCraftPanel), so both entry paths behave identically
        if (st.kind === 'spellCrystal') { gameEvents.emit('craft:open', { kind: 'spellCrystal' }); return }
        craftStation.value = st.kind
        craftStationName.value = t(st.nameKey)
        showCraft.value = true
        if (document.pointerLockElement) document.exitPointerLock()
      }
    })
  }

  setupTrees(w)

  // cooking stoves — open the cooking craft panel (grill meat, cook stew, …)
  for (const s of w.stoves) {
    registerInteractable({
      id: s.id, kind: 'mobsi', x: s.x, z: s.z, labelY: 1.4, radius: 2.2,
      focusName: () => t('dream.town.stove'),
      prompt: () => `[E] ${t('dream.town.cook')}`,
      onInteract: () => {
        craftStation.value = 'cauldron'
        craftStationName.value = t('dream.town.stove')
        showCraft.value = true
        if (document.pointerLockElement) document.exitPointerLock()
      }
    })
  }

  // beds — pass time; if it belongs to an NPC, they grumble when you wake. Guild
  // INN beds (owner 'inn') charge for the rest unless you hold a permanent pass.
  for (const b of w.beds) {
    const isInn = b.owner === 'inn'
    registerInteractable({
      id: b.id, kind: 'mobsi', x: b.x, z: b.z, labelY: 0.8, radius: 2.2,
      focusName: () => t(isInn ? 'dream.inn.bunk' : 'dream.craft.bed'),
      prompt: () => `[E] ${t(isInn ? 'dream.inn.rent' : 'dream.craft.sleep')}`,
      onInteract: () => {
        if (document.pointerLockElement) document.exitPointerLock()
        sleepingBed = b
        if (isInn && !hasGuestPass.value) { showInn.value = true; return }
        showSleep.value = true
      }
    })
  }

  // forageable herbs + mushrooms growing in the wooded outskirts — picked
  // spots stay gone (and regrow on schedule) across reloads, see forageState.ts
  if (engine) w.forage.forEach((f, i) => {
    const id = `${WORLD_ID}-forage-${i}`
    if (!isForageAvailable(id)) return
    spawnForage(engine!, id, f.kind, f.x, f.z, {
      label: () => t(`dream.items.${itemDef(forageItemId(f.kind))?.nameKey ?? ''}`),
      prompt: () => `[E] ${t('dream.actions.pickUp')}`
    })
  })
}
// ─── cooking + sleeping panels ───────────────────────────────────────────────
const showCraft = ref(false)
const craftStation = ref<StationKind | null>(null)
const craftStationName = ref('')
// SPELL CREATION panel (the crystal-ball station) — see SpellCraftPanel.vue
const showSpellCraft = ref(false)
const showGuild = ref(false)
// as the player roams AWAY from the guild notice board (>50 m), swap a few
// non-accepted bounties so genuinely new quests await when they return
const BOARD_FAR_SQ = 50 * 50
let boardArmed = false // true once the player has been NEAR the board (arms one refresh on departure)
const tickBoardRefresh = (): void => {
  if (!world || !engine || showGuild.value) return
  const dx = engine.player.x - world.guildBoard.x, dz = engine.player.z - world.guildBoard.z
  const far = dx * dx + dz * dz > BOARD_FAR_SQ
  if (!far) { boardArmed = true } // within 50 m → arm the next departure
  else if (boardArmed) { boardArmed = false; refreshSomeBounties(2 + Math.floor(Math.random() * 2)) } // just left → refresh 2–3
}
// the HERALD preaches (SVM only) on a cadence: a fresh sermon line every ~8-12 s,
// facing the fountain square. He speaks no dialogue — only these ambient barks.
let heraldTimer = 4 // first sermon a few seconds after arrival
let heraldIdx = 0
const tickHerald = (dt: number): void => {
  if (!engine) return
  setSvmListener(engine.player.x, engine.player.z) // local SVMs attenuate with distance
  const herald = npcAgents.find((a) => a.id === 'herald')
  if (!herald) return
  herald.yaw = Math.atan2(-(0 - herald.x), -(-24 - herald.z)) // face the fountain (0,-24)
  heraldTimer -= dt
  if (heraldTimer <= 0) {
    heraldTimer = 8 + Math.random() * 4
    const id = HERALD_SVM_IDS[heraldIdx % HERALD_SVM_IDS.length]
    heraldIdx++
    if (id) playSvm(id, { speaker: npcName.get('herald') ?? 'Herald', throttleMs: 0, x: herald.x, z: herald.z })
  }
}
const onGuildChallenge = (type: string, tier: number): void => {
  if (document.pointerLockElement) document.exitPointerLock()
  void router.push({ path: '/dungeon', query: { ch: `${type}-${tier}` } })
}
const showSleep = ref(false)
let sleepingBed: DreamisWorld['beds'][number] | null = null
// guild inn: pay per night or buy a permanent stay, then go to the sleep screen
const showInn = ref(false)
const onInnRest = (buyPass: boolean): void => {
  const cost = buyPass ? INN_PASS_COST : INN_NIGHT_COST
  if (!hasGuestPass.value) {
    if (goldCount.value < cost) { toast(t('dream.inn.poor')); return }
    addGold(-cost)
    if (buyPass) { grantGuestPass(); toast(t('dream.inn.bought')) }
  }
  showInn.value = false
  showSleep.value = true
}
const onSleep = (hour: number): void => {
  const hours = sleepUntil(hour)
  showSleep.value = false
  toast(t('dream.craft.slept', { n: hours }))
  // it's not the player's own bed — the owner grumbles about the intrusion
  const bed = sleepingBed
  sleepingBed = null
  if (!bed) return
  const owner = npcAgents.find((a) => a.id === bed.owner)
  const name = npcName.get(bed.owner) ?? ''
  if (owner) emitBark(owner.id, 'trespass', owner.x, 1.9, owner.z)
  toast(t('dream.craft.bedTrespass', { name }))
}

// ─── doors: collider follows the open/closed state ───────────────────────────
const doorRuntime = new Map<string, { open: boolean; auto: boolean }>()

// ── night curfew (22:00–08:00): town doors lock for the PLAYER and need the
// G2 lockpick minigame; the guild hall is exempt and NPC transit is untouched
// (tickDoors' proximity auto-open never consults the lock). See doorLocks.ts.
const showLockpick = ref(false)
const lockpickSequence = ref('')
let lockpickDoor: DreamisWorld['doors'][number] | null = null
/** Standing inside a building footprint = you're INSIDE: the door always works
 *  (never lock the player in). Same rects the builder uses for `inBuilding`. */
const playerInsideBuilding = (): boolean => {
  if (!engine || !world) return false
  const { x, z } = engine.player
  return world.buildingRects.some((b) => Math.abs(x - b.x) < b.w / 2 && Math.abs(z - b.z) < b.d / 2)
}
/** Locked for the player right now? Only a CLOSED door can be locked (an open
 *  door stays free to pass/close), and never from inside the building. */
const doorLockedForPlayer = (dr: DreamisWorld['doors'][number]): boolean =>
  !doorRuntime.get(dr.id)!.open && isDoorLocked(clockHour.value, dr.id, dr.label) && !playerInsideBuilding()
const onDoorPicked = (): void => {
  showLockpick.value = false
  if (lockpickPlacedId) { // a PLACED house door (levelEditor `door:pick` flow)
    markDoorPicked(lockpickPlacedId) // same nightly relock rules as town doors
    openPlacedDoor(lockpickPlacedId)
    lockpickPlacedId = null
    toast(t('dream.mobsi.unlockedToast'))
    return
  }
  const dr = lockpickDoor
  lockpickDoor = null
  if (!dr) return
  markDoorPicked(dr.id) // stays unlocked until 08:00; relocks at the next 22:00
  setDoor(dr, true, false)
  toast(t('dream.mobsi.unlockedToast'))
}
// a night-locked PLACED rich-house door wants the same lockpick minigame the
// hard-built town doors use (levelEditor's wireDoor emits this)
let lockpickPlacedId: string | null = null
const offDoorPick = gameEvents.on('door:pick', ({ id }) => {
  if (playerStats.value.skills.lockpicking < 1) { playSvm('SVM_LOCKPICKING_NEED_LEARN'); return } // learn lockpicking first (Tropher)
  lockpickPlacedId = id
  lockpickDoor = null
  lockpickSequence.value = doorLockSequence(id)
  showLockpick.value = true
  if (document.pointerLockElement) document.exitPointerLock()
})
const setDoor = (dr: DreamisWorld['doors'][number], open: boolean, auto: boolean): void => {
  const rt = doorRuntime.get(dr.id)
  if (!rt || !world || rt.open === open) return
  rt.open = open
  rt.auto = auto
  tweenRotY(dr.hinge, open ? dr.dir * 1.3 : 0)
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
  tickLockWindow(clockHour.value) // 22:00 edge relocks every picked door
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
  focusDebugName.value = focus?.id ?? ''
}
const onFocusScreen = (x: number, y: number, visible: boolean): void => {
  focusScreen.value = { x, y, visible: visible && !!focusName.value }
}
const projectBarks = (): void => {
  if (!engine) return
  if (activeBarks.value.length === 0) { if (Object.keys(barkScreen.value).length) barkScreen.value = {} }
  else {
    const next: Record<string, { x: number; y: number; visible: boolean }> = {}
    for (const b of activeBarks.value) {
      const p = engine.projectToScreen(b.x, b.y, b.z)
      next[b.id] = { x: p.xPct, y: p.yPct, visible: p.visible }
    }
    barkScreen.value = next
  }
  // a live HP bar over the FOCUSED townsperson, but only while they are
  // aggressive to the player (a fighter targeting 'player') — updates on damage
  const fid = currentFocusId
  const tg = fid ? getTarget(fid) : undefined
  if (tg && tg.state !== 'dead' && fightManager.hostileToPlayer(fid)) {
    const it = getInteractable(fid)
    const headY = (it?.y ?? 0) + (it?.labelY ?? 1.8) + 0.4 // floor-relative so an upstairs foe's bar sits over its head
    const p = engine.projectToScreen(tg.x, headY, tg.z)
    enemyBars.value = p.visible ? [{ id: fid, hp: tg.hp, hpMax: tg.hpMax, x: p.xPct, y: p.yPct }] : []
  } else if (enemyBars.value.length) enemyBars.value = []
}

// ─── THE PROLOGUE — the first-arrival intro cinematic ────────────────────────
// A scripted camera flight opens on the open sea, closes on the deck of a
// grand merchant cog where the player and Samson (a fellow adventurer bound
// for the guild) stand at the rail, holds for their conversation, then pulls
// out as the ship makes for the island and cuts to a vista of Dreamis before
// the player steps ashore at the dock. The engine stays PAUSED throughout —
// the cinematic drives the camera, the water scroll and the ship by hand —
// so no physics or AI runs while the camera is out at sea.
const introActive = ref(false)
const introBars = ref(true) // letterbox during camera shots (collapsed while the dialogue runs)
const introFade = ref(0) // black cover: 1 during holds/cuts, 0 while shots play
let introRunning = false
let introSkipReq = false
let introShip: THREE.Group | null = null
let introSamson: THREE.Mesh | null = null
let introHeroFig: THREE.Mesh | null = null
let introClock = 0 // cinematic-owned time — the paused engine's clock stands still

interface CamPose { x: number; y: number; z: number; yaw: number; pitch: number }
/** A camera pose at (x,y,z) aimed at the target point. */
const lookPose = (x: number, y: number, z: number, tx: number, ty: number, tz: number): CamPose => {
  const dx = tx - x
  const dz = tz - z
  return { x, y, z, yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(ty - y, Math.hypot(dx, dz)) }
}
/** Smoothstep-eased blend between two poses (shortest-arc yaw). */
const mixPose = (a: CamPose, b: CamPose, t: number): CamPose => {
  const e = t * t * (3 - 2 * t)
  let dy = b.yaw - a.yaw
  while (dy > Math.PI) dy -= Math.PI * 2
  while (dy < -Math.PI) dy += Math.PI * 2
  return { x: a.x + (b.x - a.x) * e, y: a.y + (b.y - a.y) * e, z: a.z + (b.z - a.z) * e, yaw: a.yaw + dy * e, pitch: a.pitch + (b.pitch - a.pitch) * e }
}

// where the two men stand on deck — FORWARD of the mainmast so the eye-level
// dialogue shot frames Samson clean (ship-local; the group carries them while
// it sails)
const SAMSON_LOCAL = { x: -0.7, z: -3.3 }
const HERO_LOCAL = { x: 0.8, z: -2.4 }
const INTRO_FIG_H = 1.55

/** Per-frame cinematic housekeeping: hand-scrolled water (the engine is
 *  paused), the ship's ride at anchor, and billboarding the deck figures
 *  toward the scripted camera. */
const introStep = (dt: number, pose: CamPose): void => {
  introClock += dt
  if (world?.waterTexture) {
    world.waterTexture.offset.x += dt * 0.018
    world.waterTexture.offset.y += dt * 0.008
  }
  if (introShip) {
    introShip.position.y = INTRO_SHIP_SINK + Math.sin(introClock * 0.6) * 0.07
    introShip.rotation.z = Math.sin(introClock * 0.45) * 0.01
  }
  engine?.setCinematicCamera(pose)
  for (const fig of [introSamson, introHeroFig]) {
    if (!fig || !fig.visible || !introShip) continue
    fig.rotation.y = Math.atan2(pose.x - (introShip.position.x + fig.position.x), pose.z - (introShip.position.z + fig.position.z))
  }
}

/** Run one shot: `tick(t, dt)` returns the camera pose for progress t∈[0,1].
 *  Resolves at the end of `ms`, on skip, or once `until()` reports done. */
const introShot = (ms: number, tick: (t: number, dt: number) => CamPose, until?: () => boolean): Promise<void> =>
  new Promise((resolve) => {
    let last = performance.now()
    const start = last
    const step = (now: number): void => {
      if (!introRunning) { resolve(); return }
      const dt = Math.min((now - last) / 1000, 0.05)
      last = now
      const t = Math.min((now - start) / ms, 1)
      introStep(dt, tick(t, dt))
      if ((t >= 1 && !until) || introSkipReq || (until && until())) { resolve(); return }
      requestAnimationFrame(step)
    }
    requestAnimationFrame(step)
  })

const introDelay = (ms: number): Promise<void> => new Promise((r) => window.setTimeout(r, ms))
const skipIntro = (): void => { introSkipReq = true }

const runIntroCinematic = async (): Promise<void> => {
  if (introRunning || !engine || !world) return
  introRunning = true
  introSkipReq = false
  introActive.value = true // pauses the sim (isLive) — the cinematic owns the frame
  introBars.value = true
  introFade.value = 1
  if (document.pointerLockElement) document.exitPointerLock()
  setClock(9, 0) // the ship makes land in the bright of morning
  setSkyTime(darkness.value) // the sim is paused — push the new hour to the sky mesh by hand
  engine.setFog(30, 240) // establishing shots see the whole coast, not the 78 m gameplay veil
  // the prologue cog + the two men at its rail
  introShip = buildIntroShip()
  world.group.add(introShip)
  const mkFig = (tex: string, at: { x: number; z: number }): THREE.Mesh => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.95, INTRO_FIG_H), cutoutMaterial(tex, { doubleSide: true }))
    m.position.set(at.x, INTRO_SHIP_DECK_Y + INTRO_FIG_H / 2, at.z)
    introShip!.add(m)
    return m
  }
  introSamson = mkFig('npc-v6', SAMSON_LOCAL)
  introHeroFig = mkFig('npc-v2', HERO_LOCAL)
  const sp = introShip.position
  // the shot list — poses around the ship at anchor
  const seaWide = lookPose(30, 8, 152, sp.x, 4, sp.z)
  const seaNear = lookPose(17, 5.5, 133, sp.x, 4, sp.z)
  const alongside = lookPose(5.2, 3.9, 108, sp.x + 0.4, 3.3, sp.z - 0.5)
  const heroEye = lookPose(
    sp.x + HERO_LOCAL.x, INTRO_SHIP_DECK_Y + 1.48, sp.z + HERO_LOCAL.z,
    sp.x + SAMSON_LOCAL.x, INTRO_SHIP_DECK_Y + 1.35, sp.z + SAMSON_LOCAL.z
  )
  engine.setCinematicCamera(seaWide)
  try {
    await introDelay(350) // let the first frame settle behind black
    introFade.value = 0 // fade up on the open sea
    await introShot(4600, (t) => mixPose(seaWide, seaNear, t)) // Shot 1 — the sea, the ship a silhouette
    if (!introSkipReq) await introShot(5400, (t) => mixPose(seaNear, alongside, t)) // Shot 2 — closing on the cog
    if (!introSkipReq) await introShot(2600, (t) => mixPose(alongside, heroEye, t)) // Shot 3 — onto the deck, into the player's eyes
    if (!introSkipReq) {
      // the deck conversation — the camera IS the player now; the standing
      // hero figure gives way to first person
      if (introHeroFig) introHeroFig.visible = false
      introBars.value = false
      const opened = startDialogue({ npcId: 'samson', npcName: 'Samson' })
      if (opened) await introShot(600000, () => heroEye, () => !dialogueActive.value)
      introBars.value = true
      await introShot(900, () => heroEye) // a beat at the rail before the pull-out
    }
    if (!introSkipReq) {
      // Shot 4 — pull up and away while the cog gets under way for the harbour
      await introShot(6200, (t, dt) => {
        if (introShip) introShip.position.z -= dt * 2.3
        const to = lookPose(11, 8.5, 118, sp.x, 3.2, introShip?.position.z ?? sp.z)
        return mixPose(heroEye, to, Math.min(t * 2.2, 1))
      })
    }
    if (!introSkipReq) {
      // Shot 5 — hard cut: Dreamis from the water, the town climbing to the castle
      const vistaA = lookPose(34, 13, 78, 0, 5, -4)
      const vistaB = lookPose(26, 10.5, 62, 0, 5, -10)
      await introShot(5400, (t) => {
        if (t > 0.72) introFade.value = 1 // fade down over the last beat
        return mixPose(vistaA, vistaB, t)
      })
    }
    if (introSkipReq) {
      introFade.value = 1 // skipping mid-shot: fade out before the set is struck
      await introDelay(700)
    }
  } finally {
    finishIntro()
  }
}

/** Land the player: strike the prologue set, hand the camera back, and have
 *  Carlson receive him on the dock. Runs once, completed or skipped. */
const finishIntro = (): void => {
  if (!introRunning) return
  introRunning = false
  introFade.value = 1
  if (introShip && world) world.group.remove(introShip)
  introShip = null
  introSamson = null
  introHeroFig = null
  if (engine) {
    engine.setCinematicCamera(null)
    engine.setFog(null) // back to the gameplay veil
    engine.player.x = 0
    engine.player.z = 40.5
    engine.player.yaw = 0 // facing the Harbour Gate — the town rises ahead
    engine.player.pitch = 0
  }
  setWorldFlag('intro_played', 1)
  introActive.value = false
  window.setTimeout(() => { introFade.value = 0 }, 250) // fade in on the dock
  // Carlson receives the new arrival — he turns to the player and speaks up.
  // Face each other from LIVE positions at greet time (his routine may have
  // walked him a few steps across the dock since the world unpaused).
  window.setTimeout(() => {
    const c = agentManager.get('carlson')
    if (c && engine) {
      talkingAgent = c
      c.clearQueue()
      c.setState(getAiState('ZS_Talk')!)
      c.yaw = Math.atan2(-(engine.player.x - c.x), -(engine.player.z - c.z))
      engine.player.yaw = Math.atan2(-(c.x - engine.player.x), -(c.z - engine.player.z))
    }
    startDialogue({ npcId: 'carlson', npcName: 'Carlson' })
  }, 1400)
}

const anyPanelOpen = computed(() =>
  showInventory.value || showSheet.value || showJournal.value || showSettings.value || showMap.value || showBook.value ||
  dialogueActive.value || tradeActive.value || chapterCard.value.visible || !!poiInput.value || showContainer.value ||
  showCraft.value || showSleep.value || showGuild.value || showInn.value || showTrainer.value || showLockpick.value ||
  showHousePanel.value || showBookPicker.value || showChestEditor.value || showSpellCraft.value ||
  minigameActive.value
)
// register the [E] on every placed Arcade Machine (gated by the feature flag) —
// pressing it frees the pointer + opens the game chooser. Called after
// restorePlacements so saved cabinets are wired on load.
const registerArcades = (): void => {
  if (!minigamesEnabled) return
  for (const p of placedProps()) {
    if (p.propId !== 'arcadeMachine') continue
    registerInteractable({
      id: `arcade-${p.id}`,
      kind: 'prop', x: p.x, z: p.z, y: p.y, labelY: 1.4, radius: 2.4,
      enabled: () => !editorMode.value,
      focusName: () => t('dream.minigames.title'),
      prompt: () => `[E] ${t('dream.minigames.play')}`,
      onInteract: () => { if (editorMode.value) return; if (document.pointerLockElement) document.exitPointerLock(); openPicker() }
    })
  }
}
// using a map item in the inventory opens its overlay
const offMapOpen = gameEvents.on('map:open', ({ mapId }) => openMapById(mapId))
// using a book/scroll item opens the reader
const offBookOpen = gameEvents.on('book:open', ({ bookId }) => openBook(bookId))
// the receptionist's "see the board" choice opens the guild panel once dialogue
// closes; an editor-placed quest board emits the same event straight from [E],
// so the pointer may still be locked here
const offGuild = gameEvents.on('guild:open', () => { showGuild.value = true; if (document.pointerLockElement) document.exitPointerLock() })
// a teacher's "Can you teach me something?" topic hands off to the learning menu
// once their answer has finished playing (the DIA emits this from `onFinished`)
const offTrainer = gameEvents.on('trainer:open', ({ id }) => {
  const trainer = TRAINERS[id]
  if (!trainer) { console.warn(`[trainer] no trainer defined for id "${id}"`); return }
  if (document.pointerLockElement) document.exitPointerLock()
  activeTrainer.value = trainer
  showTrainer.value = true
})
// Haynold's scroll-writing hand-off: the instant the scribe SKILL is bought,
// close the learning menu and let Haynold run the immersive intro dialogue
// (DIA_HAYNOLD_SCROLLWRITING_LEARN → first recipe scroll + journal note + quest).
// skills whose purchase should CLOSE the panel and re-open the teacher, so the
// teacher's important "how to do it" LEARN dialog auto-runs (the 8 trophy skills
// + the two thief skills; Tropher teaches all of them, the Armourer the trophies).
const TEACH_REOPEN_SKILLS = new Set<string>([...TROPHY_TEACH_SKILL_IDS, 'lockpicking', 'pickpocket'])
const offTrainerLearned = gameEvents.on('trainer:learned', ({ id, what, recipeId }) => {
  // Tropher / the Armourer: buying a trophy or thief skill re-opens the teacher
  // so its important LEARN info (gated on the skill + a per-skill `taught_` flag)
  // plays its Gothic-2 how-to once. Other purchases (tanning/hardening/…) stay
  // in the panel so the player can keep buying the crafting chain.
  if ((id === 'armorer' || id === 'tropher') && what && TEACH_REOPEN_SKILLS.has(what)) {
    showTrainer.value = false
    startDialogue({ npcId: id, npcName: TRAINERS[id]?.name ?? id })
    return
  }
  if (id === 'haynold' && what === 'scrollwriting') {
    showTrainer.value = false
    startDialogue({ npcId: 'haynold', npcName: TRAINERS.haynold?.name ?? 'Haynold' })
    return
  }
  // the mage teachers' rune-path hand-off: buying a runecraft recipe closes the
  // menu and re-opens the mage, whose important DIA_<ID>_RUNELEARN then runs —
  // but only until that intro has been told (later purchases stay in the menu)
  if (recipeId?.startsWith('runecraft') && !knowsDia(`DIA_${id.toUpperCase()}_RUNELEARN`)) {
    showTrainer.value = false
    startDialogue({ npcId: id, npcName: TRAINERS[id]?.name ?? id })
    return
  }
  // Rykar's spell-shaping hand-off: buying the `spellcraft` talent re-opens him
  // so DIA_RYKAR_SPELLCRAFT_LEARN runs immediately (same pattern as Haynold)
  if (id === 'rykar' && what === 'spellcraft') {
    showTrainer.value = false
    startDialogue({ npcId: 'rykar', npcName: TRAINERS.rykar?.name ?? 'Rykar' })
  }
})
// a summon spell conjures a fighting ally (one at a time — recasting replaces
// it). The ally answers whoever is already hostile to the player and heels
// otherwise; its lifetime timer always despawns it (see summonAlly.ts).
let summonAlly: SummonedAlly | null = null
const offSummon = gameEvents.on('spell:summon', ({ summonId, duration, x, z }) => {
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
// an editor-placed crafting station opens the CraftPanel scoped to its kind —
// same panel the hard-built `w.stations` open, just reached via the event bus.
// The SPELL-CRYSTAL station is special: it opens the SpellCraftPanel instead,
// gated on the feature flag and the learned `spellcraft` skill (untaught
// players get a hint toast — the mages teach it).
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
  world?.group.remove(lightOrb.group)
  lightOrb.geo.dispose()
  lightOrb.mat.dispose()
  lightOrb = null
}
const offLightOrb = gameEvents.on('spellcraft:lightorb', ({ duration, color }) => {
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
// sleeping in an editor-placed bed (no owner → no trespass grumble; the town
// beds in `world.beds` open the same overlay via their own interactable above)
const offBedSleep = gameEvents.on('bed:sleep', () => {
  if (document.pointerLockElement) document.exitPointerLock()
  sleepingBed = null
  showSleep.value = true
})
// opening a placed chest (level-editor OR housing) → the deposit/withdraw panel
const offChestOpen = gameEvents.on('chest:open', ({ id }) => {
  if (document.pointerLockElement) document.exitPointerLock()
  containerTarget.value = id
  showContainer.value = true
})
// reading a house's FOR-SALE sign → open the buy/sell + furniture-shop panel for
// the nearest house (and arm the furniture editor if it is already owned)
const offHouseSign = gameEvents.on('house:sign', ({ x, z }) => {
  const near = nearestHouseTo(currentHouses(), x, z)
  if (!near) return
  housePanelHouseId.value = near.houseId
  housePanelPropId.value = near.propId
  if (isOwned(near.houseId)) armedHouseId.value = near.houseId
  showHousePanel.value = true
  if (document.pointerLockElement) document.exitPointerLock()
})

const onCanvasClick = (): void => {
  if (isTouch || anyPanelOpen.value) return
  if (document.pointerLockElement !== canvasRef.value) canvasRef.value?.requestPointerLock()
}
const onPointerLockChange = (): void => { isPointerLocked.value = document.pointerLockElement === canvasRef.value }

// ESC → "Main Menu": autosave first (so Continue resumes exactly here next
// session), then a full reboot onto '/' so the menu starts from a clean slate
const onExitGame = async (): Promise<void> => {
  showSettings.value = false
  try { await writeSave('auto', t('dream.save.auto')) } catch { /* exit anyway — the last rotation survives */ }
  window.location.hash = '#/'
  window.location.reload()
}

/** ESC closes the top-most open panel (highest overlay first) instead of opening
 *  the settings menu over it. Mirrors `anyPanelOpen` minus showSettings (the
 *  toggle in onGameKey closes it) and minus map/book (swallowed at the top of
 *  onGameKey). Returns true when something was closed. */
const closeEscTopPanel = (): boolean => {
  if (poiInput.value) { poiInput.value = null; return true }
  if (showChestEditor.value) { showChestEditor.value = false; return true }
  if (showHousePanel.value) { showHousePanel.value = false; return true }
  if (housingEditorActive.value) { closeHousingEditor(); return true }
  if (chapterCard.value.visible) { dismissChapterCard(); return true }
  if (tradeActive.value) { closeTrade(); return true }
  if (dialogueActive.value) return true // DialogueBox's own Escape handler aborts the conversation
  if (showLockpick.value) { showLockpick.value = false; return true }
  if (showContainer.value) { showContainer.value = false; return true }
  if (showTrainer.value) { showTrainer.value = false; return true }
  if (showGuild.value) { showGuild.value = false; return true }
  if (showInn.value) { showInn.value = false; return true }
  if (showSleep.value) { showSleep.value = false; return true }
  if (showSpellCraft.value) { showSpellCraft.value = false; return true }
  if (showCraft.value) { showCraft.value = false; return true }
  if (showInventory.value) { showInventory.value = false; return true }
  if (showSheet.value) { showSheet.value = false; return true }
  if (showJournal.value) { showJournal.value = false; return true }
  return false
}

const onGameKey = (e: KeyboardEvent): void => {
  const tgt = e.target
  if (tgt instanceof HTMLElement && ['INPUT', 'TEXTAREA', 'SELECT'].includes(tgt.tagName)) return
  // the prologue cinematic swallows every scene shortcut (the DialogueBox keeps
  // its own key handling for the deck conversation)
  if (introActive.value) return
  // a panel's own capture-phase Escape handler (inventory/dialogue/container/…)
  // already closed it this keypress — stopPropagation() can't stop OTHER window
  // listeners, so without this guard the same press would reopen settings on top
  if (e.code === 'Escape' && e.defaultPrevented) return
  // an open map/book reader swallows Escape and M — they close the overlay
  if (showMap.value || showBook.value) {
    if (e.code === 'Escape' || e.code === 'KeyM') { e.preventDefault(); showMap.value = false; showBook.value = false }
    return
  }
  // level editor: object manipulation (checked before the POI/X shortcut below)
  if (editorMode.value) {
    // G — drop a held object, else place the palette selection
    if (e.code === 'KeyG') { e.preventDefault(); const n = isHolding() ? dropHeld() : placeSelected(); toast(n ? `Placed ${n}` : 'Pick an object from the palette'); return }
    // F — pick up (grab) the aimed object so it follows the crosshair
    if (e.code === 'KeyF') { e.preventDefault(); if (isHolding()) { dropHeld() } else if (grabFocused(currentFocusId)) { toast('Picked up — aim + G/Ctrl-Click to drop, X to delete') } else { toast('Aim at a placed object to pick it up') } return }
    // X / Delete — delete a held object, else the aimed placement
    if (e.code === 'KeyX' || e.code === 'Delete') { e.preventDefault(); if (isHolding()) { deleteHeld(); toast('Deleted') } else if (isPlaced(currentFocusId)) { removePlaced(currentFocusId); toast('Deleted') } else if (currentFocusId.startsWith('poi-')) { deleteFocusedPoi() } return }
    if (e.code === 'KeyQ' || e.code === 'KeyE') { e.preventDefault(); rotatePreview(e.code === 'KeyE' ? 90 : -90); return }
    // R — bind a book to the aimed BOOKSTAND (lectern), or clear it (a picker list)
    if (e.code === 'KeyR') { e.preventDefault(); if (chestFillable(currentFocusId)) openChestEditor(currentFocusId); else openBookStandPicker(currentFocusId); return }
  }
  // HOUSING EDITOR: same place/grab/rotate/delete flow as the level editor, but
  // scoped to the owned house's furniture palette + interior (never both at once —
  // tickHousing disables it while the dev level editor is on)
  if (housingEditorActive.value && !editorMode.value) {
    if (e.code === 'KeyG') { e.preventDefault(); const n = isHoldingHousing() ? dropHousing() : placeHousingSelected(); toast(n ? t('dream.housing.placedToast', { name: n }) : t('dream.housing.pickFirst')); return }
    if (e.code === 'KeyF') { e.preventDefault(); if (isHoldingHousing()) { dropHousing() } else if (grabHousing(currentFocusId)) { toast(t('dream.housing.grabbedToast')) } return }
    if (e.code === 'KeyX' || e.code === 'Delete') { e.preventDefault(); if (isHoldingHousing()) { deleteHousingHeld(); toast(t('dream.housing.removedToast')) } else if (isPlacedHousing(currentFocusId)) { removeHousing(currentFocusId); toast(t('dream.housing.recycledToast')) } return }
    if (e.code === 'KeyQ' || e.code === 'KeyE') { e.preventDefault(); rotateHousing(e.code === 'KeyE' ? 90 : -90); return }
  }
  // delete the focused POI marker with X (not a rebindable action)
  if (e.code === 'KeyX' && currentFocusId.startsWith('poi-')) { e.preventDefault(); deleteFocusedPoi(); return }
  // editor: swallow keys whose normal action (sneak on Ctrl, torch on F, …) would
  // disrupt placement — Ctrl+Click placement still works (it reads e.ctrlKey directly).
  // Applies to BOTH the dev level editor AND the housing editor: in either, Ctrl is
  // the placement modifier, so it must never fall through to the sneak/crouch toggle.
  if ((editorMode.value || housingEditorActive.value) && (e.code === 'ControlLeft' || e.code === 'ControlRight' || e.code === 'KeyF')) { e.preventDefault(); return }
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
    case 'map': {
      // The map is a full-screen overlay: never open it ON TOP of another
      // menu, or the two stack on the HUD. Journal + inventory are browsable
      // HUD panels the map HANDS OFF from — M closes them and opens the map so
      // exactly one overlay shows. Any other open menu (teach/dialogue/
      // character sheet, trade, craft, guild, …) blocks M entirely.
      const mapBlocked = dialogueActive.value || showTrainer.value || showSheet.value ||
        tradeActive.value || showCraft.value || showGuild.value || showInn.value ||
        showSleep.value || showLockpick.value || showContainer.value || showChestEditor.value ||
        showBookPicker.value || showHousePanel.value || showSettings.value ||
        chapterCard.value.visible || !!poiInput.value
      if (mapBlocked) break
      openTownMap() // openMapById hands off (closes) the inventory/journal on success
      break
    }
    // ESC closes the top-most open panel first; only with nothing open does it
    // toggle the settings menu (which a second ESC then closes)
    case 'settings': if (!closeEscTopPanel()) { showSettings.value = !showSettings.value; exitLock(showSettings.value) } break
    case 'torch': torchDrawn.value = !torchDrawn.value; break
    case 'sneak': if (engine) toast(engine.toggleSneak() ? t('dream.ai.sneakOn') : t('dream.ai.sneakOff')); break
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

const isLive = computed(() => !isGamePaused.value && !anyPanelOpen.value && !introActive.value)
watch(isLive, (live) => { engine?.setPaused(!live); if (live) startGameplay(); else stopGameplay() })
watch(detailLevel, () => engine?.resize())
watch(keybinds, () => engine?.setCameraKeys(bindToken('camera'), bindToken('lookBack'), [bindToken('sprint')]), { deep: true })
// a Scroll of Return used in town teleports the player into the dungeon
const offTravel = gameEvents.on('travel', ({ dest }) => { if (dest === 'dungeon') { if (document.pointerLockElement) document.exitPointerLock(); void router.push({ path: '/dungeon', query: { f: deepestFloor.value } }) } })
// resume an NPC's daily routine once the player closes the dialogue
watch(dialogueActive, (active) => {
  if (!active && talkingAgent) { talkingAgent.applyRoutine(getAiState, clockHour.value, true); talkingAgent = null }
})

// DEV-only: remember the player's live position ACROSS a hot-reload so testing
// across town isn't reset to the harbour spawn on every code edit. Session-scoped
// (per-tab, cleared when the tab closes) so it never leaks into the real save.
let stopAutosave: (() => void) | null = null

const DEV_RESUME_KEY = 'dream_dev_resume_world'
interface DevResume { x: number; y?: number; z: number; yaw: number }
const readDevResumePos = (): DevResume | null => {
  try {
    const raw = sessionStorage.getItem(DEV_RESUME_KEY)
    if (!raw) return null
    const p = JSON.parse(raw) as DevResume
    return typeof p?.x === 'number' && typeof p?.z === 'number' && typeof p?.yaw === 'number' ? p : null
  } catch { return null }
}
const saveDevResumePos = (): void => {
  if (!import.meta.env.DEV || !engine) return
  try {
    const p = engine.player
    // `y` too, so a reload on raised terrain (West Terrace) lands back up there
    sessionStorage.setItem(DEV_RESUME_KEY, JSON.stringify({ x: p.x, y: p.y, z: p.z, yaw: p.yaw }))
  } catch { /* storage full / unavailable — non-fatal */ }
}

onMounted(() => {
  const canvas = canvasRef.value
  if (!canvas) return
  // third-person: the player's own hit/heal numbers pop off the avatar (else the
  // HP-bar corner). Reads `engine` lazily — assigned later in this handler.
  setSelfAnchor(() => engine?.playerScreenAnchor() ?? null)
  // Gothic-2 Khorinis day theme, converted to a seamless quiet loop.
  startAmbientMusic('town')
  if (import.meta.env.DEV) window.addEventListener('beforeunload', saveDevResumePos)
  engine = new DreamEngine(canvas, [], {
    onShardCollected: () => {},
    onNpcNear: () => {},
    onTick: (dt) => {
      tickClock(dt)
      tickLookHint(dt) // retire the "click to look" hint after the first 2 min of play
      setSkyTime(darkness.value)
      // the sprint plant works in town too — nothing else owns moveScale here,
      // but it must still be re-applied every frame so it lapses on expiry
      tickBuffs()
      engine!.player.moveScale = speedMultiplier()
      agentManager.tick(dt, { x: engine!.player.x, z: engine!.player.z, sneaking: false, loud: engine!.player.speed > 6 })
      tickFires(dt)
      tickPortals(dt)
      tickEditorPreview()
      tickHousing()
      tickHousingPreview()
      fightManager.tick(dt) // the town militia, once provoked, closes + attacks
      tickJustice(dt)
      // keep townsfolk from stacking on the same tile (plane-overlap flicker)
      separateBodies(npcAgents.map((a) => ({ body: a, r: 0.42 })))
      // NPCs roam their routines — keep their talk/fight anchors on the agent
      for (const a of npcAgents) {
        const it = getInteractable(a.id)
        if (it) { it.x = a.x; it.z = a.z; if (it.y !== undefined) it.y = a.y } // y tracks the floor so an NPC stays talkable wherever it walks
        const tg = getTarget(a.id)
        if (tg) { tg.x = a.x; tg.z = a.z }
      }
      updateProjectiles(dt)
      thirdPersonView.value = engine!.isThirdPerson()
      agentSprites?.setCamera(engine!.player.x, engine!.player.z)
      agentSprites?.update(dt)
      if (summonAlly) { summonAlly.tick(dt); if (summonAlly.done) summonAlly = null }
      tickDoors()
      tickBarks()
      tickParty(dt) // companions: mezzanine chatter or the follow/fight loop
      tickLightOrb() // the spellcraft light-orb follows the player while it lasts
      tickHerald(dt) // the fountain herald preaches about the evil in the dungeon
      tickBoardRefresh() // roam >50 m from the notice board → new quests appear
      if (world?.waterTexture) { world.waterTexture.offset.x = performance.now() * 0.00002 }
    },
    onAfterRender: projectBarks,
    onFocusChange,
    onFocusScreen
  }, buildDreamisWorld)
  world = engine.getWorld() as DreamisWorld
  // entering the world (a fresh session or returning from the dungeon) always
  // clears any crime-aggro the barracks officer holds, so his fine is payable —
  // he is the collector, never a lifelong on-sight hunter (see BARRACKS_OFFICER_ID)
  forgetMurderWitness(BARRACKS_OFFICER_ID)
  if (import.meta.env.DEV) validateWorld('world', world.colliders)
  colliderOverlay = makeColliderOverlay(world.colliders)
  colliderOverlay.visible = showColliders.value
  world.group.add(colliderOverlay)
  agentSprites = new AgentSpriteSet(world.group, world.billboards)
  agentSprites.setSurfaces(world.surfaces ?? []) // NPCs stand on raised floors
  // an NPC that beds down climbs ONTO its bed as it lies over: the mattress top
  // sits at y 0.55 and the quilt on top of it at 0.61, so the body rests at 0.58
  agentSprites.setSleepSpots(world.beds.map((b) => ({ x: b.x, z: b.z, y: BED_LIE_Y, r: BED_CLAIM_R })))
  combat = createPlayerCombat({
    engine: () => engine,
    playSound: (n, r, p) => playSound(n, r, p),
    spawnProjectile,
    findSpellTarget,
    onTargetReact: reactTarget,
    onFeedback: (key) => toast(t(`dream.combat.${key}`)),
    onOutcome: (outcome, damage, crit, targetId) => { if ((outcome === 'hit' || outcome === 'ko' || outcome === 'dead') && targetId) floatDmgAt(targetId, damage, crit) },
    onPlayerDeath: handlePlayerDefeat
  })
  combatRef.value = combat
  engine.setEquippedMelee(!!equipped.value.melee) // seed the hip sheath for the loaded loadout
  // DEV-only QA handle (like window.__dreamEngine): lets headless smoke scripts
  // grant an item to exercise inventory-gated UI (maps, books). Never in prod.
  if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).__dreamQA = { give: (id: string, n = 1) => addItem(id, n), openBook: (id: string) => openBook(id), clock: (h: number, m = 0) => setClock(h, m), equip: (id: string) => equipItem(id), bag: () => { addItem('itmi_bagSpells', 1); toast(`+ ${t('dream.items.bagSpells')}`) }, lp: (n: number) => grantLp(n) }
  // the town militia fights the player through the shared fight manager
  fightManager.clear()
  fightManager.init({
    playerPos: () => ({ x: engine?.player.x ?? 0, z: engine?.player.z ?? 0 }),
    playerYaw: () => engine?.player.yaw ?? 0,
    damagePlayer: (raw, damageType) => combat?.damagePlayer(raw, damageType),
    playerAttacking: () => combatRef.value?.attacking ?? false,
    onFighterAttack: (id) => agentSprites?.react(id, 'attack'),
    // a party companion's shot resolves in partyScene (ally → monster); every
    // other archer in town is shooting at the PLAYER
    onFighterShoot: (id) => { if (!partyCompanionShoot(id)) shootArrowAtPlayer(id) },
    playSound: (n, r, p) => playSound(n, r, p),
    worldColliders: () => world?.colliders ?? [] // no hitting through walls
  })
  // bind the editor + register the shipped container-loot BEFORE populate: the
  // `w.containers` loop reads `containerLootFor(id)` (which needs the scene key)
  // to override each container's random roll with any editor-set contents.
  bindEditor(engine, 'world')
  registerContainerLootBase('world', WORLD_CONTAINER_LOOT)
  populate(world)
  // the five adventurers: guild-mezzanine idlers, or followers if in the party
  bindPartyScene({
    sceneKey: 'world',
    sprites: agentSprites,
    worldGroup: world.group,
    colliders: world.colliders,
    surfaces: world.surfaces ?? [],
    playerPos: () => ({ x: engine?.player.x ?? 0, z: engine?.player.z ?? 0 }),
    playSound: (n, r, p) => playSound(n, r, p),
    toast,
    texts: () => ({ talk: t('dream.actions.talk'), betrayed: t('dream.party.betrayedToast') })
  })
  worldMonstersSleep() // seed the night state for whatever hour we loaded into
  for (const poi of poisForWorld(WORLD_ID)) addPoiMarker(poi) // restore saved markers
  // spawn the player: normally at the harbour dock, but just in front of the
  // town's dungeon portal when returning up from the dungeon (one-shot flag)
  const devResume = import.meta.env.DEV ? readDevResumePos() : null
  const loadedSpawn = consumePendingSpawn('dreamis')
  // PROLOGUE gate: the intro cinematic plays on the FIRST-ever town entry (and
  // on demand via ?intro=1 for QA) — never over a loaded save or a return trip
  const introArrival = !loadedSpawn && pendingRescue() === null && !sessionStorage.getItem('dreamReturnFromDungeon') &&
    (worldVisitCount('dreamis') === 0 || route.query.intro === '1')
  if (loadedSpawn) {
    // a save was just loaded — restore the exact position it was written at
    // (highest priority: a load reboot supersedes every other spawn flow)
    engine.player.x = loadedSpawn.x
    engine.player.z = loadedSpawn.z
    if (loadedSpawn.y != null) engine.player.y = loadedSpawn.y // land back on raised terrain
    engine.player.yaw = loadedSpawn.yaw
  } else if (pendingRescue() !== null) {
    // GUILD RESCUE: pulled out of the dungeon before the monsters finished you —
    // arrive at the receptionist desk, facing Guildmistress Aria for her word on
    // the toll (see her rescue info in townDialogues + the trigger below).
    sessionStorage.removeItem('dreamReturnFromDungeon') // a rescue supersedes the normal portal return
    const recep = world.npcSpots.find((s) => s.id === 'guild-receptionist')
    engine.player.x = recep?.x ?? 14
    engine.player.z = (recep?.z ?? -56.3) + 4.3 // stand in front of the desk
    engine.player.yaw = 0 // face the desk (−z)
  } else if (sessionStorage.getItem('dreamReturnFromDungeon')) {
    sessionStorage.removeItem('dreamReturnFromDungeon')
    engine.player.x = world.dungeonPortal.x
    engine.player.z = world.dungeonPortal.z + 2.5
    engine.player.yaw = 0 // face away from the portal, into the plaza
  } else if (introArrival) {
    // PROLOGUE: the voyage ends at the harbour dock — the cinematic plays over
    // this position and hands control back here when the player steps ashore
    engine.player.x = 0
    engine.player.z = 40.5
    engine.player.yaw = 0 // facing the Harbour Gate — the town rises ahead
  } else if (devResume) {
    // DEV: a hot-reload (a .vue edit reloads the page) used to yank the player
    // back to the harbour spawn every time — maddening while testing something
    // across town. Resume the last live position instead (session-scoped, dev-only).
    engine.player.x = devResume.x
    engine.player.z = devResume.z
    if (devResume.y != null) engine.player.y = devResume.y // land back on raised terrain
    engine.player.yaw = devResume.yaw
  } else {
    engine.player.x = world.spawn.x
    engine.player.z = world.spawn.z
    engine.player.yaw = world.spawn.yaw
  }
  engine.setPaused(!isLive.value)
  engine.start()
  engine.setCameraKeys(bindToken('camera'), bindToken('lookBack'), [bindToken('sprint')])
  ;(window as unknown as Record<string, unknown>).__dreamEngine = engine
  // saves anchor to the live position; the background autosave runs while the
  // sim is live (skipped whenever a panel/menu pauses play)
  setScenePosProvider(() => engine ? ({ route: 'dreamis', x: engine.player.x, y: engine.player.y, z: engine.player.z, yaw: engine.player.yaw }) : null)
  stopAutosave = startAutosave({
    isBlocked: () => !isLive.value,
    title: () => t('dream.save.auto'),
    onSaved: () => toast(t('dream.save.autosaved'))
  })
  // DEV housing QA: place a house/sign programmatically, buy/furnish/sell without
  // the editor UI dance, so headless smoke scripts can prove the full loop.
  if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).__dreamHousing = {
    place: (propId: string) => { editorSelected.value = propId; return placeSelected() },
    houses: () => currentHouses(),
    id: (propId: string, x: number, z: number) => houseIdAt(propId, x, z),
    buy: (houseId: string, propId: string) => { const r = buyHouse(houseId, propId); refreshHouses(); armedHouseId.value = houseId; return r },
    buyFurniture: (houseId: string, propId: string) => buyFurniture(houseId, propId),
    sell: (houseId: string) => { const r = sellHouse(houseId); refreshHouses(); return r },
    arm: (houseId: string) => { armedHouseId.value = houseId },
    inside: () => (engine ? houseContaining(engine.player.x, engine.player.z) : null),
    select: (propId: string) => { housingSelected.value = propId },
    placeFurniture: () => placeHousingSelected(),
    placedIds: () => housingPlacedIds(),
    remove: (interId: string) => removeHousing(interId),
    avail: (houseId: string, propId: string) => availableFurniture(houseId, propId),
    ownedCount: (houseId: string, propId: string) => ownedFurniture(houseId, propId),
    placements: (houseId: string) => housePlacements(houseId),
    bounds: (houseId: string) => interiorBoundsOf(houseId),
    active: () => activeHouseId.value,
    editorOpen: () => housingEditorActive.value
  }
  ;(window as unknown as Record<string, unknown>).__town = {
    // QA: replay the prologue cinematic on demand (also: /world#/?intro=1)
    intro: () => { void runIntroCinematic() },
    party: () => partyBodies(),
    introState: () => ({ active: introActive.value, running: introRunning, fade: introFade.value, bars: introBars.value }),
    agents: () => npcAgents.map((a) => ({ id: a.id, x: a.x, z: a.z, yaw: a.yaw, anim: a.anim, state: a.currentStateId, wp: a.routineWp })),
    setHour: (h: number) => setClock(h, 5),
    freeze: () => { clockSpeed.value = 0 },
    // combat/crime QA (read-only): loadout gear per NPC + live justice state, so
    // headless smoke scripts can prove NPCs spawn armed and the mob/fine react
    loadout: (id: string) => npcLoadouts.get(id) ?? null,
    target: (id: string) => { const tg = getTarget(id); return tg ? { hp: tg.hp, hpMax: tg.hpMax, armor: tg.armor, state: tg.state } : null },
    crime: () => ({ wanted: townWanted.value, fine: townFine.value, lethal: mobLethal, angry: [...angryNpcs] })
  }
  startGameplay()
  cheatDispose = installCheatListener((on) => toast(on ? 'Cheat mode ON — focus shows object names' : 'Cheat mode OFF'))
  setDoorTexts(() => ({ // i18n for placement-door prompts (rich houses)
    open: t('dream.town.doorOpen'), close: t('dream.town.doorClose'),
    locked: t('dream.mobsi.locked'), pick: t('dream.town.doorPick'),
    noPicks: t('dream.mobsi.noLockpicks')
  }))
  setBookStandTexts((bookId) => { // i18n for readable-bookstand focus label + [E] read prompt
    const def = bookById(bookId)
    return { title: def ? t(`dream.books.${def.titleKey}`) : '', prompt: `[E] ${t('dream.actions.read')}` }
  })
  setBedText(() => t('dream.craft.sleep')) // i18n "[E] Sleep" for placed beds
  setChestText(() => t('dream.actions.open')) // i18n "[E] Open" for placed chests
  setStationText((kind) => ( // i18n "[E] Create rune" / "[E] Create spell" for a placed orrery / crystal ball
    kind === 'runeShrine' ? t('dream.craft.createRune')
    : kind === 'spellCrystal' && spellcraftEnabled() ? t('dream.spellcraft.create')
    : null
  ))
  setHousingChestText(() => t('dream.actions.open')) // …and housing-placed chests
  registerSceneDefaults('world', WORLD_FURNISH_VERSION, WORLD_PLACEMENTS) // ship interiors pre-furnished (movable)
  restorePlacements() // re-spawn saved + seed the default tavern furniture
  registerArcades() // wire [E] on any placed Arcade Machine (feature-flagged)
  // ── housing: link signs to houses, name furniture (i18n), spawn owned homes ──
  bindHousing(engine)
  setFurnitureNamer((propId) => t(`dream.housing.furniture.${FURNITURE.find((f) => f.propId === propId)?.nameKey ?? propId}`))
  setHouseSignResolver((x, z) => {
    const near = nearestHouseTo(currentHouses(), x, z)
    if (!near) return { name: t('dream.housing.sign.title'), prompt: `[E] ${t('dream.actions.read')}` }
    const name = isOwned(near.houseId)
      ? t('dream.housing.sign.owned')
      : t('dream.housing.sign.forSale', { n: housePrice(near.propId) })
    return { name, prompt: `[E] ${t('dream.actions.read')}` }
  })
  refreshHouses() // spawn furniture for any house already owned
  editorDispose = installEditorListener((on) => { toast(on ? 'Level editor ON — pick an object, aim, press G' : 'Level editor OFF'); if (on && document.pointerLockElement) document.exitPointerLock() })
  document.addEventListener('pointerlockchange', onPointerLockChange)
  window.addEventListener('keydown', onGameKey, { capture: true })

  // per-world STARTUP hook — scripted spawns / routine changes / events for town
  runWorldStartup('dreamis', {
    playerLevel: playerStats.value.level,
    deepestFloor: deepestFloor.value,
    clockHour: clockHour.value,
    spawnNpc: (spot) => spawnTownNpc(spot as unknown as NpcSpot),
    setRoutine: (npcId, routine) => {
      const a = agentManager.get(npcId)
      if (a) { a.routine = routine as typeof a.routine; a.applyRoutine(getAiState, clockHour.value, true) }
    },
    spawnPoint: { x: world.spawn.x, z: world.spawn.z },
    spawnAhead: (dist) => ({ x: engine!.player.x - Math.sin(engine!.player.yaw) * dist, z: engine!.player.z - Math.cos(engine!.player.yaw) * dist }),
    engine,
    world,
    toast
  })
  endWorldTransition() // clear the between-worlds loading cover — the town is built
  // PROLOGUE: the first-ever arrival sails in on the merchant cog (skippable)
  if (introArrival) void runIntroCinematic()
  // guild dungeon-rescue: the instant the town is live, open Aria's dialogue so she
  // comments on the toll (her rescue info auto-runs; it clears the pending rescue).
  if (pendingRescue() !== null) {
    window.setTimeout(() => { startDialogue({ npcId: 'guild-receptionist', npcName: 'Guildmistress Aria' }) }, 550)
  }
})

onUnmounted(() => {
  setSelfAnchor(null) // stop resolving self-numbers against this scene's engine
  unbindPartyScene() // companion bodies are scene-owned; party STATE persists
  // a mid-prologue scene swap: stop the shot loops cold; finishIntro's guard
  // then no-ops so nothing touches the disposed engine (the intro will simply
  // replay on the next fresh arrival)
  introRunning = false
  saveDevResumePos() // SPA nav away — remember where we were (dev-only, no-op in prod)
  if (import.meta.env.DEV) window.removeEventListener('beforeunload', saveDevResumePos)
  setScenePosProvider(null)
  stopAutosave?.()
  stopGameplay()
  stopAmbientMusic()
  clearBuffs() // a timed buff must not survive the scene that granted it
  if (axeStowTimer) clearTimeout(axeStowTimer)
  if (axeHitTimer) clearTimeout(axeHitTimer)
  if (axeCooldownTimer) clearTimeout(axeCooldownTimer)
  cheatDispose?.()
  editorDispose?.()
  offFinePaid()
  offPickpocketCaught()
  clearEditor()
  setHouseSignResolver(null)
  clearHousing()
  offHouseSign()
  offDoorPick()
  document.removeEventListener('pointerlockchange', onPointerLockChange)
  window.removeEventListener('keydown', onGameKey, { capture: true })
  if (document.pointerLockElement) document.exitPointerLock()
  combat?.dispose()
  summonAlly?.despawn(false) // the ally never outlives its scene
  summonAlly = null
  offSummon()
  fightManager.clear()
  clearFires()
  clearPortals()
  agentManager.clear()
  agentSprites?.dispose()
  clearInteractables()
  clearDialogues()
  clearTargets()
  clearBarks()
  clearSvm()
  closeTrade()
  offTravel()
  offSpellReadied()
  if (readiedTimer) clearTimeout(readiedTimer)
  if (playerKoTimer) cancelAnimationFrame(playerKoTimer)
  offMonsterSleep()
  offGuild()
  offMapOpen()
  offBookOpen()
  offTrainer()
  offTrainerLearned()
  offCraft()
  clearSpellTestToast()
  offSpellTest()
  removeLightOrb()
  offLightOrb()
  offBedSleep()
  offChestOpen()
  setBedText(null)
  setChestText(null)
  setStationText(null)
  setHousingChestText(null)
  for (let i = projectiles.length - 1; i >= 0; i--) removeProjectile(i)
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

    //- HUD (hidden while the prologue cinematic owns the frame)
    div.absolute.inset-0.pointer-events-none(v-if="!introActive")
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
        div.world-focus-debug(v-if="debugMode && focusDebugName") {{ focusDebugName }}

      //- floating HP bars over aggressive townsfolk
      div.absolute(v-for="b in enemyBars" :key="b.id" class="-translate-x-1/2 -translate-y-full" :style="{ left: b.x + '%', top: b.y + '%' }")
        div.enemy-bar
          div.enemy-bar-fill(:style="{ width: Math.round(b.hp / Math.max(1, b.hpMax) * 100) + '%' }")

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
      div.world-text.absolute.left-0.right-0.text-center.animate-pulse(v-if="!isTouch && !isPointerLocked && !anyPanelOpen && !lookHintDone" class="top-[62%]") {{ t('dream.clickToLook') }}

      //- hotbar
      div.absolute.flex.gap-1(style="bottom:calc(0.6rem + env(safe-area-inset-bottom,0px));left:50%;transform:translateX(-50%)")
        div.hotbar-slot(v-for="s in 8" :key="s" :class="{ 'hotbar-empty': hotbarCount(s - 1) === 0 }")
          div.hotbar-key F{{ s }}
          img.hotbar-icon(v-if="hotbarItem(s - 1)" :src="prependBaseUrl(`/images/dream/item-${itemDef(hotbarItem(s - 1)).icon}${detailAssetSuffix}.png`)" alt="")
          span.hotbar-count(v-if="hotbarCount(s - 1) > 0") {{ hotbarCount(s - 1) }}

      //- drawn-weapon icon + charge (bottom-left); ranged shows the ammo left beside it
      div.absolute.flex.items-center(v-if="weaponIconSrc" style="bottom:calc(4.2rem + env(safe-area-inset-bottom,0px));left:calc(1rem + env(safe-area-inset-left,0px))")
        img.dg-weapon(:src="weaponIconSrc" alt="")
        span.dg-ammo(v-if="weaponMode === 'ranged'" :class="{ 'dg-ammo-low': ammoLeft <= 5 }") {{ ammoLeft }}
      //- first-person MELEE: the player's arm + sword, slashing on attack
      div.dg-fpweapon(v-show="(axeDrawn || (armed && weaponMode === 'melee')) && !thirdPersonView" :class="{ 'dg-slash': vmSwinging }")
        img.dg-fp-img(:src="fpArmSrc" alt="")
      //- ranged drawn: lightweight held-icon viewmodel
      div.dg-viewmodel(v-show="armed && weaponIconSrc && weaponMode === 'ranged' && !thirdPersonView" :class="{ 'dg-vm-swing': vmSwinging }")
        img.dg-vm-img(:src="weaponIconSrc" alt="")
      //- MAGIC: right hand holding the active rune with a circular charge ring
      div.dg-castvm(v-show="armed && weaponMode === 'magic' && !thirdPersonView" :class="{ 'dg-casting': charging }")
        div.dg-cast-hand ✋
        div.dg-rune-orb
          div.dg-rune-ring(v-if="charging" :style="{ background: `conic-gradient(#ffe27a ${chargeProgress * 360}deg, rgba(18,14,8,0.6) 0deg)` }")
          img.dg-rune-img(v-if="weaponIconSrc" :src="weaponIconSrc" alt="")

      //- spell drawn/switched: flash the spell name top-centre for 1.5 s
      Transition(name="dream-fade")
        div.dg-spellname.absolute.left-0.right-0.text-center.pointer-events-none(v-if="readiedSpellName" style="top:calc(3.2rem + env(safe-area-inset-top,0px))") {{ readiedSpellName }}

      //- off-hand torch viewmodel (left hand) when a torch is lit
      div.torch-vm(v-if="torchDrawn && !thirdPersonView")
        div.torch-stick
        div.torch-flame

      //- drawing a map/book from the pocket — slides up before its overlay opens
      transition(name="draw-pop")
        div.dg-drawpocket(v-if="drawingItem")
          img.dg-drawpocket-img(:src="prependBaseUrl(`/images/dream/item-${drawingItem}${detailAssetSuffix}.png`)" alt="")

    //- PROLOGUE cinematic: click shield + letterbox bars + skip button. The
    //- shield keeps canvas clicks from grabbing pointer lock mid-shot; both it
    //- and the skip give way while the deck dialogue runs (DialogueBox drives).
    template(v-if="introActive")
      div.absolute.inset-0.pointer-events-auto(v-if="!dialogueActive" class="z-[60]")
      div.intro-bar.intro-bar-top(:class="{ 'intro-bar-hidden': !introBars }")
      div.intro-bar.intro-bar-bottom(:class="{ 'intro-bar-hidden': !introBars }")
      button.intro-skip.pointer-events-auto(v-if="!dialogueActive" @click="skipIntro") {{ t('dream.intro.skip') }}
    //- the prologue's black cover — kept mounted after the intro so the dock
    //- fade-in still plays once introActive drops
    div.intro-fade.absolute.inset-0.pointer-events-none(:style="{ opacity: introFade }")

    //- panels
    InventoryPanel(:open="showInventory" @close="showInventory = false")
    CharacterSheet(:open="showSheet" @close="showSheet = false")
    TrainerPanel(:open="showTrainer" :trainer="activeTrainer" @close="showTrainer = false" @feedback="toast")
    JournalPanel(:open="showJournal" @close="showJournal = false")
    MapOverlay(:open="showMap" :map-id="activeMapId" :pose="mapPose" @close="showMap = false")
    BookOverlay(:open="showBook" :book-id="activeBookId" @close="showBook = false")
    SettingsMenu(:open="showSettings" @close="showSettings = false" @exit="onExitGame" @saved="toast(t('dream.save.savedSlot'))")
    DialogueBox
    SvmSubtitle
    DamageNumbers
    TradePanel
    ContainerPanel(:open="showContainer" :mobsi-id="containerTarget" :loot-only="isCorpseTarget" :title-name="containerTitleName" :title-key="isCorpseTarget ? 'dream.dungeon.plunder' : containerTarget && containerTarget.startsWith('chest') ? 'dream.mobsi.chest' : containerTarget && containerTarget.includes('barrel') ? 'dream.mobsi.barrel' : 'dream.mobsi.crate'" @close="showContainer = false" @taken="toast")
    ChestEditorModal(:open="showChestEditor" :initial="chestEditorInitial" @update="onChestLoot" @close="showChestEditor = false")
    LockpickPanel(:open="showLockpick" :sequence="lockpickSequence" @close="showLockpick = false" @unlocked="onDoorPicked" @feedback="toast")
    CraftPanel(:open="showCraft" :station="craftStation" :station-name="craftStationName" @close="showCraft = false" @crafted="lootToast")
    SpellCraftPanel(:open="showSpellCraft" @close="showSpellCraft = false" @feedback="toast")
    MinigameHost(v-if="minigamesEnabled")
    GuildBoardPanel(:open="showGuild" @close="showGuild = false" @challenge="onGuildChallenge")
    InnPanel(:open="showInn" @close="showInn = false" @night="onInnRest(false)" @pass="onInnRest(true)")
    SleepOverlay(:open="showSleep" @close="showSleep = false" @sleep="onSleep")
    LevelEditorPanel(v-if="editorMode")
    BookStandPicker(:open="showBookPicker" :current="bookPickerCurrent" @select="assignBookStand" @close="showBookPicker = false")
    HousePurchasePanel(:open="showHousePanel" :house-id="housePanelHouseId" :prop-id="housePanelPropId" @close="showHousePanel = false" @changed="onHouseChanged")
    HousingEditor(v-if="housingEditorActive" @close="closeHousingEditor")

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

    TouchControls(v-if="isTouch && !introActive" :jump-label="t('dream.hints.jumpTouch')" @move="(x, y) => engine && engine.setTouchMove(x, y)" @look="(dx, dy) => engine && engine.addTouchLook(dx, dy)" @jump="engine && engine.pressJump()")

    div.absolute.pointer-events-auto(style="bottom:calc(1rem + env(safe-area-inset-bottom,0px));right:calc(0.75rem + env(safe-area-inset-right,0px))")
      FMuteButton
</template>

<style scoped lang="sass">
.world-canvas
  image-rendering: pixelated

// ── the prologue cinematic overlays ──
.intro-bar
  position: absolute
  left: 0
  right: 0
  height: 11vh
  background: #000
  z-index: 65
  transition: transform 0.8s ease
.intro-bar-top
  top: 0
  &.intro-bar-hidden
    transform: translateY(-101%)
.intro-bar-bottom
  bottom: 0
  &.intro-bar-hidden
    transform: translateY(101%)
.intro-skip
  position: absolute
  right: calc(1.2rem + env(safe-area-inset-right, 0px))
  bottom: calc(2.6vh + env(safe-area-inset-bottom, 0px))
  z-index: 70
  padding: 0.35rem 0.9rem
  font-family: var(--font-ui)
  font-size: 0.85rem
  color: #f3e4c0
  background: rgba(10, 8, 4, 0.55)
  border: 1px solid rgba(243, 228, 192, 0.4)
  cursor: pointer
  &:hover
    background: rgba(40, 32, 16, 0.75)
.intro-fade
  background: #000
  z-index: 130
  transition: opacity 0.95s ease

// ── first-person combat viewmodels (shared look with the dungeon) ──
.dg-weapon
  width: 2.6rem
  height: 2.6rem
  image-rendering: pixelated
  filter: drop-shadow(1px 1px 0 #000)
.dg-ammo
  margin-left: 0.3rem
  font-family: var(--font-ui)
  font-weight: 700
  font-size: 1.1rem
  color: #f3e4c0
  text-shadow: 1px 1px 0 #000, 0 0 3px #000
.dg-ammo-low
  color: #ff6a5a
.dg-viewmodel
  position: absolute
  right: 8%
  bottom: -2%
  width: 42vmin
  max-width: 22rem
  pointer-events: none
  transform-origin: 80% 90%
  transform: rotate(-24deg) translateY(4%)
  transition: transform 0.12s ease-out
  filter: drop-shadow(-4px 2px 6px rgba(0,0,0,0.6))
.dg-viewmodel.dg-vm-swing
  animation: dg-swing 0.26s ease-out
.dg-vm-img
  width: 100%
  height: auto
  image-rendering: pixelated
@keyframes dg-swing
  0%
    transform: rotate(-24deg) translate(0,4%)
  35%
    transform: rotate(58deg) translate(-14%,-6%)
  100%
    transform: rotate(-24deg) translate(0,4%)
.dg-fpweapon
  position: absolute
  right: -3%
  bottom: -7%
  width: 62vmin
  max-width: 34rem
  pointer-events: none
  transform-origin: 82% 94%
  transform: translate(0,0) rotate(0deg)
  filter: drop-shadow(-6px 4px 8px rgba(0,0,0,0.55))
  animation: dg-fp-idle 3.4s ease-in-out infinite
.dg-fp-img
  width: 100%
  height: auto
  image-rendering: pixelated
.dg-fpweapon.dg-slash
  animation: dg-fp-slash 0.34s ease-out
@keyframes dg-fp-idle
  0%, 100%
    transform: translate(0,0) rotate(0deg)
  50%
    transform: translate(-1.5%,-2%) rotate(-2deg)
@keyframes dg-fp-slash
  0%
    transform: translate(0,0) rotate(0deg)
  18%
    transform: translate(11%,-9%) rotate(26deg)
  50%
    transform: translate(-28%,11%) rotate(-42deg)
  72%
    transform: translate(-12%,7%) rotate(-24deg)
  100%
    transform: translate(0,0) rotate(0deg)
.dg-castvm
  position: absolute
  right: 6%
  bottom: -1%
  width: 30vmin
  max-width: 15rem
  height: 34vmin
  max-height: 17rem
  pointer-events: none
  filter: drop-shadow(-4px 3px 7px rgba(0,0,0,0.6))
  animation: dg-cast-idle 3.2s ease-in-out infinite
.dg-castvm.dg-casting
  animation: dg-cast-push 0.5s ease-in-out infinite alternate
.dg-cast-hand
  position: absolute
  right: 0
  bottom: -6%
  font-size: 15vmin
  line-height: 1
  transform: rotate(8deg)
  filter: drop-shadow(-2px 2px 3px rgba(0,0,0,0.5))
.dg-rune-orb
  position: absolute
  right: 16%
  bottom: 46%
  width: 7.5vmin
  max-width: 4rem
  height: 7.5vmin
  max-height: 4rem
  display: flex
  align-items: center
  justify-content: center
.dg-rune-ring
  position: absolute
  inset: -22%
  border-radius: 50%
  -webkit-mask: radial-gradient(closest-side, transparent 62%, #000 64%)
  mask: radial-gradient(closest-side, transparent 62%, #000 64%)
  box-shadow: 0 0 8px rgba(255,220,120,0.7)
.dg-rune-img
  width: 100%
  height: 100%
  object-fit: contain
  image-rendering: pixelated
  filter: drop-shadow(0 0 4px rgba(140,180,255,0.8))
.dg-casting .dg-rune-img
  animation: dg-rune-pulse 0.5s ease-in-out infinite alternate
//- top-centre spell-name flash (1.5 s) shown when a spell is drawn/switched
.dg-spellname
  font-size: 1.35rem
  font-weight: 700
  letter-spacing: 0.08em
  color: #cfe3ff
  text-shadow: 0 0 14px rgba(106,200,255,0.6), 0 2px 0 #06121f, 0 0 3px #000
@keyframes dg-cast-idle
  0%, 100%
    transform: translate(0,0) rotate(0deg)
  50%
    transform: translate(-1%,-1.5%) rotate(-1.5deg)
@keyframes dg-cast-push
  from
    transform: translate(0,0)
  to
    transform: translate(-3%,-4%)
@keyframes dg-rune-pulse
  from
    transform: scale(1)
  to
    transform: scale(1.14)

// drawing a map/book from the pocket — the item rises into view then the overlay opens
.dg-drawpocket
  position: absolute
  left: 50%
  bottom: 8%
  width: 26vmin
  max-width: 15rem
  pointer-events: none
  transform-origin: 50% 100%
  filter: drop-shadow(-4px 6px 10px rgba(0,0,0,0.6))
  animation: dg-drawpocket 0.3s cubic-bezier(0.2, 0.85, 0.3, 1) both
.dg-drawpocket-img
  width: 100%
  image-rendering: pixelated
@keyframes dg-drawpocket
  0%
    transform: translate(-50%, 120%) rotate(-18deg) scale(0.8)
    opacity: 0
  60%
    opacity: 1
  100%
    transform: translate(-50%, 0) rotate(-6deg) scale(1)
    opacity: 1
.draw-pop-leave-active
  transition: opacity 0.14s ease
.draw-pop-leave-to
  opacity: 0

// off-hand torch (left) — a haft + a flickering flame
.torch-vm
  position: absolute
  left: 7%
  bottom: 0
  width: 3rem
  height: 12rem
  pointer-events: none
  transform: rotate(-14deg)
  animation: torch-sway 2.6s ease-in-out infinite
.torch-stick
  position: absolute
  left: 50%
  bottom: 0
  width: 0.55rem
  height: 8.5rem
  margin-left: -0.275rem
  background: linear-gradient(90deg, #3a2412, #6b4a24, #3a2412)
  border-radius: 0.2rem
.torch-flame
  position: absolute
  left: 50%
  top: 0
  width: 2.4rem
  height: 3.2rem
  margin-left: -1.2rem
  border-radius: 50% 50% 45% 45%
  background: radial-gradient(ellipse at 50% 70%, #fff2b0 0%, #ffb23a 45%, #ff6a20 80%, transparent 100%)
  filter: blur(1px) drop-shadow(0 0 16px rgba(255,150,60,0.95))
  animation: torch-flame-anim 0.3s ease-in-out infinite
@keyframes torch-flame-anim
  0%, 100%
    transform: scaleY(1) scaleX(1)
  50%
    transform: scaleY(1.16) scaleX(0.9)
@keyframes torch-sway
  50%
    transform: rotate(-11deg) translateY(-2%)

.world-text, .world-text :deep(*)
  font-family: var(--font-ui)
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
  font-family: var(--font-ui)
  font-weight: 700
  font-size: 0.8rem
  color: #1a1a22
  background: #f4f1e4
  border: 2px solid #1a1a22
  border-radius: 0.4rem
  padding: 0.2rem 0.6rem

.world-focus-name
  font-family: var(--font-ui)
  font-weight: 700
  font-size: 0.85rem
  color: #f2f2ee
  text-shadow: 1px 1px 0 #000, -1px -1px 0 #000
  white-space: nowrap

.world-focus-prompt
  font-family: var(--font-ui)
  font-weight: 700
  font-size: 0.72rem
  color: #e8b23a
  text-shadow: 1px 1px 0 #000

.world-focus-debug
  font-family: var(--font-ui)
  font-weight: 700
  font-size: 0.7rem
  color: #4aa8ff
  text-shadow: 1px 1px 0 #000, -1px -1px 0 #000

.enemy-bar
  width: 4.5rem
  height: 0.42rem
  background: rgba(0, 0, 0, 0.6)
  border: 1px solid #000
  border-radius: 2px
  overflow: hidden

.enemy-bar-fill
  height: 100%
  background: linear-gradient(#ff6b5a, #c0281c)
  transition: width 0.12s linear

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

.world-interact
  width: 3.2rem
  height: 3.2rem
  border-radius: 9999px
  background: rgba(232, 178, 58, 0.85)
  border: 2px solid #fff
  color: #0a0a10
  font-family: var(--font-ui)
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
  font-family: var(--font-ui)
  font-weight: 700
  color: #e8b23a
  font-size: 1rem
  text-align: center
  text-shadow: 1px 1px 0 #000
.poi-field
  font-family: var(--font-ui)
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
  font-family: var(--font-ui)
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
