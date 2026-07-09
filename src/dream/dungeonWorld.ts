import * as THREE from 'three'
import { tiledMaterial, cutoutMaterial } from './textures'
import { box, crossSprite, buildNightSky, makeRng, type DreamWorld, type Aabb } from './worldKit'
import { buildFire } from './fireMesh'
import { buildPortal } from './portalMesh'
import { groundShadow, lightPool } from './decals'

/**
 * DUNGEON — three descending floors, each a different biome:
 *   1 · a rocky CAVE (torch-lit, near-black)
 *   2 · a MOUNTAIN pass (cliffs and switchbacks under an open sky)
 *   3 · a great FOREST with named POI landmarks
 * Each floor has an entrance portal (back to Dreamis) and an exit portal
 * (down to the next floor). Monsters grow stronger and smarter with depth.
 */

export type MonsterKind =
  | 'crawler' | 'lurker' | 'guardian' // floor 1 (weak)
  | 'warg' | 'ogre' // floor 2 (mountain)
  | 'stalker' | 'bandit' | 'marauder' // floor 3 (forest, smart)
export interface MonsterSpawn { id: string; x: number; z: number; kind: MonsterKind }
export interface DungeonChest { id: string; x: number; z: number; valuable: boolean }
export interface DungeonPortal { x: number; z: number }
export interface DungeonPoi { x: number; z: number; name: string }

export interface DungeonWorld extends DreamWorld {
  floor: number
  theme: 'cave' | 'mountain' | 'forest'
  entrance: DungeonPortal
  exit: DungeonPortal
  monsters: MonsterSpawn[]
  chests: DungeonChest[]
  torches: THREE.Mesh[]
  pois: DungeonPoi[]
  /** Forageable plants (the scene spawns pickupable sprites at these spots). */
  forage: Array<{ kind: 'mushroomBrown' | 'mushroomRed' | 'mushroomCave' | 'herb'; x: number; z: number }>
}

const flat = (c: number): THREE.MeshBasicMaterial => new THREE.MeshBasicMaterial({ color: c })

interface Ctx {
  group: THREE.Group
  colliders: Aabb[]
  billboards: THREE.Mesh[]
  torches: THREE.Mesh[]
  pois: DungeonPoi[]
  monsters: MonsterSpawn[]
  chests: DungeonChest[]
  forage: DungeonWorld['forage']
  bounds: Aabb
  rnd: () => number
  wall: (x0: number, z0: number, x1: number, z1: number, h?: number, mat?: THREE.Material) => void
  floorPatch: (cx: number, cz: number, w: number, d: number, mat: THREE.Material, y?: number) => void
  ceil: (cx: number, cz: number, w: number, d: number) => void
  torch: (x: number, z: number) => void
  portal: (cx: number, cz: number, color: number) => void
  tree: (x: number, z: number, oak?: boolean, scale?: number) => void
  peak: (x: number, z: number, r: number, h: number) => void
}

// ── dungeon materials: organic cave rock everywhere, with masonry accents ──
const rock = tiledMaterial('cave-rock', 3, 2) // default wall (natural rock)
const rockDark = flat(0x3a352c)
const caveFloorMat = tiledMaterial('cave-floor', 10, 10)
const caveCeilMat = ((): THREE.MeshBasicMaterial => {
  const m = (tiledMaterial('cave-rock', 6, 6) as THREE.MeshBasicMaterial).clone()
  m.color.setHex(0x2c2620) // dim shadow overhead — still reads as rough rock, not a black void
  return m
})()
const rockPropMat = tiledMaterial('cave-rock', 1, 1)
const stoneMat = tiledMaterial('wall-stone', 1, 1) // dressed masonry (columns, shrines)
const oreMat = tiledMaterial('ore-vein', 1, 1)
const woodMat = tiledMaterial('wall-planks', 1, 1)
const mossRockMat = tiledMaterial('moss-rock', 1, 1) // damp accent floor/wall
const snowRockMat = tiledMaterial('snow-rock', 1, 1) // snow-capped peaks

