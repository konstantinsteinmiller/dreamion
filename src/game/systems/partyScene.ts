import * as THREE from 'three'
import { NpcAgent } from '../ai/agent'
import { Waynet } from '../ai/waynet'
import type { AgentSpriteSet } from '../ai/agentSprites'
import { fightManager, TACTICS } from '../ai/fightManager'
import { separateBodies } from '../ai/separation'
import { registerTarget, getTarget, allTargets, applyHit, type CombatTarget } from '../combat/targets'
import { registerInteractable, unregisterInteractable } from '../interactables'
import { startDialogue } from './dialogue'
import { npcLookTextures } from './npcLooks'
import { playerStats } from '../stats'
import { guildRankIdx } from './guild'
import { gameEvents } from '../events'
import { spawnSummonAlly, type SummonedAlly } from '../ai/summonAlly'
import { surfaceHeightAt, type WalkSurface, type Aabb } from '@/dream/world'
import { isTownNpcDead, markTownNpcDead } from './townDead'
import { COMPANIONS, companionDef, companionStats, companionWeapon, COMPANION_MEZZ_Y, type CompanionDef } from '../data/companions'
import { partyMembers, isPartyMember, isBetrayed, betrayCompanion } from './party'
import { playSvm } from './svm'
import { setPpTarget } from './pickpocket'

/**
 * PARTY SCENE MANAGER — one owner for every companion body in a scene.
 *
 * A companion exists in one of two modes:
 *   • IDLE — standing on the guild mezzanine (WorldScene only), chatting with
 *     the others, talkable (recruit/quest topics in DIA_COMP_*).
 *   • FOLLOWER — in the party: trails the player 1.5 m apart along his WALKED
 *     PATH (a breadcrumb trail, so they take the route he took, not a
 *     straight line through walls), and fights via the fight manager
 *     (side 'a') anything that attacks the party or stands within 15 m.
 *
 * Scenes call `bindPartyScene` on mount, `tickParty(dt)` each frame and
 * `unbindPartyScene` on unmount. The party STATE lives in `party.ts`; this
 * module reacts to `party:changed` and rebuilds bodies live (join at the
 * guild → the idler shoulders his pack and falls in behind you).
 *
 * Betrayal wiring: every companion body is a registered combat TARGET
 * (isHuman) — a KO or kill BY THE PLAYER flips the permanent `betrayed` flag
 * (party.ts). Death also marks townDead so the body never respawns.
 */

const FOLLOW_GAP = 1.5 // metres of walked path between bodies (G2 heel)
const ENGAGE_SIGHT = 15 // companions provoke anything hostile inside this
const RETARGET_INTERVAL = 0.7
const NO_ENEMY = '__party-idle__'
const TRAIL_STEP = 0.35
const TRAIL_MAX = 320 // ≈ 112 m of path — plenty for 3 followers

interface PartySceneCtx {
  sceneKey: 'world' | 'dungeon'
  sprites: AgentSpriteSet
  worldGroup: THREE.Group
  colliders: Aabb[]
  surfaces: WalkSurface[]
  playerPos: () => { x: number; z: number }
  playSound?: (name: string, ratio?: number, pitch?: number) => void
  toast?: (text: string) => void
  /** Localised strings the module needs (scene-side i18n, like setDoorTexts). */
  texts: () => { talk: string; betrayed: string }
}

interface CompanionBody {
  def: CompanionDef
  agent: NpcAgent
  mode: 'idle' | 'follower'
  unregisterTarget: () => void
  iid: string
  /** guards the betray flow so a monster killing a companion is not betrayal */
  lastHitByPlayer: boolean
}

let ctx: PartySceneCtx | null = null
let bodies = new Map<string, CompanionBody>()
let trail: Array<{ x: number; z: number }> = []
let retargetT = 0
let chatT = 6
let healT = 0
let healerSummon: SummonedAlly | null = null
let offPartyChanged: (() => void) | null = null

/** The player last touched this companion (scenes call from their hit path —
 *  the ONLY way a ko/death counts as the player's doing). */
export const notePlayerHitCompanion = (id: string): void => {
  const b = bodies.get(id)
  if (b) b.lastHitByPlayer = true
}

