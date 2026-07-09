import * as THREE from 'three'
import { tiledMaterial, cutoutMaterial } from './textures'
import { buildChest3D } from './chestMesh'
import { ALL_G2_PROPS } from './g2props'
import { groundShadow } from './decals'
import type { G2Prop } from './g2props/kit'

import {
  type Aabb,
  type ClimbZone,
  type DreamWorld,
  makeRng,
  box,
  floorPatch,
  billboard,
  crossSprite,
  buildNightSky
} from './worldKit'

/**
 * The Feature Gauntlet — Dreamion's permanent Gothic-mechanics test scene
 * (`#/gauntlet`, debug/dev only; see gothic2-implementation-plan.md).
 *
 * One long walled yard with a numbered station per implementation phase.
 * Each phase session extends its own station with the props/NPCs needed to
 * exercise that phase's features; the world builder stays deliberately
 * data-driven and flat so stations are easy to grow.
 */

export interface GauntletWorld extends DreamWorld {
  /** Named dynamic props the scene layer can manipulate (hide, remove…). */
  props: Map<string, THREE.Object3D>
}

// Yard extents
const X0 = -42
const X1 = 42
const Z0 = -12
const Z1 = 12
const WALL_H = 4

export const STATION_COUNT = 14
export const stationX = (n: number): number => -39 + n * 6

/** Dev-facing titles (test scene only — not player-facing, not i18n'd). */
export const GAUNTLET_STATIONS: ReadonlyArray<{ n: number; title: string }> = [
  { n: 0, title: 'Foundation: focus & interaction' },
  { n: 1, title: 'Items & inventory' },
  { n: 2, title: 'Containers & lockpicking' },
  { n: 3, title: 'Melee combat' },
  { n: 4, title: 'Ranged & magic' },
  { n: 5, title: 'Progression & trainers' },
  { n: 6, title: 'Dialogue & barks' },
  { n: 7, title: 'Trading' },
  { n: 8, title: 'Routines & perception' },
  { n: 9, title: 'Combat AI' },
  { n: 10, title: 'Crime & factions' },
  { n: 11, title: 'Interactables & crafting' },
  { n: 12, title: 'Quests & journal' },
  { n: 13, title: 'Integration' }
]

// Fixed prop coordinates (exported so the scene layer can register
// interactables at the same spots the meshes stand on).
export const GAUNTLET_PROPS = {
  lantern: { x: stationX(0) - 1.6, z: -4.5 },
  crate: { x: stationX(0) + 1.6, z: -4.5 },
  npc: { x: stationX(0), z: -8.6 },
  // station 1 — item tables + armor stand (P1)
  table1: { x: stationX(1) - 2.2, z: -4.6, h: 0.8 },
  table2: { x: stationX(1) + 1.2, z: -4.6, h: 0.8 },
  armorStand: { x: stationX(1) + 3.6, z: -5.4 },
  goldPile: { x: stationX(1), z: -8.4 },
  // station 2 — chests + locked door pen (P2)
  chestOpen: { x: stationX(2) - 2.2, z: -4.6 },
  chestPick: { x: stationX(2), z: -4.6 },
  chestKey: { x: stationX(2) + 2.2, z: -4.6 },
  lockpickPile: { x: stationX(2) - 2.2, z: -2.8 },
  keySpot: { x: stationX(2) + 2.2, z: -2.8 },
  doorPen: { x: stationX(2) + 1.5, z: -9.8 }, // pen center; door on south face
  // station 4 — archery/magic range (P4)
  rangeGear: { x: stationX(4) - 2.4, z: -2.8 }, // bow/ammo/runes pickup row start
  manaWell: { x: stationX(4) + 3.4, z: -4.2 },
  rangeDummyNear: { x: stationX(4), z: -8.2 },
  rangeDummyFar: { x: stationX(4) + 2.2, z: -10.6 },
  rangeDummyWarded: { x: stationX(4) - 2.4, z: -9.4 }
} as const

