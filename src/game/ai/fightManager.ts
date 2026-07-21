import type { NpcAgent } from './agent'
import {
  decideMove,
  newFighterVars,
  moveDamageMult,
  fighterReach,
  TACTICS,
  type FightTactic,
  type FightMove,
  type FighterVars
} from './fightAi'
import { getTarget, applyHit, type CombatTarget } from '../combat/targets'
import { segmentBlocked, type Aabb } from '@/dream/worldKit'
import type { DamageType } from '../defs/ItemDef'

/**
 * Fight manager — drives NPC fighters through Gothic's combat decision
 * matrix on the P3 damage pipeline. Each fighter picks a move every
 * decision tick, repositions/attacks accordingly, and shares a per-side
 * "attack token" so groups circle instead of piling in (design doc: one
 * attacks, the others strafe / flank).
 *
 * Targets are either the player (via a damage callback) or another fighter
 * (resolved through the combat-target registry, so NPC-vs-NPC works and is
 * measurable).
 */

// Tightened from 0.75s: with the ~35% longer reach below, the old interval
// left an awkward beat where a monster stood in range doing nothing between
// decisions — it now re-rolls closer to how quickly the player can chain swings.
const DECISION_INTERVAL = 0.6
const MOVE_DURATION = 0.5
const ATTACK_WINDUP = 0.25
// HEAVY LUNGE — the leaping chase-attack. A longer windup than a normal swing
// so the leap has time to cross the gap before the blow lands; a big speed
// multiplier so it visibly JUMPS in. Only armed in the band just outside melee.
const LUNGE_WINDUP = 0.4
const LUNGE_SPEED_MULT = 2.8
const LUNGE_REACH_BONUS = 4 // how far past normal reach a lunge can open from
/** Seconds between an archer's shots — long enough that the draw+loose animation
 *  reads and the volley doesn't overwhelm (matched by the scene's arrow). */
const RANGED_SHOOT_INTERVAL = 2.4
/** Fraction of reach a closing fighter stops short at — close enough to land
 *  hits and read as attacking, far enough that the sprite never clips the
 *  first-person camera. */
const STANDOFF_FRAC = 0.72
/** Hard floor on the standoff (m) so small-reach species (wolves) still keep a
 *  body's-worth of space out of the camera near-plane. */
const MIN_STANDOFF = 1.0
/** Hard CEILING on the standoff (m). A melee player's reach is ~1.5 m, so a mob
 *  that holds farther than this can't be hit back — it kites forever (the giant
 *  'beast' reach of 3.0 put mole-rats out at ~2.2 m, unreachable). Capping the
 *  HOLD distance here keeps every melee enemy inside a sword's swing, while the
 *  creature's own longer attack `reach` still lets it lunge in to bite. */
const MAX_STANDOFF = 1.4

export interface Fighter {
  agent: NpcAgent
  /** Combat-target id for THIS fighter (its own HP/armor). */
  targetId: string
  tactic: FightTactic
  damage: number
  /** The damage type THIS fighter's own attacks deal (blunt/strike/pierce/
   *  magic) — resolved against the player's per-type resist in `damagePlayer`.
   *  Defaults to `'strike'` (a bladed weapon) when omitted, matching every
   *  pre-existing caller that never set it (human town NPCs). */
  damageType?: DamageType
  /** 'player' or another fighter's targetId. */
  enemy: string
  vars: FighterVars
  /** True mid-swing (so the opponent's counter window can read it). */
  attacking: boolean
  parrying: boolean
  side: 'a' | 'b'
  active: boolean
  /** When true the fighter closes + menaces but never commits a hit (used for
   *  the town militia's "draw + approach" warning stage before they attack). */
  hold: boolean
  /** An ARCHER: holds at range and looses arrows instead of closing to melee.
   *  The scene owns the arrow (onFighterShoot → bow animation + projectile +
   *  damage), so a ranged fighter never calls damagePlayer directly. */
  ranged?: boolean
  /** Max distance (m) an archer will loose from; beyond it, it closes. */
  shootRange?: number
  /** Countdown to the next loose (s). */
  shootTimer?: number
  /** Fixed orbit direction for the `flank` move (assigned once on first use)
   *  — goblin-family flankers commit to one side instead of dithering like
   *  `strafe`, so several of them spread around the player from different
   *  angles rather than mirroring each other. */
  flankDir?: 1 | -1
  /** Consecutive `flank` moves without a strike — the commit counter that
   *  stops a flanker from circling forever (see the conversion in
   *  tickFighter: reached the flank/rear, or 2 full arcs → attack). */
  consecFlanks?: number
  /** A NATURAL lunger — a heavy predator (thorny bear / warg) that leaps into a
   *  heavy lunge the moment it is in range while approaching, not only to punish
   *  kiting. Non-lungers lunge only when the target is fleeing. */
  lunger?: boolean
  /** Distance to the target on the previous decision tick — a rising distance
   *  means the target is pulling away (hit-and-run), which arms the lunge. */
  lastDist?: number
  /** True during a committed lunge's leap window — `executeContinuous` dashes
   *  the fighter across the gap so the 1.5× hit connects. */
  lunging?: boolean
}

