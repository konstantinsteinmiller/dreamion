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
  type WalkSurface,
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
// structural pieces (stairs/platforms) don't belong on a display pedestal —
// they're editor building blocks + appear in the hand-built loft/tower
export const G2_SHOWCASE_PROPS: G2Prop[] = ALL_G2_PROPS.filter((p) => !p.structural)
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
// ── BESTIARY: a live gallery of every monster MODEL, laid out in a grid south
//    of the Gothic-2 prop plaza. The scene layer spawns a real, hittable
//    creature on each pedestal + a name/HP focus label. `tex/walk/back/w/h`
//    mirror the in-game monster sprites so the models read at their true size. ──
export interface BestiaryEntry { id: string; name: string; hp: number; tex: string; walk: string; back?: string; w: number; h: number }
const BESTIARY: BestiaryEntry[] = [
  { id: 'wolf', name: 'Wolf', hp: 60, tex: 'wolf', walk: 'wolf-walk', w: 1.3, h: 0.85 },
  { id: 'beast', name: 'Beast', hp: 120, tex: 'beast', walk: 'beast', w: 2.0, h: 1.3 },
  { id: 'bandit', name: 'Bandit', hp: 80, tex: 'npc', walk: 'npc-walk', back: 'npc-back', w: 0.95, h: 1.55 },
  { id: 'icewolf', name: 'Ice Wolf', hp: 90, tex: 'monster-icewolf', walk: 'monster-icewolf-walk', back: 'monster-icewolf-back', w: 1.6, h: 1.0 },
  { id: 'icebear', name: 'Ice Bear', hp: 150, tex: 'monster-icebear', walk: 'monster-icebear-walk', back: 'monster-icebear-back', w: 2.5, h: 1.7 },
  { id: 'thornybear', name: 'Thorny Bear', hp: 130, tex: 'monster-thornybear', walk: 'monster-thornybear-walk', back: 'monster-thornybear-back', w: 2.4, h: 1.65 },
  { id: 'shadowbear', name: 'Shadow Bear', hp: 140, tex: 'monster-shadowbear', walk: 'monster-shadowbear-walk', back: 'monster-shadowbear-back', w: 2.4, h: 1.65 },
  { id: 'goblin', name: 'Goblin', hp: 50, tex: 'monster-goblin', walk: 'monster-goblin-walk', w: 1.0, h: 1.3 },
  { id: 'gnome', name: 'Cave Gnome', hp: 40, tex: 'monster-gnome', walk: 'monster-gnome-walk', w: 0.8, h: 1.1 },
  { id: 'orc', name: 'Orc Warrior', hp: 150, tex: 'monster-orc', walk: 'monster-orc-walk', w: 1.8, h: 2.5 },
  { id: 'molerat', name: 'Molerat', hp: 40, tex: 'monster-molerat', walk: 'monster-molerat-walk', back: 'monster-molerat-back', w: 1.4, h: 0.85 },
  { id: 'lurker', name: 'Lurker', hp: 90, tex: 'monster-lurker', walk: 'monster-lurker-walk', back: 'monster-lurker-back', w: 1.4, h: 1.8 },
  { id: 'dragonfly', name: 'Giant Dragonfly', hp: 70, tex: 'monster-dragonfly', walk: 'monster-dragonfly-walk', w: 2.6, h: 1.8 }
]
const G2_ROWS = Math.ceil(G2_SHOWCASE_PROPS.length / SHOW_COLS)
const BEST_COLS = 5, BEST_XSTEP = 8, BEST_ZSTEP = 6.5, BEST_X0 = -16
const BEST_Z0 = SHOW_Z0 + G2_ROWS * SHOW_ZSTEP + 4.5
export type GauntletMonster = BestiaryEntry & { x: number; z: number }
export const GAUNTLET_MONSTERS: ReadonlyArray<GauntletMonster> = BESTIARY.map((m, i) => ({
  ...m, x: BEST_X0 + (i % BEST_COLS) * BEST_XSTEP, z: BEST_Z0 + Math.floor(i / BEST_COLS) * BEST_ZSTEP
}))
/** South extent of the showcase plaza (prop grid + the bestiary rows). */
const SHOW_ZEND = BEST_Z0 + Math.ceil(BESTIARY.length / BEST_COLS) * BEST_ZSTEP + 3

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
  const surfaces: WalkSurface[] = []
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

  // ── BESTIARY plaza: a cobble pedestal per monster model (the scene spawns the
  //    live, hittable creature + its name label on each). A carved sign heads it ──
  const signPost = tiledMaterial('wood-dark', 1, 1)
  for (const dx of [-1, 1]) box(group, null, dx * 3 + BEST_X0 + BEST_XSTEP * 2, 1.1, BEST_Z0 - 2.6, 0.18, 2.2, 0.18, signPost)
  box(group, null, BEST_X0 + BEST_XSTEP * 2, 2.05, BEST_Z0 - 2.6, 7.2, 0.7, 0.12, tiledMaterial('wall-planks', 3, 1)) // BESTIARY board
  for (const m of GAUNTLET_MONSTERS) {
    box(group, null, m.x, 0.08, m.z, 2.6, 0.16, 2.6, tiledMaterial('cobble', 2, 2))
    groundShadow(group, m.x, m.z, 1.0, 0.4, 0.165)
  }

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

  // ── two-level loft: walk the STAIRS up to a raised platform floor (demo of
  //    the walkable-height system: ramp surface + platform surface + height-
  //    aware railings that only block up top) ──
  buildLoft(group, colliders, surfaces, -16, 4)

  // ── a roundish 4-level MAGE TOWER: spiral ramps carry you up floor by floor ──
  buildMageTower(group, colliders, surfaces, 18, 2)

  return {
    group,
    colliders,
    billboards,
    shardSpots: [], // no shards in the gauntlet
    npcPos,
    waterTexture: null,
    bounds: { x0: X0 + 0.9, z0: Z0 + 0.9, x1: X1 - 0.9, z1: SHOW_ZEND - 0.9 },
    climbZones,
    surfaces,
    props
  }
}