// ── Gothic-2 prop showcase (laid out on the OTHER side of the signposts, in a
// paved plaza south of the arena). Every prop is a reinterpreted G2 mob/decor
// with a real texture + recognizable shape; the scene shows a focus label with
// the object's name + usage. ──
export const G2_SHOWCASE_PROPS: G2Prop[] = ALL_G2_PROPS
const SHOW_COLS = 16
const SHOW_X0 = -36
const SHOW_XSTEP = 4.8
const SHOW_Z0 = Z1 + 6
const SHOW_ZSTEP = 5.5
export const GAUNTLET_SHOWCASE: ReadonlyArray<{ id: string; name: string; usage: string; kind: 'mob' | 'decor'; footprint: number; x: number; z: number }> =
  G2_SHOWCASE_PROPS.map((p, i) => ({
    id: p.id, name: p.name, usage: p.usage, kind: p.kind, footprint: p.footprint,
    x: SHOW_X0 + (i % SHOW_COLS) * SHOW_XSTEP,
    z: SHOW_Z0 + Math.floor(i / SHOW_COLS) * SHOW_ZSTEP
  }))
/** South extent of the showcase plaza (for the floor + far wall). */
const SHOW_ZEND = SHOW_Z0 + Math.ceil(G2_SHOWCASE_PROPS.length / SHOW_COLS) * SHOW_ZSTEP + 2

/** The locked pen door's collider — managed dynamically by the scene
 *  (removed while the door stands open). */
export const DOOR_PEN_COLLIDER: Aabb = {
  x0: GAUNTLET_PROPS.doorPen.x - 0.7,
  z0: GAUNTLET_PROPS.doorPen.z + 1.4,
  x1: GAUNTLET_PROPS.doorPen.x + 0.7,
  z1: GAUNTLET_PROPS.doorPen.z + 1.8
}

