import type { Waynet, Waypoint } from './waynet'
import { surfaceHeightAt, type WalkSurface, type Aabb } from '@/dream/worldKit'

/**
 * NPC AI agent — the TS port of Gothic's per-NPC finite state machine +
 * asynchronous AI command queue (design doc "The Asynchronous AI Command
 * Queue and Finite State Machine").
 *
 * • A three-phase ZS state (enter/loop/exit) drives behaviour; the loop
 *   returns LOOP_CONTINUE / LOOP_END to hold or re-evaluate the routine.
 * • AI_* actions are QUEUED (FIFO) and executed one at a time — walking a
 *   path, waiting, playing an anim — while script methods run in one frame.
 * • Perceptions interrupt: on a match we clear the queue and push the agent
 *   into a reaction state, restoring the routine via continueRoutine().
 * • A daily-routine table (TA_) swaps the active state by the in-game hour.
 */

export type LoopResult = 'continue' | 'end'

export interface AiState {
  id: string
  enter(agent: NpcAgent): void
  loop(agent: NpcAgent, dt: number): LoopResult
  exit?(agent: NpcAgent): void
}

export interface RoutineEntry {
  fromH: number
  toH: number
  stateId: string
  wp: string
  /** Freepoint prefix to claim at the WP (e.g. "COOK", "SMALLTALK"). */
  fpPrefix?: string
}

export type AiCommand =
  | { kind: 'gotoWp'; wp: string }
  | { kind: 'gotoPoint'; x: number; z: number; face?: number }
  | { kind: 'wait'; seconds: number; elapsed?: number }
  | { kind: 'turnTo'; x: number; z: number }
  | { kind: 'setAnim'; anim: AgentAnim }
  | { kind: 'call'; fn: (agent: NpcAgent) => void }

export type AgentAnim = 'idle' | 'walk' | 'sit' | 'sleep' | 'work'

export interface AgentOpts {
  id: string
  x: number
  z: number
  waynet: Waynet
  species: 'human' | 'wolf' | 'beast' | 'bird'
  walkSpeed?: number
  runSpeed?: number
  routine?: RoutineEntry[]
  /** Base sight radius (m) in daylight. */
  sightRadius?: number
  /** Initial floor height (feet y) — e.g. 3.9 for an NPC spawned on the guild
   *  mezzanine/office, so it starts on the upper floor instead of the ground. */
  y?: number
}

export interface Perception {
  id: string
  /** Fires when the player is within range + (for sight) line-of-view. */
  kind: 'sight' | 'hearing'
  radius: number
  handler: (agent: NpcAgent) => void
}

export class NpcAgent {
  id: string
  x: number
  z: number
  /** Feet height. Tracks the walkable surface under the agent (ramps/mezzanine),
   *  so NPCs can climb stairs onto upper floors. Base ground = 0. */
  y = 0
  /** Extra AIRBORNE lift above the ground (metres) — a scene-driven jump/leap
   *  arc (e.g. the Cyclops vaulting the arena wall). The sprite renderer adds
   *  it on top of the tracked floor height; leave 0 for grounded agents. */
  airY = 0
  yaw = 0
  species: AgentOpts['species']
  walkSpeed: number
  runSpeed: number
  sightRadius: number
  anim: AgentAnim = 'idle'
  /** 2-frame walk cycle phase driver (scene reads it for sprite swap). */
  animPhase = 0

  private waynet: Waynet
  private queue: AiCommand[] = []
  private path: Waypoint[] = []
  private pathIdx = 0
  routine: RoutineEntry[]
  private stateId = 'none'
  private state: AiState | null = null
  private suspendedRoutineStateId: string | null = null
  perceptions: Perception[] = []
  /** State-scoped scratch (a ZS state stashes timers/flags here). Wiped on
   *  each state transition. */
  vars: Record<string, unknown> = {}
  /** Current routine target (survives state transitions — the routine state
   *  reads these on enter, unlike `vars` which setState clears). */
  routineWp: string | undefined
  routineFp: string | undefined
  /** World AABB colliders — the agent slides along them so it can't walk
   *  through walls (the scene assigns this from the world). Height-aware: a
   *  collider with a y-range only blocks when the agent's body overlaps it. */
  colliders: Aabb[] = []
  /** Walkable elevated surfaces (mezzanine/stairs). The scene assigns this so
   *  the agent's `y` tracks the floor it walks on. */
  surfaces: WalkSurface[] = []

