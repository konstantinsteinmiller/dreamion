import * as THREE from 'three'
import { tiledMaterial, cutoutMaterial, loadPixelTexture } from './textures'

/**
 * Shared 3D-in-2D world-building kit.
 *
 * Everything the Dream Garden (`world.ts`) and the Feature Gauntlet test
 * scene (`gauntletWorld.ts`) have in common lives here: the primitive
 * builders (textured boxes, floor patches, cutout fences), the two sprite
 * modes of the art style (static X-cross vegetation vs camera-facing
 * character billboards), the procedural night sky, and the world data
 * types the engine consumes.
 */

/** A collision box. Optional `y0`/`y1` make it HEIGHT-AWARE: it only blocks the
 *  player when their body overlaps [y0,y1] (so a 2nd-floor wall doesn't block the
 *  ground floor). Omit both = full-height (blocks at any elevation — the default
 *  for every existing collider).
 *
 *  `wall` marks the box as a piece of structure rather than a prop. It exists for
 *  CURVED walls: `validateWorld` infers wall-ness from "long + thin", but a round
 *  shell is built from many short tangential chords that individually look like
 *  furniture, and adjacent chords necessarily overlap at their corners — so they
 *  get reported as prop-in-prop bugs. Setting this opts out of that inference
 *  instead of loosening the shared heuristic (which would start excusing real
 *  furniture clashes). Collision itself ignores this field. */
export interface Aabb { x0: number; z0: number; x1: number; z1: number; y0?: number; y1?: number; wall?: boolean }

/**
 * Z-FIGHT SKIN — the minimum gap between two surfaces that must not share a plane.
 *
 * Two faces at EXACTLY the same coordinate flicker: the depth test has no basis
 * to choose between them, so which one wins is decided per-pixel by floating-point
 * noise, and it changes as the camera moves. That is the dithered checkerboard
 * you see on a wall, and NO renderer setting fixes it — the depth buffer here is
 * already 24-bit (sub-millimetre precision at 20 m), so the problem is not
 * precision, it is that the two planes are genuinely identical.
 *
 * There are only two real cures, and this is the second one:
 *   1. Make the volumes INTERPENETRATE — a decorative beam should sink INTO the
 *      wall it sits on, not stop flush against it. Prefer this; it cannot drift.
 *   2. Where they must merely touch, separate them by at least SKIN.
 *
 * 6 mm is chosen to be invisible at the game's texel density (a 64px texture over
 * a ~2 m wall is ~3 cm/texel, so SKIN is a fifth of a texel) while being ~25x the
 * depth buffer's resolution at the far plane — far too big to ever be a tie.
 */
export const SKIN = 0.006

/** A ladder/climb volume: standing inside it, the player ascends/descends
 *  instead of falling (capped at `top` metres). */
export interface ClimbZone extends Aabb { top: number }

/**
 * Forageable plant kinds. Structurally the `ForageKind` of
 * `game/systems/forage.ts`, restated here because the dream layer deliberately
 * keeps no dependency on the game layer (same convention as `DungeonVein`'s
 * `VeinKind`) — but shared from the KIT rather than from one world builder, so
 * the town and the dungeon can both name it without importing each other.
 *
 * The alchemy plants run in three ascending tiers per school: tier 1 grows in
 * the town outskirts and the shallow floors, tier 3 only deep. `kingsSorrel` is
 * the rarest thing that grows — it gates every permanent elixir, so it appears
 * on a handful of deep floors and NOWHERE in the overworld. See alchemy-job.md.
 */
export type ForageKind =
  | 'mushroomBrown' | 'mushroomRed' | 'mushroomCave' | 'herb' | 'berry'
  | 'healPlant' | 'healHerb' | 'healRoot'
  | 'manaNettle' | 'manaHerb' | 'manaRoot'
  | 'swiftLeaf' | 'kingsSorrel'

/** A walkable elevated surface — a flat platform (yAt0===yAt1) or a ramp/stair
 *  whose height interpolates yAt0→yAt1 along `axis`. The player rests on the
 *  highest surface reachable within a step of their feet (base ground = 0). */
export interface WalkSurface {
  x0: number; z0: number; x1: number; z1: number
  yAt0: number; yAt1: number
  axis: 'x' | 'z'
}

/** Height of the highest walkable surface under (x,z) reachable within `stepUp`
 *  of the player's feet; falls back to the base ground plane (0). */
