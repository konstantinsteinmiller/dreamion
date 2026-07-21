import * as THREE from 'three'
import { tiledMaterial } from './textures'
import { ALL_G2_PROPS } from './g2props'
import { arenaParts, ARENA_HALF } from './g2props/arena'
import { groundShadow } from './decals'
import type { DungeonWorld, MonsterSpawn, MonsterKind } from './dungeonWorld'
import { MONSTER_BASE } from '@/game/data/monsters'
import {
  type Aabb,
  type ClimbZone,
  type WalkSurface,
  makeRng,
  box,
  floorPatch,
  crossSprite,
  buildNightSky
} from './worldKit'

/**
 * The BEASTIARY (`#/beastiary`) — a huge open highland field where EVERY
 * monster kind stands live on its own pedestal, 10 m apart, so the player can
 * study each design and fight style up close. Near the spawn stands the FIGHT
 * ARENA (the `arena` prop from g2props) with its challenge POSTSIGN in front:
 * pick any monster from the arena board and duel it in the pit for a reward.
 *
 * Runs inside DungeonScene (route name `beastiary`), so every monster fights
 * with its REAL dungeon AI — warn/charge/leash, pack tactics, harpy/shaman
 * ranged attacks, corpse loot, trophies and kill XP all behave exactly as on
 * the floors.
 */

// ── layout (exported so the scene wires interactables at the same spots) ──
export const BEASTIARY_LAYOUT = {
  /** Return portal / player spawn (player walks in facing −z, toward the arena). */
  entrance: { x: 0, z: 37 },
  /** The arena challenge board — clear of the twin entry stairs (the right
   *  stair runs x≈4–6.5, z≈22–29 in world space), beside the approach path. */
  sign: { x: 9.5, z: 28.5 },
  /** Arena prop origin (gate on its +z side, toward the spawn). */
  arena: { x: 0, z: 6 },
  /** Where a challenged monster materializes inside the pit. */
  arenaSpawn: { x: 0, z: 0 },
  /** Where the player is set when a fight starts (just inside the gate). */
  gateInside: { x: 0, z: 16 }
} as const

// ── the monster gallery grid: every kind, sorted by level, 10 m apart ──
const GRID_COLS = 8
const GRID_STEP = 10 // the requested fighting space between neighbours
const GRID_X0 = -((GRID_COLS - 1) * GRID_STEP) / 2
const GRID_Z0 = -20 // first row, south of the arena
export const BEASTIARY_KINDS: MonsterKind[] = (Object.keys(MONSTER_BASE) as MonsterKind[])
  .sort((a, b) => MONSTER_BASE[a].level - MONSTER_BASE[b].level || a.localeCompare(b))
export const BEASTIARY_SPAWNS: ReadonlyArray<MonsterSpawn> = BEASTIARY_KINDS.map((kind, i) => ({
  id: `b-${kind}`,
  kind,
  x: GRID_X0 + (i % GRID_COLS) * GRID_STEP,
  z: GRID_Z0 - Math.floor(i / GRID_COLS) * GRID_STEP
}))
const GRID_ROWS = Math.ceil(BEASTIARY_KINDS.length / GRID_COLS)

// field extents (walled)
const X0 = -46
const X1 = 46
const Z1 = 44 // behind the spawn
const Z0 = GRID_Z0 - (GRID_ROWS - 1) * GRID_STEP - 12 // past the last row
const WALL_H = 4