/** A raised platform ("second floor") reached by a real staircase. The steps
 *  are visual; a smooth ramp WalkSurface under them carries the player up, a
 *  flat platform surface holds them at the top, and the railings are height-
 *  aware colliders so they only block up on the platform. */
const buildLoft = (
  group: THREE.Group,
  colliders: Aabb[],
  surfaces: WalkSurface[],
  cx: number,
  cz: number
): void => {
  const TOP = 2.6
  const PW = 6, PD = 6
  const woodMat = tiledMaterial('wood-plank', 3, 3)
  const postMat = tiledMaterial('wood-plank', 1, 2)
  const railMat = tiledMaterial('wood-plank', 2, 1)

  // platform floor slab + its flat walk surface
  box(group, null, cx, TOP - 0.1, cz, PW, 0.2, PD, woodMat)
  surfaces.push({ x0: cx - PW / 2, z0: cz - PD / 2, x1: cx + PW / 2, z1: cz + PD / 2, yAt0: TOP, yAt1: TOP, axis: 'x' })
  // corner support posts (full-height — block on both floors)
  for (const sx of [-1, 1]) for (const sz of [-1, 1])
    box(group, colliders, cx + sx * (PW / 2 - 0.15), TOP / 2, cz + sz * (PD / 2 - 0.15), 0.24, TOP, 0.24, postMat)

  // staircase up the +z side: visual steps + a smooth ramp surface beneath
  const SW = 2.4, RUN = 4.2, STEPS = 8, zEdge = cz + PD / 2
  const stepDepth = RUN / STEPS
  for (let i = 0; i < STEPS; i++) {
    const h = (TOP * (i + 1)) / STEPS
    const zc = zEdge + RUN * (1 - (i + 0.5) / STEPS)
    box(group, null, cx, h / 2, zc, SW, h, stepDepth + 0.03, woodMat)
  }
  surfaces.push({ x0: cx - SW / 2, z0: zEdge, x1: cx + SW / 2, z1: zEdge + RUN, yAt0: TOP, yAt1: 0, axis: 'z' })

  // railings — visual bar + a height-aware collider that only blocks up top
  const railH = 1.0
  const rail = (rx0: number, rz0: number, rx1: number, rz1: number): void => {
    box(group, null, (rx0 + rx1) / 2, TOP + railH / 2, (rz0 + rz1) / 2, Math.max(0.12, rx1 - rx0), railH, Math.max(0.12, rz1 - rz0), railMat)
    colliders.push({ x0: rx0 - 0.06, z0: rz0 - 0.06, x1: rx1 + 0.06, z1: rz1 + 0.06, y0: TOP, y1: TOP + railH })
  }
  rail(cx - PW / 2, cz - PD / 2, cx + PW / 2, cz - PD / 2) // back (-z)
  rail(cx - PW / 2, cz - PD / 2, cx - PW / 2, cz + PD / 2) // left (-x)
  rail(cx + PW / 2, cz - PD / 2, cx + PW / 2, cz + PD / 2) // right (+x)
  rail(cx - PW / 2, cz + PD / 2, cx - SW / 2, cz + PD / 2) // front, left of the stair gap
  rail(cx + SW / 2, cz + PD / 2, cx + PW / 2, cz + PD / 2) // front, right of the stair gap
}

/** One tangential ramp segment of the tower's spiral (cardinal angles only, so
 *  the WalkSurface stays axis-aligned). Rises yLo→yHi as you walk along it. */
