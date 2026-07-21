<script setup lang="ts">
import * as THREE from 'three'
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter, useRoute } from 'vue-router'
import { DreamEngine } from '@/dream/engine'
import { buildDungeonWorld, buildChallenge, VEIN_GLINTS_NAME, CYCLOPS_F10, BANDIT_CAMP_F3, type DungeonWorld, type DungeonVein, type DungeonTree, type VeinKind, type MonsterSpawn, type MonsterKind, type ChallengeType } from '@/dream/dungeonWorld'
import { CyclopsRig, CyclopsFx, buildBoulder, CYCLOPS_W, CYCLOPS_H, CYCLOPS_EYE_Y0, CYCLOPS_EYE_Y1, CYCLOPS_HEAD_Y, CYCLOPS_HIT_R, type CyclopsMode } from '@/dream/cyclopsRig'
import { buildChest3D } from '@/dream/chestMesh'
import { setSkyTime, segmentBlocked } from '@/dream/worldKit'
import { deepestFloor, recordFloor, MAX_FLOOR } from '@/game/systems/dungeonProgress'
import { tickBuffs, speedMultiplier, clearBuffs } from '@/game/systems/buffs'
import { recordKill, completeRankup, rankupInProgress } from '@/game/systems/guild'
import { isGamePaused } from '@/use/useGamePause'
import { startGameplay, stopGameplay } from '@/use/useCrazyGames'
import useSounds, { startAmbientMusic, stopAmbientMusic } from '@/use/useSound'
import { lootToast } from '@/use/useLootToasts'
import { mobileCheck, prependBaseUrl } from '@/utils/function'
import { detailLevel, detailAssetSuffix } from '@/use/useDetailLevel'
import { registerInteractable, unregisterInteractable, clearInteractables, getInteractable, type Interactable } from '@/game/interactables'
import { playerStats, setSkill } from '@/game/stats'
import { grantXp } from '@/game/systems/progression'
import { markMonsterKilled, isMonsterKilled } from '@/game/systems/dungeonRespawn'
import { effectiveStat, equipItem, equipped } from '@/game/systems/equipment'
import { goldCount, addItem, countOf } from '@/game/systems/inventory'
import { itemDef } from '@/game/data/items'
import { hasTrophies, harvestTrophies, resetTrophyGuard } from '@/game/data/trophies'
import { createPlayerCombat, type PlayerCombat, type ProjectileSpawn } from '@/game/usePlayerCombat'
import { registerTarget, getTarget, allTargets, applyHit, clearTargets, resistOf, type TargetState, type CombatTarget, type HitOutcome } from '@/game/combat/targets'
import { rangedDamage, spellDamage } from '@/game/systems/combat'
import type { DamageType } from '@/game/defs/ItemDef'
import { spellDef } from '@/game/data/spells'
import { buildSpellMesh, orientSpell } from '@/dream/spellVfx'
import { fightManager, TACTICS } from '@/game/ai/fightManager'
import { debugMode, showColliders, installCheatListener } from '@/game/systems/debug'
import { validateWorld, makeColliderOverlay } from '@/dream/validateWorld'
import { separateBodies } from '@/game/ai/separation'
import { tickFires, clearFires } from '@/dream/fireMesh'
import { tickPortals, clearPortals } from '@/dream/portalMesh'
import { spawnForage, forageItemId } from '@/game/systems/forage'
import { isForageAvailable } from '@/game/systems/forageState'
import { NpcAgent } from '@/game/ai/agent'
import { registerDialogue, clearDialogues, startDialogue, dialogueActive, knowsDia } from '@/game/systems/dialogue'
import { DIA_HOSTAGE } from '@/game/data/dialogs/DIA_HOSTAGE'
import '@/game/data/dialogs/DIA_HOSTAGE.de'
import { startQuest, hasQuest } from '@/game/systems/quests'
import { Waynet } from '@/game/ai/waynet'
import { AgentSpriteSet } from '@/game/ai/agentSprites'
import { defineMobsi, tryOpenMobsi, mobsiState, mobsiDef, unlockMobsi } from '@/game/systems/mobsi'
import { defineVein, mineStep, veinState, isVeinDestroyed } from '@/game/systems/mining'
import { defineTree, chopStep, treeState } from '@/game/systems/lumber'
import { ALL_G2_PROPS } from '@/dream/g2props'
import type { InvEntry } from '@/game/systems/inventory'
import LockpickPanel from '@/components/game/LockpickPanel.vue'
import { createHarpyBolt, type HarpyBolt } from '@/dream/harpyBoltMesh'
import { createDragonflyBolt, type DragonflyBolt } from '@/dream/dragonflyBoltMesh'
import { createSporeCloud, type SporeCloud } from '@/dream/sporeCloudMesh'
import { useHotbarSlot, hotbarItem, hotbarCount } from '@/game/systems/hotbar'
import { actionForEvent, bindToken, keybinds } from '@/game/systems/keybinds'
import { quickSave, quickLoad } from '@/game/systems/persistence'
import { gameEvents } from '@/game/events'
import { clockHour } from '@/game/clock'
import { runWorldStartup, type StartupSpawnOpts } from '@/game/systems/worldStartup'
import { endWorldTransition } from '@/use/useWorldTransition'
import FMuteButton from '@/components/atoms/FMuteButton.vue'
import SvmSubtitle from '@/components/game/SvmSubtitle.vue'
import { playSvm, clearSvm } from '@/game/systems/svm'
import { setSvmListener } from '@/game/systems/speech'
import TouchControls from '@/components/game/TouchControls.vue'
import InventoryPanel from '@/components/game/InventoryPanel.vue'
import MapOverlay from '@/components/game/MapOverlay.vue'
import MiniMap from '@/components/game/MiniMap.vue'
import BookOverlay from '@/components/game/BookOverlay.vue'
import { floorMap, mapById } from '@/game/data/maps'
import { reveal as revealFog, flushFog } from '@/game/systems/dungeonFog'
import { bookById } from '@/game/data/books'
import { awardFirstRead } from '@/game/systems/booksRead'
import { tickLookHint, lookHintDone } from '@/game/systems/lookHint'
import CharacterSheet from '@/components/game/CharacterSheet.vue'
import JournalPanel from '@/components/game/JournalPanel.vue'
import SettingsMenu from '@/components/game/SettingsMenu.vue'
import ContainerPanel from '@/components/game/ContainerPanel.vue'
import DialogueBox from '@/components/game/DialogueBox.vue'

/**
 * Dungeon — Floor 1. A dark cave: fight through weak monsters down the
 * corridors, loot the chests, find the portal to Floor 2. The entrance portal
 * returns you to Dreamis (NOT the previous floor). Reuses the combat, fight
 * manager, projectile and container systems.
 */

const { t } = useI18n()
const { playSound } = useSounds()
const router = useRouter()
const route = useRoute()
const floor = Math.min(MAX_FLOOR, Math.max(1, Number(route.query.f) || 1))
// a guild rank-up CHALLENGE instance (?ch=<type>-<tier>) instead of a normal floor
const [chType0, chTier0] = String(route.query.ch || '').split('-')
const isChallenge = chType0 === 'labyrinth' || chType0 === 'bandit' || chType0 === 'beast'
const chType = (isChallenge ? chType0 : 'labyrinth') as ChallengeType
const chTier = Math.max(1, Number(chTier0) || 1)
const chNameKey = chType === 'beast' ? 'dream.guild.chBeast' : chType === 'bandit' ? (chTier >= 3 ? 'dream.guild.chWarlord' : chTier === 2 ? 'dream.guild.chBanditCamp' : 'dream.guild.chBandit') : 'dream.guild.chLabyrinth'
const theme = isChallenge ? (chType === 'beast' ? 'cave' : 'crypt') : floor === 2 ? 'mountain' : floor === 3 ? 'forest' : floor === 4 ? 'crypt' : floor === 5 ? 'depths' : floor === 6 ? 'fungal' : floor === 7 ? 'volcano' : floor === 8 ? 'glacier' : floor === 9 ? 'swamp' : floor === 10 ? 'highlands' : floor === 11 ? 'bloomhollow' : 'cave'
// enclosed floors (cave/crypt/abyss/fungal/volcano/bloomhollow) get the dark, glow-lit treatment
const themeCave = theme === 'cave' || theme === 'crypt' || theme === 'depths' || theme === 'fungal' || theme === 'volcano' || theme === 'bloomhollow'
const THEME_NAME: Record<string, string> = { cave: 'dream.dungeon.themeCave', mountain: 'dream.dungeon.themeMountain', forest: 'dream.dungeon.themeForest', crypt: 'dream.dungeon.themeCrypt', depths: 'dream.dungeon.themeDepths', fungal: 'dream.dungeon.themeFungal', volcano: 'dream.dungeon.themeVolcano', glacier: 'dream.dungeon.themeGlacier', swamp: 'dream.dungeon.themeSwamp', highlands: 'dream.dungeon.themeHighlands', bloomhollow: 'dream.dungeon.themeBloomhollow' }
const floorTitle = computed(() => isChallenge ? `⚜ ${t(chNameKey)}` : `${t('dream.dungeon.floorLabel')} ${floor} · ${t(THEME_NAME[theme] ?? 'dream.dungeon.themeCave')}`)

const canvasRef = ref<HTMLCanvasElement | null>(null)
let engine: DreamEngine | null = null
let world: DungeonWorld | null = null
let agentSprites: AgentSpriteSet | null = null
let combat: PlayerCombat | null = null
let godMode = false // debug: __dungeon.god() — player takes no damage (for scripted navigation/verification)
const combatRef = ref<PlayerCombat | null>(null)

const isTouch = mobileCheck() || (typeof window !== 'undefined' && 'ontouchstart' in window)
const isPointerLocked = ref(false)
const showInventory = ref(false)
const showSheet = ref(false)
const showJournal = ref(false)
const showSettings = ref(false)
// map (M) — the current floor's parchment map, gated on owning it
const showMap = ref(false)
const activeMapId = ref<string | null>(null)
const mapPose = ref({ x: 0, z: 0, yaw: 0 })
// live player pose fed to the always-on minimap (updated each tick)
const miniPose = ref({ x: 0, z: 0, yaw: 0 })
const FOG_REVEAL_RADIUS = 6.5 // metres of maze the player's presence uncovers
const showBook = ref(false)
const activeBookId = ref<string | null>(null)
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
  // hand off the browsable HUD panels to the full-screen map (only after the
  // ownership check, so a mapless M never closes them for nothing)
  showInventory.value = false
  showJournal.value = false
  if (document.pointerLockElement) document.exitPointerLock()
  mapPose.value = { x: engine?.player.x ?? 0, z: engine?.player.z ?? 0, yaw: engine?.player.yaw ?? 0 }
  activeMapId.value = mapId
  playDrawThen('map', () => { showMap.value = true })
}
// M in the dungeon opens THIS floor's map (challenges have no chart)
const openFloorMap = (): void => {
  if (showMap.value) { showMap.value = false; return }
  const def = isChallenge ? undefined : floorMap(floor)
  if (!def) { toast(t('dream.map.none')); return }
  openMapById(def.id)
}
const openBook = (bookId: string): void => {
  showInventory.value = false
  if (document.pointerLockElement) document.exitPointerLock()
  activeBookId.value = bookId
  // first read of any book pays a one-time XP bonus (shared ledger with the town)
  const award = awardFirstRead(bookId)
  if (award) lootToast(award.levels > 0 ? t('dream.progress.levelUp') : t('dream.progress.xpGain', { n: award.xp }))
  playDrawThen(bookById(bookId)?.kind === 'scroll' ? 'note' : 'book', () => { showBook.value = true })
}
const showContainer = ref(false)
const containerTarget = ref<string | null>(null)
// a plundered corpse titles with the monster's name ("Plunder Forest Stalker");
// chests just read "Chest". Resolves the kind off the corpse-<id> target.
const containerTitleName = computed(() => {
  const tgt = containerTarget.value
  if (!tgt || !tgt.startsWith('corpse-')) return ''
  const kind = monsterKind.get(tgt.slice('corpse-'.length))
  return kind ? t(`dream.dungeon.${MONSTER[kind].nameKey}`) : ''
})
const dead = ref(false)
// lockpicking (floors 4/6/7/9 have pickable chests; 5/8 have key chests)
const showLockpick = ref(false)
const lockpickSequence = ref('')
const lockpickTarget = ref<string | null>(null)
// bog-snare trap state (floor 9): while trapped, movement is locked but the
// player can still look + fight; struggling (mashing WASD) works it loose
const trapped = ref(false)
const trapProgress = ref(0) // 0→1 struggle meter (frees at 1)

const focusName = ref('')
const focusPrompt = ref('')
const focusScreen = ref({ x: 50, y: 50, visible: false })
const focusDebugName = ref('')
const enemyBars = ref<Array<{ id: string; hp: number; hpMax: number; x: number; y: number }>>([])
let cheatDispose: (() => void) | null = null
let colliderOverlay: THREE.Group | null = null
watch(showColliders, (v) => { if (colliderOverlay) colliderOverlay.visible = v })

const toasts = ref<{ id: number; text: string }[]>([])
let toastSeq = 0
const toast = (text: string): void => {
  const id = ++toastSeq
  toasts.value = [...toasts.value, { id, text }].slice(-5)
  window.setTimeout(() => { toasts.value = toasts.value.filter((x) => x.id !== id) }, 2400)
}

const hpPct = computed(() => Math.round((playerStats.value.hp / Math.max(1, effectiveStat('hpMax'))) * 100))
const manaPct = computed(() => Math.round((playerStats.value.mana / Math.max(1, effectiveStat('manaMax'))) * 100))
const weaponIconSrc = computed(() => {
  const icon = combatRef.value?.weaponIcon
  return icon ? prependBaseUrl(`/images/dream/item-${icon}${detailAssetSuffix.value}.png`) : ''
})
const weaponMode = computed(() => combatRef.value?.mode ?? 'none')
/** The pickaxe is up: mining borrows the melee viewmodel + avatar slots for the
 *  swing, since a tool is never `equipped` and so never `weaponDrawn`. */
const pickDrawn = ref(false)
const axeDrawn = ref(false)
const fpArmSrc = computed(() =>
  prependBaseUrl(`/images/dream/fp-arm-${pickDrawn.value ? 'pickaxe' : axeDrawn.value ? 'lumberaxe' : 'sword'}${detailAssetSuffix.value}.png`)
)
const charging = computed(() => combatRef.value?.charging ?? false)
const chargeProgress = computed(() => combatRef.value?.chargeProgress ?? 0)
const ammoLeft = computed(() => combatRef.value?.ammoCount ?? 0)
// weapon feel: a drawn weapon shows in view (1st person) or the avatar's hand
// (3rd person), and swings on each attack
const armed = computed(() => combatRef.value?.weaponDrawn ?? false)
const thirdPersonView = ref(false)
// top-screen flash of the spell name on drawing/switching a spell (1.5 s)
const readiedSpellName = ref('')
let readiedTimer = 0
const flashSpellName = (spellId: string): void => {
  const s = spellDef(spellId)
  readiedSpellName.value = s ? t(`dream.spells.${s.nameKey}`) : ''
  if (readiedTimer) window.clearTimeout(readiedTimer)
  readiedTimer = window.setTimeout(() => { readiedSpellName.value = '' }, 1500)
}
const torchDrawn = ref(false) // a lit torch in the off-hand (T) lights dark caves
const vmSwinging = ref(false)
let vmSwingTimer: number | undefined
// While the pickaxe is up it OWNS the avatar slots — a weapon watcher firing
// mid-swing would yank the tool out of the player's hand. `stowPick` reasserts
// the real weapon when the tool goes away, so nothing is lost by skipping here.
watch(armed, (v) => {
  if (pickDrawn.value) return
  engine?.setArmed(v)
  if (v) engine?.setAvatarWeapon(combatRef.value?.weaponIcon ?? null, weaponMode.value)
})
// keep the third-person avatar holding the ACTUAL drawn weapon (sword/bow/rune)
watch([weaponMode, () => combatRef.value?.weaponIcon ?? null], ([mode, icon]) => {
  if (pickDrawn.value) return
  engine?.setAvatarWeapon(icon as string | null, mode)
})
// a melee weapon equipped (in the slot) hangs sheathed at the hip until drawn
watch(() => equipped.value.melee, (m) => engine?.setEquippedMelee(!!m))
watch(() => combatRef.value?.swingTick ?? 0, (v, o) => {
  if (v === o) return
  if (weaponMode.value === 'ranged') engine?.drawBow()
  else engine?.swingWeapon()
  vmSwinging.value = true
  if (vmSwingTimer) clearTimeout(vmSwingTimer)
  vmSwingTimer = window.setTimeout(() => { vmSwinging.value = false }, 260)
})