const makeCtx = (seed: number): Ctx => {
  const group = new THREE.Group()
  const colliders: Aabb[] = []
  const billboards: THREE.Mesh[] = []
  const torches: THREE.Mesh[] = []
  const rnd = makeRng(seed)
  const c: Ctx = {
    group, colliders, billboards, torches, pois: [], monsters: [], chests: [], forage: [],
    bounds: { x0: -40, z0: -70, x1: 40, z1: 8 }, rnd,
    wall: (x0, z0, x1, z1, h = 5, mat = rock) => {
      const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2
      const horiz = Math.abs(x1 - x0) >= Math.abs(z1 - z0)
      const len = Math.hypot(x1 - x0, z1 - z0) + 1
      box(group, colliders, cx, h / 2, cz, horiz ? len : 1, h, horiz ? 1 : len, mat)
    },
    floorPatch: (cx, cz, w, d, mat, y = 0.01) => {
      const f = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat)
      f.rotation.x = -Math.PI / 2
      f.position.set(cx, y, cz)
      group.add(f)
    },
    ceil: (cx, cz, w, d) => {
      const cm = new THREE.Mesh(new THREE.PlaneGeometry(w, d), caveCeilMat)
      cm.rotation.x = Math.PI / 2
      cm.position.set(cx, 4.6, cz)
      group.add(cm)
    },
    torch: (x, z) => {
      // a FLOOR-STANDING iron cresset torch grounded from the floor up, so it
      // never floats in mid-air (wall-bracket torches looked broken when placed
      // out in the open). Thin shaft → left non-colliding so it can't block a hall.
      box(group, null, x, 1.15, z, 0.12, 2.3, 0.12, flat(0x241c16)) // iron shaft from the floor
      box(group, null, x, 2.16, z, 0.2, 0.18, 0.2, flat(0x0e0a07)) // basket foot
      box(group, null, x, 2.34, z, 0.3, 0.28, 0.3, flat(0x1c1712)) // fuel basket
      const flame = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.9), cutoutMaterial('fire', { doubleSide: true }))
      flame.position.set(x, 2.72, z)
      group.add(flame)
      billboards.push(flame)
      torches.push(flame)
      lightPool(group, x, z, 2.0, 0xffa848, 0.4) // warm pool on the cave floor
    },
    portal: (cx, cz, color) => {
      // a runed-stone gate framing a swirling energy veil (see portalMesh)
      buildPortal(group, colliders, cx, cz, color)
    },
    tree: (x, z, oak = false, scale = 1) => {
      crossSprite(group, oak ? 'tree-oak' : 'pine', x, z, (oak ? 3 : 2.4) * scale, (oak ? 4 : 3.6) * scale, rnd() * Math.PI)
      colliders.push({ x0: x - 0.35, z0: z - 0.35, x1: x + 0.35, z1: z + 0.35 })
      groundShadow(group, x, z, (oak ? 1.3 : 1.0) * scale, 0.5) // ground the tree
    },
    peak: (x, z, r, h) => {
      // a craggy textured peak: a main cone + a smaller offset spur for a
      // jagged, less-perfectly-conical silhouette
      const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), rockPropMat)
      cone.position.set(x, h / 2, z)
      cone.rotation.y = rnd() * Math.PI
      cone.scale.set(1, 1, 0.8 + rnd() * 0.3)
      group.add(cone)
      const spur = new THREE.Mesh(new THREE.ConeGeometry(r * 0.55, h * 0.7, 6), rockPropMat)
      spur.position.set(x + (rnd() - 0.5) * r, h * 0.35, z + (rnd() - 0.5) * r)
      spur.rotation.y = rnd() * Math.PI
      group.add(spur)
      colliders.push({ x0: x - r * 0.7, z0: z - r * 0.7, x1: x + r * 0.7, z1: z + r * 0.7 })
    }
  }
  return c
}

// ─── fine-grained dungeon props (textured, real 3D shapes) ────────────────────
/** A lumpy rock boulder (low-poly icosahedron, cave-rock textured). */
const addBoulder = (c: Ctx, x: number, z: number, r: number, collide = true): void => {
  const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 0), rockPropMat)
  m.position.set(x, r * 0.62, z)
  m.rotation.set(c.rnd() * Math.PI, c.rnd() * Math.PI, c.rnd() * Math.PI)
  m.scale.set(1, 0.7 + c.rnd() * 0.4, 1)
  c.group.add(m)
  if (r > 0.5) groundShadow(c.group, x, z, r * 0.95, 0.45) // ground the bigger boulders
  if (collide) c.colliders.push({ x0: x - r * 0.7, z0: z - r * 0.7, x1: x + r * 0.7, z1: z + r * 0.7 })
}
/** A pile of rocks — one big boulder ringed by smaller ones. */
const addRockCluster = (c: Ctx, x: number, z: number, s = 1): void => {
  addBoulder(c, x, z, 0.85 * s)
  const n = 2 + Math.floor(c.rnd() * 3)
  for (let i = 0; i < n; i++) {
    const a = c.rnd() * Math.PI * 2, d = (0.6 + c.rnd() * 0.7) * s
    addBoulder(c, x + Math.cos(a) * d, z + Math.sin(a) * d, (0.28 + c.rnd() * 0.38) * s, false)
  }
}
/** A stalagmite (from the floor) or stalactite (from the 4.6 m ceiling). */
const addStalagmite = (c: Ctx, x: number, z: number, h: number, up = true): void => {
  const m = new THREE.Mesh(new THREE.ConeGeometry(h * 0.3, h, 7), rockPropMat)
  m.rotation.y = c.rnd() * Math.PI
  if (up) { m.position.set(x, h / 2, z); c.colliders.push({ x0: x - h * 0.22, z0: z - h * 0.22, x1: x + h * 0.22, z1: z + h * 0.22 }) }
  else { m.position.set(x, 4.6 - h / 2, z); m.rotation.z = Math.PI }
  c.group.add(m)
}
/** A dressed-stone column: stepped base, fluted shaft, flared capital. */
const addColumn = (c: Ctx, x: number, z: number, h = 4.4): void => {
  box(c.group, c.colliders, x, 0.22, z, 1.15, 0.44, 1.15, stoneMat) // base
  box(c.group, null, x, 0.5, z, 0.95, 0.12, 0.95, stoneMat) // torus-ish step
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.44, h - 1.1, 12), stoneMat)
  shaft.position.set(x, 0.56 + (h - 1.1) / 2, z)
  c.group.add(shaft)
  box(c.group, null, x, h - 0.5, z, 0.95, 0.14, 0.95, stoneMat) // necking
  box(c.group, null, x, h - 0.25, z, 1.25, 0.4, 1.25, stoneMat) // capital
  c.colliders.push({ x0: x - 0.46, z0: z - 0.46, x1: x + 0.46, z1: z + 0.46 })
}
/** An iron fire-bowl on a stone stand, with a real crossed-plane flame. */
const addBrazier = (c: Ctx, x: number, z: number): void => {
  box(c.group, c.colliders, x, 0.45, z, 0.34, 0.9, 0.34, stoneMat) // stand
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.28, 0.36, 12), flat(0x241f1b))
  bowl.position.set(x, 1.08, z)
  c.group.add(bowl)
  const f = buildFire(c.group, x, z, 0.5)
  f.position.y = 1.2
}
/** Timber mine supports: two posts + a lintel beam across a corridor. */
const addWoodSupport = (c: Ctx, x: number, z: number, span = 3): void => {
  for (const sx of [-span / 2, span / 2]) box(c.group, c.colliders, x + sx, 1.6, z, 0.28, 3.2, 0.28, woodMat)
  box(c.group, null, x, 3.35, z, span + 0.5, 0.3, 0.32, woodMat)
}
/** A glowing crystal cluster (cutout sprite) with a matching ore boulder. */
const addCrystals = (c: Ctx, x: number, z: number, s = 1): void => {
  crossSprite(c.group, 'crystal', x, z, 1.1 * s, 1.5 * s, c.rnd() * Math.PI)
  const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.5 * s, 0), oreMat)
  m.position.set(x, 0.3 * s, z)
  m.rotation.set(c.rnd() * Math.PI, c.rnd() * Math.PI, c.rnd() * Math.PI)
  c.group.add(m)
  c.colliders.push({ x0: x - 0.5 * s, z0: z - 0.5 * s, x1: x + 0.5 * s, z1: z + 0.5 * s })
}
/** A flat cutout decal laid on the ground (bones, scorch, etc.). */
const addFloorDecal = (c: Ctx, tex: string, x: number, z: number, size: number): void => {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size * 0.62), cutoutMaterial(tex, { doubleSide: true }))
  m.rotation.x = -Math.PI / 2
  m.rotation.z = c.rnd() * Math.PI
  m.position.set(x, 0.03, z)
  c.group.add(m)
}
/** A cobweb strung in a high corner (small vertical cutout quad). */
const addCobweb = (c: Ctx, x: number, z: number): void => {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.3), cutoutMaterial('cobweb', { doubleSide: true }))
  m.position.set(x, 3.6, z)
  m.rotation.y = c.rnd() * Math.PI
  c.group.add(m)
}
/** Scatter small rubble stones + the odd mushroom/bone around a point. */
const scatterDetail = (c: Ctx, cx: number, cz: number, spread: number, count: number): void => {
  for (let i = 0; i < count; i++) {
    const x = cx + (c.rnd() - 0.5) * spread
    const z = cz + (c.rnd() - 0.5) * spread
    const r = c.rnd()
    if (r < 0.5) addBoulder(c, x, z, 0.18 + c.rnd() * 0.22, false) // pebbles/rubble
    else if (r < 0.72) crossSprite(c.group, 'cave-mushroom', x, z, 0.7, 0.7, c.rnd() * Math.PI)
    else if (r < 0.85) addFloorDecal(c, 'bones', x, z, 1.1)
    else addStalagmite(c, x, z, 0.5 + c.rnd() * 0.7)
  }
}