export interface FightManagerHooks {
  /** Player world position (for enemy = 'player'). */
  playerPos: () => { x: number; z: number }
  /** Player facing yaw (0 = −z), if the scene provides it — lets a FLANKER
   *  know when it has actually reached the player's flank/rear and should
   *  stop circling and strike. Optional: without it the flanker still
   *  commits after two full flank moves. */
  playerYaw?: () => number
  /** Deal raw damage to the player (routed through block/resist in P3). */
  damagePlayer: (raw: number, damageType?: DamageType) => void
  /** True while the player is mid-swing (fighter counter window). */
  playerAttacking: () => boolean
  /** A fighter committed an attack — the scene plays a lunge tell on its
   *  sprite so the incoming strike is readable. */
  onFighterAttack?: (targetId: string, move: FightMove) => void
  /** An ARCHER loosed a shot — the scene plays the bow draw+release on its
   *  sprite and spawns the arrow (which carries the damage to the player). */
  onFighterShoot?: (targetId: string) => void
  playSound?: (name: string, ratio?: number, pitch?: number) => void
  /** Solid world colliders — a strike is negated if a wall is between the
   *  attacker and its target (no hitting through walls). */
  worldColliders?: () => Aabb[]
}

class FightManager {
  private fighters: Fighter[] = []
  private hooks: FightManagerHooks | null = null
  /** Attack token per side — only the holder may commit an attack. */
  private token: Record<'a' | 'b', string | null> = { a: null, b: null }

  init(hooks: FightManagerHooks): void {
    this.hooks = hooks
  }

  add(f: Omit<Fighter, 'vars' | 'attacking' | 'parrying' | 'active' | 'hold'> & { hold?: boolean }): Fighter {
    const fighter: Fighter = { ...f, vars: newFighterVars(), attacking: false, parrying: false, active: true, hold: f.hold ?? false }
    this.fighters.push(fighter)
    return fighter
  }

  /** Flip a fighter between menace-only (hold) and full attack. */
  setHold(targetId: string, hold: boolean): void {
    const fr = this.get(targetId)
    if (fr) fr.hold = hold
  }

  /** Drop a single fighter (e.g. a town NPC that calmed down or died). */
  remove(targetId: string): void {
    const fr = this.get(targetId)
    if (fr) this.releaseToken(fr)
    this.fighters = this.fighters.filter((f) => f.targetId !== targetId)
  }

  clear(): void {
    this.fighters = []
    this.token = { a: null, b: null }
  }

  get(targetId: string): Fighter | undefined {
    return this.fighters.find((f) => f.targetId === targetId)
  }
  all(): Fighter[] { return this.fighters }

  /** True if this fighter is an active enemy currently menacing the player
   *  (used to show a life bar over a focused hostile monster/NPC). */
  hostileToPlayer(targetId: string): boolean {
    const fr = this.get(targetId)
    return !!fr && fr.active && fr.enemy === 'player'
  }