// ─── projectiles (arrows + spell bolts) ──────────────────────────────────────
interface Proj { mesh: THREE.Object3D; vx: number; vy: number; vz: number; gravity: number; life: number; trackId?: string; payload: ProjectileSpawn['payload'] }
const projectiles: Proj[] = []
const buildProjMesh = (s: ProjectileSpawn): THREE.Object3D => {
  const g = new THREE.Group()
  if (s.kind === 'arrow') {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.7, 5), new THREE.MeshBasicMaterial({ color: 0x6a4a28, fog: false }))
    shaft.rotation.x = Math.PI / 2
    g.add(shaft)
    const head = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.1, 5), new THREE.MeshBasicMaterial({ color: 0xcfd4dc, fog: false }))
    head.rotation.x = -Math.PI / 2; head.position.z = -0.4; g.add(head)
  } else if (s.payload.type === 'spell') {
    g.add(buildSpellMesh(s.payload.spellId)) // distinct per-spell shape (spellVfx)
  } else {
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 8), new THREE.MeshBasicMaterial({ color: s.color, fog: false }))
    g.add(core)
    const glow = new THREE.Mesh(new THREE.SphereGeometry(0.26, 8, 8), new THREE.MeshBasicMaterial({ color: s.color, fog: false, transparent: true, opacity: 0.3, depthWrite: false }))
    g.add(glow)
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
    for (const target of allTargets()) {
      if (target.state === 'dead') continue
      // the CYCLOPS is a 4.6 m tower with height-zoned WEAK POINTS — his hit
      // test (cylinder + eye/head bands) replaces the point-blob test entirely
      if (isF10 && target.id === CY_ID && monsterKind.get(CY_ID) === 'cyclops') {
        if (cyclopsProjectileHit(pr, target)) { removeProjectile(i); break }
        continue
      }
      const dx = target.x - pr.mesh.position.x, dy = 0.9 - pr.mesh.position.y, dz = target.z - pr.mesh.position.z
      if (dx * dx + dy * dy + dz * dz > 0.5) continue
      let dmg = 0
      if (pr.payload.type === 'arrow') dmg = rangedDamage(effectiveStat('dexterity'), pr.payload.weaponDamage, resistOf(target, 'pierce')).damage
      else { const sp = spellDef(pr.payload.spellId); if (sp) dmg = spellDamage(sp.damage, resistOf(target, 'magic')).damage }
      const outcome = applyHit(target, dmg, false)
      reactTarget(target.id, outcome)
      toast(`-${dmg}${outcome === 'dead' ? ' ✝' : ''}`)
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

// ─── monsters ────────────────────────────────────────────────────────────────
const monsterIds: string[] = []
const monsterKind = new Map<string, MonsterKind>()
const monsterAgents = new Map<string, NpcAgent>()
// Gothic monster aggro: a beast does not charge on sight — it holds ground and
// bellows up to three warnings; it only charges once the player closes inside
// CHARGE_RANGE, the third warning lands, or it is struck.
interface MonAggro {
  state: 'idle' | 'warn' | 'charge' | 'checkRetreat' | 'retreat'
  warns: number; timer: number
  sx: number; sz: number // spawn point — the leash anchor it returns to
  lastPDist: number // player distance last frame (flee detection)
  fleeTimer: number // seconds the player has been running away
  reengaged: boolean // came back to fight after a leash check
}
const monAggro = new Map<string, MonAggro>()
const PERCEPTION_RANGE = 19.6 // notices the player and starts warning (28 × 0.7 — was pulling in whole packs at once)
const CHARGE_RANGE = 15 // "too close" — charges regardless of warnings
const LEASH_RANGE = 30 // max distance from spawn before it checks whether to give up the chase
const CHECK_TIME = 1.1 // seconds it pauses to see if the player is really fleeing
const RETREAT_HEAL = 2 // HP/sec regained while walking home + resting
const WARN_GAP = 1.25 // seconds between warning shouts
const BEAST_KINDS = new Set<MonsterKind>(['crawler', 'lurker', 'guardian', 'warg', 'ogre', 'stalker', 'wight', 'revenant', 'hellhound', 'abyssalTitan', 'sporeling', 'myconid', 'sporeColossus', 'magmaHound', 'emberWraith', 'moltenColossus', 'iceWolf', 'iceBear', 'iceGolem', 'goblin', 'gnome', 'molerat', 'orc', 'thornyBear', 'shadowBear', 'dragonfly', 'swamprat', 'harpy', 'swampGolem', 'cyclops', 'direWolf', 'goblinWarrior', 'goblinElite', 'orcScout', 'orcShaman', 'sporeCrawler', 'sporeBat', 'gasbagFungus', 'myconiteKnight', 'fungalMatriarch', 'skeleton', 'skeletonMage', 'skeletonWolf', 'saurian', 'hydra', 'dragon', 'slimeKing'])
const BIG_BEASTS = new Set<MonsterKind>(['ogre', 'guardian', 'revenant', 'abyssalTitan', 'myconid', 'sporeColossus', 'emberWraith', 'moltenColossus', 'iceBear', 'iceGolem', 'orc', 'thornyBear', 'shadowBear', 'dragonfly', 'swampGolem', 'cyclops', 'orcScout', 'orcShaman', 'myconiteKnight', 'fungalMatriarch', 'saurian', 'slimeKing', 'hydra', 'dragon'])
// (which monsters yield a horn now lives in the MONSTER_TROPHIES table)
const BOSS_KINDS = new Set<MonsterKind>(['abyssalTitan', 'sporeColossus', 'moltenColossus', 'iceGolem', 'cyclops', 'fungalMatriarch', 'slimeKing', 'hydra', 'dragon'])
// heavy predators that ALWAYS lunge (leap into a +50% heavy hit) the moment they
// are in range while approaching — not only to punish kiting (see fightManager)
const LUNGERS = new Set<MonsterKind>(['thornyBear', 'shadowBear', 'warg', 'direWolf', 'hellhound'])
// HUMANOID enemies are the ONLY monsters that own a purse + provisions: they carry
// gold, 1–2 food items and an occasional weak potion. Beasts carry nothing but meat
// + harvestable trophies. Orcs/goblins/gnomes count as humanoid; only TRUE humans
// (species 'human' — bandits/marauders/dread knights) ever carry a lockpick.
const HUMANOID_KINDS = new Set<MonsterKind>(['bandit', 'marauder', 'dreadKnight', 'orc', 'goblin', 'gnome', 'goblinWarrior', 'goblinElite', 'orcScout', 'orcShaman', 'myconiteKnight'])

/**
 * MONSTER FAMILY — drives DEFENSIVE resistance (independent of `species`,
 * which only picks the sprite/loot fallback). Matches the 4-damage-type
 * schema in `defs/ItemDef.ts`:
 *   • beast     — hide, no armor: falls to blades fastest, arrows go in easy.
 *   • humanoid  — wears real armor: turns blades best, so-so vs blunt/pierce.
 *   • undead    — no vital organs: blades/arrows barely register; blunt still
 *     shatters bone, and old grave-magic offers a little ward.
 *   • construct — stone/ice/fungal-mass giants: shrugs off blades/arrows
 *     almost entirely; only a hammer or real magic hurts it.
 * `RESIST_WEIGHT[family][type]` × the monster's own LEVEL gives its flat
 * resist for that type (rounded) — see `resistFor` below.
 */
type MonsterFamily = 'beast' | 'humanoid' | 'undead' | 'construct'
const RESIST_WEIGHT: Record<MonsterFamily, Record<DamageType, number>> = {
  beast: { blunt: 0.3, strike: 0.5, pierce: 0.2, magic: 0 },
  humanoid: { blunt: 0.4, strike: 0.7, pierce: 0.5, magic: 0 },
  undead: { blunt: 0.2, strike: 0.9, pierce: 0.9, magic: 0.3 },
  construct: { blunt: 0.2, strike: 1.1, pierce: 1.1, magic: 0.6 }
}
const resistFor = (family: MonsterFamily, level: number): Record<DamageType, number> => {
  const w = RESIST_WEIGHT[family]
  return { blunt: Math.round(w.blunt * level), strike: Math.round(w.strike * level), pierce: Math.round(w.pierce * level), magic: Math.round(w.magic * level) }
}

interface MonsterDef {
  hp: number
  dmg: number
  /** Monster LEVEL — the single "how strong is this" number: drives kill XP
   *  (`10 × level`, see `applyMonsterVisual`) and, via `resistFor`, its
   *  defenses. Roughly `floor × 1.4` for a floor's regular fodder; a boss
   *  runs well ahead of its own floor's fodder level. */
  level: number
  species: 'wolf' | 'beast' | 'human'
  /** Defensive family (see `MonsterFamily` above) — independent of `species`. */
  family: MonsterFamily
  /** The damage type THIS monster's own attacks deal — resolved against the
   *  PLAYER's `totalResist` in `damagePlayer` (chargeMonster/tickHarpies/
   *  tickCyclops/etc. all pass it through). */
  dmgType: DamageType
  tactic: keyof typeof TACTICS
  nameKey: string
}

/**
 * THE BESTIARY — every monster kind's stats, rebalanced around a level curve
 * built for a much longer floor run (the game targets ~100 floors; floors
 * 1-10 are the first slice of it):
 *
 *   hpForLevel(L)  = 11 + 9.3·L   (a floor-10 "regular" monster, level ≈14, → ~150 hp)
 *   dmgForLevel(L) = 2 + 1.5·L
 *
 * with a per-role multiplier (weak/standard/tough/elite/ranged/boss) applied
 * on top and hand-rounded. A BOSS runs several levels ahead of its own
 * floor's fodder (not just a bigger multiplier) so it reads as a real step
 * up rather than a reskinned regular. This fixed the floor-5 Abyssal Titan
 * (620→~330 hp) and floor-10 Cyclops (1500→500 hp) spikes the old flat table
 * had — see `monsterBalance.md` for the full worked table.
 *
 * `resist` fields are omitted here and computed once below via `resistFor`
 * (family × level) rather than hand-duplicated per kind.
 */
const MONSTER_BASE: Record<MonsterKind, MonsterDef> = {
  // ── floor 1 — weak cave beasts (headline level ≈2-3) ──
  crawler: { hp: 15, dmg: 3, level: 1, species: 'wolf', family: 'beast', dmgType: 'pierce', tactic: 'wolf', nameKey: 'monCrawler' },
  molerat: { hp: 15, dmg: 3, level: 1, species: 'beast', family: 'beast', dmgType: 'pierce', tactic: 'wolf', nameKey: 'monMolerat' },
  gnome: { hp: 15, dmg: 3, level: 1, species: 'beast', family: 'beast', dmgType: 'pierce', tactic: 'wolf', nameKey: 'monGnome' },
  lurker: { hp: 30, dmg: 5, level: 2, species: 'wolf', family: 'beast', dmgType: 'pierce', tactic: 'wolf', nameKey: 'monLurker' },
  goblin: { hp: 41, dmg: 8, level: 2, species: 'beast', family: 'humanoid', dmgType: 'strike', tactic: 'flanker', nameKey: 'monGoblin' },
  guardian: { hp: 55, dmg: 8, level: 3, species: 'beast', family: 'beast', dmgType: 'blunt', tactic: 'fighter', nameKey: 'monGuardian' },
  goblinWarrior: { hp: 55, dmg: 9, level: 3, species: 'beast', family: 'humanoid', dmgType: 'strike', tactic: 'flanker', nameKey: 'monGoblinWarrior' },
  // ── floor 2 — mountain (headline level ≈3-4) ──
  warg: { hp: 39, dmg: 7, level: 3, species: 'wolf', family: 'beast', dmgType: 'pierce', tactic: 'wolf', nameKey: 'monWarg' },
  ogre: { hp: 67, dmg: 9, level: 4, species: 'beast', family: 'beast', dmgType: 'blunt', tactic: 'fighter', nameKey: 'monOgre' },
  // ── floor 3 — forest, smarter (headline level ≈4-6) ──
  stalker: { hp: 48, dmg: 8, level: 4, species: 'wolf', family: 'beast', dmgType: 'pierce', tactic: 'wolf', nameKey: 'monStalker' },
  bandit: { hp: 48, dmg: 8, level: 4, species: 'human', family: 'humanoid', dmgType: 'strike', tactic: 'fighter', nameKey: 'monBandit' },
  // ranged now (was melee) — a ~10 m poison-bolt skirmisher, see tickDragonflies
  dragonfly: { hp: 41, dmg: 10, level: 4, species: 'beast', family: 'beast', dmgType: 'magic', tactic: 'wolf', nameKey: 'monDragonfly' },
  marauder: { hp: 67, dmg: 13, level: 5, species: 'human', family: 'humanoid', dmgType: 'strike', tactic: 'master', nameKey: 'monMarauder' },
  thornyBear: { hp: 81, dmg: 12, level: 5, species: 'beast', family: 'beast', dmgType: 'blunt', tactic: 'fighter', nameKey: 'monThornyBear' },
  goblinElite: { hp: 77, dmg: 14, level: 6, species: 'beast', family: 'humanoid', dmgType: 'strike', tactic: 'flanker', nameKey: 'monGoblinElite' },
  // ── floor 4 — crypt undead (headline level ≈6-7) ──
  wight: { hp: 94, dmg: 13, level: 6, species: 'beast', family: 'undead', dmgType: 'blunt', tactic: 'fighter', nameKey: 'monWight' },
  revenant: { hp: 106, dmg: 15, level: 7, species: 'beast', family: 'undead', dmgType: 'pierce', tactic: 'fighter', nameKey: 'monRevenant' },
  // ── floor 5 — the abyss + its BOSS (headline level ≈7-8, boss 13) ──
  hellhound: { hp: 106, dmg: 14, level: 7, species: 'wolf', family: 'beast', dmgType: 'magic', tactic: 'wolf', nameKey: 'monHellhound' },
  dreadKnight: { hp: 98, dmg: 18, level: 8, species: 'human', family: 'humanoid', dmgType: 'strike', tactic: 'master', nameKey: 'monDreadKnight' },
  shadowBear: { hp: 120, dmg: 16, level: 8, species: 'beast', family: 'beast', dmgType: 'blunt', tactic: 'master', nameKey: 'monShadowBear' },
  abyssalTitan: { hp: 330, dmg: 35, level: 13, species: 'beast', family: 'construct', dmgType: 'blunt', tactic: 'master', nameKey: 'monAbyssalTitan' },
  // ── floor 6 — the Mycelium Deeps + its spore BOSS (headline level ≈8-9, boss 14) ──
  sporeling: { hp: 85, dmg: 14, level: 8, species: 'wolf', family: 'beast', dmgType: 'magic', tactic: 'wolf', nameKey: 'monSporeling' },
  myconid: { hp: 133, dmg: 18, level: 9, species: 'beast', family: 'beast', dmgType: 'magic', tactic: 'fighter', nameKey: 'monMyconid' },
  sporeColossus: { hp: 353, dmg: 37, level: 14, species: 'beast', family: 'construct', dmgType: 'magic', tactic: 'master', nameKey: 'monSporeColossus' },
  // ── floor 7 — the Caldera + its molten BOSS (headline level ≈10-11, boss 16) ──
  magmaHound: { hp: 104, dmg: 17, level: 10, species: 'wolf', family: 'beast', dmgType: 'magic', tactic: 'wolf', nameKey: 'monMagmaHound' },
  orcScout: { hp: 104, dmg: 17, level: 10, species: 'beast', family: 'humanoid', dmgType: 'strike', tactic: 'flanker', nameKey: 'monOrcScout' },
  emberWraith: { hp: 158, dmg: 22, level: 11, species: 'beast', family: 'undead', dmgType: 'magic', tactic: 'master', nameKey: 'monEmberWraith' },
  orcShaman: { hp: 96, dmg: 20, level: 11, species: 'beast', family: 'humanoid', dmgType: 'magic', tactic: 'wolf', nameKey: 'monOrcShaman' },
  moltenColossus: { hp: 400, dmg: 42, level: 16, species: 'beast', family: 'construct', dmgType: 'blunt', tactic: 'master', nameKey: 'monMoltenColossus' },
  // ── floor 8 — the Frozen Waste + its Ice Golem BOSS (headline level ≈11-12, boss 17) ──
  iceWolf: { hp: 113, dmg: 19, level: 11, species: 'wolf', family: 'beast', dmgType: 'pierce', tactic: 'wolf', nameKey: 'monIceWolf' },
  iceBear: { hp: 172, dmg: 23, level: 12, species: 'beast', family: 'beast', dmgType: 'blunt', tactic: 'fighter', nameKey: 'monIceBear' },
  iceGolem: { hp: 423, dmg: 45, level: 17, species: 'beast', family: 'construct', dmgType: 'blunt', tactic: 'master', nameKey: 'monIceGolem' },
  // ── new bestiary — orc/thornyBear/shadowBear ALSO reused on floor 10 as-is
  //    (deliberate: not every spawn on a floor needs to be at its peak level —
  //    familiar weaker foes mixed with the new ones read as natural pacing) ──
  orc: { hp: 198, dmg: 26, level: 14, species: 'beast', family: 'humanoid', dmgType: 'strike', tactic: 'fighter', nameKey: 'monOrc' },
  // a bigger, darker warg — the game's first "same sprite, higher stats"
  // reuse (see MonsterKind's comment): no new art, just size + tint + a
  // proper floor-10 level.
  direWolf: { hp: 141, dmg: 23, level: 14, species: 'wolf', family: 'beast', dmgType: 'pierce', tactic: 'wolf', nameKey: 'monDireWolf' },
  // ── floor 9 — the rotting mire (headline level ≈13, "boss" is construct-tier) ──
  swamprat: { hp: 132, dmg: 22, level: 13, species: 'beast', family: 'beast', dmgType: 'pierce', tactic: 'wolf', nameKey: 'monSwamprat' },
  harpy: { hp: 112, dmg: 24, level: 13, species: 'beast', family: 'beast', dmgType: 'magic', tactic: 'wolf', nameKey: 'monHarpy' }, // ranged — shoots bio-arcane bolts
  swampGolem: { hp: 270, dmg: 30, level: 15, species: 'beast', family: 'construct', dmgType: 'blunt', tactic: 'fighter', nameKey: 'monSwampGolem' },
  // ── floor 10 — the Cyclops Highlands BOSS (bespoke AI in tickCyclops: AOE club
  //    slam up close, predicted boulder tosses at range, throw-RAGE when kited) ──
  cyclops: { hp: 500, dmg: 50, level: 20, species: 'beast', family: 'construct', dmgType: 'blunt', tactic: 'master', nameKey: 'monCyclops' },
  // ── floor 11 — the Hollow Bloom + its Matriarch BOSS (headline level ≈15-17, boss 22) ──
  sporeCrawler: { hp: 118, dmg: 20, level: 15, species: 'wolf', family: 'beast', dmgType: 'pierce', tactic: 'wolf', nameKey: 'monSporeCrawler' },
  sporeBat: { hp: 108, dmg: 19, level: 15, species: 'beast', family: 'beast', dmgType: 'pierce', tactic: 'flanker', nameKey: 'monSporeBat' },
  // stationary spore-cloud lobber — never melee-charges, see tickGasbagFungus
  gasbagFungus: { hp: 150, dmg: 24, level: 16, species: 'beast', family: 'beast', dmgType: 'magic', tactic: 'wolf', nameKey: 'monGasbagFungus' },
  myconiteKnight: { hp: 210, dmg: 30, level: 17, species: 'beast', family: 'humanoid', dmgType: 'blunt', tactic: 'fighter', nameKey: 'monMyconiteKnight' },
  fungalMatriarch: { hp: 560, dmg: 56, level: 22, species: 'beast', family: 'construct', dmgType: 'magic', tactic: 'master', nameKey: 'monFungalMatriarch' },
  // ── undead crypt trio (crypt floors 4-5): a sword-and-board risen warrior, a
  //    staff-caster necromancer, and a bony wolf skirmisher ──
  skeleton: { hp: 90, dmg: 13, level: 6, species: 'beast', family: 'undead', dmgType: 'strike', tactic: 'fighter', nameKey: 'monSkeleton' },
  skeletonWolf: { hp: 85, dmg: 13, level: 6, species: 'wolf', family: 'undead', dmgType: 'pierce', tactic: 'wolf', nameKey: 'monSkeletonWolf' },
  skeletonMage: { hp: 80, dmg: 16, level: 7, species: 'beast', family: 'undead', dmgType: 'magic', tactic: 'wolf', nameKey: 'monSkeletonMage' },
  // ── the mire's armored reptile (floor 9): a battering-ram gator, scaled + venomous ──
  saurian: { hp: 135, dmg: 23, level: 13, species: 'beast', family: 'beast', dmgType: 'pierce', tactic: 'fighter', nameKey: 'monSaurian' },
  // ── SET-PIECE BOSSES — run well ahead of their floor's fodder (per monsterBalance.md).
  //    The Dragon is the game's new apex (past the Matriarch's 560/level-22). ──
  slimeKing: { hp: 360, dmg: 34, level: 14, species: 'beast', family: 'construct', dmgType: 'blunt', tactic: 'master', nameKey: 'monSlimeKing' },
  hydra: { hp: 460, dmg: 46, level: 18, species: 'beast', family: 'construct', dmgType: 'magic', tactic: 'master', nameKey: 'monHydra' },
  dragon: { hp: 640, dmg: 62, level: 24, species: 'beast', family: 'construct', dmgType: 'magic', tactic: 'master', nameKey: 'monDragon' }
}
/** The bestiary consumers actually read: `MONSTER_BASE` + each kind's derived
 *  `resist` (family × level, see `resistFor`) folded in once here. */
const MONSTER: Record<MonsterKind, MonsterDef & { resist: Record<DamageType, number> }> =
  Object.fromEntries(
    (Object.entries(MONSTER_BASE) as Array<[MonsterKind, MonsterDef]>).map(([k, d]) => [k, { ...d, resist: resistFor(d.family, d.level) }])
  ) as Record<MonsterKind, MonsterDef & { resist: Record<DamageType, number> }>
/** Per-kind sprite override (dedicated art) — falls back to the species sprite.
 *  w/h are the world-space slab size in metres (aspect ≈ the sprite's). */
const MONSTER_SPRITE: Partial<Record<MonsterKind, { tex: string; walk: string; back?: string; w: number; h: number }>> = {
  iceWolf: { tex: 'monster-icewolf', walk: 'monster-icewolf-walk', back: 'monster-icewolf-back', w: 1.6, h: 1.0 },
  iceBear: { tex: 'monster-icebear', walk: 'monster-icebear-walk', back: 'monster-icebear-back', w: 2.5, h: 1.7 },
  lurker: { tex: 'monster-lurker', walk: 'monster-lurker-walk', back: 'monster-lurker-back', w: 1.4, h: 1.8 },
  goblin: { tex: 'monster-goblin', walk: 'monster-goblin-walk', back: 'monster-goblin-back', w: 1.0, h: 1.3 },
  gnome: { tex: 'monster-gnome', walk: 'monster-gnome-walk', back: 'monster-gnome-back', w: 0.8, h: 1.1 },
  molerat: { tex: 'monster-molerat', walk: 'monster-molerat-walk', back: 'monster-molerat-back', w: 1.4, h: 0.85 },
  orc: { tex: 'monster-orc', walk: 'monster-orc-walk', back: 'monster-orc-back', w: 1.8, h: 2.5 },
  thornyBear: { tex: 'monster-thornybear', walk: 'monster-thornybear-walk', back: 'monster-thornybear-back', w: 2.4, h: 1.65 },
  shadowBear: { tex: 'monster-shadowbear', walk: 'monster-shadowbear-walk', back: 'monster-shadowbear-back', w: 2.4, h: 1.65 },
  dragonfly: { tex: 'monster-dragonfly', walk: 'monster-dragonfly-walk', back: 'monster-dragonfly-back', w: 2.6, h: 1.8 },
  swamprat: { tex: 'monster-swamprat', walk: 'monster-swamprat-walk', back: 'monster-swamprat-back', w: 1.5, h: 1.0 },
  harpy: { tex: 'monster-harpy', walk: 'monster-harpy-walk', back: 'monster-harpy-back', w: 1.9, h: 1.75 },
  swampGolem: { tex: 'monster-swampgolem', walk: 'monster-swampgolem-walk', back: 'monster-swampgolem-back', w: 2.7, h: 2.2 },
  cyclops: { tex: 'monster-cyclops', walk: 'monster-cyclops-walk', back: 'monster-cyclops-back', w: CYCLOPS_W, h: CYCLOPS_H },
  goblinWarrior: { tex: 'monster-goblinwarrior', walk: 'monster-goblinwarrior-walk', back: 'monster-goblinwarrior-back', w: 1.0, h: 1.3 },
  goblinElite: { tex: 'monster-goblinelite', walk: 'monster-goblinelite-walk', back: 'monster-goblinelite-back', w: 1.05, h: 1.35 },
  orcScout: { tex: 'monster-orcscout', walk: 'monster-orcscout-walk', back: 'monster-orcscout-back', w: 1.7, h: 2.4 },
  orcShaman: { tex: 'monster-orcshaman', walk: 'monster-orcshaman-walk', back: 'monster-orcshaman-back', w: 1.9, h: 2.6 },
  // no dedicated art — the plain wolf sprite, tinted darker and scaled up
  // (see spawnOneMonster's direWolf tint): the "reuse a monster, bigger
  // stats" pattern the floor-10+ roster leans on going forward.
  direWolf: { tex: 'wolf', walk: 'wolf-walk', w: 1.75, h: 1.1 },
  // ── floor 11 — the Hollow Bloom's fungal bestiary ──
  sporeCrawler: { tex: 'monster-sporecrawler', walk: 'monster-sporecrawler-walk', back: 'monster-sporecrawler-back', w: 1.2, h: 0.9 },
  sporeBat: { tex: 'monster-sporebat', walk: 'monster-sporebat-walk', back: 'monster-sporebat-back', w: 1.5, h: 1.1 },
  gasbagFungus: { tex: 'monster-gasbagfungus', walk: 'monster-gasbagfungus-walk', back: 'monster-gasbagfungus-back', w: 1.7, h: 1.7 },
  myconiteKnight: { tex: 'monster-myconiteknight', walk: 'monster-myconiteknight-walk', back: 'monster-myconiteknight-back', w: 1.9, h: 2.3 },
  fungalMatriarch: { tex: 'monster-fungalmatriarch', walk: 'monster-fungalmatriarch-walk', back: 'monster-fungalmatriarch-back', w: 3.6, h: 3.2 },
  // ── dedicated art for the Crag Ogre (was falling back to the plain beast sprite) ──
  ogre: { tex: 'monster-ogre', walk: 'monster-ogre-walk', back: 'monster-ogre-back', w: 1.9, h: 2.35 },
  // ── undead crypt trio ──
  skeleton: { tex: 'monster-skeleton', walk: 'monster-skeleton-walk', back: 'monster-skeleton-back', w: 1.0, h: 1.4 },
  skeletonMage: { tex: 'monster-skeletonmage', walk: 'monster-skeletonmage-walk', back: 'monster-skeletonmage-back', w: 1.1, h: 1.55 },
  skeletonWolf: { tex: 'monster-skeletonwolf', walk: 'monster-skeletonwolf-walk', back: 'monster-skeletonwolf-back', w: 1.7, h: 1.2 },
  // ── the mire reptile ──
  saurian: { tex: 'monster-saurian', walk: 'monster-saurian-walk', back: 'monster-saurian-back', w: 2.2, h: 1.25 },
  // ── set-piece bosses (big slabs) ──
  slimeKing: { tex: 'monster-slimeking', walk: 'monster-slimeking-walk', back: 'monster-slimeking-back', w: 3.6, h: 3.1 },
  hydra: { tex: 'monster-hydra', walk: 'monster-hydra-walk', back: 'monster-hydra-back', w: 4.2, h: 3.7 },
  dragon: { tex: 'monster-dragon', walk: 'monster-dragon-walk', back: 'monster-dragon-back', w: 5.3, h: 4.2 }
}
const xpCredited = new Set<string>() // guard: award a kill's XP exactly once
const applyMonsterVisual = (id: string, state: TargetState): void => {
  if (state !== 'dead') return
  const mkind = monsterKind.get(id)
  recordKill(mkind ?? '') // credit the kill to any matching guild bounty
  // persist the kill so this monster stays dead on the next descent (anti-farm);
  // bosses/challenges are exempt and always respawn
  if (!isChallenge && mkind && !BOSS_KINDS.has(mkind)) markMonsterKilled(floor, id)
  // XP is the main progression currency — grant it once per kill, scaled to the
  // monster's toughness (a boss ≈ a full level's worth)
  if (mkind && !xpCredited.has(id)) {
    xpCredited.add(id)
    const md = MONSTER[mkind]
    // XP = 10 × the monster's LEVEL — replaces the old hp/dmg-derived formula
    // (0.8·hp + 3·dmg, then 1.0·hp + 4·dmg) now that every kind carries a real
    // level: a direct, legible "how much is this kill worth" number that scales
    // cleanly across a much longer floor run instead of hp/dmg drifting apart
    // from XP as the roster grows. A boss's level already runs well ahead of
    // its floor's fodder (see MONSTER_BASE), so it still pays out ≈ a level's
    // worth without a separate boss-XP rule.
    const xp = 10 * md.level
    const levels = grantXp(xp)
    lootToast(levels > 0 ? t('dream.progress.levelUp') : t('dream.progress.xpGain', { n: xp }))
  }
  agentSprites?.setDead(id) // fall to the ground (the manager skips dead fighters)
  agentSprites?.setTint(id, 0x8a8a8a) // corpse pallor
  if (mkind === 'cyclops') {
    // the giant comes down HARD — then, a beat later, the sealed door opens
    cyRig?.hideAim()
    const tgc = getTarget(id)
    if (tgc) { cyFx?.dust(tgc.x, tgc.z, 3.2, 14); cyFx?.shards(tgc.x, 0.6, tgc.z, 8); playSound('clash-3', 0.1, 0.3) }
    window.setTimeout(openCyclopsArena, 1500)
  }
  // drop the live "Cave Crawler" focus label — its wide focus radius (for the HP
  // bar) would otherwise override the corpse's "[E] Plunder" prompt
  unregisterInteractable(`mob-${id}`)
  const tg = getTarget(id)
  if (!tg) return
  // a lootable corpse the player can plunder unarmed; disabled once emptied
  const cid = `corpse-${id}`
  const loot = rollCorpseLoot(id)
  // a carcass with no base loot is still worth searching if the player could
  // ever harvest a trophy off it — the talent check happens at plunder time
  if (loot.length === 0 && !(mkind && hasTrophies(mkind))) return // truly nothing to plunder
  resetTrophyGuard(cid) // this carcass is brand new — it owes its trophies again
  defineMobsi({ id: cid, kind: 'chest', loot }, true) // corpses are ephemeral — reset loot each death
  const kind = monsterKind.get(id)
  const corpseName = kind ? t(`dream.dungeon.${MONSTER[kind].nameKey}`) : t('dream.dungeon.plunder')
  registerInteractable({
    id: `plunder-${id}`, kind: 'mobsi', x: tg.x, z: tg.z, labelY: 0.5, radius: 2,
    focusName: () => corpseName,
    prompt: () => `[E] ${t('dream.dungeon.plunder')}`,
    onInteract: () => {
      if (kind) harvestTrophies(cid, kind) // resolve hide/horn NOW, against the talents the player has TODAY
      if ((mobsiState(cid)?.loot.length ?? 0) === 0) { unregisterInteractable(`plunder-${id}`); beginCorpseDecay(id); return }
      tryOpenMobsi(cid)
      containerTarget.value = cid
      showContainer.value = true
      if (document.pointerLockElement) document.exitPointerLock()
    }
  })
}
const rollCorpseLoot = (id: string): InvEntry[] => {
  const rng = rng32(id.split('').reduce((h, ch) => Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0, 2166136261))
  const kind = monsterKind.get(id)
  const out: InvEntry[] = []
  const isHumanoid = !!kind && (MONSTER[kind].species === 'human' || HUMANOID_KINDS.has(kind))
  if (isHumanoid) {
    // HUMANOID raiders (orcs/bandits/marauders/…) carry a purse + provisions.
    out.push({ id: 'itmi_gold', count: 4 + Math.floor(rng() * 14) }) // 4–17 coins
    // 1–2 food items — apples / mushrooms / a stew / bread
    const foods = ['itfo_apple', 'itfo_mushroom', 'itfo_stew', 'itfo_bread'] as const
    const nFood = 1 + (rng() < 0.5 ? 1 : 0)
    for (let i = 0; i < nFood; i++) out.push({ id: foods[Math.floor(rng() * foods.length)]!, count: 1 })
    if (rng() < 0.3) out.push({ id: 'itpo_potionHp', count: 1 }) // an occasional weak potion
    // a lockpick, very rarely — TRUE humans only (orcs/goblins don't pick locks)
    if (MONSTER[kind!].species === 'human' && rng() < 0.15) out.push({ id: 'itmi_lockpick', count: 1 })
  } else {
    // BEASTS carry NO gold — only raw meat. Their real value is the harvestable
    // trophies (hide/fell/horn/tail/teeth), resolved at plunder time from the
    // player's talents (see `harvestTrophies` / MONSTER_TROPHIES). A delver sells
    // those in town for coin — monsters never "own" money.
    out.push({ id: 'itfo_meat', count: BIG_BEASTS.has(kind!) ? 2 : 1 })
  }
  // a floor-vault KEY carried "in the stomach" of its holder (floors 5 + 8):
  // slaying it yields the key that opens this floor's key-locked chest
  const drop = world?.keyDrops.find((k) => k.monsterId === id)
  if (drop) out.push({ id: drop.itemId, count: 1 })
  return out
}
const onContainerClose = (): void => {
  const tgt = containerTarget.value
  showContainer.value = false
  // a plundered corpse with nothing left can't be searched again — and, now empty,
  // it begins to decay (melt into the floor over ~10 s → a small ash pile)
  if (tgt?.startsWith('corpse-') && (mobsiState(tgt)?.loot.length ?? 0) === 0) {
    const mid = tgt.slice('corpse-'.length)
    unregisterInteractable(`plunder-${mid}`)
    beginCorpseDecay(mid)
  }
}
// ── corpse decay: an emptied monster body melts into the ground over ~10 s and
//    leaves a small ash pile. (A dead monster is not lootable once emptied.) ──
const decayingCorpses = new Set<string>()
const beginCorpseDecay = (monsterId: string): void => {
  if (decayingCorpses.has(monsterId)) return
  decayingCorpses.add(monsterId)
  const tg = getTarget(monsterId)
  const x = tg?.x ?? 0, z = tg?.z ?? 0
  agentSprites?.startDecay(monsterId, 10000, () => spawnAshPile(x, z))
}
const spawnAshPile = (x: number, z: number): void => {
  if (!world) return
  const g = new THREE.Group()
  // a scorched flat mark + a small grey mound of ash
  const scorch = new THREE.Mesh(
    new THREE.CircleGeometry(0.5, 14),
    new THREE.MeshBasicMaterial({ color: 0x18140f, transparent: true, opacity: 0.85, depthWrite: false })
  )
  scorch.rotation.x = -Math.PI / 2
  scorch.position.y = 0.03
  const mound = new THREE.Mesh(
    new THREE.ConeGeometry(0.3, 0.16, 10),
    new THREE.MeshBasicMaterial({ color: 0x4a453e })
  )
  mound.position.y = 0.08
  g.add(scorch, mound)
  g.position.set(x, 0, z)
  world.group.add(g)
}
const reactTarget = (id: string, outcome: HitOutcome): void => {
  agentSprites?.react(id, outcome === 'parried' ? 'block' : 'hit')
  chargeMonster(id) // struck monsters drop the warnings and charge at once
}
// commit a monster to the attack: hand it to the fight manager to pursue + hit
const chargeMonster = (id: string): void => {
  const a = monAggro.get(id)
  // a monster committed to a leash-retreat won't be dragged back into the fight
  // (it flees home to heal); already-charging ones don't re-add
  if (!a || a.state === 'charge' || a.state === 'retreat' || a.state === 'checkRetreat') return
  const agent = monsterAgents.get(id)
  const kind = monsterKind.get(id)
  if (!agent || !kind) return
  if (kind === 'harpy') return // harpies stay airborne artillery — they never melee-charge (see tickHarpies)
  if (kind === 'dragonfly') return // ranged poison-bolt skirmisher — never melee-charges (see tickDragonflies)
  if (kind === 'orcShaman') return // stays at range hurling fireballs (see tickOrcShamans) — never melee-charges
  if (kind === 'gasbagFungus') return // a rooted turret lobbing spore clouds (see tickGasbagFungus) — never melee-charges
  if (kind === 'cyclops') return // the boss runs its own FSM (tickCyclops), never the fight manager
  a.state = 'charge'
  const def = MONSTER[kind]
  fightManager.add({ agent, targetId: id, tactic: TACTICS[def.tactic] ?? TACTICS.wolf!, damage: def.dmg, damageType: def.dmgType, enemy: 'player', side: 'a', lunger: LUNGERS.has(kind) })
  if (def.species === 'human') agentSprites?.setWeaponDrawn(id, true) // draw the blade for the charge
  playSound('clash-1', 0.045, 0.7)
}
// pre-combat FSM: face + warn at range, then charge when provoked or crowded
const tickMonsterAggro = (dt: number): void => {
  if (!engine) return
  const p = engine.player
  setSvmListener(p.x, p.z) // monster roars are LOCAL — attenuate with the player's distance
  for (const [id, a] of monAggro) {
    // charging + leash states are driven elsewhere (fight manager / tickLeash)
    if (a.state === 'charge' || a.state === 'checkRetreat' || a.state === 'retreat') continue
    const tg = getTarget(id)
    const agent = monsterAgents.get(id)
    if (!tg || tg.state !== 'alive' || !agent) continue
    const dist = Math.hypot(tg.x - p.x, tg.z - p.z)
    const blocked = dist <= PERCEPTION_RANGE && world && segmentBlocked(agent.x, agent.z, p.x, p.z, world.colliders)
    if (dist > PERCEPTION_RANGE || blocked) { // out of range, or a wall blocks line of sight — settle back down
      if (a.state !== 'idle') { a.state = 'idle'; a.warns = 0; a.timer = 0; agent.setAnim('idle') }
      continue
    }
    // in perception AND in line of sight: turn to face the intruder and bellow on a cadence
    agent.yaw = Math.atan2(-(p.x - agent.x), -(p.z - agent.z))
    agent.setAnim('idle')
    if (a.state === 'idle') { // first notice → an ambient monolog (SVM) bark
      const k = monsterKind.get(id)
      playSvm(k === 'iceGolem' ? 'SVM_ICEGOLEM_AGGRO' : k === 'iceBear' ? 'SVM_ICEBEAR_ROAR'
        : k === 'iceWolf' || k === 'warg' || k === 'hellhound' ? 'SVM_WOLF_HOWL' : 'SVM_MONSTER_AGGRO', { throttleMs: 1500, x: agent.x, z: agent.z })
    }
    a.state = 'warn'
    a.timer += dt
    if (a.timer >= WARN_GAP && a.warns < 3) {
      a.timer = 0
      a.warns += 1
      agentSprites?.react(id, 'attack') // a rear-up threat gesture
      playSound('clash-2', 0.04, 0.55) // guttural warning growl
    }
    if (dist <= CHARGE_RANGE || a.warns >= 3) chargeMonster(id)
  }
}
// LEASH — a monster that gets dragged > LEASH_RANGE from its spawn breaks off the
// chase: it pauses to check if the player is fleeing. Fleeing → walk home + heal.
// Standing your ground → close in once more; flee again → retreat for good. Keeps
// enemies from being towed across the labyrinth and glitching far from home.
const beginRetreat = (a: MonAggro, id: string): void => {
  fightManager.remove(id)
  a.state = 'retreat'; a.warns = 0; a.reengaged = false; a.fleeTimer = 0
  agentSprites?.setWeaponDrawn(id, false)
}
const tickLeash = (dt: number): void => {
  if (!engine) return
  const p = engine.player
  for (const [id, a] of monAggro) {
    const tg = getTarget(id), agent = monsterAgents.get(id)
    if (!tg || tg.state !== 'alive' || !agent) continue
    const dSpawn = Math.hypot(agent.x - a.sx, agent.z - a.sz)
    const dPlayer = Math.hypot(agent.x - p.x, agent.z - p.z)
    const fleeing = dPlayer > a.lastPDist + 0.01 && p.speed > 1.5 // player pulling away, on the move
    a.lastPDist = dPlayer
    a.fleeTimer = Math.max(0, Math.min(1.4, a.fleeTimer + (fleeing ? dt : -dt * 1.5)))

    if (a.state === 'charge' && dSpawn > LEASH_RANGE) {
      // dragged too far → stop and watch the player
      fightManager.remove(id)
      a.state = 'checkRetreat'; a.timer = 0
      agent.setAnim('idle')
    } else if (a.state === 'checkRetreat') {
      a.timer += dt
      agent.yaw = Math.atan2(-(p.x - agent.x), -(p.z - agent.z)) // keep eyes on the intruder
      agent.setAnim('idle')
      if (a.timer >= CHECK_TIME) {
        if (a.fleeTimer > 0.4) beginRetreat(a, id) // still running → give up, head home
        else { a.reengaged = true; a.state = 'idle'; chargeMonster(id) } // holding ground → close in again
      }
    } else if (a.state === 'charge' && a.reengaged && a.fleeTimer > 0.7 && dSpawn > LEASH_RANGE * 0.75) {
      beginRetreat(a, id) // re-engaged, but the player bolted again → retreat for good
    } else if (a.state === 'retreat') {
      // walk straight home, healing on the way; ignore the player until back
      const dx = a.sx - agent.x, dz = a.sz - agent.z, d = Math.hypot(dx, dz) || 1
      const spd = BIG_BEASTS.has(monsterKind.get(id)!) ? 2.6 : 3.4
      agent.x += (dx / d) * Math.min(d, spd * dt)
      agent.z += (dz / d) * Math.min(d, spd * dt)
      agent.resolveWalls() // walk home ALONG walls, never through them
      agent.yaw = Math.atan2(-dx, -dz)
      agent.animPhase += dt * 6
      agent.setAnim('walk')
      tg.x = agent.x; tg.z = agent.z
      tg.hp = Math.min(tg.hpMax, tg.hp + RETREAT_HEAL * dt)
      if (d < 1.5) { agent.x = a.sx; agent.z = a.sz; tg.x = a.sx; tg.z = a.sz; tg.hp = tg.hpMax; a.state = 'idle'; a.warns = 0; a.timer = 0; agent.setAnim('idle') }
    }
  }
}
// spawn ONE monster into the live world (used both by the initial world-build
// loop and by scripted world-startup spawns — see `startupSpawnMonster`)
const spawnOneMonster = (m: MonsterSpawn): void => {
  const def = MONSTER[m.kind]
  // dungeon raiders are threats — the default human speed (run 3.4) let a
  // walking player (4) escape; give them enough legs to press an attack
  const agent = new NpcAgent({ id: m.id, x: m.x, z: m.z, waynet: new Waynet(), species: def.species, ...(def.species === 'human' ? { walkSpeed: 2.6, runSpeed: 5.0 } : {}) })
  // give the monster the world's walls so it slides along them instead of
  // phasing through while circling the player (fightManager calls resolveWalls);
  // town NPCs already get this in WorldScene, dungeon monsters previously did not
  agent.colliders = world?.colliders ?? []
  agent.surfaces = world?.surfaces ?? []
  const boss = BOSS_KINDS.has(m.kind)
  // dedicated per-kind art wins; otherwise fall back to the species sprite
  const ov = MONSTER_SPRITE[m.kind]
  const cfg: { tex: string; walk: string; back?: string; w: number; h: number } = ov ?? (def.species === 'wolf'
    ? { tex: 'wolf', walk: 'wolf-walk', w: 1.3, h: 0.85 }
    : def.species === 'beast'
      ? { tex: 'beast', walk: 'beast', w: boss ? 4.0 : 2.0, h: boss ? 2.8 : 1.3 } // the boss looms huge
      : { tex: 'npc', walk: 'npc-walk', w: 0.95, h: 1.55, back: 'npc-back' })
  // human raiders (bandits/marauders) carry a real sword that swings on attack
  agentSprites?.add(agent, cfg.tex, cfg.walk, cfg.w, cfg.h, cfg.back, def.species === 'human' ? 'weapon-sword' : undefined)
  // the Frozen Waste's fallback beasts are tinted icy; dedicated sprites carry their own colour
  if (theme === 'glacier' && !ov) agentSprites?.setTint(m.id, m.kind === 'iceGolem' ? 0x9fd8ff : 0xbfe6ff)
  // the dire wolf is a plain wolf sprite reused bigger — tint it a dark
  // charcoal grey so it reads as a distinct, tougher beast at a glance
  if (m.kind === 'direWolf') agentSprites?.setTint(m.id, 0x6a6660)
  // dungeon enemies DIE at 0 HP (not the town's non-lethal knock-out rule) —
  // otherwise human-species bandits go 'ko' and stay standing until hit again
  registerTarget({ id: m.id, x: m.x, z: m.z, hpMax: def.hp, hp: def.hp, armor: 2, resist: def.resist, isHuman: false, state: 'alive', onStateChange: (s) => applyMonsterVisual(m.id, s) })
  // NOT handed to the fight manager yet — it holds ground and warns until the
  // aggro FSM (tickMonsterAggro) decides it's time to charge
  monsterAgents.set(m.id, agent)
  // the cyclops boss never joins the warn/charge/leash FSM — its arena AI
  // (tickCyclops) owns facing, movement and attacks outright
  if (m.kind !== 'cyclops') monAggro.set(m.id, { state: 'idle', warns: 0, timer: 0, sx: m.x, sz: m.z, lastPDist: 0, fleeTimer: 0, reengaged: false })
  // generous focus radius so AIMING at a monster focuses it (→ name + HP bar);
  // the ~40° view cone still restricts it to the one under the crosshair
  registerInteractable({ id: `mob-${m.id}`, kind: 'npc', x: m.x, z: m.z, labelY: cfg.h, radius: 16, focusName: () => t(`dream.dungeon.${def.nameKey}`) })
  monsterIds.push(m.id)
  monsterKind.set(m.id, m.kind)
}
const spawnMonsters = (w: DungeonWorld): void => {
  fightManager.init({
    playerPos: () => ({ x: engine?.player.x ?? 0, z: engine?.player.z ?? 0 }),
    damagePlayer: (raw, damageType) => { if (godMode) return; combat?.damagePlayer(raw, damageType) },
    playerAttacking: () => combatRef.value?.attacking ?? false,
    onFighterAttack: (id) => agentSprites?.react(id, 'attack'),
    playSound: (n, r, p) => playSound(n, r, p),
    worldColliders: () => w.colliders // no hitting through walls
  })
  for (const m of w.monsters) {
    // a monster the player already slew stays dead across descents (anti-farm);
    // it only comes back once a midnight rolls its floor for a respawn. Bosses
    // and challenge arenas are exempt — they always repopulate.
    if (!isChallenge && !BOSS_KINDS.has(m.kind) && isMonsterKilled(floor, m.id)) continue
    spawnOneMonster(m)
  }
}
// scripted-startup entry point: spawn a monster by kind at a world spot
let startupMobSeq = 0
const startupSpawnMonster = (kind: string, x: number, z: number, opts?: StartupSpawnOpts): string | null => {
  if (!(kind in MONSTER)) return null
  const id = opts?.id ?? `startup-mob-${startupMobSeq++}`
  spawnOneMonster({ id, kind: kind as MonsterKind, x, z })
  if (opts?.tint !== undefined) agentSprites?.setTint(id, opts.tint)
  return id
}

// ─── chests + portals ────────────────────────────────────────────────────────
const rng32 = (seed: number): (() => number) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
/**
 * COOKING RECIPE SCROLLS — pinned to specific chests rather than rolled, so a
 * scroll is a landmark find rather than a farmable roll, and the ladder of
 * recipes maps onto the depth of the dungeon. Each entry is thematically the
 * floor's own dish.
 *
 * These three are NOT disjoint from the merchant stock, unlike the everyday
 * scrolls Bartok sells. Chest loot only ever materializes once (`defineMobsi`
 * skips a chest with persisted state), so pinning a scroll to a single chest
 * made it permanently unlearnable for any save that had already opened that
 * chest — deleted content, not a landmark. Cook Hedda (`data/merchants.ts`)
 * therefore sells all three at full price as a backstop: the chest is still the
 * free find, she is the expensive second chance. See cook-job.md.
 */
const RECIPE_CHESTS: Readonly<Record<string, string>> = {
  // first hidden dead-end chest of the Crypt (floor 4) — the deepest reward of
  // the last floor before the bosses start
  'dchest-4-h0': 'itwr_recipeMeatHangover',
  // the Spore Colossus, at the bottom of the Mycelium Deeps — a mushroom brew
  // from the mushroom floor's boss
  'dchest-6-boss': 'itwr_recipeArcaneBroth',
  // the Molten Colossus, at the bottom of the Caldera — the roast off the fire
  // floor's boss
  'dchest-7-boss': 'itwr_recipeHeartyRoast'
}
const rollDungeonLoot = (id: string, valuable: boolean): InvEntry[] => {
  const rng = rng32(id.split('').reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261))
  // pinned, so it never draws from `rng` — every existing roll below is byte-identical
  const scroll = RECIPE_CHESTS[id]
  // BOSS reward (floor 5, guarded by the Abyssal Titan): the permanent stat elixir
  // + a rare rune + a real hoard
  if (id.includes('-boss')) {
    const f10 = id.includes('-10-') // the Cyclops (highlands arena) — the deepest of all
    const f8 = id.includes('-8-') // the Frozen Waste boss (Ice Golem)
    const f7 = id.includes('-7-') // the Caldera boss (Molten Colossus)
    const f6 = id.includes('-6-') // the Mycelium Deeps boss
    const deep = f7 || f8 || f10 // the deepest bosses yield BOTH permanent stat rewards
    // the deepest bosses yield BOTH permanent stat rewards; shallower ones give one
    const stat: InvEntry[] = deep ? [{ id: 'itwr_tabletDex', count: 1 }, { id: 'itpo_elixirStr', count: 1 }] : [{ id: f6 ? 'itwr_tabletDex' : 'itpo_elixirStr', count: 1 }]
    if (f10) stat.push({ id: 'itwr_tabletDex', count: 1 }) // the arena champion's double DEX haul
    const boss: InvEntry[] = [
      ...stat,
      { id: 'itru_runeFireStorm', count: 1 },
      { id: 'itmi_gold', count: (f10 ? 800 : f8 ? 600 : f7 ? 480 : f6 ? 360 : 240) + Math.floor(rng() * 200) },
      { id: 'itpo_potionHp', count: f10 ? 6 : f8 ? 5 : f7 ? 4 : f6 ? 3 : 2 },
      { id: 'itmi_scrollReturn', count: 1 }
    ]
    if (scroll) boss.push({ id: scroll, count: 1 })
    return boss
  }
  const out: InvEntry[] = [{ id: 'itmi_gold', count: (valuable ? 60 : 20) + Math.floor(rng() * (valuable ? 80 : 40)) }]
  out.push({ id: rng() < 0.5 ? 'itpo_potionHp' : 'itpo_potionMana', count: 1 + (valuable ? 1 : 0) })
  if (rng() < 0.6) out.push({ id: rng() < 0.5 ? 'itmu_arrow' : 'itmu_bolt', count: 5 + Math.floor(rng() * 10) }) // random arrows/bolts
  // HIDDEN chests tucked in the deepest dead-ends reward exploration with a rune or scroll
  if (id.includes('-h')) {
    const goodies = ['itru_runeFire', 'itru_runeIce', 'itsc_scrollFireball', 'itsc_scrollFireStorm', 'itru_runeFireStorm']
    out.push({ id: goodies[Math.floor(rng() * goodies.length)]!, count: 1 })
    if (rng() < 0.5) out.push({ id: 'itmi_lockpick', count: 2 + Math.floor(rng() * 3) })
  } else if (valuable) {
    out.push({ id: rng() < 0.5 ? 'itmw_swordShort' : 'itmi_scrollReturn', count: 1 })
  }
  if (scroll) out.push({ id: scroll, count: 1 })
  return out
}
// chest lids (per id) so we can swing them open on first loot and keep them
// that way — an open lid signals an already-plundered chest
const chestLids = new Map<string, THREE.Group>()
const openedChests = new Set<string>()
const LID_OPEN_ROT = -1.85
// tiny rAF tweener so lids animate even while the container panel pauses the sim
const animateRot = (obj: THREE.Object3D, target: number, speed = 7): void => {
  let last = performance.now()
  const step = (now: number): void => {
    const dt = Math.min((now - last) / 1000, 0.05)
    last = now
    const cur = obj.rotation.x
    const next = cur + Math.sign(target - cur) * Math.min(Math.abs(target - cur), speed * dt)
    obj.rotation.x = next
    if (Math.abs(next - target) > 0.001) requestAnimationFrame(step)
    else obj.rotation.x = target
  }
  requestAnimationFrame(step)
}
const buildChestMeshAt = (id: string, x: number, z: number, valuable: boolean): void => {
  if (!world) return
  const { root, lidPivot, half } = buildChest3D(valuable)
  root.position.set(x, 0, z)
  world.group.add(root)
  // solid body so the player can't walk through the chest
  world.colliders.push({ x0: x - half.x, z0: z - half.z, x1: x + half.x, z1: z + half.z })
  chestLids.set(id, lidPivot)
}
const openChestLid = (id: string): void => {
  const lid = chestLids.get(id)
  if (!lid || openedChests.has(id)) return
  openedChests.add(id)
  animateRot(lid, LID_OPEN_ROT)
  playSound('level-up', 0.04, 1.2)
}