/** A still puddle laid flat on the floor (cutout decal, non-colliding). */
const addPuddle = (c: Ctx, x: number, z: number, size: number): void => {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size * 0.7), cutoutMaterial('puddle', { doubleSide: true }))
  m.rotation.x = -Math.PI / 2
  m.rotation.z = c.rnd() * Math.PI
  m.position.set(x, 0.02, z)
  c.group.add(m)
}
/** A damp, mossy floor patch (decoration only, sits just above the floor). */
const addMossPatch = (c: Ctx, x: number, z: number, w: number, d: number): void => {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mossRockMat)
  m.rotation.x = -Math.PI / 2
  m.rotation.z = c.rnd() * Math.PI
  m.position.set(x, 0.015, z)
  c.group.add(m)
}
/** A tight cluster of stalactites hanging from the 4.6 m ceiling. */
const addStalactiteCluster = (c: Ctx, x: number, z: number): void => {
  const n = 2 + Math.floor(c.rnd() * 3)
  for (let i = 0; i < n; i++) addStalagmite(c, x + (c.rnd() - 0.5) * 1.6, z + (c.rnd() - 0.5) * 1.6, 0.6 + c.rnd() * 1.1, false)
}
/** A leafless dead tree / snag (cutout cross-sprite, thin collider). */
const addDeadTree = (c: Ctx, x: number, z: number, s = 1): void => {
  crossSprite(c.group, 'dead-tree', x, z, 2.2 * s, 3.4 * s, c.rnd() * Math.PI)
  c.colliders.push({ x0: x - 0.3, z0: z - 0.3, x1: x + 0.3, z1: z + 0.3 })
}
/** A snow-capped background peak: a rock cone crowned by a lighter snow cone. */
const addSnowyPeak = (c: Ctx, x: number, z: number, r: number, h: number): void => {
  const yaw = c.rnd() * Math.PI
  const sc = 0.8 + c.rnd() * 0.3
  const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), rockPropMat)
  cone.position.set(x, h / 2, z)
  cone.rotation.y = yaw
  cone.scale.set(1, 1, sc)
  c.group.add(cone)
  const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.5, h * 0.4, 7), snowRockMat)
  cap.position.set(x, h - (h * 0.4) / 2, z)
  cap.rotation.y = yaw
  cap.scale.set(1, 1, sc)
  c.group.add(cap)
  c.colliders.push({ x0: x - r * 0.7, z0: z - r * 0.7, x1: x + r * 0.7, z1: z + r * 0.7 })
}
/** A broken-down wooden cart tipped at the roadside (colliding). */
const addBrokenCart = (c: Ctx, x: number, z: number): void => {
  const g = new THREE.Group()
  box(g, null, 0, 0.5, 0, 2.4, 0.3, 1.2, woodMat) // bed
  box(g, null, 0, 0.78, -0.55, 2.4, 0.5, 0.12, woodMat) // side rails
  box(g, null, 0, 0.78, 0.55, 2.4, 0.5, 0.12, woodMat)
  for (const wx of [-0.8, 0.8]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.14, 12), woodMat)
    w.rotation.z = Math.PI / 2
    w.position.set(wx, 0.55, 0.66)
    g.add(w)
  }
  const fallen = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.14, 12), woodMat) // a wheel off its axle
  fallen.position.set(1.7, 0.08, -0.7)
  g.add(fallen)
  g.position.set(x, 0, z)
  g.rotation.y = c.rnd() * Math.PI
  g.rotation.z = 0.1
  c.group.add(g)
  c.colliders.push({ x0: x - 1.2, z0: z - 1.0, x1: x + 1.2, z1: z + 1.0 })
}
/** A fallen mossy log (colliding), with the odd mushroom sprouting on it. */
const addFallenLog = (c: Ctx, x: number, z: number, len = 3): void => {
  const g = new THREE.Group()
  const log = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, len, 10), woodMat)
  log.rotation.z = Math.PI / 2
  log.position.y = 0.32
  g.add(log)
  g.position.set(x, 0, z)
  g.rotation.y = c.rnd() * Math.PI
  c.group.add(g)
  if (c.rnd() < 0.6) crossSprite(c.group, 'cave-mushroom', x + (c.rnd() - 0.5), z + (c.rnd() - 0.5), 0.6, 0.6, c.rnd() * Math.PI)
  c.colliders.push({ x0: x - len / 2, z0: z - 0.4, x1: x + len / 2, z1: z + 0.4 })
}
/** A short broken masonry wall — ruined-landmark dressing (colliding). */
const addRuinWall = (c: Ctx, x: number, z: number, len: number, yaw: number): void => {
  const g = new THREE.Group()
  const n = Math.max(2, Math.round(len))
  for (let i = 0; i < n; i++) {
    const h = 0.6 + c.rnd() * 1.4
    box(g, null, -len / 2 + i + 0.5, h / 2, 0, 0.95, h, 0.6, stoneMat)
  }
  g.position.set(x, 0, z)
  g.rotation.y = yaw
  c.group.add(g)
  const cx = (len / 2) * Math.abs(Math.cos(yaw)) + 0.4
  const cz = (len / 2) * Math.abs(Math.sin(yaw)) + 0.4
  c.colliders.push({ x0: x - cx, z0: z - cz, x1: x + cx, z1: z + cz })
}

