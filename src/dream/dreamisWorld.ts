import * as THREE from 'three'
import { tiledMaterial } from './textures'
import { box, crossSprite, makeRng, buildNightSky, type DreamWorld, type Aabb } from './worldKit'
import { Waynet } from '@/game/ai/waynet'
import type { RoutineEntry } from '@/game/ai/agent'

/**
 * DREAMIS — a fortified harbour town in the spirit of Gothic 2's Khorinis.
 * A stone town wall with two gate towers (each a closable fortress gate)
 * encloses three districts along a main street that climbs from the harbour:
 *
 *   • Trading district  (by the Harbour Gate) — market stalls, a merchant,
 *     and the town Barracks (recruit quarters + prison cells).
 *   • Artisans district (mid-town) — smithy, armoury, alchemist.
 *   • High district     (upper town, by the Upper Gate) — wealthy traders,
 *     the courthouse (judge) and the mayor's manor.
 *
 * The builder returns the world plus a `props` map (openable gates) and the
 * NPC/merchant/interaction spots the scene populates.
 */

export interface NpcSpot {
  id: string
  kind: 'guard' | 'citizen' | 'merchant' | 'artisan' | 'noble' | 'recruit' | 'prisoner'
  x: number
  z: number
  name: string
  /** merchant stock id (systems/merchants), if this NPC trades. */
  merchant?: string
  /** dialogue npcId, if this NPC talks. */
  dialogue?: string
  /** Gothic-style daily routine (work → meals → social → sleep by hour). */
  routine?: RoutineEntry[]
}

export interface BuildingLabel { x: number; z: number; text: string }

/** A hinged house door the player can open/close. `aabb` is the doorway
 *  collider present while the door is CLOSED (removed while open). */
export interface BuildingDoor { id: string; x: number; z: number; hinge: THREE.Object3D; dir: number; label: string; aabb: Aabb }

export interface DreamisWorld extends DreamWorld {
  props: Map<string, THREE.Object3D>
  npcSpots: NpcSpot[]
  gates: Array<{
    id: string; x: number; z: number
    /** The two door leaves — pivot to rotate, open angle, and the collider
     *  that blocks where the leaf sits while OPEN (swung against the tower). */
    leaves: Array<{ pivot: THREE.Object3D; openRot: number; openAabb: Aabb }>
    /** The collider across the gateway while the gate is SHUT. */
    centerAabb: Aabb
  }>

  labels: BuildingLabel[]
  spawn: { x: number; z: number; yaw: number }
  /** Shared navigation net (streets + activity freepoints) for the NPC AI. */
  waynet: Waynet
  /** Openable house doors (registered as interactables by the scene). */
  doors: BuildingDoor[]
  /** Lootable crate/barrel containers (the scene defines their mobsi loot). */
  containers: Array<{ id: string; x: number; z: number; kind: 'crate' | 'barrel' }>
  /** The dungeon portal's spot (the scene wires it to the /dungeon route). */
  dungeonPortal: { x: number; z: number }
}

// ── named waypoints: the street network the townsfolk walk between ──
const WP: Record<string, [number, number]> = {
  DOCK: [0, 34], GATE_S: [0, 24], MARKET: [0, 15], CROSS_T: [0, 8],
  FORGE_JCT: [0, 2], ART: [0, -4], CROSS_A: [0, -10], PLAZA: [0, -20],
  HIGH: [0, -30], GATE_N: [0, -42],
  // trading district spurs — building nodes sit OUTSIDE the door so agents
  // approach from the street and enter through the doorway (never a wall)
  TRADER: [-24, 21.5], TAVERN: [12, 19], STALL_W: [-8, 16.8], STALL_E: [8, 16.8],
  BARRACKS: [24, 10], YARD: [18, 22], PRISON: [23, 24],
  // artisan spurs
  SMITHY: [-15, 5], ARMOURY: [22, 6], ALCHEMY: [-22, -8.5],
  // high district spurs
  COURT: [-24, -15], FINEGOODS: [24, -15.5], FOUNTAIN: [2, -22], MAYOR: [-15, -33],
  ESTATE_W: [-30, -27], ESTATE_E: [22, -29],
  // outskirts
  FIELD: [46, -6], MINE: [-46, -6]
}

/** Freepoints — [prefix, x, z, yaw, wp, via?]. `via` is a chain of doorway
 *  approach points the agent walks THROUGH before the spot, so it enters a
 *  building by the door (last via point is just inside the doorway). */
