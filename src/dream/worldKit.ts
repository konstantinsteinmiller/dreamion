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

export interface Aabb { x0: number; z0: number; x1: number; z1: number }

export interface ShardSpot { id: string; x: number; z: number }

export interface DreamWorld {
  group: THREE.Group
  colliders: Aabb[]
  billboards: THREE.Mesh[]
  shardSpots: ShardSpot[]
  npcPos: THREE.Vector3
  waterTexture: THREE.Texture | null
  bounds: Aabb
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
export const buildNightSky = (group: THREE.Group): void => {
  const skyGeo = new THREE.SphereGeometry(220, 24, 16)
  const skyPos = skyGeo.getAttribute('position')
  const skyCol = new Float32Array(skyPos.count * 3)
  const cHorizon = new THREE.Color(0x0e2740)
  const cZenith = new THREE.Color(0x030710)
  const tmpC = new THREE.Color()
  for (let i = 0; i < skyPos.count; i++) {
    const t = Math.sqrt(Math.max(0, skyPos.getY(i) / 220)) // 0 horizon → 1 zenith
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
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({
      size,
      sizeAttenuation: false,
      vertexColors: true,
      fog: false,
      depthWrite: false
    }))
    pts.renderOrder = -1.5
    return pts
  }
  group.add(makeStars(130, 1, 0.45))
  group.add(makeStars(40, 2, 0.7))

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