// ══ FLOOR 1 — rocky cave (scaled up ×F for a roomier, grander crypt) ══
const buildFloor1Cave = (c: Ctx): { entrance: DungeonPortal; exit: DungeonPortal } => {
  const F = 1.5 // enlarge the whole floor: wider halls, bigger chambers
  const floorMat = caveFloorMat
  const room = (cx: number, cz: number, w: number, d: number): void => { c.floorPatch(cx * F, cz * F, w * F, d * F, floorMat); c.ceil(cx * F, cz * F, w * F, d * F) }
  const wall = (x0: number, z0: number, x1: number, z1: number): void => c.wall(x0 * F, z0 * F, x1 * F, z1 * F)
  const ROOMS: Array<[number, number, number, number]> = [
    [0, 0, 10, 10], [0, -10.5, 4, 11], [0, -22, 14, 12],
    [-12.5, -22, 11, 4], [-25, -22, 12, 10], [12.5, -22, 11, 4], [25, -22, 12, 10],
    [0, -34, 4, 12], [0, -47, 14, 14]
  ]
  for (const [cx, cz, w, d] of ROOMS) room(cx, cz, w, d)
  const WALLS: Array<[number, number, number, number]> = [
    [-5, 5, 5, 5], [5, -5, 5, 5], [-5, -5, -5, 5], [-5, -5, -2, -5], [2, -5, 5, -5],
    [-2, -16, -2, -5], [2, -16, 2, -5],
    [-7, -16, -2, -16], [2, -16, 7, -16], [-7, -28, -2, -28], [2, -28, 7, -28],
    [-7, -28, -7, -24], [-7, -20, -7, -16], [7, -28, 7, -24], [7, -20, 7, -16],
    [-18, -24, -7, -24], [-18, -20, -7, -20],
    [-31, -27, -31, -17], [-31, -27, -19, -27], [-31, -17, -19, -17], [-19, -27, -19, -24], [-19, -20, -19, -17],
    [7, -24, 18, -24], [7, -20, 18, -20],
    [31, -27, 31, -17], [19, -27, 31, -27], [19, -17, 31, -17], [19, -27, 19, -24], [19, -20, 19, -17],
    [-2, -40, -2, -28], [2, -40, 2, -28],
    [-7, -40, -2, -40], [2, -40, 7, -40], [-7, -54, 7, -54], [-7, -54, -7, -40], [7, -54, 7, -40]
  ]
  for (const [x0, z0, x1, z1] of WALLS) wall(x0, z0, x1, z1)
  for (const [x, z] of [[-4.6, 4], [4.6, 4], [0, -16.4], [-6.6, -18], [6.6, -18], [-30.6, -22], [-19.4, -19], [30.6, -22], [19.4, -19], [-6.6, -46], [6.6, -46], [0, -53.6],
    // extra brackets lighting the connecting corridors + the two great halls
    [-1.8, -10], [1.8, -10], [-6.6, -22], [6.6, -22], [-1.8, -34], [1.8, -34], [-6.6, -48], [6.6, -48]] as const) c.torch(x * F, z * F)

  // ── fine-grained props (all in scaled space) ──
  // rubble, mushrooms, bones + stalactites in every chamber
  for (const [cx, cz, w, d] of ROOMS) {
    scatterDetail(c, cx * F, cz * F, Math.min(w, d) * F * 0.5, 5)
    for (let k = 0; k < 3; k++) addStalagmite(c, (cx + (c.rnd() - 0.5) * w * 0.55) * F, (cz + (c.rnd() - 0.5) * d * 0.55) * F, 0.7 + c.rnd() * 0.9, false)
  }
  // grand colonnades in the two great halls
  for (const [cx, cz] of [[0, -22], [0, -47]] as const) for (const dx of [-1, 1]) for (const dz of [-1, 1]) addColumn(c, (cx + dx * 4.5) * F, (cz + dz * 4.5) * F, 4.5)
  // braziers lighting the boss hall + the entry, plus a pair flanking the
  // descent portal so the exit reads as a lit climax (clear of the veil & boss)
  for (const [x, z] of [[-4.5, -47], [4.5, -47], [0, -2], [-2.2, -51], [2.2, -51]] as const) addBrazier(c, x * F, z * F)
  // glowing crystal veins in the flanking chambers
  addCrystals(c, -27 * F, -22 * F, 1.3); addCrystals(c, 27 * F, -22 * F, 1.3)
  addCrystals(c, -22 * F, -24 * F, 0.9); addCrystals(c, 22 * F, -20 * F, 0.9)
  // rock piles guarding the corridors + a timber mine brace
  for (const [x, z] of [[-8, -22], [8, -22], [-3, -34], [3, -47]] as const) addRockCluster(c, x * F, z * F, 1.1)
  addWoodSupport(c, 0, -10.5 * F, 4.2)
  // cobwebs strung across the high corners
  for (const [x, z] of [[-6, -16], [6, -16], [-6, -28], [6, -28], [-6, -40], [6, -40]] as const) addCobweb(c, x * F, z * F)
  // damp puddles pooling in the low chambers + mossy floor patches
  for (const [x, z, s] of [[3, -20, 2.6], [-3, -24, 2.2], [-24, -20, 2.8], [24, -24, 2.6], [2, -45, 3.0], [-1, -8, 2.0]] as const) addPuddle(c, x * F, z * F, s * F)
  for (const [x, z, w, d] of [[-4, -25, 4, 3], [26, -21, 3.5, 3], [-26, -23, 3.5, 3], [1, -50, 5, 4]] as const) addMossPatch(c, x * F, z * F, w * F, d * F)
  // glowing ore-vein seams exposed in the flanking-chamber walls + the boss hall
  box(c.group, null, -30.7 * F, 2, -22 * F, 0.2, 3.4, 3, oreMat)
  box(c.group, null, 30.7 * F, 2, -22 * F, 0.2, 3.4, 3, oreMat)
  box(c.group, null, -6.9 * F, 2, -47 * F, 0.2, 3.4, 3, oreMat)
  // extra stalactite clusters overhead + cracked-rock rubble at the room edges
  for (const [x, z] of [[-4, -20], [4, -22], [-24, -23], [24, -20], [-3, -46], [3, -48], [0, -33]] as const) addStalactiteCluster(c, x * F, z * F)
  for (const [x, z] of [[-6, -19], [6, -25], [-28, -25], [22, -19], [-6, -50], [6, -44], [4, -3]] as const) addRockCluster(c, x * F, z * F, 0.7)

  c.portal(0, 4.4 * F, 0x3aa0ff); c.portal(0, -53 * F, 0x9a4aff)
  c.monsters.push(
    { id: 'm1', x: 0, z: -12 * F, kind: 'crawler' }, { id: 'm2', x: -2 * F, z: -22 * F, kind: 'crawler' }, { id: 'm3', x: 3 * F, z: -24 * F, kind: 'crawler' },
    { id: 'm4', x: -25 * F, z: -24 * F, kind: 'crawler' }, { id: 'm5', x: -27 * F, z: -20 * F, kind: 'lurker' }, { id: 'm6', x: -23 * F, z: -21 * F, kind: 'crawler' },
    { id: 'm7', x: 25 * F, z: -24 * F, kind: 'crawler' }, { id: 'm8', x: 27 * F, z: -20 * F, kind: 'crawler' }, { id: 'm9', x: 23 * F, z: -21 * F, kind: 'lurker' },
    { id: 'm10', x: 0, z: -34 * F, kind: 'crawler' }, { id: 'm11', x: -3 * F, z: -47 * F, kind: 'lurker' }, { id: 'm12', x: 3 * F, z: -47 * F, kind: 'lurker' }, { id: 'm13', x: 0, z: -49 * F, kind: 'guardian' }
  )
  c.chests.push({ id: 'dchest-1c', x: -27 * F, z: -23 * F, valuable: false }, { id: 'dchest-1d', x: 28 * F, z: -25 * F, valuable: false }, { id: 'dchest-1e', x: -5 * F, z: -52 * F, valuable: true })
  // foraged mushrooms growing in the damp chambers (near the walls, off the path)
  for (const [fx, fz, fk] of [[-3.2, -19, 'mushroomCave'], [3.2, -25, 'mushroomBrown'], [-24, -19, 'mushroomCave'], [24, -25, 'mushroomBrown'], [-4.5, -45, 'mushroomBrown'], [4.5, -46, 'mushroomCave'], [-2.2, -33, 'mushroomBrown'], [2.2, -8, 'mushroomCave']] as const) c.forage.push({ kind: fk, x: fx * F, z: fz * F })
  c.bounds = { x0: -32 * F, z0: -55 * F, x1: 32 * F, z1: 6 * F }
  return { entrance: { x: 0, z: 4.4 * F }, exit: { x: 0, z: -53 * F } }
}