type Fp = [string, number, number, number, string, Array<[number, number]>?]
const FREEPOINTS: Fp[] = [
  // ── EXTERIOR posts (clear of walls/counters) ──
  ['GUARD', -3.7, 22.4, 0, 'GATE_S'], ['GUARD', 3.7, 22.4, 0, 'GATE_S'],
  ['GUARD', -3.7, -40.4, Math.PI, 'GATE_N'], ['GUARD', 3.7, -40.4, Math.PI, 'GATE_N'],
  // shopkeepers stand in their doorway facing the street
  ['STAND', -27, 20, Math.PI, 'TRADER'], ['STAND', 25, 4.5, Math.PI, 'ARMOURY'],
  ['STAND', -25, -10, Math.PI, 'ALCHEMY'], ['STAND', 27, -17.5, Math.PI, 'FINEGOODS'],
  ['STAND', -8, 16, Math.PI, 'STALL_W'], ['STAND', 8, 16, Math.PI, 'STALL_E'],
  ['SMITH', -14.5, 3, 0, 'SMITHY'], // beside the anvil, clear of its collider
  ['STAND', 17, 21, Math.PI, 'YARD'], ['STAND', 19, 21, Math.PI, 'YARD'],
  ['SIT', 3, -22, 0, 'FOUNTAIN'], ['SIT', -2, -22, Math.PI, 'FOUNTAIN'],
  ['STAND', 2, 15, 0, 'MARKET'], ['STAND', -2, 15, 0, 'MARKET'],
  ['RAKE', 46, -6, 0, 'FIELD'], ['PICK', -46, -4, 0, 'MINE'],
  // ── INTERIOR spots (entered through the door via the last `via` point) ──
  // tavern (door x12, z17): inside via (12,15). Plenty of seats + beds so the
  // whole town can dine/lodge without a queue building up at the door.
  ['EAT', 9, 11, 0, 'TAVERN', [[12, 15]]], ['EAT', 11, 11, 0, 'TAVERN', [[12, 15]]],
  ['EAT', 13, 11, Math.PI, 'TAVERN', [[12, 15]]], ['EAT', 15, 11, Math.PI, 'TAVERN', [[12, 15]]],
  ['EAT', 9, 13, 0, 'TAVERN', [[12, 15]]], ['EAT', 11, 13, 0, 'TAVERN', [[12, 15]]],
  ['EAT', 13, 13, Math.PI, 'TAVERN', [[12, 15]]], ['EAT', 15, 13, Math.PI, 'TAVERN', [[12, 15]]],
  ['SLEEP', 9, 10, 0, 'TAVERN', [[12, 15]]], ['SLEEP', 11, 10, 0, 'TAVERN', [[12, 15]]],
  ['SLEEP', 13, 10, 0, 'TAVERN', [[12, 15]]], ['SLEEP', 15, 10, 0, 'TAVERN', [[12, 15]]],
  ['SLEEP', 9, 12, 0, 'TAVERN', [[12, 15]]], ['SLEEP', 15, 12, 0, 'TAVERN', [[12, 15]]],
  ['SLEEP', 10, 14, 0, 'TAVERN', [[12, 15]]], ['SLEEP', 14, 14, 0, 'TAVERN', [[12, 15]]],
  // barracks (door x24, z12, faces north): inside via (24,14)
  ['SLEEP', 21, 16, 0, 'BARRACKS', [[24, 14]]], ['SLEEP', 24, 17, 0, 'BARRACKS', [[24, 14]]],
  ['SLEEP', 27, 16, 0, 'BARRACKS', [[24, 14]]],
  // mayor's manor (door x-15, z-34.5): inside via (-15,-37)
  ['SIT', -15, -40, 0, 'MAYOR', [[-15, -37]]], ['SLEEP', -18, -40, 0, 'MAYOR', [[-15, -37]]],
  // courthouse (door x-24, z-17.5): inside via (-24,-20)
  ['SIT', -24, -23, 0, 'COURT', [[-24, -20]]], ['SLEEP', -27, -23, 0, 'COURT', [[-24, -20]]],
  // prison cell — the inmate is placed inside; no door transit needed
  ['SIT', 24, 24, 0, 'PRISON']
]

/** Build the shared town waynet: a connected street graph + freepoints. */
export const buildDreamisWaynet = (): Waynet => {
  const net = new Waynet()
  for (const [name, [x, z]] of Object.entries(WP)) net.addWaypoint(name, x, z)
  // main street spine (harbour → upper gate)
  const spine = ['DOCK', 'GATE_S', 'MARKET', 'CROSS_T', 'FORGE_JCT', 'ART', 'CROSS_A', 'PLAZA', 'HIGH', 'GATE_N']
  for (let i = 0; i < spine.length - 1; i++) net.connect(spine[i]!, spine[i + 1]!)
  // district spurs off the spine
  const spurs: Array<[string, string]> = [
    ['MARKET', 'TRADER'], ['MARKET', 'TAVERN'], ['MARKET', 'STALL_W'], ['MARKET', 'STALL_E'],
    ['MARKET', 'BARRACKS'], ['MARKET', 'YARD'],
    ['FORGE_JCT', 'SMITHY'], ['ART', 'ARMOURY'], ['CROSS_A', 'ALCHEMY'],
    ['PLAZA', 'COURT'], ['PLAZA', 'FINEGOODS'], ['PLAZA', 'FOUNTAIN'],
    ['HIGH', 'MAYOR'], ['HIGH', 'ESTATE_W'], ['HIGH', 'ESTATE_E'],
    ['ART', 'FIELD'], ['ART', 'MINE']
  ]
  for (const [a, b] of spurs) net.connect(a, b)
  let fpN = 0
  for (const [prefix, x, z, yaw, wp, via] of FREEPOINTS) net.addFreepoint(`FP_${prefix}_${fpN++}`, prefix, x, z, yaw, wp, via)
  return net
}

// ── daily-routine archetypes (Gothic TA_ style: activity blocks by hour) ──
const r = (fromH: number, toH: number, stateId: string, wp: string, fpPrefix: string): RoutineEntry =>
  ({ fromH, toH, stateId, wp, fpPrefix })
const WORK = 'ZS_Cook' // work anim (forge/craft)
const STAND = 'ZS_Smalltalk' // stand at post/counter (idle anim)
const SIT = 'ZS_SitAround'
const SLEEP = 'ZS_Sleep'

/** Shopkeeper/artisan: open the shop, break for meals + lodge at the inn
 *  (they enter buildings by the door — sleeping is at the tavern inn). */
