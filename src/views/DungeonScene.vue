<script setup lang="ts">
import * as THREE from 'three'
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter, useRoute } from 'vue-router'
import { DreamEngine } from '@/dream/engine'
import { buildDungeonWorld, type DungeonWorld, type MonsterSpawn, type MonsterKind } from '@/dream/dungeonWorld'
import { buildChest3D } from '@/dream/chestMesh'
import { setSkyTime } from '@/dream/worldKit'
import { deepestFloor, recordFloor, MAX_FLOOR } from '@/game/systems/dungeonProgress'
import { isGamePaused } from '@/use/useGamePause'
import { startGameplay, stopGameplay } from '@/use/useCrazyGames'
import useSounds from '@/use/useSound'
import { mobileCheck, prependBaseUrl } from '@/utils/function'
import { detailLevel, detailAssetSuffix } from '@/use/useDetailLevel'
import { registerInteractable, unregisterInteractable, clearInteractables, getInteractable, type Interactable } from '@/game/interactables'
import { playerStats, setSkill } from '@/game/stats'
import { effectiveStat, equipItem } from '@/game/systems/equipment'
import { goldCount, addItem } from '@/game/systems/inventory'
import { itemDef } from '@/game/data/items'
import { createPlayerCombat, type PlayerCombat, type ProjectileSpawn } from '@/game/usePlayerCombat'
import { registerTarget, getTarget, allTargets, applyHit, clearTargets, type TargetState, type HitOutcome } from '@/game/combat/targets'
import { rangedDamage, spellDamage } from '@/game/systems/combat'
import { spellDef } from '@/game/data/spells'
import { fightManager, TACTICS } from '@/game/ai/fightManager'
import { debugMode, installCheatListener } from '@/game/systems/debug'
import { validateWorld, makeColliderOverlay } from '@/dream/validateWorld'
import { separateBodies } from '@/game/ai/separation'
import { tickFires, clearFires } from '@/dream/fireMesh'
import { tickPortals, clearPortals } from '@/dream/portalMesh'
import { spawnForage, forageItemId } from '@/game/systems/forage'
import { NpcAgent } from '@/game/ai/agent'
import { Waynet } from '@/game/ai/waynet'
import { AgentSpriteSet } from '@/game/ai/agentSprites'
import { defineMobsi, tryOpenMobsi, mobsiState } from '@/game/systems/mobsi'
import type { InvEntry } from '@/game/systems/inventory'
import { useHotbarSlot, hotbarItem, hotbarCount } from '@/game/systems/hotbar'
import { actionForEvent, bindToken, keybinds } from '@/game/systems/keybinds'
import { quickSave, quickLoad } from '@/game/systems/persistence'
import { gameEvents } from '@/game/events'
import FMuteButton from '@/components/atoms/FMuteButton.vue'
import TouchControls from '@/components/game/TouchControls.vue'
import InventoryPanel from '@/components/game/InventoryPanel.vue'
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
const theme = floor === 2 ? 'mountain' : floor === 3 ? 'forest' : 'cave'
const themeCave = theme === 'cave'
const THEME_NAME: Record<string, string> = { cave: 'dream.dungeon.themeCave', mountain: 'dream.dungeon.themeMountain', forest: 'dream.dungeon.themeForest' }
const floorTitle = computed(() => `${t('dream.dungeon.floorLabel')} ${floor} · ${t(THEME_NAME[theme] ?? 'dream.dungeon.themeCave')}`)

const canvasRef = ref<HTMLCanvasElement | null>(null)
let engine: DreamEngine | null = null
let world: DungeonWorld | null = null
let agentSprites: AgentSpriteSet | null = null
let combat: PlayerCombat | null = null
const combatRef = ref<PlayerCombat | null>(null)

const isTouch = mobileCheck() || (typeof window !== 'undefined' && 'ontouchstart' in window)
const isPointerLocked = ref(false)
const showInventory = ref(false)
const showSheet = ref(false)
const showJournal = ref(false)
const showSettings = ref(false)
const showContainer = ref(false)
const containerTarget = ref<string | null>(null)
const dead = ref(false)