// open a chest's container UI (already unlocked/opened)
const showChestContents = (id: string): void => {
  openChestLid(id)
  containerTarget.value = id
  showContainer.value = true
  if (document.pointerLockElement) document.exitPointerLock()
}
// try to open a (possibly locked) chest: unlocked → open; key held → auto-unlock;
// pickable → start the lockpick minigame (needs a lockpick); else it needs a key
const interactChest = (id: string): void => {
  const st = mobsiState(id)
  if (st?.open || st?.unlocked) { tryOpenMobsi(id); showChestContents(id); return }
  const res = tryOpenMobsi(id)
  if (res.kind === 'opened' || res.kind === 'unlockedWithKey') {
    if (res.kind === 'unlockedWithKey') toast(t('dream.mobsi.keyUsed'))
    showChestContents(id)
  } else if (res.kind === 'lockedPickable') {
    if (countOf('itmi_lockpick') > 0) {
      lockpickTarget.value = id
      lockpickSequence.value = mobsiDef(id)?.lock?.sequence ?? 'LRRL'
      showLockpick.value = true
      if (document.pointerLockElement) document.exitPointerLock()
    } else toast(t('dream.mobsi.noLockpicks'))
  } else {
    toast(t('dream.mobsi.needKey')) // key-locked — find the key on this floor
  }
}
const onLockpickUnlocked = (): void => {
  showLockpick.value = false
  const id = lockpickTarget.value
  lockpickTarget.value = null
  if (!id) return
  unlockMobsi(id)
  toast(t('dream.mobsi.unlockedToast'))
  showChestContents(id)
}
// ─── MINING ─────────────────────────────────────────────────────────────────
// An ore seam is a repeated-swing interactable: each [E] is ONE pickaxe swing
// (control-locked + a stone-strike, the same beat as a weapon swing), every
// HITS_PER_YIELD swings breaks an ore loose, and the seam runs dry after its
// yields are spent. A spent seam KEEPS its rock — pulling the mesh would leave
// its collider standing as an invisible wall — but loses its glints and its
// prompt, so exhausted rock reads as exhausted at a glance.
const VEIN_NAME: Record<VeinKind, string> = {
  iron: 'dream.mining.veinIron', gold: 'dream.mining.veinGold', stone: 'dream.mining.veinStone'
}
const veinUid = (id: string): string => `vein-${id}`
/** Strip the bright metal flecks off a worked-out seam (leaves the host rock). */
const stripVeinGlints = (v: DungeonVein): void => {
  const g = v.mesh.getObjectByName(VEIN_GLINTS_NAME)
  if (!g) return
  v.mesh.remove(g)
  g.traverse((o) => { const m = o as THREE.Mesh; if (m.geometry) m.geometry.dispose() })
}
const retireVein = (v: DungeonVein): void => {
  toast(t('dream.mining.depleted'))
  stripVeinGlints(v)
  unregisterInteractable(veinUid(v.id))
}
/** The seam SHATTERS: break the host rock into a low rubble scatter, drop its
 *  glints + interactable. A destroyed node never yields again (mining.ts caps a
 *  node's lifetime so ore can't be farmed for gold). */
