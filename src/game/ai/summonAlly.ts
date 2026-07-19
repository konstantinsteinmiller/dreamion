import * as THREE from 'three'
import { NpcAgent } from './agent'
import { Waynet } from './waynet'
import type { AgentSpriteSet } from './agentSprites'
import { fightManager, TACTICS } from './fightManager'
import { registerTarget, getTarget } from '../combat/targets'

/**
 * Summoned allies (the `spell:summon` game event) — a conjured creature that
 * FOLLOWS the caster and fights whatever is actively fighting the player.
 *
 * It rides the existing systems end to end: an `NpcAgent` slab in the scene's
 * `AgentSpriteSet`, a `CombatTarget` (so the fight manager can position it and
 * enemies could, in principle, strike it down), and a fight-manager Fighter
 * whose `enemy` is re-aimed every ~0.7s at the nearest fighter currently
 * hostile to the player (`f.enemy === 'player'`). It never provokes anyone on
 * the player's behalf — it only answers aggression that already exists, so the
 * town's crime/justice logic is untouched. With no enemy it heels to the
 * caster. The despawn timer ALWAYS fires (the scene also despawns on unmount).
 */

export interface SummonAllyOpts {
  /** `SpellDef.summonId` — 'wolf' | 'icegolem'. */
  summonId: string
  x: number
  z: number
  /** Lifetime in seconds — despawn is unconditional when it runs out. */
  duration: number
  sprites: AgentSpriteSet
  /** Scene group the despawn puff is played in. */
  worldGroup: THREE.Group
  playerPos: () => { x: number; z: number }
  playSound?: (name: string, ratio?: number, pitch?: number) => void
}

/** Non-existent target id — parks the ally's Fighter (enemyAlive() = false),
 *  so the fight manager leaves it alone while it heels to the caster. */
const NO_ENEMY = '__summon-idle__'
const RETARGET_INTERVAL = 0.7
/** Only engage hostiles within this range of the CASTER (an ally that darts
 *  across the map after any brawl reads as broken, not helpful). */
const ENGAGE_RANGE = 22
const FOLLOW_DIST = 2.8

interface AllyStats {
  species: 'wolf' | 'beast'
  tex: string
  walk: string
  w: number
  h: number
  tint: number
  hp: number
  armor: number
  damage: number
  tactic: string
  walkSpeed?: number
  runSpeed?: number
}

/** The ice golem reuses the dungeon boss's presentation: the 'beast' slab at
 *  golem bulk with the glacier ice tint (see DungeonScene's iceGolem fallback);
 *  slow on its feet, but each blow lands far harder than the wolf's. */
const ALLY_STATS: Record<string, AllyStats> = {
  wolf: { species: 'wolf', tex: 'wolf', walk: 'wolf-walk', w: 1.3, h: 0.85, tint: 0xa8ccff, hp: 120, armor: 3, damage: 20, tactic: 'wolf' },
  icegolem: { species: 'beast', tex: 'beast', walk: 'beast', w: 2.6, h: 1.8, tint: 0x9fd8ff, hp: 400, armor: 8, damage: 60, tactic: 'master', walkSpeed: 1.2, runSpeed: 2.2 }
}

let seq = 0

export class SummonedAlly {
  readonly id: string
  /** True once despawned — the scene drops its handle then. */
  done = false
  private remaining: number
  private retargetTimer = 0
  private readonly agent: NpcAgent
  private readonly unregister: () => void
  private readonly opts: SummonAllyOpts

  constructor(opts: SummonAllyOpts) {
    this.opts = opts
    this.id = `summon-${opts.summonId}-${++seq}`
    this.remaining = opts.duration
    const st = ALLY_STATS[opts.summonId] ?? ALLY_STATS.wolf!
    this.agent = new NpcAgent({
      id: this.id, x: opts.x, z: opts.z, waynet: new Waynet(), species: st.species,
      walkSpeed: st.walkSpeed, runSpeed: st.runSpeed
    })
    opts.sprites.add(this.agent, st.tex, st.walk, st.w, st.h)
    opts.sprites.setTint(this.id, st.tint)
    this.unregister = registerTarget({
      id: this.id, x: opts.x, z: opts.z, hpMax: st.hp, hp: st.hp, armor: st.armor, isHuman: false, state: 'alive'
    })
    fightManager.add({
      agent: this.agent, targetId: this.id, tactic: TACTICS[st.tactic] ?? TACTICS.fighter!,
      damage: st.damage, enemy: NO_ENEMY, side: 'a'
    })
    this.puff(opts.x, opts.z, st.h) // arrival shares the departure's shimmer
    opts.playSound?.('clash-3', 0.03, 0.9)
  }

