import * as THREE from 'three'
import { tiledMaterial, cutoutMaterial, loadPixelTexture } from './textures'
import {
  type Aabb,
  type DreamWorld,
  type ShardSpot,
  makeRng,
  box,
  floorPatch,
  billboard,
  crossSprite,
  fenceRun,
  buildNightSky
} from './worldKit'

/**
 * The Dream Garden — the prototype scene of Dreamion.
 *
 * A data-driven builder that assembles the whole 3D-in-2D world:
 *   • 3D geometry (walls, floors, tent, market stand, house) skinned with
 *     tiled pixel-art textures,
 *   • static X-cross vegetation + camera-facing character billboards,
 *   • alpha-cutout fence quads,
 *   • the procedural night sky + mountain ring (worldKit),
 *   • an AABB collider list for the player controller,
 *   • shard + NPC placement.
 *
 * Everything is unlit (MeshBasicMaterial): the night mood is baked into the
 * palette and distance shading comes from the scene fog — exactly how the
 * reference (Game.exe) reads, and nearly free on the GPU.
 */

export type { Aabb, DreamWorld, ShardSpot, ClimbZone, WalkSurface } from './worldKit'
export { surfaceHeightAt, ceilingHeightAt } from './worldKit'

// Courtyard extents (walls sit ON these lines)
const X0 = -24
const X1 = 24
const Z0 = -18
const Z1 = 18
const WALL_H = 4

/** The camping tent: sloped canvas roofs, canvas back, trimmed front gable
 *  with a doorway cut out (reference image 8). */
const buildTent = (group: THREE.Group, colliders: Aabb[], tx: number, tz: number): void => {
  const w = 2.4 // half-width
  const d = 4.4 // depth
  const h = 2.6 // ridge height
  const zn = tz - d / 2
  const zp = tz + d / 2
  const canvas = new THREE.MeshBasicMaterial({
    map: loadPixelTexture('tent-canvas', 3, 2),
    side: THREE.DoubleSide
  })
  const roof = (sign: number): void => {
    const geo = new THREE.BufferGeometry()
    const v = new Float32Array([
      tx + sign * w, 0, zn,
      tx + sign * w, 0, zp,
      tx, h, zp,
      tx, h, zn
    ])
    geo.setAttribute('position', new THREE.BufferAttribute(v, 3))
    geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 3, 0, 3, 2, 0, 2]), 2))
    geo.setIndex(sign > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2])
    geo.computeVertexNormals()
    group.add(new THREE.Mesh(geo, canvas))
  }
  roof(-1)
  roof(1)
  // back gable (solid canvas triangle)
  const back = new THREE.BufferGeometry()
  back.setAttribute('position', new THREE.BufferAttribute(new Float32Array([
    tx - w, 0, zn, tx + w, 0, zn, tx, h, zn
  ]), 3))
  back.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 2, 0, 1, 1.6]), 2))
  back.setIndex([0, 1, 2])
  group.add(new THREE.Mesh(back, canvas))
  // front gable (ref image 8): canvas triangle with trimmed doorway CUT OUT
  // of the texture (alpha hole), so the real interior shows through it
  const frontMat = new THREE.MeshBasicMaterial({
    map: loadPixelTexture('tent-front', 1, 1, { cutout: true }),
    alphaTest: 0.4,
    side: THREE.DoubleSide
  })
  const front = new THREE.Mesh(new THREE.PlaneGeometry(w * 2, h), frontMat)
  front.position.set(tx, h / 2, zp - 0.06)
  group.add(front)
  // interior: maroon plank back wall (visible through the doorway, ref 8)
  const backWall = tiledMaterial('wall-planks', 2, 1)
  backWall.color.set(0x8a7070) // darken — unlit interior
  const interior = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.6, h * 0.62), backWall)
  interior.position.set(tx, h * 0.31, zn + 0.25)
  group.add(interior)
  // interior floor
  floorPatch(group, tx - w, zn, tx + w, zp, 'floor-wood', 0.03)
  // colliders: sloped sides + back; front canvas blocks EXCEPT the doorway
  colliders.push({ x0: tx - w - 0.1, z0: zn, x1: tx - w + 0.55, z1: zp })
  colliders.push({ x0: tx + w - 0.55, z0: zn, x1: tx + w + 0.1, z1: zp })
  colliders.push({ x0: tx - w, z0: zn - 0.1, x1: tx + w, z1: zn + 0.2 })
  colliders.push({ x0: tx - w, z0: zp - 0.2, x1: tx - 0.85, z1: zp + 0.05 })
  colliders.push({ x0: tx + 0.85, z0: zp - 0.2, x1: tx + w, z1: zp + 0.05 })
}