export const surfaceHeightAt = (
  surfaces: WalkSurface[] | undefined,
  x: number,
  z: number,
  feetY: number,
  stepUp = 0.45
): number => {
  let best = 0
  if (!surfaces) return best
  for (const s of surfaces) {
    if (x < s.x0 || x > s.x1 || z < s.z0 || z > s.z1) continue
    const span = s.axis === 'x' ? s.x1 - s.x0 : s.z1 - s.z0
    const t = span > 1e-6 ? Math.max(0, Math.min(1, (s.axis === 'x' ? x - s.x0 : z - s.z0) / span)) : 0
    const h = s.yAt0 + t * (s.yAt1 - s.yAt0)
    if (h <= feetY + stepUp && h > best) best = h
  }
  return best
}

/** Height of the lowest surface ABOVE the player (a ceiling / floor overhead),
 *  or Infinity if none — used to stop the head clipping up through a floor. */
export const ceilingHeightAt = (
  surfaces: WalkSurface[] | undefined,
  x: number,
  z: number,
  feetY: number
): number => {
  let best = Infinity
  if (!surfaces) return best
  for (const s of surfaces) {
    if (x < s.x0 || x > s.x1 || z < s.z0 || z > s.z1) continue
    const span = s.axis === 'x' ? s.x1 - s.x0 : s.z1 - s.z0
    const t = span > 1e-6 ? Math.max(0, Math.min(1, (s.axis === 'x' ? x - s.x0 : z - s.z0) / span)) : 0
    const h = s.yAt0 + t * (s.yAt1 - s.yAt0)
    if (h > feetY + 0.6 && h < best) best = h // a real overhead surface, not the floor underfoot
  }
  return best
}

/** Does the straight segment (ax,az)→(bx,bz) cross any solid collider? Used for
 *  COMBAT line-of-sight so you can't hit — or be hit — through a wall. Colliders
 *  are inset slightly so merely grazing a corner doesn't block; overhead-only
 *  colliders (upper-floor rails, y0 > ~2) are ignored. */
export const segmentBlocked = (ax: number, az: number, bx: number, bz: number, colliders: Aabb[]): boolean => {
  const dx = bx - ax, dz = bz - az
  const IN = 0.08
  for (const c of colliders) {
    if (c.y0 !== undefined && c.y0 > 2) continue // overhead only — not at combat height
    // Liang–Barsky: clip the segment against the (slightly inset) AABB
    let t0 = 0, t1 = 1, ok = true
    const e: Array<[number, number]> = [
      [-dx, ax - (c.x0 + IN)], [dx, (c.x1 - IN) - ax],
      [-dz, az - (c.z0 + IN)], [dz, (c.z1 - IN) - az]
    ]
    for (const [p, q] of e) {
      if (p === 0) { if (q < 0) { ok = false; break } continue }
      const r = q / p
      if (p < 0) { if (r > t1) { ok = false; break } if (r > t0) t0 = r }
      else { if (r < t0) { ok = false; break } if (r < t1) t1 = r }
    }
    if (ok && t0 <= t1) return true
  }
  return false
}

export interface ShardSpot { id: string; x: number; z: number }

export interface DreamWorld {
  group: THREE.Group
  colliders: Aabb[]
  billboards: THREE.Mesh[]
  shardSpots: ShardSpot[]
  npcPos: THREE.Vector3
  waterTexture: THREE.Texture | null
  bounds: Aabb
  /** Optional ladder climb volumes (scenes without ladders omit this). */
  climbZones?: ClimbZone[]
  /** Optional walkable elevated surfaces — ramps/stairs + platform floors. */
  surfaces?: WalkSurface[]
}

/** Deterministic LCG — same generator the Dream Garden has always used, so
 *  existing layouts stay stable. */
export const makeRng = (seed: number): (() => number) => {
  let s = seed
  return () => {
    s = (s * 16807) % 2147483647
    return s / 2147483647
  }
}

export const box = (
  group: THREE.Group,
  colliders: Aabb[] | null,
  cx: number,
  cy: number,
  cz: number,
  sx: number,
  sy: number,
  sz: number,
  material: THREE.Material
): THREE.Mesh => {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), material)
  mesh.position.set(cx, cy, cz)
  group.add(mesh)
  if (colliders) colliders.push({ x0: cx - sx / 2, z0: cz - sz / 2, x1: cx + sx / 2, z1: cz + sz / 2 })
  return mesh
}

/** Horizontal textured patch (floor layers). `lift` avoids z-fighting between
 *  stacked ground layers — grass at 0, dirt/paving/wood slightly above. */
export const floorPatch = (
  group: THREE.Group,
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  texture: string,
  lift: number,
  metersPerRepeat = 2
): void => {
  const w = x1 - x0
  const d = z1 - z0
  const mat = tiledMaterial(texture, w / metersPerRepeat, d / metersPerRepeat)
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat)
  mesh.rotation.x = -Math.PI / 2
  mesh.position.set(x0 + w / 2, lift, z0 + d / 2)
  group.add(mesh)
}