export const buildBeastiaryWorld = (): DungeonWorld => {
  const group = new THREE.Group()
  const colliders: Aabb[] = []
  const climbZones: ClimbZone[] = []
  const surfaces: WalkSurface[] = []
  const billboards: THREE.Mesh[] = []
  const props = new Map<string, THREE.Object3D>()
  const monsters: MonsterSpawn[] = [...BEASTIARY_SPAWNS]

  buildNightSky(group) // the scene drives it to daylight (theme 'highlands')

  // ── ground: one big grass field, a paved path from the spawn to the gate ──
  floorPatch(group, X0 - 40, Z0 - 40, X1 + 40, Z1 + 40, 'floor-grass', 0)
  floorPatch(group, -2.2, BEASTIARY_LAYOUT.arena.z + ARENA_HALF - 1, 2.2, Z1 - 4, 'floor-paving', 0.02)

  // ── perimeter walls ──
  const midZ = (Z0 + Z1) / 2
  const wallMatX = tiledMaterial('wall-stone', (X1 - X0 + 2) / 2, WALL_H / 2)
  const wallMatZ = tiledMaterial('wall-stone', (Z1 - Z0) / 2, WALL_H / 2)
  box(group, colliders, 0, WALL_H / 2, Z0, X1 - X0 + 2, WALL_H, 1, wallMatX) // far south
  box(group, colliders, 0, WALL_H / 2, Z1, X1 - X0 + 2, WALL_H, 1, wallMatX) // behind spawn
  box(group, colliders, X0, WALL_H / 2, midZ, 1, WALL_H, Z1 - Z0, wallMatZ) // west
  box(group, colliders, X1, WALL_H / 2, midZ, 1, WALL_H, Z1 - Z0, wallMatZ) // east

  // ── the ARENA: the placeable `arena` prop, built near the spawn ──
  const A = BEASTIARY_LAYOUT.arena
  const arenaProp = ALL_G2_PROPS.find((p) => p.id === 'arena')
  if (arenaProp) {
    const node = arenaProp.build()
    node.position.set(A.x, 0, A.z)
    group.add(node)
    props.set('arena', node)
    const parts = arenaParts(A.x, A.z, 0)
    colliders.push(...parts.colliders)
    surfaces.push(...parts.surfaces)
  }

  // ── the challenge POSTSIGN in front of the gate ──
  const S = BEASTIARY_LAYOUT.sign
  const signProp = ALL_G2_PROPS.find((p) => p.id === 'arenaPostsign')
  if (signProp) {
    const node = signProp.build()
    node.position.set(S.x, 0, S.z)
    node.rotation.y = -0.45 // angled toward the approach path
    group.add(node)
    props.set('arenaPostsign', node)
    colliders.push({ x0: S.x - 1.05, z0: S.z - 0.55, x1: S.x + 1.05, z1: S.z + 0.55 })
  }

  // ── the RETURN PORTAL: a stone arch + glow where the player arrives ──
  const E = BEASTIARY_LAYOUT.entrance
  const arch = tiledMaterial('wall-stone', 1, 3)
  for (const dx of [-1, 1]) box(group, colliders, E.x + dx * 1.5, 1.6, E.z, 0.6, 3.2, 0.6, arch)
  box(group, null, E.x, 3.4, E.z, 3.9, 0.6, 0.7, tiledMaterial('wall-stone', 3, 0.5))
  const glow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.3, 3.0),
    new THREE.MeshBasicMaterial({ color: 0x4a7fd4, transparent: true, opacity: 0.4, fog: false, side: THREE.DoubleSide, depthWrite: false })
  )
  glow.position.set(E.x, 1.5, E.z)
  group.add(glow)

  // ── the gallery: a cobble pedestal + ground shadow per monster ──
  const pedMat = tiledMaterial('cobble', 2, 2)
  for (const m of monsters) {
    box(group, null, m.x, 0.08, m.z, 2.6, 0.16, 2.6, pedMat)
    groundShadow(group, m.x, m.z, 1.0, 0.4, 0.165)
  }

  // ── set dressing: pines beyond the walls, tufts along the path ──
  const rnd = makeRng(47)
  for (let i = 0; i < 34; i++) {
    const alongX = i % 2 === 0
    const along = rnd()
    const off = 5 + rnd() * 8
    const px = alongX ? X0 + along * (X1 - X0) : (rnd() < 0.5 ? X0 - off : X1 + off)
    const pz = alongX ? (rnd() < 0.5 ? Z0 - off : Z1 + off) : Z0 + along * (Z1 - Z0)
    const h = 9 + rnd() * 5
    const t = Math.round(255 - (off / 12) * 120)
    crossSprite(group, 'pine', px, pz, h * 0.75, h, rnd() * Math.PI, (t << 16) | (t << 8) | t)
  }
  for (let i = 0; i < 26; i++) {
    const px = -14 + rnd() * 28
    const pz = A.z + ARENA_HALF + 1 + rnd() * (Z1 - A.z - ARENA_HALF - 4)
    crossSprite(group, 'grass-tuft', px, pz, 0.55, 0.45, rnd() * Math.PI)
  }

  return {
    group,
    colliders,
    billboards,
    shardSpots: [],
    npcPos: new THREE.Vector3(0, 0, 0),
    waterTexture: null,
    bounds: { x0: X0 + 0.9, z0: Z0 + 0.9, x1: X1 - 0.9, z1: Z1 - 0.9 },
    climbZones,
    surfaces,
    // ── DungeonWorld contract ──
    floor: 0,
    theme: 'highlands', // open sky, golden daylight (see DungeonScene's sky tick)
    entrance: { x: E.x, z: E.z },
    exit: { x: E.x, z: E.z }, // unused — the beastiary registers no descend portal
    monsters,
    chests: [],
    torches: [],
    pois: [],
    forage: [],
    veins: [],
    trees: [],
    hazards: [],
    slowZones: [],
    traps: [],
    keyDrops: [],
    props
  }
}