/** Market/storage stand: 4 wooden posts + canvas canopy + crate stacks. */
const buildStand = (group: THREE.Group, colliders: Aabb[], cx: number, cz: number): void => {
  const w = 3.6 // half extents
  const d = 3
  const h = 3
  const post = new THREE.MeshBasicMaterial({ color: 0x8a6a42 })
  const postSpots: Array<[number, number]> = [[cx - w, cz - d], [cx + w, cz - d], [cx - w, cz + d], [cx + w, cz + d]]
  for (const [px, pz] of postSpots) {
    box(group, colliders, px, h / 2, pz, 0.22, h, 0.22, post)
  }
  const canopyMat = new THREE.MeshBasicMaterial({
    map: loadPixelTexture('canopy', w * 2 / 2, d * 2 / 2),
    side: THREE.DoubleSide
  })
  const canopy = new THREE.Mesh(new THREE.PlaneGeometry(w * 2 + 0.6, d * 2 + 0.6), canopyMat)
  canopy.rotation.x = -Math.PI / 2
  canopy.position.set(cx, h, cz)
  group.add(canopy)
  floorPatch(group, cx - w, cz - d, cx + w, cz + d, 'floor-wood', 0.02)
  // crate stacks (reference image 4)
  const a = tiledMaterial('crate-a')
  const b = tiledMaterial('crate-b')
  box(group, colliders, cx - 1.8, 0.6, cz - 1.6, 1.2, 1.2, 1.2, a)
  box(group, colliders, cx - 0.4, 0.5, cz - 1.9, 1.0, 1.0, 1.0, b)
  box(group, null, cx - 1.5, 1.6, cz - 1.7, 0.8, 0.8, 0.8, b) // stacked, no extra collider
  box(group, colliders, cx + 1.9, 0.8, cz - 1.2, 1.6, 1.6, 1.6, a)
  box(group, null, cx + 1.9, 2.2, cz - 1.3, 1.2, 1.2, 1.2, b)
  box(group, colliders, cx + 1.4, 0.5, cz + 1.6, 1.0, 1.0, 1.0, a)
}

