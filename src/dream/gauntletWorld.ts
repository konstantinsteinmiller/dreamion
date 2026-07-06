import * as THREE from 'three'
import { tiledMaterial, cutoutMaterial } from './textures'

import {
  type Aabb,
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
  const billboards: THREE.Mesh[] = []
  const props = new Map<string, THREE.Object3D>()

  buildNightSky(group)

  // ── ground ──
  floorPatch(group, X0 - 40, Z0 - 40, X1 + 40, Z1 + 40, 'floor-grass', 0)
  // central walkway the whole length of the yard
  floorPatch(group, X0 + 1, -2, X1 - 1, 2, 'floor-paving', 0.02)

  // ── perimeter walls ──
  const wallMatX = tiledMaterial('wall-stone', (X1 - X0 + 2) / 2, WALL_H / 2)
  const wallMatZ = tiledMaterial('wall-stone', (Z1 - Z0) / 2, WALL_H / 2)
  box(group, colliders, 0, WALL_H / 2, Z0, X1 - X0 + 2, WALL_H, 1, wallMatX)
  box(group, colliders, 0, WALL_H / 2, Z1, X1 - X0 + 2, WALL_H, 1, wallMatX)
  box(group, colliders, X0, WALL_H / 2, 0, 1, WALL_H, Z1 - Z0, wallMatZ)
  box(group, colliders, X1, WALL_H / 2, 0, 1, WALL_H, Z1 - Z0, wallMatZ)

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
  // chest = a Gothic-2-style billboard sprite (domed lid, iron bands, lock
  // plate); the valuable key-chest uses the gold variant. The scene tints it
  // when opened (`props.get('chest-<id>')`).
  const buildChest = (id: string, cx: number, cz: number, valuable = false): void => {
    const geo = new THREE.PlaneGeometry(1.34, 1.04)
    geo.translate(0, 0.52, 0)
    const mesh = new THREE.Mesh(geo, cutoutMaterial(valuable ? 'chest-gold' : 'chest', { doubleSide: true }))
    mesh.position.set(cx, 0, cz)
    group.add(mesh)
    billboards.push(mesh)
    colliders.push({ x0: cx - 0.55, z0: cz - 0.35, x1: cx + 0.55, z1: cz + 0.35 })
    props.set(`chest-${id}`, mesh)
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
    bounds: { x0: X0 + 0.9, z0: Z0 + 0.9, x1: X1 - 0.9, z1: Z1 - 0.9 },
    props
  }
}