const spawnBody = (def: CompanionDef, mode: 'idle' | 'follower'): void => {
  if (!ctx || bodies.has(def.id)) return
  if (isTownNpcDead(def.id)) return // a killed companion stays gone
  const p = ctx.playerPos()
  const x = mode === 'idle' ? def.spot.x : p.x - 0.6
  const z = mode === 'idle' ? def.spot.z : p.z + 1.2
  const y = mode === 'idle' ? COMPANION_MEZZ_Y : surfaceHeightAt(ctx.surfaces, x, z, 0)
  const agent = new NpcAgent({ id: def.id, x, z, y, waynet: new Waynet(), species: 'human', walkSpeed: 2.3, runSpeed: 5.2 })
  agent.colliders = ctx.colliders
  agent.surfaces = ctx.surfaces
  agent.yaw = mode === 'idle' ? Math.PI : 0
  const [idle, walkTex, backTex] = npcLookTextures(def.look)
  ctx.sprites.add(agent, idle, walkTex, 0.95, 1.55, backTex, companionWeapon(def.id), true, !!def.ranged)
  ctx.sprites.setTint(def.id, def.tint)
  const st = companionStats(def.id, guildRankIdx.value, playerStats.value.level)
  const unregister = registerTarget({
    id: def.id, x, z, hpMax: st.hp, hp: st.hp, armor: st.armor, isHuman: true, state: 'alive',
    onStateChange: (s) => onCompanionState(def.id, s)
  })
  fightManager.add({
    agent, targetId: def.id, tactic: TACTICS[st.tactic === 'guard' ? 'fighter' : st.tactic === 'brute' ? 'fighter' : 'flanker'] ?? TACTICS.fighter!,
    damage: st.damage, enemy: NO_ENEMY, side: 'a',
    ranged: !!def.ranged, shootRange: st.shootRange
  })
  const iid = `party-${def.id}`
  registerInteractable({
    id: iid, kind: 'npc', x: agent.x, z: agent.z, y: mode === 'idle' ? COMPANION_MEZZ_Y : 0, labelY: 1.8, radius: 3.4,
    focusName: () => def.name,
    prompt: () => `[E] ${ctx?.texts().talk ?? 'Talk'}`,
    onInteract: () => {
      if (document.pointerLockElement) document.exitPointerLock()
      agent.yaw = Math.atan2(-((ctx?.playerPos().x ?? 0) - agent.x), -((ctx?.playerPos().z ?? 0) - agent.z))
      setPpTarget(def.id) // companions can be robbed — and never forgive it
      startDialogue({ npcId: def.id, npcName: def.name })
    }
  })
  bodies.set(def.id, { def, agent, mode, unregisterTarget: unregister, iid, lastHitByPlayer: false })
}

const removeBody = (id: string): void => {
  const b = bodies.get(id)
  if (!b) return
  fightManager.remove(id)
  b.unregisterTarget()
  ctx?.sprites.remove(id)
  unregisterInteractable(b.iid)
  bodies.delete(id)
}

/** KO/death of a companion — betrayal ONLY when the player's own hand did it. */
const onCompanionState = (id: string, s: CombatTarget['state']): void => {
  const b = bodies.get(id)
  if (!b) return
  if (s === 'ko' || s === 'dead') {
    fightManager.remove(id) // stops fighting either way
    if (b.lastHitByPlayer && betrayCompanion(id)) {
      ctx?.toast?.(ctx.texts().betrayed)
      playSvm('SVM_PARTY_BETRAYED', { speaker: b.def.name, x: b.agent.x, z: b.agent.z })
    }
    if (s === 'dead') {
      markTownNpcDead(id)
      removeBody(id)
    } else {
      // KO: crumple + recover visuals; a betrayed one walks out of the party
      ctx?.sprites.startKnockout?.(id, 6000, () => {
        const tg = getTarget(id)
        if (tg) { tg.hp = Math.max(1, Math.round(tg.hpMax * 0.25)); tg.state = 'alive' }
      })
    }
  }
}

