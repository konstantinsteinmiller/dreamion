import * as THREE from 'three'
import { tiledMaterial } from './textures'
import { box, crossSprite, buildNightSky, makeRng, type DreamWorld, type Aabb } from './worldKit'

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

const rock = tiledMaterial('wall-stone', 3, 2)
const rockDark = flat(0x3a352c)

const makeCtx = (seed: number): Ctx => {
  const group = new THREE.Group()
  const colliders: Aabb[] = []
  const billboards: THREE.Mesh[] = []
  const torches: THREE.Mesh[] = []
  const rnd = makeRng(seed)
  const c: Ctx = {
    group, colliders, billboards, torches, pois: [], monsters: [], chests: [],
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
      const cm = new THREE.Mesh(new THREE.PlaneGeometry(w, d), flat(0x140f0c))
      cm.rotation.x = Math.PI / 2
      cm.position.set(cx, 4.6, cz)
      group.add(cm)
    },
    torch: (x, z) => {
      box(group, null, x, 2.1, z, 0.16, 0.5, 0.16, flat(0x2a2016))
      const flame = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.8), flat(0xffa63a))
      flame.position.set(x, 2.7, z)
      group.add(flame)
      billboards.push(flame)
      torches.push(flame)
    },
    portal: (cx, cz, color) => {
      const frame = flat(0x4a4038)
      box(group, colliders, cx - 1.3, 2, cz, 0.5, 4, 0.6, frame)
      box(group, colliders, cx + 1.3, 2, cz, 0.5, 4, 0.6, frame)
      box(group, null, cx, 4, cz, 3.1, 0.6, 0.6, frame)
      const veil = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 3.4), flat(color))
      veil.position.set(cx, 1.9, cz)
      veil.renderOrder = 2
      group.add(veil)
      billboards.push(veil)
    },
    tree: (x, z, oak = false, scale = 1) => {
      crossSprite(group, oak ? 'tree-oak' : 'pine', x, z, (oak ? 3 : 2.4) * scale, (oak ? 4 : 3.6) * scale, rnd() * Math.PI)
      colliders.push({ x0: x - 0.35, z0: z - 0.35, x1: x + 0.35, z1: z + 0.35 })
    },
    peak: (x, z, r, h) => {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 6), rockDark)
      cone.position.set(x, h / 2, z)
      cone.rotation.y = rnd() * Math.PI
      group.add(cone)
      colliders.push({ x0: x - r * 0.7, z0: z - r * 0.7, x1: x + r * 0.7, z1: z + r * 0.7 })
    }
  }
  return c
}