  private enemyPos(f: Fighter): { x: number; z: number } | null {
    if (f.enemy === 'player') return this.hooks?.playerPos() ?? null
    const et = getTarget(f.enemy)
    return et ? { x: et.x, z: et.z } : null
  }

  private enemyAttacking(f: Fighter): boolean {
    if (f.enemy === 'player') return this.hooks?.playerAttacking() ?? false
    return this.get(f.enemy)?.attacking ?? false
  }

  private enemyAlive(f: Fighter): boolean {
    if (f.enemy === 'player') return true
    const et = getTarget(f.enemy)
    return !!et && et.state === 'alive'
  }

  tick(dt: number): void {
    for (const f of this.fighters) {
      const self = getTarget(f.targetId)
      if (!self || self.state !== 'alive') { f.active = false; this.releaseToken(f); continue }
      // keep the combat target's position in sync with the moving agent so
      // the player's melee arc (findTargetsInArc) can actually connect
      self.x = f.agent.x
      self.z = f.agent.z
      if (!this.enemyAlive(f)) { this.releaseToken(f); continue }
      this.tickFighter(f, dt)
      // the fighter's move (close/strafe/flank) stepped the agent directly, so
      // eject it from any wall it drove into — no circling THROUGH walls (and no
      // dying in a sealed pocket where the corpse can't be looted). Re-sync the
      // combat target to the corrected position so the player's melee arc reads it.
      f.agent.resolveWalls()
      self.x = f.agent.x
      self.z = f.agent.z
    }
  }

  private releaseToken(f: Fighter): void {
    if (this.token[f.side] === f.targetId) this.token[f.side] = null
  }