  constructor(opts: AgentOpts) {
    this.id = opts.id
    this.x = opts.x
    this.z = opts.z
    this.y = opts.y ?? 0
    this.species = opts.species
    this.walkSpeed = opts.walkSpeed ?? (opts.species === 'human' ? 1.6 : 2.4)
    this.runSpeed = opts.runSpeed ?? (opts.species === 'human' ? 3.4 : 4.5)
    this.sightRadius = opts.sightRadius ?? (opts.species === 'human' ? 15 : 12)
    this.waynet = opts.waynet
    this.routine = opts.routine ?? []
  }

  // ─── AI_* queued actions ───────────────────────────────────────────────
  gotoWp(wp: string): void { this.queue.push({ kind: 'gotoWp', wp }) }
  gotoPoint(x: number, z: number, face?: number): void { this.queue.push({ kind: 'gotoPoint', x, z, face }) }
  wait(seconds: number): void { this.queue.push({ kind: 'wait', seconds }) }
  turnTo(x: number, z: number): void { this.queue.push({ kind: 'turnTo', x, z }) }
  setAnim(anim: AgentAnim): void { this.queue.push({ kind: 'setAnim', anim }) }
  call(fn: (agent: NpcAgent) => void): void { this.queue.push({ kind: 'call', fn }) }

  clearQueue(): void {
    this.queue = []
    this.path = []
    this.pathIdx = 0
  }

  get queueEmpty(): boolean {
    return this.queue.length === 0 && this.path.length === 0
  }

  // ─── state transitions ─────────────────────────────────────────────────
  setState(state: AiState): void {
    if (this.state?.exit) this.state.exit(this)
    this.clearQueue()
    this.vars = {}
    this.state = state
    this.stateId = state.id
    state.enter(this)
  }

  get currentStateId(): string { return this.stateId }

  /** Interrupt for a reaction (perception): remember the routine state,
   *  clear the queue, enter the reaction. */
  interruptWith(state: AiState): void {
    if (!this.suspendedRoutineStateId) this.suspendedRoutineStateId = this.stateId
    this.setState(state)
  }

  /** AI_ContinueRoutine: drop back to the scheduled routine. */
  continueRoutine(getState: (id: string) => AiState | undefined, hour: number): void {
    this.suspendedRoutineStateId = null
    this.applyRoutine(getState, hour, true)
  }

  /** Evaluate the routine table for `hour` and switch state if it changed. */
  applyRoutine(getState: (id: string) => AiState | undefined, hour: number, force = false): void {
    if (this.suspendedRoutineStateId && !force) return // busy reacting
    const entry = this.routine.find((r) =>
      r.fromH <= r.toH ? hour >= r.fromH && hour < r.toH : hour >= r.fromH || hour < r.toH
    )
    if (!entry) return
    if (!force && entry.stateId === this.stateId) return
    this.routineWp = entry.wp
    this.routineFp = entry.fpPrefix
    const st = getState(entry.stateId)
    if (st) this.setState(st)
  }

  // ─── per-frame tick ────────────────────────────────────────────────────
  tick(dt: number): void {
    // advance the current command
    this.stepQueue(dt)
    // run the state loop (may push more commands / end the state)
    if (this.state) {
      const res = this.state.loop(this, dt)
      if (res === 'end') this.suspendedRoutineStateId = null
    }
    // track the floor under us (climbs ramps/stairs a step at a time) so upper
    // floors are reachable + the collider height-test uses the right level
    if (this.surfaces.length) this.y = surfaceHeightAt(this.surfaces, this.x, this.z, this.y + 0.45)
    if (this.anim === 'walk') this.animPhase += dt * 6
  }