const shopRoutine = (shopWp: string, workState: string, workFp: string, homeWp = 'TAVERN'): RoutineEntry[] => [
  r(8, 12, workState, shopWp, workFp),
  r(12, 13, SIT, 'TAVERN', 'EAT'),
  r(13, 19, workState, shopWp, workFp),
  r(19, 22, SIT, 'TAVERN', 'EAT'),
  r(22, 8, SLEEP, homeWp, 'SLEEP')
]
/** Gate guard: hold the post around the clock, one staggered meal break. */
const guardRoutine = (gateWp: string, mealFrom: number): RoutineEntry[] => [
  r(0, mealFrom, STAND, gateWp, 'GUARD'),
  r(mealFrom, mealFrom + 1, SIT, 'TAVERN', 'EAT'),
  r(mealFrom + 1, 24, STAND, gateWp, 'GUARD')
]
/** Recruit: drill in the barracks yard, meals + sleep in the barracks. */
const recruitRoutine = (): RoutineEntry[] => [
  r(6, 12, STAND, 'YARD', 'STAND'),
  r(12, 13, SIT, 'TAVERN', 'EAT'),
  r(13, 19, STAND, 'YARD', 'STAND'),
  r(19, 22, SIT, 'TAVERN', 'EAT'),
  r(22, 6, SLEEP, 'BARRACKS', 'SLEEP')
]
/** Commoner: work a day spot, drift to the market, drink, lodge at the inn. */
const citizenRoutine = (dayWp: string): RoutineEntry[] => [
  r(7, 13, STAND, dayWp, 'STAND'),
  r(13, 14, SIT, 'TAVERN', 'EAT'),
  r(14, 20, STAND, 'MARKET', 'STAND'),
  r(20, 23, SIT, 'TAVERN', 'EAT'),
  r(23, 7, SLEEP, 'TAVERN', 'SLEEP')
]
/** Noble/official: hold court/office, dine, take the evening air, sleep home. */
const nobleRoutine = (seatWp: string, seatFp: string, homeWp: string): RoutineEntry[] => [
  r(8, 13, SIT, seatWp, seatFp),
  r(13, 14, SIT, 'TAVERN', 'EAT'),
  r(14, 19, SIT, seatWp, seatFp),
  r(19, 22, SIT, 'FOUNTAIN', 'SIT'),
  r(22, 8, SLEEP, homeWp, 'SLEEP')
]
/** Field/mine labourer: work the site all day, sleep on-site (fallback idle). */
const labourRoutine = (siteWp: string, workFp: string): RoutineEntry[] => [
  r(6, 20, WORK, siteWp, workFp),
  r(20, 6, SLEEP, siteWp, 'SLEEP')
]

// town interior extents (wall runs just outside these)
const X0 = -38
const X1 = 38
const ZS = 26 // south wall (Harbour Gate)
const ZN = -46 // north wall (Upper Gate)
const WALL_H = 5

const flat = (color: number): THREE.MeshBasicMaterial => new THREE.MeshBasicMaterial({ color })