/** Bottom-anchored billboard sprite (camera-facing — characters only). */
export const billboard = (
  group: THREE.Group,
  billboards: THREE.Mesh[],
  texture: string,
  x: number,
  z: number,
  w: number,
  h: number,
  tint?: number
): THREE.Mesh => {
  const geo = new THREE.PlaneGeometry(w, h)
  geo.translate(0, h / 2, 0)
  const mesh = new THREE.Mesh(geo, cutoutMaterial(texture, { doubleSide: true, tint }))
  mesh.position.set(x, 0, z)
  group.add(mesh)
  billboards.push(mesh)
  return mesh
}

/** Vegetation prop: two intertwined perpendicular cutout quads (an X-cross),
 *  standing STATIC in the world — matching the reference (Game.exe), where
 *  you can see the second sheet edge-on when circling a plant. `yaw` varies
 *  the cross orientation so a row of plants doesn't read as copy-paste. */
export const crossSprite = (
  group: THREE.Group,
  texture: string,
  x: number,
  z: number,
  w: number,
  h: number,
  yaw = 0,
  tint?: number
): THREE.Group => {
  const geo = new THREE.PlaneGeometry(w, h)
  geo.translate(0, h / 2, 0)
  const mat = cutoutMaterial(texture, { doubleSide: true, tint })
  const a = new THREE.Mesh(geo, mat)
  const b = new THREE.Mesh(geo, mat)
  b.rotation.y = Math.PI / 2
  const holder = new THREE.Group()
  holder.add(a, b)
  holder.position.set(x, 0, z)
  holder.rotation.y = yaw
  group.add(holder)
  return holder
}

/** A straight fence run built from repeated cutout quads. Adds a thin collider. */
export const fenceRun = (
  group: THREE.Group,
  colliders: Aabb[],
  texture: 'fence-wood' | 'fence-metal',
  x: number,
  z: number,
  length: number,
  alongX: boolean,
  height = 1.1
): void => {
  const metersPerTile = texture === 'fence-wood' ? height * (32 / 24) : height
  const mat = new THREE.MeshBasicMaterial({
    map: loadPixelTexture(texture, length / metersPerTile, 1, { cutout: true }),
    alphaTest: 0.4,
    side: THREE.DoubleSide
  })
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(length, height), mat)
  if (!alongX) mesh.rotation.y = Math.PI / 2
  mesh.position.set(alongX ? x + length / 2 : x, height / 2, alongX ? z : z + length / 2)
  group.add(mesh)
  const t = 0.15
  colliders.push(
    alongX
      ? { x0: x, z0: z - t, x1: x + length, z1: z + t }
      : { x0: x - t, z0: z, x1: x + t, z1: z + length }
  )
}

/**
 * The procedural night sky: vertex-colored gradient dome (no texture — an
 * equirect sky bitmap pinches into radial streaks at the zenith), two crisp
 * star `Points` layers, and the mountain-silhouette ring. Fog-exempt.
 */
// ── day/night sky palettes (horizon → zenith) ──
const SKY_DAY = { horizon: new THREE.Color(0x8fb8e6), zenith: new THREE.Color(0x3f76c8) }
const SKY_DUSK = { horizon: new THREE.Color(0xe8894a), zenith: new THREE.Color(0x5a3f78) }
const SKY_NIGHT = { horizon: new THREE.Color(0x0e2740), zenith: new THREE.Color(0x030710) }

/** Live handles so the scene can drive the sky from the world clock. */
interface SkyState {
  geo: THREE.BufferGeometry
  tArr: Float32Array
  starMats: THREE.PointsMaterial[]
  sunMoon: THREE.Mesh | null
  darkness: number
}
let skyState: SkyState | null = null
const _c1 = new THREE.Color()
const _c2 = new THREE.Color()
const _c3 = new THREE.Color()

/**
 * Set the sky to a darkness in [0,1] (0 = noon, 1 = deep night). Recolours
 * the gradient dome (day → warm dusk → night), fades the stars in, and moves
 * a sun/moon disc. Call each frame from the clock.
 */
