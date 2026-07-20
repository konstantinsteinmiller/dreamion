import * as THREE from 'three'
import { tiledMaterial } from './textures'
import { DECAL_OFFSET } from './decals'

/**
 * CYCLOPS RIG + VFX — the floor-10 boss's animated attack gear and impact
 * effects. The cyclops BODY is the standard extruded sprite slab
 * (agentSprites); this module adds the 3D pieces the slab cannot carry:
 *
 *   • a gnarled TREE CLUB on a shoulder pivot, swung through the AOE slam
 *   • the hoisted BOULDER that grows overhead through the throw wind-up
 *     (the "clearly visible if you look at him" telegraph), with a hot glow
 *   • the single EYE flare — pulses with the rage state, flashes when the
 *     weak point is struck
 *   • ground TELEGRAPH rings (slam radius / predicted boulder impact)
 *   • one-shot impact FX: expanding shockwave rings, dust plumes, rock shards
 *
 * Orientation contract: the rig root is placed like the sprite slab
 * (rotation.y = yaw + π), which maps local +Z to the agent's forward. The
 * club swings about local X (a forward overhead chop), the boulder rises on
 * local Y over the head.
 */

/** Visual scale of the whole boss (body slab, club, boulder, eye flare). The
 *  rig's INTERNAL layout keeps the original 4.6 m proportions and the root is
 *  scaled up, so every local offset stays anatomically correct. */
export const CYCLOPS_SCALE = 2
// world-space body proportions (must match DungeonScene's MONSTER_SPRITE entry)
export const CYCLOPS_W = 3.4 * CYCLOPS_SCALE
export const CYCLOPS_H = 4.6 * CYCLOPS_SCALE
/** The eye sits high on the head — the band arrows must land in to crit. */
export const CYCLOPS_EYE_Y0 = 3.5 * CYCLOPS_SCALE
export const CYCLOPS_EYE_Y1 = 4.35 * CYCLOPS_SCALE
/** Anything above the shoulders still counts as the (lesser) head weak spot. */
export const CYCLOPS_HEAD_Y = 3.1 * CYCLOPS_SCALE
/** Horizontal hit radius of the boss's bulk for projectiles. */
export const CYCLOPS_HIT_R = 1.45 * CYCLOPS_SCALE
/** The rig's local-space body height (pre-scale) — internal layout math. */
const LOCAL_H = CYCLOPS_H / CYCLOPS_SCALE

export type CyclopsMode = 'idle' | 'walk' | 'leap' | 'clubWind' | 'clubSlam' | 'throwWind' | 'throwRecover' | 'stagger' | 'dead'

const flat = (c: number, opts: Partial<THREE.MeshBasicMaterialParameters> = {}): THREE.MeshBasicMaterial =>
  new THREE.MeshBasicMaterial({ color: c, ...opts })

// ── craggy displaced rock (local copy of dungeonWorld's helper — the dream
//    modules deliberately don't import each other's internals) ──
const hash3 = (x: number, y: number, z: number, seed: number): number => {
  const s = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719 + seed * 0.137) * 43758.5453
  return s - Math.floor(s)
}
const craggyGeo = (r: number, detail: number, rough: number, seed: number): THREE.BufferGeometry => {
  const geo = new THREE.IcosahedronGeometry(r, detail)
  const p = geo.attributes.position!, v = new THREE.Vector3()
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i)
    const n = hash3(v.x * 2.3, v.y * 2.1, v.z * 2.7, seed)
    const n2 = hash3(v.x * 5.7, v.y * 6.3, v.z * 5.1, seed + 3)
    v.multiplyScalar(1 + (n - 0.5) * rough + (n2 - 0.5) * rough * 0.4)
    p.setXYZ(i, v.x, v.y, v.z)
  }
  geo.computeVertexNormals()
  return geo
}

/** A throwable boulder mesh (also used for the in-flight projectile). */
export const buildBoulder = (r = 0.62, seed = 17): THREE.Mesh => {
  const m = new THREE.Mesh(craggyGeo(r, 1, 0.5, seed), tiledMaterial('cave-rock', 1, 1))
  return m
}

/** The gnarled TREE CLUB: an uprooted young trunk — tapered bole, root-knot
 *  head, snapped branch stubs. Built along +Y from the grip. */
