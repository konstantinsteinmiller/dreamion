import * as THREE from 'three'
import { cutoutMaterial } from '@/dream/textures'
import { surfaceHeightAt } from '@/dream/world'
import { swingPose, GUARD_SHOULDER, IDLE_WRIST, SWING_MS } from '@/dream/swingAnim'
import { bowPose, BOW_MS, BOW_READY, BOW_FRAMES, bowFrame } from '@/dream/bowAnim'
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
/** Seconds a body takes to tip over onto its back — the death drop and the
 *  knockout fall both animate over this instead of snapping flat. */
const FALL_SECONDS = 0.5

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
  /** 1→0 while the CREATURE bite VFX plays out (weapon-less monsters only) — the
   *  creature counterpart to a humanoid's `swing`. Drives the maw's clench. */
  bite: number
  /** The teeth-clenching "bite" maw pinned at a creature's head, flashed on an
   *  attack. `null` for armed humanoids (they swing a blade instead). */
  biteMesh: THREE.Mesh | null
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
  /** The scabbard worn at the hip while the weapon is NOT drawn (armed humanoids
   *  only) — the NPC mirror of the player's `avatarSheath`. */
  sheath: THREE.Mesh | null
  /** 1→0 while a melee swing plays out. */
  swing: number
  /** Damped wrist angle — smooths the idle-carry ↔ swing hand-off (see IDLE_WRIST). */
  wristCur: number
  /** Shoulder-pivot x at the true shoulder (swing) and pushed OUT to the side
   *  (idle rest, so the lowered sword sits beside the leg, not between them); plus
   *  the damped current x for a smooth slide in/out of a cut. */
  weaponHomeX: number
  weaponRestX: number
  weaponXCur: number
  /** True while the weapon is drawn (shown resting between swings). */
  weaponDrawn: boolean
  /** The held BOW (ranged archers only), a slab child presented in front. `null`
   *  for melee fighters/creatures — the ranged mirror of `weapon`. */
  bowMesh: THREE.Mesh | null
  /** The draw-cycle spritesheet materials (bow-draw0..N), swapped by draw amount. */
  bowFrames: THREE.MeshBasicMaterial[]
  /** 1→0 while a bow shot plays out (present → draw → loose), like `swing`. */
  bow: number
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
  /** Corpse decay: once a body is emptied it melts into the ground over
   *  `decayDur` seconds (flatten + spread + sink + fade) then is removed and
   *  `onDecayDone` fires (the scene drops an ash pile). */
  decaying?: boolean
  decayT?: number
  decayDur?: number
  onDecayDone?: (() => void) | undefined
  /** Animated fall-to-supine progress (s, 0→FALL_SECONDS). Shared by the death
   *  drop and the knockout fall so the body tips over instead of snapping flat. */
  fallT?: number
  /** KNOCKOUT (non-lethal): the body tips onto its back, clutches its stomach
   *  while it recovers, then stands back up. Distinct from `dead` (which never
   *  gets up). Phases: 'fall' (0.5 s) → 'down' (hold, clutching) → 'rise' (0.5 s). */
  ko?: boolean
  koPhase?: 'fall' | 'down' | 'rise'
  koT?: number
  koHold?: number
  onKoStand?: (() => void) | undefined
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
  /** QA hook mirroring the above for the BOW draw cycle (0..1). null in play. */
  bowProgressOverride: number | null = null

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

  add(agent: NpcAgent, idleTex: string, walkTex: string, w: number, h: number, backTex?: string, weaponTex?: string, hideSheath = false, ranged = false): void {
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
    let sheath: THREE.Mesh | null = null
    if (weaponTex) {
      // rig compositing: the near arm/blade must draw OVER the torso, which it
      // does by GEOMETRY — every rig sprite sits at FRONT_Z, a hair in front of
      // the body plane, so an ordinary depth test already resolves it (no
      // z-fight). depthWrite stays off so the pieces layer by renderOrder
      // (trail < arm < blade) without self-occlusion. depthTest stays ON —
      // turning it off drew the whole rig through solid walls (hip swords
      // visible from outside the barracks).
      const overlay = (mat: THREE.Material): THREE.Material => {
        const m = mat as THREE.MeshBasicMaterial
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
      // the arm sprite is HIDDEN: the body slab already carries its own arms, so a
      // rig arm reads as a spurious third limb. Only the blade shows — its grip
      // still travels through the swing via the shoulder pivot (no windscreen-wiper).
      const arm = new THREE.Mesh(armGeo, overlay(cutoutMaterial('swing-arm', { doubleSide: true })))
      arm.renderOrder = RIG_ORDER
      arm.visible = false
      shoulder.add(arm)
      // hand/wrist pivot at the arm's end, carrying the blade
      const hand = new THREE.Group()
      hand.position.y = -ARM_LEN
      shoulder.add(hand)
      const bladeLen = h * 0.6
      const bgeo = new THREE.PlaneGeometry(bladeLen * 0.37, bladeLen)
      bgeo.translate(0, -bladeLen * 0.37, 0) // hilt at the fist, blade points down past it at guard
      // the weapon texture is authored TIP-UP (grip at the image's bottom), but
      // this plane hangs DOWN from the fist — un-flipped, the GRIP rendered at
      // the far (ground) end and the sword read as planted in the dirt. Mirror
      // the V coordinates so the hilt lands at the fist and the tip leads the arc.
      const buv = bgeo.attributes.uv
      if (buv) { for (let i = 0; i < buv.count; i++) buv.setY(i, 1 - buv.getY(i)); buv.needsUpdate = true }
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
      tmat.depthWrite = false // depth-TESTED like the rig, so walls occlude the crescent
      tmat.transparent = true
      const trail = new THREE.Mesh(tgeo, tmat)
      trail.renderOrder = RIG_ORDER - 1
      trail.position.set(w * 0.17 * 0.6, h * 0.46, FRONT_Z - 0.01)
      trail.visible = false
      group.add(trail)
      weapon = shoulder
      weaponHand = hand
      weaponTrail = trail
      // the HIP SHEATH — the scabbard worn at the belt while the weapon is NOT
      // drawn (the NPC mirror of the player's avatarSheath). Hung DOWN from a
      // belt pivot at its top so the diagonal tilt reads as worn at the hip; on
      // the LEFT hip (local −X, opposite the sword arm — a right-hander draws
      // across the body). Same depth-overlay treatment as the arm rig so it
      // composites over the torso from every angle.
      // civilians (hideSheath) carry no visible scabbard — a baker with a sword
      // on his hip reads wrong; they simply produce the blade when they draw. The
      // militia wear the sheath so their profession is legible from afar.
      if (!hideSheath) {
        const shLen = h * 0.4
        const shGeo = new THREE.PlaneGeometry(shLen * 0.27, shLen)
        shGeo.translate(0, -shLen / 2, 0) // pivot at the belt (top), scabbard hangs below
        const sh = new THREE.Mesh(shGeo, overlay(cutoutMaterial('sword-sheath', { doubleSide: true })))
        sh.renderOrder = RIG_ORDER
        sh.position.set(-w * 0.17, h * 0.47, FRONT_Z)
        sh.rotation.z = -0.32 // hilt high at the belt, tip trailing down-and-out
        group.add(sh)
        sheath = sh
      }
    }
    // ── the CREATURE BITE VFX (weapon-less monsters only) ────────────────────
    // A cutout maw of clenching fangs pinned in FRONT of the monster's face — the
    // beast's equivalent of the humanoid sword swing. It lives in the slab's local
    // frame, so it already faces the monster's forward with the yaw-oriented body
    // (no billboarding needed). Hidden until an attack flashes it (see `update`).
    // A sword-wielding human takes the swing path above instead and gets none.
    let biteMesh: THREE.Mesh | null = null
    if (!weaponTex && !ranged) {
      const big = h >= 1.1 // beasts (h≈1.3) get a bigger maw than wolves (h≈0.85)
      const size = h * (big ? 0.56 : 0.44)
      const bgeo = new THREE.PlaneGeometry(size, size)
      const bmat = cutoutMaterial('monster-bite') as THREE.MeshBasicMaterial
      bmat.transparent = true // faded on an opacity envelope through the snap
      bmat.depthWrite = false // layered over the face by renderOrder, no self-occlusion
      bmat.alphaTest = 0.03 // let the soft bloom ring through (0.4 would clip it)
      bmat.opacity = 0
      const bm = new THREE.Mesh(bgeo, bmat)
      // at the head (near the top of the slab), a hair in front of the face plane
      bm.position.set(0, h * 0.85, DEPTH / 2 + 0.06)
      bm.renderOrder = 30 // above the body and (unused here) rig
      bm.visible = false
      group.add(bm)
      biteMesh = bm
    }
    // ── the held BOW (ranged archers) — a slab child presented in FRONT of the
    //    chest, its spritesheet frame stepped through the draw, rolled so the
    //    arrow points up-forward. Faces the slab's forward (toward whatever the
    //    archer is turned at — the AI yaws it onto the player), so it reads as
    //    shooting at the target. The draw cycle + loose are driven in `update`. ──
    let bowMesh: THREE.Mesh | null = null
    const bowFrames: THREE.MeshBasicMaterial[] = []
    if (ranged) {
      for (let i = 0; i < BOW_FRAMES; i++) {
        const m = cutoutMaterial(`bow-draw${i}`, { doubleSide: true })
        m.depthWrite = false
        bowFrames.push(m)
      }
      const size = h * 0.6
      const bgeo = new THREE.PlaneGeometry(size, size)
      const bm = new THREE.Mesh(bgeo, bowFrames[0]!)
      bm.position.set(w * 0.08, h * 0.6, DEPTH / 2 + 0.09) // in front of the chest, bow-arm side
      bm.rotation.z = 1.2 // arrow rolled up-forward (fire-right art → points up)
      bm.renderOrder = 22
      bm.visible = false
      group.add(bm)
      bowMesh = bm
    }
    group.position.set(agent.x, agent.y, agent.z)
    this.group.add(group)
    const all = [front, walk, back, ...cores]
    // seed groundY from the agent's floor so an NPC spawned upstairs (mezzanine/
    // office at y≈3.9) renders on that floor instead of snapping to the ground
    this.sprites.push({ agent, group, front, walk, back, cores, all, h, flash: 0, block: 0, jolt: 0, lunge: 0, bite: 0, biteMesh, tint: 0xffffff, dead: false, weapon, weaponHand, weaponTrail, sheath, swing: 0, wristCur: 0, weaponHomeX: w * 0.17, weaponRestX: w * 0.17 + 0.17, weaponXCur: w * 0.17, weaponDrawn: false, bowMesh, bowFrames, bow: 0, lie: 0, bed: null, groundY: agent.y })
  }

  /** Show/hide an agent's held weapon (drawn when it enters a fight). */
  setWeaponDrawn(agentId: string, drawn: boolean): void {
    for (const s of this.sprites) {
      if (s.agent.id !== agentId) continue
      s.weaponDrawn = drawn
      if (s.weapon) s.weapon.visible = drawn && !s.dead
      if (s.sheath) s.sheath.visible = !drawn && !s.dead // the scabbard empties as the blade comes out
      if (s.bowMesh) s.bowMesh.visible = drawn && !s.dead // an archer raises the bow the moment it is drawn
    }
  }

  /** Loose a bow shot — kicks off the draw+release animation on an archer's bow
   *  (the ranged mirror of `react(id, 'attack')`). No-op for a melee sprite. */
  shoot(agentId: string): void {
    for (const s of this.sprites) {
      if (s.agent.id !== agentId || !s.bowMesh) continue
      s.bow = 1
    }
  }

  /** camera position no longer needed (geometry is directional) — kept for
   *  signature compatibility with the scenes. */
  setCamera(_x: number, _z: number): void { /* no-op */ }

  react(agentId: string, kind: 'hit' | 'block' | 'attack'): void {
    for (const s of this.sprites) {
      if (s.agent.id !== agentId) continue
      if (kind === 'block') s.block = 1
      else if (kind === 'attack') { s.lunge = 1; s.swing = 1; if (s.biteMesh) s.bite = 1 } // lunge + swing (humanoid) / bite maw (creature)
      else { s.flash = 1; s.jolt = 0.22 }
    }
  }

  /** Drop a slain agent to the ground, lying flat (a corpse, not a sleeper). */
  setDead(agentId: string): void {
    for (const s of this.sprites) {
      if (s.agent.id !== agentId) continue
      // a killing blow on an already-downed (KO) body keeps it flat; otherwise the
      // body animates the tip-over from standing.
      const alreadyDown = s.ko && s.koPhase !== 'fall'
      s.dead = true
      s.ko = false
      s.fallT = alreadyDown ? FALL_SECONDS : 0
      // a corpse KEEPS its full extruded volume — it is the living slab laid
      // over, not a single flat plane. Only the walk frame is dropped (the idle
      // front image stays up); the back plane and the interior depth layers stay
      // on so the body retains its thickness lying prone, viewed from any angle.
      s.front.visible = true; s.walk.visible = false; s.back.visible = true
      for (const c of s.cores) c.visible = true
      if (s.weapon) s.weapon.visible = false // drop the blade
      if (s.weaponTrail) s.weaponTrail.visible = false
      if (s.sheath) s.sheath.visible = false // the corpse is a single flat plane — no belt gear
      if (s.bowMesh) { s.bowMesh.visible = false; s.bow = 0 } // the bow falls from a dead hand
      if (s.biteMesh) { s.biteMesh.visible = false; s.bite = 0 } // no snapping from a dead beast
    }
  }

  /** Begin the melt-away decay of an emptied corpse. Clones the corpse's
   *  materials first so the fade is local (never touches living monsters that
   *  share a cached material). `onDone` fires when it has fully melted. */
  startDecay(agentId: string, durMs = 10000, onDone?: () => void): void {
    for (const s of this.sprites) {
      if (s.agent.id !== agentId || s.decaying) continue
      s.decaying = true
      s.decayT = 0
      s.decayDur = durMs / 1000
      s.onDecayDone = onDone
      for (const m of s.all) {
        const mat = m.material
        if (Array.isArray(mat)) continue
        const cl = (mat as THREE.Material).clone()
        cl.transparent = true
        m.material = cl
      }
    }
  }

  update(dt = 0.016): void {
    const finished: Array<{ id: string; cb?: (() => void) | undefined }> = []
    const stood: Array<(() => void) | undefined> = [] // KO'd bodies that just got back up
    for (const s of this.sprites) {
      // ── KNOCKOUT: tip onto the back (0.5 s), clutch the stomach while down,
      //    then stand back up. NOT a corpse — it recovers (see startKnockout). ──
      if (s.ko) {
        const gy0 = surfaceHeightAt(this.surfaces, s.agent.x, s.agent.z, s.groundY ?? 0)
        s.groundY = gy0
        s.group.rotation.order = 'YXZ'
        s.group.position.set(s.agent.x, gy0 + 0.05, s.agent.z)
        const yaw = s.agent.yaw + Math.PI
        s.koT = (s.koT ?? 0) + dt
        if (s.koPhase === 'fall') {
          const fp = Math.min(1, s.koT / FALL_SECONDS)
          const e = fp * fp * (3 - 2 * fp)
          s.group.scale.set(1, 1, 1)
          s.group.rotation.set(-(Math.PI / 2) * e, yaw, 0)
          if (fp >= 1) { s.koPhase = 'down'; s.koT = 0 }
        } else if (s.koPhase === 'down') {
          // supine, CLUTCHING a hurt stomach: a slow belly-curl (scale.y pulse)
          // + a faint writhe read as "holding his gut" while he comes to.
          const clutch = 0.9 + Math.sin(s.koT * 2.6) * 0.05
          s.group.scale.set(1, clutch, 1)
          s.group.rotation.set(-(Math.PI / 2) + Math.sin(s.koT * 2.6) * 0.06, yaw, Math.sin(s.koT * 1.7) * 0.05)
          if (s.koT >= (s.koHold ?? 6)) { s.koPhase = 'rise'; s.koT = 0 }
        } else {
          const rp = Math.min(1, s.koT / FALL_SECONDS)
          const e = rp * rp * (3 - 2 * rp)
          s.group.scale.set(1, 1, 1)
          s.group.rotation.set(-(Math.PI / 2) * (1 - e), yaw, 0)
          if (rp >= 1) {
            s.ko = false
            s.group.rotation.order = 'XYZ'
            s.group.rotation.set(0, yaw, 0)
            s.group.scale.set(1, 1, 1)
            stood.push(s.onKoStand)
          }
        }
        s.front.visible = true; s.walk.visible = false; s.back.visible = true
        for (const c of s.cores) c.visible = true
        if (s.weapon) s.weapon.visible = false
        if (s.weaponTrail) s.weaponTrail.visible = false
        if (s.sheath) s.sheath.visible = false
        if (s.bowMesh) s.bowMesh.visible = false
        continue
      }
      // stand on the walkable surface under the agent (step-gated so they don't
      // pop onto a floor overhead); base ground = 0
      const gy = surfaceHeightAt(this.surfaces, s.agent.x, s.agent.z, s.groundY ?? 0)
      s.groundY = gy
      if (s.dead) {
        // collapse flat on its BACK, facing where it fell — the extruded slab
        // tips straight back (pitch −90° about X) over FALL_SECONDS so its FRONT
        // panel ends facing the sky, not face-planted. Yaw first (order YXZ) so
        // the body just spins flat, head pointing the way it fell.
        s.fallT = Math.min(FALL_SECONDS, (s.fallT ?? FALL_SECONDS) + dt)
        const fp = s.fallT / FALL_SECONDS
        const tilt = (fp * fp * (3 - 2 * fp)) * (Math.PI / 2) // smoothstep upright→supine
        s.group.rotation.order = 'YXZ'
        s.group.position.set(s.agent.x, gy + 0.05, s.agent.z)
        s.group.rotation.set(-tilt, s.agent.yaw + Math.PI, 0)
        if (s.decaying) {
          s.decayT = (s.decayT ?? 0) + dt
          const p = Math.min(1, s.decayT / (s.decayDur ?? 10))
          // hold the body most of the way, then MELT it over the last ~55%:
          // spread wide + squash flat + sink into the floor + fade to nothing
          const mp = Math.max(0, (p - 0.45) / 0.55)
          s.group.scale.set(1 + mp * 0.5, Math.max(0.05, 1 - mp * 0.95), 1 + mp * 0.5)
          s.group.position.y = gy + 0.04 - mp * 0.32
          const op = 1 - mp
          for (const m of s.all) {
            const mat = m.material as THREE.Material & { opacity: number }
            if (mat && !Array.isArray(mat)) mat.opacity = op
          }
          if (p >= 1) { s.decaying = false; finished.push({ id: s.agent.id, cb: s.onDecayDone }) }
        }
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
      // a sleeper KEEPS its full extruded volume while lying flat (same as a
      // corpse): the back plane and interior depth layers stay on through the
      // whole tip-over so the prone body retains its thickness from any angle,
      // rather than degrading to a single flat plane at the halfway tilt.
      const flat = lie > 0.5
      const walking = s.agent.anim === 'walk'
      const stepUp = walking && Math.floor(s.agent.animPhase) % 2 === 1
      s.front.visible = !(walking && stepUp)
      s.walk.visible = walking && stepUp
      s.back.visible = true
      for (const c of s.cores) c.visible = true
      s.flash = Math.max(0, s.flash - dt * 5)
      s.block = Math.max(0, s.block - dt * 4)
      s.jolt = Math.max(0, s.jolt - dt * 1.6)
      s.lunge = Math.max(0, s.lunge - dt * 3.5)
      s.bite = Math.max(0, s.bite - dt * 3.2) // ~0.3s: a fast open-then-snap-shut
      // decay the swing over exactly SWING_MS so a guard's cut runs on the SAME
      // clock as the hero's (both consume swingPose) — not the old faster windmill.
      s.swing = Math.max(0, s.swing - dt * (1000 / SWING_MS))
      s.bow = Math.max(0, s.bow - dt * (1000 / BOW_MS)) // a shot runs on the hero's bow clock
      // ── the held BOW, driven by the SHARED bowPose so an archer draws + looses
      //    on the SAME clock as the hero (bowAnim.ts). `s.bow` runs 1→0 across a
      //    shot, so progress = 1 - s.bow; the QA override pins it for capture. ──
      if (s.bowMesh) {
        const bov = this.bowProgressOverride
        const bprog = bov != null ? bov : s.bow > 0 ? 1 - s.bow : 2
        const bp = bprog >= 0 && bprog < 1 ? bowPose(bprog) : null
        const shownBow = s.weaponDrawn || s.bow > 0 || bov != null
        s.bowMesh.visible = shownBow
        if (shownBow) {
          const fr = s.bowFrames[bowFrame(bp ? bp.draw : BOW_READY.draw)]
          if (fr && s.bowMesh.material !== fr) s.bowMesh.material = fr
          const present = bp ? bp.present : BOW_READY.present
          const recoil = bp ? bp.recoil : 0
          s.bowMesh.position.y = s.h * (0.54 + present * 0.08) // raise as it presents
          s.bowMesh.rotation.z = 1.2 - recoil * 0.22 // the loose kicks the stave
          const sc = 1 + recoil * 0.06
          s.bowMesh.scale.set(sc, sc, 1)
        }
      }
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
        // the hip scabbard shows exactly while the blade is NOT in hand (and is
        // tucked away while lying flat — belt gear fans out once the slab tips)
        if (s.sheath) s.sheath.visible = !shown && !flat
        if (shown) {
          // shoulder carries the whole arc (grip TRAVELS up over the shoulder then
          // down across the body); the wrist snaps the tip through contact. At rest
          // (drawn, not cutting) hold GUARD with a hair of idle sway.
          const shoulderAng = pose ? pose.shoulder : GUARD_SHOULDER + Math.sin(s.agent.animPhase * 0.5) * 0.04
          s.weapon.rotation.z = shoulderAng
          // slide the shoulder pivot OUT to the side at rest (lowered sword beside
          // the leg, not between the legs), back to the true shoulder for the cut.
          const homeX = pose ? s.weaponHomeX : s.weaponRestX
          s.weaponXCur += (homeX - s.weaponXCur) * 0.35
          s.weapon.position.x = s.weaponXCur
          // WRIST: mid-swing the pose snaps the tip through contact VERBATIM (crisp
          // strike); at rest a fixed lift carries the blade FORWARD-AND-UP at the
          // ready (not hanging to the floor, which read as a sword planted in the
          // ground). The idle lift is damped in so settling out of a cut has no
          // blade flick (the wrist is a secondary joint — a frame of lag reads as weight).
          if (pose) s.wristCur = pose.wrist
          else s.wristCur += (IDLE_WRIST - s.wristCur) * 0.5
          s.weaponHand.rotation.z = s.wristCur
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
      // ── the CREATURE BITE maw: OPEN wide then SNAP shut, flashing at contact ──
      // `s.bite` runs 1→0 over the strike; p = 1 - s.bite is the play-head. The
      // maw looms open over the first third (scale grows), then slams shut (scale
      // drops hard), with an opacity envelope that peaks bright right at the snap
      // and fades out — reads as jaws clenching. In-plane (slab child), so it
      // already faces the monster's forward.
      if (s.biteMesh) {
        const bmat = s.biteMesh.material as THREE.MeshBasicMaterial
        if (s.bite <= 0) {
          if (s.biteMesh.visible) { s.biteMesh.visible = false; bmat.opacity = 0 }
        } else {
          s.biteMesh.visible = true
          const p = 1 - s.bite
          let scl: number, op: number
          if (p < 0.3) {
            const t = p / 0.3 // GAPE open (ease-in)
            scl = 0.55 + 0.9 * t * t // 0.55 → 1.45
            op = 0.35 + 0.65 * t // fade in to full by the snap
          } else {
            const t = (p - 0.3) / 0.7 // SNAP shut then settle
            scl = 1.45 - 0.78 * Math.sin(t * Math.PI * 0.5) // 1.45 → ~0.67
            op = 1 - t * t // brightest at the snap, fading to nothing
          }
          s.biteMesh.scale.set(scl, scl, scl)
          bmat.opacity = Math.max(0, Math.min(1, op))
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
      // Amplitude bumped ~35% (0.5→0.68) alongside fighterReach's own ~35%
      // increase (fightAi.ts) — the extra reach needs to visibly read as the
      // creature DASHING further forward to land the hit, not attacking from
      // an oddly generous distance with no tell.
      const lungeF = Math.sin(s.lunge * Math.PI) * 0.68
      // only armed humanoids get the swing's weight-STEP folded in — monsters
      // (no weapon rig) keep their existing lunge-only attack, unchanged.
      const stepF = pose && s.weapon ? pose.step * 0.16 : 0
      const fwd = s.jolt - lungeF - stepF
      const rx = Math.sin(s.agent.yaw) * fwd
      const rz = Math.cos(s.agent.yaw) * fwd
      let px = s.agent.x + rx
      let pz = s.agent.z + rz
      let py = gy + BASE_Y - drop - s.flash * 0.04 + (s.agent.airY || 0)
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
    // fully-melted corpses: remove the slab, then let the scene drop its ash pile
    for (const f of finished) { this.remove(f.id); f.cb?.() }
    // recovered knockouts: the body is back on its feet — the scene revives it
    for (const cb of stood) cb?.()
  }

  /** Knock an agent OUT (non-lethal): it tips onto its back, clutches its
   *  stomach while down for `holdMs`, then stands back up and `onStand` fires
   *  (the scene revives it to 1 HP). A killing blow (`setDead`) overrides it. */
  startKnockout(agentId: string, holdMs = 6000, onStand?: () => void): void {
    for (const s of this.sprites) {
      if (s.agent.id !== agentId || s.dead || s.ko) continue
      s.ko = true
      s.koPhase = 'fall'
      s.koT = 0
      s.koHold = holdMs / 1000
      s.onKoStand = onStand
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

  /** Drop a single agent's slab (e.g. a summoned ally despawning). */
  remove(agentId: string): void {
    this.sprites = this.sprites.filter((s) => {
      if (s.agent.id !== agentId) return true
      this.group.remove(s.group)
      for (const m of s.all) m.geometry.dispose()
      return false
    })
  }

  dispose(): void {
    for (const s of this.sprites) {
      this.group.remove(s.group)
      for (const m of s.all) m.geometry.dispose()
    }
    this.sprites = []
  }
}
