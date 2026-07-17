import * as THREE from 'three'
import { cutoutMaterial } from '@/dream/textures'
import { surfaceHeightAt } from '@/dream/world'
import { swingPose, GUARD_SHOULDER, SWING_MS } from '@/dream/swingAnim'
import type { WalkSurface } from '@/dream/world'
import type { NpcAgent } from './agent'

const FLASH_RED = new THREE.Color(0xff4030)
const FLASH_BLUE = new THREE.Color(0x60a0ff)

/**
 * Renders AI agents as EXTRUDED 2.5D characters, not flat planes: each agent
 * is a yaw-oriented slab — a front image, a back image, and several
 * solid-colour "core" silhouette layers stacked through the depth between
 * them. Oriented to the agent's facing (not billboarded), so as the camera
 * circles a character it sees the front, then a thick shaded side, then the
 * back — giving real volume. A 2-frame walk cycle swaps the front image.
 */

const DEPTH = 0.2 // slab thickness (metres)
const CORE_LAYERS = 3
const BASE_Y = 0.06 // lift feet just above the paving so ground doesn't clip them
/** Flat-on-the-back roll (rad) — the pose `setDead` uses for a corpse, reused
 *  as the END of the lie-down (a sleeper lies down, it does not slump). */
const LIE_ANGLE = 1.52
/** Real seconds for the whole upright→flat lie-down. Getting up is the SAME
 *  tween run backwards at the same rate, so the two read as one animation. */
const LIE_SECONDS = 1.2

/**
 * A bed (or bedroll) a sleeper settles ONTO instead of lying on the floor.
 * The scene supplies these — the world hands over its beds, the dungeon hands
 * over nothing, so dungeon/open-world monsters lie flat where they stand.
 */
export interface SleepSpot {
  x: number
  z: number
  /** World y the lying body rests at (mattress/quilt top). */
  y: number
  /** How near a sleeper must be for this bed to be the one it climbs into (m). */
  r: number
}

interface AgentSprite {
  agent: NpcAgent
  group: THREE.Group
  front: THREE.Mesh
  walk: THREE.Mesh
  back: THREE.Mesh
  cores: THREE.Mesh[]
  all: THREE.Mesh[]
  h: number
  flash: number
  block: number
  jolt: number
  lunge: number
  tint: number
  dead: boolean
  /** The shoulder-pivot ROOT of the sword-arm rig (armed humanoids only), the
   *  NPC mirror of the player's third-person viewmodel. `null` for creatures. */
  weapon: THREE.Group | null
  /** The hand/wrist pivot at the end of the arm, carrying the blade — driven by
   *  `pose.wrist` for the tip-leading snap through contact. */
  weaponHand: THREE.Group | null
  /** The additive motion crescent that flashes along the blade's path mid-strike. */
  weaponTrail: THREE.Mesh | null
  /** 1→0 while a melee swing plays out. */
  swing: number
  /** True while the weapon is drawn (shown resting between swings). */
  weaponDrawn: boolean
  /** Lie-down progress: 0 = upright, 1 = lying flat asleep. Runs up while the
   *  agent's anim is `sleep` and back down when it isn't — so waking plays the
   *  going-to-bed animation in reverse. */
  lie: number
  /** The bed this sleeper is lying on, resolved once as the lie-down starts
   *  (null = it sleeps on the ground where it stands, like a monster). */
  bed: SleepSpot | null
  /** Tracked walkable-surface height under the agent (so NPCs stand on floors
   *  they are on; step-gated so they don't snap onto an overhead platform). */
  groundY?: number
}

export class AgentSpriteSet {
  private sprites: AgentSprite[] = []
  private surfaces: WalkSurface[] = []
  private sleepSpots: SleepSpot[] = []
  private _c = new THREE.Color()
  /** QA/verification hook (mirrors `engine.swingProgressOverride`): when non-null,
   *  every drawn weapon rig is PINNED at this swing progress (0..1) instead of
   *  playing its own clock, so a headless harness can screenshot any frame of the
   *  arc without racing the animation. Leave null in normal play. */
  swingProgressOverride: number | null = null

  /** Give the set the world's walkable surfaces so NPCs stand on raised floors. */
  setSurfaces(surfaces: WalkSurface[]): void { this.surfaces = surfaces }

  /** Beds a sleeper climbs onto as it lies down. Leave unset (the dungeon does)
   *  and every sleeper lies flat on the ground instead. */
  setSleepSpots(spots: SleepSpot[]): void { this.sleepSpots = spots }