const buildClub = (): THREE.Group => {
  const g = new THREE.Group()
  const wood = tiledMaterial('wood-dark', 1, 2)
  const woodL = flat(0x6e5230)
  // grip → bole: two tapered segments, slightly kinked like a grown trunk
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 1.1, 7), wood)
  grip.position.y = 0.55
  g.add(grip)
  const bole = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.13, 1.5, 7), wood)
  bole.position.set(0.05, 1.75, 0)
  bole.rotation.z = -0.07
  g.add(bole)
  // the HEAD: a root-ball of knots — heavy business end
  const head = new THREE.Mesh(craggyGeo(0.42, 1, 0.42, 31), wood)
  head.position.set(0.1, 2.65, 0)
  head.scale.set(1, 1.25, 1)
  g.add(head)
  for (const [kx, ky, kz, kr] of [
    [0.3, 2.5, 0.15, 0.16], [-0.2, 2.75, -0.1, 0.14], [0.05, 2.95, 0.2, 0.13], [-0.15, 2.4, 0.22, 0.12]
  ] as const) {
    const knot = new THREE.Mesh(craggyGeo(kr, 0, 0.5, kx * 91), woodL)
    knot.position.set(kx, ky, kz)
    g.add(knot)
  }
  // snapped branch stubs jutting off the bole
  for (const [sy, ang, len] of [[1.35, 0.9, 0.34], [1.9, -1.1, 0.3], [2.2, 2.4, 0.26]] as const) {
    const stub = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.07, len, 5), woodL)
    stub.position.y = sy
    stub.rotation.z = ang
    stub.translateY(len / 2)
    g.add(stub)
  }
  return g
}

/** A soft additive radial-glow sprite texture (shared by flares/glows). */
let glowTex: THREE.Texture | null = null
const getGlowTex = (): THREE.Texture => {
  if (glowTex) return glowTex
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const ctx = c.getContext('2d')!
  const grd = ctx.createRadialGradient(32, 32, 2, 32, 32, 31)
  grd.addColorStop(0, 'rgba(255,255,255,1)')
  grd.addColorStop(0.35, 'rgba(255,255,255,0.55)')
  grd.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = grd
  ctx.fillRect(0, 0, 64, 64)
  glowTex = new THREE.CanvasTexture(c)
  return glowTex
}
const glowSprite = (color: number, size: number): THREE.Sprite => {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({
    map: getGlowTex(), color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false
  }))
  s.scale.set(size, size, 1)
  return s
}

/** Flat ground ring (telegraph / shockwave) with the decal depth bias.
 *  ADDITIVE, so it burns visibly even on bright cobble/snow ground. */
const buildRing = (color: number): THREE.Mesh => {
  const m = new THREE.Mesh(
    new THREE.RingGeometry(0.7, 1, 40),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, ...DECAL_OFFSET })
  )
  m.rotation.x = -Math.PI / 2
  m.position.y = 0.06
  return m
}

export class CyclopsRig {
  readonly root = new THREE.Group()
  /** Unscaled sibling of `root` for GROUND rings — parented here (not in the
   *  ×2-scaled root) so telegraph radii stay in true world metres. */
  private groundRoot = new THREE.Group()
  private club: THREE.Group
  private clubPivot = new THREE.Group()
  private boulder: THREE.Mesh
  private boulderGlow: THREE.Sprite
  private eyeFlare: THREE.Sprite
  private eyeHit = 0 // 1→0 flash after a weak-point strike
  private slamRing: THREE.Mesh // slam-radius telegraph, around the boss
  private aimRing: THREE.Mesh // predicted boulder-impact telegraph (world space)
  private aimRingInner: THREE.Mesh
  private t = 0