/** Rebuild bodies from the party state (join/leave/betray all funnel here). */
const syncBodies = (): void => {
  if (!ctx) return
  // drop bodies whose mode no longer matches
  for (const [id, b] of [...bodies]) {
    const want: 'idle' | 'follower' | null =
      isPartyMember(id) ? 'follower' : ctx.sceneKey === 'world' ? 'idle' : null
    if (want === null || want !== b.mode) removeBody(id)
  }
  // spawn what's missing
  for (const def of COMPANIONS) {
    if (bodies.has(def.id)) continue
    if (isPartyMember(def.id)) spawnBody(def, 'follower')
    else if (ctx.sceneKey === 'world') spawnBody(def, 'idle') // betrayed ones idle too — angry, unhirable
  }
}

export const bindPartyScene = (c: PartySceneCtx): void => {
  ctx = c
  bodies = new Map()
  trail = []
  retargetT = 0
  healT = 0
  const p = c.playerPos()
  trail.push({ x: p.x, z: p.z })
  syncBodies()
  offPartyChanged = gameEvents.on('party:changed', () => syncBodies())
}

export const unbindPartyScene = (): void => {
  offPartyChanged?.()
  offPartyChanged = null
  for (const id of [...bodies.keys()]) removeBody(id)
  healerSummon?.despawn(false)
  healerSummon = null
  ctx = null
}

// ── the follow trail ─────────────────────────────────────────────────────────
const recordTrail = (): void => {
  if (!ctx) return
  const p = ctx.playerPos()
  const head = trail[trail.length - 1]!
  if (Math.hypot(p.x - head.x, p.z - head.z) >= TRAIL_STEP) {
    trail.push({ x: p.x, z: p.z })
    if (trail.length > TRAIL_MAX) trail.splice(0, trail.length - TRAIL_MAX)
  }
}

/** The point `dist` metres BEHIND the player along his walked path. */
const trailPointAt = (dist: number): { x: number; z: number } => {
  const p = ctx!.playerPos()
  let prev = { x: p.x, z: p.z }
  let acc = 0
  for (let i = trail.length - 1; i >= 0; i--) {
    const pt = trail[i]!
    const seg = Math.hypot(pt.x - prev.x, pt.z - prev.z)
    if (acc + seg >= dist) {
      const t = (dist - acc) / (seg || 1)
      return { x: prev.x + (pt.x - prev.x) * t, z: prev.z + (pt.z - prev.z) * t }
    }
    acc += seg
    prev = pt
  }
  return prev
}

// ── combat targeting ─────────────────────────────────────────────────────────
const isFoe = (t: CombatTarget): boolean =>
  t.state === 'alive' && !t.isHuman && t.id !== 'player' && !t.id.startsWith('summon') && !bodies.has(t.id)

/** Pick work for every follower: monsters already hostile to the player, or —
 *  in the dungeon — anything alive within 15 m of any party body. In town the
 *  party only DEFENDS (companions must never start a brawl with the militia
 *  or hunt the night wildlife on their own). */
const retarget = (): void => {
  if (!ctx) return
  const p = ctx.playerPos()
  const partyPts = [{ x: p.x, z: p.z }, ...[...bodies.values()].filter((b) => b.mode === 'follower').map((b) => ({ x: b.agent.x, z: b.agent.z }))]
  // everything currently attacking the player
  const attackers = new Set<string>()
  for (const f of fightManager.all()) if (f.enemy === 'player') attackers.add(f.targetId)
  const candidates = allTargets().filter((t) => {
    if (!isFoe(t)) return false
    if (attackers.has(t.id)) return true
    if (ctx!.sceneKey !== 'dungeon') return false
    return partyPts.some((pt) => Math.hypot(t.x - pt.x, t.z - pt.z) <= ENGAGE_SIGHT)
  })
  for (const b of bodies.values()) {
    if (b.mode !== 'follower' || b.def.role === 'healer') continue
    const f = fightManager.get(b.def.id)
    if (!f) continue
    const cur = f.enemy !== NO_ENEMY ? getTarget(f.enemy) : undefined
    // drop a dead/vanished/too-far target
    if (f.enemy !== NO_ENEMY && (!cur || cur.state !== 'alive' || Math.hypot(cur.x - p.x, cur.z - p.z) > ENGAGE_SIGHT + 10)) {
      f.enemy = NO_ENEMY
    }
    if (f.enemy === NO_ENEMY && candidates.length) {
      let best: CombatTarget | null = null
      let bestD = Infinity
      for (const t of candidates) {
        const d = Math.hypot(t.x - b.agent.x, t.z - b.agent.z)
        if (d < bestD) { bestD = d; best = t }
      }
      if (best) f.enemy = best.id
    }
  }
}