export const buildWorld = (): DreamWorld => {
  const group = new THREE.Group()
  const colliders: Aabb[] = []
  const billboards: THREE.Mesh[] = []

  buildNightSky(group)

  // ── ground layers ──
  // grass base covers the whole courtyard + apron outside the walls
  floorPatch(group, X0 - 40, Z0 - 40, X1 + 40, Z1 + 40, 'floor-grass', 0)
  // plaza + paths (paving)
  floorPatch(group, -8, 6, 8, 17.4, 'floor-paving', 0.02)
  floorPatch(group, -2, -6, 2, 6, 'floor-paving', 0.02)
  floorPatch(group, 2, -2, 17, 2, 'floor-paving', 0.02) // east path → house/stand
  floorPatch(group, -2, -10, 2, -6, 'floor-dirt', 0.01) // north path fades to dirt
  floorPatch(group, -19.5, -15.5, -8.5, -7, 'floor-dirt', 0.01) // tent camp patch
  // pool rim
  floorPatch(group, -20, 6.5, -10, 14.5, 'floor-paving', 0.02)

  // ── perimeter walls ──
  const wallLenX = X1 - X0 + 2
  const wallMatNS = tiledMaterial('wall-stone', wallLenX / 2, WALL_H / 2)
  const wallMatEW = tiledMaterial('wall-stone', (Z1 - Z0) / 2, WALL_H / 2)
  box(group, colliders, 0, WALL_H / 2, Z0, wallLenX, WALL_H, 1, wallMatNS)
  box(group, colliders, 0, WALL_H / 2, Z1, wallLenX, WALL_H, 1, wallMatNS)
  box(group, colliders, X0, WALL_H / 2, 0, 1, WALL_H, Z1 - Z0, wallMatEW)
  box(group, colliders, X1, WALL_H / 2, 0, 1, WALL_H, Z1 - Z0, wallMatEW)

  // ── the red plank house along the east wall (reference image 5) ──
  const houseMat = tiledMaterial('wall-planks', 5, 2.5)
  box(group, colliders, 21.5, 2.5, 7, 4.5, 5, 10, houseMat)
  const door = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 2.2), cutoutMaterial('door'))
  door.rotation.y = -Math.PI / 2
  door.position.set(19.24, 1.1, 7)
  group.add(door)

  // ── tent camp (NW) ──
  buildTent(group, colliders, -14, -11.5)
  fenceRun(group, colliders, 'fence-wood', -19, -7.2, 2.6, true, 1.0)
  fenceRun(group, colliders, 'fence-wood', -11.4, -7.2, 2.6, true, 1.0)
  fenceRun(group, colliders, 'fence-wood', -19.2, -15.2, 4.5, false, 1.0)

  // ── market stand (NE) ──
  buildStand(group, colliders, 13, -11)

  // ── water basin (SW), fenced with the blue-violet metal fence ──
  const waterTexture = loadPixelTexture('water', 4, 3)
  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(8, 6),
    new THREE.MeshBasicMaterial({ map: waterTexture })
  )
  water.rotation.x = -Math.PI / 2
  water.position.set(-15, 0.05, 10.5)
  group.add(water)
  fenceRun(group, colliders, 'fence-metal', -19.5, 7, 9, true, 1.15)
  fenceRun(group, colliders, 'fence-metal', -19.5, 14, 9, true, 1.15)
  fenceRun(group, colliders, 'fence-metal', -19.5, 7, 7, false, 1.15)
  fenceRun(group, colliders, 'fence-metal', -10.5, 7, 7, false, 1.15)

  // deterministic pseudo-random spread for vegetation placement/orientation
  const rnd = makeRng(7)

  // ── trees inside the courtyard (huge, fat-trunked — reference image 1) ──
  const pineSpots: Array<[number, number, number]> = [
    [-4.5, -13.5, 15], [3, -14, 13], [-8.5, -9.5, 12]
  ]
  for (const [px, pz, ph] of pineSpots) {
    crossSprite(group, 'pine', px, pz, ph * 0.75, ph, rnd() * Math.PI)
    colliders.push({ x0: px - 0.45, z0: pz - 0.45, x1: px + 0.45, z1: pz + 0.45 })
  }
  crossSprite(group, 'tree-oak', 16, 11, 7.4, 8.5, rnd() * Math.PI)
  colliders.push({ x0: 15.6, z0: 10.6, x1: 16.4, z1: 11.4 })

  // ── plants ──
  const plants: Array<[string, number, number, number, number]> = [
    ['plant-fern', -3.5, -11.5, 1.6, 1.3],
    ['plant-agave', 3, -12.5, 1.7, 1.35],
    ['plant-fern', 6.5, -8.5, 1.5, 1.2],
    ['plant-agave', -7, -7.5, 1.5, 1.2],
    ['bush', -21.5, -3, 2.2, 1.5],
    ['bush', -21, 16, 2.0, 1.4],
    ['bush', 21.5, 15.5, 2.2, 1.5],
    ['plant-agave', 19.5, 13.5, 1.6, 1.3],
    ['plant-fern', 10, 8, 1.6, 1.3],
    ['bush', 9, -16.5, 2.0, 1.4],
    ['plant-agave', -17.5, 3.5, 1.6, 1.3],
    ['plant-fern', -12, 3, 1.5, 1.2]
  ]
  for (const [tex, px, pz, pw, ph] of plants) {
    crossSprite(group, tex, px, pz, pw, ph, rnd() * Math.PI)
  }
  // grass tufts sprinkled on the lawn
  for (let i = 0; i < 34; i++) {
    const px = X0 + 2 + rnd() * (X1 - X0 - 4)
    const pz = Z0 + 2 + rnd() * (Z1 - Z0 - 4)
    const yaw = rnd() * Math.PI
    // keep tufts off the plaza / pool / stand areas (visual noise there)
    if (px > -9 && px < 9 && pz > 5) continue
    if (px < -9 && pz > 6) continue
    if (px > 9 && pz < -7) continue
    crossSprite(group, 'grass-tuft', px, pz, 0.55, 0.45, yaw)
  }

  // ── pine forest OUTSIDE the walls (the reference's tree-crowded skyline) ──
  for (let i = 0; i < 46; i++) {
    const side = i % 4
    const along = rnd()
    const off = 3 + rnd() * 7
    let px = 0
    let pz = 0
    if (side === 0) { px = X0 + along * (X1 - X0); pz = Z0 - off }
    else if (side === 1) { px = X0 + along * (X1 - X0); pz = Z1 + off }
    else if (side === 2) { px = X0 - off; pz = Z0 + along * (Z1 - Z0) }
    else { px = X1 + off; pz = Z0 + along * (Z1 - Z0) }
    const h = 9 + rnd() * 6
    // farther pines get a darker night tint so the forest reads deep
    const t = off / 10
    const tintChannel = Math.round(255 - t * 130)
    const tint = (tintChannel << 16) | (tintChannel << 8) | tintChannel
    crossSprite(group, 'pine', px, pz, h * 0.75, h, rnd() * Math.PI, tint)
  }

  // ── NPC (the sleeping stranger by the tent) ──
  const npcPos = new THREE.Vector3(-9.6, 0, -5.6)
  billboard(group, billboards, 'npc', npcPos.x, npcPos.z, 0.95, 1.55)
  colliders.push({ x0: npcPos.x - 0.35, z0: npcPos.z - 0.35, x1: npcPos.x + 0.35, z1: npcPos.z + 0.35 })

  // ── dream shard spots ──
  const shardSpots: ShardSpot[] = [
    { id: 'plaza', x: 0, z: -3.5 },
    { id: 'tent', x: -14, z: -11.5 },
    { id: 'stand', x: 13, z: -12.2 },
    { id: 'pool', x: -15, z: 15.6 },
    { id: 'oak', x: 17.2, z: 9.6 },
    { id: 'corner', x: -21.5, z: -16 }
  ]

  return {
    group,
    colliders,
    billboards,
    shardSpots,
    npcPos,
    waterTexture,
    bounds: { x0: X0 + 0.9, z0: Z0 + 0.9, x1: X1 - 0.9, z1: Z1 - 0.9 }
  }
}