const shatterVein = (v: DungeonVein): void => {
  stripVeinGlints(v)
  unregisterInteractable(veinUid(v.id))
  // spread the craggy lobes out low + shrink them so the seam reads as broken bits
  v.mesh.children.forEach((c, i) => {
    const ang = i * 2.3999 // golden-angle scatter
    const r = 0.22 + 0.16 * i
    c.position.set(Math.cos(ang) * r, 0.1 + Math.random() * 0.12, Math.sin(ang) * r)
    c.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI)
    c.scale.multiplyScalar(0.55)
  })
}
/**
 * One pickaxe swing: put the TOOL in the player's hand, freeze them for the
 * animation beat, drive the same procedural/CSS swing the weapons use, and ring
 * steel off the rock.
 *
 * The pickaxe is a tool, not a weapon — it is never `equipped`, so the combat
 * controller knows nothing about it. Without `pickDrawn` the swing was invisible:
 * `engine.swingWeapon()` and the `.dg-fpweapon` viewmodel both key off `armed`,
 * which is `weaponDrawn`, which is false for an unarmed miner. So we drive the
 * avatar/viewmodel directly for the duration of the swing.
 *
 * A drawn sword is SHEATHED first (`setMode('none')`) rather than swapped under
 * the player: you cannot hold a blade and a pickaxe at once, and leaving the
 * blade "drawn" in state while the pickaxe shows would desync the HUD from the
 * avatar. The watcher on `armed` then reasserts the real weapon when combat
 * resumes, so nothing needs restoring by hand.
 */
const PICK_STOW_MS = 1400 // keep the tool up between quick successive swings
/** The swing arc: `.dg-slash` and the engine's avatar tween both run 260 ms, so
 *  the pick meets the rock at the END of the arc — that is when the strike lands
 *  and the ore breaks, not when the key was pressed. */
const PICK_HIT_MS = 240
/** Total beat before another swing is allowed. Longer than the arc so the tool
 *  visibly recovers; mirrors `usePlayerCombat`'s SWING_HIT_MS/SWING_COOLDOWN_MS
 *  split (200/430). */
const PICK_COOLDOWN_MS = 460
let pickStowTimer: number | undefined
let pickHitTimer: number | undefined
let pickCooldownTimer: number | undefined
/** A swing is in flight — further [E] is ignored until it lands AND recovers.
 *  Without this, mashing [E] restarted the animation every press (so it never
 *  played) while `mineStep` resolved instantly on each one. */
let pickSwinging = false
const swingPick = (): void => {
  if (combatRef.value?.weaponDrawn) combatRef.value.setMode('none') // sheathe the blade
  pickDrawn.value = true
  engine?.setAvatarTool('pickaxe') // hold the PICKAXE, not the sword, for the swing
  engine?.setArmed(true)
  engine?.lockControls(420)
  engine?.swingWeapon()
  vmSwinging.value = true
  if (vmSwingTimer) clearTimeout(vmSwingTimer)
  vmSwingTimer = window.setTimeout(() => { vmSwinging.value = false }, 260)
  // stow the tool once the player stops working the seam
  if (pickStowTimer) clearTimeout(pickStowTimer)
  pickStowTimer = window.setTimeout(stowPick, PICK_STOW_MS)
}
/** Put the pickaxe away and hand the avatar back to the combat controller. */
const stowPick = (): void => {
  if (pickStowTimer) { clearTimeout(pickStowTimer); pickStowTimer = undefined }
  if (!pickDrawn.value) return
  pickDrawn.value = false
  engine?.setAvatarTool(null) // put the pickaxe away, revert to the equipped weapon
  const drawn = combatRef.value?.weaponDrawn ?? false
  engine?.setArmed(drawn)
  engine?.setAvatarWeapon(drawn ? (combatRef.value?.weaponIcon ?? null) : null, weaponMode.value)
}
/**
 * One [E] on a seam = one COMPLETE swing. The step is resolved at the contact
 * frame rather than on the keypress, and the next swing is refused until the arc
 * has played and recovered — so holding/mashing [E] works the seam at a steady
 * rhythm instead of stuttering a restarted animation while ore fell out anyway.
 *
 * The blocking checks (no pickaxe / already dry) are peeked BEFORE the swing:
 * there is no point animating a strike that cannot land. `mineStep` remains the
 * authority and is still what actually consumes the seam at contact.
 */
const mineVein = (v: DungeonVein): void => {
  if (pickSwinging) return
  // a tool, never equipped — the same ownership check as the lockpick above
  if (countOf('itmi_pickaxe') <= 0) { toast(t('dream.mining.needPick')); return }
  if ((veinState(v.id)?.remaining ?? 0) <= 0) { retireVein(v); return }

  pickSwinging = true
  swingPick()
  if (pickHitTimer) clearTimeout(pickHitTimer)
  pickHitTimer = window.setTimeout(() => {
    playSound('stone-cut', 0.05, 0.85 + Math.random() * 0.2) // steel meets rock ON contact
    const res = mineStep(v.id)
    if (res.kind === 'depleted') { retireVein(v); return }
    if (res.kind !== 'yield') return
    addItem(res.itemId, 1)
    lootToast(t('dream.mining.got', { item: t(`dream.items.${itemDef(res.itemId)?.nameKey ?? res.itemId}`) }))
    if (res.remaining <= 0) {
      if (res.destroyed) { toast(t('dream.mining.collapsed')); playSound('stone-cut', 0.06, 0.4); shatterVein(v) }
      else retireVein(v) // spent seam — may replenish once after REPLENISH_DAYS
    }
  }, PICK_HIT_MS)
  if (pickCooldownTimer) clearTimeout(pickCooldownTimer)
  pickCooldownTimer = window.setTimeout(() => { pickSwinging = false }, PICK_COOLDOWN_MS)
}
const setupVeins = (w: DungeonWorld): void => {
  for (const v of w.veins) {
    // challenge instances are ephemeral — their seams refill on every attempt;
    // real floors keep whatever the player already mined out
    defineVein({ id: v.id, kind: v.kind, yields: v.yields }, isChallenge) // also replenishes an eligible spent seam
    if (isVeinDestroyed(v.id)) { shatterVein(v); continue } // shattered on a past visit — rubble, no interactable
    if ((veinState(v.id)?.remaining ?? 0) <= 0) { stripVeinGlints(v); continue } // spent (may replenish later) — no interactable
    registerInteractable({
      id: veinUid(v.id), kind: 'mobsi', x: v.x, z: v.z, labelY: 1.3, radius: 2.2,
      focusName: () => t(VEIN_NAME[v.kind]),
      prompt: () => `[E] ${t('dream.mining.mine')}`,
      onInteract: () => mineVein(v)
    })
  }
}

// ─── choppable dungeon trees (lumber axe → wood stems) — the woodland floors'
//     mirror of the town's forest ring; state persists in `lumber.ts` per floor ──
const TREE_NAME: Record<DungeonTree['kind'], string> = { pine: 'dream.lumber.treePine', oak: 'dream.lumber.treeOak' }
const treeUid = (id: string): string => `dtree-${id}`
const buildStump = (): THREE.Group | null => {
  const prop = ALL_G2_PROPS.find((p) => p.id === 'treeStump')
  return prop ? prop.build() : null
}
const AXE_HIT_MS = 240
let axeHitTimer: number | undefined
let axeCooldownTimer: number | undefined
let axeStowTimer: number | undefined
let axeSwinging = false
const swingAxe = (): void => {
  if (combatRef.value?.weaponDrawn) combatRef.value.setMode('none') // can't hold a blade + an axe
  axeDrawn.value = true
  engine?.setAvatarTool('axe')
  engine?.setArmed(true)
  engine?.lockControls(420)
  engine?.swingWeapon()
  vmSwinging.value = true
  if (vmSwingTimer) clearTimeout(vmSwingTimer)
  vmSwingTimer = window.setTimeout(() => { vmSwinging.value = false }, 260)
  if (axeStowTimer) clearTimeout(axeStowTimer)
  axeStowTimer = window.setTimeout(stowAxe, PICK_STOW_MS)
}
const stowAxe = (): void => {
  if (axeStowTimer) { clearTimeout(axeStowTimer); axeStowTimer = undefined }
  if (!axeDrawn.value) return
  axeDrawn.value = false
  engine?.setAvatarTool(null)
  const drawn = combatRef.value?.weaponDrawn ?? false
  engine?.setArmed(drawn)
  engine?.setAvatarWeapon(drawn ? (combatRef.value?.weaponIcon ?? null) : null, weaponMode.value)
}
const fellTree = (tr: DungeonTree): void => {
  if (tr.mesh.parent) {
    const stump = buildStump()
    if (stump) { stump.position.set(tr.x, 0, tr.z); stump.rotation.y = tr.x * 1.7 + tr.z * 0.9; tr.mesh.parent.add(stump) }
    tr.mesh.parent.remove(tr.mesh)
    tr.mesh.traverse((o) => { const m = o as THREE.Mesh; if (m.geometry) m.geometry.dispose() })
  }
  unregisterInteractable(treeUid(tr.id))
}
const chopTree = (tr: DungeonTree): void => {
  if (axeSwinging) return
  if (countOf('itmi_lumberAxe') <= 0) { toast(t('dream.lumber.needAxe')); return }
  if ((treeState(tr.id)?.remaining ?? 0) <= 0) { fellTree(tr); return }
  axeSwinging = true
  swingAxe()
  if (axeHitTimer) clearTimeout(axeHitTimer)
  axeHitTimer = window.setTimeout(() => {
    playSound('stone-cut', 0.05, 0.55 + Math.random() * 0.15) // pitched down = wood, not stone
    const res = chopStep(tr.id)
    if (res.kind === 'felled') { fellTree(tr); return }
    if (res.kind !== 'yield') return
    addItem(res.itemId, 1)
    lootToast(t('dream.lumber.got', { item: t(`dream.items.${itemDef(res.itemId)?.nameKey ?? res.itemId}`) }))
    if (res.felled) { toast(t('dream.lumber.felled')); fellTree(tr) }
  }, AXE_HIT_MS)
  if (axeCooldownTimer) clearTimeout(axeCooldownTimer)
  axeCooldownTimer = window.setTimeout(() => { axeSwinging = false }, PICK_COOLDOWN_MS)
}
const setupTrees = (w: DungeonWorld): void => {
  for (const tr of w.trees) {
    defineTree({ id: tr.id, kind: tr.kind, stems: tr.stems }, isChallenge) // challenge floors reset each attempt
    if ((treeState(tr.id)?.remaining ?? 0) <= 0) { fellTree(tr); continue } // already felled — stands as a stump
    registerInteractable({
      id: treeUid(tr.id), kind: 'mobsi', x: tr.x, z: tr.z, labelY: 2.2, radius: 2.4,
      focusName: () => t(TREE_NAME[tr.kind]),
      prompt: () => (countOf('itmi_lumberAxe') > 0 ? `[E] ${t('dream.lumber.chop')}` : t('dream.lumber.needAxe')),
      onInteract: () => chopTree(tr)
    })
  }
}

const setupContentEntities = (w: DungeonWorld): void => {
  for (const c of w.chests) {
    defineMobsi({ id: c.id, kind: 'chest', lock: c.lock, loot: [...rollDungeonLoot(c.id, c.valuable), ...(c.fixedLoot ?? [])] })
    buildChestMeshAt(c.id, c.x, c.z, c.valuable)
    registerInteractable({
      id: c.id, kind: 'mobsi', x: c.x, z: c.z + 0.6, labelY: 1, radius: 2,
      focusName: () => t('dream.mobsi.chest'),
      prompt: () => {
        const st = mobsiState(c.id)
        if (st?.unlocked || st?.open) return `[E] ${t('dream.actions.open')}`
        return c.lock?.sequence ? `[E] ${t('dream.actions.pickLock')}` : `[E] ${t('dream.mobsi.locked')}`
      },
      onInteract: () => interactChest(c.id)
    })
  }
  registerInteractable({
    id: 'portal-town', kind: 'mobsi', x: w.entrance.x, z: w.entrance.z, labelY: 3, radius: 2.6,
    focusName: () => t('dream.dungeon.portalTown'),
    prompt: () => `[E] ${t('dream.dungeon.leave')}`,
    onInteract: () => travelTo('town')
  })
  registerInteractable({
    id: 'portal-next', kind: 'mobsi', x: w.exit.x, z: w.exit.z, labelY: 3, radius: 2.6,
    focusName: () => t('dream.dungeon.portalNext'),
    prompt: () => `[E] ${t('dream.dungeon.descend')}`,
    onInteract: descend
  })
  // POI landmarks (floor 3): a signpost + a look-only focus label
  for (const [i, poi] of w.pois.entries()) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.4, 0.14), new THREE.MeshBasicMaterial({ color: 0x6a4a28 }))
    post.position.set(poi.x + 1.4, 1.2, poi.z)
    w.group.add(post)
    const board = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.5, 0.08), new THREE.MeshBasicMaterial({ color: 0x8a6a3c }))
    board.position.set(poi.x + 1.4, 2.1, poi.z)
    w.group.add(board)
    registerInteractable({ id: `dpoi-${i}`, kind: 'sign', x: poi.x + 1.4, z: poi.z, labelY: 2.6, radius: 3.2, focusName: () => t(`dream.dungeon.${poi.name}`) })
  }
}