/** Companion ranged attack — scenes route their `onFighterShoot(id)` here for
 *  party ids. The shot resolves scene-agnostically: bow/cast anim + a beat,
 *  then the damage lands if both parties still stand (no projectile sim —
 *  the fight manager already checked the firing line). */
export const partyCompanionShoot = (id: string): boolean => {
  const b = bodies.get(id)
  if (!b || !ctx) return false
  const f = fightManager.get(id)
  if (!f || f.enemy === NO_ENEMY || f.enemy === 'player') return true
  const enemyId = f.enemy
  ctx.sprites.shoot?.(id)
  ctx.playSound?.(b.def.role === 'archer' ? 'clash-2' : 'level-up', 0.025, b.def.role === 'archer' ? 1.5 : 0.8)
  const dmg = f.damage
  const hitType = b.def.role === 'archer' ? 'pierce' : 'magic'
  window.setTimeout(() => {
    const et = getTarget(enemyId)
    const self = getTarget(id)
    if (!et || et.state !== 'alive' || !self || self.state !== 'alive') return
    applyHit(et, dmg, false, undefined, hitType)
  }, 420)
  return true
}

// ── healer behaviour: mend the hurt, call ONE beast ──────────────────────────
const tickHealer = (dt: number): void => {
  if (!ctx) return
  const healer = [...bodies.values()].find((b) => b.mode === 'follower' && b.def.role === 'healer')
  if (!healer) { healerSummon?.despawn(false); healerSummon = null; return }
  healT -= dt
  if (healerSummon?.done) healerSummon = null
  if (healT <= 0) {
    // the most-hurt party soul below 65% gets the light
    const rank = guildRankIdx.value
    const heal = 18 + rank * 6
    const hurtComp = [...bodies.values()]
      .filter((b) => b.mode === 'follower')
      .map((b) => getTarget(b.def.id))
      .filter((t): t is CombatTarget => !!t && t.state === 'alive' && t.hp < t.hpMax * 0.65)
      .sort((a, b2) => a.hp / a.hpMax - b2.hp / b2.hpMax)[0]
    const hpMax = playerStats.value.hpMax
    if (playerStats.value.hp > 0 && playerStats.value.hp < hpMax * 0.65 && (!hurtComp || playerStats.value.hp / hpMax <= hurtComp.hp / hurtComp.hpMax)) {
      playerStats.value.hp = Math.min(hpMax, playerStats.value.hp + heal)
      ctx.playSound?.('level-up', 0.03, 1.4)
      playSvm('SVM_PARTY_HEAL', { speaker: healer.def.name, x: healer.agent.x, z: healer.agent.z })
      healT = 8
    } else if (hurtComp) {
      hurtComp.hp = Math.min(hurtComp.hpMax, hurtComp.hp + heal)
      ctx.playSound?.('level-up', 0.03, 1.4)
      healT = 8
    } else {
      healT = 1.5 // idle re-check
    }
  }
  // ONE partner summon at a time, only while the party is actually fighting
  const fighting = [...bodies.values()].some((b) => {
    const f = fightManager.get(b.def.id)
    return f && f.enemy !== NO_ENEMY
  })
  if (fighting && !healerSummon) {
    healerSummon = spawnSummonAlly({
      summonId: 'wolf', x: healer.agent.x, z: healer.agent.z, duration: 30,
      sprites: ctx.sprites, worldGroup: ctx.worldGroup, playerPos: ctx.playerPos, playSound: ctx.playSound
    })
    playSvm('SVM_PARTY_SUMMON', { speaker: healer.def.name, x: healer.agent.x, z: healer.agent.z })
  }
  healerSummon?.tick(dt)
}