  private tickFighter(f: Fighter, dt: number): void {
    const ep = this.enemyPos(f)
    if (!ep) return
    const dist = Math.hypot(ep.x - f.agent.x, ep.z - f.agent.z)
    // archers run a distinct behaviour: keep range and loose arrows
    if (f.ranged) { this.tickRanged(f, ep, dist, dt); return }
    const reach = fighterReach(f.agent)

    // resolve an in-progress move first
    f.vars.moveTimer -= dt
    if (f.vars.moveTimer > 0) {
      this.executeContinuous(f, ep, dist, dt)
      return
    }

    // Between committing a move and the next decision tick keep executing the
    // current move, so locomotion (close/strafe) advances smoothly instead of
    // freezing in the gap (MOVE_DURATION 0.5s < DECISION_INTERVAL 0.75s left a
    // ~0.25s stall that read as a slow stop-and-go hop). Only NEW tactical
    // decisions are gated on the decision timer; attack/parry/wait just re-face
    // the enemy here, so the token/windup timing is untouched.
    f.vars.decisionTimer -= dt
    if (f.vars.decisionTimer > 0) {
      this.executeContinuous(f, ep, dist, dt)
      return
    }
    f.vars.decisionTimer = DECISION_INTERVAL
    f.attacking = false
    f.parrying = false
    f.lunging = false

    const allyAttacking = this.token[f.side] !== null && this.token[f.side] !== f.targetId
    // arm the heavy lunge: in the band just outside melee, and either a natural
    // lunger (bear/warg) or the target is fleeing (hit-and-run) — and only if the
    // attack token is free (a lunge IS an attack). Track distance for the flee test.
    const fleeing = dist > (f.lastDist ?? dist) + 0.03
    f.lastDist = dist
    const tokenFree = this.token[f.side] === null || this.token[f.side] === f.targetId
    const canLunge = !f.hold && tokenFree &&
      dist > reach + 0.5 && dist <= reach + LUNGE_REACH_BONUS && (f.lunger || fleeing)
    let move = decideMove({
      dist,
      reach,
      targetAttacking: this.enemyAttacking(f),
      allyAttacking,
      canLunge,
      tactic: f.tactic,
      rng: Math.random
    })
    // FLANKER COMMIT — the arc must END in a strike. A flanker that keeps
    // rolling `flank` would orbit a braced player forever (the goblin
    // "circles and never attacks" defect): once it has reached the player's
    // flank/rear (≳70° off their facing), or finished two full flank moves,
    // its next flank converts into the attack the circling was FOR.
    if (move === 'flank') {
      f.consecFlanks = (f.consecFlanks ?? 0) + 1
      const onFlank = ((): boolean => {
        if (f.enemy !== 'player' || !this.hooks?.playerYaw) return false
        const yaw = this.hooks.playerYaw()
        const fx = -Math.sin(yaw), fz = -Math.cos(yaw) // player forward
        const dx = f.agent.x - ep.x, dz = f.agent.z - ep.z
        const d = Math.hypot(dx, dz) || 1
        return (dx * fx + dz * fz) / d < 0.35 // beside or behind the player
      })()
      if (!f.hold && dist <= reach && tokenFree && (onFlank || (f.consecFlanks ?? 0) > 2)) {
        move = 'attack'
      }
    }
    if (move === 'attack' || move === 'whirl' || move === 'lunge') f.consecFlanks = 0
    // menace-only fighters close in and posture but never land a blow
    if (f.hold && (move === 'attack' || move === 'whirl')) move = 'close'
    f.vars.currentMove = move
    f.vars.counts[move] += 1
    f.vars.moveTimer = MOVE_DURATION

    switch (move) {
      case 'attack':
      case 'whirl': {
        // only the token holder commits an attack (group circling)
        if (this.token[f.side] === null || this.token[f.side] === f.targetId) {
          this.token[f.side] = f.targetId
          f.attacking = true
          f.agent.setAnim('work')
          this.hooks?.onFighterAttack?.(f.targetId, move)
          window.setTimeout(() => this.landHit(f, move), ATTACK_WINDUP * 1000)
        } else {
          f.vars.currentMove = 'strafe'
        }
        break
      }
      case 'lunge': {
        // a heavy leaping attack: take the token, dash across the gap this move
        // window (executeContinuous), and land a 1.5× hit a beat later
        if (this.token[f.side] === null || this.token[f.side] === f.targetId) {
          this.token[f.side] = f.targetId
          f.attacking = true
          f.lunging = true
          f.agent.setAnim('work')
          this.hooks?.onFighterAttack?.(f.targetId, 'lunge')
          window.setTimeout(() => this.landHit(f, 'lunge'), LUNGE_WINDUP * 1000)
        } else {
          f.vars.currentMove = 'close'
        }
        break
      }
      case 'parry':
        f.parrying = true
        f.agent.setAnim('idle')
        break
      case 'strafe':
      case 'flank':
        f.agent.setAnim('walk')
        break
      case 'close':
        f.agent.setAnim('walk')
        break
      case 'wait':
        f.agent.setAnim('idle')
        this.releaseToken(f)
        break
    }
  }

  /** Archer behaviour: face the target, hold at a comfortable range (kite away
   *  if crowded, close if too far), and loose an arrow on a cooldown when it has
   *  a clear line. The shot itself (bow animation + arrow + damage) is the
   *  scene's job via `onFighterShoot` — the arrow carries the hit, not this. */
  private tickRanged(f: Fighter, ep: { x: number; z: number }, dist: number, dt: number): void {
    const RANGE = f.shootRange ?? 18
    const MIN = 5 // back-pedal if the target closes inside this
    const IDEAL = 9 // the range an archer tries to hold
    // always face the target (so the yaw-oriented bow points at it)
    f.agent.yaw = Math.atan2(-(ep.x - f.agent.x), -(ep.z - f.agent.z))
    f.shootTimer = (f.shootTimer ?? RANGED_SHOOT_INTERVAL * 0.5) - dt
    const away = { x: f.agent.x - ep.x, z: f.agent.z - ep.z }
    const d = Math.hypot(away.x, away.z) || 1
    if (dist < MIN) {
      // crowded — retreat to hold the range (kite)
      f.agent.anim = 'walk'
      this.stepToward(f, ep.x + (away.x / d) * IDEAL, ep.z + (away.z / d) * IDEAL, dt, f.agent.runSpeed)
    } else if (dist > RANGE) {
      // too far to hit — close the gap
      f.agent.anim = 'walk'
      this.stepToward(f, ep.x - (away.x / d) * IDEAL, ep.z - (away.z / d) * IDEAL, dt, f.agent.walkSpeed)
    } else {
      f.agent.anim = 'idle'
      if (!f.hold && f.shootTimer <= 0) {
        // no shooting through a wall
        const cols = this.hooks?.worldColliders?.()
        if (!cols || !segmentBlocked(f.agent.x, f.agent.z, ep.x, ep.z, cols)) {
          f.shootTimer = RANGED_SHOOT_INTERVAL
          this.hooks?.onFighterShoot?.(f.targetId)
        }
      }
    }
  }