  constructor(private parent: THREE.Group) {
    // ── club on a shoulder pivot (right shoulder, local +X side) ──
    this.clubPivot.position.set(1.05, 3.0, 0.25)
    this.club = buildClub()
    this.clubPivot.add(this.club)
    this.clubPivot.rotation.x = -2.35 // resting back over the shoulder
    this.root.add(this.clubPivot)
    // ── the hoisted boulder (hidden until a throw winds up) ──
    this.boulder = buildBoulder(0.62, 23)
    this.boulder.visible = false
    this.root.add(this.boulder)
    this.boulderGlow = glowSprite(0xffa040, 2.6)
    this.boulderGlow.visible = false
    this.root.add(this.boulderGlow)
    // ── the EYE flare — the weak point announces itself when it burns ──
    this.eyeFlare = glowSprite(0xffb428, 0.9)
    this.eyeFlare.position.set(-0.62, 3.9, 0.35) // over the drawn eye (head side of the slab)
    this.root.add(this.eyeFlare)
    // ── telegraphs ──
    this.slamRing = buildRing(0xff5024)
    this.groundRoot.add(this.slamRing) // rides with the boss, unscaled radii
    this.aimRing = buildRing(0xff8830)
    this.aimRing.visible = false
    this.aimRingInner = buildRing(0xffb050)
    this.aimRingInner.visible = false
    parent.add(this.aimRing, this.aimRingInner) // world space — sits at the impact point
    this.root.scale.setScalar(CYCLOPS_SCALE) // the whole kit grows with the boss
    parent.add(this.root, this.groundRoot)
  }

  /** Track the agent (same frame convention as the sprite slab). `airY` lifts
   *  the club/boulder kit with the body through the entrance leap. */
  place(x: number, z: number, yaw: number, airY = 0): void {
    this.root.position.set(x, airY, z)
    this.root.rotation.y = yaw + Math.PI
    this.groundRoot.position.set(x, 0, z) // ground rings never leave the ground
    this.groundRoot.rotation.y = yaw + Math.PI
  }

  /** Current world position of the hoisted boulder (throw release point). */
  boulderWorldPos(out: THREE.Vector3): THREE.Vector3 {
    return this.boulder.getWorldPosition(out)
  }

  /** Flash the eye white-hot — feedback for a weak-point hit. */
  flashEye(): void { this.eyeHit = 1 }

  /** Show/update the predicted-impact ring at a world spot (throw telegraph). */
  aimAt(x: number, z: number, r: number, urgency: number): void {
    this.aimRing.visible = this.aimRingInner.visible = true
    this.aimRing.position.set(x, 0.06, z)
    const pulse = 1 + 0.05 * Math.sin(this.t * 16)
    this.aimRing.scale.set(r * pulse, r * pulse, 1)
    const mat = this.aimRing.material as THREE.MeshBasicMaterial
    mat.opacity = 0.55 + urgency * 0.45
    mat.color.setHex(urgency > 0.75 ? 0xff2810 : 0xff7828)
    // inner ring shrinks onto the point as release approaches — a closing iris
    const ir = r * Math.max(0.12, 1 - urgency)
    this.aimRingInner.position.set(x, 0.07, z)
    this.aimRingInner.scale.set(ir, ir, 1)
    ;(this.aimRingInner.material as THREE.MeshBasicMaterial).opacity = 0.45 + urgency * 0.55
  }

  hideAim(): void { this.aimRing.visible = this.aimRingInner.visible = false }