  /** The nearest bed in claiming range of (x,z), or null → sleep on the floor. */
  private nearestSleepSpot(x: number, z: number): SleepSpot | null {
    let best: SleepSpot | null = null
    let bestD = Infinity
    for (const sp of this.sleepSpots) {
      const d = Math.hypot(sp.x - x, sp.z - z)
      if (d > sp.r || d >= bestD) continue
      bestD = d
      best = sp
    }
    return best
  }
  // `billboards` kept for signature compatibility (extruded sprites are
  // yaw-oriented, so they are NOT registered for camera billboarding)
  constructor(private group: THREE.Group, private _billboards: THREE.Mesh[]) {
    void _billboards
    // QA: expose the live set so the headless swing-verification harness can find
    // a drawn NPC and pin `swingProgressOverride`. Dev/verification only.
    if (typeof window !== 'undefined') (window as unknown as { __agentSprites?: AgentSpriteSet }).__agentSprites = this
  }

  add(agent: NpcAgent, idleTex: string, walkTex: string, w: number, h: number, backTex?: string, weaponTex?: string): void {
    const group = new THREE.Group()
    const plane = (tex: string, z: number, opts: { tint?: number; back?: boolean; core?: boolean; mirror?: boolean } = {}): THREE.Mesh => {
      const geo = new THREE.PlaneGeometry(w, h)
      geo.translate(0, h / 2, 0)
      // when the back plane REUSES the front image (creatures with no dedicated
      // back art), the 180° flip alone reverses the silhouette (head ends up on
      // the wrong side). Mirroring the UVs cancels that so the rear lines up
      // with the front's facing.
      const uv = geo.attributes.uv
      if (opts.mirror && uv) {
        for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i))
        uv.needsUpdate = true
      }
      const mat = cutoutMaterial(tex, { doubleSide: opts.core === true, tint: opts.tint })
      // FrontSide for BOTH planes. The back plane is turned to face away by its
      // `rotation.y = π` below — that IS what points it backwards. Also marking it
      // BackSide cancelled the flip: the pair left its visible hemisphere aimed
      // FORWARD, where the front plane and the cores occlude it completely. The
      // net effect was that no `-back` art had ever rendered for any monster —
      // what you saw from behind was the DoubleSide core layers, which carry the
      // front (idle) image, i.e. the creature's face on its back.
      if (!opts.core) mat.side = THREE.FrontSide
      const m = new THREE.Mesh(geo, mat)
      m.position.z = z
      if (opts.back) m.rotation.y = Math.PI
      group.add(m)
      return m
    }
    const front = plane(idleTex, DEPTH / 2)
    const walk = plane(walkTex, DEPTH / 2)
    walk.visible = false
    const back = plane(backTex ?? idleTex, -DEPTH / 2, { back: true, mirror: !backTex })
    // a few interior layers of the SAME image give the slab quiet thickness at
    // an angle; from the front they line up exactly behind the front image, so
    // there is no seam or double-edge (the old cross-hatch cores caused that)
    const cores: THREE.Mesh[] = []
    for (let i = 0; i < CORE_LAYERS; i++) {
      const z = DEPTH / 2 - (DEPTH / (CORE_LAYERS + 1)) * (i + 1)
      const c = Math.round((0.86 - i * 0.06) * 255) // subtle depth shading
      cores.push(plane(idleTex, z, { tint: (c << 16) | (c << 8) | c, core: true }))
    }
    // ── the sword-ARM rig ──────────────────────────────────────────────────
    // The NPC mirror of the player's third-person viewmodel (engine.buildAvatar):
    // a shoulder pivot at the right shoulder → a tapered arm sprite hanging DOWN
    // to the fist → a hand/wrist pivot → the blade, plus an additive `swing-trail`
    // crescent. Unlike the player's billboard, this rig lives in the group's LOCAL
    // frame — the slab is a real yaw-oriented 3D object, so the arm's on-screen
    // side AND its rotation sense flip naturally between the front and back views
    // (physically correct: a right-handed cut you watch from behind is mirrored),
    // and no manual `hand = ±1` mirror is needed. Armed humanoids only.
    let weapon: THREE.Group | null = null
    let weaponHand: THREE.Group | null = null
    let weaponTrail: THREE.Mesh | null = null
    if (weaponTex) {
      // depth-overlay: the near arm/blade must always composite OVER the torso
      // (a depth-tested sprite at the body plane z-fights or, from the back view,
      // hides behind the back plane). depthTest:false + a high renderOrder draws
      // the whole rig on top, in the right screen place — exactly as the player does.
      const overlay = (mat: THREE.Material): THREE.Material => {
        const m = mat as THREE.MeshBasicMaterial
        m.depthTest = false
        m.depthWrite = false
        return m
      }
      const RIG_ORDER = 20 // above the body (default 0) and its cores
      const ARM_LEN = h * 0.4
      const FRONT_Z = DEPTH / 2 + 0.08 // a hair in front of the body plane
      // shoulder pivot at the character's right shoulder (local +X), chest height
      const shoulder = new THREE.Group()
      shoulder.position.set(w * 0.17, h * 0.66, FRONT_Z)
      // upper+fore arm as one tapered sprite, extending DOWN from the shoulder
      const armGeo = new THREE.PlaneGeometry(ARM_LEN * 0.33, ARM_LEN)
      armGeo.translate(0, -ARM_LEN / 2, 0)
      const arm = new THREE.Mesh(armGeo, overlay(cutoutMaterial('swing-arm', { doubleSide: true })))
      arm.renderOrder = RIG_ORDER
      shoulder.add(arm)
      // hand/wrist pivot at the arm's end, carrying the blade
      const hand = new THREE.Group()
      hand.position.y = -ARM_LEN
      shoulder.add(hand)
      const bladeLen = h * 0.6
      const bgeo = new THREE.PlaneGeometry(bladeLen * 0.37, bladeLen)
      bgeo.translate(0, -bladeLen * 0.37, 0) // hilt at the fist, blade points down past it at guard
      const blade = new THREE.Mesh(bgeo, overlay(cutoutMaterial(weaponTex, { doubleSide: true })))
      blade.renderOrder = RIG_ORDER + 1 // the blade over the arm
      hand.add(blade)
      shoulder.renderOrder = RIG_ORDER
      shoulder.visible = false
      group.add(shoulder)
      // the SWING TRAIL — an additive crescent flashing along the cut path, only
      // through the strike window. A group child (local frame) rolled to face the
      // cut and faded on its own envelope; drawn UNDER the blade, OVER the body.
      const tgeo = new THREE.PlaneGeometry(h * 1.1, h * 1.1)
      const tmat = cutoutMaterial('swing-trail', { doubleSide: true }) as THREE.MeshBasicMaterial
      tmat.blending = THREE.AdditiveBlending
      tmat.depthTest = false
      tmat.depthWrite = false
      tmat.transparent = true
      const trail = new THREE.Mesh(tgeo, tmat)
      trail.renderOrder = RIG_ORDER - 1
      trail.position.set(w * 0.17 * 0.6, h * 0.46, FRONT_Z - 0.01)
      trail.visible = false
      group.add(trail)
      weapon = shoulder
      weaponHand = hand
      weaponTrail = trail
    }
    group.position.set(agent.x, agent.y, agent.z)
    this.group.add(group)
    const all = [front, walk, back, ...cores]
    // seed groundY from the agent's floor so an NPC spawned upstairs (mezzanine/
    // office at y≈3.9) renders on that floor instead of snapping to the ground
    this.sprites.push({ agent, group, front, walk, back, cores, all, h, flash: 0, block: 0, jolt: 0, lunge: 0, tint: 0xffffff, dead: false, weapon, weaponHand, weaponTrail, swing: 0, weaponDrawn: false, lie: 0, bed: null, groundY: agent.y })
  }

  /** Show/hide an agent's held weapon (drawn when it enters a fight). */
  setWeaponDrawn(agentId: string, drawn: boolean): void {
    for (const s of this.sprites) {
      if (s.agent.id !== agentId) continue
      s.weaponDrawn = drawn
      if (s.weapon) s.weapon.visible = drawn && !s.dead
    }
  }

  /** camera position no longer needed (geometry is directional) — kept for
   *  signature compatibility with the scenes. */
  setCamera(_x: number, _z: number): void { /* no-op */ }

  react(agentId: string, kind: 'hit' | 'block' | 'attack'): void {
    for (const s of this.sprites) {
      if (s.agent.id !== agentId) continue
      if (kind === 'block') s.block = 1
      else if (kind === 'attack') { s.lunge = 1; s.swing = 1 } // lunge + weapon swing
      else { s.flash = 1; s.jolt = 0.22 }
    }
  }

  /** Drop a slain agent to the ground, lying flat (a corpse, not a sleeper). */
  setDead(agentId: string): void {
    for (const s of this.sprites) {
      if (s.agent.id !== agentId) continue
      s.dead = true
      // a corpse is a SINGLE flat plane — hide the walk frame, the back plane
      // (whose π-flip reads inverted when laid flat) and the interior depth
      // layers, all of which fan out into ugly banding once the slab tips over
      s.front.visible = true; s.walk.visible = false; s.back.visible = false
      for (const c of s.cores) c.visible = false
      if (s.weapon) s.weapon.visible = false // drop the blade
      if (s.weaponTrail) s.weaponTrail.visible = false
    }
  }

  update(dt = 0.016): void {
    for (const s of this.sprites) {
      // stand on the walkable surface under the agent (step-gated so they don't
      // pop onto a floor overhead); base ground = 0
      const gy = surfaceHeightAt(this.surfaces, s.agent.x, s.agent.z, s.groundY ?? 0)
      s.groundY = gy
      if (s.dead) {
        // collapse flat on the ground, facing where it fell
        s.group.position.set(s.agent.x, gy + 0.04, s.agent.z)
        s.group.rotation.y = s.agent.yaw + Math.PI
        s.group.rotation.z = 1.52
        continue
      }
      // ── lie-down / get-up ──────────────────────────────────────────────
      // `sleep` is a TIMED pose change, not a snap: the slab tips from upright
      // to flat over LIE_SECONDS, easing into the bed. Dropping the anim runs
      // the identical tween backwards, so standing up IS the lie-down reversed.
      const sleeping = s.agent.anim === 'sleep'
      if (sleeping && s.lie === 0) s.bed = this.nearestSleepSpot(s.agent.x, s.agent.z)
      s.lie = Math.max(0, Math.min(1, s.lie + ((sleeping ? dt : -dt) / LIE_SECONDS)))
      if (s.lie === 0) s.bed = null
      const lie = s.lie * s.lie * (3 - 2 * s.lie) // smoothstep — settle, don't snap
      // past the halfway tilt the π-flipped back plane and the interior depth
      // layers fan out into banding once the slab is edge-up (the same reason
      // setDead drops them for a corpse) — hide them for the flat half.
      const flat = lie > 0.5
      const walking = s.agent.anim === 'walk'
      const stepUp = walking && Math.floor(s.agent.animPhase) % 2 === 1
      s.front.visible = !(walking && stepUp)
      s.walk.visible = walking && stepUp
      s.back.visible = !flat
      for (const c of s.cores) c.visible = !flat
      s.flash = Math.max(0, s.flash - dt * 5)
      s.block = Math.max(0, s.block - dt * 4)
      s.jolt = Math.max(0, s.jolt - dt * 1.6)
      s.lunge = Math.max(0, s.lunge - dt * 3.5)
      // decay the swing over exactly SWING_MS so a guard's cut runs on the SAME
      // clock as the hero's (both consume swingPose) — not the old faster windmill.
      s.swing = Math.max(0, s.swing - dt * (1000 / SWING_MS))
      // ── the sword-ARM rig, driven by the SHARED swingPose so an NPC and the
      //    hero cut with identical timing (swingAnim.ts). `s.swing` runs 1→0 as a
      //    strike plays, so progress = 1 - s.swing; the QA override pins it for
      //    headless capture. No hand-mirror: the slab is a real 3D object, so the
      //    front and back views mirror the cut on their own (physically correct). ──
      const ov = this.swingProgressOverride
      const prog = ov != null ? ov : s.swing > 0 ? 1 - s.swing : 2
      const pose = prog >= 0 && prog < 1 ? swingPose(prog) : null
      if (s.weapon && s.weaponHand) {
        const shown = s.weaponDrawn || s.swing > 0 || ov != null
        s.weapon.visible = shown
        if (shown) {
          // shoulder carries the whole arc (grip TRAVELS up over the shoulder then
          // down across the body); the wrist snaps the tip through contact. At rest
          // (drawn, not cutting) hold GUARD with a hair of idle sway.
          const shoulderAng = pose ? pose.shoulder : GUARD_SHOULDER + Math.sin(s.agent.animPhase * 0.5) * 0.04
          s.weapon.rotation.z = shoulderAng
          s.weaponHand.rotation.z = pose ? pose.wrist : 0
          // the crescent trail flashes only through the strike window (t≈0.28..0.68),
          // peaking mid-cut, rolled to lie along the blade's path — same envelope
          // as the player's viewmodel trail.
          if (s.weaponTrail) {
            const tp = pose ? pose.t : 2
            const env = tp > 0.28 && tp < 0.68 ? Math.sin(((tp - 0.28) / 0.4) * Math.PI) : 0
            s.weaponTrail.visible = env > 0.02
            if (env > 0.02) {
              ;(s.weaponTrail.material as THREE.MeshBasicMaterial).opacity = env * 1.3
              s.weaponTrail.rotation.z = -0.4 - shoulderAng * 0.5
            }
          }
        } else if (s.weaponTrail) {
          s.weaponTrail.visible = false
        }
      }
      // feet stay planted on the ground: sitting only dips slightly (it used
      // to sink the sprite half a body into the floor — the "falling through
      // the ground" bug). BASE_Y lifts the feet just above the paving so the
      // ground plane never clips the ankles.
      const drop = s.agent.anim === 'sit' ? 0.06 : 0
      // recoil (hit) back along facing; lunge (attack) forward along facing. The
      // swing's own weight-STEP (pose.step) drives the body forward THROUGH the
      // strike too, so the cut lands with the whole body behind it (like the hero).
      const lungeF = Math.sin(s.lunge * Math.PI) * 0.5
      // only armed humanoids get the swing's weight-STEP folded in — monsters
      // (no weapon rig) keep their existing lunge-only attack, unchanged.
      const stepF = pose && s.weapon ? pose.step * 0.16 : 0
      const fwd = s.jolt - lungeF - stepF
      const rx = Math.sin(s.agent.yaw) * fwd
      const rz = Math.cos(s.agent.yaw) * fwd
      let px = s.agent.x + rx
      let pz = s.agent.z + rz
      let py = gy + BASE_Y - drop - s.flash * 0.04
      if (s.bed) {
        // Ride up onto the mattress as the body tips over, so the sleeper ends
        // lying ON the bed instead of standing beside it or floating over it.
        // The slab's spine runs from its origin (the feet) along local +Y, which
        // once flat points along world (−cos φ, 0, sin φ) with φ = rotation.y —
        // so parking the feet half a body-length back from the bed centre lands
        // the body centred on the mattress, head to one end, feet to the other.
        const phi = s.agent.yaw + Math.PI
        px += (s.bed.x + Math.cos(phi) * s.h * 0.5 - px) * lie
        pz += (s.bed.z - Math.sin(phi) * s.h * 0.5 - pz) * lie
        py += (s.bed.y - py) * lie
      }
      // orient the slab to the agent's facing (front faces forward)
      s.group.position.set(px, py, pz)
      s.group.rotation.y = s.agent.yaw + Math.PI
      // tip over into the bed while lying down; the block flinch and the swing's
      // torso tilt (coil back on the cock, drive forward through the cut) only
      // read while the agent is still on its feet.
      const swingLean = pose && s.weapon ? pose.lean * 0.09 : 0
      s.group.rotation.z = lie * LIE_ANGLE + (1 - lie) * (s.block * -0.22 + swingLean)
      const punch = 1 + s.flash * 0.1
      s.group.scale.set(punch, 1 + s.flash * 0.05, punch)
      // colour: base tint, flashed red on hit / blue on block (front + back)
      this._c.set(s.tint)
      if (s.flash > 0) this._c.lerp(FLASH_RED, s.flash * 0.8)
      else if (s.block > 0) this._c.lerp(FLASH_BLUE, s.block * 0.7)
      for (const m of [s.front, s.walk, s.back]) (m.material as THREE.MeshBasicMaterial).color.copy(this._c)
    }
  }

  /** State-driven base tint (e.g. dead → grey, role colour). */
  setTint(agentId: string, color: number): void {
    for (const s of this.sprites) {
      if (s.agent.id !== agentId) continue
      s.tint = color
      for (const m of [s.front, s.walk, s.back]) (m.material as THREE.MeshBasicMaterial).color.set(color)
    }
  }

  has(agentId: string): boolean {
    return this.sprites.some((s) => s.agent.id === agentId)
  }

  dispose(): void {
    for (const s of this.sprites) {
      this.group.remove(s.group)
      for (const m of s.all) m.geometry.dispose()
    }
    this.sprites = []
  }
}