const spiralRamp = (
  group: THREE.Group, surfaces: WalkSurface[],
  cx: number, cz: number, angle: number, radius: number,
  halfRun: number, halfW: number, yLo: number, yHi: number, mat: THREE.Material
): void => {
  const px = cx + Math.cos(angle) * radius, pz = cz + Math.sin(angle) * radius
  const tx = -Math.sin(angle), tz = Math.cos(angle) // run direction (cardinal)
  const nx = Math.cos(angle), nz = Math.sin(angle) // width direction (radial)
  const STEPS = 8
  for (let i = 0; i < STEPS; i++) {
    const along = -halfRun + 2 * halfRun * ((i + 0.5) / STEPS)
    const sx = px + tx * along, sz = pz + tz * along
    const top = yLo + (yHi - yLo) * ((i + 1) / STEPS)
    const step = box(group, null, sx, (yLo + top) / 2 - 0.05, sz, 2 * halfW, top - yLo + 0.1, (2 * halfRun) / STEPS + 0.06, mat)
    step.rotation.y = Math.atan2(tx, tz)
  }
  // walk surface (corners → AABB; cardinal tangent → clean axis)
  const cs: Array<[number, number]> = []
  for (const e of [-halfRun, halfRun]) for (const w of [-halfW, halfW]) cs.push([px + tx * e + nx * w, pz + tz * e + nz * w])
  const xs = cs.map((c) => c[0]), zs = cs.map((c) => c[1])
  const axis: 'x' | 'z' = Math.abs(tx) >= Math.abs(tz) ? 'x' : 'z'
  const loP: [number, number] = [px - tx * halfRun, pz - tz * halfRun]
  const hiP: [number, number] = [px + tx * halfRun, pz + tz * halfRun]
  const loFirst = axis === 'x' ? loP[0] <= hiP[0] : loP[1] <= hiP[1]
  surfaces.push({
    x0: Math.min(...xs), z0: Math.min(...zs), x1: Math.max(...xs), z1: Math.max(...zs),
    yAt0: loFirst ? yLo : yHi, yAt1: loFirst ? yHi : yLo, axis
  })
}

/** A round 4-storey mage tower. Each upper floor is a square deck with an OPEN
 *  stairwell notch on the side its ramp arrives, so the spiral ramps are never
 *  capped by the floor they climb to. Outer stone wall (with a door) + a roof. */
const buildMageTower = (
  group: THREE.Group, colliders: Aabb[], surfaces: WalkSurface[], cx: number, cz: number
): void => {
  const R = 5.5, H = 3.0, LEVELS = 4, FS = 3.8, NR = 2.7
  const wallTopY = H * (LEVELS - 1) + 3
  const stone = tiledMaterial('wall-stone', 2, 3)
  const wood = tiledMaterial('wood-plank', 3, 3)

  // rotate a local (x,z) by angle a around the tower centre → world
  const rp = (lx: number, lz: number, a: number): [number, number] => [cx + lx * Math.cos(a) + lz * Math.sin(a), cz - lx * Math.sin(a) + lz * Math.cos(a)]
  // a flat deck rect (local, rotated by a) at height y: visual slab + walk surface
  const floorRect = (a: number, lx0: number, lz0: number, lx1: number, lz1: number, y: number): void => {
    const pts: Array<[number, number]> = ([[lx0, lz0], [lx1, lz0], [lx1, lz1], [lx0, lz1]] as [number, number][]).map(([x, z]) => rp(x, z, a))
    const xs = pts.map((p) => p[0]), zs = pts.map((p) => p[1])
    const x0 = Math.min(...xs), z0 = Math.min(...zs), x1 = Math.max(...xs), z1 = Math.max(...zs)
    box(group, null, (x0 + x1) / 2, y - 0.1, (z0 + z1) / 2, x1 - x0, 0.2, z1 - z0, wood)
    surfaces.push({ x0, z0, x1, z1, yAt0: y, yAt1: y, axis: 'x' })
  }

  // outer wall — a ring of stone segments (full-height colliders), doorway at i===7
  const SIDES = 14
  for (let i = 0; i < SIDES; i++) {
    if (i === 7) continue // doorway on the −X side (facing the arena)
    const a = (i / SIDES) * Math.PI * 2
    const wx = cx + Math.cos(a) * R, wz = cz + Math.sin(a) * R
    const seg = box(group, null, wx, wallTopY / 2, wz, 2 * R * Math.sin(Math.PI / SIDES) + 0.25, wallTopY, 0.5, stone)
    seg.rotation.y = -a
    colliders.push({ x0: wx - 0.55, z0: wz - 0.55, x1: wx + 0.55, z1: wz + 0.55 })
  }
  const roof = new THREE.Mesh(new THREE.ConeGeometry(R + 0.6, 3.2, SIDES), tiledMaterial('roof-shingle', 3, 2))
  roof.position.set(cx, wallTopY + 1.6, cz)
  group.add(roof)

  // upper decks (k=1..3): a square with a stairwell notch on the arrival side
  for (let k = 1; k < LEVELS; k++) {
    const a = ((k - 1) * Math.PI) / 2, y = k * H
    floorRect(a, -FS, -FS, 2.6, FS, y) // main deck (notch cut from the +x edge)
    floorRect(a, 2.6, NR, FS, FS, y) // strip beside the notch (+z)
    floorRect(a, 2.6, -FS, FS, -NR, y) // strip beside the notch (−z)
  }
  // spiral ramps: storey k rises (k-1)H→kH, tangential at the deck edge, one per side
  for (let k = 1; k < LEVELS; k++) {
    spiralRamp(group, surfaces, cx, cz, ((k - 1) * Math.PI) / 2, 3.75, NR, 1.1, (k - 1) * H, k * H, wood)
  }
}