  /** Distance a fighter holds off the enemy at — close enough to land hits and
   *  read as attacking, far enough that the sprite never clips the first-person
   *  camera (hard floor keeps small-reach species out of the near-plane). */
  private standoffFor(f: Fighter): number {
    return Math.min(Math.max(fighterReach(f.agent) * STANDOFF_FRAC, MIN_STANDOFF), MAX_STANDOFF)
  }

  private executeContinuous(f: Fighter, ep: { x: number; z: number }, dist: number, dt: number): void {
    const move = f.vars.currentMove
    const standoff = this.standoffFor(f)
    if (move === 'lunge') {
      // LEAP across the gap: dash straight at the enemy, fast, until inside reach
      // (the sprite's forward lunge pop + this speed read as a jump). Stop short
      // by the standoff so it doesn't bury the camera.
      if (dist > standoff) {
        const dx = ep.x - f.agent.x, dz = ep.z - f.agent.z, d = Math.hypot(dx, dz) || 1
        this.stepToward(f, ep.x - (dx / d) * standoff, ep.z - (dz / d) * standoff, dt, f.agent.runSpeed * LUNGE_SPEED_MULT)
      } else {
        f.agent.yaw = Math.atan2(-(ep.x - f.agent.x), -(ep.z - f.agent.z))
      }
    } else if (move === 'close') {
      // approach a point `standoff` short of the enemy. Tightened from reach*0.9
      // so big beasts close to a visibly-attacking distance instead of hovering
      // ~2m out.
      if (dist > standoff + 0.05) {
        const dx = ep.x - f.agent.x
        const dz = ep.z - f.agent.z
        const d = Math.hypot(dx, dz) || 1
        this.stepToward(f, ep.x - (dx / d) * standoff, ep.z - (dz / d) * standoff, dt, f.agent.runSpeed)
      } else {
        f.agent.yaw = Math.atan2(-(ep.x - f.agent.x), -(ep.z - f.agent.z))
      }
    } else if (move === 'strafe') {
      // Sidestep tangentially, THEN snap the fighter back onto the standoff
      // circle. A straight tangent step is a chord that quietly shrinks the
      // radius every tick, so continuous strafing used to spiral the fighter
      // into the first-person camera; clamping the radius each tick makes it
      // orbit at `standoff` instead — keeps small/wolf monsters off the camera.
      const dir = (f.vars.counts.strafe % 2 === 0) ? 1 : -1
      const ang = Math.atan2(ep.z - f.agent.z, ep.x - f.agent.x) + Math.PI / 2
      this.stepToward(f, f.agent.x + Math.cos(ang) * dir * 2, f.agent.z + Math.sin(ang) * dir * 2, dt, f.agent.walkSpeed)
      // Radius management, asymmetric so a strafing mob comes to MELEE range and
      // stays hittable rather than kiting: if it drifts OUT past the standoff it
      // is drawn gently back IN (so it orbits at a reachable ~1.4 m, not ~1.9 m);
      // if it ends up inside the camera-safety floor it is nudged straight out to
      // that floor. It is NEVER pushed out to the full standoff when the player
      // closes in — that was the flee that made mole-rats unhittable.
      const rdx = f.agent.x - ep.x
      const rdz = f.agent.z - ep.z
      const r = Math.hypot(rdx, rdz)
      if (r > 1e-4 && r < MIN_STANDOFF) {
        f.agent.x = ep.x + (rdx / r) * MIN_STANDOFF
        f.agent.z = ep.z + (rdz / r) * MIN_STANDOFF
      } else if (r > standoff) {
        const pull = Math.min(1, dt * 3) // gentle draw-in onto the hold ring (never a snap)
        f.agent.x += (ep.x + (rdx / r) * standoff - f.agent.x) * pull
        f.agent.z += (ep.z + (rdz / r) * standoff - f.agent.z) * pull
      }
      f.agent.yaw = Math.atan2(-(ep.x - f.agent.x), -(ep.z - f.agent.z))
    } else if (move === 'flank') {
      // COMMITTED circling (the goblin family's tactic): step tangentially
      // around the target from a FIXED side (never alternating like
      // `strafe`), at running speed, with the standoff ring approached
      // gently rather than snapped onto — so it reads as running an arc
      // around the player, not teleporting into position.
      if (f.flankDir === undefined) f.flankDir = Math.random() < 0.5 ? 1 : -1
      const ang = Math.atan2(ep.z - f.agent.z, ep.x - f.agent.x) + (Math.PI / 2) * f.flankDir
      this.stepToward(f, f.agent.x + Math.cos(ang) * 2.4, f.agent.z + Math.sin(ang) * 2.4, dt, f.agent.runSpeed)
      const rdx = f.agent.x - ep.x, rdz = f.agent.z - ep.z
      const r = Math.hypot(rdx, rdz)
      if (r > 1e-4 && Math.abs(r - standoff) > 0.15) {
        const pull = Math.min(1, dt * 3) // gentle radial correction onto the ring, never a snap
        f.agent.x += (ep.x + (rdx / r) * standoff - f.agent.x) * pull
        f.agent.z += (ep.z + (rdz / r) * standoff - f.agent.z) * pull
      }
      f.agent.yaw = Math.atan2(-(ep.x - f.agent.x), -(ep.z - f.agent.z))
    } else {
      // face the enemy while attacking/parrying/waiting
      f.agent.yaw = Math.atan2(-(ep.x - f.agent.x), -(ep.z - f.agent.z))
    }
  }

