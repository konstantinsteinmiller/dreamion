<script setup lang="ts">
import * as THREE from 'three'
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter, useRoute } from 'vue-router'
import { DreamEngine } from '@/dream/engine'
import { buildDungeonWorld, buildChallenge, VEIN_GLINTS_NAME, type DungeonWorld, type DungeonVein, type VeinKind, type MonsterSpawn, type MonsterKind, type ChallengeType } from '@/dream/dungeonWorld'
import { buildChest3D } from '@/dream/chestMesh'
import { setSkyTime } from '@/dream/worldKit'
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
import { effectiveStat, equipItem, equipped } from '@/game/systems/equipment'
import { goldCount, addItem, countOf } from '@/game/systems/inventory'
import { itemDef } from '@/game/data/items'
import { hasTrophies, harvestTrophies, resetTrophyGuard } from '@/game/data/trophies'
import { createPlayerCombat, type PlayerCombat, type ProjectileSpawn } from '@/game/usePlayerCombat'
import { registerTarget, getTarget, allTargets, applyHit, clearTargets, type TargetState, type HitOutcome } from '@/game/combat/targets'
import { rangedDamage, spellDamage } from '@/game/systems/combat'
import { spellDef } from '@/game/data/spells'
import { buildSpellMesh, orientSpell } from '@/dream/spellVfx'
import { fightManager, TACTICS } from '@/game/ai/fightManager'
import { debugMode, showColliders, installCheatListener } from '@/game/systems/debug'
import { validateWorld, makeColliderOverlay } from '@/dream/validateWorld'
import { separateBodies } from '@/game/ai/separation'
import { tickFires, clearFires } from '@/dream/fireMesh'
import { tickPortals, clearPortals } from '@/dream/portalMesh'
import { spawnForage, forageItemId } from '@/game/systems/forage'
import { NpcAgent } from '@/game/ai/agent'
import { Waynet } from '@/game/ai/waynet'
import { AgentSpriteSet } from '@/game/ai/agentSprites'
import { defineMobsi, tryOpenMobsi, mobsiState, mobsiDef, unlockMobsi } from '@/game/systems/mobsi'
import { defineVein, mineStep, veinState } from '@/game/systems/mining'
import type { InvEntry } from '@/game/systems/inventory'
import LockpickPanel from '@/components/game/LockpickPanel.vue'
import { createHarpyBolt, type HarpyBolt } from '@/dream/harpyBoltMesh'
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
const theme = isChallenge ? (chType === 'beast' ? 'cave' : 'crypt') : floor === 2 ? 'mountain' : floor === 3 ? 'forest' : floor === 4 ? 'crypt' : floor === 5 ? 'depths' : floor === 6 ? 'fungal' : floor === 7 ? 'volcano' : floor === 8 ? 'glacier' : floor === 9 ? 'swamp' : 'cave'
// enclosed floors (cave/crypt/abyss/fungal/volcano) get the dark, glow-lit treatment
const themeCave = theme === 'cave' || theme === 'crypt' || theme === 'depths' || theme === 'fungal' || theme === 'volcano'
const THEME_NAME: Record<string, string> = { cave: 'dream.dungeon.themeCave', mountain: 'dream.dungeon.themeMountain', forest: 'dream.dungeon.themeForest', crypt: 'dream.dungeon.themeCrypt', depths: 'dream.dungeon.themeDepths', fungal: 'dream.dungeon.themeFungal', volcano: 'dream.dungeon.themeVolcano', glacier: 'dream.dungeon.themeGlacier', swamp: 'dream.dungeon.themeSwamp' }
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
const fpArmSrc = computed(() =>
  prependBaseUrl(`/images/dream/fp-arm-${pickDrawn.value ? 'pickaxe' : 'sword'}${detailAssetSuffix.value}.png`)
)
const charging = computed(() => combatRef.value?.charging ?? false)
const chargeProgress = computed(() => combatRef.value?.chargeProgress ?? 0)
const ammoLeft = computed(() => combatRef.value?.ammoCount ?? 0)
// weapon feel: a drawn weapon shows in view (1st person) or the avatar's hand
// (3rd person), and swings on each attack
const armed = computed(() => combatRef.value?.weaponDrawn ?? false)
const thirdPersonView = ref(false)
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
      const dx = target.x - pr.mesh.position.x, dy = 0.9 - pr.mesh.position.y, dz = target.z - pr.mesh.position.z
      if (dx * dx + dy * dy + dz * dz > 0.5) continue
      let dmg = 0
      if (pr.payload.type === 'arrow') dmg = rangedDamage(effectiveStat('dexterity'), pr.payload.weaponDamage, target.armor).damage
      else { const sp = spellDef(pr.payload.spellId); if (sp) dmg = spellDamage(sp.damage, target.elementalArmor?.[sp.element] ?? 0).damage }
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
const PERCEPTION_RANGE = 28 // notices the player and starts warning
const CHARGE_RANGE = 15 // "too close" — charges regardless of warnings
const LEASH_RANGE = 30 // max distance from spawn before it checks whether to give up the chase
const CHECK_TIME = 1.1 // seconds it pauses to see if the player is really fleeing
const RETREAT_HEAL = 2 // HP/sec regained while walking home + resting
const WARN_GAP = 1.25 // seconds between warning shouts
const BEAST_KINDS = new Set<MonsterKind>(['crawler', 'lurker', 'guardian', 'warg', 'ogre', 'stalker', 'wight', 'revenant', 'hellhound', 'abyssalTitan', 'sporeling', 'myconid', 'sporeColossus', 'magmaHound', 'emberWraith', 'moltenColossus', 'iceWolf', 'iceBear', 'iceGolem', 'goblin', 'gnome', 'molerat', 'orc', 'thornyBear', 'shadowBear', 'dragonfly', 'swamprat', 'harpy', 'swampGolem'])
const BIG_BEASTS = new Set<MonsterKind>(['ogre', 'guardian', 'revenant', 'abyssalTitan', 'myconid', 'sporeColossus', 'emberWraith', 'moltenColossus', 'iceBear', 'iceGolem', 'orc', 'thornyBear', 'shadowBear', 'dragonfly', 'swampGolem'])
// (which monsters yield a horn now lives in the MONSTER_TROPHIES table)
const BOSS_KINDS = new Set<MonsterKind>(['abyssalTitan', 'sporeColossus', 'moltenColossus', 'iceGolem'])
const MONSTER: Record<MonsterKind, { hp: number; dmg: number; species: 'wolf' | 'beast' | 'human'; tactic: keyof typeof TACTICS; nameKey: string }> = {
  // floor 1 — weak cave beasts
  crawler: { hp: 16, dmg: 5, species: 'wolf', tactic: 'wolf', nameKey: 'monCrawler' },
  lurker: { hp: 24, dmg: 7, species: 'wolf', tactic: 'wolf', nameKey: 'monLurker' },
  guardian: { hp: 46, dmg: 11, species: 'beast', tactic: 'fighter', nameKey: 'monGuardian' },
  // floor 2 — mountain
  warg: { hp: 42, dmg: 12, species: 'wolf', tactic: 'wolf', nameKey: 'monWarg' },
  ogre: { hp: 90, dmg: 18, species: 'beast', tactic: 'fighter', nameKey: 'monOgre' },
  // floor 3 — forest, smarter (human bandits use fighter/master tactics)
  stalker: { hp: 55, dmg: 14, species: 'wolf', tactic: 'wolf', nameKey: 'monStalker' },
  bandit: { hp: 65, dmg: 16, species: 'human', tactic: 'fighter', nameKey: 'monBandit' },
  marauder: { hp: 110, dmg: 22, species: 'human', tactic: 'master', nameKey: 'monMarauder' },
  // floor 4 — crypt undead
  wight: { hp: 70, dmg: 16, species: 'beast', tactic: 'fighter', nameKey: 'monWight' },
  revenant: { hp: 130, dmg: 24, species: 'beast', tactic: 'fighter', nameKey: 'monRevenant' },
  // floor 5 — the abyss + its BOSS
  hellhound: { hp: 95, dmg: 20, species: 'wolf', tactic: 'wolf', nameKey: 'monHellhound' },
  dreadKnight: { hp: 150, dmg: 28, species: 'human', tactic: 'master', nameKey: 'monDreadKnight' },
  abyssalTitan: { hp: 620, dmg: 42, species: 'beast', tactic: 'master', nameKey: 'monAbyssalTitan' },
  // floor 6 — the Mycelium Deeps + its spore BOSS
  sporeling: { hp: 90, dmg: 20, species: 'wolf', tactic: 'wolf', nameKey: 'monSporeling' },
  myconid: { hp: 175, dmg: 30, species: 'beast', tactic: 'fighter', nameKey: 'monMyconid' },
  sporeColossus: { hp: 800, dmg: 50, species: 'beast', tactic: 'master', nameKey: 'monSporeColossus' },
  // floor 7 — the Caldera + its molten BOSS
  magmaHound: { hp: 120, dmg: 26, species: 'wolf', tactic: 'wolf', nameKey: 'monMagmaHound' },
  emberWraith: { hp: 200, dmg: 34, species: 'beast', tactic: 'master', nameKey: 'monEmberWraith' },
  moltenColossus: { hp: 1000, dmg: 60, species: 'beast', tactic: 'master', nameKey: 'monMoltenColossus' },
  // floor 8 — the Frozen Waste + its Ice Golem BOSS
  iceWolf: { hp: 150, dmg: 30, species: 'wolf', tactic: 'wolf', nameKey: 'monIceWolf' },
  iceBear: { hp: 260, dmg: 40, species: 'beast', tactic: 'fighter', nameKey: 'monIceBear' },
  iceGolem: { hp: 1250, dmg: 70, species: 'beast', tactic: 'master', nameKey: 'monIceGolem' },
  // ── new bestiary (own sprites via MONSTER_SPRITE) ──
  goblin: { hp: 32, dmg: 9, species: 'beast', tactic: 'fighter', nameKey: 'monGoblin' },
  gnome: { hp: 22, dmg: 6, species: 'beast', tactic: 'wolf', nameKey: 'monGnome' },
  molerat: { hp: 20, dmg: 6, species: 'beast', tactic: 'wolf', nameKey: 'monMolerat' },
  orc: { hp: 145, dmg: 26, species: 'beast', tactic: 'fighter', nameKey: 'monOrc' },
  thornyBear: { hp: 120, dmg: 22, species: 'beast', tactic: 'fighter', nameKey: 'monThornyBear' },
  shadowBear: { hp: 185, dmg: 30, species: 'beast', tactic: 'master', nameKey: 'monShadowBear' },
  dragonfly: { hp: 58, dmg: 18, species: 'beast', tactic: 'wolf', nameKey: 'monDragonfly' },
  // floor 9 — the rotting mire
  swamprat: { hp: 34, dmg: 10, species: 'beast', tactic: 'wolf', nameKey: 'monSwamprat' },
  harpy: { hp: 74, dmg: 16, species: 'beast', tactic: 'wolf', nameKey: 'monHarpy' }, // ranged — shoots bio-arcane bolts
  swampGolem: { hp: 330, dmg: 34, species: 'beast', tactic: 'fighter', nameKey: 'monSwampGolem' }
}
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
  swampGolem: { tex: 'monster-swampgolem', walk: 'monster-swampgolem-walk', back: 'monster-swampgolem-back', w: 2.7, h: 2.2 }
}
const xpCredited = new Set<string>() // guard: award a kill's XP exactly once
const applyMonsterVisual = (id: string, state: TargetState): void => {
  if (state !== 'dead') return
  const mkind = monsterKind.get(id)
  recordKill(mkind ?? '') // credit the kill to any matching guild bounty
  // XP is the main progression currency — grant it once per kill, scaled to the
  // monster's toughness (a boss ≈ a full level's worth)
  if (mkind && !xpCredited.has(id)) {
    xpCredited.add(id)
    const md = MONSTER[mkind]
    const xp = Math.max(15, Math.round(md.hp * 0.8 + md.dmg * 3))
    const levels = grantXp(xp)
    lootToast(levels > 0 ? t('dream.progress.levelUp') : t('dream.progress.xpGain', { n: xp }))
  }
  agentSprites?.setDead(id) // fall to the ground (the manager skips dead fighters)
  agentSprites?.setTint(id, 0x8a8a8a) // corpse pallor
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
      if ((mobsiState(cid)?.loot.length ?? 0) === 0) { unregisterInteractable(`plunder-${id}`); return }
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
  // ANIMAL-LIKE monsters (wolf/beast species) always carry raw meat — no skill
  // required. Trophies (hide/fell/horn) are NOT rolled here: they depend on the
  // harvesting talents, and those can be learned after the kill, so they are
  // resolved from MONSTER_TROPHIES at plunder time (see `harvestTrophies`).
  const isAnimal = !!kind && (MONSTER[kind].species === 'wolf' || MONSTER[kind].species === 'beast')
  if (isAnimal) {
    out.push({ id: 'meat', count: BIG_BEASTS.has(kind!) ? 2 : 1 })
  } else {
    // humanoid raiders (bandits/marauders): a few provisions, a tiny purse, and
    // a mix of gear — some arrows and/or a lockpick and/or a potion
    out.push({ id: 'gold', count: 3 + Math.floor(rng() * 13) }) // a tiny bit of gold (3–15)
    out.push({ id: rng() < 0.5 ? 'apple' : 'bread', count: 1 + Math.floor(rng() * 2) }) // a couple of food items
    if (rng() < 0.45) out.push({ id: rng() < 0.5 ? 'bread' : 'apple', count: 1 }) // sometimes a second kind of food
    if (rng() < 0.5) out.push({ id: rng() < 0.6 ? 'arrow' : 'bolt', count: 3 + Math.floor(rng() * 8) }) // a few arrows/bolts
    if (rng() < 0.4) out.push({ id: 'lockpick', count: 1 + Math.floor(rng() * 3) }) // a lockpick or two
    if (rng() < 0.35) out.push({ id: 'potionHp', count: 1 }) // a healing potion
    if (rng() < 0.12) out.push({ id: 'dagger', count: 1 }) // occasionally a spare blade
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
  // a plundered corpse with nothing left can't be searched again
  if (tgt?.startsWith('corpse-') && (mobsiState(tgt)?.loot.length ?? 0) === 0) {
    unregisterInteractable(`plunder-${tgt.slice('corpse-'.length)}`)
  }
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
  a.state = 'charge'
  const def = MONSTER[kind]
  fightManager.add({ agent, targetId: id, tactic: TACTICS[def.tactic] ?? TACTICS.wolf!, damage: def.dmg, enemy: 'player', side: 'a' })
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
    if (dist > PERCEPTION_RANGE) { // out of range — settle back down
      if (a.state !== 'idle') { a.state = 'idle'; a.warns = 0; a.timer = 0; agent.setAnim('idle') }
      continue
    }
    // in perception: turn to face the intruder and bellow on a cadence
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
  // dungeon enemies DIE at 0 HP (not the town's non-lethal knock-out rule) —
  // otherwise human-species bandits go 'ko' and stay standing until hit again
  registerTarget({ id: m.id, x: m.x, z: m.z, hpMax: def.hp, hp: def.hp, armor: 2, isHuman: false, state: 'alive', onStateChange: (s) => applyMonsterVisual(m.id, s) })
  // NOT handed to the fight manager yet — it holds ground and warns until the
  // aggro FSM (tickMonsterAggro) decides it's time to charge
  monsterAgents.set(m.id, agent)
  monAggro.set(m.id, { state: 'idle', warns: 0, timer: 0, sx: m.x, sz: m.z, lastPDist: 0, fleeTimer: 0, reengaged: false })
  // generous focus radius so AIMING at a monster focuses it (→ name + HP bar);
  // the ~40° view cone still restricts it to the one under the crosshair
  registerInteractable({ id: `mob-${m.id}`, kind: 'npc', x: m.x, z: m.z, labelY: cfg.h, radius: 16, focusName: () => t(`dream.dungeon.${def.nameKey}`) })
  monsterIds.push(m.id)
  monsterKind.set(m.id, m.kind)
}
const spawnMonsters = (w: DungeonWorld): void => {
  fightManager.init({
    playerPos: () => ({ x: engine?.player.x ?? 0, z: engine?.player.z ?? 0 }),
    damagePlayer: (raw) => { if (godMode) return; combat?.damagePlayer(raw) },
    playerAttacking: () => combatRef.value?.attacking ?? false,
    onFighterAttack: (id) => agentSprites?.react(id, 'attack'),
    playSound: (n, r, p) => playSound(n, r, p),
    worldColliders: () => w.colliders // no hitting through walls
  })
  for (const m of w.monsters) spawnOneMonster(m)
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
  'dchest-4-h0': 'recipeMeatHangover',
  // the Spore Colossus, at the bottom of the Mycelium Deeps — a mushroom brew
  // from the mushroom floor's boss
  'dchest-6-boss': 'recipeArcaneBroth',
  // the Molten Colossus, at the bottom of the Caldera — the roast off the fire
  // floor's boss
  'dchest-7-boss': 'recipeHeartyRoast'
}
const rollDungeonLoot = (id: string, valuable: boolean): InvEntry[] => {
  const rng = rng32(id.split('').reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261))
  // pinned, so it never draws from `rng` — every existing roll below is byte-identical
  const scroll = RECIPE_CHESTS[id]
  // BOSS reward (floor 5, guarded by the Abyssal Titan): the permanent stat elixir
  // + a rare rune + a real hoard
  if (id.includes('-boss')) {
    const f8 = id.includes('-8-') // the Frozen Waste boss (Ice Golem) — the deepest of all
    const f7 = id.includes('-7-') // the Caldera boss (Molten Colossus)
    const f6 = id.includes('-6-') // the Mycelium Deeps boss
    const deep = f7 || f8 // the two deepest bosses yield BOTH permanent stat rewards
    // the deepest bosses yield BOTH permanent stat rewards; shallower ones give one
    const stat: InvEntry[] = deep ? [{ id: 'tabletDex', count: 1 }, { id: 'elixirStr', count: 1 }] : [{ id: f6 ? 'tabletDex' : 'elixirStr', count: 1 }]
    const boss: InvEntry[] = [
      ...stat,
      { id: 'runeFireStorm', count: 1 },
      { id: 'gold', count: (f8 ? 600 : f7 ? 480 : f6 ? 360 : 240) + Math.floor(rng() * 200) },
      { id: 'potionHp', count: f8 ? 5 : f7 ? 4 : f6 ? 3 : 2 },
      { id: 'scrollReturn', count: 1 }
    ]
    if (scroll) boss.push({ id: scroll, count: 1 })
    return boss
  }
  const out: InvEntry[] = [{ id: 'gold', count: (valuable ? 60 : 20) + Math.floor(rng() * (valuable ? 80 : 40)) }]
  out.push({ id: rng() < 0.5 ? 'potionHp' : 'potionMana', count: 1 + (valuable ? 1 : 0) })
  if (rng() < 0.6) out.push({ id: rng() < 0.5 ? 'arrow' : 'bolt', count: 5 + Math.floor(rng() * 10) }) // random arrows/bolts
  // HIDDEN chests tucked in the deepest dead-ends reward exploration with a rune or scroll
  if (id.includes('-h')) {
    const goodies = ['runeFire', 'runeIce', 'scrollFireball', 'scrollFireStorm', 'runeFireStorm']
    out.push({ id: goodies[Math.floor(rng() * goodies.length)]!, count: 1 })
    if (rng() < 0.5) out.push({ id: 'lockpick', count: 2 + Math.floor(rng() * 3) })
  } else if (valuable) {
    out.push({ id: rng() < 0.5 ? 'swordShort' : 'scrollReturn', count: 1 })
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
    if (countOf('lockpick') > 0) {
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
  if (countOf('pickaxe') <= 0) { toast(t('dream.mining.needPick')); return }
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
    if (res.remaining <= 0) retireVein(v)
  }, PICK_HIT_MS)
  if (pickCooldownTimer) clearTimeout(pickCooldownTimer)
  pickCooldownTimer = window.setTimeout(() => { pickSwinging = false }, PICK_COOLDOWN_MS)
}
const setupVeins = (w: DungeonWorld): void => {
  for (const v of w.veins) {
    // challenge instances are ephemeral — their seams refill on every attempt;
    // real floors keep whatever the player already mined out
    defineVein({ id: v.id, kind: v.kind, yields: v.yields }, isChallenge)
    if ((veinState(v.id)?.remaining ?? 0) <= 0) { stripVeinGlints(v); continue } // already worked out
    registerInteractable({
      id: veinUid(v.id), kind: 'mobsi', x: v.x, z: v.z, labelY: 1.3, radius: 2.2,
      focusName: () => t(VEIN_NAME[v.kind]),
      prompt: () => `[E] ${t('dream.mining.mine')}`,
      onInteract: () => mineVein(v)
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

const anyPanelOpen = computed(() => showInventory.value || showSheet.value || showJournal.value || showSettings.value || showMap.value || showBook.value || showContainer.value || showLockpick.value || dead.value)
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
    if (!godMode) combat.damagePlayer(BURN_DAMAGE)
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
      if (!godMode) combat?.damagePlayer(MONSTER.harpy.dmg)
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
      separateBodies([...monsterAgents.entries()].filter(([id]) => getTarget(id)?.state === 'alive').map(([id, agent]) => ({ body: agent, r: BIG_BEASTS.has(monsterKind.get(id)!) ? 0.9 : 0.55 })))
      // the player is NOT a separation body, so a dense mob can squeeze the front
      // monster onto the player/camera. After separation, push any monster that
      // ended too close back out along the player→monster ray — move the MONSTER,
      // never the player (so the fight manager's standoff stays the last word).
      {
        const px = engine!.player.x, pz = engine!.player.z, MIN_PD = 0.85
        for (const [id, agent] of monsterAgents) {
          if (getTarget(id)?.state !== 'alive') continue
          const dx = agent.x - px, dz = agent.z - pz, d = Math.hypot(dx, dz)
          if (d > 1e-4 && d < MIN_PD) { agent.x = px + (dx / d) * MIN_PD; agent.z = pz + (dz / d) * MIN_PD }
        }
      }
      for (const f of fightManager.all()) { const tg = getTarget(f.targetId); if (tg && tg.state !== 'dead') { tg.x = f.agent.x; tg.z = f.agent.z } }
      // keep monster focus interactables on their agents
      for (const id of monsterIds) { const it = getInteractable(`mob-${id}`); const agent = monsterAgents.get(id); if (it && agent) { it.x = agent.x; it.z = agent.z } }
      agentSprites?.setCamera(engine!.player.x, engine!.player.z)
      agentSprites?.update(dt)
      thirdPersonView.value = engine!.isThirdPerson()
      const th = world?.theme
      if (th === 'cave' || th === 'crypt' || th === 'depths' || th === 'fungal' || th === 'volcano') {
        torchPhase += dt * 9
        world!.torches.forEach((fl, i) => { (fl.material as THREE.MeshBasicMaterial).opacity = 0.8 + 0.2 * Math.sin(torchPhase + i) })
      } else {
        setSkyTime(th === 'mountain' ? 0.55 : th === 'swamp' ? 0.7 : 0.12) // dusk in the peaks, gloomy murk over the mire, day in the forest
      }
      tickLavaBurn(dt) // standing in a lava sea sears the player
      tickMoveScale() // bog wading slows, the sprint plant speeds — composed
      tickTraps(dt) // bog snares hold the player until they struggle free
      tickHarpies(dt) // harpies loose bio-arcane bolts at the player
      updateEnemyBolts(dt) // fly + collide enemy projectiles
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
  spawnMonsters(world)
  setupContentEntities(world)
  for (const f of world.forage) spawnForage(engine, f.kind, f.x, f.z, {
    label: () => t(`dream.items.${itemDef(forageItemId(f.kind))?.nameKey ?? ''}`),
    prompt: () => `[E] ${t('dream.actions.pickUp')}`
  })
  setupVeins(world)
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
    heal: () => { playerStats.value.hp = effectiveStat('hpMax') },
    god: (on = true) => { godMode = on }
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
  offMapOpen()
  offBookOpen()
  offChestOpen()
  if (drawTimer) clearTimeout(drawTimer)
  if (vmSwingTimer) clearTimeout(vmSwingTimer)
  if (pickStowTimer) clearTimeout(pickStowTimer)
  if (pickHitTimer) clearTimeout(pickHitTimer)
  if (pickCooldownTimer) clearTimeout(pickCooldownTimer)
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
  for (let i = projectiles.length - 1; i >= 0; i--) removeProjectile(i)
  for (let i = enemyBolts.length - 1; i >= 0; i--) enemyBolts[i]!.vfx.dispose()
  enemyBolts.length = 0
  harpyTimers.clear()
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
    ContainerPanel(:open="showContainer" :mobsi-id="containerTarget" :title-key="containerTarget && containerTarget.startsWith('corpse-') ? 'dream.dungeon.plunder' : 'dream.mobsi.chest'" @close="onContainerClose" @taken="toast")
    LockpickPanel(:open="showLockpick" :sequence="lockpickSequence" @close="showLockpick = false" @unlocked="onLockpickUnlocked" @feedback="toast")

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