// ══ FLOOR 1 — rocky cave ══
const buildFloor1Cave = (c: Ctx): { entrance: DungeonPortal; exit: DungeonPortal } => {
  const floorMat = tiledMaterial('floor-dirt', 16, 16)
  const room = (cx: number, cz: number, w: number, d: number): void => { c.floorPatch(cx, cz, w, d, floorMat); c.ceil(cx, cz, w, d) }
  room(0, 0, 10, 10); room(0, -10.5, 4, 11); room(0, -22, 14, 12)
  room(-12.5, -22, 11, 4); room(-25, -22, 12, 10); room(12.5, -22, 11, 4); room(25, -22, 12, 10)
  room(0, -34, 4, 12); room(0, -47, 14, 14)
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
  for (const [x0, z0, x1, z1] of WALLS) c.wall(x0, z0, x1, z1)
  for (const [x, z] of [[-4.6, 4], [4.6, 4], [0, -16.4], [-6.6, -18], [6.6, -18], [-30.6, -22], [-19.4, -19], [30.6, -22], [19.4, -19], [-6.6, -46], [6.6, -46], [0, -53.6]] as const) c.torch(x, z)
  for (let i = 0; i < 24; i++) { const rx = -30 + c.rnd() * 60, rz = -52 + c.rnd() * 56; if (Math.abs(rx) < 3 && rz > -40) continue; box(c.group, null, rx, 0.3 + c.rnd() * 0.4, rz, 0.5 + c.rnd() * 0.6, 0.6 + c.rnd() * 0.8, 0.5 + c.rnd() * 0.6, rockDark) }
  c.portal(0, 4.4, 0x3aa0ff); c.portal(0, -53, 0x9a4aff)
  c.monsters.push(
    { id: 'm1', x: 0, z: -12, kind: 'crawler' }, { id: 'm2', x: -2, z: -22, kind: 'crawler' }, { id: 'm3', x: 3, z: -24, kind: 'crawler' },
    { id: 'm4', x: -25, z: -24, kind: 'crawler' }, { id: 'm5', x: -27, z: -20, kind: 'lurker' }, { id: 'm6', x: -23, z: -21, kind: 'crawler' },
    { id: 'm7', x: 25, z: -24, kind: 'crawler' }, { id: 'm8', x: 27, z: -20, kind: 'crawler' }, { id: 'm9', x: 23, z: -21, kind: 'lurker' },
    { id: 'm10', x: 0, z: -34, kind: 'crawler' }, { id: 'm11', x: -3, z: -47, kind: 'lurker' }, { id: 'm12', x: 3, z: -47, kind: 'lurker' }, { id: 'm13', x: 0, z: -49, kind: 'guardian' }
  )
  c.chests.push({ id: 'dchest-1c', x: -28, z: -25, valuable: false }, { id: 'dchest-1d', x: 28, z: -25, valuable: false }, { id: 'dchest-1e', x: -5, z: -52, valuable: true })
  c.bounds = { x0: -32, z0: -55, x1: 32, z1: 6 }
  return { entrance: { x: 0, z: 4.4 }, exit: { x: 0, z: -53 } }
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
  // jagged peaks in the background + boulders along the path
  for (let i = 0; i < 22; i++) { const a = (i / 22) * Math.PI * 2; c.peak(Math.cos(a) * (34 + c.rnd() * 14), -30 + Math.sin(a) * (40 + c.rnd() * 12), 5 + c.rnd() * 5, 12 + c.rnd() * 10) }
  for (let i = 0; i < 14; i++) box(c.group, c.colliders, -20 + c.rnd() * 40, 0.5, -60 + c.rnd() * 58, 1 + c.rnd(), 1 + c.rnd(), 1 + c.rnd(), rockDark)
  c.portal(0, 4, 0x3aa0ff); c.portal(0, -63, 0x9a4aff)
  c.monsters.push(
    { id: 'm1', x: -10, z: -8, kind: 'warg' }, { id: 'm2', x: -16, z: -16, kind: 'warg' }, { id: 'm3', x: -16, z: -20, kind: 'ogre' },
    { id: 'm4', x: -6, z: -26, kind: 'warg' }, { id: 'm5', x: 6, z: -34, kind: 'warg' }, { id: 'm6', x: 14, z: -42, kind: 'ogre' },
    { id: 'm7', x: 14, z: -46, kind: 'warg' }, { id: 'm8', x: 4, z: -52, kind: 'warg' }, { id: 'm9', x: -2, z: -60, kind: 'ogre' }, { id: 'm10', x: 3, z: -60, kind: 'ogre' }
  )
  c.chests.push({ id: 'dchest-2a', x: -20, z: -18, valuable: false }, { id: 'dchest-2b', x: 18, z: -44, valuable: false }, { id: 'dchest-2c', x: -3, z: -62, valuable: true })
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
  // named POI landmarks (shrine, ruin, spring, camp, great oak)
  c.pois.push(
    { x: -18, z: -16, name: 'poiShrine' }, { x: 18, z: -16, name: 'poiRuin' },
    { x: -12, z: -40, name: 'poiSpring' }, { x: 14, z: -40, name: 'poiCamp' },
    { x: 0, z: -52, name: 'poiOak' }
  )
  // POI props
  box(c.group, c.colliders, -18, 1, -16, 1.2, 2, 1.2, flat(0xb8b0a0)) // shrine stone
  for (const dx of [-1, 1]) box(c.group, c.colliders, 18 + dx * 1.3, 1.4, -16, 0.6, 2.8, 0.6, flat(0x8a8478)) // ruin pillars
  const spring = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.4), tiledMaterial('water', 2, 2)); spring.rotation.x = -Math.PI / 2; spring.position.set(-12, 0.05, -40); c.group.add(spring)
  box(c.group, c.colliders, 14, 0.4, -40, 1.4, 0.8, 1.4, flat(0x4a3320)) // camp firepit ring
  c.tree(0, -52, true, 2.4) // the great oak
  c.monsters.push(
    { id: 'm1', x: 4, z: -12, kind: 'stalker' }, { id: 'm2', x: -4, z: -12, kind: 'stalker' },
    { id: 'm3', x: -16, z: -16, kind: 'bandit' }, { id: 'm4', x: -18, z: -18, kind: 'stalker' },
    { id: 'm5', x: 16, z: -16, kind: 'bandit' }, { id: 'm6', x: 18, z: -18, kind: 'stalker' },
    { id: 'm7', x: -2, z: -30, kind: 'stalker' }, { id: 'm8', x: 12, z: -40, kind: 'bandit' }, { id: 'm9', x: -10, z: -40, kind: 'stalker' },
    { id: 'm10', x: 2, z: -50, kind: 'bandit' }, { id: 'm11', x: -2, z: -52, kind: 'marauder' }, { id: 'm12', x: 3, z: -54, kind: 'bandit' }
  )
  c.chests.push({ id: 'dchest-3a', x: 20, z: -16, valuable: false }, { id: 'dchest-3b', x: -12, z: -42, valuable: false }, { id: 'dchest-3c', x: 0, z: -55, valuable: true })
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
    pois: c.pois
  }
}