const focusName = ref('')
const focusPrompt = ref('')
const focusScreen = ref({ x: 50, y: 50, visible: false })
const focusDebugName = ref('')
const enemyBars = ref<Array<{ id: string; hp: number; hpMax: number; x: number; y: number }>>([])
let cheatDispose: (() => void) | null = null
let colliderOverlay: THREE.Group | null = null
watch(debugMode, (v) => { if (colliderOverlay) colliderOverlay.visible = v })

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
const fpArmSrc = computed(() => prependBaseUrl(`/images/dream/fp-arm-sword${detailAssetSuffix.value}.png`))
const charging = computed(() => combatRef.value?.charging ?? false)
const chargeProgress = computed(() => combatRef.value?.chargeProgress ?? 0)
// weapon feel: a drawn weapon shows in view (1st person) or the avatar's hand
// (3rd person), and swings on each attack
const armed = computed(() => combatRef.value?.weaponDrawn ?? false)
const thirdPersonView = ref(false)
const torchDrawn = ref(false) // a lit torch in the off-hand (T) lights dark caves
const vmSwinging = ref(false)
let vmSwingTimer: number | undefined
watch(armed, (v) => { engine?.setArmed(v); if (v) engine?.setAvatarWeapon(combatRef.value?.weaponIcon ?? null, weaponMode.value === 'melee') })
// keep the third-person avatar holding the ACTUAL drawn weapon (sword/bow/rune)
watch([weaponMode, () => combatRef.value?.weaponIcon ?? null], ([mode, icon]) => engine?.setAvatarWeapon(icon as string | null, mode === 'melee'))
watch(() => combatRef.value?.swingTick ?? 0, (v, o) => {
  if (v === o) return
  engine?.swingWeapon()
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
    else pr.mesh.rotation.y += dt * 8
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
interface MonAggro { state: 'idle' | 'warn' | 'charge'; warns: number; timer: number }
const monAggro = new Map<string, MonAggro>()
const PERCEPTION_RANGE = 28 // notices the player and starts warning
const CHARGE_RANGE = 15 // "too close" — charges regardless of warnings
const WARN_GAP = 1.25 // seconds between warning shouts
const BEAST_KINDS = new Set<MonsterKind>(['crawler', 'lurker', 'guardian', 'warg', 'ogre', 'stalker'])
const BIG_BEASTS = new Set<MonsterKind>(['ogre', 'guardian'])
const HORNED_KINDS = new Set<MonsterKind>(['ogre', 'guardian'])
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
  marauder: { hp: 110, dmg: 22, species: 'human', tactic: 'master', nameKey: 'monMarauder' }
}
const applyMonsterVisual = (id: string, state: TargetState): void => {
  if (state !== 'dead') return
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
  if (loot.length === 0) return // nothing to plunder → no interaction at all
  defineMobsi({ id: cid, kind: 'chest', loot }, true) // corpses are ephemeral — reset loot each death
  const kind = monsterKind.get(id)
  const corpseName = kind ? t(`dream.dungeon.${MONSTER[kind].nameKey}`) : t('dream.dungeon.plunder')
  registerInteractable({
    id: `plunder-${id}`, kind: 'mobsi', x: tg.x, z: tg.z, labelY: 0.5, radius: 2,
    focusName: () => corpseName,
    prompt: () => `[E] ${t('dream.dungeon.plunder')}`,
    onInteract: () => {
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
  // required for the meat to appear. Trophies (hide/fell/horn) still need the
  // harvesting talents, but the raw meat is unconditional.
  const isAnimal = !!kind && (MONSTER[kind].species === 'wolf' || MONSTER[kind].species === 'beast')
  if (isAnimal) {
    out.push({ id: 'meat', count: BIG_BEASTS.has(kind!) ? 2 : 1 })
    const skills = playerStats.value.skills
    if ((skills.skinning ?? 0) > 0) out.push({ id: BIG_BEASTS.has(kind!) ? 'fell' : 'leather', count: 1 })
    if ((skills.hornCutting ?? 0) > 0 && HORNED_KINDS.has(kind!)) out.push({ id: 'monsterHorn', count: 1 })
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
  if (!a || a.state === 'charge') return
  const agent = monsterAgents.get(id)
  const kind = monsterKind.get(id)
  if (!agent || !kind) return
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
  for (const [id, a] of monAggro) {
    if (a.state === 'charge') continue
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
const spawnMonsters = (w: DungeonWorld): void => {
  fightManager.init({
    playerPos: () => ({ x: engine?.player.x ?? 0, z: engine?.player.z ?? 0 }),
    damagePlayer: (raw) => combat?.damagePlayer(raw),
    playerAttacking: () => combatRef.value?.attacking ?? false,
    onFighterAttack: (id) => agentSprites?.react(id, 'attack'),
    playSound: (n, r, p) => playSound(n, r, p)
  })
  for (const m of w.monsters) {
    const def = MONSTER[m.kind]
    const agent = new NpcAgent({ id: m.id, x: m.x, z: m.z, waynet: new Waynet(), species: def.species })
    const cfg = def.species === 'wolf'
      ? { tex: 'wolf', walk: 'wolf-walk', w: 1.3, h: 0.85, back: undefined as string | undefined }
      : def.species === 'beast'
        ? { tex: 'beast', walk: 'beast', w: 2.0, h: 1.3, back: undefined }
        : { tex: 'npc', walk: 'npc-walk', w: 0.95, h: 1.55, back: 'npc-back' }
    // human raiders (bandits/marauders) carry a real sword that swings on attack
    agentSprites?.add(agent, cfg.tex, cfg.walk, cfg.w, cfg.h, cfg.back, def.species === 'human' ? 'weapon-sword' : undefined)
    // dungeon enemies DIE at 0 HP (not the town's non-lethal knock-out rule) —
    // otherwise human-species bandits go 'ko' and stay standing until hit again
    registerTarget({ id: m.id, x: m.x, z: m.z, hpMax: def.hp, hp: def.hp, armor: 2, isHuman: false, state: 'alive', onStateChange: (s) => applyMonsterVisual(m.id, s) })
    // NOT handed to the fight manager yet — it holds ground and warns until the
    // aggro FSM (tickMonsterAggro) decides it's time to charge
    monsterAgents.set(m.id, agent)
    monAggro.set(m.id, { state: 'idle', warns: 0, timer: 0 })
    // generous focus radius so AIMING at a monster focuses it (→ name + HP bar);
    // the ~40° view cone still restricts it to the one under the crosshair
    registerInteractable({ id: `mob-${m.id}`, kind: 'npc', x: m.x, z: m.z, labelY: cfg.h, radius: 16, focusName: () => t(`dream.dungeon.${def.nameKey}`) })
    monsterIds.push(m.id)
    monsterKind.set(m.id, m.kind)
  }
}

// ─── chests + portals ────────────────────────────────────────────────────────
const rng32 = (seed: number): (() => number) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
const rollDungeonLoot = (id: string, valuable: boolean): InvEntry[] => {
  const rng = rng32(id.split('').reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261))
  const out: InvEntry[] = [{ id: 'gold', count: (valuable ? 60 : 20) + Math.floor(rng() * (valuable ? 80 : 40)) }]
  out.push({ id: rng() < 0.5 ? 'potionHp' : 'potionMana', count: 1 + (valuable ? 1 : 0) })
  if (rng() < 0.6) out.push({ id: rng() < 0.5 ? 'arrow' : 'bolt', count: 5 + Math.floor(rng() * 8) })
  if (valuable) out.push({ id: rng() < 0.5 ? 'swordShort' : 'scrollReturn', count: 1 })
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

const setupContentEntities = (w: DungeonWorld): void => {
  for (const c of w.chests) {
    defineMobsi({ id: c.id, kind: 'chest', loot: rollDungeonLoot(c.id, c.valuable) })
    buildChestMeshAt(c.id, c.x, c.z, c.valuable)
    registerInteractable({
      id: c.id, kind: 'mobsi', x: c.x, z: c.z + 0.6, labelY: 1, radius: 2,
      focusName: () => t('dream.mobsi.chest'),
      prompt: () => t('dream.actions.open'),
      onInteract: () => { openChestLid(c.id); tryOpenMobsi(c.id); containerTarget.value = c.id; showContainer.value = true; if (document.pointerLockElement) document.exitPointerLock() }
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

const anyPanelOpen = computed(() => showInventory.value || showSheet.value || showJournal.value || showSettings.value || showContainer.value || dead.value)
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

const onGameKey = (e: KeyboardEvent): void => {
  const tgt = e.target
  if (tgt instanceof HTMLElement && ['INPUT', 'TEXTAREA', 'SELECT'].includes(tgt.tagName)) return
  const action = actionForEvent(e)
  if (!action || action === 'camera' || action === 'sprint' || action === 'lookBack') return
  const exitLock = (v: boolean): void => { if (v && document.pointerLockElement) document.exitPointerLock() }
  e.preventDefault()
  switch (action) {
    case 'inventory': showInventory.value = !showInventory.value; exitLock(showInventory.value); break
    case 'character': showSheet.value = !showSheet.value; exitLock(showSheet.value); break
    case 'journal': showJournal.value = !showJournal.value; exitLock(showJournal.value); break
    case 'settings': showSettings.value = !showSettings.value; exitLock(showSettings.value); break
    case 'torch': torchDrawn.value = !torchDrawn.value; break
    case 'sneak': if (engine) toast(engine.toggleSneak() ? t('dream.ai.sneakOn') : t('dream.ai.sneakOff')); break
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
// a Scroll of Return used here just re-centres us at the entrance
const offTravel = gameEvents.on('travel', ({ dest }) => { if (dest === 'dungeon' && engine && world) { engine.player.x = world.entrance.x; engine.player.z = world.entrance.z - 2; toast(t('dream.dungeon.returned')) } })

let torchPhase = 0

onMounted(() => {
  const canvas = canvasRef.value
  if (!canvas) return
  engine = new DreamEngine(canvas, [], {
    onShardCollected: () => {},
    onNpcNear: () => {},
    onTick: (dt) => {
      updateProjectiles(dt)
      for (const a of fightManager.all()) { const tg = getTarget(a.targetId); if (tg && tg.state !== 'dead') { tg.x = a.agent.x; tg.z = a.agent.z } }
      tickFires(dt)
      tickPortals(dt)
      tickMonsterAggro(dt) // warn-then-charge before the fight manager takes over
      fightManager.tick(dt)
      // stop monsters from piling onto the same spot (plane-overlap flicker)
      separateBodies([...monsterAgents.entries()].filter(([id]) => getTarget(id)?.state === 'alive').map(([id, agent]) => ({ body: agent, r: BIG_BEASTS.has(monsterKind.get(id)!) ? 0.9 : 0.55 })))
      for (const f of fightManager.all()) { const tg = getTarget(f.targetId); if (tg && tg.state !== 'dead') { tg.x = f.agent.x; tg.z = f.agent.z } }
      // keep monster focus interactables on their agents
      for (const id of monsterIds) { const it = getInteractable(`mob-${id}`); const f = fightManager.get(id); if (it && f) { it.x = f.agent.x; it.z = f.agent.z } }
      agentSprites?.setCamera(engine!.player.x, engine!.player.z)
      agentSprites?.update(dt)
      thirdPersonView.value = engine!.isThirdPerson()
      if (world?.theme === 'cave') {
        torchPhase += dt * 9
        world.torches.forEach((fl, i) => { (fl.material as THREE.MeshBasicMaterial).opacity = 0.8 + 0.2 * Math.sin(torchPhase + i) })
      } else {
        setSkyTime(world?.theme === 'mountain' ? 0.55 : 0.12) // dusk in the peaks, day in the forest
      }
    },
    onFocusChange,
    onFocusScreen,
    onAfterRender: projectEnemyBars
  }, () => buildDungeonWorld(floor))
  world = engine.getWorld() as DungeonWorld
  if (import.meta.env.DEV) validateWorld(`dungeon-f${floor}`, world.colliders)
  colliderOverlay = makeColliderOverlay(world.colliders)
  colliderOverlay.visible = debugMode.value
  world.group.add(colliderOverlay)
  recordFloor(floor)
  agentSprites = new AgentSpriteSet(world.group, world.billboards)
  // arrive just inside the entrance, facing into the cave
  engine.player.x = world.entrance.x
  engine.player.z = world.entrance.z - 2
  engine.player.yaw = Math.PI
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
  spawnMonsters(world)
  setupContentEntities(world)
  for (const f of world.forage) spawnForage(engine, f.kind, f.x, f.z, {
    label: () => t(`dream.items.${itemDef(forageItemId(f.kind))?.nameKey ?? ''}`),
    prompt: () => `[E] ${t('dream.actions.pickUp')}`
  })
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
    previewLoot: (id: string) => rollCorpseLoot(id)
  }
  startGameplay()
  cheatDispose = installCheatListener((on) => toast(on ? 'Cheat mode ON — focus shows object names' : 'Cheat mode OFF'))
  document.addEventListener('pointerlockchange', onPointerLockChange)
  window.addEventListener('keydown', onGameKey, { capture: true })
})

onUnmounted(() => {
  stopGameplay()
  cheatDispose?.()
  offTravel()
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
      div.absolute.inset-0.pointer-events-none.dg-dark(:class="{ 'dg-lit': torchDrawn }")
      div.absolute.inset-0.pointer-events-none.dg-vignette
      div.absolute.inset-0.pointer-events-none.dg-torchglow(v-if="torchDrawn")

    //- off-hand torch viewmodel (left hand), shown while a torch is lit
    div.torch-vm(v-if="torchDrawn && !thirdPersonView")
      div.torch-stick
      div.torch-flame

    div.absolute.inset-0.pointer-events-none
      div.dg-crosshair.absolute(class="left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2")
      div.dg-text.absolute(class="!text-xs" style="top:calc(1rem + env(safe-area-inset-top,0px));left:calc(1rem + env(safe-area-inset-left,0px))") {{ floorTitle }}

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

      //- weapon icon + charge
      div.absolute(v-if="weaponIconSrc" style="bottom:calc(4.2rem + env(safe-area-inset-bottom,0px));left:calc(1rem + env(safe-area-inset-left,0px))")
        img.dg-weapon(:src="weaponIconSrc" alt="")
        div.dg-charge(v-if="charging")

      //- first-person MELEE: the player's arm + sword, slashing on attack
      div.dg-fpweapon(v-show="armed && weaponMode === 'melee' && !thirdPersonView" :class="{ 'dg-slash': vmSwinging }")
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

      //- toasts
      div.absolute.left-0.right-0.flex.flex-col.items-center.gap-1(class="top-[62%]")
        div.dg-bubble(v-for="tst in toasts" :key="tst.id" class="!text-xs") {{ tst.text }}

      div.dg-text.absolute.left-0.right-0.text-center.animate-pulse(v-if="!isTouch && !isPointerLocked && !anyPanelOpen" class="top-[58%]") {{ t('dream.clickToLook') }}

      //- hotbar
      div.absolute.flex.gap-1(style="bottom:calc(0.6rem + env(safe-area-inset-bottom,0px));left:50%;transform:translateX(-50%)")
        div.hotbar-slot(v-for="s in 4" :key="s" :class="{ 'hotbar-empty': hotbarCount(s - 1) === 0 }")
          div.hotbar-key F{{ s }}
          img.hotbar-icon(v-if="hotbarItem(s - 1)" :src="prependBaseUrl(`/images/dream/item-${itemDef(hotbarItem(s - 1)).icon}${detailAssetSuffix}.png`)" alt="")
          span.hotbar-count(v-if="hotbarCount(s - 1) > 0") {{ hotbarCount(s - 1) }}

    InventoryPanel(:open="showInventory" @close="showInventory = false")
    CharacterSheet(:open="showSheet" @close="showSheet = false")
    JournalPanel(:open="showJournal" @close="showJournal = false")
    SettingsMenu(:open="showSettings" @close="showSettings = false" @exit="onExitGame")
    ContainerPanel(:open="showContainer" :mobsi-id="containerTarget" :title-key="containerTarget && containerTarget.startsWith('corpse-') ? 'dream.dungeon.plunder' : 'dream.mobsi.chest'" @close="onContainerClose" @taken="toast")

    Transition(name="dg-fade")
      div.fixed.inset-0.flex.items-center.justify-center.pointer-events-auto(v-if="dead" class="z-[130] bg-black/85")
        div.dg-text(class="!text-2xl text-[#c33]") {{ t('dream.dungeon.defeated') }}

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
.dg-dark.dg-lit
  opacity: 0.28 // torchlight lifts the gloom
.dg-vignette
  background: radial-gradient(ellipse 60% 55% at 50% 55%, rgba(255,150,60,0.14) 0%, transparent 60%), radial-gradient(ellipse 120% 120% at 50% 50%, transparent 45%, rgba(0,0,0,0.7) 100%)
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
.dg-bubble
  font-family: 'Courier New', ui-monospace, monospace
  font-weight: 700
  font-size: 0.8rem
  color: #f4f1e4
  background: rgba(20,16,12,0.8)
  border: 1px solid rgba(232,178,58,0.4)
  border-radius: 0.4rem
  padding: 0.15rem 0.6rem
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
