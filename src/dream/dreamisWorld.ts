import * as THREE from 'three'
import { tiledMaterial } from './textures'
import { box, crossSprite, makeRng, buildNightSky, type DreamWorld, type Aabb } from './worldKit'
import { buildFire } from './fireMesh'
import { buildPortal } from './portalMesh'
import { groundShadow, lightPool } from './decals'
import { buildChest3D } from './chestMesh'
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
  /** Guild membership. Drawing a weapon near an NPC of a DIFFERENT guild than
   *  the (guild-less) player provokes the town-arms escalation. Defaults are
   *  assigned by kind in the scene; prisoners stay guild-less (never react). */
  guild?: string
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
  containers: Array<{ id: string; x: number; z: number; kind: 'crate' | 'barrel' | 'wardrobe' }>
  /** Cooking stoves — interactable spots that open the cooking craft panel. */
  stoves: Array<{ id: string; x: number; z: number }>
  /** Craft stations (forge/anvil/grindstone/alchemy/cauldron) — the scene
   *  registers each as an interactable that opens the craft panel for its kind. */
  stations: Array<{ id: string; kind: 'forge' | 'anvil' | 'grindstone' | 'alchemy' | 'cauldron'; x: number; z: number; nameKey: string }>
  /** Beds — interactable spots to pass time; `owner` NPC grumbles if it's theirs. */
  beds: Array<{ id: string; x: number; z: number; owner: string }>
  /** Forageable plants in the outskirts (scene spawns pickupable sprites). */
  forage: Array<{ kind: 'mushroomBrown' | 'mushroomRed' | 'mushroomCave' | 'herb'; x: number; z: number }>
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
  // shopkeepers stand at the FRONT of their counter, clear of the solid box
  // (each is nudged ~0.6 m off the counter face so the sprite never clips it)
  ['STAND', -27, 19.4, Math.PI, 'TRADER'], ['STAND', 25, 3.9, Math.PI, 'ARMOURY'],
  ['STAND', -25, -10.6, Math.PI, 'ALCHEMY'], ['STAND', 27, -18.1, Math.PI, 'FINEGOODS'],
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
  const containers: Array<{ id: string; x: number; z: number; kind: 'crate' | 'barrel' | 'wardrobe' }> = []
  const stoves: Array<{ id: string; x: number; z: number }> = []
  const stations: DreamisWorld['stations'] = []
  const beds: DreamisWorld['beds'] = []
  const forage: DreamisWorld['forage'] = []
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
  const paveMain = new THREE.Mesh(new THREE.PlaneGeometry(6, ZS - ZN), tiledMaterial('cobble', 4, 44))
  paveMain.rotation.x = -Math.PI / 2
  paveMain.position.set(0, 0.03, (ZS + ZN) / 2)
  group.add(paveMain)
  for (const cz of [16, -2, -22]) {
    const cross = new THREE.Mesh(new THREE.PlaneGeometry(X1 - X0 - 6, 5), tiledMaterial('cobble', 18, 4))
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
  // subtle plaster tints for the Khorinis-style fachwerk (half-timber) houses
  const WALL_TINT_WOOD = [0xffffff, 0xf2ead6, 0xe6dcc2, 0xf4ecdc, 0xe0d4ba, 0xece0c8]
  const WALL_TINT_STONE = [0xffffff, 0xd6d6da, 0xc2c2c8, 0xdcd8d0, 0xc8bfb0]
  // weathering tints for the shingle roofs (some redder, some greyed by age)
  const ROOF_COLORS = [0xffffff, 0xd8c8bc, 0xe0c8b8, 0xc8b0a4, 0xf0e0d0, 0xbcaa9e]
  // double-sided so the pane reads from either side of the wall (single-sided
  // panes were culled on walls whose outer face pointed away from the camera)
  const glassMat = new THREE.MeshBasicMaterial({ color: 0x243447, side: THREE.DoubleSide })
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
  // every building's footprint, so scattered props never spawn inside a house
  const buildingRects: Array<{ x: number; z: number; w: number; d: number }> = []
  const inBuilding = (x: number, z: number, margin = 0.8): boolean =>
    buildingRects.some((b) => Math.abs(x - b.x) < b.w / 2 + margin && Math.abs(z - b.z) < b.d / 2 + margin)
  const building = (
    cx: number, cz: number, w: number, d: number, h: number,
    label: string, opts: { stone?: boolean; door?: number } = {}
  ): void => {
    buildingRects.push({ x: cx, z: cz, w, d })
    // a cobbled apron grounds the house and blends the dirt street into its base
    const apron = new THREE.Mesh(
      new THREE.PlaneGeometry(w + 1.5, d + 1.5),
      tiledMaterial('cobble', Math.max(2, Math.round((w + 1.5) / 1.5)), Math.max(2, Math.round((d + 1.5) / 1.5)))
    )
    apron.rotation.x = -Math.PI / 2
    apron.position.set(cx, 0.02, cz)
    group.add(apron)
    const rng = makeRng(Math.round((cx + 500) * 71 + (cz + 500) * 131 + w * 7))
    const pick = <T,>(a: T[]): T => a[Math.floor(rng() * a.length)]!
    const stone = opts.stone ?? false
    // wood houses wear FACHWERK (half-timber plaster + beams); stone stays stone
    const mat = stone
      ? tinted('wall-stone', 2, 2, pick(WALL_TINT_STONE))
      : tinted('fachwerk', 2, 2, pick(WALL_TINT_WOOD))
    const roofMat = tinted('roof-shingle', 0.5, 0.5, pick(ROOF_COLORS)) // real shingles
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
    // ── base plinth: a paler dressed-stone foundation course, slightly proud, so
    //    the walls sit on a visible base instead of springing from bare dirt ──
    const pH = 0.45, pO = 0.11
    const plinthMat = tinted('wall-stone', 3, 1, 0xa6a29a)
    box(group, null, cx, pH / 2, backZ, w + 2 * pO, pH, t + 2 * pO, plinthMat)
    for (const sx of [-1, 1]) box(group, null, cx + sx * w / 2, pH / 2, cz, t + 2 * pO, pH, d + 2 * pO, plinthMat)
    for (const sx of [-1, 1]) box(group, null, cx + sx * (doorW / 2 + segW / 2), pH / 2, frontZ, segW + pO, pH, t + 2 * pO, plinthMat)
    // ── corner quoins (stone houses) / timber corner posts (wood houses) up the
    //    four edges — a big, cheap architectural read ──
    const quoinMat = stone ? tinted('wall-stone', 1, 3, 0xb6b2a8) : flat(0x33240f)
    const qs = stone ? 0.36 : 0.26
    for (const ex of [-1, 1]) for (const ez of [-1, 1]) {
      box(group, null, cx + ex * (w / 2), h / 2 + pH / 2, cz + ez * (d / 2), qs, h - pH, qs, quoinMat)
    }
    // interior floor
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(w - 2 * t, d - 2 * t),
      tiledMaterial(stone ? 'floor-paving' : 'floor-wood', Math.round(w / 2), Math.round(d / 2))
    )
    floor.rotation.x = -Math.PI / 2
    floor.position.set(cx, 0.05, cz)
    group.add(floor)
    // interior ceiling at the wall-top so you don't see the roof underside from
    // inside; wood houses get a couple of exposed beams for character
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(w - 2 * t, d - 2 * t), flat(stone ? 0x33302a : 0x4a3826))
    ceil.rotation.x = Math.PI / 2
    ceil.position.set(cx, h - 0.06, cz)
    group.add(ceil)
    if (!stone) for (let i = 1; i <= 3; i++) box(group, null, cx, h - 0.16, cz - (d - 2 * t) / 2 + (i * (d - 2 * t)) / 4, w - 2 * t, 0.14, 0.16, flat(0x3a2a1a))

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
      // open wooden shutters flanking the window — depth + character
      const shW = ww * 0.5, shH = ww + 0.24, shutter = flat(0x5a3e20)
      const plank = (px: number, py: number, pz: number, sx: number, sy: number, sz: number): void => box(group, null, px, py, pz, sx, sy, sz, shutter)
      if (axis === 'z') { for (const s of [-1, 1]) plank(x + s * (half + shW / 2), y, z, shW, shH, 0.05) }
      else { for (const s of [-1, 1]) plank(x, y, z + s * (half + shW / 2), 0.05, shH, shW) }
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
    for (const sz of [-1, 1]) box(group, null, cx, h + 0.03, cz + sz * run, w + 0.12, 0.2, 0.12, flat(0x3a2a22)) // eave fascia
    // a brick chimney poking through one roof slope (every hearth needs one)
    const chx = cx + w * 0.3, chz = cz + d * 0.18
    box(group, null, chx, h + 1.15, chz, 0.66, 2.4, 0.66, tiledMaterial('wall-stone', 1, 1))
    box(group, null, chx, h + 2.4, chz, 0.82, 0.2, 0.82, flat(0x241f1a)) // capstone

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
  // (market stalls are placed near the end, once every building footprint is
  //  known, so a stall can never be dropped inside a house)

  // A proper barred prison cell inside the Prison shell (interior x20.3..27.7,
  // z21.8..26.2, door in the south wall). The west half is a cell of floor-to-
  // ceiling iron bars with an ajar gate; a straw pallet, bucket, wall manacles
  // and a corridor torch dress it. Replaces the old floating fence panels.
  const buildPrisonCell = (): void => {
    const iron = flat(0x2a2c30), ironL = flat(0x40444a)
    const straw = flat(0xb89a48), strawD = flat(0x8a7130)
    const barX = 23, barTop = 2.9, zLo = 22.0, zHi = 26.0, gateLo = 23.5, gateHi = 24.7
    for (let bz = zLo; bz <= zHi + 0.001; bz += 0.28) {
      if (bz > gateLo - 0.05 && bz < gateHi + 0.05) continue // gate gap
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, barTop, 6), iron)
      bar.position.set(barX, barTop / 2, bz); group.add(bar)
    }
    box(group, null, barX, barTop - 0.02, (zLo + zHi) / 2, 0.11, 0.11, zHi - zLo, ironL) // top rail
    box(group, null, barX, 0.12, (zLo + zHi) / 2, 0.11, 0.11, zHi - zLo, ironL) // bottom rail
    colliders.push({ x0: barX - 0.08, z0: zLo, x1: barX + 0.08, z1: gateLo })
    colliders.push({ x0: barX - 0.08, z0: gateHi, x1: barX + 0.08, z1: zHi })
    // the barred cell door, hinged at the gate's north edge and swung ajar
    const gate = new THREE.Group()
    gate.position.set(barX, 0, gateHi)
    for (let i = 0; i <= 4; i++) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, barTop, 6), iron); b.position.set(0, barTop / 2, -i * 0.28); gate.add(b) }
    box(gate, null, 0, barTop - 0.05, -0.56, 0.09, 0.09, 1.2, ironL)
    box(gate, null, 0, 0.3, -0.56, 0.09, 0.09, 1.2, ironL)
    gate.rotation.y = -0.6 // swung open into the cell
    group.add(gate)
    // prisoner's straw pallet + bucket + a bowl in the cell (west of the bars)
    box(group, null, 21.2, 0.13, 24.7, 1.7, 0.26, 0.95, straw)
    box(group, null, 21.2, 0.28, 24.7, 1.5, 0.08, 0.75, strawD)
    const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.42, 8), flat(0x3a2a1a)); bucket.position.set(21.4, 0.21, 22.6); group.add(bucket)
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.1, 0.09, 8), flat(0x6a5030)); bowl.position.set(22.3, 0.06, 23.0); group.add(bowl)
    // rusted manacles chained to the west wall
    for (const mz of [23.4, 25.4]) { box(group, null, 20.5, 1.4, mz, 0.12, 0.12, 0.12, ironL); for (let k = 0; k < 3; k++) box(group, null, 20.7 + k * 0.12, 1.4 - k * 0.1, mz, 0.05, 0.14, 0.05, iron) }
    // a corridor wall-torch for light
    box(group, null, 27.3, 2.0, 23.6, 0.1, 0.55, 0.1, flat(0x1c1712))
    const f = buildFire(group, 27.3, 23.6, 0.32); f.position.y = 2.2
  }

  // the Barracks (stone) with an attached prison — trading district, east side
  building(24, 16, 12, 8, 4, 'Barracks', { stone: true, door: -1 })
  building(24, 24, 8, 5, 3.2, 'Prison', { stone: true, door: -1 })
  buildPrisonCell()
  // west side: general merchant's shop
  building(-24, 16, 10, 7, 3.6, 'Trader')

  // (the old street-side serving counters were removed — the shops now have
  //  furnished interiors and the market stalls cover the open-air trading)
  // The Anchor — tavern/inn; tables + beds are non-colliders so diners/sleepers
  // settle at them instead of being shoved away
  building(12, 13, 9, 8, 4.2, 'Tavern')
  for (const [tx, tz] of [[10, 12.5], [14, 12.5]] as const) {
    box(group, colliders, tx, 0.5, tz, 1.3, 0.9, 1.3, woodMat) // table (solid)
    for (const [bx, bz] of [[0, -1], [0, 1]] as const) box(group, colliders, tx + bx, 0.28, tz + bz, 1.1, 0.28, 0.4, woodMat) // benches (solid)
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
    // the barracks officer takes the fine for raising arms in town
    { id: 'barracks-officer', kind: 'guard', x: 24, z: 13.2, name: 'Barracks Officer' },
    { id: 'prisoner-1', kind: 'prisoner', x: 22, z: 22.5, name: 'Prisoner', routine: [r(0, 24, SIT, 'PRISON', 'SIT')] },
    { id: 'citizen-t1', kind: 'citizen', x: 0, z: 34, name: 'Dockhand', dialogue: 'town-citizen', routine: citizenRoutine('DOCK') }
  )

  // ══ ARTISANS DISTRICT (mid-town, z ~ -8..8) ══
  building(-22, 0, 11, 8, 4, 'Smithy')
  building(22, 0, 11, 8, 4, 'Armoury')
  // moved north (was z−14) so its back wall no longer fuses into the Courthouse
  building(-22, -11, 10, 7, 3.8, 'Alchemist')
  // a proper firebrick forge hearth with glowing coals + an iron anvil outside
  // the smithy (P2: replaced the flat-grey placeholder blocks with textured,
  // animated geometry; sits east so it clears the smithy's east wall)
  box(group, colliders, -15.4, 0.5, 2, 1.4, 1.0, 1.4, tiledMaterial('brick-firebox', 1.4, 1.0)) // hearth
  box(group, null, -15.4, 1.02, 2, 1.24, 0.1, 1.24, tiledMaterial('iron-forge', 1, 1)) // iron rim
  box(group, null, -15.4, 1.05, 2, 0.96, 0.12, 0.96, flat(0x160f09)) // coal bed
  const forgeFire = buildFire(group, -15.4, 2, 0.45); forgeFire.position.y = 1.06 // glowing coals
  box(group, colliders, -16, 0.3, 3.6, 0.46, 0.6, 0.46, tiledMaterial('wood-dark', 1, 1)) // anvil stump
  box(group, colliders, -16, 0.74, 3.6, 0.72, 0.22, 0.34, tiledMaterial('iron-forge', 1, 1)) // anvil face
  box(group, null, -15.5, 0.75, 3.6, 0.32, 0.16, 0.26, tiledMaterial('iron-forge', 1, 1)) // anvil horn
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

  // ══ INTERIOR FURNISHINGS (textured, detailed — all solid colliders) ══
  // real wood/linen/iron textures so furniture stops reading as flat blocks
  const furnMid = tiledMaterial('furniture-wood', 1, 1) // primary oak surface
  const furnDark = tiledMaterial('wood-dark', 1, 1) // stained frames/legs/beams
  const shelfWood = tiledMaterial('wood-dark', 1, 1)
  const linenMat = tiledMaterial('linen', 1, 1) // bedding/upholstery
  const ironMat = tiledMaterial('iron-forge', 1, 1) // anvils, tools, fittings
  const firebrickMat = tiledMaterial('brick-firebox', 1, 1) // forge/oven hearths
  const clothRedMat = tiledMaterial('cloth-red', 1, 1) // banners, cushions
  // worn leather book spines (Gothic 2 palette: browns, reds, mage-blue, tan)
  const bookMats = [0x6a3a1e, 0x7a4a24, 0x8a2f24, 0x5a1f18, 0x2a2420, 0xa8823a, 0x2f4a7a, 0x2f5a34, 0x7a6a2a].map(flat)
  const goldTrim = flat(0xcaa23a)
  const addTable = (x: number, z: number, w = 1.5, d = 0.9): void => {
    box(group, colliders, x, 0.68, z, w, 0.12, d, furnMid) // plank top
    box(group, null, x, 0.6, z, w - 0.06, 0.06, d - 0.06, furnDark) // apron under the top
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(group, null, x + sx * (w / 2 - 0.14), 0.3, z + sz * (d / 2 - 0.14), 0.12, 0.6, 0.12, furnDark) // turned legs
  }
  const addChair = (x: number, z: number, face: 'n' | 's' | 'e' | 'w'): void => {
    for (const lx of [-0.17, 0.17]) for (const lz of [-0.17, 0.17]) box(group, null, x + lx, 0.2, z + lz, 0.07, 0.4, 0.07, furnDark) // four legs
    box(group, colliders, x, 0.45, z, 0.46, 0.08, 0.46, furnMid) // seat
    const vert = face === 'e' || face === 'w'
    const bx = face === 'e' ? -0.2 : face === 'w' ? 0.2 : 0
    const bz = face === 's' ? -0.2 : face === 'n' ? 0.2 : 0
    box(group, null, x + bx, 0.86, z + bz, vert ? 0.07 : 0.46, 0.82, vert ? 0.46 : 0.07, furnDark) // back frame (up from a back leg)
    box(group, null, x + bx * 0.85, 0.74, z + bz * 0.85, vert ? 0.05 : 0.38, 0.42, vert ? 0.38 : 0.05, furnMid) // back panel
  }
  const addBed = (id: string, owner: string, x: number, z: number, axis: 'x' | 'z', head: -1 | 1): void => {
    const w = axis === 'x' ? 2.0 : 1.1
    const d = axis === 'x' ? 1.1 : 2.0
    box(group, colliders, x, 0.24, z, w, 0.3, d, furnDark) // frame rails
    // four corner posts, taller at the head end (a headboard board between them)
    const hx = axis === 'x' ? head * (w / 2 - 0.06) : 0
    const hz = axis === 'z' ? head * (d / 2 - 0.06) : 0
    for (const ex of [-1, 1]) for (const ez of [-1, 1]) {
      const px = x + ex * (w / 2 - 0.06), pz = z + ez * (d / 2 - 0.06)
      const atHead = axis === 'x' ? Math.sign(px - x) === head : Math.sign(pz - z) === head
      box(group, null, px, atHead ? 0.55 : 0.34, pz, 0.13, atHead ? 1.1 : 0.68, 0.13, furnDark)
    }
    box(group, null, x + hx, 0.78, z + hz, axis === 'x' ? 0.1 : w - 0.1, 0.5, axis === 'x' ? d - 0.1 : 0.1, furnMid) // headboard panel
    box(group, null, x, 0.46, z, w - 0.14, 0.18, d - 0.14, linenMat) // mattress
    box(group, null, x, 0.56, z, w - 0.2, 0.1, d - 0.2, clothRedMat) // folded blanket / quilt
    if (axis === 'x') box(group, null, x + head * (w / 2 - 0.34), 0.6, z, 0.44, 0.14, d - 0.3, linenMat)
    else box(group, null, x, 0.6, z + head * (d / 2 - 0.34), w - 0.3, 0.14, 0.44, linenMat) // pillow at head
    beds.push({ id, x, z, owner })
  }
  // A detailed Gothic-2-style bookcase: dark timber frame (back, sides, cornice,
  // plinth), four shelves crammed with worn leather books of varied height/
  // width — some upright, some leaning, the odd flat stack — plus a candle atop.
  // `axis` is the long face direction; the open side faces +x (z-axis) / +z
  // (x-axis), i.e. into the room (all town shelves stand on a west/… wall).
  const addBookshelf = (x: number, z: number, axis: 'x' | 'z', len = 1.8): void => {
    const alongZ = axis === 'z'
    const H = 2.15
    const D = 0.44 // shelf depth (into the wall)
    const cw = alongZ ? D : len
    const cd = alongZ ? len : D
    // whole-case footprint collider
    colliders.push({ x0: x - cw / 2, z0: z - cd / 2, x1: x + cw / 2, z1: z + cd / 2 })
    const board = (cx: number, cy: number, cz: number, sx: number, sy: number, sz: number, m: THREE.Material): void => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), m)
      b.position.set(cx, cy, cz)
      group.add(b)
    }
    const outSign = 1 // room side (+x for z-axis, +z for x-axis)
    const backX = alongZ ? x - outSign * (D / 2 - 0.03) : x
    const backZ = alongZ ? z : z - outSign * (D / 2 - 0.03)
    board(backX, H / 2, backZ, alongZ ? 0.06 : len, H, alongZ ? len : 0.06, shelfWood) // back panel
    // side panels
    for (const e of [-1, 1]) {
      const sx = alongZ ? x : x + e * len / 2
      const sz = alongZ ? z + e * len / 2 : z
      board(sx, H / 2, sz, alongZ ? D : 0.06, H, alongZ ? 0.06 : D, furnDark)
    }
    board(x, H - 0.06, z, cw + 0.12, 0.14, cd + 0.12, furnDark) // cornice (overhang)
    board(x, 0.08, z, cw, 0.16, cd, furnDark) // plinth
    const shelfY = [0.22, 0.72, 1.24, 1.76]
    for (const sy of shelfY) board(x, sy, z, alongZ ? D - 0.05 : len - 0.08, 0.05, alongZ ? len - 0.08 : D - 0.05, shelfWood)
    // books on each shelf level (a book row sits on top of its shelf board)
    const outPos = (alongZ ? x : z) + outSign * (D / 2 - 0.17)
    for (let s = 0; s < 4; s++) {
      const baseY = shelfY[s]! + 0.025
      let p = -len / 2 + 0.1
      while (p < len / 2 - 0.14) {
        if (rnd() < 0.12) { p += 0.05 + rnd() * 0.08; continue } // a gap
        if (rnd() < 0.14) { // a flat stack of 2–3 tomes lying down
          const th = 0.06 + rnd() * 0.04
          const bw = 0.24 + rnd() * 0.12
          const stack = 1 + Math.floor(rnd() * 3)
          for (let k = 0; k < stack; k++) {
            const along = (alongZ ? z : x) + p + bw / 2
            const g = new THREE.BoxGeometry(alongZ ? 0.3 : bw, th, alongZ ? bw : 0.3)
            const m = new THREE.Mesh(g, bookMats[Math.floor(rnd() * bookMats.length)]!)
            if (alongZ) m.position.set(outPos, baseY + th / 2 + k * th, along)
            else m.position.set(along, baseY + th / 2 + k * th, outPos)
            group.add(m)
          }
          p += bw + 0.02
          continue
        }
        // an upright book (clamped to fit under the next shelf / cornice)
        const bw = 0.05 + rnd() * 0.09 // spine thickness
        if (p + bw > len / 2 - 0.1) break
        const ceilY = (s < 3 ? shelfY[s + 1]! - 0.04 : H - 0.16)
        const bh = Math.min(0.34 + rnd() * 0.14, ceilY - baseY)
        const along = (alongZ ? z : x) + p + bw / 2
        const g = new THREE.BoxGeometry(alongZ ? 0.3 : bw, bh, alongZ ? bw : 0.3)
        const m = new THREE.Mesh(g, bookMats[Math.floor(rnd() * bookMats.length)]!)
        if (alongZ) m.position.set(outPos, baseY + bh / 2, along)
        else m.position.set(along, baseY + bh / 2, outPos)
        if (rnd() < 0.16) { const lean = (rnd() - 0.5) * 0.34; if (alongZ) m.rotation.x = lean; else m.rotation.z = lean } // leaning tome
        group.add(m)
        p += bw + 0.004
      }
    }
    // a gilt band along the cornice for a touch of finery
    board(x, H - 0.02, z, cw + 0.13, 0.03, cd + 0.13, goldTrim)
  }
  const addStove = (id: string, x: number, z: number, front: -1 | 1): void => {
    box(group, colliders, x, 0.5, z, 1.1, 1.0, 0.9, stoneMat) // masonry body
    box(group, null, x, 1.02, z, 1.2, 0.09, 1.0, flat(0x2a2a2e)) // iron cooktop
    box(group, colliders, x, 1.9, z - front * 0.4, 0.42, 1.8, 0.34, stoneMat) // chimney at the back
    box(group, null, x, 0.4, z + front * 0.46, 0.6, 0.34, 0.05, flat(0x140c08)) // firebox mouth
    const f = buildFire(group, x, z, 0.34); f.position.y = 1.02 // a small flame on the cooktop
    stoves.push({ id, x, z: z + front * 0.75 }) // stand in front to cook
  }
  // ── extra furnishings for the working houses ──
  const bandMat = ironMat // iron barrel hoops
  const addBarrel = (x: number, z: number): void => {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.38, 0.9, 10), woodMat); b.position.set(x, 0.45, z); group.add(b)
    for (const by of [0.2, 0.7]) { const band = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.07, 10), bandMat); band.position.set(x, by, z); group.add(band) }
    colliders.push({ x0: x - 0.4, z0: z - 0.4, x1: x + 0.4, z1: z + 0.4 })
  }
  const addCrateProp = (x: number, z: number, s = 0.9): void => {
    box(group, colliders, x, s / 2, z, s, s, s, tiledMaterial('crate-a'))
    box(group, null, x, s + 0.03, z, s + 0.04, 0.06, s + 0.04, flat(0x6a4a28))
  }
  const addWeaponRack = (x: number, z: number, axis: 'x' | 'z', len = 1.8): void => {
    const alongZ = axis === 'z'
    box(group, colliders, x, 1.05, z, alongZ ? 0.18 : len, 2.1, alongZ ? len : 0.18, furnDark) // back board
    box(group, null, x + (alongZ ? 0.14 : 0), 1.7, z + (alongZ ? 0 : 0.14), alongZ ? 0.1 : len, 0.08, alongZ ? len : 0.1, furnMid) // upper rail
    const n = Math.max(2, Math.floor(len / 0.4))
    for (let i = 0; i < n; i++) {
      const off = -len / 2 + 0.28 + i * (len / n)
      const wx = alongZ ? x + 0.2 : x + off, wz = alongZ ? z + off : z + 0.2
      const lean = (i % 2 ? 1 : -1) * 0.05
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.5, 0.05), flat(0xbcc2cc)); blade.position.set(wx, 0.95, wz); blade.rotation.z = alongZ ? 0 : lean; blade.rotation.x = alongZ ? lean : 0; group.add(blade)
      const hilt = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.08), flat(0x7a5a2a)); hilt.position.set(wx, 0.28, wz); group.add(hilt)
    }
  }
  const addArmorStand = (x: number, z: number): void => {
    box(group, null, x, 0.2, z, 0.5, 0.1, 0.5, furnDark) // base
    box(group, null, x, 0.75, z, 0.09, 1.2, 0.09, furnDark) // pole
    box(group, colliders, x, 1.3, z, 0.66, 0.55, 0.34, flat(0x8a8e98)) // cuirass
    box(group, null, x, 1.05, z, 0.5, 0.12, 0.28, flat(0x9aa0a8)) // belt line
    box(group, null, x, 1.72, z, 0.3, 0.3, 0.3, flat(0x9aa0a8)) // helm
  }
  const addPotionShelf = (x: number, z: number, axis: 'x' | 'z', len = 1.8): void => {
    const alongZ = axis === 'z'
    const cw = alongZ ? 0.42 : len, cd = alongZ ? len : 0.42
    colliders.push({ x0: x - cw / 2, z0: z - cd / 2, x1: x + cw / 2, z1: z + cd / 2 })
    box(group, null, x - (alongZ ? 0.18 : 0), 1.05, z - (alongZ ? 0 : 0.18), alongZ ? 0.06 : len, 2.1, alongZ ? len : 0.06, shelfWood) // back
    for (const sy of [0.5, 1.05, 1.6]) {
      box(group, null, x, sy, z, alongZ ? 0.36 : len - 0.05, 0.05, alongZ ? len - 0.05 : 0.36, shelfWood)
      const n = Math.floor(len / 0.24)
      for (let i = 0; i < n; i++) {
        const off = -len / 2 + 0.14 + i * 0.24
        const fx = alongZ ? x + 0.12 : x + off, fz = alongZ ? z + off : z + 0.12
        const fl = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.2, 6), bookMats[(i * 2 + Math.round(sy)) % bookMats.length]!); fl.position.set(fx, sy + 0.13, fz); group.add(fl)
      }
    }
  }
  // ── interactable craft stations (register into world.stations) ──
  const addForge = (id: string, x: number, z: number, front: -1 | 1 = 1): void => {
    box(group, colliders, x, 0.5, z, 1.5, 1.0, 1.2, firebrickMat) // firebrick hearth
    box(group, null, x, 1.02, z, 1.26, 0.12, 0.98, ironMat) // iron rim
    box(group, null, x, 1.05, z, 1.0, 0.14, 0.8, flat(0x160f09)) // coal bed
    const f = buildFire(group, x, z, 0.5); f.position.y = 1.06 // glowing coals
    box(group, colliders, x, 2.35, z - front * 0.5, 0.78, 2.7, 0.5, firebrickMat) // flue hood
    box(group, null, x, 1.75, z - front * 0.5, 0.94, 0.1, 0.56, ironMat) // hood lip
    box(group, null, x + 0.95, 0.85, z, 0.3, 0.42, 0.52, furnDark) // bellows
    box(group, null, x + 0.95, 1.06, z, 0.16, 0.06, 0.4, ironMat) // bellows nozzle
    stations.push({ id, kind: 'forge', x, z: z + front * 0.95, nameKey: 'dream.craft.forge' })
  }
  const addAnvil = (id: string, x: number, z: number): void => {
    box(group, null, x, 0.3, z, 0.46, 0.6, 0.46, furnDark) // oak stump
    box(group, colliders, x, 0.74, z, 0.72, 0.22, 0.34, ironMat) // anvil face
    box(group, null, x - 0.5, 0.75, z, 0.34, 0.16, 0.26, ironMat) // horn
    box(group, null, x + 0.22, 0.94, z, 0.1, 0.28, 0.1, ironMat) // an upright hammer
    box(group, null, x + 0.22, 1.08, z, 0.22, 0.1, 0.12, furnDark)
    stations.push({ id, kind: 'anvil', x, z: z + 0.7, nameKey: 'dream.craft.anvil' })
  }
  const addGrindstone = (id: string, x: number, z: number): void => {
    box(group, colliders, x, 0.42, z, 1.1, 0.44, 0.42, furnDark) // water trough / frame
    for (const ex of [-0.48, 0.48]) box(group, null, x + ex, 0.2, z, 0.12, 0.4, 0.12, furnDark) // legs
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.13, 18), stoneMat)
    wheel.position.set(x, 0.9, z); wheel.rotation.x = Math.PI / 2; group.add(wheel)
    box(group, null, x, 0.9, z, 0.94, 0.06, 0.06, ironMat) // axle
    box(group, null, x + 0.5, 0.74, z + 0.16, 0.08, 0.32, 0.08, furnDark) // crank
    stations.push({ id, kind: 'grindstone', x, z: z + 0.6, nameKey: 'dream.craft.grindstone' })
  }
  const addAlchemyTable = (id: string, x: number, z: number): void => {
    box(group, colliders, x, 0.68, z, 1.7, 0.12, 0.85, furnMid) // bench top
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(group, null, x + sx * 0.76, 0.34, z + sz * 0.34, 0.1, 0.68, 0.1, furnDark)
    // a distillation set: a green flask over a burner + a glass retort + phials
    const flask = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), flat(0x5fae7a)); flask.position.set(x - 0.45, 0.97, z); group.add(flask)
    box(group, null, x - 0.45, 0.8, z, 0.05, 0.14, 0.05, flat(0xaee0ff)) // glass neck
    const f = buildFire(group, x - 0.45, z, 0.1); f.position.y = 0.72 // burner
    const retort = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), flat(0xaee0ff)); retort.position.set(x + 0.3, 0.9, z + 0.05); group.add(retort)
    for (const [bx, c] of [[0.1, 0x8a2f24], [0.55, 0x2f4a7a], [0.35, 0x3d7a3c]] as const) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.2, 6), flat(c)); b.position.set(x + bx, 0.86, z + 0.3); group.add(b) }
    stations.push({ id, kind: 'alchemy', x, z: z + 0.72, nameKey: 'dream.craft.alchemy' })
  }
  const addOven = (id: string, x: number, z: number, front: -1 | 1 = 1): void => {
    box(group, colliders, x, 0.65, z, 1.3, 1.3, 1.0, firebrickMat) // brick oven body
    box(group, null, x, 1.36, z, 1.42, 0.14, 1.12, ironMat) // iron top plate
    box(group, colliders, x, 2.2, z - front * 0.35, 0.5, 1.6, 0.42, firebrickMat) // chimney
    box(group, null, x, 0.6, z + front * 0.51, 0.72, 0.6, 0.05, flat(0x140c08)) // arched mouth recess
    const f = buildFire(group, x, z + front * 0.4, 0.28); f.position.y = 0.52 // fire in the mouth
    box(group, null, x, 0.95, z + front * 0.51, 0.5, 0.06, 0.05, ironMat) // grate bar
    stations.push({ id, kind: 'cauldron', x, z: z + front * 0.85, nameKey: 'dream.craft.cauldron' })
  }
  // A proper wardrobe/cupboard: textured carcass, cornice + plinth, feet, two
  // recessed panel doors with iron handles (no more flat brown box).
  const addWardrobe = (id: string, x: number, z: number, axis: 'x' | 'z'): void => {
    const alongZ = axis === 'z'
    const W = alongZ ? 0.62 : 1.5, D = alongZ ? 1.5 : 0.62
    containers.push({ id, x, z, kind: 'wardrobe' }) // openable — clothes/valuables inside
    box(group, colliders, x, 1.2, z, W, 1.9, D, furnMid) // carcass
    box(group, null, x, 2.2, z, W + 0.16, 0.14, D + 0.16, furnDark) // cornice
    box(group, null, x, 0.16, z, W + 0.06, 0.24, D + 0.06, furnDark) // plinth
    // door detail on BOTH room-facing long sides so whichever faces in looks right
    const faces = alongZ ? [[1, 0], [-1, 0]] : [[0, 1], [0, -1]]
    for (const [fx, fz] of faces) {
      const px = x + fx * (W / 2 + 0.015), pz = z + fz * (D / 2 + 0.015)
      const spanW = alongZ ? 0.06 : D - 0.12, spanD = alongZ ? D - 0.12 : 0.06 // along the door width
      for (const s of [-1, 1]) { // two door panels
        const ox = alongZ ? 0 : s * (D / 4), oz = alongZ ? s * (D / 4) : 0
        box(group, null, px + fx * 0.02, 1.2, pz + fz * 0.02, alongZ ? 0.03 : spanW / 1.2, 1.5, alongZ ? spanD / 1.2 : 0.03, furnDark) // recessed panel
        const hx = px + (alongZ ? 0 : -s * 0.05) + fx * 0.05, hz = pz + (alongZ ? -s * 0.05 : 0) + fz * 0.05
        box(group, null, alongZ ? hx : px + (-s * 0.05), 1.2, alongZ ? pz + (-s * 0.05) : hz, 0.05, 0.16, 0.05, goldTrim) // handle
        void ox; void oz
      }
      box(group, null, px, 1.2, pz, alongZ ? 0.04 : 0.06, 1.7, alongZ ? 0.06 : 0.04, furnDark) // central stile
    }
  }
  const addBarCounter = (x: number, z: number, w: number): void => {
    box(group, colliders, x, 0.55, z, w, 1.1, 0.8, furnMid) // planked front
    box(group, null, x, 0.5, z, w - 0.06, 0.9, 0.06, furnDark) // shadow-line trim
    box(group, null, x, 1.12, z, w + 0.12, 0.12, 0.94, furnDark) // worn oak top
  }
  const addBanner = (x: number, y: number, z: number, axis: 'x' | 'z', color: number): void => {
    const alongZ = axis === 'z'
    box(group, null, x, y, z, alongZ ? 0.06 : 0.9, 1.8, alongZ ? 0.9 : 0.06, flat(color))
    box(group, null, x, y + 1.0, z, alongZ ? 0.08 : 1.0, 0.1, alongZ ? 1.0 : 0.08, goldTrim) // rod
  }
  const addStall = (sx: number, sz: number, tint: number): void => {
    if (inBuilding(sx, sz, 1.9)) return // never drop a stall inside a house
    groundShadow(group, sx, sz, 1.7, 0.42) // ground shadow under the stall
    box(group, colliders, sx, 0.5, sz, 2.6, 1.0, 1.4, tiledMaterial('crate-a')) // counter
    box(group, null, sx, 1.04, sz, 2.7, 0.08, 1.5, flat(0x8a6a3c)) // counter top
    for (const [px, pz] of [[-1.2, -0.55], [1.2, -0.55], [-1.2, 0.55], [1.2, 0.55]] as const) box(group, colliders, sx + px, 1.35, sz + pz, 0.13, 2.7, 0.13, furnDark) // corner posts
    const awnMat = (tiledMaterial('awning', 3, 2) as THREE.MeshBasicMaterial).clone(); awnMat.color.setHex(tint); awnMat.side = THREE.DoubleSide
    const awn = new THREE.Mesh(new THREE.ConeGeometry(1.75, 0.72, 4), awnMat) // a striped pyramid awning
    awn.position.set(sx, 2.72, sz); awn.rotation.y = Math.PI / 4; awn.scale.set(1.16, 1, 0.78)
    group.add(awn)
    // a little scalloped valance hanging off the front eaves
    box(group, null, sx, 2.34, sz + 0.95, 2.9, 0.22, 0.04, awnMat)
    box(group, null, sx, 2.34, sz - 0.95, 2.9, 0.22, 0.04, awnMat)
    // WARES on the counter so it plainly reads as a market stall (not an
    // abstract tinted block): a wicker basket of produce, a small crate, pots
    const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.22, 0.34, 10), tiledMaterial('basket-wicker', 1, 1))
    basket.position.set(sx - 0.85, 1.28, sz); group.add(basket)
    for (const [ox, oz, c] of [[-0.85, 0, 0xb0402c], [-0.72, 0.14, 0xc86a2a], [-0.98, -0.12, 0x8a9a3a]] as const) { const f = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), flat(c)); f.position.set(sx + ox, 1.5, sz + oz); group.add(f) } // fruit/veg
    box(group, colliders, sx + 0.7, 1.32, sz, 0.6, 0.56, 0.6, tiledMaterial('crate-b')) // a crate of goods
    for (const [ox, oz] of [[0.15, 0.3], [0.35, -0.2]] as const) { const jug = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.3, 8), tiledMaterial('ceramic-jug', 1, 1)); jug.position.set(sx + ox, 1.23, sz + oz); group.add(jug) } // pots
  }
  // a carved shop sign on an iron bracket, hung beside a +z-facing shop door
  const iron2 = flat(0x241f1a)
  const hangingSign = (cx: number, fz: number, signTex: string): void => {
    const sx = cx + 1.9, armY = 3.0, outZ = fz + 0.72
    box(group, null, sx, armY, fz + 0.36, 0.08, 0.08, 0.8, iron2) // wall bracket arm
    box(group, null, sx, armY + 0.18, fz + 0.36, 0.5, 0.08, 0.08, iron2) // brace
    for (const dz of [-0.3, 0.3]) box(group, null, sx, armY - 0.28, outZ + dz, 0.05, 0.5, 0.05, iron2) // hangers
    box(group, null, sx, armY - 0.58, outZ, 0.98, 0.66, 0.07, flat(0x2e2012)) // carved dark-oak frame
    // the PAINTED PROFESSION EMBLEM on both faces so it reads from either side
    const emblemMat = (tiledMaterial(signTex, 1, 1) as THREE.MeshBasicMaterial).clone()
    emblemMat.side = THREE.DoubleSide
    for (const s of [1, -1]) {
      const emblem = new THREE.Mesh(new THREE.PlaneGeometry(0.82, 0.54), emblemMat)
      emblem.position.set(sx, armY - 0.57, outZ + s * 0.041)
      if (s < 0) emblem.rotation.y = Math.PI
      group.add(emblem)
    }
  }
  // a wooden hand-cart with spoked wheels + a few wares (market flavour)
  const addCart = (x: number, z: number): void => {
    box(group, colliders, x, 0.62, z, 1.4, 0.42, 2.2, woodMat) // bed
    box(group, null, x, 0.86, z, 1.5, 0.1, 2.3, flat(0x6a4a28)) // rim
    for (const [wx, wz] of [[-0.82, 0.7], [0.82, 0.7], [-0.82, -0.7], [0.82, -0.7]] as const) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.13, 12), flat(0x3a2a1a))
      wheel.position.set(x + wx, 0.42, z + wz); wheel.rotation.z = Math.PI / 2; group.add(wheel)
    }
    for (const s of [-1, 1]) box(group, null, x + s * 0.62, 1.05, z - 1.35, 0.09, 0.09, 0.9, woodMat) // handles
    box(group, colliders, x - 0.3, 1.05, z + 0.4, 0.7, 0.7, 0.7, tiledMaterial('crate-a')) // a crate of wares
  }

  // Barracks (24,16) stone, door faces south (−z): bunks along the back wall,
  // a mess table with benches, a weapons shelf and a cooking stove
  addBed('bed-barracks-1', 'recruit-1', 20, 18.6, 'z', 1); addBed('bed-barracks-2', 'recruit-2', 24, 18.6, 'z', 1); addBed('bed-barracks-3', 'barracks-officer', 28, 18.6, 'z', 1)
  addTable(24, 15.5, 1.8, 0.9)
  addChair(22.4, 15.5, 'e'); addChair(25.6, 15.5, 'w')
  addBookshelf(18.7, 16.5, 'z', 1.8) // weapons/records shelf on the west wall
  addStove('stove-barracks', 28.6, 13.6, -1)

  // Trader house (−24,16) wood, door faces north (+z): a work table, shelves of
  // wares, a bed in the corner and a stove
  addTable(-24, 14.4, 1.6, 0.9)
  addChair(-25.4, 14.4, 'e'); addChair(-22.6, 14.4, 'w')
  addBookshelf(-27.6, 15.5, 'z', 2.0)
  addBed('bed-trader', 'merchant-trader', -21, 13.4, 'x', 1)
  addStove('stove-trader', -20.4, 17.6, 1)

  // Mayor Manor (−15,−39) stone, door faces north (+z): a grand table, chairs,
  // a wall of books, a fine bed and a stove
  addTable(-15, -39, 2.0, 1.0)
  addChair(-16.7, -39, 'e'); addChair(-13.3, -39, 'w'); addChair(-15, -37.6, 's')
  addBookshelf(-19.6, -39, 'z', 2.4)
  addBed('bed-mayor', 'mayor', -11, -41.6, 'x', -1)
  addStove('stove-mayor', -11, -35.6, 1)

  // Smithy (−22,0) — INTERACTABLE forge + anvil + grindstone, workbench, rack
  addForge('st-forge', -25, -2, 1); addAnvil('st-anvil', -23, -1.9); addGrindstone('st-grind', -19.5, -1.9)
  addTable(-17.6, -1.9, 1.1, 0.85); addWeaponRack(-26.6, 1.4, 'z', 2.0)
  addBarrel(-19, 2.6); addCrateProp(-25, 2.6, 0.8)
  // Armoury (22,0) — armour stands, weapon racks, a fitting table
  addArmorStand(18.5, -2); addArmorStand(19.8, -2); addWeaponRack(26.6, 0, 'z', 2.6)
  addTable(24, -2, 1.5, 0.9); addBarrel(18, 2); addCrateProp(25, 2, 0.8)
  // Alchemist (−22,−11) — potion shelves + an INTERACTABLE alchemy bench
  addPotionShelf(-26.3, -11, 'z', 2.4)
  addAlchemyTable('st-alchemy', -22, -12.6)
  addBarrel(-25.5, -8.6)
  // Tavern (12,13) — bar counter, kegs, stools + an INTERACTABLE brick oven
  addBarCounter(12, 16.1, 5); addBarrel(10, 16.4); addBarrel(14, 16.4)
  addChair(10.4, 15.2, 'n'); addChair(13.6, 15.2, 'n')
  addOven('st-oven', 15.5, 15.7, -1)
  // Courthouse (−24,−22) — judge's bench, gavel, spectator pews, guild banners
  addTable(-24, -24.6, 2.6, 1.0); addChair(-24, -25.4, 'n')
  box(group, colliders, -24, 0.35, -20.4, 4.0, 0.5, 0.5, furnMid); box(group, colliders, -24, 0.35, -19.2, 4.0, 0.5, 0.5, furnMid) // two pews
  addBanner(-28.8, 2.6, -23, 'z', 0x8a2f24); addBanner(-19.2, 2.6, -23, 'z', 0x2f4a7a)
  // Fine Goods (24,−22) — display shelves, a counter, wares in crates
  // potion shelf on the WEST wall so its flasks face into the room, not the wall
  addPotionShelf(19.2, -22, 'z', 2.4); addTable(24, -22, 1.6, 0.9)
  addArmorStand(20, -24); addCrateProp(20.5, -20, 0.8); addCrateProp(27, -24, 0.8)
  // the two Estates — furnished noble lodgings
  addBed('bed-estate-w', 'noble-1', -32, -33, 'z', 1); addTable(-29.5, -31, 1.4, 0.9); addChair(-28.4, -31, 'w'); addWardrobe('wardrobe-estate-w', -26.3, -33.5, 'z'); addBookshelf(-26.4, -30.5, 'z', 1.6)
  addBed('bed-estate-e', 'noble-1', 24.4, -35, 'x', -1); addTable(21.5, -33, 1.4, 0.9); addChair(20.4, -33, 'w'); addWardrobe('wardrobe-estate-e', 18.2, -34.5, 'z'); addBookshelf(18.2, -31.6, 'z', 1.6)

  // market stalls flanking the trading-district street (footprints now all
  // known → inBuilding() guarantees none land inside a house)
  for (const [sx, sz, tint] of [[-8, 13, 0x2f6bb2], [-8, 19, 0xb2452f], [8, 19, 0x2f6bb2], [8, 22, 0xb2452f], [-8, 7, 0x3d8a4a], [8, 13, 0xc8a83a]] as const) addStall(sx, sz, tint)

  // carved hanging shop signs (all shop doors face +z) — Khorinis wayfinding
  hangingSign(-24, 19.5, 'sign-trader')
  hangingSign(12, 17, 'sign-tavern')
  hangingSign(-22, 4, 'sign-smithy')
  hangingSign(22, 4, 'sign-armoury')
  hangingSign(-22, -7.5, 'sign-alchemist')
  hangingSign(24, -18, 'sign-finegoods')
  // a couple of hand-carts + a barrel group for market bustle
  addCart(-4, 24); addCart(5, 10)
  for (const [bx, bz] of [[-11, 22], [-11.7, 22.6], [-11, 23.3]] as const) addBarrel(bx, bz)

  // a proper stone fountain in the high plaza: a hollow rimmed basin holding a
  // water pool just below the lip, a tiered central spout, and a coping edge
  {
    const fx = 0, fz = -24, half = 1.9, rim = 0.42
    // four rim walls (hollow → the water sits INSIDE, not on a solid block)
    for (const [ox, oz, sx, sz] of [[0, -half, 2 * half + rim, rim], [0, half, 2 * half + rim, rim], [-half, 0, rim, 2 * half - rim], [half, 0, rim, 2 * half - rim]] as const)
      box(group, colliders, fx + ox, 0.42, fz + oz, sx, 0.84, sz, stoneMat)
    // coping (a lighter capstone lip on the rim)
    for (const [ox, oz, sx, sz] of [[0, -half, 2 * half + rim + 0.1, rim + 0.14], [0, half, 2 * half + rim + 0.1, rim + 0.14], [-half, 0, rim + 0.14, 2 * half], [half, 0, rim + 0.14, 2 * half]] as const)
      box(group, null, fx + ox, 0.86, fz + oz, sx, 0.1, sz, flat(0x9a948a))
    box(group, null, fx, 0.1, fz, 2 * half - rim, 0.2, 2 * half - rim, flat(0x2a2a30)) // dark basin floor
    // pool water, set a little below the rim so it reads as filled
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(2 * half - rim, 2 * half - rim), tiledMaterial('water', 3, 3))
    pool.rotation.x = -Math.PI / 2; pool.position.set(fx, 0.66, fz); group.add(pool)
    // central tiered spout column + an upper bowl with its own little pool
    box(group, colliders, fx, 0.75, fz, 0.6, 1.5, 0.6, stoneMat)
    box(group, null, fx, 1.52, fz, 1.15, 0.16, 1.15, stoneMat)
    box(group, null, fx, 1.62, fz, 1.0, 0.12, 1.0, flat(0x9a948a))
    const bowl = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), tiledMaterial('water', 1, 1))
    bowl.rotation.x = -Math.PI / 2; bowl.position.set(fx, 1.69, fz); group.add(bowl)
    box(group, null, fx, 1.95, fz, 0.28, 0.6, 0.28, stoneMat) // finial spout
    box(group, null, fx, 2.28, fz, 0.16, 0.2, 0.16, flat(0x9a948a))
  }
  // ── dungeon portal (east of the plaza) + its warden ──
  const dungeonPortal = { x: 14, z: -22 }
  buildPortal(group, colliders, dungeonPortal.x, dungeonPortal.z, 0x3aa0ff)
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
  const causeway = new THREE.Mesh(new THREE.PlaneGeometry(6, 9), tiledMaterial('cobble', 4, 7))
  causeway.rotation.x = -Math.PI / 2
  causeway.position.set(0, 0.05, 28)
  group.add(causeway)
  for (const dx of [-10, 10]) {
    const pier = new THREE.Mesh(new THREE.PlaneGeometry(3, 14), dockMat)
    pier.rotation.x = -Math.PI / 2
    pier.position.set(dx, 0.06, 40)
    group.add(pier)
  }
  // a couple of moored cogs — planked hull with a pointed prow, railed deck,
  // a stern cabin, a rigged mast with a square canvas sail, and a cargo barrel
  const hullMat = tiledMaterial('wall-planks', 2, 3)
  const sailMat = new THREE.MeshBasicMaterial({ color: 0xe8e0cc, side: THREE.DoubleSide })
  for (const [sx, sz] of [[-12, 44], [12, 46]] as const) {
    groundShadow(group, sx, sz, 3.2, 0.4) // hull shadow on the water
    box(group, colliders, sx, 0.7, sz, 3.2, 1.3, 7.0, hullMat) // hull
    for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.3, 0.22), hullMat); p.position.set(sx + s * 0.82, 0.72, sz - 4.0); p.rotation.y = s * 0.72; group.add(p) } // prow planks meeting at a point
    box(group, null, sx, 1.1, sz - 4.4, 0.34, 1.0, 0.5, hullMat) // stem post
    box(group, null, sx, 0.85, sz + 3.6, 3.0, 1.15, 0.34, hullMat) // transom (stern)
    box(group, null, sx, 1.3, sz, 2.7, 0.1, 6.4, furnMid) // planked deck
    for (const s of [-1, 1]) box(group, null, sx + s * 1.52, 1.5, sz, 0.14, 0.32, 6.6, furnDark) // gunwale rails
    box(group, colliders, sx, 1.95, sz + 2.5, 2.2, 1.1, 1.5, furnMid) // stern cabin
    box(group, null, sx, 2.6, sz + 2.5, 2.42, 0.2, 1.7, roofMat) // cabin roof
    box(group, colliders, sx, 3.6, sz - 0.6, 0.28, 5.0, 0.28, furnDark) // mast
    box(group, null, sx, 4.9, sz - 0.6, 3.6, 0.16, 0.16, furnDark) // yard (crossbeam)
    const sail = new THREE.Mesh(new THREE.PlaneGeometry(3.5, 2.8), sailMat); sail.position.set(sx, 3.55, sz - 0.55); sail.rotation.y = 0.14; group.add(sail) // square canvas sail
    box(group, null, sx, 4.85, sz - 0.6, 0.2, 0.2, 0.2, flat(0x8a2f24)) // mast-head pennant knob
    const cargo = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.82, 10), hullMat); cargo.position.set(sx - 0.6, 1.72, sz - 1.6); group.add(cargo) // deck cargo barrel
  }
  // spawn on the main dock, facing the harbour gate (north)
  const spawn = { x: 0, z: 42, yaw: 0 }

  // ── street props: lanterns, barrels, crates, a few trees ──
  const barrel = tiledMaterial('crate-b')
  for (let i = 0; i < 18; i++) {
    const px = X0 + 3 + rnd() * (X1 - X0 - 6)
    const pz = ZN + 3 + rnd() * (ZS - ZN - 6)
    if (Math.abs(px) < 3.5) continue // keep the street clear
    if (inBuilding(px, pz)) continue // never spawn a prop inside a house
    const r = rnd()
    if (r < 0.45) box(group, colliders, px, 0.45, pz, 0.8, 0.9, 0.8, barrel)
    else if (r < 0.7) box(group, colliders, px, 0.35, pz, 1.0, 0.7, 0.7, tiledMaterial('crate-a'))
    else crossSprite(group, 'pine', px, pz, 2.2, 3.2, rnd() * Math.PI)
  }
  // wrought-iron street lanterns along the main street (dark oiled post + a
  // caged lantern with a warm glowing flame — no more maroon plank poles)
  const lampIron = flat(0x18140f)
  for (let z = ZS - 4; z > ZN; z -= 8) {
    for (const sx of [-3.4, 3.4]) {
      box(group, colliders, sx, 1.5, z, 0.18, 3.0, 0.18, flat(0x241c14)) // post
      box(group, null, sx, 2.44, z, 0.42, 0.08, 0.42, lampIron) // lantern floor
      for (const [cx, cz] of [[-0.17, -0.17], [0.17, -0.17], [-0.17, 0.17], [0.17, 0.17]] as const) box(group, null, sx + cx, 2.74, z, 0.05, 0.52, 0.05, lampIron) // corner bars
      box(group, null, sx, 3.06, z, 0.5, 0.16, 0.5, lampIron) // peaked cap
      const glow = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.46), flat(0xffd27a)) // warm flame
      glow.position.set(sx, 2.72, z); glow.renderOrder = 2
      group.add(glow); billboards.push(glow)
      lightPool(group, sx, z, 2.2, 0xffc878, 0.32) // warm pool cast on the cobbles
    }
  }

  // ── lootable containers, stashed INSIDE the houses — chests beside the beds
  //    (folk keep valuables near where they sleep), barrels in storage corners ──
  const barrelBand = flat(0x3a2a1a)
  const addContainer = (kind: 'crate' | 'barrel', x: number, z: number): void => {
    const id = `loot-${kind}-${containers.length}`
    if (kind === 'crate') {
      // lootable crates are real iron-banded, locked CHESTS — visibly different
      // from the plain decorative crates so the player knows they open
      const { root, half } = buildChest3D(containers.length % 3 === 0)
      root.position.set(x, 0, z)
      root.rotation.y = containers.length % 2 ? Math.PI : 0
      group.add(root)
      colliders.push({ x0: x - half.x - 0.05, z0: z - half.z - 0.05, x1: x + half.x + 0.05, z1: z + half.z + 0.05 })
    } else {
      // lootable barrels get a domed lid + brass hoops so they read as openable
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.44, 1.0, 12), tiledMaterial('wood-plank', 2, 1))
      barrel.position.set(x, 0.5, z)
      group.add(barrel)
      for (const by of [0.22, 0.78]) {
        const band = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.09, 12), barrelBand)
        band.position.set(x, by, z)
        group.add(band)
      }
      const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.4, 0.12, 12), flat(0x7a5230))
      lid.position.set(x, 1.04, z)
      group.add(lid)
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), flat(0xcaa23a))
      knob.position.set(x, 1.12, z)
      group.add(knob)
      colliders.push({ x0: x - 0.44, z0: z - 0.44, x1: x + 0.44, z1: z + 0.44 })
    }
    containers.push({ id, x, z, kind })
  }
  for (const [kind, x, z] of [
    // chests beside the beds
    ['crate', 20, 17.0], ['crate', 28, 17.0], // barracks bunks
    ['crate', -22.9, 13.5], // trader's bedroom (beside the bed, off the back wall)
    ['crate', -12.8, -41.6], // mayor's bedroom
    ['crate', -30.6, -33], // west estate
    ['crate', 22.6, -35], // east estate
    ['crate', X1 + 31, -4.7], // farmhouse
    // barrels tucked in storage corners of the workshops/halls
    ['barrel', 24, 17.0], // barracks
    ['barrel', -18.5, -9], // alchemist
    ['barrel', -18.5, 1.5], // smithy
    ['barrel', 21.5, 2.5], // armoury (clear of the stock crate)
    ['barrel', 9.6, 10.2], // tavern cellar
    ['barrel', -28, -25], // courthouse
    ['barrel', 21.5, -24.5] // fine goods (clear of the stock crate)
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
  // farmhouse (east farmland) — a livable fachwerk cottage like the town houses,
  // furnished with a bed (the Farmhand's), hearth, table and storage
  {
    const fhx = X1 + 34, fhz = -6
    building(fhx, fhz, 10, 8, 4, 'Farmhouse')
    addBed('bed-farmhouse', 'farmer', fhx - 3, fhz + 2.4, 'x', 1)
    addTable(fhx + 2, fhz - 0.4, 1.5, 0.9); addChair(fhx + 0.8, fhz - 0.4, 'e'); addChair(fhx + 3.2, fhz - 0.4, 'w')
    addStove('stove-farmhouse', fhx + 3.4, fhz - 3, 1)
    addBookshelf(fhx - 4.4, fhz - 0.5, 'z', 1.6)
    addBarrel(fhx - 3, fhz - 3); addCrateProp(fhx - 1.4, fhz - 3, 0.8)
  }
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
    groundShadow(group, px, pz, oak ? 1.4 : 1.0, 0.5) // ground the tree so it doesn't float
  }
  // foraged herbs + mushrooms in the wooded outskirts (near the tree line) and
  // a few herbs by the eastern farmland — pickupable in the scene
  for (let i = 0; i < 14; i++) {
    const ang = (i / 14) * Math.PI * 2 + 0.3
    const rad = 44 + rnd() * 12
    const px = Math.cos(ang) * rad
    const pz = Math.sin(ang) * rad * 0.85 - 10
    if (Math.abs(px) < 6 && pz < ZN) continue
    if (pz > 22) continue
    const r = rnd()
    forage.push({ kind: r < 0.55 ? 'herb' : r < 0.8 ? 'mushroomBrown' : 'mushroomRed', x: px, z: pz })
  }
  for (const [fx, fz] of [[X1 + 18, -16], [X1 + 24, -22], [X1 + 27, -12]] as const) forage.push({ kind: 'herb', x: fx, z: fz })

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
    stoves,
    stations,
    beds,
    forage,
    dungeonPortal
  }
}

// (bounds are set generously below so the player can walk OUT of both gates and
//  roam the forest, roads, farmland and mine — not be fenced into the town)