  private stepQueue(dt: number): void {
    // resolve an in-progress path first
    if (this.path.length > 0) {
      this.stepPath(dt)
      return
    }
    const cmd = this.queue[0]
    if (!cmd) return
    switch (cmd.kind) {
      case 'gotoWp': {
        const path = this.waynet.pathTo(this.x, this.z, cmd.wp)
        this.queue.shift()
        if (path && path.length > 0) {
          this.path = path
          this.pathIdx = 0
          this.anim = 'walk'
        }
        break
      }
      case 'gotoPoint': {
        this.moveToward(cmd.x, cmd.z, dt)
        if (Math.hypot(cmd.x - this.x, cmd.z - this.z) < 0.12) {
          if (cmd.face !== undefined) this.yaw = cmd.face
          this.anim = 'idle'
          this.queue.shift()
        } else {
          this.anim = 'walk'
        }
        break
      }
      case 'wait': {
        cmd.elapsed = (cmd.elapsed ?? 0) + dt
        this.anim = this.anim === 'walk' ? 'idle' : this.anim
        if (cmd.elapsed >= cmd.seconds) this.queue.shift()
        break
      }
      case 'turnTo': {
        this.yaw = Math.atan2(-(cmd.x - this.x), -(cmd.z - this.z))
        this.queue.shift()
        break
      }
      case 'setAnim': {
        this.anim = cmd.anim
        this.queue.shift()
        break
      }
      case 'call': {
        cmd.fn(this)
        this.queue.shift()
        break
      }
    }
  }

  private stepPath(dt: number): void {
    const node = this.path[this.pathIdx]
    if (!node) { this.path = []; this.anim = 'idle'; return }
    this.moveToward(node.x, node.z, dt)
    if (Math.hypot(node.x - this.x, node.z - this.z) < 0.18) {
      this.pathIdx += 1
      if (this.pathIdx >= this.path.length) {
        this.path = []
        this.pathIdx = 0
        this.anim = 'idle'
      }
    }
  }

  private moveToward(tx: number, tz: number, dt: number, run = false): void {
    const dx = tx - this.x
    const dz = tz - this.z
    const d = Math.hypot(dx, dz) || 1
    const speed = run ? this.runSpeed : this.walkSpeed
    const step = Math.min(d, speed * dt)
    this.x += (dx / d) * step
    this.z += (dz / d) * step
    this.resolveCollision()
    this.yaw = Math.atan2(-dx, -dz)
  }

  /** Public wall resolution for EXTERNAL movers. The fight manager steps the
   *  agent directly (bypassing `moveToward`) while circling/strafing, so it must
   *  call this after each move or a fighter would orbit straight through walls
   *  (and could be pushed into a sealed pocket, then die there unplunderable). */
  resolveWalls(): void { this.resolveCollision() }

  /** Push the agent circle out of any AABB wall it overlaps (min-penetration
   *  axis), so it slides along walls and passes through open doorways. */
  private resolveCollision(): void {
    const R = 0.3
    const head = this.y + 1.7
    for (const c of this.colliders) {
      // height-aware: a y-ranged collider only blocks when the agent's body
      // overlaps it — so a ground NPC ignores the mezzanine railings overhead,
      // and an NPC up on the mezzanine walks over the ground-floor wall stubs.
      if (c.y0 !== undefined && c.y1 !== undefined && (c.y1 <= this.y + 0.05 || c.y0 >= head)) continue
      const cx = Math.max(c.x0, Math.min(this.x, c.x1))
      const cz = Math.max(c.z0, Math.min(this.z, c.z1))
      const dx = this.x - cx
      const dz = this.z - cz
      const d2 = dx * dx + dz * dz
      if (d2 >= R * R) continue
      if (d2 > 1e-6) {
        const d = Math.sqrt(d2)
        this.x = cx + (dx / d) * R
        this.z = cz + (dz / d) * R
      } else {
        // centre inside the box — eject along the nearest face
        const left = this.x - c.x0, right = c.x1 - this.x
        const near = this.z - c.z0, far = c.z1 - this.z
        const m = Math.min(left, right, near, far)
        if (m === left) this.x = c.x0 - R
        else if (m === right) this.x = c.x1 + R
        else if (m === near) this.z = c.z0 - R
        else this.z = c.z1 + R
      }
    }
  }
}