  /**
   * Drive every animated part from the boss FSM.
   * `p` = 0..1 progress through the current mode, `rage` = 0..1 throw-rage.
   */
  setPose(mode: CyclopsMode, p: number, rage: number, dt: number): void {
    this.t += dt
    this.eyeHit = Math.max(0, this.eyeHit - dt * 2.2)
    // ── the eye: idle ember → rage furnace → white flash when struck ──
    const em = this.eyeFlare.material as THREE.SpriteMaterial
    if (mode === 'dead') {
      this.eyeFlare.visible = false
    } else {
      this.eyeFlare.visible = true
      const pulse = 0.5 + 0.5 * Math.sin(this.t * (2 + rage * 6))
      const leapBlaze = mode === 'leap' ? 0.5 : 0 // the vaulting giant announces himself
      const base = 0.3 + rage * 0.45 + leapBlaze + pulse * (0.12 + rage * 0.22)
      em.opacity = Math.min(1, base + this.eyeHit * 1)
      em.color.setHex(this.eyeHit > 0.05 ? 0xffffff : rage > 0.55 || mode === 'leap' ? 0xff5018 : 0xffb428)
      const es = 0.9 + rage * 0.5 + leapBlaze + this.eyeHit * 0.9 + pulse * 0.1
      this.eyeFlare.scale.set(es, es, 1)
    }
    // ── club. Pivot rotates about local X: θ=0 → club straight UP; negative θ
    //    tips it BACK over the shoulder (−z), positive swings it FORWARD-DOWN
    //    through the strike (+z). ──
    const clubMat = this.slamRing.material as THREE.MeshBasicMaterial
    let clubAng = -0.55 // upright shoulder carry, tipped back
    let slamOpacity = 0
    if (mode === 'walk') clubAng = -0.55 + Math.sin(this.t * 5.2) * 0.1 // heft bobs with the stride
    else if (mode === 'leap') {
      // the entrance vault: club reared far back, riding the arc
      clubAng = -1.5 + Math.sin(p * Math.PI) * 0.2
    } else if (mode === 'clubWind') {
      // rear the club back past horizontal — the melee telegraph
      const e = p * p
      clubAng = -0.55 - e * 1.25
      slamOpacity = 0.15 + p * 0.55
    } else if (mode === 'clubSlam') {
      // whip forward-down through the strike, then a heavy bounce-settle
      const e = p < 0.4 ? (p / 0.4) : 1
      const settle = p > 0.55 ? Math.sin((p - 0.55) / 0.45 * Math.PI) * 0.22 : 0
      clubAng = -1.8 + e * 4.15 - settle // −1.8 → ~+2.35 (buried in the ground ahead)
      slamOpacity = Math.max(0, 0.7 - p * 1.4)
    } else if (mode === 'stagger') {
      clubAng = -0.9 + Math.sin(p * Math.PI * 3) * 0.3 // reeling
    } else if (mode === 'dead') {
      clubAng = 2.1 // dropped forward, head in the dirt
    }
    this.clubPivot.rotation.x += (clubAng - this.clubPivot.rotation.x) * Math.min(1, dt * 22)
    // slam telegraph ring pulses around the boss's forward ground (world units —
    // it lives in the UNSCALED groundRoot, so these match the scene's SLAM_R)
    this.slamRing.visible = slamOpacity > 0.01
    if (this.slamRing.visible) {
      this.slamRing.position.set(0, 0.06, 4.2) // centred on the strike zone in front
      const rr = 6.0
      this.slamRing.scale.set(rr, rr, 1)
      clubMat.opacity = slamOpacity * (0.7 + 0.3 * Math.sin(this.t * 14))
    }
    // ── boulder wind-up: hoisted from the shoulder to full overhead ──
    if (mode === 'throwWind') {
      this.boulder.visible = true
      this.boulderGlow.visible = true
      const rise = p * p * (3 - 2 * p) // smoothstep hoist
      const scl = 0.3 + 0.85 * Math.min(1, p * 1.25)
      this.boulder.scale.set(scl, scl, scl)
      // LOCAL_H, not CYCLOPS_H — this runs inside the ×SCALE root frame
      this.boulder.position.set(0.9 - rise * 0.9, 2.6 + rise * (LOCAL_H - 1.4), 0.3 - rise * 0.3)
      this.boulder.rotation.x += dt * 1.5
      this.boulder.rotation.z += dt * 0.9
      const gm = this.boulderGlow.material as THREE.SpriteMaterial
      this.boulderGlow.position.copy(this.boulder.position)
      gm.opacity = 0.12 + p * 0.5 + 0.14 * Math.sin(this.t * (8 + rage * 10))
      gm.color.setHex(rage > 0.55 ? 0xff4a20 : 0xffa040)
      const gs = 1.6 + scl * 1.6
      this.boulderGlow.scale.set(gs, gs, 1)
    } else {
      this.boulder.visible = false
      this.boulderGlow.visible = false
    }
  }

  dispose(): void {
    this.parent.remove(this.root, this.groundRoot, this.aimRing, this.aimRingInner)
    this.groundRoot.traverse((o) => { const mm = o as THREE.Mesh; if (mm.geometry) mm.geometry.dispose() })
    for (const m of [this.aimRing, this.aimRingInner, this.slamRing]) m.geometry.dispose()
    this.root.traverse((o) => { const mm = o as THREE.Mesh; if (mm.geometry) mm.geometry.dispose() })
  }
}

// ═══ one-shot impact FX (shockwaves, dust, shards, flashes) ═══
interface FxItem {
  obj: THREE.Object3D
  life: number
  dur: number
  tick: (k: number, dt: number) => void // k = 0..1 progress
}