export const buildDreamisWorld = (): DreamisWorld => {
  const group = new THREE.Group()
  const colliders: Aabb[] = []
  const billboards: THREE.Mesh[] = []
  const props = new Map<string, THREE.Object3D>()
  const npcSpots: NpcSpot[] = []
  const labels: BuildingLabel[] = []
  const doors: BuildingDoor[] = []
  const containers: Array<{ id: string; x: number; z: number; kind: 'crate' | 'barrel' }> = []
  const gates: DreamisWorld['gates'] = []
  const rnd = makeRng(4242)

  // sky dome + stars + sun/moon (driven by the clock via setSkyTime)
  buildNightSky(group)

  // ── ground: sea to the south, land for the town, paved main street ──
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(220, 120), tiledMaterial('water', 14, 8))
  sea.rotation.x = -Math.PI / 2
  sea.position.set(0, -0.05, 70)
  group.add(sea)
  const waterTexture = (sea.material as THREE.MeshBasicMaterial).map

  // ONE ground plane (a second coplanar dirt plane z-fought with this one);
  // paving sits clearly above it, cross streets clearly above the main street,
  // so nothing shares a height and there is no z-fighting.
  const land = new THREE.Mesh(new THREE.PlaneGeometry(260, 260), tiledMaterial('floor-dirt', 52, 52))
  land.rotation.x = -Math.PI / 2
  land.position.set(0, 0, -30)
  group.add(land)
  // main street (paving) up the middle + a cross street per district. Every
  // ground plane gets its OWN height so no two are coplanar (coplanar planes
  // z-fight into flickering streaks); all stay near 0 so NPC feet aren't clipped
  const paveMain = new THREE.Mesh(new THREE.PlaneGeometry(6, ZS - ZN), tiledMaterial('floor-paving', 3, 36))
  paveMain.rotation.x = -Math.PI / 2
  paveMain.position.set(0, 0.03, (ZS + ZN) / 2)
  group.add(paveMain)
  for (const cz of [16, -2, -22]) {
    const cross = new THREE.Mesh(new THREE.PlaneGeometry(X1 - X0 - 6, 5), tiledMaterial('floor-paving', 14, 3))
    cross.rotation.x = -Math.PI / 2
    cross.position.set(0, 0.04, cz)
    group.add(cross)
  }

  // ── town wall + battlements ──
  const wallMat = tiledMaterial('wall-stone', 4, 2)
  const merlon = flat(0x6b6b73)
  const wallRun = (x0: number, z0: number, x1: number, z1: number): void => {
    const cx = (x0 + x1) / 2
    const cz = (z0 + z1) / 2
    const len = Math.hypot(x1 - x0, z1 - z0)
    const horiz = Math.abs(x1 - x0) > Math.abs(z1 - z0)
    const sx = horiz ? len : 1.4
    const sz = horiz ? 1.4 : len
    box(group, colliders, cx, WALL_H / 2, cz, sx, WALL_H, sz, wallMat)
    // battlement merlons along the top
    const n = Math.floor(len / 2)
    for (let i = 0; i <= n; i++) {
      const t = i / n
      const mx = x0 + (x1 - x0) * t
      const mz = z0 + (z1 - z0) * t
      box(group, null, mx, WALL_H + 0.4, mz, horiz ? 0.9 : 1.6, 0.8, horiz ? 1.6 : 0.9, merlon)
    }
  }
  const GATE_W = 5
  // south wall (harbour) with a central gate gap
  wallRun(X0, ZS, -GATE_W / 2, ZS)
  wallRun(GATE_W / 2, ZS, X1, ZS)
  // north wall (upper) with a central gate gap
  wallRun(X0, ZN, -GATE_W / 2, ZN)
  wallRun(GATE_W / 2, ZN, X1, ZN)
  // east + west walls (solid)
  wallRun(X0, ZS, X0, ZN)
  wallRun(X1, ZS, X1, ZN)

  // ── gate towers + a closable DOUBLE fortress gate ──
  const buildGate = (id: string, gz: number, facing: number): void => {
    for (const sx of [-1, 1]) {
      const tx = sx * (GATE_W / 2 + 1.8)
      box(group, colliders, tx, 3.4, gz, 3.4, 6.8, 3.4, wallMat)
      box(group, null, tx, 7, gz, 3.8, 0.6, 3.8, merlon)
      for (let a = 0; a < 4; a++) box(group, null, tx + (a % 2 ? 1.4 : -1.4), 7.6, gz + (a < 2 ? 1.4 : -1.4), 0.8, 0.9, 0.8, merlon)
    }
    box(group, null, 0, 6.2, gz, GATE_W + 1.2, 1.4, 1.6, wallMat) // lintel
    const gateMat = flat(0x5a3e20)
    const bandMat = flat(0x2c2824)
    const halfW = GATE_W / 2
    // fold the leaves toward the town side so an open gate stands against the
    // towers (foldZ = the town-ward z direction from the gateway)
    const foldZ = facing > 0 ? -1 : 1
    const leaves: Array<{ pivot: THREE.Object3D; openRot: number; openAabb: Aabb }> = []
    for (const s of [-1, 1]) { // s = -1 left leaf, +1 right leaf
      const hingeX = s * halfW
      const pivot = new THREE.Group()
      pivot.position.set(hingeX, 0, gz)
      const cx = -s * (halfW / 2) // plank reaches from the hinge to the centre
      box(pivot, null, cx, 2.6, 0, halfW, 5.2, 0.32, gateMat)
      for (const by of [1, 2.6, 4.2]) box(pivot, null, cx, by, 0.05, halfW + 0.1, 0.3, 0.42, bandMat)
      box(pivot, null, cx, 2.6, 0.05, 0.32, 5, 0.42, bandMat)
      group.add(pivot)
      // swing ~103° so each leaf folds back against its own tower
      const openRot = -s * foldZ * 1.8
      // where the swung-open leaf stands: thin slab along z beside the tower
      const openAabb: Aabb = {
        x0: hingeX - 0.7, x1: hingeX + 0.7,
        z0: gz + (foldZ < 0 ? -2.7 : -0.3),
        z1: gz + (foldZ < 0 ? 0.3 : 2.7)
      }
      leaves.push({ pivot, openRot, openAabb })
    }
    const centerAabb: Aabb = { x0: -GATE_W / 2 - 0.3, z0: gz - 0.4, x1: GATE_W / 2 + 0.3, z1: gz + 0.4 }
    colliders.push(centerAabb) // starts shut; the scene opens it
    gates.push({ id, x: 0, z: gz, leaves, centerAabb })
  }
  buildGate('harbour', ZS, 1)
  buildGate('upper', ZN, -1)

  // ── a simple building helper ──
  // per-building palettes so the town isn't stamped from one mould
  const WALL_TINT_WOOD = [0xffffff, 0xe6d2b8, 0xcaa07a, 0xd8b48c, 0xb89a76, 0xd0c0a4]
  const WALL_TINT_STONE = [0xffffff, 0xd6d6da, 0xc2c2c8, 0xdcd8d0, 0xc8bfb0]
  const ROOF_COLORS = [0x8a3a2a, 0x6e4a2a, 0x566a44, 0x7a4636, 0x4a4a54, 0x9a5a30, 0x6a5038]
  const glassMat = flat(0x243447)
  const trimMat = flat(0x4a3320)
  const frameMat = flat(0x4a3320)
  // shared materials used by non-building props (tavern, ships, signposts…)
  const roofMat = flat(0x6e2f24)
  const woodMat = tiledMaterial('wall-planks', 2, 2)
  const stoneMat = tiledMaterial('wall-stone', 2, 2)
  const tinted = (tex: string, rw: number, rh: number, c: number): THREE.Material => {
    const m = (tiledMaterial(tex, rw, rh) as THREE.MeshBasicMaterial).clone()
    m.color.setHex(c)
    return m
  }

  // A HOLLOW, enterable, individually-styled house: four walls (street side
  // split around a doorway), interior floor, framed windows, an openable
  // door, and a clean gabled roof with filled gable ends.
  const building = (
    cx: number, cz: number, w: number, d: number, h: number,
    label: string, opts: { stone?: boolean; door?: number } = {}
  ): void => {
    const rng = makeRng(Math.round((cx + 500) * 71 + (cz + 500) * 131 + w * 7))
    const pick = <T,>(a: T[]): T => a[Math.floor(rng() * a.length)]!
    const stone = opts.stone ?? false
    const mat = tinted(stone ? 'wall-stone' : 'wall-planks', 2, 2, pick(stone ? WALL_TINT_STONE : WALL_TINT_WOOD))
    const roofMat = flat(pick(ROOF_COLORS))
    const t = 0.3
    const dir = opts.door ?? 1
    const doorW = 1.6
    const backZ = cz - dir * (d / 2)
    const frontZ = cz + dir * (d / 2)
    // walls
    box(group, colliders, cx, h / 2, backZ, w, h, t, mat)
    box(group, colliders, cx - w / 2, h / 2, cz, t, h, d, mat)
    box(group, colliders, cx + w / 2, h / 2, cz, t, h, d, mat)
    const segW = (w - doorW) / 2
    box(group, colliders, cx - (doorW / 2 + segW / 2), h / 2, frontZ, segW, h, t, mat)
    box(group, colliders, cx + (doorW / 2 + segW / 2), h / 2, frontZ, segW, h, t, mat)
    box(group, null, cx, h - 0.5, frontZ, doorW, 1, t, mat) // door lintel
    // optional half-timber accents on wood houses (corner posts + a mid rail)
    if (!stone && rng() < 0.55) {
      const beam = flat(0x3a2a1a)
      for (const bx of [-w / 2 + 0.1, w / 2 - 0.1]) box(group, null, cx + bx, h / 2, frontZ + dir * 0.08, 0.2, h, 0.1, beam)
      box(group, null, cx, h * 0.6, frontZ + dir * 0.08, w, 0.18, 0.1, beam)
    }
    // interior floor
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(w - 2 * t, d - 2 * t),
      tiledMaterial(stone ? 'floor-paving' : 'floor-wood', Math.round(w / 2), Math.round(d / 2))
    )
    floor.rotation.x = -Math.PI / 2
    floor.position.set(cx, 0.05, cz)
    group.add(floor)

    // ── framed windows (glass pane + wood-slab frame + sill) ──
    const wy = h * 0.52
    const addWindow = (x: number, y: number, z: number, axis: 'x' | 'z'): void => {
      const ww = 0.85
      const g = new THREE.Mesh(new THREE.PlaneGeometry(ww, ww), glassMat)
      g.position.set(x, y, z)
      if (axis === 'x') g.rotation.y = Math.PI / 2
      group.add(g)
      const half = ww / 2 + 0.09
      // frame + mullions: for a z-wall the slabs run in x; for an x-wall in z
      const bar = (ox: number, oy: number, oz: number, sx: number, sy: number, sz: number): void => {
        box(group, null, x + ox, y + oy, z + oz, sx, sy, sz, trimMat)
      }
      if (axis === 'z') {
        bar(0, half, 0, ww + 0.3, 0.16, 0.16); bar(0, -half, 0, ww + 0.3, 0.18, 0.22) // top / sill
        bar(-half, 0, 0, 0.16, ww + 0.3, 0.16); bar(half, 0, 0, 0.16, ww + 0.3, 0.16) // jambs
        bar(0, 0, 0.02, 0.08, ww, 0.05); bar(0, 0, 0.02, ww, 0.08, 0.05) // cross mullion
      } else {
        bar(0, half, 0, 0.16, 0.16, ww + 0.3); bar(0, -half, 0, 0.22, 0.18, ww + 0.3)
        bar(0, 0, -half, 0.16, ww + 0.3, 0.16); bar(0, 0, half, 0.16, ww + 0.3, 0.16)
        bar(0.02, 0, 0, 0.05, ww, 0.08); bar(0.02, 0, 0, 0.05, 0.08, ww)
      }
    }
    // one or two windows per long side + one flanking the door, all set on the
    // OUTER wall face so they read from the street
    const sideCount = w > 9 ? 2 : 1
    for (const sgn of [-1, 1]) {
      for (let i = 0; i < sideCount; i++) {
        const off = sideCount === 1 ? 0 : (i === 0 ? -d / 5 : d / 5)
        addWindow(cx + sgn * (w / 2 + t / 2 + 0.02), wy, cz + off, 'x')
      }
    }
    addWindow(cx + (dir > 0 ? -1 : 1) * (doorW / 2 + segW / 2), wy, frontZ + dir * (t / 2 + 0.02), 'z')

    // ── clean gabled roof: a single triangular prism (ridge along X). The
    // prism's end caps ARE the gables, so nothing floats or overlaps. ──
    const roofH = 1.4
    const eave = 0.35
    const run = d / 2 + eave
    const roofShape = new THREE.Shape()
    roofShape.moveTo(-run, 0); roofShape.lineTo(run, 0); roofShape.lineTo(0, roofH); roofShape.closePath()
    const roofGeo = new THREE.ExtrudeGeometry(roofShape, { depth: w + 2 * eave, bevelEnabled: false })
    roofGeo.translate(0, 0, -(w + 2 * eave) / 2)
    roofGeo.rotateY(Math.PI / 2)
    const roof = new THREE.Mesh(roofGeo, roofMat)
    roof.position.set(cx, h, cz)
    group.add(roof)
    box(group, null, cx, h + roofH, cz, w + 2 * eave + 0.06, 0.14, 0.2, flat(0x3a2a22)) // ridge cap

    // ── openable door (starts closed; interact swings it open) ──
    const fz = frontZ + dir * 0.07
    for (const jx of [-(doorW / 2 + 0.12), doorW / 2 + 0.12]) box(group, null, cx + jx, 1.1, fz, 0.16, 2.3, 0.2, frameMat)
    box(group, null, cx, 2.3, fz, doorW + 0.5, 0.2, 0.2, frameMat)
    box(group, null, cx, 0.06, fz, doorW + 0.2, 0.12, 0.34, flat(0x5a5a62)) // stone step
    const hinge = new THREE.Group()
    hinge.position.set(cx - (doorW / 2 - 0.05), 0, fz)
    const leaf = new THREE.Group()
    box(leaf, null, (doorW - 0.1) / 2, 1.03, 0, doorW - 0.1, 2.05, 0.08, flat(0x5a3e20))
    for (const by of [0.5, 1.55]) box(leaf, null, (doorW - 0.1) / 2, by, 0.05, doorW - 0.2, 0.14, 0.05, flat(0x3a2718)) // planks
    hinge.add(leaf)
    group.add(hinge)
    // closed-door collider across the doorway gap (starts present = shut);
    // the scene removes it while the door is open
    const aabb: Aabb = { x0: cx - 0.85, z0: frontZ - 0.22, x1: cx + 0.85, z1: frontZ + 0.22 }
    colliders.push(aabb)
    doors.push({ id: `door-${doors.length}`, x: cx, z: frontZ + dir * 0.5, hinge, dir, label, aabb })
    labels.push({ x: cx, z: frontZ + dir * 0.02, text: label })
  }

  // ══ TRADING DISTRICT (near the Harbour Gate, z ~ 10..24) ══
  // market stalls flanking the street
  for (const [sx, sz] of [[-8, 14], [8, 14], [-8, 20], [8, 20]] as const) {
    box(group, colliders, sx, 0.5, sz, 2.6, 1.0, 1.4, tiledMaterial('crate-a')) // counter
    // canopy
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.2, 2.0), flat(sx < 0 ? 0xb2452f : 0x2f6bb2))
    canopy.position.set(sx, 2.2, sz)
    group.add(canopy)
    for (const px of [-1.3, 1.3]) box(group, null, sx + px, 1.1, sz, 0.14, 2.2, 0.14, woodMat)
  }
  // the Barracks (stone) with an attached prison — trading district, east side
  building(24, 16, 12, 8, 4, 'Barracks', { stone: true, door: -1 })
  building(24, 24, 8, 5, 3.2, 'Prison', { stone: true, door: -1 })
  // prison cell bars (fence-metal) + recruit yard fence
  for (let i = 0; i < 3; i++) box(group, null, 21 + i * 2, 1.5, 21.4, 0.1, 3, 1.4, tiledMaterial('fence-metal'))
  // west side: general merchant's shop
  building(-24, 16, 10, 7, 3.6, 'Trader')

  // ── shopfront counters + a tavern (layout polish) ──
  // a serving counter in the doorway (NOT a collider, so the keeper isn't
  // pushed off it and the doorway stays passable)
  const counter = (cx: number, cz: number): void => {
    box(group, null, cx, 0.55, cz, 2.4, 1.1, 0.8, tiledMaterial('wall-planks'))
    box(group, null, cx, 1.12, cz, 2.6, 0.12, 1.0, flat(0x8a6a3c)) // worn top
  }
  // stalls sit to ONE SIDE of the shop door (not blocking the entrance) with
  // the keeper behind them facing the street
  counter(-27, 20.4) // Trader (door at x-24 stays clear)
  counter(25, 4.9) // Armoury (door at x22)
  counter(-25, -9.6) // Alchemist (door at x-22)
  counter(27, -17.1) // Fine Goods (door at x24)
  // The Anchor — tavern/inn; tables + beds are non-colliders so diners/sleepers
  // settle at them instead of being shoved away
  building(12, 13, 9, 8, 4.2, 'Tavern')
  for (const [tx, tz] of [[10, 12.5], [14, 12.5]] as const) {
    box(group, null, tx, 0.5, tz, 1.3, 0.9, 1.3, woodMat) // table
    for (const [bx, bz] of [[0, -1], [0, 1]] as const) box(group, null, tx + bx, 0.28, tz + bz, 1.1, 0.28, 0.4, woodMat) // benches
  }
  // hanging tavern sign
  box(group, null, 8.4, 2.6, 12, 0.1, 0.9, 1.3, flat(0x8a2f24))

  npcSpots.push(
    { id: 'guard-harbour-1', kind: 'guard', x: -3.7, z: 22.4, name: 'Gate Guard', routine: guardRoutine('GATE_S', 12) },
    { id: 'guard-harbour-2', kind: 'guard', x: 3.7, z: 22.4, name: 'Gate Guard', routine: guardRoutine('GATE_S', 19) },
    { id: 'merchant-trader', kind: 'merchant', x: -22, z: 19.5, name: 'Bartok', merchant: 'edgar', dialogue: 'town-merchant', routine: shopRoutine('TRADER', STAND, 'STAND') },
    { id: 'stall-fishwife', kind: 'citizen', x: -8, z: 15.4, name: 'Fishwife', dialogue: 'town-citizen', routine: shopRoutine('STALL_W', STAND, 'STAND', 'TAVERN') },
    { id: 'recruit-1', kind: 'recruit', x: 17, z: 20, name: 'Recruit', routine: recruitRoutine() },
    { id: 'recruit-2', kind: 'recruit', x: 19, z: 20, name: 'Recruit', routine: recruitRoutine() },
    { id: 'prisoner-1', kind: 'prisoner', x: 22, z: 22.5, name: 'Prisoner', routine: [r(0, 24, SIT, 'PRISON', 'SIT')] },
    { id: 'citizen-t1', kind: 'citizen', x: 0, z: 34, name: 'Dockhand', dialogue: 'town-citizen', routine: citizenRoutine('DOCK') }
  )

  // ══ ARTISANS DISTRICT (mid-town, z ~ -8..8) ══
  building(-22, 0, 11, 8, 4, 'Smithy')
  building(22, 0, 11, 8, 4, 'Armoury')
  building(-22, -14, 10, 7, 3.8, 'Alchemist')
  // forge glow + anvil outside the smithy
  const forge = box(group, colliders, -16, 0.6, 2, 1.4, 1.2, 1.4, flat(0x2a2a30))
  void forge
  const forgeGlow = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.2), flat(0xff7a2a))
  forgeGlow.position.set(-16, 1.0, 2.75)
  group.add(forgeGlow)
  box(group, colliders, -16, 0.5, 3.6, 0.9, 1.0, 0.6, flat(0x3a3d46)) // anvil
  npcSpots.push(
    { id: 'smith', kind: 'artisan', x: -16, z: 3.6, name: 'Smith Gorlan', dialogue: 'town-smith', merchant: 'edgar', routine: shopRoutine('SMITHY', WORK, 'SMITH') },
    { id: 'armorer', kind: 'artisan', x: 20, z: 3.6, name: 'Armourer', dialogue: 'town-citizen', merchant: 'edgar', routine: shopRoutine('ARMOURY', STAND, 'STAND') },
    { id: 'alchemist', kind: 'artisan', x: -19, z: -9.6, name: 'Alchemist Vera', dialogue: 'town-citizen', merchant: 'edgar', routine: shopRoutine('ALCHEMY', STAND, 'STAND') },
    { id: 'citizen-a1', kind: 'citizen', x: 4, z: -4, name: 'Townswoman', dialogue: 'town-citizen', routine: citizenRoutine('ART') },
    { id: 'citizen-a2', kind: 'citizen', x: -4, z: -6, name: 'Porter', routine: citizenRoutine('ART') }
  )

  // ══ HIGH DISTRICT (upper town, z ~ -40..-12) ══
  building(-24, -22, 12, 9, 5, 'Courthouse', { stone: true })
  // manor moved off the central corridor so the upper gate is not walled off
  building(-15, -39, 13, 9, 6, 'Mayor Manor', { stone: true })
  building(24, -22, 11, 8, 4.6, 'Fine Goods', { stone: true })
  building(-30, -32, 9, 7, 4.2, 'Estate', { stone: true })
  building(22, -34, 9, 7, 4.2, 'Estate', { stone: true })
  // a small fountain in the high plaza
  const basin = box(group, colliders, 0, 0.4, -24, 3.2, 0.8, 3.2, stoneMat)
  void basin
  const waterTop = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6), tiledMaterial('water', 2, 2))
  waterTop.rotation.x = -Math.PI / 2
  waterTop.position.set(0, 0.82, -24)
  group.add(waterTop)
  // ── dungeon portal (east of the plaza) + its warden ──
  const dungeonPortal = { x: 14, z: -22 }
  const pframe = flat(0x4a4038)
  box(group, colliders, dungeonPortal.x - 1.3, 2, dungeonPortal.z, 0.5, 4, 0.6, pframe)
  box(group, colliders, dungeonPortal.x + 1.3, 2, dungeonPortal.z, 0.5, 4, 0.6, pframe)
  box(group, null, dungeonPortal.x, 4, dungeonPortal.z, 3.1, 0.6, 0.6, pframe)
  const pveil = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 3.4), flat(0x3aa0ff))
  pveil.position.set(dungeonPortal.x, 1.9, dungeonPortal.z)
  pveil.renderOrder = 2
  group.add(pveil)
  billboards.push(pveil)
  npcSpots.push(
    { id: 'dungeon-guide', kind: 'noble', x: dungeonPortal.x - 3.5, z: dungeonPortal.z + 1.5, name: 'Warden Ksenia', dialogue: 'dungeon-guide' },
    { id: 'guard-upper-1', kind: 'guard', x: -3.7, z: -40.4, name: 'Gate Guard', routine: guardRoutine('GATE_N', 13) },
    { id: 'guard-upper-2', kind: 'guard', x: 3.7, z: -40.4, name: 'Gate Guard', routine: guardRoutine('GATE_N', 20) },
    { id: 'judge', kind: 'noble', x: -24, z: -20, name: 'Judge Halvard', dialogue: 'town-noble', routine: nobleRoutine('COURT', 'SIT', 'COURT') },
    { id: 'mayor', kind: 'noble', x: -15, z: -35, name: 'Mayor Aldric', dialogue: 'town-mayor', routine: nobleRoutine('MAYOR', 'SIT', 'MAYOR') },
    { id: 'fine-trader', kind: 'merchant', x: 24, z: -18, name: 'Isolde', merchant: 'edgar', dialogue: 'town-merchant', routine: shopRoutine('FINEGOODS', STAND, 'STAND') },
    { id: 'noble-1', kind: 'noble', x: 3, z: -22, name: 'Noblewoman', dialogue: 'town-noble', routine: nobleRoutine('FOUNTAIN', 'SIT', 'TAVERN') },
    { id: 'guard-patrol', kind: 'guard', x: 0, z: -20, name: 'Town Guard', routine: [r(0, 12, STAND, 'MARKET', 'STAND'), r(12, 13, SIT, 'TAVERN', 'EAT'), r(13, 24, STAND, 'PLAZA', 'SIT')] },
    { id: 'farmer', kind: 'citizen', x: 46, z: -6, name: 'Farmhand', routine: labourRoutine('FIELD', 'RAKE') },
    { id: 'miner', kind: 'citizen', x: -46, z: -4, name: 'Miner', routine: labourRoutine('MINE', 'PICK') }
  )

  // ── harbour: docks + ships south of the harbour gate ──
  const dockMat = tiledMaterial('floor-wood', 3, 3)
  const dock = new THREE.Mesh(new THREE.PlaneGeometry(8, 18), dockMat)
  dock.rotation.x = -Math.PI / 2
  dock.position.set(0, 0.07, 38)
  group.add(dock)
  // causeway bridging the dock to the Harbour Gate so the town is enterable
  const causeway = new THREE.Mesh(new THREE.PlaneGeometry(6, 9), tiledMaterial('floor-paving', 3, 4))
  causeway.rotation.x = -Math.PI / 2
  causeway.position.set(0, 0.05, 28)
  group.add(causeway)
  for (const dx of [-10, 10]) {
    const pier = new THREE.Mesh(new THREE.PlaneGeometry(3, 14), dockMat)
    pier.rotation.x = -Math.PI / 2
    pier.position.set(dx, 0.06, 40)
    group.add(pier)
  }
  // a couple of moored ships (hull + mast + sail)
  for (const [sx, sz] of [[-12, 44], [12, 46]] as const) {
    box(group, colliders, sx, 0.7, sz, 4, 1.4, 9, flat(0x5a3a1c)) // hull
    box(group, null, sx, 0.9, sz, 3, 0.9, 8, flat(0x6e4a24)) // deck
    box(group, null, sx, 4, sz, 0.3, 6, 0.3, woodMat) // mast
    const sail = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 4), flat(0xe8e0cc))
    sail.position.set(sx, 4, sz)
    group.add(sail)
  }
  // spawn on the main dock, facing the harbour gate (north)
  const spawn = { x: 0, z: 42, yaw: 0 }

  // ── street props: lanterns, barrels, crates, a few trees ──
  const barrel = tiledMaterial('crate-b')
  for (let i = 0; i < 18; i++) {
    const px = X0 + 3 + rnd() * (X1 - X0 - 6)
    const pz = ZN + 3 + rnd() * (ZS - ZN - 6)
    if (Math.abs(px) < 3.5) continue // keep the street clear
    const r = rnd()
    if (r < 0.45) box(group, colliders, px, 0.45, pz, 0.8, 0.9, 0.8, barrel)
    else if (r < 0.7) box(group, colliders, px, 0.35, pz, 1.0, 0.7, 0.7, tiledMaterial('crate-a'))
    else crossSprite(group, 'pine', px, pz, 2.2, 3.2, rnd() * Math.PI)
  }
  // lantern posts along the main street (solid — you bump into them)
  for (let z = ZS - 4; z > ZN; z -= 8) {
    for (const sx of [-3.4, 3.4]) {
      box(group, colliders, sx, 1.4, z, 0.24, 2.8, 0.24, woodMat)
      const lamp = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.6), flat(0xffd27a))
      lamp.position.set(sx, 2.9, z)
      group.add(lamp)
      billboards.push(lamp)
    }
  }

  // ── lootable crate/barrel containers scattered about the districts ──
  const barrelBand = flat(0x3a2a1a)
  const addContainer = (kind: 'crate' | 'barrel', x: number, z: number): void => {
    const id = `loot-${kind}-${containers.length}`
    if (kind === 'crate') {
      box(group, colliders, x, 0.45, z, 0.9, 0.9, 0.9, tiledMaterial(containers.length % 2 ? 'crate-a' : 'crate-b'))
      box(group, null, x, 0.9, z, 0.94, 0.06, 0.94, flat(0x6a4a28)) // lid rim
    } else {
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.44, 1.0, 12), tiledMaterial('wall-planks', 1, 1))
      barrel.position.set(x, 0.5, z)
      group.add(barrel)
      for (const by of [0.22, 0.78]) {
        const band = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.09, 12), barrelBand)
        band.position.set(x, by, z)
        group.add(band)
      }
      colliders.push({ x0: x - 0.44, z0: z - 0.44, x1: x + 0.44, z1: z + 0.44 })
    }
    containers.push({ id, x, z, kind })
  }
  for (const [kind, x, z] of [
    ['barrel', -20, 12], ['crate', 26, 18], ['barrel', 27, 19], ['crate', -26, 13],
    ['barrel', -18, 6], ['crate', 18, -6], ['barrel', -20, -12], ['crate', 3, -30],
    ['barrel', 26, -20], ['crate', -8, -26], ['barrel', 6, 32], ['crate', -6, 30],
    ['barrel', 20, 22], ['crate', -26, -20]
  ] as const) addContainer(kind, x, z)

  // ── surrounding forest + roads out of the town ──
  // dirt roads: north to the mountains, east to farmland, west to the mines
  const roadMat = tiledMaterial('floor-dirt', 4, 20)
  const road = (x: number, z: number, w: number, len: number, horiz: boolean): void => {
    const r = new THREE.Mesh(new THREE.PlaneGeometry(horiz ? len : w, horiz ? w : len), roadMat)
    r.rotation.x = -Math.PI / 2
    r.position.set(x, 0.02, z)
    group.add(r)
  }
  road(0, ZN - 24, 5, 40, false) // north road to the mountains
  road(X1 + 22, -8, 5, 40, true) // east road to the farms
  road(X0 - 22, -8, 5, 40, true) // west road to the mines
  // signposts marking the roads
  const signpost = (x: number, z: number): void => {
    box(group, colliders, x, 1.2, z, 0.16, 2.4, 0.16, woodMat)
    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.4, 0.1), roofMat)
    arm.position.set(x + 0.6, 2.1, z)
    group.add(arm)
  }
  signpost(3, ZN - 4)
  signpost(X1 + 3, -6)
  signpost(X0 - 3, -6)
  // farmland patches to the east (tilled rows + a barn)
  for (let i = 0; i < 4; i++) {
    const fp = new THREE.Mesh(new THREE.PlaneGeometry(8, 4), tiledMaterial('floor-dirt', 4, 2))
    fp.rotation.x = -Math.PI / 2
    fp.position.set(X1 + 30 + (i % 2) * 10, 0.015, -20 + Math.floor(i / 2) * 8)
    group.add(fp)
  }
  // barn (east farmland)
  box(group, colliders, X1 + 34, 2, -6, 8, 4, 6, woodMat)
  box(group, null, X1 + 34, 4.6, -6, 8.6, 1.2, 6.6, roofMat)
  // mine head to the west (stone frame + a dark adit)
  box(group, colliders, X0 - 34, 2.2, -6, 6, 4.4, 5, stoneMat)
  box(group, null, X0 - 34, 1.4, -3.2, 2.4, 2.8, 0.4, flat(0x14100c)) // mine mouth
  // mountains foothill blocks to the north
  for (let i = 0; i < 6; i++) {
    box(group, colliders, -30 + i * 12, 3 + rnd() * 4, ZN - 40 - rnd() * 10, 8 + rnd() * 6, 8 + rnd() * 6, 8, flat(0x4a4640))
  }

  // forest ring: pines + oaks around the town perimeter (kept off the roads)
  for (let i = 0; i < 140; i++) {
    const ang = (i / 140) * Math.PI * 2
    const rad = 52 + rnd() * 30
    const px = Math.cos(ang) * rad
    const pz = Math.sin(ang) * rad * 0.85 - 10
    // skip near the three roads + the harbour front
    if (Math.abs(px) < 5 && pz < ZN) continue
    if (Math.abs(pz + 8) < 5 && Math.abs(px) > X1) continue
    if (pz > 24) continue // leave the harbour clear
    const oak = rnd() < 0.35
    crossSprite(group, oak ? 'tree-oak' : 'pine', px, pz, oak ? 3 : 2.4, oak ? 4 : 3.6, rnd() * Math.PI)
  }

  return {
    group,
    colliders,
    billboards,
    shardSpots: [],
    npcPos: new THREE.Vector3(0, 0, 0),
    waterTexture: waterTexture ?? null,
    // roam the whole map (town + forest + roads + farm + mine + mountains),
    // not just the walled town — the gates lead somewhere now
    bounds: { x0: -92, z0: -104, x1: 92, z1: 72 },
    props,
    npcSpots,
    gates,
    labels,
    spawn,
    waynet: buildDreamisWaynet(),
    doors,
    containers,
    dungeonPortal
  }
}

// (bounds are set generously below so the player can walk OUT of both gates and
//  roam the forest, roads, farmland and mine — not be fenced into the town)