// ─── floor-3 HOSTAGE bandit camp ────────────────────────────────────────────
const hasBanditCamp = !isChallenge && floor === 3
let cageOpen = false
let cageDoorAnim = 0 // 0 closed → 1 open (eased door swing)
let hostageAgent: NpcAgent | null = null
/** Every bandit guarding the camp is down (the rescue can't happen mid-fight). */
const allCampBanditsDead = (): boolean =>
  BANDIT_CAMP_F3.banditIds.every((id) => { const tg = getTarget(id); return !tg || tg.state === 'dead' })

const setupBanditCamp = (w: DungeonWorld): void => {
  const H = BANDIT_CAMP_F3.hostage
  // the caged girl — a small, static human sprite (no combat, no AI tick)
  const girl = new NpcAgent({ id: 'hostage-girl', x: H.x, z: H.z, waynet: new Waynet(), species: 'human' })
  girl.yaw = H.yaw
  girl.colliders = w.colliders
  hostageAgent = girl
  agentSprites?.add(girl, 'npc', 'npc-walk', 0.72, 1.22, 'npc-back')
  agentSprites?.setTint('hostage-girl', 0xe4b7c4) // pale dress — reads as a child, not a guard
  girl.setAnim('idle')
  // focus + [E] talk on the girl (only reachable once she is freed)
  registerInteractable({
    id: 'hostage-girl', kind: 'npc', x: H.x, z: H.z, labelY: 1.3, radius: 3,
    focusName: () => t('dream.dungeon.hostageName'),
    prompt: () => (cageOpen && allCampBanditsDead() ? `[E] ${t('dream.actions.talk')}` : ''),
    onInteract: () => openHostageDialog()
  })
  // the cage DOOR — key-gated; opening it drops the blocking collider
  const dc = BANDIT_CAMP_F3.doorCollider
  registerInteractable({
    id: 'cage-door', kind: 'mobsi', x: (dc.x0 + dc.x1) / 2, z: (dc.z0 + dc.z1) / 2 + 0.3, labelY: 1.6, radius: 2.4,
    focusName: () => t('dream.dungeon.cage'),
    prompt: () => (cageOpen ? '' : countOf('itmi_cageKey') > 0 ? `[E] ${t('dream.dungeon.cageUnlock')}` : t('dream.dungeon.cageLockedNoKey')),
    onInteract: () => tryOpenCage()
  })
}

const tryOpenCage = (): void => {
  if (cageOpen) return
  if (countOf('itmi_cageKey') < 1) { toast(t('dream.dungeon.cageNeedKey')); playSound('clash-4', 0.03, 0.8); return }
  cageOpen = true
  // drop the locked-door collider so the doorway becomes passable (matches by value)
  const dc = BANDIT_CAMP_F3.doorCollider
  const i = world!.colliders.findIndex((c) => c.x0 === dc.x0 && c.z0 === dc.z0 && c.x1 === dc.x1 && c.z1 === dc.z1)
  if (i >= 0) world!.colliders.splice(i, 1)
  playSound('clash-3', 0.05, 0.7) // heavy iron latch giving way
  toast(t('dream.dungeon.cageOpened'))
  unregisterInteractable('cage-door')
}

const openHostageDialog = (): void => {
  if (dialogueActive.value || !(cageOpen && allCampBanditsDead())) return
  if (document.pointerLockElement) document.exitPointerLock()
  startDialogue({ npcId: 'hostage-girl', npcName: t('dream.dungeon.hostageName') })
}

const tickCage = (dt: number): void => {
  if (!hasBanditCamp || !engine || !hostageAgent) return
  const p = engine.player
  const dHost = Math.hypot(p.x - hostageAgent.x, p.z - hostageAgent.z)
  // the quest opens the first time the player reaches the camp and sees the cage
  if (!hasQuest('q_hostage') && dHost < 12) {
    startQuest('q_hostage', 'dungeon.hostageQuest', 'dungeon.hostageStart')
    lootToast(t('dream.dungeon.hostageQuest'))
  }
  // swing the door open (eased) once unlocked
  const door = world?.props.get(BANDIT_CAMP_F3.doorProp)
  if (door && cageOpen && cageDoorAnim < 1) {
    cageDoorAnim = Math.min(1, cageDoorAnim + dt / 0.6)
    const e = cageDoorAnim * cageDoorAnim * (3 - 2 * cageDoorAnim)
    door.rotation.y = BANDIT_CAMP_F3.doorOpenRot * e
  }
  // the rescue dialog auto-runs on approach, once, after the camp is cleared
  if (cageOpen && allCampBanditsDead() && !knowsDia('DIA_HOSTAGE_RESCUE') && !dialogueActive.value && dHost < 3) openHostageDialog()
}

const descend = (): void => {
  // clearing a rank-up CHALLENGE (reaching its exit) ranks the adventurer up
  if (isChallenge) {
    const ok = rankupInProgress.value > 0 && completeRankup()
    toast(ok ? t('dream.guild.trialCleared') : t('dream.dungeon.deepest'))
    travelTo('town')
    return
  }
  if (floor >= MAX_FLOOR) { toast(t('dream.dungeon.deepest')); return }
  if (document.pointerLockElement) document.exitPointerLock()
  void router.push({ path: '/dungeon', query: { f: floor + 1 } })
}
const travelTo = (dest: 'town'): void => {
  if (document.pointerLockElement) document.exitPointerLock()
  // returning to town via the dungeon portal → spawn at the town's dungeon
  // portal (not the harbour dock); WorldScene reads this one-shot flag onMounted
  sessionStorage.setItem('dreamReturnFromDungeon', '1')
  void router.push('/world')
  void dest
}

// ─── engine callbacks + HUD ──────────────────────────────────────────────────
let currentFocusId = ''
const onFocusChange = (focus: Interactable | null): void => {
  focusName.value = focus?.focusName() ?? ''
  focusPrompt.value = focus?.prompt?.() ?? ''
  currentFocusId = focus?.id ?? ''
  focusDebugName.value = focus?.id ?? ''
}
const onFocusScreen = (x: number, y: number, visible: boolean): void => {
  focusScreen.value = { x, y, visible: visible && !!focusName.value }
}
// a live HP bar over the enemy the player is FOCUSING (aiming at). Every
// dungeon monster is hostile, so any focused monster shows its bar, updating
// as it takes damage. (Monster interactables are `mob-<id>`; target id = `<id>`.)
const projectEnemyBars = (): void => {
  if (!engine) { if (enemyBars.value.length) enemyBars.value = []; return }
  const fid = currentFocusId
  const tid = fid.startsWith('mob-') ? fid.slice(4) : ''
  const tg = tid ? getTarget(tid) : undefined
  if (!tg || tg.state === 'dead') { if (enemyBars.value.length) enemyBars.value = []; return }
  const it = getInteractable(fid)
  const headY = (it?.labelY ?? 1.8) + 0.4 // just above the name label
  const p = engine.projectToScreen(tg.x, headY, tg.z)
  enemyBars.value = p.visible ? [{ id: tid, hp: tg.hp, hpMax: tg.hpMax, x: p.xPct, y: p.yPct }] : []
}

const anyPanelOpen = computed(() => showInventory.value || showSheet.value || showJournal.value || showSettings.value || showMap.value || showBook.value || showContainer.value || showLockpick.value || dialogueActive.value || dead.value)
const onCanvasClick = (): void => {
  if (isTouch || anyPanelOpen.value) return
  if (document.pointerLockElement !== canvasRef.value) canvasRef.value?.requestPointerLock()
}
const onPointerLockChange = (): void => { isPointerLocked.value = document.pointerLockElement === canvasRef.value }
const onExitGame = (): void => { showSettings.value = false; void router.push('/world') }

const onPlayerDeath = (): void => {
  dead.value = true
  stopGameplay()
  window.setTimeout(() => { playerStats.value.hp = effectiveStat('hpMax'); void router.push('/world') }, 2600)
}

// ── environmental hazard: standing in a hazard zone sears (lava, floor 7) or
//    freezes (a frozen sea, floor 8) the player for high, fast, repeating damage
//    — you must dash back onto the safe rock / snow ──
const BURN_INTERVAL = 0.3 // seconds between damage ticks
const BURN_DAMAGE = 22 // damage per tick (~73/s — lingering is lethal)
let burnTimer = 0
let burnWarnAt = 0
const tickLavaBurn = (dt: number): void => {
  const hz = world?.hazards
  if (!engine || !combat || !hz || hz.length === 0) return
  const px = engine.player.x, pz = engine.player.z
  const inHazard = hz.some((h) => px > h.x0 && px < h.x1 && pz > h.z0 && pz < h.z1)
  if (!inHazard) { burnTimer = 0; return }
  burnTimer += dt
  while (burnTimer >= BURN_INTERVAL) {
    burnTimer -= BURN_INTERVAL
    if (!godMode) combat.damagePlayer(BURN_DAMAGE, 'magic') // lava/frost — elemental, resolves as magic
  }
  const now = performance.now()
  if (now - burnWarnAt > 900) { burnWarnAt = now; toast(t(world?.theme === 'glacier' ? 'dream.dungeon.freezing' : 'dream.dungeon.burning')) }
}

// ── MOVE SCALE: terrain × buffs. Wading a bog lake drags the player to a crawl
//    (floor 9); the sprint plant multiplies whatever the ground allows. These
//    COMPOSE deliberately — assigning either one alone would clobber the other
//    on the next frame, and a sprint that ignored the bog would let you run
//    across water. Must run unconditionally: floors with no slow zones still
//    need the buff applied, and a floor that never wrote moveScale would strand
//    a stale sprint factor after it expired. ──
const SWAMP_SLOW = 0.42
const tickMoveScale = (): void => {
  if (!engine) return
  tickBuffs()
  const sz = world?.slowZones
  const px = engine.player.x, pz = engine.player.z
  const wading = !!sz?.some((z) => px > z.x0 && px < z.x1 && pz > z.z0 && pz < z.z1)
  engine.player.moveScale = (wading ? SWAMP_SLOW : 1) * speedMultiplier()
}

// ── BOG SNARES (floor 9): stepping in traps the player. Movement is locked
//    (they can still look + fight); mashing WASD works it loose over ~3 s. ──
const TRAP_ESCAPE_TIME = 3 // seconds of steady struggling to break free
let lastStruggleAt = 0 // set by onGameKey on any movement-key press (incl. repeats)
let trapAnchorX = 0, trapAnchorZ = 0, trapImmuneUntil = 0
const tickTraps = (dt: number): void => {
  if (!engine || !world) return
  const traps = world.traps
  if (!traps || traps.length === 0) return
  const p = engine.player
  if (!trapped.value) {
    if (performance.now() < trapImmuneUntil) return
    for (const tr of traps) {
      if ((p.x - tr.x) ** 2 + (p.z - tr.z) ** 2 < tr.r * tr.r) {
        trapped.value = true; trapProgress.value = 0; trapAnchorX = p.x; trapAnchorZ = p.z
        playSound('clash-3', 0.05, 0.55); toast(t('dream.dungeon.trapped'))
        break
      }
    }
    return
  }
  // TRAPPED — hold position + keep movement disabled (look + attack still work)
  engine.lockControls(120) // re-armed every frame so the player can't just walk out
  p.x = trapAnchorX; p.z = trapAnchorZ
  const struggling = performance.now() - lastStruggleAt < 170
  trapProgress.value = Math.max(0, Math.min(1, trapProgress.value + (struggling ? dt / TRAP_ESCAPE_TIME : -dt * 0.3)))
  if (trapProgress.value >= 1) {
    trapped.value = false; trapProgress.value = 0; trapImmuneUntil = performance.now() + 1600
    p.x = trapAnchorX - Math.sin(p.yaw) * 1.8; p.z = trapAnchorZ - Math.cos(p.yaw) * 1.8 // heave forward, clear of the snare
    toast(t('dream.dungeon.freed'))
  }
}

// ── HARPY RANGED ATTACK + enemy projectiles (floor 9). Harpies hover and loose
//    ultra-HF bio-arcane bolts at the player; a bolt that connects deals damage. ──
const HARPY_RANGE = 24, HARPY_COOLDOWN = 2.4, HARPY_BOLT_SPEED = 15
const harpyTimers = new Map<string, number>()
interface EnemyBolt { vfx: HarpyBolt; x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number }
const enemyBolts: EnemyBolt[] = []
const spawnHarpyBolt = (fx: number, fy: number, fz: number, tx: number, ty: number, tz: number): void => {
  if (!world) return
  const dx = tx - fx, dy = ty - fy, dz = tz - fz, d = Math.hypot(dx, dy, dz) || 1
  const vfx = createHarpyBolt()
  vfx.mesh.position.set(fx, fy, fz)
  world.group.add(vfx.mesh)
  enemyBolts.push({ vfx, x: fx, y: fy, z: fz, vx: dx / d * HARPY_BOLT_SPEED, vy: dy / d * HARPY_BOLT_SPEED, vz: dz / d * HARPY_BOLT_SPEED, life: 3.5 })
}
const removeEnemyBolt = (i: number): void => { const b = enemyBolts[i]; if (!b || !world) return; world.group.remove(b.vfx.mesh); b.vfx.dispose(); enemyBolts.splice(i, 1) }
const _boltDir = new THREE.Vector3()
const updateEnemyBolts = (dt: number): void => {
  if (!engine) return
  const p = engine.player
  for (let i = enemyBolts.length - 1; i >= 0; i--) {
    const b = enemyBolts[i]!
    b.life -= dt
    if (b.life <= 0) { removeEnemyBolt(i); continue }
    b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt
    b.vfx.mesh.position.set(b.x, b.y, b.z)
    b.vfx.update(dt, _boltDir.set(b.vx, b.vy, b.vz).normalize())
    if (b.y <= 0.12) { removeEnemyBolt(i); continue } // splashed into the mire
    const hx = p.x - b.x, hy = (p.y + 1.2) - b.y, hz = p.z - b.z
    if (hx * hx + hy * hy + hz * hz < 0.85) {
      if (!godMode) combat?.damagePlayer(MONSTER.harpy.dmg, MONSTER.harpy.dmgType)
      playSound('clash-1', 0.05, 1.5)
      removeEnemyBolt(i)
    }
  }
}
const tickHarpies = (dt: number): void => {
  if (!engine || !world) return
  const p = engine.player
  for (const id of monsterIds) {
    if (monsterKind.get(id) !== 'harpy') continue
    const tg = getTarget(id), agent = monsterAgents.get(id)
    if (!tg || tg.state !== 'alive' || !agent) continue
    const dx = p.x - agent.x, dz = p.z - agent.z, dist = Math.hypot(dx, dz)
    if (dist >= HARPY_RANGE) continue
    agent.yaw = Math.atan2(-dx, -dz) // fix the player in its sights
    let cd = harpyTimers.get(id)
    if (cd === undefined) cd = 1 + Math.random() * HARPY_COOLDOWN // stagger first shots
    cd -= dt
    if (cd <= 0 && dist > 3 && tg.state === 'alive') {
      cd = HARPY_COOLDOWN + Math.random() * 0.9
      agentSprites?.react(id, 'attack')
      spawnHarpyBolt(agent.x, 1.7, agent.z, p.x, p.y + 1.2, p.z)
      playSound('clash-2', 0.045, 1.5)
    }
    harpyTimers.set(id, cd)
  }
}

// ── DRAGONFLY RANGED ATTACK (floors 3/6). Retrofit from melee: it now hovers
//    at ~10 m and looses a toxic bolt instead of closing — chargeMonster
//    refuses it (see the 'dragonfly' bailout), so this runs unconditionally
//    alongside tickHarpies. Mirrors the harpy's own bolt-tracking exactly,
//    with its own array/vfx (dragonflyBoltMesh.ts's toxic palette). ──
const DRAGONFLY_RANGE = 11, DRAGONFLY_MIN = 4, DRAGONFLY_COOLDOWN = 2.0, DRAGONFLY_BOLT_SPEED = 13
const dragonflyTimers = new Map<string, number>()
interface DragonflyBoltState { vfx: DragonflyBolt; x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number }
const dragonflyBolts: DragonflyBoltState[] = []
const spawnDragonflyBolt = (fx: number, fy: number, fz: number, tx: number, ty: number, tz: number): void => {
  if (!world) return
  const dx = tx - fx, dy = ty - fy, dz = tz - fz, d = Math.hypot(dx, dy, dz) || 1
  const vfx = createDragonflyBolt()
  vfx.mesh.position.set(fx, fy, fz)
  world.group.add(vfx.mesh)
  dragonflyBolts.push({ vfx, x: fx, y: fy, z: fz, vx: dx / d * DRAGONFLY_BOLT_SPEED, vy: dy / d * DRAGONFLY_BOLT_SPEED, vz: dz / d * DRAGONFLY_BOLT_SPEED, life: 3 })
}
const removeDragonflyBolt = (i: number): void => { const b = dragonflyBolts[i]; if (!b || !world) return; world.group.remove(b.vfx.mesh); b.vfx.dispose(); dragonflyBolts.splice(i, 1) }
const _dragonflyBoltDir = new THREE.Vector3()
const updateDragonflyBolts = (dt: number): void => {
  if (!engine) return
  const p = engine.player
  for (let i = dragonflyBolts.length - 1; i >= 0; i--) {
    const b = dragonflyBolts[i]!
    b.life -= dt
    if (b.life <= 0) { removeDragonflyBolt(i); continue }
    b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt
    b.vfx.mesh.position.set(b.x, b.y, b.z)
    b.vfx.update(dt, _dragonflyBoltDir.set(b.vx, b.vy, b.vz).normalize())
    if (b.y <= 0.1) { removeDragonflyBolt(i); continue }
    const hx = p.x - b.x, hy = (p.y + 1.2) - b.y, hz = p.z - b.z
    if (hx * hx + hy * hy + hz * hz < 0.8) {
      if (!godMode) combat?.damagePlayer(MONSTER.dragonfly.dmg, MONSTER.dragonfly.dmgType)
      playSound('clash-1', 0.05, 1.4)
      removeDragonflyBolt(i)
    }
  }
}
const tickDragonflies = (dt: number): void => {
  if (!engine || !world) return
  const p = engine.player
  for (const id of monsterIds) {
    if (monsterKind.get(id) !== 'dragonfly') continue
    const tg = getTarget(id), agent = monsterAgents.get(id)
    if (!tg || tg.state !== 'alive' || !agent) continue
    const dx = p.x - agent.x, dz = p.z - agent.z, dist = Math.hypot(dx, dz)
    if (dist >= DRAGONFLY_RANGE) continue
    agent.yaw = Math.atan2(-dx, -dz)
    let cd = dragonflyTimers.get(id)
    if (cd === undefined) cd = 0.6 + Math.random() * DRAGONFLY_COOLDOWN
    cd -= dt
    if (cd <= 0 && dist > DRAGONFLY_MIN && tg.state === 'alive') {
      cd = DRAGONFLY_COOLDOWN + Math.random() * 0.7
      agentSprites?.react(id, 'attack')
      spawnDragonflyBolt(agent.x, 1.3, agent.z, p.x, p.y + 1.2, p.z)
      playSound('clash-2', 0.04, 1.7)
    }
    dragonflyTimers.set(id, cd)
  }
}