  /** Called once per frame by the scene. Handles retargeting, heeling and the
   *  unconditional lifetime despawn. */
  tick(dt: number): void {
    if (this.done) return
    this.remaining -= dt
    const self = getTarget(this.id)
    if (this.remaining <= 0 || !self || self.state !== 'alive') {
      this.despawn(true)
      return
    }
    this.retargetTimer -= dt
    if (this.retargetTimer <= 0) {
      this.retargetTimer = RETARGET_INTERVAL
      this.pickEnemy()
    }
    const f = fightManager.get(this.id)
    if (!f || f.enemy !== NO_ENEMY) return // the fight manager is driving it
    // no hostiles: heel to the caster
    const p = this.opts.playerPos()
    const dx = p.x - this.agent.x
    const dz = p.z - this.agent.z
    const d = Math.hypot(dx, dz)
    if (d > FOLLOW_DIST) {
      const step = Math.min(d - FOLLOW_DIST * 0.7, this.agent.runSpeed * dt)
      this.agent.x += (dx / d) * step
      this.agent.z += (dz / d) * step
      this.agent.yaw = Math.atan2(-dx, -dz)
      this.agent.anim = 'walk'
      this.agent.animPhase += dt * 6
    } else {
      this.agent.anim = 'idle'
      if (d > 0.3) this.agent.yaw = Math.atan2(-dx, -dz)
    }
  }

  /** Aim the ally's Fighter at the nearest fighter that is hostile to the
   *  player right now; park it (NO_ENEMY) when the fight is over. */
  private pickEnemy(): void {
    const f = fightManager.get(this.id)
    if (!f) return
    const p = this.opts.playerPos()
    let best: string | null = null
    let bestD = Infinity
    for (const other of fightManager.all()) {
      if (other.targetId === this.id || !other.active || other.enemy !== 'player' || other.hold) continue
      const tg = getTarget(other.targetId)
      if (!tg || tg.state !== 'alive') continue
      const d = Math.hypot(tg.x - p.x, tg.z - p.z)
      if (d > ENGAGE_RANGE || d >= bestD) continue
      bestD = d
      best = other.targetId
    }
    f.enemy = best ?? NO_ENEMY
  }

  /** Remove the ally from every system it touched. Idempotent; runs on the
   *  lifetime timer, on death, and on scene unmount (`withPuff` false there —
   *  the whole world is going away). */
  despawn(withPuff: boolean): void {
    if (this.done) return
    this.done = true
    if (withPuff) {
      const st = ALLY_STATS[this.opts.summonId] ?? ALLY_STATS.wolf!
      this.puff(this.agent.x, this.agent.z, st.h)
      this.opts.playSound?.('clash-3', 0.02, 0.7)
    }
    fightManager.remove(this.id)
    this.unregister()
    this.opts.sprites.remove(this.id)
  }

  /** A brief expanding shimmer sphere — the conjuration/dismissal "puff".
   *  Self-cleaning via rAF, independent of the scene's tick (so it still
   *  finishes if the ally handle is dropped the same frame). */
  private puff(x: number, z: number, h: number): void {
    const mat = new THREE.MeshBasicMaterial({ color: 0xbfe6ff, transparent: true, opacity: 0.7, depthWrite: false, fog: false })
    const geo = new THREE.SphereGeometry(0.4, 10, 10)
    const mesh = new THREE.Mesh(geo, mat)
    mesh.position.set(x, h * 0.5, z)
    this.opts.worldGroup.add(mesh)
    const start = performance.now()
    const animate = (): void => {
      const t = (performance.now() - start) / 500
      if (t >= 1 || !mesh.parent) {
        mesh.parent?.remove(mesh)
        geo.dispose()
        mat.dispose()
        return
      }
      const s = 1 + t * 2.4
      mesh.scale.set(s, s, s)
      mat.opacity = 0.7 * (1 - t)
      requestAnimationFrame(animate)
    }
    requestAnimationFrame(animate)
  }
}

export const spawnSummonAlly = (opts: SummonAllyOpts): SummonedAlly => new SummonedAlly(opts)