export const setSkyTime = (darkness: number): void => {
  const s = skyState
  if (!s) return
  if (Math.abs(darkness - s.darkness) < 0.004) return
  s.darkness = darkness
  const col = s.geo.getAttribute('color') as THREE.BufferAttribute
  const arr = col.array as Float32Array
  // dusk warmth peaks around darkness 0.5
  const warm = Math.sin(Math.max(0, Math.min(1, darkness)) * Math.PI)
  for (let i = 0; i < s.tArr.length; i++) {
    const t = s.tArr[i]!
    // day gradient
    _c1.copy(SKY_DAY.horizon).lerp(SKY_DAY.zenith, t)
    // night gradient
    _c2.copy(SKY_NIGHT.horizon).lerp(SKY_NIGHT.zenith, t)
    _c1.lerp(_c2, darkness)
    // add dusk warmth to the lower sky
    _c3.copy(SKY_DUSK.horizon).lerp(SKY_DUSK.zenith, t)
    _c1.lerp(_c3, warm * (1 - t) * 0.55)
    arr[i * 3] = _c1.r
    arr[i * 3 + 1] = _c1.g
    arr[i * 3 + 2] = _c1.b
  }
  col.needsUpdate = true
  for (const m of s.starMats) { m.opacity = darkness; m.transparent = true }
  if (s.sunMoon) {
    const mat = s.sunMoon.material as THREE.MeshBasicMaterial
    mat.color.set(darkness > 0.5 ? 0xf4f0e0 : 0xfff2c0) // moon vs sun
    // arc across the sky: high at noon, low/below at night
    const ang = (1 - darkness) * Math.PI
    s.sunMoon.position.set(Math.cos(ang) * 120, Math.max(-20, Math.sin(ang) * 90), -60)
  }
}

export const buildNightSky = (group: THREE.Group): void => {
  const skyGeo = new THREE.SphereGeometry(220, 24, 16)
  const skyPos = skyGeo.getAttribute('position')
  const skyCol = new Float32Array(skyPos.count * 3)
  const tArr = new Float32Array(skyPos.count)
  const cHorizon = new THREE.Color(0x0e2740)
  const cZenith = new THREE.Color(0x030710)
  const tmpC = new THREE.Color()
  for (let i = 0; i < skyPos.count; i++) {
    const t = Math.sqrt(Math.max(0, skyPos.getY(i) / 220)) // 0 horizon → 1 zenith
    tArr[i] = t
    tmpC.copy(cHorizon).lerp(cZenith, t)
    skyCol[i * 3] = tmpC.r
    skyCol[i * 3 + 1] = tmpC.g
    skyCol[i * 3 + 2] = tmpC.b
  }
  skyGeo.setAttribute('color', new THREE.BufferAttribute(skyCol, 3))
  const sky = new THREE.Mesh(skyGeo, new THREE.MeshBasicMaterial({
    vertexColors: true,
    side: THREE.BackSide,
    fog: false,
    depthWrite: false
  }))
  sky.renderOrder = -2
  group.add(sky)
  // sun/moon disc
  const sunMoon = new THREE.Mesh(new THREE.CircleGeometry(9, 24), new THREE.MeshBasicMaterial({ color: 0xfff2c0, fog: false, depthWrite: false }))
  sunMoon.renderOrder = -1.6
  sunMoon.position.set(60, 70, -60)
  group.add(sunMoon)
  const starMats: THREE.PointsMaterial[] = []

  // star field: two Points layers (1px dim, 2px bright) on the dome
  const srnd = makeRng(99)
  const makeStars = (count: number, size: number, minBright: number): THREE.Points => {
    const pos = new Float32Array(count * 3)
    const col = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) {
      const az = srnd() * Math.PI * 2
      const el = 0.06 + srnd() * (Math.PI / 2 - 0.06)
      const r = 212
      pos[i * 3] = Math.cos(el) * Math.cos(az) * r
      pos[i * 3 + 1] = Math.sin(el) * r
      pos[i * 3 + 2] = Math.cos(el) * Math.sin(az) * r
      const b = minBright + srnd() * (1 - minBright)
      col[i * 3] = b * 0.92
      col[i * 3 + 1] = b * 0.95
      col[i * 3 + 2] = b
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3))
    const pmat = new THREE.PointsMaterial({
      size,
      sizeAttenuation: false,
      vertexColors: true,
      fog: false,
      depthWrite: false
    })
    starMats.push(pmat)
    const pts = new THREE.Points(geo, pmat)
    pts.renderOrder = -1.5
    return pts
  }
  group.add(makeStars(130, 1, 0.45))
  group.add(makeStars(40, 2, 0.7))
  skyState = { geo: skyGeo, tArr, starMats, sunMoon, darkness: 1 }
  setSkyTime(0.9) // initialise toward the current default (evening-ish)

  const mountainMat = new THREE.MeshBasicMaterial({
    map: loadPixelTexture('mountains', 5, 1),
    side: THREE.BackSide,
    transparent: true,
    fog: false,
    depthWrite: false
  })
  const mountains = new THREE.Mesh(new THREE.CylinderGeometry(150, 150, 34, 48, 1, true), mountainMat)
  mountains.position.y = 17 - 2 // base slightly below ground
  mountains.renderOrder = -1
  group.add(mountains)
}