// ── ORC SHAMAN FIREBALL (floor 7). Stays at range and hurls the SAME
//    fireball spell VFX the player casts (buildSpellMesh/orientSpell), on a
//    straight, un-homing line — chargeMonster refuses it (see the
//    'orcShaman' bailout in chargeMonster), so this runs unconditionally. ──
const ORC_SHAMAN_RANGE = 16, ORC_SHAMAN_MIN = 5, ORC_SHAMAN_COOLDOWN = 3.0, ORC_SHAMAN_BOLT_SPEED = 12
const orcShamanTimers = new Map<string, number>()
interface FireballState { mesh: THREE.Object3D; x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number }
const orcShamanBolts: FireballState[] = []
const spawnOrcShamanFireball = (fx: number, fy: number, fz: number, tx: number, ty: number, tz: number): void => {
  if (!world) return
  const dx = tx - fx, dy = ty - fy, dz = tz - fz, d = Math.hypot(dx, dy, dz) || 1
  const mesh = buildSpellMesh('fireball')
  mesh.position.set(fx, fy, fz)
  world.group.add(mesh)
  orcShamanBolts.push({ mesh, x: fx, y: fy, z: fz, vx: dx / d * ORC_SHAMAN_BOLT_SPEED, vy: dy / d * ORC_SHAMAN_BOLT_SPEED, vz: dz / d * ORC_SHAMAN_BOLT_SPEED, life: 4 })
}
const removeOrcShamanFireball = (i: number): void => {
  const b = orcShamanBolts[i]
  if (!b || !world) return
  world.group.remove(b.mesh)
  b.mesh.traverse((o) => { const m = o as THREE.Mesh; if (m.geometry) m.geometry.dispose() })
  orcShamanBolts.splice(i, 1)
}
const updateOrcShamanFireballs = (dt: number): void => {
  if (!engine) return
  const p = engine.player
  for (let i = orcShamanBolts.length - 1; i >= 0; i--) {
    const b = orcShamanBolts[i]!
    b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt
    b.mesh.position.set(b.x, b.y, b.z)
    orientSpell(b.mesh, b.vx, b.vy, b.vz, dt)
    b.life -= dt
    if (b.life <= 0 || b.y <= 0.1) { removeOrcShamanFireball(i); continue }
    const hx = p.x - b.x, hy = (p.y + 1.2) - b.y, hz = p.z - b.z
    if (hx * hx + hy * hy + hz * hz < 0.9) {
      if (!godMode) combat?.damagePlayer(MONSTER.orcShaman.dmg, MONSTER.orcShaman.dmgType)
      playSound('clash-3', 0.06, 1.3)
      removeOrcShamanFireball(i)
    }
  }
}
const tickOrcShamans = (dt: number): void => {
  if (!engine || !world) return
  const p = engine.player
  for (const id of monsterIds) {
    if (monsterKind.get(id) !== 'orcShaman') continue
    const tg = getTarget(id), agent = monsterAgents.get(id)
    if (!tg || tg.state !== 'alive' || !agent) continue
    const dx = p.x - agent.x, dz = p.z - agent.z, dist = Math.hypot(dx, dz)
    if (dist >= ORC_SHAMAN_RANGE) continue
    agent.yaw = Math.atan2(-dx, -dz)
    let cd = orcShamanTimers.get(id)
    if (cd === undefined) cd = 1 + Math.random() * ORC_SHAMAN_COOLDOWN
    cd -= dt
    if (cd <= 0 && dist > ORC_SHAMAN_MIN && tg.state === 'alive') {
      cd = ORC_SHAMAN_COOLDOWN + Math.random() * 1.0
      agentSprites?.react(id, 'attack')
      spawnOrcShamanFireball(agent.x, 1.6, agent.z, p.x, p.y + 1.2, p.z)
      playSound('clash-3', 0.05, 0.9)
    }
    orcShamanTimers.set(id, cd)
  }
}

// ── GASBAG FUNGUS spore cloud (floor 11). A rooted turret that never moves or
//    melee-charges (see the 'gasbagFungus' bailout in chargeMonster) — it just
//    turns to face the player and lobs a bioluminescent spore cloud on a
//    cooldown, exactly mirroring the dragonfly's bolt-tracking rig with its
//    own VFX (sporeCloudMesh.ts's teal/violet palette). ──
const GASBAG_RANGE = 13, GASBAG_MIN = 3, GASBAG_COOLDOWN = 2.6, GASBAG_CLOUD_SPEED = 10
const gasbagTimers = new Map<string, number>()
interface SporeCloudState { vfx: SporeCloud; x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number }
const sporeClouds: SporeCloudState[] = []
const spawnSporeCloud = (fx: number, fy: number, fz: number, tx: number, ty: number, tz: number): void => {
  if (!world) return
  const dx = tx - fx, dy = ty - fy, dz = tz - fz, d = Math.hypot(dx, dy, dz) || 1
  const vfx = createSporeCloud()
  vfx.mesh.position.set(fx, fy, fz)
  world.group.add(vfx.mesh)
  sporeClouds.push({ vfx, x: fx, y: fy, z: fz, vx: dx / d * GASBAG_CLOUD_SPEED, vy: dy / d * GASBAG_CLOUD_SPEED, vz: dz / d * GASBAG_CLOUD_SPEED, life: 4 })
}
const removeSporeCloud = (i: number): void => { const b = sporeClouds[i]; if (!b || !world) return; world.group.remove(b.vfx.mesh); b.vfx.dispose(); sporeClouds.splice(i, 1) }
const _sporeCloudDir = new THREE.Vector3()
const updateSporeClouds = (dt: number): void => {
  if (!engine) return
  const p = engine.player
  for (let i = sporeClouds.length - 1; i >= 0; i--) {
    const b = sporeClouds[i]!
    b.life -= dt
    if (b.life <= 0) { removeSporeCloud(i); continue }
    b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt
    b.vfx.mesh.position.set(b.x, b.y, b.z)
    b.vfx.update(dt, _sporeCloudDir.set(b.vx, b.vy, b.vz).normalize())
    if (b.y <= 0.1) { removeSporeCloud(i); continue }
    const hx = p.x - b.x, hy = (p.y + 1.2) - b.y, hz = p.z - b.z
    if (hx * hx + hy * hy + hz * hz < 0.85) {
      if (!godMode) combat?.damagePlayer(MONSTER.gasbagFungus.dmg, MONSTER.gasbagFungus.dmgType)
      playSound('clash-2', 0.05, 0.75)
      removeSporeCloud(i)
    }
  }
}
const tickGasbagFungus = (dt: number): void => {
  if (!engine || !world) return
  const p = engine.player
  for (const id of monsterIds) {
    if (monsterKind.get(id) !== 'gasbagFungus') continue
    const tg = getTarget(id), agent = monsterAgents.get(id)
    if (!tg || tg.state !== 'alive' || !agent) continue
    const dx = p.x - agent.x, dz = p.z - agent.z, dist = Math.hypot(dx, dz)
    if (dist >= GASBAG_RANGE) continue
    agent.yaw = Math.atan2(-dx, -dz)
    let cd = gasbagTimers.get(id)
    if (cd === undefined) cd = 1 + Math.random() * GASBAG_COOLDOWN
    cd -= dt
    if (cd <= 0 && dist > GASBAG_MIN && tg.state === 'alive') {
      cd = GASBAG_COOLDOWN + Math.random() * 0.8
      agentSprites?.react(id, 'attack')
      spawnSporeCloud(agent.x, 1.4, agent.z, p.x, p.y + 1.2, p.z)
      playSound('clash-2', 0.05, 0.7)
    }
    gasbagTimers.set(id, cd)
  }
}

// ═══ FLOOR 10 — THE CYCLOPS ARENA ════════════════════════════════════════════
// The boss runs a bespoke FSM instead of the fight manager:
//   • CLUB SLAM (melee): when the player closes in, the tree club rears back
//     over ~0.85 s (a pulsing red ground ring marks the blast radius), then
//     whips down — an AOE shockwave that punishes standing at his feet.
//   • BOULDER TOSS (ranged): out of club reach he hoists a boulder overhead
//     (unmissable if you are looking at him: it grows in his raised hand with a
//     hot glow) for 1.2 s, then hurls it at your PREDICTED position; a closing
//     iris ring marks the impact point, so watching the ground saves you too.
//   • THROW RAGE: kiting him from afar stokes a rage meter — wind-ups shrink
//     (1.2 s → 0.6 s), the pause between throws collapses (→ 0.5 s) and the
//     movement prediction sharpens until dodge-on-reaction stops working. His
//     eye burns hotter red as the rage builds — the tell to close back in.
//   • WEAK POINTS (undocumented — for the player to discover): projectiles to
//     the HEAD hit hard; the EYE band, struck from the FRONT, hits massively
//     and staggers him. Bow/crossbow are the tools for the job.
// Entering the arena drops the two portcullis gates (no fleeing); killing him
// grinds the sealed north door open to the 11th-floor portal room.
const isF10 = !isChallenge && floor === 10
const CY_ID = 'boss'
const CY = {
  MELEE: 8.2, // club reach — inside this he slams (a 9 m giant swings FAR)
  SLAM_R: 6.0, SLAM_REACH: 4.2, SLAM_WIND: 0.85, SLAM_DUR: 0.55, SLAM_DMG_F: 1.0,
  THROW_MIN: 9, // won't hurl boulders at point blank
  RAGE_DIST: 13, RAGE_UP: 1 / 11, RAGE_DOWN: 1 / 3.5, // seconds to build / shed rage
  WIND_MAX: 1.2, WIND_MIN: 0.6, DOWN_MAX: 2.1, DOWN_MIN: 0.5, // throw wind-up / downtime
  BOULDER_SPEED: 15.5, BOULDER_R: 3.6, BOULDER_DMG_F: 0.82, GRAV: 13,
  WALK: 3.0, // heavy stride — slower than the player, so range is a choice
  EYE_MULT: 5, HEAD_MULT: 2.5, // arrow/bolt weak-point multipliers
  EYE_SPELL_MULT: 2, HEAD_SPELL_MULT: 1.5, // magic finds less purchase
  STAGGER_DUR: 1.25, STAGGER_CD: 6, // an eye crit reels him, on a cooldown
  LEAP_DUR: 1.35, LEAP_APEX: 8.5 // the entrance vault over the east wall
}
let cyRig: CyclopsRig | null = null
let cyFx: CyclopsFx | null = null
let cyMode: CyclopsMode = 'idle'
let cyT = 0, cyDur = 0, cyRage = 0, cyCooldown = 1.2, cyStaggerCd = 0
let cySlamHit = false
let cyStepAcc = 0
let cyPvx = 0, cyPvz = 0, cyLastPx = 0, cyLastPz = 0 // smoothed player velocity (throw lead)
let cyAimX = 0, cyAimZ = 0
interface CyBoulder { mesh: THREE.Object3D; x: number; y: number; z: number; vx: number; vy: number; vz: number }
const cyBoulders: CyBoulder[] = []
const cySpent: THREE.Object3D[] = [] // thrown boulders litter the arena floor
let cyGatesDown = false
let cyGateAnim = 0 // 0 = raised … 1 = slammed down
let cyDoorOpen = false
let cyDoorAnim = 0
/** Seconds of return fire left after being hit from OUTSIDE the arena — the
 *  anti-cheese for sniping him through the entry gaps without stepping in. */
let cyProvoked = 0
// "BOSS ENCOUNTERED" banner: holds 2 s, then the leave transition fades 0.5 s
const bossBanner = ref(false)
let bossBannerTimer: number | undefined
/** Out-of-combat regen — breaking contact lets the giant shrug wounds off, so
 *  poke-and-hide from beyond the gates can never whittle him down. */
const CY_REGEN = 30
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t

/** Boss death → raise the gates, sink the sealed door, open the portal room. */
const openCyclopsArena = (): void => {
  if (!world || cyDoorOpen) return
  cyDoorOpen = true
  const drop = (c: { x0: number; z0: number; x1: number; z1: number }): void => {
    const i = world!.colliders.indexOf(c)
    if (i >= 0) world!.colliders.splice(i, 1)
  }
  drop(CYCLOPS_F10.door.collider)
  for (const g of CYCLOPS_F10.gates) drop(g.collider)
  toast(t('dream.dungeon.bossDoorOpen'))
  playSound('stone-cut', 0.07, 0.4)
  cyFx?.dust(CYCLOPS_F10.door.x, CYCLOPS_F10.door.z + 1, 2.5, 10)
}

/** Gate/door drama: the portcullis drop when the fight starts, the slow raise
 *  + door-sink once the boss is down. */
const tickCyclopsArena = (dt: number): void => {
  if (!isF10 || !world || !engine) return
  const tg = getTarget(CY_ID)
  // the boss does NOT exist until the trap springs: walking into the arena
  // drops the gates, and only THEN does he spawn in his lair beyond the east
  // wall and VAULT it into the arena — growl, "Boss encountered", impact.
  if (!cyGatesDown && !tg) {
    const p = engine.player, a = CYCLOPS_F10.arenaTrigger
    if (p.x > a.x0 && p.x < a.x1 && p.z > a.z0 && p.z < a.z1) {
      cyGatesDown = true
      for (const g of CYCLOPS_F10.gates) world.colliders.push(g.collider)
      toast(t('dream.dungeon.gatesFall'))
      spawnOneMonster({ id: CY_ID, kind: 'cyclops', x: CYCLOPS_F10.lair.x, z: CYCLOPS_F10.lair.z })
      cyMode = 'leap'; cyT = 0; cyDur = CY.LEAP_DUR
      // the gruel growl of something ENORMOUS taking a run-up
      playSvm('SVM_MONSTER_AGGRO', { x: CYCLOPS_F10.lair.x, z: CYCLOPS_F10.lair.z })
      playSound('clash-2', 0.09, 0.3)
      bossBanner.value = true
      if (bossBannerTimer) clearTimeout(bossBannerTimer)
      bossBannerTimer = window.setTimeout(() => { bossBanner.value = false }, 2000)
    }
  }
  // gates: crash down fast (heavy iron), rise slowly once the boss is slain
  const gTarget = cyGatesDown && tg?.state !== 'dead' ? 1 : 0
  if (cyGateAnim !== gTarget) {
    const prev = cyGateAnim
    cyGateAnim = gTarget > prev
      ? Math.min(1, prev + dt * 3.4) // ~0.3 s free-fall
      : Math.max(0, prev - dt * 0.3) // a slow ~3 s winch back up
    for (const g of CYCLOPS_F10.gates) {
      const mesh = world.props.get(g.prop)
      if (mesh) mesh.position.y = CYCLOPS_F10.gateRaisedY * (1 - cyGateAnim)
    }
    if (prev < 1 && cyGateAnim >= 1) { // the slam lands — dust + a heavy clang
      for (const g of CYCLOPS_F10.gates) cyFx?.dust(g.x, g.z, 1.6, 6)
      playSound('clash-3', 0.09, 0.35)
    }
  }
  // the sealed door sinks into the ground over ~2.2 s
  if (cyDoorOpen && cyDoorAnim < 1) {
    cyDoorAnim = Math.min(1, cyDoorAnim + dt / 2.2)
    const door = world.props.get(CYCLOPS_F10.door.prop)
    const e = cyDoorAnim * cyDoorAnim * (3 - 2 * cyDoorAnim)
    if (door) door.position.y = -5.4 * e
    if (cyDoorAnim < 1 && Math.floor((cyDoorAnim - dt / 2.2) * 6) !== Math.floor(cyDoorAnim * 6)) {
      playSound('stone-cut', 0.04, 0.3 + cyDoorAnim * 0.2) // grinding stone
      cyFx?.dust(CYCLOPS_F10.door.x, CYCLOPS_F10.door.z + 0.8, 1.2, 3)
    }
  }
}

/** Hurl the hoisted boulder at (tx,tz) on a ballistic arc. */
const cyThrowBoulder = (tx: number, tz: number): void => {
  if (!world || !cyRig) return
  const from = new THREE.Vector3()
  cyRig.boulderWorldPos(from)
  const mesh = buildBoulder(1.15, 23 + cyBoulders.length) // giant-sized — matches the ×2 hoisted rock
  mesh.position.copy(from)
  world.group.add(mesh)
  const dx = tx - from.x, dz = tz - from.z
  const dist = Math.hypot(dx, dz)
  const T = Math.min(1.7, Math.max(0.55, dist / CY.BOULDER_SPEED))
  cyBoulders.push({
    mesh, x: from.x, y: from.y, z: from.z,
    vx: dx / T, vz: dz / T,
    vy: (0.4 - from.y) / T + 0.5 * CY.GRAV * T // land at ground level at t=T
  })
  playSound('clash-2', 0.07, 0.45) // the heave
}

const updateCyBoulders = (dt: number): void => {
  if (!engine || !world) return
  const p = engine.player
  for (let i = cyBoulders.length - 1; i >= 0; i--) {
    const b = cyBoulders[i]!
    b.vy -= CY.GRAV * dt
    b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt
    b.mesh.position.set(b.x, b.y, b.z)
    b.mesh.rotation.x += dt * 5
    b.mesh.rotation.z += dt * 3.2
    // direct hit on the way down still counts (standing tall in the arc)
    const direct = Math.hypot(p.x - b.x, (p.y + 1.2) - b.y, p.z - b.z) < 1.45
    if (b.y <= 0.75 || direct) {
      // IMPACT — shockwave + dust + shards; splash damage around the crater
      cyFx?.shockwave(b.x, b.z, CY.BOULDER_R, 0xd8b890)
      cyFx?.dust(b.x, b.z, CY.BOULDER_R * 0.8, 9)
      cyFx?.shards(b.x, 0.5, b.z, 10)
      cyFx?.flash(b.x, 0.8, b.z, 0xffc890, 2.2)
      playSound('clash-3', 0.08, 0.5)
      if (!godMode && (direct || Math.hypot(p.x - b.x, p.z - b.z) < CY.BOULDER_R)) {
        combat?.damagePlayer(Math.round(MONSTER.cyclops.dmg * CY.BOULDER_DMG_F), MONSTER.cyclops.dmgType)
      }
      // the spent boulder stays where it fell — the arena fills with them
      b.mesh.position.y = 0.6
      b.mesh.scale.set(1, 0.72, 1)
      cySpent.push(b.mesh)
      if (cySpent.length > 14) { const old = cySpent.shift()!; world.group.remove(old); (old as THREE.Mesh).geometry?.dispose() }
      cyBoulders.splice(i, 1)
    }
  }
}

/** The boss brain — mode timers, rage, movement, attack triggers. */
const tickCyclops = (dt: number): void => {
  if (!isF10 || !engine || !cyRig) return
  const tg = getTarget(CY_ID)
  const agent = monsterAgents.get(CY_ID)
  if (!tg || !agent) return
  if (tg.state !== 'alive') {
    cyRig.setPose('dead', 1, 0, dt)
    cyRig.hideAim()
    cyRig.place(agent.x, agent.z, agent.yaw)
    return
  }
  const p = engine.player
  // smoothed player velocity — feeds the boulder's movement prediction
  const ivx = (p.x - cyLastPx) / Math.max(dt, 1e-4), ivz = (p.z - cyLastPz) / Math.max(dt, 1e-4)
  const bl = Math.min(1, dt * 5)
  cyPvx += (ivx - cyPvx) * bl; cyPvz += (ivz - cyPvz) * bl
  cyLastPx = p.x; cyLastPz = p.z
  const dx = p.x - agent.x, dz = p.z - agent.z, dist = Math.hypot(dx, dz)
  // the fight starts when the GATES fall (player stepped into the arena) — he
  // never opens up through walls at someone merely walking past outside. Taking
  // a hit from outside provokes ~10 s of return fire instead; and while wholly
  // out of combat he REGENERATES, so gate-sniping can't out-trade him.
  cyProvoked = Math.max(0, cyProvoked - dt)
  const engaged = cyGatesDown || cyProvoked > 0
  if (!engaged && tg.hp < tg.hpMax) tg.hp = Math.min(tg.hpMax, tg.hp + CY_REGEN * dt)
  cyStaggerCd = Math.max(0, cyStaggerCd - dt)
  // RAGE — kiting from afar stokes it; closing in (or landing an eye crit) sheds it
  if (engaged && dist > CY.RAGE_DIST && cyMode !== 'stagger') cyRage = Math.min(1, cyRage + dt * CY.RAGE_UP)
  else cyRage = Math.max(0, cyRage - dt * CY.RAGE_DOWN)
  // face the player through everything except the slam follow-through
  if (engaged && cyMode !== 'clubSlam') agent.yaw = Math.atan2(-dx, -dz)
  cyT += dt
  let walking = false
  switch (cyMode) {
    case 'leap': {
      // the ENTRANCE VAULT: lair → landing on a high parabolic arc over the
      // east wall, eye blazing, club reared — ends in a ground-shaking impact
      const p = Math.min(1, cyT / cyDur)
      agent.x = CYCLOPS_F10.lair.x + (CYCLOPS_F10.landing.x - CYCLOPS_F10.lair.x) * p
      agent.z = CYCLOPS_F10.lair.z + (CYCLOPS_F10.landing.z - CYCLOPS_F10.lair.z) * p
      agent.airY = CY.LEAP_APEX * 4 * p * (1 - p)
      agent.setAnim('walk')
      agent.animPhase += dt * 2.5
      if (cyT >= cyDur) {
        agent.airY = 0
        cyFx?.shockwave(agent.x, agent.z, 7, 0xffd0a0)
        cyFx?.shockwave(agent.x, agent.z, 4, 0xff8850, 0.4)
        cyFx?.dust(agent.x, agent.z, 5, 16)
        cyFx?.shards(agent.x, 0.6, agent.z, 12)
        cyFx?.flash(agent.x, 1.2, agent.z, 0xffc890, 3)
        playSound('clash-3', 0.12, 0.3) // the landfall
        cyMode = 'idle'; cyT = 0; cyCooldown = 0.9
      }
      break
    }
    case 'idle': {
      if (!engaged) { agent.setAnim('idle'); break }
      cyCooldown -= dt
      // lumber toward the player when he's in the awkward middle band
      if (dist > CY.MELEE * 0.8 && dist < CY.RAGE_DIST + 1.5) {
        const d = dist || 1
        agent.x += (dx / d) * CY.WALK * dt
        agent.z += (dz / d) * CY.WALK * dt
        // never through the arena walls once the fight is on
        if (cyGatesDown) {
          agent.x = Math.max(-12.6, Math.min(12.6, agent.x))
          agent.z = Math.max(-70.6, Math.min(-49.4, agent.z))
        }
        agent.setAnim('walk')
        agent.animPhase += dt * 3.6
        walking = true
        cyStepAcc += dt
        if (cyStepAcc > 0.52) { // ground-shaking footfalls
          cyStepAcc = 0
          playSound('clash-3', 0.03, 0.3)
          cyFx?.dust(agent.x, agent.z, 0.7, 2)
        }
      } else agent.setAnim('idle')
      if (cyCooldown <= 0) {
        if (dist <= CY.MELEE) {
          cyMode = 'clubWind'; cyT = 0; cyDur = CY.SLAM_WIND; cySlamHit = false
          playSound('clash-2', 0.06, 0.42) // a guttural heave
        } else if (dist >= CY.THROW_MIN) {
          cyMode = 'throwWind'; cyT = 0
          cyDur = lerp(CY.WIND_MAX, CY.WIND_MIN, cyRage)
          playSound('stone-cut', 0.05, 0.5) // wrenching the boulder up
        }
      }
      break
    }
    case 'clubWind': {
      if (cyT >= cyDur) { cyMode = 'clubSlam'; cyT = 0; cyDur = CY.SLAM_DUR }
      break
    }
    case 'clubSlam': {
      // the strike lands early in the down-whip, not on the key-frame change
      if (!cySlamHit && cyT >= 0.14) {
        cySlamHit = true
        const fx = -Math.sin(agent.yaw), fz = -Math.cos(agent.yaw)
        const ix = agent.x + fx * CY.SLAM_REACH, iz = agent.z + fz * CY.SLAM_REACH
        cyFx?.shockwave(ix, iz, CY.SLAM_R, 0xffd0a0)
        cyFx?.shockwave(ix, iz, CY.SLAM_R * 0.55, 0xff8850, 0.4)
        cyFx?.dust(ix, iz, CY.SLAM_R * 0.8, 12)
        cyFx?.shards(ix, 0.4, iz, 8)
        playSound('clash-3', 0.1, 0.4)
        if (!godMode && Math.hypot(p.x - ix, p.z - iz) < CY.SLAM_R) {
          combat?.damagePlayer(Math.round(MONSTER.cyclops.dmg * CY.SLAM_DMG_F), MONSTER.cyclops.dmgType)
        }
      }
      if (cyT >= cyDur) { cyMode = 'idle'; cyT = 0; cyCooldown = 1.0 }
      break
    }
    case 'throwWind': {
      // live-updating predicted impact point; prediction sharpens with the rage
      const lead = 0.25 + 0.75 * cyRage
      const T = Math.min(1.7, Math.max(0.55, dist / CY.BOULDER_SPEED))
      cyAimX = p.x + cyPvx * T * lead
      cyAimZ = p.z + cyPvz * T * lead
      cyRig.aimAt(cyAimX, cyAimZ, CY.BOULDER_R, Math.min(1, cyT / cyDur))
      if (cyT >= cyDur) {
        cyThrowBoulder(cyAimX, cyAimZ)
        cyRig.hideAim()
        cyMode = 'throwRecover'; cyT = 0
        cyDur = lerp(CY.DOWN_MAX, CY.DOWN_MIN, cyRage)
      }
      break
    }
    case 'throwRecover': {
      if (cyT >= cyDur) { cyMode = 'idle'; cyT = 0; cyCooldown = 0.05 }
      break
    }
    case 'stagger': {
      if (cyT >= cyDur) { cyMode = 'idle'; cyT = 0; cyCooldown = 0.7 }
      break
    }
    default: break
  }
  // hand the frame to the rig (walk pose only while actually striding)
  const prog = cyDur > 0 ? Math.min(1, cyT / cyDur) : 0
  cyRig.setPose(walking && cyMode === 'idle' ? 'walk' : cyMode, prog, cyRage, dt)
  cyRig.place(agent.x, agent.z, agent.yaw, agent.airY)
  // keep the target + focus interactable riding on the agent (no fight manager
  // doing it for us)
  tg.x = agent.x; tg.z = agent.z
}