  private stepToward(f: Fighter, tx: number, tz: number, dt: number, speed: number): void {
    const dx = tx - f.agent.x
    const dz = tz - f.agent.z
    const d = Math.hypot(dx, dz) || 1
    const step = Math.min(d, speed * dt)
    f.agent.x += (dx / d) * step
    f.agent.z += (dz / d) * step
    f.agent.yaw = Math.atan2(-dx, -dz)
    f.agent.animPhase += dt * 6
  }

  private landHit(f: Fighter, move: FightMove): void {
    if (!f.active) return
    const ep = this.enemyPos(f)
    if (!ep) return
    const dist = Math.hypot(ep.x - f.agent.x, ep.z - f.agent.z)
    // a lunge lands from a touch farther out (it leapt in) — else normal reach
    const reachPad = move === 'lunge' ? 1.4 : 0.4
    if (dist > fighterReach(f.agent) + reachPad) { this.releaseToken(f); return }
    // no swinging through a wall — a solid collider between us negates the strike
    const cols = this.hooks?.worldColliders?.()
    if (cols && segmentBlocked(f.agent.x, f.agent.z, ep.x, ep.z, cols)) { this.releaseToken(f); return }
    const dmg = Math.round(f.damage * moveDamageMult(move))
    if (f.enemy === 'player') {
      this.hooks?.damagePlayer(dmg, f.damageType)
    } else {
      const enemyFighter = this.get(f.enemy)
      const et = getTarget(f.enemy)
      if (et) {
        // enemy parry negates the hit (P3 parry semantics)
        if (enemyFighter?.parrying) {
          this.hooks?.playSound?.('clash-5', 0.03, 1.1)
        } else {
          applyHit(et, dmg, false, undefined, f.damageType)
          this.hooks?.playSound?.('clash-1', 0.03, 0.9)
        }
      }
    }
    this.releaseToken(f)
  }
}

export const fightManager = new FightManager()

export { TACTICS }
export type { FightTactic, FightMove }

/** Build a combat target shell for an NPC fighter and register it. */
export interface FighterSpawn {
  id: string
  x: number
  z: number
  hp: number
  armor: number
  isHuman?: boolean
}