export const buildGauntletWorld = (): GauntletWorld => {
  const group = new THREE.Group()
  const colliders: Aabb[] = []
  const climbZones: ClimbZone[] = []
  const billboards: THREE.Mesh[] = []
  const props = new Map<string, THREE.Object3D>()

  buildNightSky(group)

  // ── ground ──
  floorPatch(group, X0 - 40, Z0 - 40, X1 + 40, Z1 + 40, 'floor-grass', 0)
  // central walkway the whole length of the yard
  floorPatch(group, X0 + 1, -2, X1 - 1, 2, 'floor-paving', 0.02)

  // ── perimeter walls (arena + the showcase plaza extending south) ──
  const midZ = (Z0 + SHOW_ZEND) / 2
  const spanZ = SHOW_ZEND - Z0
  const wallMatX = tiledMaterial('wall-stone', (X1 - X0 + 2) / 2, WALL_H / 2)
  const wallMatZ = tiledMaterial('wall-stone', spanZ / 2, WALL_H / 2)
  box(group, colliders, 0, WALL_H / 2, Z0, X1 - X0 + 2, WALL_H, 1, wallMatX) // north
  // south arena wall — split to leave an 8 m gateway (x −4..4) into the plaza
  box(group, colliders, -23.5, WALL_H / 2, Z1, 39, WALL_H, 1, wallMatX)
  box(group, colliders, 23.5, WALL_H / 2, Z1, 39, WALL_H, 1, wallMatX)
  box(group, colliders, 0, WALL_H / 2, SHOW_ZEND, X1 - X0 + 2, WALL_H, 1, wallMatX) // far plaza wall
  box(group, colliders, X0, WALL_H / 2, midZ, 1, WALL_H, spanZ, wallMatZ) // west
  box(group, colliders, X1, WALL_H / 2, midZ, 1, WALL_H, spanZ, wallMatZ) // east

  // ── the Gothic-2 prop showcase: a paved plaza south of the signposts ──
  floorPatch(group, X0 + 1, Z1 + 1, X1 - 1, SHOW_ZEND - 0.5, 'floor-paving', 0.02)
  const pedMat = tiledMaterial('cobble', 2, 2)
  G2_SHOWCASE_PROPS.forEach((prop, i) => {
    const s = GAUNTLET_SHOWCASE[i]!
    const node = prop.build()
    node.position.set(s.x, 0.16, s.z)
    node.userData.g2name = prop.id
    group.add(node)
    box(group, null, s.x, 0.08, s.z, 2.0, 0.16, 2.0, pedMat) // display pedestal (visual)
    groundShadow(group, s.x, s.z, Math.min(0.95, Math.max(0.45, prop.footprint)), 0.4, 0.165) // grounds the prop on its slab
    if (prop.id === 'ladder') {
      // a ladder is CLIMBABLE: a THIN collider to press against inside a larger
      // climb volume — walk up to it and hold forward to ascend
      colliders.push({ x0: s.x - 0.28, z0: s.z - 0.28, x1: s.x + 0.28, z1: s.z + 0.28 })
      climbZones.push({ x0: s.x - 1.0, z0: s.z - 1.0, x1: s.x + 1.0, z1: s.z + 1.0, top: 2.4 })
    } else {
      const r = Math.max(0.5, prop.footprint)
      colliders.push({ x0: s.x - r, z0: s.z - r, x1: s.x + r, z1: s.z + r })
    }
  })

  // ── stations: slab + numbered signpost on the north side ──
  for (const { n } of GAUNTLET_STATIONS) {
    const x = stationX(n)
    floorPatch(group, x - 2, -7, x + 2, -3, 'floor-paving', 0.015)
    // a sign is a FLAT board (single quad facing the walkway) — an X-cross
    // here would read as two boards slicing through each other
    const signGeo = new THREE.PlaneGeometry(1.1, 1.6)
    signGeo.translate(0, 0.8, 0)
    const sign = new THREE.Mesh(signGeo, cutoutMaterial(`sign-${n}`, { doubleSide: true }))
    sign.position.set(x, 0, -7.6)
    group.add(sign)
    colliders.push({ x0: x - 0.2, z0: -7.8, x1: x + 0.2, z1: -7.4 })
  }

  // ── station 0 props ──
  const crateMesh = box(
    group, colliders,
    GAUNTLET_PROPS.crate.x, 0.5, GAUNTLET_PROPS.crate.z,
    1, 1, 1,
    tiledMaterial('crate-a')
  )
  props.set('crate', crateMesh)
  const lantern = crossSprite(group, 'lantern', GAUNTLET_PROPS.lantern.x, GAUNTLET_PROPS.lantern.z, 0.5, 0.7, 0.4)
  props.set('lantern', lantern)
  const npcPos = new THREE.Vector3(GAUNTLET_PROPS.npc.x, 0, GAUNTLET_PROPS.npc.z)
  const npcMesh = billboard(group, billboards, 'npc', npcPos.x, npcPos.z, 0.95, 1.55)
  props.set('npc', npcMesh)
  colliders.push({ x0: npcPos.x - 0.35, z0: npcPos.z - 0.35, x1: npcPos.x + 0.35, z1: npcPos.z + 0.35 })

  // ── station 1 furniture: two item tables + an armor stand ──
  const tableMat = tiledMaterial('floor-wood', 1, 1)
  for (const key of ['table1', 'table2'] as const) {
    const tbl = GAUNTLET_PROPS[key]
    box(group, colliders, tbl.x, tbl.h / 2, tbl.z, 2.4, tbl.h, 1.1, tableMat)
  }
  {
    const st = GAUNTLET_PROPS.armorStand
    const post = new THREE.MeshBasicMaterial({ color: 0x6e4523 })
    box(group, colliders, st.x, 0.9, st.z, 0.16, 1.8, 0.16, post)
    box(group, null, st.x, 1.45, st.z, 1.0, 0.12, 0.14, post) // shoulder bar
  }

  // ── station 2: three chests + a locked pen with a door (P2) ──
  // chest = a real 3D box+domed-lid object; the valuable key-chest is the
  // gold variant. The scene rotates `props.get('lid-<id>')` to open it.
  const buildChest = (id: string, cx: number, cz: number, valuable = false): void => {
    const { root, lidPivot, half } = buildChest3D(valuable)
    root.position.set(cx, 0, cz)
    group.add(root)
    colliders.push({ x0: cx - half.x, z0: cz - half.z, x1: cx + half.x, z1: cz + half.z })
    props.set(`lid-${id}`, lidPivot)
  }
  buildChest('chest-open', GAUNTLET_PROPS.chestOpen.x, GAUNTLET_PROPS.chestOpen.z)
  buildChest('chest-pick', GAUNTLET_PROPS.chestPick.x, GAUNTLET_PROPS.chestPick.z)
  buildChest('chest-key', GAUNTLET_PROPS.chestKey.x, GAUNTLET_PROPS.chestKey.z, true)
  {
    // pen: three stone walls; the south side holds the hinged door
    const pen = GAUNTLET_PROPS.doorPen
    const wallMat = tiledMaterial('wall-stone', 2, 1.5)
    box(group, colliders, pen.x, 1.5, pen.z - 1.6, 4.2, 3, 0.4, wallMat) // north
    box(group, colliders, pen.x - 2.1, 1.5, pen.z, 0.4, 3, 3.6, wallMat) // west
    box(group, colliders, pen.x + 2.1, 1.5, pen.z, 0.4, 3, 3.6, wallMat) // east
    // south wall pieces flanking the doorway
    box(group, colliders, pen.x - 1.45, 1.5, pen.z + 1.6, 1.3, 3, 0.4, wallMat)
    box(group, colliders, pen.x + 1.45, 1.5, pen.z + 1.6, 1.3, 3, 0.4, wallMat)
    // lintel above the door
    box(group, null, pen.x, 2.6, pen.z + 1.6, 1.6, 0.8, 0.4, wallMat)
    // hinged door (pivot at its west edge)
    const doorGroup = new THREE.Group()
    doorGroup.position.set(pen.x - 0.7, 0, pen.z + 1.6)
    const doorMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 2.2), cutoutMaterial('door', { doubleSide: true }))
    doorMesh.position.set(0.7, 1.1, 0)
    doorGroup.add(doorMesh)
    group.add(doorGroup)
    props.set('door-pen', doorGroup)
    // NOTE: the door collider (DOOR_PEN_COLLIDER) is added by the scene and
    // removed while the door stands open.
  }

  // ── station 4: mana well (stone basin with glowing water) ──
  {
    const well = GAUNTLET_PROPS.manaWell
    const rim = tiledMaterial('wall-stone', 1, 0.5)
    box(group, colliders, well.x, 0.3, well.z - 0.55, 1.4, 0.6, 0.25, rim)
    box(group, colliders, well.x, 0.3, well.z + 0.55, 1.4, 0.6, 0.25, rim)
    box(group, colliders, well.x - 0.55, 0.3, well.z, 0.25, 0.6, 1.4, rim)
    box(group, colliders, well.x + 0.55, 0.3, well.z, 0.25, 0.6, 1.4, rim)
    const glow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.0, 1.0),
      new THREE.MeshBasicMaterial({ color: 0x4a7fd4, fog: false })
    )
    glow.rotation.x = -Math.PI / 2
    glow.position.set(well.x, 0.55, well.z)
    group.add(glow)
    props.set('mana-well-glow', glow)
  }

  // ── set dressing: sparse pines outside the walls ──
  const rnd = makeRng(31)
  for (let i = 0; i < 26; i++) {
    const alongX = i % 2 === 0
    const along = rnd()
    const off = 4 + rnd() * 6
    const px = alongX ? X0 + along * (X1 - X0) : (rnd() < 0.5 ? X0 - off : X1 + off)
    const pz = alongX ? (rnd() < 0.5 ? Z0 - off : Z1 + off) : Z0 + along * (Z1 - Z0)
    const h = 9 + rnd() * 5
    const t = Math.round(255 - (off / 10) * 120)
    crossSprite(group, 'pine', px, pz, h * 0.75, h, rnd() * Math.PI, (t << 16) | (t << 8) | t)
  }
  // a few tufts along the walkway edges
  for (let i = 0; i < 20; i++) {
    const px = X0 + 3 + rnd() * (X1 - X0 - 6)
    const pz = rnd() < 0.5 ? 3 + rnd() * 7 : -(3 + rnd() * 3.5)
    crossSprite(group, 'grass-tuft', px, pz, 0.55, 0.45, rnd() * Math.PI)
  }

  return {
    group,
    colliders,
    billboards,
    shardSpots: [], // no shards in the gauntlet
    npcPos,
    waterTexture: null,
    bounds: { x0: X0 + 0.9, z0: Z0 + 0.9, x1: X1 - 0.9, z1: SHOW_ZEND - 0.9 },
    climbZones,
    props
  }
}