// ══ FLOOR 2 — mountain pass (switchbacks between cliffs, open sky) ══
const buildFloor2Mountain = (c: Ctx): { entrance: DungeonPortal; exit: DungeonPortal } => {
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(120, 160), tiledMaterial('floor-dirt', 30, 40))
  ground.rotation.x = -Math.PI / 2
  ground.position.set(0, 0, -32)
  c.group.add(ground)
  // a winding valley path (paved) climbing north with switchbacks
  const seg = (cx: number, cz: number, w: number, d: number): void => c.floorPatch(cx, cz, w, d, tiledMaterial('floor-paving', Math.round(w / 2), Math.round(d / 2)), 0.02)
  seg(0, 0, 12, 10); seg(-10, -8, 14, 8); seg(-16, -18, 10, 16); seg(-6, -26, 14, 8)
  seg(6, -34, 14, 8); seg(14, -44, 10, 16); seg(4, -52, 16, 8); seg(0, -60, 14, 12)
  // cliff walls boxing the pass in (tall rock)
  const cliff: Array<[number, number, number, number]> = [
    [-6, 6, 6, 6], [-16, 6, -16, -4], [6, 6, 22, 6], [22, 6, 22, -30],
    [-24, -4, -24, -30], [-24, -30, -12, -30], [-2, -22, -2, -8], [-2, -8, 6, -8],
    [10, -30, 10, -40], [-2, -40, 10, -40], [22, -30, 22, -56], [-12, -30, -12, -52],
    [-12, -52, -6, -52], [-6, -66, -6, -52], [22, -56, 8, -56], [-6, -66, 12, -66], [12, -66, 12, -52]
  ]
  for (const [x0, z0, x1, z1] of cliff) c.wall(x0, z0, x1, z1, 12)
  // jagged peaks in the background — taller ones wear snow caps for variety
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2
    const px = Math.cos(a) * (34 + c.rnd() * 14)
    const pz = -30 + Math.sin(a) * (40 + c.rnd() * 12)
    const pr = 5 + c.rnd() * 5
    const ph = 12 + c.rnd() * 10
    if (ph > 17 && c.rnd() < 0.7) addSnowyPeak(c, px, pz, pr, ph)
    else c.peak(px, pz, pr, ph)
  }
  // scattered rock clusters — reject-sampled so they stay DISTINCT instead of
  // blobbing into each other (P6: rock variety + clearance)
  const placedRocks: Array<[number, number, number]> = []
  for (let i = 0, tries = 0; i < 16 && tries < 400; tries++) {
    const rx = -22 + c.rnd() * 44, rz = -62 + c.rnd() * 60, rs = 0.9 + c.rnd() * 0.8
    if (placedRocks.some(([qx, qz, qs]) => Math.hypot(rx - qx, rz - qz) < (rs + qs) * 1.4 + 1.2)) continue
    addRockCluster(c, rx, rz, rs)
    placedRocks.push([rx, rz, rs]); i++
  }
  for (let i = 0; i < 10; i++) { const x = -22 + c.rnd() * 44, z = -62 + c.rnd() * 58; addBoulder(c, x, z, 0.4 + c.rnd() * 0.4, false); if (c.rnd() < 0.4) crossSprite(c.group, 'cave-mushroom', x + 1, z, 0.7, 0.7, c.rnd() * Math.PI) }
  // gnarled dead trees + gorse clinging to the roadside (kept clear of the path)
  for (const [x, z, s] of [[-20, -6, 1.0], [-22, -22, 1.1], [2, -16, 0.9], [20, -34, 1.0], [8, -48, 1.1], [-8, -58, 0.9], [18, -52, 1.0], [-4, -44, 0.8]] as const) addDeadTree(c, x, z, s)
  // a broken-down cart abandoned at a switchback + bleached bones along the way
  addBrokenCart(c, -20, -12); addBrokenCart(c, 9, -58)
  for (const [x, z] of [[-14, -18], [12, -38], [-2, -30], [16, -48], [-18, -8]] as const) addFloorDecal(c, 'bones', x, z, 1.1)
  // wind-packed snow gathering on the high northern reaches of the pass
  for (const [x, z, w, d] of [[-4, -54, 6, 5], [3, -62, 7, 5], [10, -46, 5, 4]] as const) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), snowRockMat); m.rotation.x = -Math.PI / 2; m.rotation.z = c.rnd(); m.position.set(x, 0.04, z); c.group.add(m) }
  // wayfarer's braziers marking the switchbacks + crystal seams in the cliffs,
  // plus a pair flanking the descent portal so the exit reads as a lit climax
  for (const [x, z] of [[-10, -8], [6, -34], [4, -52], [-5, -62], [5, -62]] as const) addBrazier(c, x, z)
  for (const [x, z] of [[-22, -14], [20, -40], [-10, -60]] as const) addCrystals(c, x, z, 1.2)
  c.portal(0, 4, 0x3aa0ff); c.portal(0, -63, 0x9a4aff)
  c.monsters.push(
    { id: 'm1', x: -10, z: -8, kind: 'warg' }, { id: 'm2', x: -16, z: -16, kind: 'warg' }, { id: 'm3', x: -16, z: -20, kind: 'ogre' },
    { id: 'm4', x: -6, z: -26, kind: 'warg' }, { id: 'm5', x: 6, z: -34, kind: 'warg' }, { id: 'm6', x: 14, z: -42, kind: 'ogre' },
    { id: 'm7', x: 14, z: -46, kind: 'warg' }, { id: 'm8', x: 4, z: -52, kind: 'warg' }, { id: 'm9', x: -2, z: -60, kind: 'ogre' }, { id: 'm10', x: 3, z: -60, kind: 'ogre' }
  )
  c.chests.push({ id: 'dchest-2a', x: -20, z: -18, valuable: false }, { id: 'dchest-2b', x: 18, z: -44, valuable: false }, { id: 'dchest-2c', x: -3, z: -62, valuable: true })
  // hardy mushrooms clinging to the rocky mountain ground beside the path
  for (const [fx, fz] of [[-12, -6], [-14, -18], [8, -32], [16, -44], [2, -58], [-8, -50], [12, -24]] as const) c.forage.push({ kind: 'mushroomBrown', x: fx, z: fz })
  c.bounds = { x0: -34, z0: -70, x1: 34, z1: 8 }
  return { entrance: { x: 0, z: 4 }, exit: { x: 0, z: -63 } }
}

