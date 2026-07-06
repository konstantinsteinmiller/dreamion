import * as THREE from 'three'
import { tiledMaterial } from './textures'
import { box, makeRng, type DreamWorld, type Aabb } from './worldKit'

/**
 * DUNGEON — Floor 1. A rocky cave system: an entrance chamber (with the return
 * portal back to Dreamis), a corridor to a fork, two flanking treasure rooms,
 * and a deep exit chamber holding the portal down to Floor 2. Weak monsters
 * lurk in the corridors and rooms; chests reward the fights.
 *
 * The walkable space is carved by rock walls (colliders); a low ceiling and a
 * near-black scene keep it cave-dark, lit only by wall torches.
 */

export interface MonsterSpawn { id: string; x: number; z: number; kind: 'crawler' | 'lurker' | 'guardian' }
export interface DungeonChest { id: string; x: number; z: number; valuable: boolean }
export interface DungeonPortal { x: number; z: number }

export interface DungeonWorld extends DreamWorld {
  entrance: DungeonPortal // arrival + return-to-town portal
  exit: DungeonPortal // portal down to floor 2
  monsters: MonsterSpawn[]
  chests: DungeonChest[]
  torches: THREE.Mesh[] // emissive flames the scene flickers
}

const WALL_H = 5
const flat = (c: number): THREE.MeshBasicMaterial => new THREE.MeshBasicMaterial({ color: c })