/** Projectile hit-test + WEAK-POINT resolution for the boss (arrows to the eye
 *  band from the front crit massively and stagger him). Returns true when the
 *  projectile connected (and was consumed). */
const cyclopsProjectileHit = (pr: { mesh: THREE.Object3D; payload: ProjectileSpawn['payload'] }, target: CombatTarget): boolean => {
  if (cyMode === 'leap') return false // mid-vault he sails clear of the arrows
  const pos = pr.mesh.position
  const hx = target.x - pos.x, hz = target.z - pos.z
  if (hx * hx + hz * hz > CYCLOPS_HIT_R * CYCLOPS_HIT_R) return false
  if (pos.y < 0.1 || pos.y > CYCLOPS_H + 0.25) return false
  const agent = monsterAgents.get(CY_ID)
  // which zone did it strike?
  let zone: 'body' | 'head' | 'eye' = pos.y >= CYCLOPS_HEAD_Y ? 'head' : 'body'
  if (zone === 'head' && pos.y >= CYCLOPS_EYE_Y0 && pos.y <= CYCLOPS_EYE_Y1 && agent) {
    // the eye is only exposed from the FRONT hemisphere
    const fx = -Math.sin(agent.yaw), fz = -Math.cos(agent.yaw)
    const d = Math.hypot(hx, hz) || 1
    if ((-hx / d) * fx + (-hz / d) * fz > 0.15) zone = 'eye'
  }
  const isArrow = pr.payload.type === 'arrow'
  let dmg = 0
  if (pr.payload.type === 'arrow') dmg = rangedDamage(effectiveStat('dexterity'), pr.payload.weaponDamage, resistOf(target, 'pierce')).damage
  else if (pr.payload.type === 'spell') { const sp = spellDef(pr.payload.spellId); if (sp) dmg = spellDamage(sp.damage, resistOf(target, 'magic')).damage }
  const mult = zone === 'eye' ? (isArrow ? CY.EYE_MULT : CY.EYE_SPELL_MULT) : zone === 'head' ? (isArrow ? CY.HEAD_MULT : CY.HEAD_SPELL_MULT) : 1
  dmg = Math.round(dmg * mult)
  cyProvoked = 10 // struck from anywhere → he answers, gates down or not
  const outcome = applyHit(target, dmg, false)
  reactTarget(target.id, outcome)
  if (zone === 'eye') {
    // the crit announces itself: white-hot eye flash + a reeling stagger
    cyRig?.flashEye()
    cyFx?.flash(pos.x, pos.y, pos.z, 0xffffff, 1.6, 0.35)
    toast(`✦✦ -${dmg}${outcome === 'dead' ? ' ✝' : ''}`)
    playSound('clash-1', 0.06, 1.8)
    if (outcome !== 'dead' && cyStaggerCd <= 0) {
      cyStaggerCd = CY.STAGGER_CD
      cyMode = 'stagger'; cyT = 0; cyDur = CY.STAGGER_DUR
      cyRig?.hideAim()
      cyRage = Math.max(0, cyRage - 0.35) // a spike to the eye cools the rage
      playSvm('SVM_MONSTER_AGGRO', { throttleMs: 800, x: target.x, z: target.z }) // a howl of pain
    }
  } else {
    toast(`${zone === 'head' ? '✦ ' : ''}-${dmg}${outcome === 'dead' ? ' ✝' : ''}`)
    playSound('clash-1', 0.03, zone === 'head' ? 1.4 : 1.1)
  }
  return true
}

const MOVE_CODES = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'])
/** ESC closes the top-most open panel instead of opening the settings menu over
 *  it. Mirrors `anyPanelOpen` minus showSettings (the toggle in onGameKey closes
 *  it), map/book (swallowed at the top of onGameKey) and dead (not a panel). */
const closeEscTopPanel = (): boolean => {
  if (showContainer.value) { showContainer.value = false; return true }
  if (showLockpick.value) { showLockpick.value = false; return true }
  if (showInventory.value) { showInventory.value = false; return true }
  if (showSheet.value) { showSheet.value = false; return true }
  if (showJournal.value) { showJournal.value = false; return true }
  return false
}
const onGameKey = (e: KeyboardEvent): void => {
  const tgt = e.target
  if (tgt instanceof HTMLElement && ['INPUT', 'TEXTAREA', 'SELECT'].includes(tgt.tagName)) return
  // a panel's own capture-phase Escape handler (inventory/container/lockpick)
  // already closed it this keypress — stopPropagation() can't stop OTHER window
  // listeners, so without this guard the same press would reopen settings on top
  if (e.code === 'Escape' && e.defaultPrevented) return
  // an open map/book reader swallows Escape and M — they close the overlay
  if (showMap.value || showBook.value) {
    if (e.code === 'Escape' || e.code === 'KeyM') { e.preventDefault(); showMap.value = false; showBook.value = false }
    return
  }
  // struggling out of a bog snare: every movement-key press (incl. auto-repeat) counts
  if (trapped.value && MOVE_CODES.has(e.code)) { lastStruggleAt = performance.now(); return }
  const action = actionForEvent(e)
  if (!action || action === 'camera' || action === 'sprint' || action === 'lookBack') return
  const exitLock = (v: boolean): void => { if (v && document.pointerLockElement) document.exitPointerLock() }
  e.preventDefault()
  switch (action) {
    case 'inventory': showInventory.value = !showInventory.value; exitLock(showInventory.value); break
    case 'character': showSheet.value = !showSheet.value; exitLock(showSheet.value); break
    case 'journal': showJournal.value = !showJournal.value; exitLock(showJournal.value); break
    case 'map': {
      // never stack the full-screen map on another menu: the character sheet,
      // settings, a chest, the lockpick minigame or the death screen block M;
      // the browsable inventory/journal hand off (close, then open the map).
      if (showSheet.value || showSettings.value || showContainer.value || showLockpick.value || dead.value) break
      openFloorMap() // openMapById hands off (closes) the inventory/journal on success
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
    case 'quickSave': quickSave(); toast(t('dream.save.saved')); break
    case 'quickLoad': toast(quickLoad() ? t('dream.save.loaded') : t('dream.save.none')); break
  }
}

const isLive = computed(() => !isGamePaused.value && !anyPanelOpen.value)
watch(isLive, (live) => { engine?.setPaused(!live); if (live) startGameplay(); else stopGameplay() })
watch(detailLevel, () => engine?.resize())
watch(keybinds, () => engine?.setCameraKeys(bindToken('camera'), bindToken('lookBack'), [bindToken('sprint')]), { deep: true })
// a Scroll of Return used here just re-centres us at the entrance
const offTravel = gameEvents.on('travel', ({ dest }) => { if (dest === 'dungeon' && engine && world) { engine.player.x = world.entrance.x; engine.player.z = world.entrance.z - 2; toast(t('dream.dungeon.returned')) } })
// using a map item in the inventory opens its overlay
const offSpellReadied = gameEvents.on('spell:readied', ({ spellId }) => flashSpellName(spellId))
const offMapOpen = gameEvents.on('map:open', ({ mapId }) => openMapById(mapId))
const offBookOpen = gameEvents.on('book:open', ({ bookId }) => openBook(bookId))
// a level-editor-placed chest in the dungeon opens the same container panel
const offChestOpen = gameEvents.on('chest:open', ({ id }) => {
  if (document.pointerLockElement) document.exitPointerLock()
  containerTarget.value = id
  showContainer.value = true
})

let torchPhase = 0

onMounted(() => {
  const canvas = canvasRef.value
  if (!canvas) return
  // Gothic-2 Xardas-tower theme, converted to a seamless quiet loop.
  startAmbientMusic('dungeon')
  engine = new DreamEngine(canvas, [], {
    onShardCollected: () => {},
    onNpcNear: () => {},
    onTick: (dt) => {
      tickLookHint(dt) // retire the "click to look" hint after the first 2 min of play
      updateProjectiles(dt)
      for (const a of fightManager.all()) { const tg = getTarget(a.targetId); if (tg && tg.state !== 'dead') { tg.x = a.agent.x; tg.z = a.agent.z } }
      tickFires(dt)
      tickPortals(dt)
      tickMonsterAggro(dt) // warn-then-charge before the fight manager takes over
      fightManager.tick(dt)
      tickLeash(dt) // break off + retreat home if dragged too far from spawn
      // stop monsters from piling onto the same spot (plane-overlap flicker)
      separateBodies([...monsterAgents.entries()].filter(([id]) => getTarget(id)?.state === 'alive').map(([id, agent]) => ({ body: agent, r: monsterKind.get(id) === 'cyclops' ? 1.8 : BIG_BEASTS.has(monsterKind.get(id)!) ? 0.9 : 0.55 })))
      // the player is NOT a separation body, so a dense mob can squeeze the front
      // monster onto the player/camera. After separation, push any monster that
      // ended too close back out along the player→monster ray — move the MONSTER,
      // never the player (so the fight manager's standoff stays the last word).
      {
        const px = engine!.player.x, pz = engine!.player.z, MIN_PD = 0.85
        for (const [id, agent] of monsterAgents) {
          if (getTarget(id)?.state !== 'alive') continue
          // the 2× cyclops needs a wider personal ring or the camera ends up
          // inside his shins (never during the vault — he must sail OVER you)
          const minPd = monsterKind.get(id) === 'cyclops' ? (cyMode === 'leap' ? 0 : 2.4) : MIN_PD
          if (minPd === 0) continue
          const dx = agent.x - px, dz = agent.z - pz, d = Math.hypot(dx, dz)
          if (d > 1e-4 && d < minPd) { agent.x = px + (dx / d) * minPd; agent.z = pz + (dz / d) * minPd }
        }
      }
      for (const f of fightManager.all()) { const tg = getTarget(f.targetId); if (tg && tg.state !== 'dead') { tg.x = f.agent.x; tg.z = f.agent.z } }
      // keep monster focus interactables on their agents
      for (const id of monsterIds) { const it = getInteractable(`mob-${id}`); const agent = monsterAgents.get(id); if (it && agent) { it.x = agent.x; it.z = agent.z } }
      agentSprites?.setCamera(engine!.player.x, engine!.player.z)
      agentSprites?.update(dt)
      thirdPersonView.value = engine!.isThirdPerson()
      const th = world?.theme
      if (th === 'cave' || th === 'crypt' || th === 'depths' || th === 'fungal' || th === 'volcano' || th === 'bloomhollow') {
        torchPhase += dt * 9
        world!.torches.forEach((fl, i) => { (fl.material as THREE.MeshBasicMaterial).opacity = 0.8 + 0.2 * Math.sin(torchPhase + i) })
      } else {
        setSkyTime(th === 'mountain' ? 0.55 : th === 'swamp' ? 0.7 : th === 'highlands' ? 0.5 : 0.12) // dusk in the peaks, gloomy murk over the mire, golden light on the highlands, day in the forest
      }
      tickLavaBurn(dt) // standing in a lava sea sears the player
      tickMoveScale() // bog wading slows, the sprint plant speeds — composed
      tickTraps(dt) // bog snares hold the player until they struggle free
      tickHarpies(dt) // harpies loose bio-arcane bolts at the player
      updateEnemyBolts(dt) // fly + collide enemy projectiles
      tickDragonflies(dt) // dragonflies loose toxic bolts from range
      updateDragonflyBolts(dt)
      tickOrcShamans(dt) // orc shamans hurl fireballs from range
      updateOrcShamanFireballs(dt)
      tickGasbagFungus(dt) // gasbag fungi lob spore clouds from range
      updateSporeClouds(dt)
      tickCage(dt) // floor 3: hostage cage door + rescue-on-approach
      tickCyclopsArena(dt) // floor 10: falling gates + the sealed boss door
      tickCyclops(dt) // floor 10: the boss FSM (club slam / boulder toss / rage)
      updateCyBoulders(dt) // hurled boulders in flight + their impacts
      cyFx?.update(dt) // shockwaves, dust, shards
      // fog of war: uncover the maze around the player + feed the live minimap.
      // Challenge instances are ephemeral (different layout) — don't fog them.
      if (!isChallenge) {
        const p = engine!.player
        revealFog(floor, p.x, p.z, FOG_REVEAL_RADIUS)
        miniPose.value = { x: p.x, z: p.z, yaw: p.yaw }
      }
    },
    onFocusChange,
    onFocusScreen,
    onAfterRender: projectEnemyBars
  }, () => (isChallenge ? buildChallenge(chType, chTier) : buildDungeonWorld(floor)))
  world = engine.getWorld() as DungeonWorld
  if (import.meta.env.DEV) validateWorld(`dungeon-f${floor}`, world.colliders)
  colliderOverlay = makeColliderOverlay(world.colliders)
  colliderOverlay.visible = showColliders.value
  world.group.add(colliderOverlay)
  if (!isChallenge) recordFloor(floor)
  agentSprites = new AgentSpriteSet(world.group, world.billboards)
  agentSprites.setSurfaces(world.surfaces ?? []) // NPCs stand on raised floors
  // arrive INSIDE the level, facing AWAY from the portal into the new area.
  // Labyrinths open to +X (a lit entry corridor is carved there); biome floors
  // open to −Z. Spawn a couple of metres in along the facing direction.
  const lab = theme === 'crypt' || theme === 'depths' || theme === 'fungal' || isChallenge
  engine.player.yaw = lab ? -Math.PI / 2 : 0
  engine.player.x = world.entrance.x + -Math.sin(engine.player.yaw) * 2.5
  engine.player.z = world.entrance.z + -Math.cos(engine.player.yaw) * 2.5
  combat = createPlayerCombat({
    engine: () => engine,
    playSound: (n, r, p) => playSound(n, r, p),
    spawnProjectile,
    findSpellTarget,
    onTargetReact: reactTarget,
    onFeedback: (key) => toast(t(`dream.combat.${key}`)),
    onOutcome: (outcome, damage, crit) => { if (outcome === 'hit' || outcome === 'ko' || outcome === 'dead') toast(`${crit ? '✦ ' : ''}-${damage}${outcome === 'dead' ? ' ✝' : outcome === 'ko' ? ' · KO' : ''}`) },
    onPlayerDeath
  })
  combatRef.value = combat
  engine.setEquippedMelee(!!equipped.value.melee) // seed the hip sheath for the loaded loadout
  if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).__dreamQA = { give: (id: string, n = 1) => addItem(id, n) }
  if (isF10) {
    // the sealed boss door blocks the portal room until the cyclops falls
    world.colliders.push(CYCLOPS_F10.door.collider)
    cyRig = new CyclopsRig(world.group)
    cyFx = new CyclopsFx(world.group)
  }
  spawnMonsters(world)
  setupContentEntities(world)
  if (hasBanditCamp) { DIA_HOSTAGE.forEach(registerDialogue); setupBanditCamp(world) }
  // picked spots stay gone (and regrow on schedule) across reloads, see forageState.ts
  const foragePrefix = isChallenge ? `ch-${chType}-${chTier}` : `d${floor}`
  world.forage.forEach((f, i) => {
    const id = `${foragePrefix}-forage-${i}`
    if (!isForageAvailable(id)) return
    spawnForage(engine!, id, f.kind, f.x, f.z, {
      label: () => t(`dream.items.${itemDef(forageItemId(f.kind))?.nameKey ?? ''}`),
      prompt: () => `[E] ${t('dream.actions.pickUp')}`
    })
  })
  setupVeins(world)
  setupTrees(world) // choppable woodland-floor trees (lumber axe → wood stems)
  engine.setPaused(!isLive.value)
  engine.start()
  engine.setCameraKeys(bindToken('camera'), bindToken('lookBack'), [bindToken('sprint')])
  ;(window as unknown as Record<string, unknown>).__dreamEngine = engine
  ;(window as unknown as Record<string, unknown>).__dungeon = {
    monsters: () => allTargets().map((tg) => ({ id: tg.id, hp: tg.hp, state: tg.state, x: Math.round(tg.x), z: Math.round(tg.z) })),
    combat: () => combatRef.value,
    playerHp: () => playerStats.value.hp,
    fighters: () => fightManager.all().map((f) => ({ id: f.targetId, active: f.active, x: Math.round(f.agent.x), z: Math.round(f.agent.z) })),
    give: (id: string, n = 1) => addItem(id, n),
    equip: (id: string) => equipItem(id),
    learn: (skill: 'skinning' | 'hornCutting', v = 1) => setSkill(skill, v),
    previewLoot: (id: string) => rollCorpseLoot(id),
    // leash-test debug hooks
    aggro: () => [...monAggro.entries()].map(([id, a]) => ({ id, state: a.state, sx: Math.round(a.sx), sz: Math.round(a.sz), fleeTimer: +a.fleeTimer.toFixed(2) })),
    moveAgent: (id: string, x: number, z: number) => { const ag = monsterAgents.get(id); if (ag) { ag.x = x; ag.z = z } },
    forceCharge: (id: string) => chargeMonster(id),
    hurt: (id: string, n: number) => { const tg = getTarget(id); if (tg) tg.hp = Math.max(1, tg.hp - n) },
    kill: (id: string) => { const tg = getTarget(id); if (tg && tg.state === 'alive') applyHit(tg, tg.hp + 999, false) },
    heal: () => { playerStats.value.hp = effectiveStat('hpMax') },
    god: (on = true) => { godMode = on },
    // ── floor-10 boss QA hooks (headless fight verification) ──
    cy: () => ({ mode: cyMode, t: +cyT.toFixed(2), dur: +cyDur.toFixed(2), rage: +cyRage.toFixed(2), gates: cyGatesDown, gateAnim: +cyGateAnim.toFixed(2), door: cyDoorOpen, boulders: cyBoulders.length, spent: cySpent.length }),
    // fire a test arrow into the boss at height y (weak-point zone check)
    cyShoot: (y = 3.7, weaponDamage = 30) => {
      const tg = getTarget(CY_ID)
      if (!tg || !engine) return null
      const dx = engine.player.x - tg.x, dz = engine.player.z - tg.z, d = Math.hypot(dx, dz) || 1
      const fake = { mesh: { position: new THREE.Vector3(tg.x + (dx / d) * 0.6, y, tg.z + (dz / d) * 0.6) }, payload: { type: 'arrow' as const, weaponDamage } }
      const before = tg.hp
      const hit = cyclopsProjectileHit(fake as unknown as { mesh: THREE.Object3D; payload: ProjectileSpawn['payload'] }, tg)
      return { hit, dmg: Math.round(before - tg.hp), hp: Math.round(tg.hp) }
    }
  }
  startGameplay()
  cheatDispose = installCheatListener((on) => toast(on ? 'Cheat mode ON — focus shows object names' : 'Cheat mode OFF'))
  document.addEventListener('pointerlockchange', onPointerLockChange)
  window.addEventListener('keydown', onGameKey, { capture: true })

  // per-world STARTUP hook — scripted spawns / events for this floor (or trial)
  runWorldStartup(isChallenge ? 'challenge' : 'dungeon', {
    variant: isChallenge ? `${chType}-${chTier}` : floor,
    playerLevel: playerStats.value.level,
    deepestFloor: deepestFloor.value,
    clockHour: clockHour.value,
    spawnMonster: startupSpawnMonster,
    spawnPoint: { x: world.entrance.x, z: world.entrance.z },
    spawnAhead: (dist) => ({ x: engine!.player.x - Math.sin(engine!.player.yaw) * dist, z: engine!.player.z - Math.cos(engine!.player.yaw) * dist }),
    engine,
    world,
    toast
  })
  endWorldTransition() // clear the between-worlds loading cover — this floor is built
})