export class CyclopsFx {
  private items: FxItem[] = []
  constructor(private parent: THREE.Group) {}

  private push(obj: THREE.Object3D, dur: number, tick: FxItem['tick']): void {
    this.parent.add(obj)
    this.items.push({ obj, life: 0, dur, tick })
  }

  /** An expanding, fading ground shockwave ring. */
  shockwave(x: number, z: number, r1: number, color = 0xd8c8a8, dur = 0.55): void {
    const ring = buildRing(color)
    ring.position.set(x, 0.07, z)
    const mat = ring.material as THREE.MeshBasicMaterial
    this.push(ring, dur, (k) => {
      const r = 0.4 + (r1 - 0.4) * (1 - (1 - k) * (1 - k)) // ease-out expand
      ring.scale.set(r, r, 1)
      mat.opacity = 0.85 * (1 - k)
    })
  }

  /** A burst of rolling dust puffs around a point. */
  dust(x: number, z: number, r: number, n = 8, color = 0x9a8a70): void {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.7
      const d = r * (0.35 + Math.random() * 0.65)
      const puff = new THREE.Mesh(
        craggyGeo(0.28 + Math.random() * 0.25, 0, 0.5, i * 7 + x),
        flat(color, { transparent: true, opacity: 0.5, depthWrite: false })
      )
      puff.position.set(x + Math.cos(a) * d * 0.4, 0.25, z + Math.sin(a) * d * 0.4)
      const vx = Math.cos(a) * d * 1.8, vz = Math.sin(a) * d * 1.8
      const mat = puff.material as THREE.MeshBasicMaterial
      this.push(puff, 0.6 + Math.random() * 0.35, (k, dt) => {
        puff.position.x += vx * dt * (1 - k)
        puff.position.z += vz * dt * (1 - k)
        puff.position.y += dt * (0.8 - k)
        const s = 1 + k * 2.1
        puff.scale.set(s, s * 0.8, s)
        mat.opacity = 0.5 * (1 - k)
      })
    }
  }

  /** Rock shards blasted out of an impact, falling under gravity. */
  shards(x: number, y: number, z: number, n = 10): void {
    for (let i = 0; i < n; i++) {
      const shard = new THREE.Mesh(craggyGeo(0.09 + Math.random() * 0.1, 0, 0.6, i * 13 + z), tiledMaterial('cave-rock', 1, 1))
      shard.position.set(x, y, z)
      const a = Math.random() * Math.PI * 2
      const sp = 2.5 + Math.random() * 4
      let vx = Math.cos(a) * sp, vz = Math.sin(a) * sp, vy = 2.5 + Math.random() * 4
      const rx = (Math.random() - 0.5) * 12, rz = (Math.random() - 0.5) * 12
      this.push(shard, 0.9 + Math.random() * 0.4, (_k, dt) => {
        vy -= 14 * dt
        shard.position.x += vx * dt; shard.position.y += vy * dt; shard.position.z += vz * dt
        if (shard.position.y < 0.06) { shard.position.y = 0.06; vy *= -0.3; vx *= 0.6; vz *= 0.6 }
        shard.rotation.x += rx * dt; shard.rotation.z += rz * dt
      })
    }
  }

  /** A brief additive light flash (impact / eye-crit pop). */
  flash(x: number, y: number, z: number, color: number, size: number, dur = 0.28): void {
    const s = glowSprite(color, size)
    s.position.set(x, y, z)
    const mat = s.material as THREE.SpriteMaterial
    this.push(s, dur, (k) => {
      mat.opacity = 1 - k
      const sc = size * (1 + k * 1.6)
      s.scale.set(sc, sc, 1)
    })
  }

  update(dt: number): void {
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i]!
      it.life += dt
      const k = Math.min(1, it.life / it.dur)
      it.tick(k, dt)
      if (k >= 1) {
        this.parent.remove(it.obj)
        const m = it.obj as THREE.Mesh
        if (m.geometry) m.geometry.dispose()
        this.items.splice(i, 1)
      }
    }
  }

  dispose(): void {
    for (const it of this.items) {
      this.parent.remove(it.obj)
      const m = it.obj as THREE.Mesh
      if (m.geometry) m.geometry.dispose()
    }
    this.items = []
  }
}