export const buildDungeonWorld = (): DungeonWorld => {
  const group = new THREE.Group()
  const colliders: Aabb[] = []
  const billboards: THREE.Mesh[] = []
  const torches: THREE.Mesh[] = []
  const rnd = makeRng(7)

  const rock = tiledMaterial('wall-stone', 3, 2)
  const rockDark = flat(0x2a2620)
  const floorMat = tiledMaterial('floor-dirt', 16, 16)
  const ceilMat = flat(0x140f0c)

  // ── walls: rock boxes along a line, with a collider ──
  const wall = (x0: number, z0: number, x1: number, z1: number): void => {
    const cx = (x0 + x1) / 2
    const cz = (z0 + z1) / 2
    const horiz = Math.abs(x1 - x0) >= Math.abs(z1 - z0)
    const len = Math.hypot(x1 - x0, z1 - z0) + 1
    box(group, colliders, cx, WALL_H / 2, cz, horiz ? len : 1, WALL_H, horiz ? 1 : len, rock)
  }
  // ── a floor + ceiling patch over a rectangle ──
  const room = (cx: number, cz: number, w: number, d: number): void => {
    const f = new THREE.Mesh(new THREE.PlaneGeometry(w, d), floorMat)
    f.rotation.x = -Math.PI / 2
    f.position.set(cx, 0.01, cz)
    group.add(f)
    const c = new THREE.Mesh(new THREE.PlaneGeometry(w, d), ceilMat)
    c.rotation.x = Math.PI / 2
    c.position.set(cx, WALL_H - 0.4, cz)
    group.add(c)
  }
  // ── a wall torch: bracket + emissive flame + glow ──
  const torch = (x: number, z: number): void => {
    box(group, null, x, 2.1, z, 0.16, 0.5, 0.16, rockDark)
    const flame = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.8), flat(0xffa63a))
    flame.position.set(x, 2.7, z)
    group.add(flame)
    billboards.push(flame)
    torches.push(flame)
  }

  // ══ floor plan (z runs north = negative) ══
  room(0, 0, 10, 10) // A entrance
  room(0, -10.5, 4, 11) // corridor A→B
  room(0, -22, 14, 12) // B fork
  room(-12.5, -22, 11, 4) // west corridor
  room(-25, -22, 12, 10) // C treasure (west)
  room(12.5, -22, 11, 4) // east corridor
  room(25, -22, 12, 10) // D treasure (east)
  room(0, -34, 4, 12) // corridor B→E
  room(0, -47, 14, 14) // E exit chamber

  const WALLS: Array<[number, number, number, number]> = [
    // Entrance A (opening N x-2..2)
    [-5, 5, 5, 5], [5, -5, 5, 5], [-5, -5, -5, 5], [-5, -5, -2, -5], [2, -5, 5, -5],
    // corridor A→B sides
    [-2, -16, -2, -5], [2, -16, 2, -5],
    // Chamber B (openings S/N x-2..2, W/E z-24..-20)
    [-7, -16, -2, -16], [2, -16, 7, -16], [-7, -28, -2, -28], [2, -28, 7, -28],
    [-7, -28, -7, -24], [-7, -20, -7, -16], [7, -28, 7, -24], [7, -20, 7, -16],
    // west corridor
    [-18, -24, -7, -24], [-18, -20, -7, -20],
    // Room C (opening E z-24..-20)
    [-31, -27, -31, -17], [-31, -27, -19, -27], [-31, -17, -19, -17], [-19, -27, -19, -24], [-19, -20, -19, -17],
    // east corridor
    [7, -24, 18, -24], [7, -20, 18, -20],
    // Room D (opening W z-24..-20)
    [31, -27, 31, -17], [19, -27, 31, -27], [19, -17, 31, -17], [19, -27, 19, -24], [19, -20, 19, -17],
    // corridor B→E sides
    [-2, -40, -2, -28], [2, -40, 2, -28],
    // Chamber E (opening S x-2..2)
    [-7, -40, -2, -40], [2, -40, 7, -40], [-7, -54, 7, -54], [-7, -54, -7, -40], [7, -54, 7, -40]
  ]
  for (const [x0, z0, x1, z1] of WALLS) wall(x0, z0, x1, z1)

  // torches along the way
  for (const [x, z] of [
    [-4.6, 4], [4.6, 4], [0, -16.4], [-6.6, -18], [6.6, -18],
    [-30.6, -22], [-19.4, -19], [30.6, -22], [19.4, -19],
    [-6.6, -46], [6.6, -46], [0, -53.6]
  ] as const) torch(x, z)

  // scattered rocks/stalagmites for cave texture (non-blocking small ones)
  for (let i = 0; i < 24; i++) {
    const rx = -30 + rnd() * 60
    const rz = -52 + rnd() * 56
    // keep them off the main walkways
    if (Math.abs(rx) < 3 && rz > -40) continue
    box(group, null, rx, 0.3 + rnd() * 0.4, rz, 0.5 + rnd() * 0.6, 0.6 + rnd() * 0.8, 0.5 + rnd() * 0.6, rockDark)
  }

  // ── portals: a stone arch framing a glowing veil ──
  const buildPortal = (cx: number, cz: number, color: number): void => {
    const frame = flat(0x4a4038)
    box(group, colliders, cx - 1.3, 2, cz, 0.5, 4, 0.6, frame)
    box(group, colliders, cx + 1.3, 2, cz, 0.5, 4, 0.6, frame)
    box(group, null, cx, 4, cz, 3.1, 0.6, 0.6, frame)
    const veil = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 3.4), flat(color))
    veil.position.set(cx, 1.9, cz)
    veil.renderOrder = 2
    group.add(veil)
    billboards.push(veil)
  }
  buildPortal(0, 4.4, 0x3aa0ff) // entrance/return (blue)
  buildPortal(0, -53, 0x9a4aff) // exit to floor 2 (violet)

  // ── monsters (weak on floor 1) ──
  const monsters: MonsterSpawn[] = [
    { id: 'm1', x: 0, z: -12, kind: 'crawler' },
    { id: 'm2', x: -2, z: -22, kind: 'crawler' }, { id: 'm3', x: 3, z: -24, kind: 'crawler' },
    { id: 'm4', x: -25, z: -24, kind: 'crawler' }, { id: 'm5', x: -27, z: -20, kind: 'lurker' }, { id: 'm6', x: -23, z: -21, kind: 'crawler' },
    { id: 'm7', x: 25, z: -24, kind: 'crawler' }, { id: 'm8', x: 27, z: -20, kind: 'crawler' }, { id: 'm9', x: 23, z: -21, kind: 'lurker' },
    { id: 'm10', x: 0, z: -34, kind: 'crawler' },
    { id: 'm11', x: -3, z: -47, kind: 'lurker' }, { id: 'm12', x: 3, z: -47, kind: 'lurker' }, { id: 'm13', x: 0, z: -49, kind: 'guardian' }
  ]
  // ── chests (rewards) ──
  const chests: DungeonChest[] = [
    { id: 'dchest-c', x: -28, z: -25, valuable: false },
    { id: 'dchest-d', x: 28, z: -25, valuable: false },
    { id: 'dchest-e', x: -5, z: -52, valuable: true }
  ]

  return {
    group,
    colliders,
    billboards,
    shardSpots: [],
    npcPos: new THREE.Vector3(0, 0, 0),
    waterTexture: null,
    bounds: { x0: -32, z0: -55, x1: 32, z1: 6 },
    entrance: { x: 0, z: 4.4 },
    exit: { x: 0, z: -53 },
    monsters,
    chests,
    torches
  }
}