onUnmounted(() => {
  flushFog() // persist any freshly-uncovered fog before leaving the floor
  stopGameplay()
  stopAmbientMusic()
  clearBuffs() // a timed buff must not survive the scene that granted it
  cheatDispose?.()
  clearSvm()
  offTravel()
  offSpellReadied()
  offMapOpen()
  offBookOpen()
  offChestOpen()
  if (readiedTimer) clearTimeout(readiedTimer)
  if (drawTimer) clearTimeout(drawTimer)
  if (bossBannerTimer) clearTimeout(bossBannerTimer)
  if (vmSwingTimer) clearTimeout(vmSwingTimer)
  if (pickStowTimer) clearTimeout(pickStowTimer)
  if (pickHitTimer) clearTimeout(pickHitTimer)
  if (pickCooldownTimer) clearTimeout(pickCooldownTimer)
  if (axeStowTimer) clearTimeout(axeStowTimer)
  if (axeHitTimer) clearTimeout(axeHitTimer)
  if (axeCooldownTimer) clearTimeout(axeCooldownTimer)
  document.removeEventListener('pointerlockchange', onPointerLockChange)
  window.removeEventListener('keydown', onGameKey, { capture: true })
  if (document.pointerLockElement) document.exitPointerLock()
  combat?.dispose()
  fightManager.clear()
  clearFires()
  clearPortals()
  agentSprites?.dispose()
  clearInteractables()
  clearTargets()
  clearDialogues() // drop the hostage DIA registration (floor 3)
  for (let i = projectiles.length - 1; i >= 0; i--) removeProjectile(i)
  for (let i = enemyBolts.length - 1; i >= 0; i--) enemyBolts[i]!.vfx.dispose()
  enemyBolts.length = 0
  harpyTimers.clear()
  for (let i = dragonflyBolts.length - 1; i >= 0; i--) dragonflyBolts[i]!.vfx.dispose()
  dragonflyBolts.length = 0
  dragonflyTimers.clear()
  for (let i = orcShamanBolts.length - 1; i >= 0; i--) { const m = orcShamanBolts[i]!.mesh; m.traverse((o) => { const mm = o as THREE.Mesh; if (mm.geometry) mm.geometry.dispose() }) }
  orcShamanBolts.length = 0
  orcShamanTimers.clear()
  cyRig?.dispose()
  cyFx?.dispose()
  cyRig = null
  cyFx = null
  for (const b of cyBoulders) { (b.mesh as THREE.Mesh).geometry?.dispose() }
  for (const m of cySpent) { (m as THREE.Mesh).geometry?.dispose() }
  cyBoulders.length = 0
  cySpent.length = 0
  engine?.dispose()
  engine = null
  world = null
})

void mobsiState
</script>

<template lang="pug">
  div.dungeon-scene.relative.w-screen.overflow-hidden.select-none(class="h-screen h-dvh bg-black")
    canvas.dg-canvas.block.absolute.inset-0.w-full.h-full.touch-none(ref="canvasRef" @click="onCanvasClick" @contextmenu.prevent)

    //- cave darkness + torch-warm vignette (cave floor only). A lit torch (T)
    //- lifts the gloom and casts a warm pool of light.
    template(v-if="themeCave")
      div.absolute.inset-0.pointer-events-none.dg-dark(:class="{ 'dg-lit': torchDrawn, 'dg-masonry': theme !== 'cave', 'dg-volcano': theme === 'volcano' }")
      div.absolute.inset-0.pointer-events-none.dg-vignette(:class="{ 'dg-vig-soft': theme !== 'cave', 'dg-vig-volcano': theme === 'volcano' }")
      div.absolute.inset-0.pointer-events-none.dg-torchglow(v-if="torchDrawn")

    //- off-hand torch viewmodel (left hand), shown while a torch is lit
    div.torch-vm(v-if="torchDrawn && !thirdPersonView")
      div.torch-stick
      div.torch-flame

    div.absolute.inset-0.pointer-events-none
      div.dg-crosshair.absolute(class="left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2")
      div.dg-text.absolute(class="!text-xs" style="top:calc(1rem + env(safe-area-inset-top,0px));left:calc(1rem + env(safe-area-inset-left,0px))") {{ floorTitle }}
      //- spell drawn/switched: flash the spell name top-centre for 1.5 s
      Transition(name="dg-fade")
        div.dg-spellname.absolute.left-0.right-0.text-center.pointer-events-none(v-if="readiedSpellName" style="top:calc(3.2rem + env(safe-area-inset-top,0px))") {{ readiedSpellName }}

      //- always-on fog-of-war minimap (dungeon floors only; hidden behind panels)
      MiniMap(v-if="!isChallenge && !anyPanelOpen" :floor="floor" :x="miniPose.x" :z="miniPose.z" :yaw="miniPose.yaw")

      //- focus (enemy name / chest / portal)
      div.absolute.text-center(v-if="focusScreen.visible" class="-translate-x-1/2 -translate-y-full" :style="{ left: focusScreen.x + '%', top: focusScreen.y + '%' }")
        div.dg-focus-name {{ focusName }}
        div.dg-focus-prompt(v-if="focusPrompt") {{ focusPrompt }}
        div.dg-focus-debug(v-if="debugMode && focusDebugName") {{ focusDebugName }}

      //- floating HP bars over aggressive enemies
      div.absolute(v-for="b in enemyBars" :key="b.id" class="-translate-x-1/2 -translate-y-full" :style="{ left: b.x + '%', top: b.y + '%' }")
        div.enemy-bar
          div.enemy-bar-fill(:style="{ width: Math.round(b.hp / Math.max(1, b.hpMax) * 100) + '%' }")

      //- vitals
      div.absolute.flex.flex-col.gap-1(style="top:calc(1rem + env(safe-area-inset-top,0px));right:calc(1rem + env(safe-area-inset-right,0px))")
        div.dg-bar
          div.dg-bar-fill.dg-hp(:style="{ width: hpPct + '%' }")
        div.dg-bar
          div.dg-bar-fill.dg-mana(:style="{ width: manaPct + '%' }")
        div.dg-text.text-right(class="!text-xs") {{ goldCount }} ⛃

      //- weapon icon + charge; ranged shows the ammo left beside it
      div.absolute.flex.items-center(v-if="weaponIconSrc" style="bottom:calc(4.2rem + env(safe-area-inset-bottom,0px));left:calc(1rem + env(safe-area-inset-left,0px))")
        img.dg-weapon(:src="weaponIconSrc" alt="")
        div.dg-charge(v-if="charging")
        span.dg-ammo(v-if="weaponMode === 'ranged'" :class="{ 'dg-ammo-low': ammoLeft <= 5 }") {{ ammoLeft }}

      //- first-person MELEE: the player's arm + sword, slashing on attack.
      //- The same slot carries the PICKAXE while a seam is being worked (the
      //- tool is never `armed`, so it needs its own condition).
      div.dg-fpweapon(v-show="(pickDrawn || (armed && weaponMode === 'melee')) && !thirdPersonView" :class="{ 'dg-slash': vmSwinging }")
        img.dg-fp-img(:src="fpArmSrc" alt="")
      //- ranged drawn: a lightweight held-icon viewmodel (bow/crossbow)
      div.dg-viewmodel(v-show="armed && weaponIconSrc && weaponMode === 'ranged' && !thirdPersonView" :class="{ 'dg-vm-swing': vmSwinging }")
        img.dg-vm-img(:src="weaponIconSrc" alt="")
      //- first-person MAGIC: the player's right hand holding the active rune,
      //- with a circular wind-up ring that fills as the spell charges
      div.dg-castvm(v-show="armed && weaponMode === 'magic' && !thirdPersonView" :class="{ 'dg-casting': charging }")
        div.dg-cast-hand ✋
        div.dg-rune-orb
          div.dg-rune-ring(v-if="charging" :style="{ background: `conic-gradient(#ffe27a ${chargeProgress * 360}deg, rgba(18,14,8,0.6) 0deg)` }")
          img.dg-rune-img(v-if="weaponIconSrc" :src="weaponIconSrc" alt="")

      //- drawing a map/book from the pocket — slides up before its overlay opens
      transition(name="draw-pop")
        div.dg-drawpocket(v-if="drawingItem")
          img.dg-drawpocket-img(:src="prependBaseUrl(`/images/dream/item-${drawingItem}${detailAssetSuffix}.png`)" alt="")

      //- bog-snare struggle meter (floor 9): mash WASD to break free
      Transition(name="dg-fade")
        div.dg-trap.absolute.left-0.right-0.flex.flex-col.items-center.gap-2(v-if="trapped" class="top-[44%]")
          div.dg-trap-label {{ t('dream.dungeon.struggle') }}
          div.dg-trap-bar
            div.dg-trap-fill(:style="{ width: `${Math.round(trapProgress * 100)}%` }")

      //- toasts
      div.absolute.left-0.right-0.flex.flex-col.items-center.gap-1(class="top-[62%]")
        div.dg-bubble(v-for="tst in toasts" :key="tst.id" class="!text-xs") {{ tst.text }}

      //- BOSS ENCOUNTERED banner (floor 10) — slams in, holds 2 s, fades out 0.5 s
      Transition(name="dg-boss")
        div.dg-bossbanner.absolute.left-0.right-0.text-center.pointer-events-none(v-if="bossBanner" class="top-[28%]") {{ t('dream.dungeon.bossEncounter') }}

      div.dg-text.absolute.left-0.right-0.text-center.animate-pulse(v-if="!isTouch && !isPointerLocked && !anyPanelOpen && !lookHintDone" class="top-[58%]") {{ t('dream.clickToLook') }}

      //- hotbar
      div.absolute.flex.gap-1(style="bottom:calc(0.6rem + env(safe-area-inset-bottom,0px));left:50%;transform:translateX(-50%)")
        div.hotbar-slot(v-for="s in 8" :key="s" :class="{ 'hotbar-empty': hotbarCount(s - 1) === 0 }")
          div.hotbar-key F{{ s }}
          img.hotbar-icon(v-if="hotbarItem(s - 1)" :src="prependBaseUrl(`/images/dream/item-${itemDef(hotbarItem(s - 1)).icon}${detailAssetSuffix}.png`)" alt="")
          span.hotbar-count(v-if="hotbarCount(s - 1) > 0") {{ hotbarCount(s - 1) }}

    InventoryPanel(:open="showInventory" @close="showInventory = false")
    CharacterSheet(:open="showSheet" @close="showSheet = false")
    JournalPanel(:open="showJournal" @close="showJournal = false")
    MapOverlay(:open="showMap" :map-id="activeMapId" :pose="mapPose" :world-bounds="world?.bounds ?? null" @close="showMap = false")
    BookOverlay(:open="showBook" :book-id="activeBookId" @close="showBook = false")
    SettingsMenu(:open="showSettings" @close="showSettings = false" @exit="onExitGame")
    ContainerPanel(:open="showContainer" :mobsi-id="containerTarget" :loot-only="!!containerTarget && containerTarget.startsWith('corpse-')" :title-key="containerTarget && containerTarget.startsWith('corpse-') ? 'dream.dungeon.plunder' : 'dream.mobsi.chest'" :title-name="containerTitleName" @close="onContainerClose" @taken="toast")
    LockpickPanel(:open="showLockpick" :sequence="lockpickSequence" @close="showLockpick = false" @unlocked="onLockpickUnlocked" @feedback="toast")
    //- the rescued hostage's conversation (floor 3) — drives itself off dialogue state
    DialogueBox

    Transition(name="dg-fade")
      div.fixed.inset-0.flex.items-center.justify-center.pointer-events-auto(v-if="dead" class="z-[130] bg-black/85")
        div.dg-text(class="!text-2xl text-[#c33]") {{ t('dream.dungeon.defeated') }}

    SvmSubtitle
    button.dg-interact.absolute.pointer-events-auto(v-if="isTouch && focusScreen.visible" style="bottom:calc(9rem + env(safe-area-inset-bottom,0px));right:calc(0.75rem + env(safe-area-inset-right,0px))" @click="engine && engine.interact()") E
    TouchControls(v-if="isTouch" :jump-label="t('dream.hints.jumpTouch')" @move="(x, y) => engine && engine.setTouchMove(x, y)" @look="(dx, dy) => engine && engine.addTouchLook(dx, dy)" @jump="engine && engine.pressJump()")
    div.absolute.pointer-events-auto(style="bottom:calc(1rem + env(safe-area-inset-bottom,0px));right:calc(0.75rem + env(safe-area-inset-right,0px))")
      FMuteButton
</template>

<style scoped lang="sass">
.dg-canvas
  image-rendering: pixelated
// the "BOSS ENCOUNTERED" title card: blood-red, slams in over 0.15 s, holds
// (2 s timer in script), then the leave transition fades it over 0.5 s
.dg-bossbanner
  font-size: 2.8rem
  font-weight: 700
  letter-spacing: 0.14em
  text-transform: uppercase
  color: #ff3b26
  text-shadow: 0 0 22px rgba(255, 40, 20, 0.55), 0 2px 0 #4a0500, 0 0 3px #000
.dg-boss-enter-active
  transition: opacity 0.15s ease-out, transform 0.15s ease-out
.dg-boss-enter-from
  opacity: 0
  transform: scale(1.4)
.dg-boss-leave-active
  transition: opacity 0.5s ease
.dg-boss-leave-to
  opacity: 0
.dg-dark
  background: #05060a
  mix-blend-mode: multiply
  opacity: 0.55
  transition: opacity 0.3s ease
// masonry labyrinths (crypt/abyss) are dressed-stone corridors, not pitch-black
// caves — keep them dim but navigable so walls read clearly
.dg-dark.dg-masonry
  opacity: 0.34
.dg-dark.dg-lit
  opacity: 0.28 // torchlight lifts the gloom
// the caldera: a warm ember-dark tint (not cold cave black); lava lights it
.dg-dark.dg-volcano
  background: #1a0704
  opacity: 0.4
.dg-vignette
  background: radial-gradient(ellipse 60% 55% at 50% 55%, rgba(255,150,60,0.14) 0%, transparent 60%), radial-gradient(ellipse 120% 120% at 50% 50%, transparent 45%, rgba(0,0,0,0.7) 100%)
// masonry labyrinths: much gentler edge-darkening so walls you turn toward stay
// readable instead of being crushed to black
.dg-vignette.dg-vig-soft
  background: radial-gradient(ellipse 72% 66% at 50% 55%, rgba(255,175,85,0.10) 0%, transparent 66%), radial-gradient(ellipse 135% 135% at 50% 50%, transparent 58%, rgba(0,0,0,0.32) 100%)
// the caldera glows warm from the lava seas — a molten-orange centre + ember edge
.dg-vignette.dg-vig-volcano
  background: radial-gradient(ellipse 82% 72% at 50% 60%, rgba(255,110,30,0.16) 0%, transparent 68%), radial-gradient(ellipse 130% 130% at 50% 50%, transparent 52%, rgba(40,6,0,0.5) 100%)
// warm pool of torchlight cast from the off-hand, brightening the near view
.dg-torchglow
  background: radial-gradient(ellipse 55% 60% at 42% 62%, rgba(255,176,90,0.4) 0%, rgba(255,150,60,0.16) 35%, transparent 70%)
  mix-blend-mode: screen
  animation: dg-torch-flicker 0.28s ease-in-out infinite
@keyframes dg-torch-flicker
  0%, 100%
    opacity: 0.9
  50%
    opacity: 1
// off-hand torch (left) — a haft + a flickering flame, mirrors the sword hand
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
.dg-text, .dg-text :deep(*)
  font-family: 'Courier New', ui-monospace, monospace
  font-weight: 700
  font-size: clamp(0.8rem, 2.4vmin, 1.05rem)
  color: #e6e2d6
  text-shadow: 1px 1px 0 #000, -1px -1px 0 #000
.dg-crosshair
  width: 14px
  height: 14px
  opacity: 0.85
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
.dg-focus-name
  font-family: 'Courier New', ui-monospace, monospace
  font-weight: 700
  font-size: 0.85rem
  color: #f2ddd0
  text-shadow: 1px 1px 0 #000, -1px -1px 0 #000
  white-space: nowrap
.dg-focus-prompt
  font-family: 'Courier New', ui-monospace, monospace
  font-weight: 700
  font-size: 0.72rem
  color: #e8b23a
  text-shadow: 1px 1px 0 #000
.dg-focus-debug
  font-family: 'Courier New', ui-monospace, monospace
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
.dg-bar
  width: 8rem
  height: 0.55rem
  background: rgba(0,0,0,0.6)
  border: 1px solid rgba(255,255,255,0.25)
  border-radius: 0.2rem
  overflow: hidden
.dg-bar-fill
  height: 100%
  transition: width 0.15s ease
.dg-hp
  background: linear-gradient(90deg,#b02a2a,#e85a5a)
.dg-mana
  background: linear-gradient(90deg,#2a4fb0,#5a8ae8)
.dg-weapon
  width: 2.6rem
  height: 2.6rem
  image-rendering: pixelated
  filter: drop-shadow(1px 1px 0 #000)
.dg-ammo
  margin-left: 0.3rem
  font-family: 'Courier New', ui-monospace, monospace
  font-weight: 700
  font-size: 1.1rem
  color: #f3e4c0
  text-shadow: 1px 1px 0 #000, 0 0 3px #000
.dg-ammo-low
  color: #ff6a5a
.dg-charge
  height: 0.3rem
  margin-top: 0.2rem
  border-radius: 0.2rem
  background: linear-gradient(90deg,#e8b23a,#fff2c0)
  animation: dg-charge 0.6s ease-in-out infinite alternate

// first-person weapon viewmodel — a big weapon held in the lower-right,
// tilted like a hand grip; swings on attack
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

// first-person arm + sword — held in the lower-right, diagonal slash on attack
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
@keyframes dg-charge
  from
    width: 0.6rem
  to
    width: 2.6rem

// first-person spellcasting viewmodel — right hand rising from the lower-right
// cradling the active rune; the rune wears a circular wind-up ring while charging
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
  // punch a hole so the conic fill reads as a ring, not a pie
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
.dg-bubble
  font-family: 'Courier New', ui-monospace, monospace
  font-weight: 700
  font-size: 0.8rem
  color: #f4f1e4
  background: rgba(20,16,12,0.8)
  border: 1px solid rgba(232,178,58,0.4)
  border-radius: 0.4rem
  padding: 0.15rem 0.6rem
.dg-trap-label
  font-family: 'Courier New', ui-monospace, monospace
  font-weight: 700
  font-size: 1.1rem
  letter-spacing: 0.08em
  color: #b7f06a
  text-shadow: 2px 2px 0 #000, 0 0 12px rgba(120,220,90,0.6)
  animation: dg-trap-pulse 0.5s ease-in-out infinite
.dg-trap-bar
  width: min(22rem, 60vw)
  height: 0.85rem
  border-radius: 0.45rem
  background: rgba(10,16,8,0.8)
  border: 1px solid rgba(140,200,90,0.6)
  overflow: hidden
.dg-trap-fill
  height: 100%
  background: linear-gradient(90deg, #4a7a2a, #9fe06a)
  box-shadow: 0 0 10px rgba(150,230,100,0.7)
  transition: width 0.08s linear
@keyframes dg-trap-pulse
  0%, 100%
    opacity: 0.7
  50%
    opacity: 1
.hotbar-slot
  position: relative
  width: 2.6rem
  height: 2.6rem
  border-radius: 0.35rem
  background: rgba(12,10,18,0.75)
  border: 1px solid rgba(232,178,58,0.4)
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
.dg-interact
  width: 3.2rem
  height: 3.2rem
  border-radius: 9999px
  background: rgba(232,178,58,0.85)
  border: 2px solid #fff
  color: #0a0a10
  font-family: 'Courier New', ui-monospace, monospace
  font-weight: 700
  font-size: 1.1rem
.dg-fade-enter-active, .dg-fade-leave-active
  transition: opacity 0.4s ease
.dg-fade-enter-from, .dg-fade-leave-to
  opacity: 0
</style>