// ── ambient mezzanine chatter (idle mode, world scene) ───────────────────────
const tickChat = (dt: number): void => {
  if (!ctx || ctx.sceneKey !== 'world') return
  const idlers = [...bodies.values()].filter((b) => b.mode === 'idle' && !isBetrayed(b.def.id))
  if (idlers.length < 2) return
  chatT -= dt
  if (chatT > 0) return
  chatT = 9 + Math.random() * 8
  const speaker = idlers[Math.floor(Math.random() * idlers.length)]!
  const line = `SVM_PARTY_CHAT_${1 + Math.floor(Math.random() * 5)}`
  playSvm(line, { speaker: speaker.def.name, x: speaker.agent.x, z: speaker.agent.z })
  // face a random fellow while speaking
  const other = idlers.find((b) => b !== speaker)
  if (other) speaker.agent.yaw = Math.atan2(-(other.agent.x - speaker.agent.x), -(other.agent.z - speaker.agent.z))
}

// ── the per-frame drive ──────────────────────────────────────────────────────
export const tickParty = (dt: number): void => {
  if (!ctx) return
  recordTrail()
  retargetT -= dt
  if (retargetT <= 0) { retargetT = RETARGET_INTERVAL; retarget() }

  const followers = partyMembers.value.map((id) => bodies.get(id)).filter((b): b is CompanionBody => !!b)
  followers.forEach((b, i) => {
    const f = fightManager.get(b.def.id)
    const inCombat = !!f && f.enemy !== NO_ENEMY
    if (!inCombat) {
      // heel to the breadcrumb 1.5 m × (position in file) behind the player
      const want = trailPointAt(FOLLOW_GAP * (i + 1))
      const dx = want.x - b.agent.x
      const dz = want.z - b.agent.z
      const d = Math.hypot(dx, dz)
      if (d > 30) {
        // hopelessly dropped (a teleport, a portal hop, a scripted jump):
        // G2 companions simply reappear at your heel rather than jog a map
        b.agent.x = want.x
        b.agent.z = want.z
      } else if (d > 0.45) {
        const speed = d > 5 ? b.agent.runSpeed : b.agent.walkSpeed
        const step = Math.min(d, speed * dt)
        b.agent.x += (dx / d) * step
        b.agent.z += (dz / d) * step
        b.agent.yaw = Math.atan2(-dx, -dz)
        b.agent.anim = 'walk'
        b.agent.animPhase += dt * (speed > 3 ? 9 : 6)
      } else {
        b.agent.anim = 'idle'
        const p = ctx!.playerPos()
        b.agent.yaw = Math.atan2(-(p.x - b.agent.x), -(p.z - b.agent.z))
      }
    }
    // floors (dungeon ramps, guild stairs) + keep the combat target in sync
    b.agent.y = surfaceHeightAt(ctx!.surfaces, b.agent.x, b.agent.z, b.agent.y)
    const tg = getTarget(b.def.id)
    if (tg) { tg.x = b.agent.x; tg.z = b.agent.z }
  })
  // don't let followers stack on each other's breadcrumbs (or the player's heels)
  if (followers.length) {
    separateBodies(followers.map((b) => ({ body: b.agent, r: 0.42 })))
  }
  // idle bodies: keep interactable + target anchored (they don't move)
  for (const b of bodies.values()) {
    if (b.mode === 'idle') {
      const tg = getTarget(b.def.id)
      if (tg) { tg.x = b.agent.x; tg.z = b.agent.z }
    }
  }
  tickHealer(dt)
  tickChat(dt)
}

/** True while raid-loot splitting applies: a party is fielded AND we are in
 *  the dungeon (town storage chests are never tithed — see mobsi.ts). */
export const partyRaidLootActive = (): boolean =>
  !!ctx && ctx.sceneKey === 'dungeon' && partyMembers.value.length > 0

/** Live party ids with bodies in this scene (QA + scene hooks). */
export const partyBodies = (): Array<{ id: string; x: number; z: number; mode: string }> =>
  [...bodies.values()].map((b) => ({ id: b.def.id, x: +b.agent.x.toFixed(2), z: +b.agent.z.toFixed(2), mode: b.mode }))

export const isPartySceneBody = (id: string): boolean => bodies.has(id)