// ══ FLOOR 3 — the great forest (POI landmarks, smart bandits) ══
const buildFloor3Forest = (c: Ctx): { entrance: DungeonPortal; exit: DungeonPortal } => {
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(140, 160), tiledMaterial('floor-grass', 40, 44))
  ground.rotation.x = -Math.PI / 2
  ground.position.set(0, 0, -30)
  c.group.add(ground)
  // winding dirt trails linking the clearings
  const trail = (cx: number, cz: number, w: number, d: number): void => c.floorPatch(cx, cz, w, d, tiledMaterial('floor-dirt', Math.round(w / 2), Math.round(d / 2)), 0.02)
  trail(0, -2, 5, 14); trail(0, -12, 20, 4); trail(-16, -16, 4, 12); trail(16, -16, 4, 12)
  trail(0, -26, 5, 20); trail(0, -40, 16, 4); trail(0, -50, 5, 16); trail(0, -60, 12, 6)
  // dense tree wall around the edge (also the boundary), clearings kept open
  for (let i = 0; i < 150; i++) {
    const ang = (i / 150) * Math.PI * 2
    const rad = 40 + c.rnd() * 22
    const x = Math.cos(ang) * rad
    const z = -30 + Math.sin(ang) * (rad * 0.9)
    if (Math.abs(x) < 4 && z > -4) continue // keep the entrance open
    c.tree(x, z, c.rnd() < 0.35)
  }
  // scattered inner trees (off the trails)
  for (let i = 0; i < 60; i++) {
    const x = -30 + c.rnd() * 60, z = -62 + c.rnd() * 62
    if (Math.abs(x) < 3.5 || (Math.abs(x - (-16)) < 3 && z > -22 && z < -10) || (Math.abs(x - 16) < 3 && z > -22 && z < -10)) continue
    if (Math.hypot(x, z + 30) > 44) continue
    c.tree(x, z, c.rnd() < 0.4)
  }
  c.portal(0, 4, 0x3aa0ff); c.portal(0, -62, 0x9a4aff)
  // a pair of braziers flanking the descent portal — a lit gateway climax
  // (set wide of the 2.2 m veil opening so they frame rather than block it)
  for (const [x, z] of [[-4, -61], [4, -61]] as const) addBrazier(c, x, z)
  // named POI landmarks (shrine, ruin, spring, camp, great oak)
  c.pois.push(
    { x: -18, z: -16, name: 'poiShrine' }, { x: 18, z: -16, name: 'poiRuin' },
    { x: -12, z: -40, name: 'poiSpring' }, { x: 14, z: -40, name: 'poiCamp' },
    { x: 0, z: -52, name: 'poiOak' }
  )
  // POI props — real, recognizable landmarks
  // shrine: a mossy stone altar topped by a glowing crystal idol
  box(c.group, c.colliders, -18, 0.5, -16, 2.0, 1.0, 1.4, stoneMat)
  box(c.group, null, -18, 1.15, -16, 1.5, 0.4, 1.0, stoneMat)
  addCrystals(c, -18, -16, 1.0)
  for (const [ox, oz] of [[-1.6, 0], [1.6, 0], [0, 1.2]] as const) addBoulder(c, -18 + ox, -16 + oz, 0.4, false)
  // ruin: a fallen colonnade — one standing column, one snapped short + rubble
  addColumn(c, 18, -16, 4.6)
  addColumn(c, 20.6, -16, 1.8) // broken stump
  addRockCluster(c, 16.4, -15, 1.0)
  // spring: a clear pool ringed by dressed stones
  const spring = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6), tiledMaterial('water', 2, 2)); spring.rotation.x = -Math.PI / 2; spring.position.set(-12, 0.06, -40); c.group.add(spring)
  for (let a = 0; a < 10; a++) { const ang = (a / 10) * Math.PI * 2; box(c.group, c.colliders, -12 + Math.cos(ang) * 1.7, 0.2, -40 + Math.sin(ang) * 1.7, 0.55, 0.4, 0.55, stoneMat) }
  crossSprite(c.group, 'cave-mushroom', -13.6, -38.4, 0.8, 0.8, c.rnd() * Math.PI)
  // camp: a stone firepit with a real fire + a bedroll-log seat
  box(c.group, c.colliders, 14, 0.4, -40, 1.4, 0.8, 1.4, stoneMat)
  for (let a = 0; a < 8; a++) { const ang = (a / 8) * Math.PI * 2; box(c.group, null, 14 + Math.cos(ang) * 0.9, 0.5, -40 + Math.sin(ang) * 0.9, 0.4, 0.5, 0.4, rockPropMat) }
  buildFire(c.group, 14, -40, 1.15)
  box(c.group, c.colliders, 16.6, 0.3, -40, 2.2, 0.5, 0.6, woodMat) // log bench
  c.tree(0, -52, true, 2.4) // the great oak
  // woodland litter: mossy rocks, mushrooms and old bones between the clearings
  for (let i = 0; i < 24; i++) {
    const x = -34 + c.rnd() * 68, z = -62 + c.rnd() * 60
    if (Math.abs(x) < 3.5 || Math.hypot(x, z + 30) > 42) continue
    const r = c.rnd()
    if (r < 0.5) addBoulder(c, x, z, 0.3 + c.rnd() * 0.5, false)
    else if (r < 0.8) crossSprite(c.group, 'cave-mushroom', x, z, 0.7, 0.7, c.rnd() * Math.PI)
    else addFloorDecal(c, 'bones', x, z, 1.0)
  }
  // undergrowth: ferns, bushes and grass tufts filling the clearings between
  // the trails (walk-through decoration, kept off the paths and POI centres)
  const POI_CENTERS: Array<[number, number]> = [[-18, -16], [18, -16], [-12, -40], [14, -40], [0, -52]]
  for (let i = 0; i < 90; i++) {
    const x = -34 + c.rnd() * 68, z = -62 + c.rnd() * 60
    if (Math.abs(x) < 3.2) continue // keep the central trail clear
    if (Math.hypot(x, z + 30) > 42) continue
    if (POI_CENTERS.some(([px, pz]) => Math.hypot(x - px, z - pz) < 2.5)) continue
    const r = c.rnd()
    if (r < 0.5) crossSprite(c.group, 'grass-tuft', x, z, 1.0, 0.8, c.rnd() * Math.PI)
    else if (r < 0.78) crossSprite(c.group, 'plant-fern', x, z, 1.5, 1.1, c.rnd() * Math.PI)
    else crossSprite(c.group, 'bush', x, z, 1.7, 1.2, c.rnd() * Math.PI)
  }
  // mossy fallen logs at the clearing edges (colliding obstacles, off-trail)
  for (const [x, z, l] of [[-24, -24, 3.4], [22, -24, 3.0], [-20, -48, 3.2], [21, -50, 2.8], [-9, -58, 2.6]] as const) addFallenLog(c, x, z, l)
  // a few gaunt dead trees breaking up the living canopy
  for (const [x, z] of [[-28, -22], [26, -34], [-22, -54], [24, -14]] as const) addDeadTree(c, x, z, 1.0)
  // crumbling stone ruins dressing the ruin POI + a lost wall in the deep wood
  addRuinWall(c, 22, -20, 5, 0.35)
  addRuinWall(c, 15.5, -13.5, 3.5, 1.9)
  addRuinWall(c, -26, -44, 4, 0.6)
  // ferns clustered around the spring + grass ringing the base of the great oak
  for (const [x, z] of [[-13.6, -41.4], [-10.4, -41.2], [-13.2, -38.6], [-10.8, -38.4]] as const) crossSprite(c.group, 'plant-fern', x, z, 1.4, 1.0, c.rnd() * Math.PI)
  for (let a = 0; a < 8; a++) { const ang = (a / 8) * Math.PI * 2; crossSprite(c.group, 'grass-tuft', Math.cos(ang) * 2.4, -52 + Math.sin(ang) * 2.4, 1.0, 0.8, c.rnd() * Math.PI) }
  c.monsters.push(
    { id: 'm1', x: 4, z: -12, kind: 'stalker' }, { id: 'm2', x: -4, z: -12, kind: 'stalker' },
    { id: 'm3', x: -16, z: -16, kind: 'bandit' }, { id: 'm4', x: -18, z: -18, kind: 'stalker' },
    { id: 'm5', x: 16, z: -16, kind: 'bandit' }, { id: 'm6', x: 18, z: -18, kind: 'stalker' },
    { id: 'm7', x: -2, z: -30, kind: 'stalker' }, { id: 'm8', x: 12, z: -40, kind: 'bandit' }, { id: 'm9', x: -10, z: -40, kind: 'stalker' },
    { id: 'm10', x: 2, z: -50, kind: 'bandit' }, { id: 'm11', x: -2, z: -52, kind: 'marauder' }, { id: 'm12', x: 3, z: -54, kind: 'bandit' }
  )
  c.chests.push({ id: 'dchest-3a', x: 16, z: -18.5, valuable: false }, { id: 'dchest-3b', x: -15, z: -42, valuable: false }, { id: 'dchest-3c', x: 2.5, z: -55, valuable: true })
  // herbs on the grassy clearings + mushrooms feeding at the great oak's roots
  for (const [fx, fz] of [[6, -8], [-6, -10], [10, -24], [-10, -24], [4, -44], [-5, -46], [8, -56], [-8, -56], [3, -34], [-3, -30]] as const) c.forage.push({ kind: 'herb', x: fx, z: fz })
  for (const [fx, fz, fk] of [[1.6, -53.4, 'mushroomBrown'], [-1.6, -53.4, 'mushroomRed'], [0.6, -54.6, 'mushroomBrown'], [14.5, -38, 'mushroomRed'], [-14.5, -44, 'mushroomBrown'], [17, -19, 'mushroomBrown']] as const) c.forage.push({ kind: fk, x: fx, z: fz })
  c.bounds = { x0: -40, z0: -66, x1: 40, z1: 8 }
  return { entrance: { x: 0, z: 4 }, exit: { x: 0, z: -62 } }
}

export const buildDungeonWorld = (floor = 1): DungeonWorld => {
  const c = makeCtx(floor * 131 + 7)
  let theme: DungeonWorld['theme']
  let ends: { entrance: DungeonPortal; exit: DungeonPortal }
  if (floor === 2) { theme = 'mountain'; ends = buildFloor2Mountain(c) }
  else if (floor === 3) { theme = 'forest'; ends = buildFloor3Forest(c) }
  else { theme = 'cave'; ends = buildFloor1Cave(c) }
  if (theme !== 'cave') buildNightSky(c.group) // open-air floors get a sky
  return {
    group: c.group,
    colliders: c.colliders,
    billboards: c.billboards,
    shardSpots: [],
    npcPos: new THREE.Vector3(0, 0, 0),
    waterTexture: null,
    bounds: c.bounds,
    floor,
    theme,
    entrance: ends.entrance,
    exit: ends.exit,
    monsters: c.monsters,
    chests: c.chests,
    torches: c.torches,
    pois: c.pois,
    forage: c.forage
  }
}
