import * as THREE from 'three'
import { tiledMaterial, cutoutMaterial } from './textures'
import { box, crossSprite, buildNightSky, makeRng, type DreamWorld, type Aabb, type ForageKind, type WalkSurface } from './worldKit'
import { spiralRamp, discSurfaces, orientBox } from './towerKit'
import { buildFire } from './fireMesh'
import { buildCage, CAGE } from './g2props/cage'
import { buildPortal } from './portalMesh'
import { groundShadow, lightPool, DECAL_OFFSET } from './decals'

/**
 * DUNGEON — five descending floors, each a different biome, growing in danger,
 * navigation and exploration complexity:
 *   1 · a rocky CAVE (torch-lit, near-black)
 *   2 · a MOUNTAIN pass (cliffs and switchbacks under an open sky)
 *   3 · a great FOREST with named POI landmarks
 *   4 · the CATACOMBS — a masonry maze (procedural labyrinth, undead)
 *   5 · the ABYSS — a vast dark labyrinth ending in a BOSS hall (stat-elixir reward)
 *   6 · the MYCELIUM DEEPS — a huge bioluminescent fungal grotto maze, lit by
 *       living crystals + giant glowing mushrooms, guarded by a spore BOSS
 *   7 · the CALDERA — an open volcano crater crossed by SEAS OF LAVA (high
 *       repeating burn damage), lit by the molten glow, ending on a boss isle
 *       ringed by a lava moat where the Molten Colossus waits
 *   8 · the FROZEN WASTE — an open glacial basin under a cold sky, crossed by
 *       FROZEN SEAS (freezing hazard) and split by icy mountain ridges. Winding
 *       snow paths thread between the seas, around the ridge (the exit portal is
 *       hidden behind it — never in view from the entrance), to the Ice Golem's
 *       cove where ice wolves and bears prowl
 *   11 · the HOLLOW BLOOM — no grid, no straight corridor: a colossal ancient
 *       mushroom (the Motherfungus) roots a circular plaza at the map's heart,
 *       and SIX winding, mushroom-lined paths bloom outward from it like petals
 *       — a spore nursery, a war-root camp, a bat-choked hollow, a toxic
 *       spore-lake crossed on mushroom-cap stepping stones, and (deepest, due
 *       north) the Matriarch's throne-root, guarding the way down. Every
 *       corridor is a hand-shaped cave, never a maze cell.
 * Each floor has an entrance portal (back to Dreamis) and an exit portal (down
 * to the next). Labyrinth floors hide their best loot in the deepest dead-ends.
 */

export type MonsterKind =
  | 'crawler' | 'lurker' | 'guardian' // floor 1 (weak)
  | 'warg' | 'ogre' // floor 2 (mountain)
  | 'stalker' | 'bandit' | 'marauder' // floor 3 (forest, smart)
  | 'wight' | 'revenant' // the guild rank-up labyrinth trial (challengeDef) — no longer a numbered floor
  | 'hellhound' | 'dreadKnight' // floor 5 (abyss labyrinth)
  | 'abyssalTitan' // floor 5 BOSS
  | 'sporeling' | 'myconid' // floor 6 (fungal labyrinth)
  | 'sporeColossus' // floor 6 BOSS
  | 'magmaHound' | 'emberWraith' // floor 7 (volcano crater)
  | 'moltenColossus' // floor 7 BOSS
  | 'iceWolf' | 'iceBear' // floor 8 (frozen waste)
  | 'iceGolem' // floor 8 BOSS
  | 'swamprat' | 'harpy' // floor 9 (the rotting mire)
  | 'swampGolem' // floor 9 BOSS
  | 'cyclops' // floor 10 BOSS (the highlands arena)
  // ── extra bestiary (distinct sprites). orc → floor 10; shadowBear → floors 5 & 10
  //    (the L8 "familiar weaker" bear); dragonfly → floor 6. goblin/gnome/molerat/
  //    thornyBear are drawn but not floor-placed after the rebalance (bestiary-only). ──
  | 'goblin' | 'gnome' | 'molerat' | 'orc' | 'thornyBear' | 'shadowBear' | 'dragonfly'
  // ── monster-family VARIANTS — same silhouette/sprite family, different
  //    stats/gear/tactic. The reusable pattern for stretching the roster
  //    across a much longer floor run (see `monsterBalance.md`): a bigger/
  //    recolored reskin of an existing kind, not new anatomy each time. ──
  | 'direWolf' // a bigger, tougher warg (reuses the plain wolf sprite, tinted + scaled up)
  | 'goblinWarrior' | 'goblinElite' // sword+shield / dual-dagger goblin war-band variants
  | 'orcScout' | 'orcShaman' // orc skirmisher / fire caster — drawn but not floor-placed (bestiary-only)
  | 'sporeCrawler' | 'sporeBat' | 'gasbagFungus' | 'myconiteKnight' // floor 11 (the Hollow Bloom); gasbagFungus is bestiary-only after the rebalance
  | 'fungalMatriarch' // floor 11 BOSS
  // ── the BONE CRYPT trio — floor 4 (skeleton = fodder, wolf, staff-caster mage) ──
  | 'skeleton' | 'skeletonMage' | 'skeletonWolf'
  // ── a great armored swamp reptile (the rotting mire, floor 9) ──
  | 'saurian'
  // ── SET-PIECE BOSSES (boss-only: high level, dedicated art + VFX, seeded into
  //    the bestiary showcase and ready to drop into an arena floor) ──
  | 'hydra' | 'dragon' | 'slimeKing'
/** `y` = the floor height the monster stands on (elevated tower platforms /
 *  ramps). Omitted = 0 (ground) — every pre-tower floor is unaffected. It seeds
 *  the agent's `y` so `surfaceHeightAt` resolves the RIGHT stacked surface, not
 *  the lowest one under (x,z). */
export interface MonsterSpawn { id: string; x: number; z: number; kind: MonsterKind; y?: number }
/** A chest lock. `sequence` = a Left/Right lockpick pattern (needs picks/DEX);
 *  `keyId` = an item that opens it (found elsewhere on the floor). */
export interface ChestLock { sequence?: string; keyId?: string }
/** `fixedLoot` = items this chest ALWAYS holds, on top of its rolled loot (same
 *  guaranteed-drop role as `keyDrops` below). Typed inline for the same reason
 *  as `VeinKind`: the dream layer keeps no dependency on the game layer. */
export interface DungeonChest { id: string; x: number; z: number; valuable: boolean; lock?: ChestLock; fixedLoot?: Array<{ id: string; count: number }> }
/** `y` = the height the portal's interactable sits at (floor 12's summit exit is
 *  ~61 m up). Omitted = ground; the scene passes it to the interactable so
 *  `findFocus` only triggers it at that elevation, not from a lower stacked
 *  platform sharing the same (x,z). */
export interface DungeonPortal { x: number; z: number; y?: number }
export interface DungeonPoi { x: number; z: number; name: string }
/** A bog snare (floor 9): stepping inside its radius traps the player until they
 *  struggle free (mash the movement keys) — see the scene's trap handler. */
export interface DungeonTrap { x: number; z: number; r: number }
/** An exposed ore seam you mine with a pickaxe. Structurally the `OreKind` of
 *  systems/mining.ts — declared inline so the dream layer keeps no dependency on
 *  the game layer (same convention as `forage` above). */
export type VeinKind = 'iron' | 'gold' | 'stone'
/** A mineable ore vein. `yields` = how many ores the seam holds before it runs
 *  dry; the id is stable per floor so mined-out seams persist across visits.
 *  `mesh` is the built outcrop (like `torches`, the scene needs the handle): its
 *  `VEIN_GLINTS_NAME` child holds the bright metal flecks, which the scene strips
 *  once the seam is exhausted so spent rock reads as spent. */
export interface DungeonVein { id: string; x: number; z: number; kind: VeinKind; yields: number; mesh: THREE.Group }
/** Name of the glint sub-group inside a vein mesh (see `DungeonVein.mesh`). */
export const VEIN_GLINTS_NAME = 'vein-glints'

/** A CHOPPABLE dungeon tree — the woodland floors' answer to `DreamisTree`.
 *  `id` is stable per floor (build order); `mesh` is the tree's own group so the
 *  scene can lift it out whole and drop a stump when it is felled. */
export interface DungeonTree { id: string; x: number; z: number; kind: 'oak' | 'pine'; stems: number; mesh: THREE.Group }

export interface DungeonWorld extends DreamWorld {
  floor: number
  theme: 'cave' | 'mountain' | 'forest' | 'crypt' | 'depths' | 'fungal' | 'volcano' | 'glacier' | 'swamp' | 'highlands' | 'bloomhollow' | 'tower'
  entrance: DungeonPortal
  exit: DungeonPortal
  monsters: MonsterSpawn[]
  chests: DungeonChest[]
  torches: THREE.Mesh[]
  pois: DungeonPoi[]
  /** Forageable plants (the scene spawns pickupable sprites at these spots). */
  forage: Array<{ kind: ForageKind; x: number; z: number }>
  /** Mineable ore seams (the scene registers a pickaxe interactable per vein).
   *  Iron runs through the shallow floors, gold only deep; stone throughout. */
  veins: DungeonVein[]
  /** Choppable trees on the woodland floors — the scene registers a lumber-axe
   *  interactable per tree, exactly like the town's forest ring. */
  trees: DungeonTree[]
  /** Damage zones (lava seas) — standing in one deals high repeating burn damage. */
  hazards: Aabb[]
  /** Slow zones (swamp water) — moving through one drags the player to a crawl. */
  slowZones: Aabb[]
  /** Bog snares (floor 9) — stepping in traps the player until they struggle free. */
  traps: DungeonTrap[]
  /** Keys that drop from a named monster on this floor (for key-locked chests). */
  keyDrops: Array<{ monsterId: string; itemId: string }>
  /** Named dynamic props the scene animates (floor 10: arena gates + boss door). */
  props: Map<string, THREE.Object3D>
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
  veins: DungeonVein[]
  trees: DungeonTree[]
  hazards: Aabb[]
  slowZones: Aabb[]
  traps: DungeonTrap[]
  keyDrops: DungeonWorld['keyDrops']
  props: Map<string, THREE.Object3D>
  /** Walkable elevated surfaces — ramps/stairs + platform floors (floor 12's
   *  spiral tower). Empty on every grounded floor; consumed by player physics,
   *  monster AI, sprites and the party via `world.surfaces`. */
  surfaces: WalkSurface[]
  bounds: Aabb
  rnd: () => number
  /** Plant a mineable ore seam at (x,z) — builds the rock + registers the spawn. */
  vein: (x: number, z: number, kind: VeinKind, yields?: number) => void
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
// mineable seams — dark host rock shot through with iron / gold / quartz banding
const veinMats: Record<VeinKind, THREE.Material> = {
  iron: tiledMaterial('ore-vein-iron', 1, 1),
  gold: tiledMaterial('ore-vein-gold', 1, 1),
  stone: tiledMaterial('ore-vein-stone', 1, 1)
}
/** Bright accent flecks picking out the metal in a seam (kit rule: flat() is for
 *  small glints only — the vein BODY is textured). */
const veinGlintMat: Record<VeinKind, THREE.Material> = {
  iron: flat(0xb9b4ad),
  gold: flat(0xf1c95b),
  stone: flat(0xcfd6dc)
}
const woodMat = tiledMaterial('wall-planks', 1, 1)
const mossRockMat = tiledMaterial('moss-rock', 1, 1) // damp accent floor/wall
const snowRockMat = tiledMaterial('snow-rock', 1, 1) // snow-capped peaks
const basaltMat = tiledMaterial('basalt-rock', 1, 1) // dark volcanic rock (floor 7 walls/spires)
const magmaFloorMat = tiledMaterial('magma-floor', 14, 14) // cracked crater crust (floor 7 ground)
const iceRockMat = tiledMaterial('ice-rock', 1, 1) // rimed blue crag (floor 8 bergs/ridges/boulders)
const iceFloorMat = tiledMaterial('ice-floor', 16, 16) // wind-packed glacial snow (floor 8 ground)
const frozenSeaMat = tiledMaterial('frozen-sea', 6, 6) // glassy cracked ice sheet (floor 8 seas)
const swampFloorMat = ((): THREE.MeshBasicMaterial => {
  const m = (tiledMaterial('floor-dirt', 16, 16) as THREE.MeshBasicMaterial).clone()
  m.color.setHex(0x5a6540) // damp mossy mud (floor 9 ground)
  return m
})()
const swampRockMat = ((): THREE.MeshBasicMaterial => {
  const m = (tiledMaterial('moss-rock', 1, 1) as THREE.MeshBasicMaterial).clone()
  m.color.setHex(0x6e7a54) // mossy bog boulders / banks (floor 9)
  return m
})()
const swampWaterMat = ((): THREE.MeshBasicMaterial => {
  const m = new THREE.MeshBasicMaterial({ color: 0x2f3d2a, transparent: true, opacity: 0.82, depthWrite: false, ...DECAL_OFFSET })
  return m
})() // murky green bog water (floor 9 slow-lakes)
// ── flat GROUND-OVERLAY variants ────────────────────────────────────────────
// A decal laid flat on the base floor (moss patch, snow drift, wall ore seam)
// must carry the polygonOffset decal-bias — and, for the flat ones, also
// depthWrite:false — or it z-fights the surface beneath it and any sibling
// overlay it laps over. See decals.ts for the full rationale. These clone the
// solid parent material so the parent (still used on 3D peaks/boulders) is left
// untouched with its normal depth write.
const mossDecalMat = ((): THREE.MeshBasicMaterial => { const m = (mossRockMat as THREE.MeshBasicMaterial).clone(); Object.assign(m, DECAL_OFFSET, { depthWrite: false }); return m })()
const snowDriftMat = ((): THREE.MeshBasicMaterial => { const m = (snowRockMat as THREE.MeshBasicMaterial).clone(); Object.assign(m, DECAL_OFFSET, { depthWrite: false }); return m })()
const oreSeamMat = ((): THREE.MeshBasicMaterial => { const m = (oreMat as THREE.MeshBasicMaterial).clone(); Object.assign(m, DECAL_OFFSET); return m })()

// ─── craggy rock geometry (real 3D relief for the unlit look — form comes from
//     the silhouette, so smooth cones/spheres are replaced by noise-displaced,
//     faceted rock shapes) ──────────────────────────────────────────────────
const hash3 = (x: number, y: number, z: number, seed: number): number => {
  const s = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719 + seed * 0.137) * 43758.5453
  return s - Math.floor(s)
}
/** A lumpy, faceted boulder: a subdivided icosahedron pushed in/out per vertex
 *  (position-hashed so shared verts stay coherent — no cracks). */
const craggyRockGeo = (r: number, detail: number, rough: number, seed: number): THREE.BufferGeometry => {
  const geo = new THREE.IcosahedronGeometry(r, detail)
  const p = geo.attributes.position!, v = new THREE.Vector3()
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i)
    const n = hash3(v.x * 2.3, v.y * 2.1, v.z * 2.7, seed)
    const n2 = hash3(v.x * 5.7, v.y * 6.3, v.z * 5.1, seed + 3)
    v.multiplyScalar(1 + (n - 0.5) * rough + (n2 - 0.5) * rough * 0.4)
    p.setXYZ(i, v.x, v.y, v.z)
  }
  geo.computeVertexNormals()
  return geo
}
/** A jagged rock spire/peak: a cone whose sides are pushed out radially by noise
 *  (tip stays sharp), with a little height jitter for a broken ridgeline. */
const craggyConeGeo = (r: number, h: number, seg: number, rough: number, seed: number): THREE.BufferGeometry => {
  const geo = new THREE.ConeGeometry(r, h, seg, 4)
  const p = geo.attributes.position!, v = new THREE.Vector3()
  const baseY = -h / 2
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i)
    const radial = Math.hypot(v.x, v.z)
    if (radial > 0.02) {
      const f = 1 + (hash3(v.x * 3.1, v.y * 1.9, v.z * 3.3, seed) - 0.5) * rough
      v.x *= f; v.z *= f
      // jitter height only ABOVE the base ring, so the peak still sits flat
      if (v.y > baseY + 0.05) v.y += (hash3(v.y * 4.2, v.x, v.z, seed + 7) - 0.5) * rough * h * 0.12
    }
    p.setXYZ(i, v.x, v.y, v.z)
  }
  geo.computeVertexNormals()
  return geo
}

// Ceiling height for the standard (cave/maze) floors. Raised well above the
// dungeon PORTAL (a ~5.9 m runed arch) so gates fit fully inside the room
// instead of poking through the roof. Walls + hanging stalactites follow it.
const CEIL_H = 6.6

/** Half-extent of a vein's ground collider — a chest-height outcrop you can walk
 *  up to and swing at, never a doorway-blocking boulder. */
const VEIN_HALF = 0.55

/**
 * An exposed ore seam: a craggy shoulder of host rock textured with the seam's
 * `ore-vein-<kind>` tiling, broken up by two smaller lobes so the silhouette
 * reads as an outcrop rather than a ball, and picked out with a few bright metal
 * flecks. Built at world-build time like the other rock props; the scene hangs
 * the interactable + mining state on the matching `veins` entry.
 */
const buildVeinMesh = (
  group: THREE.Group, colliders: Aabb[], rnd: () => number, x: number, z: number, kind: VeinKind
): THREE.Group => {
  const mat = veinMats[kind]
  const seed = x * 9.1 + z * 4.7
  const g = new THREE.Group()
  // the main mass — squashed wide and sunk a little into the floor so it grows
  // out of the rock instead of resting on it
  const main = new THREE.Mesh(craggyRockGeo(0.74, 1, 0.46, seed), mat)
  main.position.set(0, 0.52, 0)
  main.scale.set(1.15, 0.98, 0.9)
  main.rotation.y = rnd() * Math.PI
  g.add(main)
  // two shoulder lobes breaking the outline
  const l1 = new THREE.Mesh(craggyRockGeo(0.4, 1, 0.5, seed + 3), mat)
  l1.position.set(0.46, 0.3, 0.2)
  l1.rotation.set(rnd() * Math.PI, rnd() * Math.PI, rnd() * Math.PI)
  g.add(l1)
  const l2 = new THREE.Mesh(craggyRockGeo(0.33, 1, 0.5, seed + 7), mat)
  l2.position.set(-0.44, 0.24, -0.18)
  l2.rotation.set(rnd() * Math.PI, rnd() * Math.PI, rnd() * Math.PI)
  g.add(l2)
  // bright metal flecks glinting out of the seam — kept in their own named group
  // so the scene can strip them the moment the seam runs dry
  const glints = new THREE.Group()
  glints.name = VEIN_GLINTS_NAME
  const glint = veinGlintMat[kind]
  for (const [gx, gy, gz, gr] of [
    [0.24, 0.86, 0.34, 0.055], [-0.3, 0.66, 0.36, 0.045], [0.08, 1.0, -0.2, 0.05],
    [0.44, 0.6, -0.26, 0.04], [-0.14, 0.42, 0.5, 0.045]
  ] as const) {
    const n = new THREE.Mesh(new THREE.SphereGeometry(gr, 6, 5), glint)
    n.position.set(gx, gy, gz)
    glints.add(n)
  }
  g.add(glints)
  g.position.set(x, 0, z)
  g.rotation.y = rnd() * Math.PI * 2
  group.add(g)
  groundShadow(group, x, z, 0.8, 0.5)
  colliders.push({ x0: x - VEIN_HALF, z0: z - VEIN_HALF, x1: x + VEIN_HALF, z1: z + VEIN_HALF })
  return g
}

/** Ores a seam holds before it runs dry. Gold is rarer and shallower-pocketed
 *  than iron; plain stone is bulk filler and gives the most. */
const VEIN_YIELDS: Record<VeinKind, number> = { iron: 4, gold: 2, stone: 5 }

const makeCtx = (seed: number, veinPrefix = 'd'): Ctx => {
  const group = new THREE.Group()
  const colliders: Aabb[] = []
  const billboards: THREE.Mesh[] = []
  const torches: THREE.Mesh[] = []
  const veins: DungeonVein[] = []
  const trees: DungeonTree[] = []
  const rnd = makeRng(seed)
  const c: Ctx = {
    group, colliders, billboards, torches, pois: [], monsters: [], chests: [], forage: [], veins, trees, hazards: [],
    slowZones: [], traps: [], keyDrops: [], props: new Map(), surfaces: [],
    bounds: { x0: -40, z0: -70, x1: 40, z1: 8 }, rnd,
    vein: (x, z, kind, yields = VEIN_YIELDS[kind]) => {
      const mesh = buildVeinMesh(group, colliders, rnd, x, z, kind)
      // id is positional-stable: the build order is deterministic per floor, so a
      // mined-out seam still matches its persisted state on the next visit
      veins.push({ id: `${veinPrefix}-vein-${veins.length}`, x, z, kind, yields, mesh })
    },
    wall: (x0, z0, x1, z1, h = CEIL_H, mat = rock) => {
      const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2
      const horiz = Math.abs(x1 - x0) >= Math.abs(z1 - z0)
      const len = Math.hypot(x1 - x0, z1 - z0) + 1
      box(group, colliders, cx, h / 2, cz, horiz ? len : 1, h, horiz ? 1 : len, mat)
    },
    floorPatch: (cx, cz, w, d, mat, y = 0.01) => {
      // Overlays (paving, trails, lava/frozen/bog seas, boss isles — anything
      // lifted above the base floor) get the decal depth-bias + depthWrite:false
      // so they neither z-fight the floor beneath nor flicker where two of them
      // lap (path switchbacks, sea edges). The base floor (default y) is left as
      // a normal opaque, depth-writing surface.
      let m = mat
      if (y > 0.011) { m = (mat as THREE.Material).clone(); Object.assign(m, DECAL_OFFSET, { depthWrite: false }) }
      const f = new THREE.Mesh(new THREE.PlaneGeometry(w, d), m)
      f.rotation.x = -Math.PI / 2
      f.position.set(cx, y, cz)
      group.add(f)
    },
    ceil: (cx, cz, w, d) => {
      const cm = new THREE.Mesh(new THREE.PlaneGeometry(w, d), caveCeilMat)
      cm.rotation.x = Math.PI / 2
      cm.position.set(cx, CEIL_H, cz)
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
      // each tree lives in its OWN group so the scene can lift it out whole and
      // drop a stump when it is felled (choppable with the lumber axe, like the
      // town's forest ring). The collider stays in the shared list — a felled
      // tree leaves a stump that still blocks.
      const tg = new THREE.Group()
      crossSprite(tg, oak ? 'tree-oak' : 'pine', x, z, (oak ? 3 : 2.4) * scale, (oak ? 4 : 3.6) * scale, rnd() * Math.PI)
      groundShadow(tg, x, z, (oak ? 1.3 : 1.0) * scale, 0.5) // ground the tree
      group.add(tg)
      colliders.push({ x0: x - 0.35, z0: z - 0.35, x1: x + 0.35, z1: z + 0.35 })
      // an oak's thicker trunk holds one more stem than a pine (mirrors the town)
      trees.push({ id: `${veinPrefix}-tree-${trees.length}`, x, z, kind: oak ? 'oak' : 'pine', stems: oak ? 4 : 3, mesh: tg })
    },
    peak: (x, z, r, h) => {
      // a craggy textured peak: a main cone + a smaller offset spur for a
      // jagged, less-perfectly-conical silhouette
      const seed = x * 3.7 + z * 8.3
      const cone = new THREE.Mesh(craggyConeGeo(r, h, 11, 0.42, seed), rockPropMat)
      cone.position.set(x, h / 2, z)
      cone.rotation.y = rnd() * Math.PI
      cone.scale.set(1, 1, 0.8 + rnd() * 0.3)
      group.add(cone)
      const spur = new THREE.Mesh(craggyConeGeo(r * 0.55, h * 0.7, 9, 0.48, seed + 5), rockPropMat)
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
  const m = new THREE.Mesh(craggyRockGeo(r, 1, 0.42, x * 7.3 + z * 13.1 + r), rockPropMat)
  m.position.set(x, r * 0.58, z)
  m.rotation.set(c.rnd() * Math.PI, c.rnd() * Math.PI, c.rnd() * Math.PI)
  m.scale.set(1, 0.68 + c.rnd() * 0.4, 1)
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
/** A stalagmite (from the floor) or stalactite (hanging from the ceiling). */
const addStalagmite = (c: Ctx, x: number, z: number, h: number, up = true): void => {
  const m = new THREE.Mesh(craggyConeGeo(h * 0.32, h, 9, 0.5, x * 5.1 + z * 9.7 + h), rockPropMat)
  m.rotation.y = c.rnd() * Math.PI
  if (up) { m.position.set(x, h / 2, z); c.colliders.push({ x0: x - h * 0.22, z0: z - h * 0.22, x1: x + h * 0.22, z1: z + h * 0.22 }) }
  else { m.position.set(x, CEIL_H - h / 2, z); m.rotation.z = Math.PI }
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
  const m = new THREE.Mesh(craggyRockGeo(0.5 * s, 1, 0.5, x * 6.7 + z * 2.9), oreMat)
  m.position.set(x, 0.3 * s, z)
  m.rotation.set(c.rnd() * Math.PI, c.rnd() * Math.PI, c.rnd() * Math.PI)
  c.group.add(m)
  c.colliders.push({ x0: x - 0.5 * s, z0: z - 0.5 * s, x1: x + 0.5 * s, z1: z + 0.5 * s })
}
/** A flat cutout decal laid on the ground (bones, scorch, etc.). */
const addFloorDecal = (c: Ctx, tex: string, x: number, z: number, size: number): void => {
  const mat = cutoutMaterial(tex, { doubleSide: true }) // fresh material — safe to bias
  Object.assign(mat, DECAL_OFFSET, { depthWrite: false }) // never fight the floor beneath
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size * 0.62), mat)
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
    // a REAL forage pickup, not a bare decal — this used to be a `crossSprite`
    // with no interactable, so it looked exactly like the curated pickable
    // mushrooms nearby but could never be picked. `spawnForage` draws its own
    // sprite from this entry, so the visual is unchanged, just now pickable.
    else if (r < 0.72) c.forage.push({ kind: 'mushroomCave', x, z })
    else if (r < 0.85) addFloorDecal(c, 'bones', x, z, 1.1)
    else addStalagmite(c, x, z, 0.5 + c.rnd() * 0.7)
  }
}

/** A still puddle laid flat on the floor (cutout decal, non-colliding). */
const addPuddle = (c: Ctx, x: number, z: number, size: number): void => {
  const mat = cutoutMaterial('puddle', { doubleSide: true }) // fresh material — safe to bias
  Object.assign(mat, DECAL_OFFSET, { depthWrite: false }) // sits on the floor without flicker
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size * 0.7), mat)
  m.rotation.x = -Math.PI / 2
  m.rotation.z = c.rnd() * Math.PI
  m.position.set(x, 0.02, z)
  c.group.add(m)
}
/** A damp, mossy floor patch (decoration only, sits just above the floor). */
const addMossPatch = (c: Ctx, x: number, z: number, w: number, d: number): void => {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mossDecalMat)
  m.rotation.x = -Math.PI / 2
  m.rotation.z = c.rnd() * Math.PI
  m.position.set(x, 0.015, z)
  c.group.add(m)
}
/** A tight cluster of stalactites hanging from the ceiling. */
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
  const seed = x * 4.3 + z * 6.1 + h
  const cone = new THREE.Mesh(craggyConeGeo(r, h, 12, 0.4, seed), rockPropMat)
  cone.position.set(x, h / 2, z)
  cone.rotation.y = yaw
  cone.scale.set(1, 1, sc)
  c.group.add(cone)
  const cap = new THREE.Mesh(craggyConeGeo(r * 0.52, h * 0.42, 12, 0.3, seed + 11), snowRockMat)
  cap.position.set(x, h - (h * 0.42) / 2, z)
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
  box(c.group, null, -30.7 * F, 2, -22 * F, 0.2, 3.4, 3, oreSeamMat)
  box(c.group, null, 30.7 * F, 2, -22 * F, 0.2, 3.4, 3, oreSeamMat)
  box(c.group, null, -6.9 * F, 2, -47 * F, 0.2, 3.4, 3, oreSeamMat)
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
  // floor 1 stays a clean three-beast set — cave crawlers, lurkers and a
  // guardian (see the main push above). The old molerat/goblin/gnome flankers
  // were pruned in the roster rebalance: ≤3 kinds per floor keeps bounty targets
  // clustered instead of scattering one-offs across the run.
  // the west chamber's chest holds the PICKAXE — floor 1 is an iron mine, so the
  // tool to work its seams is found on the floor itself
  // the east chamber's chest holds a SHORTBOW + arrows — floor 1 hands the player
  // a ranged on-ramp (the ranged style otherwise had none: no bow drops early and
  // it gates on 100 gold), just as the valuable chest hands melee its short sword.
  c.chests.push({ id: 'dchest-1c', x: -27 * F, z: -23 * F, valuable: false, fixedLoot: [{ id: 'itmi_pickaxe', count: 1 }] }, { id: 'dchest-1d', x: 28 * F, z: -25 * F, valuable: false, fixedLoot: [{ id: 'shortbow', count: 1 }, { id: 'itmu_arrow', count: 24 }] }, { id: 'dchest-1e', x: -5 * F, z: -52 * F, valuable: true })
  // foraged mushrooms growing in the damp chambers (near the walls, off the path)
  for (const [fx, fz, fk] of [[-3.2, -19, 'mushroomCave'], [3.2, -25, 'mushroomBrown'], [-24, -19, 'mushroomCave'], [24, -25, 'mushroomBrown'], [-4.5, -45, 'mushroomBrown'], [4.5, -46, 'mushroomCave'], [-2.2, -33, 'mushroomBrown'], [2.2, -8, 'mushroomCave']] as const) c.forage.push({ kind: fk, x: fx * F, z: fz * F })
  // ALCHEMY PLANTS. The tier ladder tracks depth: floors 1-3 grow tier 1 (the
  // same plants as the outskirts, so the first floors are a safe place to learn
  // the loop), 4-6 tier 2, 7-9 tier 3. Nothing here a town run cannot already
  // supply — the point of floor 1 is teaching, not rewarding.
  for (const [fx, fz] of [[-5.5, -12], [5.5, -28], [-22, -34], [21, -13]] as const) c.forage.push({ kind: 'healPlant', x: fx * F, z: fz * F })
  for (const [fx, fz] of [[3.6, -40], [-19, -8]] as const) c.forage.push({ kind: 'manaNettle', x: fx * F, z: fz * F })
  // MINEABLE SEAMS — the shallowest floor is an iron mine: seams break out of the
  // flanking chambers' outer walls and the great halls, always set a stride off
  // the wall face so you can walk round and swing at them
  for (const [vx, vz, vk] of [
    [-30, -19, 'iron'], [-30, -25.5, 'stone'], // west flanking chamber
    [30, -19, 'iron'], [30, -25.5, 'stone'], // east flanking chamber
    [-6, -20, 'iron'], // the first great hall's west wall
    [-6, -44, 'stone'], [6, -50, 'iron'] // the boss hall
  ] as const) c.vein(vx * F, vz * F, vk)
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
  // collinear runs are single segments (not split), so c.wall's 1 m corner-cap
  // extension never makes two of them overlap and z-fight along the cliff.
  const cliff: Array<[number, number, number, number]> = [
    [-6, 6, 22, 6], [-16, 6, -16, -4], [22, 6, 22, -56],
    [-24, -4, -24, -30], [-24, -30, -12, -30], [-2, -22, -2, -8], [-2, -8, 6, -8],
    [10, -30, 10, -40], [-2, -40, 10, -40], [-12, -30, -12, -52],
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
  for (const [x, z, w, d] of [[-4, -54, 6, 5], [3, -62, 7, 5], [10, -46, 5, 4]] as const) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), snowDriftMat); m.rotation.x = -Math.PI / 2; m.rotation.z = c.rnd(); m.position.set(x, 0.04, z); c.group.add(m) }
  // wayfarer's braziers marking the switchbacks + crystal seams in the cliffs,
  // plus a pair flanking the descent portal so the exit reads as a lit climax
  for (const [x, z] of [[-10, -8], [6, -34], [4, -52], [-5, -62], [5, -62]] as const) addBrazier(c, x, z)
  for (const [x, z] of [[-22, -14], [20, -40], [-10, -60]] as const) addCrystals(c, x, z, 1.2)
  c.portal(0, 4, 0x3aa0ff); c.portal(0, -63, 0x9a4aff)
  c.monsters.push(
    { id: 'm1', x: -10, z: -8, kind: 'warg' }, { id: 'm2', x: -16, z: -16, kind: 'warg' }, { id: 'm3', x: -16, z: -20, kind: 'ogre' },
    { id: 'm4', x: -6, z: -26, kind: 'warg' }, { id: 'm5', x: 6, z: -34, kind: 'warg' }, { id: 'm6', x: 14, z: -42, kind: 'ogre' },
    { id: 'm7', x: 14, z: -46, kind: 'warg' }, { id: 'm8', x: 4, z: -52, kind: 'warg' }, { id: 'm9', x: -2, z: -60, kind: 'warg' }, { id: 'm10', x: 3, z: -60, kind: 'ogre' }
  )
  // a warg pack prowling the high switchbacks. (These two were ORCS — 145 HP /
  // 26 dmg — which 2-shot an L1-2 player who arrives on floor 2 with ~52 HP and
  // 2-damage starting melee: a brutal wall. Orcs now start deeper; floor 2 stays
  // a fair step up of wargs + a few ogres.)
  c.monsters.push({ id: 'm11', x: -12, z: -10, kind: 'warg' }, { id: 'm12', x: 12, z: -40, kind: 'warg' })
  // a goblin war-band scout: goblinWarrior FIRST appears here (floor 2), one
  // step past the plain goblin/flanker introduction on floor 1
  c.monsters.push({ id: 'm13', x: -8, z: -32, kind: 'goblinWarrior' })
  c.chests.push({ id: 'dchest-2a', x: -20, z: -18, valuable: false }, { id: 'dchest-2b', x: 18, z: -44, valuable: false }, { id: 'dchest-2c', x: -3, z: -62, valuable: true })
  // hardy mushrooms clinging to the rocky mountain ground beside the path
  for (const [fx, fz] of [[-12, -6], [-14, -18], [8, -32], [16, -44], [2, -58], [-8, -50], [12, -24]] as const) c.forage.push({ kind: 'mushroomBrown', x: fx, z: fz })
  for (const [fx, fz] of [[-16, -12], [14, -36], [4, -50]] as const) c.forage.push({ kind: 'healPlant', x: fx, z: fz })
  for (const [fx, fz] of [[-10, -40], [10, -14]] as const) c.forage.push({ kind: 'manaNettle', x: fx, z: fz })
  // Snapperkraut on the windy ledges — the mountain is where a sprint first pays
  for (const [fx, fz] of [[-6, -26], [18, -54]] as const) c.forage.push({ kind: 'swiftLeaf', x: fx, z: fz })
  // seams weathering out of the pass's cliff faces, a stride off the rock
  for (const [vx, vz, vk] of [
    [-22.5, -20, 'iron'], [20.8, -10, 'stone'],
    [-10.9, -50, 'iron'], [10.9, -60, 'stone'], [20.8, -44, 'iron']
  ] as const) c.vein(vx, vz, vk)
  c.bounds = { x0: -34, z0: -70, x1: 34, z1: 8 }
  return { entrance: { x: 0, z: 4 }, exit: { x: 0, z: -63 } }
}

// ══ the FLOOR-3 BANDIT CAMP: a barred cage holding a kidnapped girl, guarded
//    by a ring of bandits. Slay them, loot the ringleader for the CAGE KEY, open
//    the door, and the freed hostage thanks you (DungeonScene wires the door
//    animation, the key gate, the hostage NPC + her rescue dialog). Exported like
//    CYCLOPS_F10 so the scene shares the exact placement. ══
const CAMP_X = -22, CAMP_Z = -30 // cage centre (the camp clearing, west wood)
export const BANDIT_CAMP_F3 = {
  cage: { x: CAMP_X, z: CAMP_Z },
  hostage: { x: CAMP_X, z: CAMP_Z - 0.2, yaw: 0 }, // stands inside, facing the door (+z)
  doorProp: 'f3-cage-door',
  doorOpenRot: CAGE.doorOpenRot,
  // blocking collider across the +z doorway while the cage is LOCKED — the scene
  // drops it from world.colliders the moment the door swings open
  doorCollider: { x0: CAMP_X - CAGE.doorW / 2, z0: CAMP_Z + CAGE.D / 2 - 0.15, x1: CAMP_X + CAGE.doorW / 2, z1: CAMP_Z + CAGE.D / 2 + 0.15 } as Aabb,
  // the whole camp's bandits — the rescue dialog waits until every one is dead
  banditIds: ['m17', 'm18', 'm19', 'm20', 'm21'],
  keyMonsterId: 'm17' // the ringleader (marauder) — his corpse yields the cage key
} as const

const addBanditCamp = (c: Ctx): void => {
  const cx = CAMP_X, cz = CAMP_Z
  const hx = CAGE.W / 2, hz = CAGE.D / 2
  // the cage itself (barred iron box + hinged door node)
  const cage = buildCage()
  cage.position.set(cx, 0, cz)
  c.group.add(cage)
  const door = cage.getObjectByName('cageDoor')
  if (door) c.props.set(BANDIT_CAMP_F3.doorProp, door) // scene swings this open
  // FIXED cage walls (bars you can't walk through) + the removable door collider
  c.colliders.push(
    { x0: cx - hx - 0.1, z0: cz - hz - 0.1, x1: cx + hx + 0.1, z1: cz - hz + 0.1 }, // back
    { x0: cx - hx - 0.1, z0: cz - hz, x1: cx - hx + 0.1, z1: cz + hz }, // left
    { x0: cx + hx - 0.1, z0: cz - hz, x1: cx + hx + 0.1, z1: cz + hz }, // right
    { x0: cx - hx - 0.1, z0: cz + hz - 0.1, x1: cx - CAGE.doorW / 2, z1: cz + hz + 0.1 }, // front-left stub
    { x0: cx + CAGE.doorW / 2, z0: cz + hz - 0.1, x1: cx + hx + 0.1, z1: cz + hz + 0.1 }, // front-right stub
    { ...BANDIT_CAMP_F3.doorCollider } // the locked door (scene removes on open)
  )
  // camp flavour: a firepit off to the side + a couple of looted crates + bedroll
  box(c.group, c.colliders, cx - 3, 0.4, cz + 3.5, 1.2, 0.8, 1.2, stoneMat) // firepit ring base
  for (let a = 0; a < 8; a++) { const ang = (a / 8) * Math.PI * 2; box(c.group, null, cx - 3 + Math.cos(ang) * 0.85, 0.45, cz + 3.5 + Math.sin(ang) * 0.85, 0.35, 0.45, 0.35, rockPropMat) }
  buildFire(c.group, cx - 3, cz + 3.5, 1.05)
  box(c.group, c.colliders, cx + 3.2, 0.45, cz + 2, 0.95, 0.9, 0.95, woodMat) // a crate
  box(c.group, c.colliders, cx + 3.6, 0.35, cz + 3, 0.85, 0.7, 0.85, woodMat) // a second crate
  box(c.group, c.colliders, cx - 3.4, 0.2, cz - 1.5, 2.0, 0.35, 0.9, woodMat) // a log bench
  // the guards — a marauder ringleader (carries the key) + four bandits, ringing
  // the cage so the player has to fight through them to reach the door
  c.monsters.push(
    { id: 'm17', x: cx - 2.6, z: cz + 4.4, kind: 'marauder' },
    { id: 'm18', x: cx + 3.6, z: cz + 4.2, kind: 'bandit' },
    { id: 'm19', x: cx - 4.4, z: cz + 1, kind: 'bandit' },
    { id: 'm20', x: cx + 4.4, z: cz - 1, kind: 'bandit' },
    { id: 'm21', x: cx - 1, z: cz + 5.2, kind: 'bandit' }
  )
  // the ringleader's plunder yields the CAGE KEY (same mechanism as the floor
  // vault keys) — no key, no rescue
  c.keyDrops.push({ monsterId: BANDIT_CAMP_F3.keyMonsterId, itemId: 'itmi_cageKey' })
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
    if (Math.hypot(x - CAMP_X, z - CAMP_Z) < 6) continue // keep the bandit-camp clearing open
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
    { x: 0, z: -52, name: 'poiOak' }, { x: CAMP_X, z: CAMP_Z + 5, name: 'poiBanditCamp' }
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
    if (Math.hypot(x - CAMP_X, z - CAMP_Z) < 6) continue // the bandit-camp clearing (cage + guards)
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
  // the HOSTAGE bandit camp — cage + ringleader (cage-key holder) + four guards
  addBanditCamp(c)
  // floor 3 is now a tight three-kind human ambush floor — stalkers, bandits and
  // marauders (main push above + the hostage camp). The woodland beasts that used
  // to crowd it were pruned in the rebalance: the thorny bear now lives only on
  // the highlands (floor 10) and the poison dragonflies only in the fungal deeps
  // (floor 6), so each has one clear home instead of being scattered thin.
  c.chests.push({ id: 'dchest-3a', x: 16, z: -18.5, valuable: false }, { id: 'dchest-3b', x: -15, z: -42, valuable: false }, { id: 'dchest-3c', x: 2.5, z: -55, valuable: true })
  // herbs on the grassy clearings + mushrooms feeding at the great oak's roots
  for (const [fx, fz] of [[6, -8], [-6, -10], [10, -24], [-10, -24], [4, -44], [-5, -46], [8, -56], [-8, -56], [3, -34], [-3, -30]] as const) c.forage.push({ kind: 'herb', x: fx, z: fz })
  for (const [fx, fz, fk] of [[1.6, -53.4, 'mushroomBrown'], [-1.6, -53.4, 'mushroomRed'], [0.6, -54.6, 'mushroomBrown'], [14.5, -38, 'mushroomRed'], [-14.5, -44, 'mushroomBrown'], [17, -19, 'mushroomBrown']] as const) c.forage.push({ kind: fk, x: fx, z: fz })
  // the forest is the richest shallow floor: tier 1 in quantity, and the FIRST
  // tier-2 plants in the game — the visible jump in the sprite is the reward.
  for (const [fx, fz] of [[7, -14], [-7, -20], [12, -40], [-12, -50]] as const) c.forage.push({ kind: 'healPlant', x: fx, z: fz })
  for (const [fx, fz] of [[5, -30], [-5, -38], [16, -50]] as const) c.forage.push({ kind: 'manaNettle', x: fx, z: fz })
  c.forage.push({ kind: 'healHerb', x: -16, z: -12 }, { kind: 'manaHerb', x: 15, z: -58 })
  for (const [fx, fz] of [[-3, -60], [9, -6]] as const) c.forage.push({ kind: 'swiftLeaf', x: fx, z: fz })
  // rock breaking the forest floor near the landmarks + beside the deep trail
  for (const [vx, vz, vk] of [
    [-20, -18, 'iron'], [13, -18, 'stone'], [-26, -40, 'iron'], [22, -44, 'stone'], [2.6, -46, 'iron']
  ] as const) c.vein(vx, vz, vk)
  c.bounds = { x0: -40, z0: -66, x1: 40, z1: 8 }
  return { entrance: { x: 0, z: 4 }, exit: { x: 0, z: -62 } }
}

// ═══ LABYRINTH FLOORS (4-5) — procedural mazes; complexity grows with depth ═══
interface MazeCell { n: boolean; e: boolean; s: boolean; w: boolean; d: number }
/** Recursive-backtracker perfect maze + BFS depth from the entrance (0,0). */
const genMaze = (cols: number, rows: number, rnd: () => number): MazeCell[] => {
  const cell: MazeCell[] = Array.from({ length: cols * rows }, () => ({ n: true, e: true, s: true, w: true, d: 0 }))
  const idx = (x: number, y: number): number => y * cols + x
  const seen = new Array(cols * rows).fill(false)
  const stack: Array<[number, number]> = [[0, 0]]
  seen[0] = true
  const OPP = { n: 's', e: 'w', s: 'n', w: 'e' } as const
  while (stack.length) {
    const [x, y] = stack[stack.length - 1]!
    const nb: Array<['n' | 'e' | 's' | 'w', number, number]> = []
    if (y > 0 && !seen[idx(x, y - 1)]) nb.push(['n', x, y - 1])
    if (x < cols - 1 && !seen[idx(x + 1, y)]) nb.push(['e', x + 1, y])
    if (y < rows - 1 && !seen[idx(x, y + 1)]) nb.push(['s', x, y + 1])
    if (x > 0 && !seen[idx(x - 1, y)]) nb.push(['w', x - 1, y])
    if (!nb.length) { stack.pop(); continue }
    const [dir, nx, ny] = nb[Math.floor(rnd() * nb.length)]!
    cell[idx(x, y)]![dir] = false
    cell[idx(nx, ny)]![OPP[dir]] = false
    seen[idx(nx, ny)] = true
    stack.push([nx, ny])
  }
  // BFS depth from (0,0)
  const q: number[] = [0]
  const vis = new Array(cols * rows).fill(false); vis[0] = true
  while (q.length) {
    const ci = q.shift()!, cx = ci % cols, cy = (ci / cols) | 0, m = cell[ci]!
    const steps: Array<[boolean, number, number]> = [[!m.n, cx, cy - 1], [!m.e, cx + 1, cy], [!m.s, cx, cy + 1], [!m.w, cx - 1, cy]]
    for (const [open, nx, ny] of steps) {
      if (!open || nx < 0 || nx >= cols || ny < 0 || ny >= rows) continue
      const ni = idx(nx, ny)
      if (vis[ni]) continue
      vis[ni] = true; cell[ni]!.d = m.d + 1; q.push(ni)
    }
  }
  return cell
}

interface LabyrinthOpts {
  cols: number; rows: number
  wallMat: THREE.Material; floorMat: THREE.Material
  chambers: Array<[number, number, number, number]> // gx,gy,w,h opened into rooms
  chestPrefix: string
  mobKinds: MonsterKind[]; mobCount: number
  bossKind?: MonsterKind
  /** 'torch' (fire cressets) or 'crystal' (bioluminescent fungal glow). */
  lightMode?: 'torch' | 'crystal'
  /** Ore seams to tuck into the remaining dead-ends (cycled in order). */
  veinKinds?: VeinKind[]
  veinCount?: number
  /** Alchemy plants for this floor's tier of the ladder (cycled in order).
   *  Placed on ordinary CORRIDOR cells, not dead-ends — the dead-end pool is
   *  tiny (~4 on a 7×7) and the chests already drain it, which is exactly why
   *  the legacy dead-end forage loop yields nothing at all on floor 4. */
  plantKinds?: ForageKind[]
  plantCount?: number
}
const CELL = 6

/** A giant glowing cave mushroom — a pale stalk crowned by a luminous cap, with
 *  a teal light-pool at its foot. A landmark for the fungal deeps. */
const bigMushroom = (c: Ctx, x: number, z: number): void => {
  const s = 1.5 + c.rnd() * 1.3
  const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.16 * s, 0.26 * s, 1.3 * s, 8), flat(0xd9d2bf))
  stalk.position.set(x, 0.65 * s, z)
  c.group.add(stalk)
  crossSprite(c.group, 'cave-mushroom', x, z + 0.02, 1.7 * s, 1.9 * s, c.rnd() * Math.PI) // glowing cap sprite
  lightPool(c.group, x, z, 1.9 * s, 0x5affd0, 0.4)
  c.colliders.push({ x0: x - 0.3 * s, z0: z - 0.3 * s, x1: x + 0.3 * s, z1: z + 0.3 * s })
}
/** A bioluminescent light node: a glowing crystal cluster + a teal floor-pool,
 *  and sometimes a giant mushroom nearby — the fungal grotto's cool light. */
const placeBioLight = (c: Ctx, x: number, z: number): void => {
  addCrystals(c, x, z, 1.0 + c.rnd() * 0.5)
  lightPool(c.group, x, z, 3.2, 0x46e0c0, 0.5)
  if (c.rnd() < 0.4) bigMushroom(c, x + (c.rnd() - 0.5) * 2.4, z + (c.rnd() - 0.5) * 2.4)
}
const buildLabyrinth = (c: Ctx, opts: LabyrinthOpts): { entrance: DungeonPortal; exit: DungeonPortal } => {
  const { cols, rows, wallMat, floorMat } = opts
  const maze = genMaze(cols, rows, c.rnd)
  const idx = (x: number, y: number): number => y * cols + x
  const WX = (gx: number): number => (gx - (cols - 1) / 2) * CELL
  const WZ = (gy: number): number => -gy * CELL
  const H = CELL / 2
  // knock out internal walls to open chambers (combat arenas / boss hall)
  for (const [ox, oy, ow, oh] of opts.chambers) {
    for (let y = oy; y < oy + oh; y++) for (let x = ox; x < ox + ow; x++) {
      if (x + 1 < ox + ow) { maze[idx(x, y)]!.e = false; maze[idx(x + 1, y)]!.w = false }
      if (y + 1 < oy + oh) { maze[idx(x, y)]!.s = false; maze[idx(x, y + 1)]!.n = false }
    }
  }
  // carve a straight entry corridor a few cells into the maze (+X) so the player
  // never spawns nose-to-a-wall / into a dark pocket (they face +X on these floors)
  for (let x = 0; x < Math.min(3, cols - 1); x++) { maze[idx(x, 0)]!.e = false; maze[idx(x + 1, 0)]!.w = false }
  // one big floor + ceiling over the whole grid
  const minX = WX(0) - H, maxX = WX(cols - 1) + H, maxZ = WZ(0) + H, minZ = WZ(rows - 1) - H
  const cxAll = (minX + maxX) / 2, czAll = (minZ + maxZ) / 2
  c.floorPatch(cxAll, czAll, maxX - minX, maxZ - minZ, floorMat)
  c.ceil(cxAll, czAll, maxX - minX, maxZ - minZ)
  // walls: render N + W per cell + the far boundary (dedupes shared walls)
  const seg = (x0: number, z0: number, x1: number, z1: number): void => c.wall(x0, z0, x1, z1, CEIL_H, wallMat)
  // NOTE: 'n' (y−1) maps to +Z because WZ = −gy·CELL, so the N wall sits at
  // wz+H and the S boundary at wz−H. (Getting these backwards left the +Z grid
  // edge unwalled → a black void looking out of the maze.)
  // Walls are emitted as MERGED collinear runs, not one box per cell edge. Each
  // c.wall box is drawn 1 m longer than its span to cap corners, so per-cell
  // segments used to overlap their neighbour by 1 m and z-fight over that band
  // along every straight wall. One box per run has no internal seam, while still
  // capping the run's true ends; the wall footprint (and thus collision) is
  // identical, just built from fewer boxes.
  // horizontal runs — north walls per row (+ the south grid boundary)
  for (let y = 0; y < rows; y++) {
    const wz = WZ(y)
    for (let x = 0; x < cols;) {
      if (!maze[idx(x, y)]!.n) { x++; continue }
      let x2 = x; while (x2 + 1 < cols && maze[idx(x2 + 1, y)]!.n) x2++
      seg(WX(x) - H, wz + H, WX(x2) + H, wz + H); x = x2 + 1 // north = +Z
    }
    if (y === rows - 1) for (let x = 0; x < cols;) {
      if (!maze[idx(x, y)]!.s) { x++; continue }
      let x2 = x; while (x2 + 1 < cols && maze[idx(x2 + 1, y)]!.s) x2++
      seg(WX(x) - H, wz - H, WX(x2) + H, wz - H); x = x2 + 1 // south boundary = −Z
    }
  }
  // vertical runs — west walls per column (+ the east grid boundary)
  for (let x = 0; x < cols; x++) {
    const wx = WX(x)
    for (let y = 0; y < rows;) {
      if (!maze[idx(x, y)]!.w) { y++; continue }
      let y2 = y; while (y2 + 1 < rows && maze[idx(x, y2 + 1)]!.w) y2++
      seg(wx - H, WZ(y2) - H, wx - H, WZ(y) + H); y = y2 + 1 // west = −X
    }
    if (x === cols - 1) for (let y = 0; y < rows;) {
      if (!maze[idx(x, y)]!.e) { y++; continue }
      let y2 = y; while (y2 + 1 < rows && maze[idx(x, y2 + 1)]!.e) y2++
      seg(wx + H, WZ(y2) - H, wx + H, WZ(y) + H); y = y2 + 1 // east boundary = +X
    }
  }
  // entrance = (0,0), exit = the opposite corner (naturally far through the maze)
  const exitI = idx(cols - 1, rows - 1)
  const entrance = { x: WX(0), z: WZ(0) }, exit = { x: WX(cols - 1), z: WZ(rows - 1) }
  c.portal(entrance.x, entrance.z, 0x3aa0ff)
  c.portal(exit.x, exit.z, 0x9a4aff)
  // lights on an EVEN spatial grid (every other cell) so no corridor is left in
  // the dark — either fire cressets or bioluminescent crystals per the theme
  for (let gy = 1; gy < rows; gy += 2) for (let gx = 1; gx < cols; gx += 2) {
    const lx = WX(gx) + 1.7, lz = WZ(gy)
    if (opts.lightMode === 'crystal') placeBioLight(c, lx, lz)
    else c.torch(lx, lz)
  }
  // the light grid skips row 0 — explicitly light the entry corridor so the
  // player never arrives to a black wall
  if (opts.lightMode === 'crystal') placeBioLight(c, WX(1) + 1.7, WZ(0))
  else c.torch(WX(1) + 1.7, WZ(0))
  const pos = (i: number): [number, number] => [WX(i % cols), WZ((i / cols) | 0)]
  // dead-ends (3 walls closed), deepest first → hide the best loot far away
  const dead = maze.map((m, i) => ({ i, w: (m.n ? 1 : 0) + (m.e ? 1 : 0) + (m.s ? 1 : 0) + (m.w ? 1 : 0), d: m.d }))
    .filter((e) => e.w === 3 && e.i !== 0 && e.i !== exitI).sort((a, b) => b.d - a.d)
  // dead-ends are handed out deepest-first: rich chests, then rough ones, then
  // forage, then ore seams — `cur` walks the list so each pool takes fresh cells
  let cur = 0
  const hidden = Math.min(2, dead.length)
  for (let h = 0; h < hidden; h++) { const [x, z] = pos(dead[cur++]!.i); c.chests.push({ id: `${opts.chestPrefix}-h${h}`, x, z, valuable: true }) }
  for (let r = 0; r < Math.min(2, dead.length - hidden); r++) { const [x, z] = pos(dead[cur++]!.i); c.chests.push({ id: `${opts.chestPrefix}-r${r}`, x, z, valuable: false }) }
  for (let f = 0; f < Math.min(4, Math.max(0, dead.length - hidden - 2)); f++) { const [x, z] = pos(dead[cur++]!.i); c.forage.push({ kind: f % 2 ? 'mushroomRed' : 'mushroomCave', x: x + 1.2, z }) }
  // ── ore seams against the CORRIDOR walls ──────────────────────────────────
  // Not the dead-ends: those are a scarce pool (a 7×7 with two chambers opened
  // has only ~4) that the chests already drink dry. A seam belongs in the rock
  // of a passage wall anyway, so we take ordinary cells and push the vein up
  // against one of their closed sides, deepest cells first (so the first kind in
  // `veinKinds` — the precious one — ends up furthest from the entrance).
  const veinKinds = opts.veinKinds ?? []
  const wantVeins = Math.min(opts.veinCount ?? 0, veinKinds.length ? Infinity : 0)
  if (wantVeins > 0) {
    const taken = new Set<number>([0, exitI])
    for (let k = 0; k < cur; k++) taken.add(dead[k]!.i) // cells already holding a chest / forage
    // the light grid: crystal clusters carry colliders at WX+1.7, so never put a
    // seam in a lit cell — torches don't collide but keeping the rule uniform
    // means switching lightMode can't silently bury a vein
    for (let gy = 1; gy < rows; gy += 2) for (let gx = 1; gx < cols; gx += 2) taken.add(idx(gx, gy))
    taken.add(idx(1, 0)) // the explicitly-lit entry corridor cell
    // chambers are open arenas (and carry a crystal accent) — no seams there
    for (const [ox, oy, ow, oh] of opts.chambers)
      for (let y = oy; y < oy + oh; y++) for (let x = ox; x < ox + ow; x++) taken.add(idx(x, y))

    const OFF = 1.9 // distance from the cell centre to the seam (wall face is at 2.5)
    const spot = (m: MazeCell, wx: number, wz: number): [number, number] | null =>
      m.w ? [wx - OFF, wz] : m.e ? [wx + OFF, wz] : m.n ? [wx, wz + OFF] : m.s ? [wx, wz - OFF] : null
    const cand = maze
      .map((m, i) => ({ i, m, d: m.d }))
      .filter((e) => !taken.has(e.i) && spot(e.m, 0, 0) !== null)
      .sort((a, b) => b.d - a.d)
    // stride the list so the seams spread through the maze instead of clumping
    // in the deepest corner
    const n = Math.min(wantVeins, cand.length)
    for (let v = 0; v < n; v++) {
      const e = cand[Math.floor((v / n) * cand.length)]!
      const [x, z] = spot(e.m, WX(e.i % cols), WZ((e.i / cols) | 0))!
      c.vein(x, z, veinKinds[v % veinKinds.length]!)
    }
  }
  // ── alchemy plants on the CORRIDOR floors ─────────────────────────────────
  // Same reasoning as the seams: the dead-end pool is scarce and already spoken
  // for, and a plant reads fine growing in a passage. Deepest cells first, then
  // strided, so the ladder's better tier lands further in and the spots spread.
  const plantKinds = opts.plantKinds ?? []
  const wantPlants = plantKinds.length ? (opts.plantCount ?? 0) : 0
  if (wantPlants > 0) {
    const busy = new Set<number>([0, exitI])
    for (let k = 0; k < cur; k++) busy.add(dead[k]!.i)
    for (const [ox, oy, ow, oh] of opts.chambers)
      for (let y = oy; y < oy + oh; y++) for (let x = ox; x < ox + ow; x++) busy.add(idx(x, y))
    const cand = maze.map((m, i) => ({ i, d: m.d })).filter((e) => !busy.has(e.i)).sort((a, b) => b.d - a.d)
    const n = Math.min(wantPlants, cand.length)
    for (let p = 0; p < n; p++) {
      const e = cand[Math.floor((p / n) * cand.length)]!
      const [x, z] = pos(e.i)
      // offset off the cell centre so a plant never shares a spot with a vein's
      // wall face or sit dead-centre in the walking line
      c.forage.push({ kind: plantKinds[p % plantKinds.length]!, x: x - 1.3, z: z + 1.3 })
    }
  }
  // monsters spread through the deeper corridors
  const spots = maze.map((m, i) => ({ i, d: m.d })).filter((e) => e.d > 2 && e.i !== exitI).sort((a, b) => a.d - b.d)
  for (let k = 0; k < opts.mobCount && spots.length; k++) {
    const [x, z] = pos(spots[Math.floor((k / opts.mobCount) * spots.length)]!.i)
    c.monsters.push({ id: `m${k + 1}`, x: x + (c.rnd() - 0.5) * 2, z: z + (c.rnd() - 0.5) * 2, kind: opts.mobKinds[k % opts.mobKinds.length]! })
  }
  // BOSS + stat-elixir reward guarding the exit chamber
  if (opts.bossKind) {
    c.monsters.push({ id: 'boss', x: exit.x, z: exit.z + 3.5, kind: opts.bossKind })
    for (const [bx, bz] of [[exit.x - 2.4, exit.z], [exit.x + 2.4, exit.z]] as const) addBrazier(c, bx, bz)
    c.chests.push({ id: `${opts.chestPrefix}-boss`, x: exit.x, z: exit.z - 2.2, valuable: true })
  }
  for (const [ox, oy] of opts.chambers) addCrystals(c, WX(ox) + 2, WZ(oy) + 2, 1.0)
  c.bounds = { x0: minX + 0.6, z0: minZ + 0.6, x1: maxX - 0.6, z1: maxZ - 0.6 }
  return { entrance, exit }
}

// ══ FLOOR 4 — the CRYPT: a masonry catacomb labyrinth (moderate complexity) ══
const buildFloor4Crypt = (c: Ctx): { entrance: DungeonPortal; exit: DungeonPortal } => {
  return buildLabyrinth(c, {
    cols: 7, rows: 7,
    wallMat: tiledMaterial('wall-stone', 3, 2),
    floorMat: tiledMaterial('cave-floor', 12, 12),
    chambers: [[2, 2, 2, 2], [4, 4, 3, 3]],
    chestPrefix: 'dchest-4',
    // a BONE CRYPT: risen skeleton warriors (the weak fodder), bony skeleton
    // wolves and a staff-casting skeleton mage — three clustered undead so a
    // "hunt N skeletons" bounty is done in one descent. (The old wights &
    // revenants still haunt the guild rank-up labyrinth trial, see challengeDef.)
    mobKinds: ['skeleton', 'skeleton', 'skeletonWolf', 'skeletonMage'], mobCount: 9,
    veinKinds: ['iron', 'stone'], veinCount: 4, // still iron country
    // the ladder's middle rung — tier 2 both schools. The crypt is also the
    // first floor whose plants come from the corridor pass, so unlike the
    // legacy dead-end loop it actually yields something here.
    plantKinds: ['healHerb', 'manaHerb', 'healHerb', 'swiftLeaf'], plantCount: 6
  })
}

// ══ FLOOR 5 — the ABYSS: a vast dark labyrinth ending in a BOSS hall ══
const buildFloor5Depths = (c: Ctx): { entrance: DungeonPortal; exit: DungeonPortal } => {
  const wall = (tiledMaterial('cave-rock', 3, 2) as THREE.MeshBasicMaterial).clone(); wall.color.setHex(0x8a5a52) // ember-lit dark rock
  const floor = (tiledMaterial('cave-floor', 16, 16) as THREE.MeshBasicMaterial).clone(); floor.color.setHex(0x9a7060)
  return buildLabyrinth(c, {
    cols: 9, rows: 9,
    wallMat: wall, floorMat: floor,
    chambers: [[1, 1, 2, 2], [5, 2, 2, 2], [2, 5, 2, 2], [6, 6, 3, 3]], // the last is the boss hall (far corner)
    chestPrefix: 'dchest-5',
    mobKinds: ['hellhound', 'hellhound', 'dreadKnight', 'shadowBear'], mobCount: 14,
    bossKind: 'abyssalTitan',
    veinKinds: ['gold', 'iron', 'stone'], veinCount: 5, // the first gold shows this deep
    // KING'S SORREL first appears here — deepest cells first, so it sits far
    // in. This is the floor that unlocks permanent elixirs at all.
    plantKinds: ['kingsSorrel', 'healHerb', 'manaHerb', 'swiftLeaf', 'healHerb'], plantCount: 7
  })
}

// ══ FLOOR 6 — the MYCELIUM DEEPS: a vast bioluminescent fungal grotto maze ══
const buildFloor6Fungal = (c: Ctx): { entrance: DungeonPortal; exit: DungeonPortal } => {
  const wall = (tiledMaterial('cave-rock', 3, 2) as THREE.MeshBasicMaterial).clone(); wall.color.setHex(0x5c5a7c) // cool violet-grey living stone
  const floor = (tiledMaterial('cave-floor', 18, 18) as THREE.MeshBasicMaterial).clone(); floor.color.setHex(0x566e66) // damp teal loam
  return buildLabyrinth(c, {
    cols: 11, rows: 11, // the biggest, most tangled maze yet
    wallMat: wall, floorMat: floor,
    lightMode: 'crystal', // lit by living crystals + glowing mushrooms, not fire
    chambers: [[1, 1, 2, 2], [7, 2, 3, 2], [2, 7, 2, 3], [5, 5, 2, 2], [8, 8, 3, 3]], // last = boss hall
    chestPrefix: 'dchest-6',
    mobKinds: ['sporeling', 'sporeling', 'myconid', 'dragonfly'], mobCount: 22,
    bossKind: 'sporeColossus',
    veinKinds: ['gold', 'stone'], veinCount: 5,
    // the fungal deeps grow the mana line best — and the first tier-3 plants
    plantKinds: ['kingsSorrel', 'manaRoot', 'manaHerb', 'healHerb', 'manaHerb', 'swiftLeaf'], plantCount: 8
  })
}

// ══ FLOOR 7 — the CALDERA: an open volcano crater crossed by seas of lava ══
/** A raised obsidian spire (dark craggy cone) — cover + landmark in the crater. */
const addObsidianSpire = (c: Ctx, x: number, z: number, h: number): void => {
  const seed = x * 4.1 + z * 7.7 + h
  const cone = new THREE.Mesh(craggyConeGeo(h * 0.34, h, 9, 0.5, seed), basaltMat)
  cone.position.set(x, h / 2, z)
  cone.rotation.y = c.rnd() * Math.PI
  cone.scale.set(1, 1, 0.85 + c.rnd() * 0.25)
  c.group.add(cone)
  groundShadow(c.group, x, z, h * 0.3, 0.5)
  c.colliders.push({ x0: x - h * 0.24, z0: z - h * 0.24, x1: x + h * 0.24, z1: z + h * 0.24 })
}
/** A sea of molten lava: a self-luminous surface + warm glow pools + rising
 *  flames, and a DAMAGE HAZARD (standing in it burns for high repeating damage).
 *  Non-colliding — the player can dash across at their peril. */
const lavaSea = (c: Ctx, x0: number, z0: number, x1: number, z1: number): void => {
  const lx0 = Math.min(x0, x1), lz0 = Math.min(z0, z1), lx1 = Math.max(x0, x1), lz1 = Math.max(z0, z1)
  const cx = (lx0 + lx1) / 2, cz = (lz0 + lz1) / 2, w = lx1 - lx0, d = lz1 - lz0
  const mat = tiledMaterial('lava', Math.max(1, w / 5), Math.max(1, d / 5))
  c.floorPatch(cx, cz, w, d, mat, 0.06) // molten surface, just above the crater floor
  c.hazards.push({ x0: lx0, z0: lz0, x1: lx1, z1: lz1 })
  // warm light pools so the lava lights the surrounding rock (it's the level's light)
  const cols = Math.max(1, Math.round(w / 6)), rows = Math.max(1, Math.round(d / 6))
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++)
    lightPool(c.group, lx0 + w * ((i + 0.5) / cols), lz0 + d * ((j + 0.5) / rows), 4.6, 0xff7a1e, 0.62)
  // flames + bubbling embers licking off the surface
  const flames = 1 + Math.floor((w * d) / 70)
  for (let i = 0; i < flames; i++) {
    const f = buildFire(c.group, lx0 + c.rnd() * w, lz0 + c.rnd() * d, 0.5 + c.rnd() * 0.6)
    f.position.y = 0.12
  }
}
const buildFloor7Volcano = (c: Ctx): { entrance: DungeonPortal; exit: DungeonPortal } => {
  const S = 1.42 // ≈ DOUBLE the crater area vs the original (each axis × √2)
  const P = (v: number): number => v * S // scale a layout coordinate to the enlarged crater
  const X = 30 * S, ZN = -60 * S, ZS = 2 // crater extents (entrance south at +z, boss north at −z)
  const cxAll = 0, czAll = (ZN + ZS) / 2, w = X * 2, d = ZS - ZN
  // the crater floor (cooled basalt crust) + a tall dark magma-chamber ceiling
  c.floorPatch(cxAll, czAll, w + 4, d + 4, magmaFloorMat)
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(w + 4, d + 4), (basaltMat as THREE.MeshBasicMaterial).clone())
  ;(ceil.material as THREE.MeshBasicMaterial).color.setHex(0x1a1210)
  ceil.rotation.x = Math.PI / 2; ceil.position.set(cxAll, 9, czAll); c.group.add(ceil)
  // craggy crater walls all round (tall basalt cliffs)
  c.wall(-X, ZS, X, ZS, 7, basaltMat) // south
  c.wall(-X, ZN, X, ZN, 7, basaltMat) // north
  c.wall(-X, ZN, -X, ZS, 7, basaltMat) // west
  c.wall(X, ZN, X, ZS, 7, basaltMat) // east
  // ── the SEAS OF LAVA: broad molten lakes leaving winding rock isthmuses ──
  lavaSea(c, -X + 1, P(-6), P(6), P(-20)) // west lake near the entrance
  lavaSea(c, P(12), P(-4), X - 1, P(-22)) // east lake, offset so a rock neck runs between
  lavaSea(c, P(-18), P(-26), P(10), P(-38)) // a great central sea mid-crater
  lavaSea(c, P(16), P(-30), X - 1, P(-46)) // east channel deeper in
  lavaSea(c, -X + 1, P(-34), P(-8), P(-50)) // west channel deeper in
  // obsidian spires + boulders as cover / navigation obstacles along the paths
  for (const [sx, sz, h] of [[8, -3, 4.5], [-9, -22, 5], [11, -25, 3.6], [-14, -44, 4.2], [13, -48, 4.8], [0, -14, 3.4], [-20, -10, 4.2], [22, -40, 4.6]] as const) addObsidianSpire(c, P(sx), P(sz), h)
  for (const [bx, bz] of [[-6, -3], [4, -24], [-11, -40], [9, -52], [-2, -30], [18, -16], [-22, -48]] as const) addBoulder(c, P(bx), P(bz), 0.9 + c.rnd() * 0.6)
  // a few braziers to punctuate the safe rock paths with extra firelight
  for (const [tx, tz] of [[-4, -2], [10, -14], [-20, -30], [2, -44], [22, -20], [-14, -52]] as const) addBrazier(c, P(tx), P(tz))
  // ── the BOSS ISLE: a raised obsidian platform ringed by a lava moat, reached
  //    by a single land bridge from the north. The moat is split into two lakes
  //    so the central bridge column stays lava-free (never burns) ──
  lavaSea(c, P(-12), P(-50), P(-4), P(-58)) // west half of the moat
  lavaSea(c, P(4), P(-50), P(12), P(-58)) // east half of the moat
  c.floorPatch(0, P(-56), P(12), P(8), (magmaFloorMat as THREE.MeshBasicMaterial).clone(), 0.09) // the isle itself
  c.floorPatch(0, P(-53.5), P(9), P(10), (magmaFloorMat as THREE.MeshBasicMaterial).clone(), 0.08) // the wide land bridge
  // portals: entrance (south, blue) + exit on the boss isle (violet). The exit
  // sits DEEP on the isle so the screening boulders in front never overlap its
  // arch (they'd clip into the gate if it sat any closer to the approach).
  const entrance = { x: 0, z: 0 }, exit = { x: 0, z: P(-58.5) }
  c.portal(entrance.x, entrance.z, 0x3aa0ff)
  c.portal(exit.x, exit.z, 0xff5a2a) // molten-orange exit gate
  // ── BOULDER BARRIERS screening the approach to the exit gate — set a clear
  //    stride SOUTH of the arch so nothing pokes into the portal; you weave
  //    between them to round the rock and reach the gate ──
  addBoulder(c, 0, P(-55.4), 2.4) // the main screen, dead-centre on the approach
  addBoulder(c, -4.6, P(-55.0), 1.9) // two flanks; you weave through the gaps
  addBoulder(c, 4.6, P(-55.0), 1.9)
  // monsters prowling the (now larger) crater, spread from shallow to deep
  const mobKinds: MonsterKind[] = ['magmaHound', 'magmaHound', 'emberWraith']
  const mobSpots: Array<[number, number]> = [[10, -8], [-12, -12], [4, -18], [-6, -28], [14, -34], [-16, -40], [8, -42], [-4, -46], [12, -20], [-10, -32], [-20, -18], [20, -12], [18, -44], [-22, -38]]
  mobSpots.forEach(([mx, mz], k) => c.monsters.push({ id: `m${k + 1}`, x: P(mx), z: P(mz), kind: mobKinds[k % mobKinds.length]! }))
  // the crater stays a pure fire floor — magma hounds (fodder) and ember wraiths.
  // The orc scout/shaman that used to wander in were pruned: orcs read as
  // off-theme on the lava, so the floor keeps a clean two-kind volcanic roster.
  // the BOSS guarding the gate, flanked by braziers, with a valuable hoard behind
  c.monsters.push({ id: 'boss', x: 0, z: P(-53.6), kind: 'moltenColossus' })
  addBrazier(c, -2.7, P(-53.2)); addBrazier(c, 2.7, P(-53.2))
  c.chests.push({ id: 'dchest-7-boss', x: 2.2, z: P(-59.4), valuable: true }) // hoard tucked behind the gate
  // hidden hoards tucked on the deep rock isthmuses (clear of spires + lava)
  c.chests.push({ id: 'dchest-7-h0', x: P(11), z: P(-46), valuable: true })
  c.chests.push({ id: 'dchest-7-r0', x: P(14), z: P(-28), valuable: false })
  c.forage.push({ kind: 'mushroomRed', x: P(-8), z: P(-3) }, { kind: 'mushroomCave', x: P(13), z: P(-42) })
  // deep: tier 3 only. The Caldera's heat grows the fire-root line best.
  c.forage.push({ kind: 'healRoot', x: P(-14), z: P(-20) }, { kind: 'manaRoot', x: P(10), z: P(-14) },
    { kind: 'manaRoot', x: P(-5), z: P(-50) }, { kind: 'healRoot', x: P(16), z: P(-56) })
  // KING'S SORREL — the gate on every permanent elixir. Two on this floor, hand
  // placed and never rolled, so a run either finds them or does not. See
  // alchemy-job.md for why the perm plant is deep-only.
  c.forage.push({ kind: 'kingsSorrel', x: P(-17), z: P(-45) }, { kind: 'kingsSorrel', x: P(15), z: P(-8) })
  // gold seams baked out of the crater rock — all on SAFE crust: the two southern
  // shelves, the rock neck between the entrance lakes, and the deep west bank
  c.vein(-20, -2, 'gold')
  c.vein(20, -2, 'stone')
  c.vein(13, -18, 'stone') // the isthmus between the west and east lakes
  c.vein(-38, -42, 'gold') // the deep west bank, between the central sea and the west channel
  c.bounds = { x0: -X + 0.8, z0: ZN + 0.8, x1: X - 0.8, z1: ZS - 0.8 }
  return { entrance, exit }
}

// ══ FLOOR 8 — the FROZEN WASTE: an open glacial basin crossed by frozen seas ══
/** A rime-glazed ice boulder / small berg (craggy block, ice-rock textured). */
const addIceBoulder = (c: Ctx, x: number, z: number, r: number, collide = true): void => {
  const m = new THREE.Mesh(craggyRockGeo(r, 1, 0.5, x * 5.9 + z * 11.3 + r), iceRockMat)
  m.position.set(x, r * 0.55, z)
  m.rotation.set(c.rnd() * Math.PI, c.rnd() * Math.PI, c.rnd() * Math.PI)
  m.scale.set(1, 0.66 + c.rnd() * 0.4, 1)
  c.group.add(m)
  if (r > 0.5) groundShadow(c.group, x, z, r * 0.95, 0.4) // ground the bigger bergs
  if (collide) c.colliders.push({ x0: x - r * 0.7, z0: z - r * 0.7, x1: x + r * 0.7, z1: z + r * 0.7 })
}
/** A jagged ICE SPIRE — a translucent shard rising off the ice (cover + accent). */
const addIceSpire = (c: Ctx, x: number, z: number, h: number): void => {
  const seed = x * 4.7 + z * 6.9 + h
  const cone = new THREE.Mesh(craggyConeGeo(h * 0.3, h, 8, 0.44, seed), iceRockMat)
  cone.position.set(x, h / 2, z)
  cone.rotation.y = c.rnd() * Math.PI
  cone.scale.set(1, 1, 0.8 + c.rnd() * 0.3)
  c.group.add(cone)
  const spur = new THREE.Mesh(craggyConeGeo(h * 0.17, h * 0.6, 7, 0.5, seed + 4), iceRockMat)
  spur.position.set(x + (c.rnd() - 0.5) * h * 0.3, h * 0.3, z + (c.rnd() - 0.5) * h * 0.3)
  spur.rotation.y = c.rnd() * Math.PI
  c.group.add(spur)
  groundShadow(c.group, x, z, h * 0.24, 0.4)
  c.colliders.push({ x0: x - h * 0.2, z0: z - h * 0.2, x1: x + h * 0.2, z1: z + h * 0.2 })
}
/** A FROZEN SEA: a glassy ice sheet laid on the basin floor + a cold sheen glow,
 *  and a FREEZING HAZARD (standing on the cracked ice chills the player for high
 *  repeating damage). Non-colliding — you can dash across at your peril. */
const frozenSea = (c: Ctx, x0: number, z0: number, x1: number, z1: number): void => {
  const lx0 = Math.min(x0, x1), lz0 = Math.min(z0, z1), lx1 = Math.max(x0, x1), lz1 = Math.max(z0, z1)
  const cx = (lx0 + lx1) / 2, cz = (lz0 + lz1) / 2, w = lx1 - lx0, d = lz1 - lz0
  const mat = tiledMaterial('frozen-sea', Math.max(1, w / 6), Math.max(1, d / 6))
  c.floorPatch(cx, cz, w, d, mat, 0.05) // glassy ice, a hair above the snow
  c.hazards.push({ x0: lx0, z0: lz0, x1: lx1, z1: lz1 })
  // cool sheen pools so the ice reads as luminous glass against the snow
  const cols = Math.max(1, Math.round(w / 8)), rows = Math.max(1, Math.round(d / 8))
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++)
    lightPool(c.group, lx0 + w * ((i + 0.5) / cols), lz0 + d * ((j + 0.5) / rows), 4.0, 0x8fc8f0, 0.32)
  // a few small floes frozen into the surface (non-colliding — walkable ice)
  const floes = 1 + Math.floor((w * d) / 130)
  for (let i = 0; i < floes; i++) addIceBoulder(c, lx0 + c.rnd() * w, lz0 + c.rnd() * d, 0.28 + c.rnd() * 0.4, false)
}
const buildFloor8Glacier = (c: Ctx): { entrance: DungeonPortal; exit: DungeonPortal } => {
  const X = 34, ZS = 4, ZN = -66 // basin extents (entrance south +z, exit cove far north −z)
  const cxAll = 0, czAll = (ZS + ZN) / 2, w = X * 2, d = ZS - ZN
  c.floorPatch(cxAll, czAll, w + 4, d + 4, iceFloorMat) // the wind-packed glacial snow floor
  // an ICE WALL that TILES the crystal texture per-metre (a fresh material whose
  // repeat scales with the wall's length/height) instead of stretching one copy
  // across the whole span — the fix for the smeared, streaky cliffs.
  const ICE_TILE = 5.5 // metres of wall per texture tile (bigger facets, less obvious repeat)
  const iceWall = (x0: number, z0: number, x1: number, z1: number, h: number): void => {
    const len = Math.hypot(x1 - x0, z1 - z0) + 1
    const mat = tiledMaterial('ice-rock', Math.max(1, Math.round(len / ICE_TILE)), Math.max(1, Math.round(h / ICE_TILE)))
    c.wall(x0, z0, x1, z1, h, mat)
  }
  // craggy ice cliff walls boxing the basin in on all four sides
  iceWall(-X, ZS, X, ZS, 8) // south
  iceWall(-X, ZN, X, ZN, 8) // north
  iceWall(-X, ZN, -X, ZS, 8) // west
  iceWall(X, ZN, X, ZS, 8) // east
  // background ice mountains ringing the basin (snow-capped crags on the skyline).
  // Kept well OUTSIDE the basin corners (~49 m out) so no peak collider ever
  // intrudes onto the playfield — they read as a distant range over the cliffs.
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2
    const px = Math.cos(a) * (54 + c.rnd() * 14), pz = czAll + Math.sin(a) * (52 + c.rnd() * 12)
    addSnowyPeak(c, px, pz, 5 + c.rnd() * 6, 14 + c.rnd() * 11)
  }
  // ── ICE-MOUNTAIN RIDGES splitting the basin: a solid, view-blocking wall core
  //    crested with snow-capped peaks so it reads as a mountain spine, not a box.
  //    Their offset gaps force a winding path — and hide the exit cove from view ──
  const ridge = (x0: number, x1: number, rz: number): void => {
    iceWall(x0, rz, x1, rz, 10) // solid occluding + colliding core (taller than the portal), tiled crisp
    const n = Math.max(2, Math.round((x1 - x0) / 4))
    for (let i = 0; i <= n; i++) addSnowyPeak(c, x0 + ((x1 - x0) * i) / n, rz + (c.rnd() - 0.5) * 1.6, 3.4 + c.rnd() * 2.2, 9 + c.rnd() * 4)
  }
  // RIDGE #1 (z=-24): seals the straight view north; the ONLY gap is on the east
  //   (x[14,22]) — so nothing in the northern basin is visible from the entrance
  ridge(-X, 14, -24)
  ridge(22, X, -24)
  // RIDGE #2 (z=-44): covers centre + east, gap on the WEST (x[-X,-10]) — the path
  //   must double back west to reach the hidden cove
  ridge(-10, X, -44)
  // ── the FROZEN SEAS: freezing hazards shaping the winding snow path ──
  frozenSea(c, -X + 1, -22, -6, -6) // south-west sea — steers you east off the entrance
  frozenSea(c, 20, -20, X - 1, -6) // south-east sea — leaves a central lane up to the gap
  frozenSea(c, -4, -42, 18, -28) // behind ridge #1 — steers the path west toward the cove
  frozenSea(c, 8, -62, X - 1, -46) // north-east sea — dead water past the west path
  // ── decorative ice: bergs, spires, frozen snags + ice-crystal clusters ──
  for (const [bx, bz, br] of [[-16, -14, 1.3], [10, -18, 1.1], [24, -12, 1.4], [-20, -34, 1.2], [6, -36, 1.0], [-14, -50, 1.3], [-28, -56, 1.1], [4, -54, 1.2]] as const) addIceBoulder(c, bx, bz, br)
  for (const [sx, sz, sh] of [[-8, -10, 4.4], [16, -14, 3.6], [-22, -30, 4.8], [12, -38, 4.0], [-26, -48, 4.6], [-10, -58, 3.8]] as const) addIceSpire(c, sx, sz, sh)
  for (const [dx, dz] of [[-24, -10], [20, -30], [-6, -46], [-30, -40], [26, -52]] as const) addDeadTree(c, dx, dz, 1.0)
  for (const [kx, kz] of [[-18, -18], [14, -32], [-24, -52], [8, -10], [-4, -40]] as const) addCrystals(c, kx, kz, 1.2)
  // wind-packed snow drifts gathering against the ridges + the cove
  for (const [x, z, sw, sd] of [[-4, -26, 7, 4], [6, -46, 6, 4], [-22, -60, 8, 5], [0, -2, 6, 4]] as const) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(sw, sd), snowDriftMat); m.rotation.x = -Math.PI / 2; m.rotation.z = c.rnd(); m.position.set(x, 0.04, z); c.group.add(m)
  }
  // explorers' fires marking the safe route across the ice (also the level's warm light)
  for (const [tx, tz] of [[0, -3], [15, -20], [17, -30], [-8, -40], [-20, -50]] as const) addBrazier(c, tx, tz)
  // portals: entrance (south, blue) + the exit hidden in the NW cove (icy cyan)
  const entrance = { x: 0, z: 2 }, exit = { x: -22, z: -58 }
  c.portal(entrance.x, entrance.z, 0x3aa0ff)
  c.portal(exit.x, exit.z, 0x8fe0ff)
  // ice bergs framing the cove mouth (clear of the gate + the hoard behind it)
  addIceBoulder(c, -13, -54, 1.8)
  addIceBoulder(c, -30, -52, 1.6)
  // monsters prowling the waste — ice wolves range wide, ice bears hold the deeper ground
  const mobSpots: Array<[number, number, MonsterKind]> = [
    [-14, -8, 'iceWolf'], [12, -10, 'iceWolf'], [4, -16, 'iceBear'],
    [17, -27, 'iceWolf'], [-2, -34, 'iceBear'], [-16, -30, 'iceWolf'],
    [2, -40, 'iceWolf'], [-18, -46, 'iceBear'], [-8, -50, 'iceWolf'],
    [-28, -48, 'iceWolf'], [-14, -54, 'iceBear']
  ]
  mobSpots.forEach(([mx, mz, mk], k) => c.monsters.push({ id: `m${k + 1}`, x: mx, z: mz, kind: mk }))
  // the ICE GOLEM guarding the cove, flanked by braziers, a rich hoard behind the gate
  c.monsters.push({ id: 'boss', x: -22, z: -53, kind: 'iceGolem' })
  addBrazier(c, -25, -52.6); addBrazier(c, -19, -52.6)
  c.chests.push({ id: 'dchest-8-boss', x: -26, z: -61, valuable: true }) // hoard tucked behind the gate
  // hidden hoard tucked in the deep east pocket behind ridge #1 (off the main path)
  c.chests.push({ id: 'dchest-8-h0', x: 28, z: -38, valuable: true })
  c.chests.push({ id: 'dchest-8-r0', x: 30, z: -30, valuable: false })
  c.chests.push({ id: 'dchest-8-a', x: -30, z: -2, valuable: false })
  c.forage.push({ kind: 'mushroomCave', x: -20, z: -4 }, { kind: 'herb', x: 22, z: -40 })
  c.forage.push({ kind: 'healRoot', x: -26, z: -18 }, { kind: 'manaRoot', x: 24, z: -12 },
    { kind: 'healRoot', x: 8, z: -52 }, { kind: 'manaRoot', x: -10, z: -58 })
  c.forage.push({ kind: 'kingsSorrel', x: -28, z: -46 })
  // seams thawed out of the basin's west wall — the deepest one sits in the
  // Ice Golem's cove, so the richest gold on the floor is the boss's to guard
  c.vein(-26, -2, 'stone')
  c.vein(8, -2, 'stone')
  c.vein(-30, -34, 'gold') // west bank, between the south sea and ridge #2
  c.vein(-30, -62, 'gold') // in the cove, under the Ice Golem's nose
  c.bounds = { x0: -X + 0.8, z0: ZN + 0.8, x1: X - 0.8, z1: ZS - 0.8 }
  return { entrance, exit }
}

// ══ GUILD RANK-UP CHALLENGES — themed trials reusing the labyrinth engine:
//    a trial LABYRINTH, a BANDIT stockade-camp, or a BEAST den. Reaching the
//    exit portal (past the guardian) clears the trial and ranks you up. ══
export type ChallengeType = 'labyrinth' | 'bandit' | 'beast'
interface ChallengeDef {
  theme: DungeonWorld['theme']; cols: number; rows: number
  wall: THREE.Material; floor: THREE.Material
  chambers: Array<[number, number, number, number]>
  mobKinds: MonsterKind[]; mobCount: number; boss: MonsterKind
}
const challengeDef = (type: ChallengeType, tier: number): ChallengeDef => {
  const n = Math.min(11, 6 + tier * 2) // grid grows with tier
  if (type === 'bandit') {
    // a stockade CAMP: a timber-walled compound (mostly open) full of bandits
    return {
      theme: 'crypt', cols: n, rows: n,
      wall: tiledMaterial('wall-planks', 3, 2),
      floor: (tiledMaterial('cave-floor', 14, 14) as THREE.MeshBasicMaterial).clone(),
      chambers: [[0, 0, n, Math.ceil(n / 2)], [1, Math.ceil(n / 2), n - 2, Math.floor(n / 2) - 1]], // wide open compound
      mobKinds: tier >= 3 ? ['marauder', 'marauder', 'dreadKnight'] : tier === 2 ? ['bandit', 'marauder', 'stalker'] : ['bandit', 'bandit', 'stalker'],
      mobCount: 10 + tier * 4, boss: tier >= 3 ? 'dreadKnight' : 'marauder'
    }
  }
  if (type === 'beast') {
    // a beast DEN: a rough cave warren of wargs, ogres and hounds
    return {
      theme: 'cave', cols: n, rows: n,
      wall: (tiledMaterial('cave-rock', 3, 2) as THREE.MeshBasicMaterial).clone(),
      floor: tiledMaterial('cave-floor', 14, 14),
      chambers: [[1, 1, 2, 2], [Math.floor(n / 2), Math.floor(n / 2), 2, 2], [n - 3, n - 3, 3, 3]],
      mobKinds: tier >= 2 ? ['hellhound', 'warg', 'ogre'] : ['warg', 'warg', 'ogre'],
      mobCount: 12 + tier * 4, boss: tier >= 2 ? 'hellhound' : 'ogre'
    }
  }
  // a trial LABYRINTH: a tight dressed-stone maze ending at a guardian
  return {
    theme: 'crypt', cols: n, rows: n,
    wall: tiledMaterial('wall-stone', 3, 2),
    floor: tiledMaterial('cave-floor', 12, 12),
    chambers: [[1, 1, 2, 2], [n - 3, n - 3, 3, 3]],
    mobKinds: tier >= 2 ? ['revenant', 'wight', 'dreadKnight'] : ['wight', 'wight', 'revenant'],
    mobCount: 8 + tier * 3, boss: tier >= 2 ? 'dreadKnight' : 'revenant'
  }
}
export const buildChallenge = (type: ChallengeType, tier: number): DungeonWorld => {
  const c = makeCtx((type.charCodeAt(0) * 977 + tier * 41 + 13) | 0, `ch-${type}-${tier}`)
  const d = challengeDef(type, tier)
  const ends = buildLabyrinth(c, {
    cols: d.cols, rows: d.rows, wallMat: d.wall, floorMat: d.floor, chambers: d.chambers,
    chestPrefix: `ch-${type}`, mobKinds: d.mobKinds, mobCount: d.mobCount, bossKind: d.boss
  })
  return {
    group: c.group, colliders: c.colliders, billboards: c.billboards, shardSpots: [],
    npcPos: new THREE.Vector3(0, 0, 0), waterTexture: null, bounds: c.bounds,
    floor: 0, theme: d.theme, entrance: ends.entrance, exit: ends.exit,
    monsters: c.monsters, chests: c.chests, torches: c.torches, pois: c.pois, forage: c.forage,
    veins: c.veins, trees: c.trees, hazards: c.hazards, slowZones: c.slowZones, traps: c.traps, keyDrops: c.keyDrops,
    props: c.props
  }
}

// ══ FLOOR 9 — the ROTTING MIRE ═══════════════════════════════════════════════
/** An old, half-rotten swamp tree: a gnarled leaning mossy trunk crowned by a
 *  bare dead canopy — or, sometimes, a fallen mossy log across the ground. */
const addRottenTree = (c: Ctx, x: number, z: number, s = 1): void => {
  if (c.rnd() < 0.16) {
    const len = (3 + c.rnd() * 3) * s, a = c.rnd() * Math.PI
    const log = box(c.group, null, x, 0.34 * s, z, len, 0.7 * s, 0.7 * s, swampRockMat)
    log.rotation.y = a
    c.colliders.push({ x0: x - len * 0.4, z0: z - len * 0.4, x1: x + len * 0.4, z1: z + len * 0.4 })
    groundShadow(c.group, x, z, len * 0.45, 0.4)
    return
  }
  const h = (3.4 + c.rnd() * 2.6) * s
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.2 * s, 0.44 * s, h, 7), swampRockMat)
  trunk.position.set(x, h / 2, z)
  trunk.rotation.z = (c.rnd() - 0.5) * 0.5 // it leans, half-toppled
  trunk.rotation.y = c.rnd() * Math.PI
  c.group.add(trunk)
  crossSprite(c.group, 'dead-tree', x, z, (2.6 + c.rnd()) * s, (3.6 + c.rnd()) * s, c.rnd() * Math.PI)
  c.colliders.push({ x0: x - 0.4 * s, z0: z - 0.4 * s, x1: x + 0.4 * s, z1: z + 0.4 * s })
  groundShadow(c.group, x, z, 1.1 * s, 0.5)
}
/** A stagnant BOG LAKE: murky green water laid on the mud + a sickly sheen, and a
 *  SLOW ZONE — wading through drags the player to a crawl. Non-colliding (you can
 *  cross at the cost of speed, monsters closing in while you slog). */
const swampLake = (c: Ctx, x0: number, z0: number, x1: number, z1: number): void => {
  const lx0 = Math.min(x0, x1), lz0 = Math.min(z0, z1), lx1 = Math.max(x0, x1), lz1 = Math.max(z0, z1)
  const cx = (lx0 + lx1) / 2, cz = (lz0 + lz1) / 2, w = lx1 - lx0, d = lz1 - lz0
  c.floorPatch(cx, cz, w, d, swampWaterMat, 0.05) // murky water, a hair above the mud
  c.slowZones.push({ x0: lx0, z0: lz0, x1: lx1, z1: lz1 })
  const cols = Math.max(1, Math.round(w / 8)), rows = Math.max(1, Math.round(d / 8))
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++)
    lightPool(c.group, lx0 + w * ((i + 0.5) / cols), lz0 + d * ((j + 0.5) / rows), 4.0, 0x3f6a2a, 0.3)
  const snags = 1 + Math.floor((w * d) / 120)
  for (let i = 0; i < snags; i++) addBoulder(c, lx0 + c.rnd() * w, lz0 + c.rnd() * d, 0.3 + c.rnd() * 0.4, false)
}
/** A hidden bog SNARE: a scummy quickmud pool — stepping inside traps the player
 *  until they struggle free (see the scene's trap handler). A faint green rim
 *  gives a wary player a chance to spot and skirt it. */
const addBogTrap = (c: Ctx, x: number, z: number): void => {
  const r = 1.5
  const disc = new THREE.Mesh(new THREE.CircleGeometry(r, 16), new THREE.MeshBasicMaterial({ color: 0x231d13, transparent: true, opacity: 0.9, depthWrite: false, ...DECAL_OFFSET }))
  disc.rotation.x = -Math.PI / 2
  disc.position.set(x, 0.06, z)
  c.group.add(disc)
  lightPool(c.group, x, z, r * 1.25, 0x5a7a33, 0.22)
  c.traps.push({ x, z, r })
}
const buildFloor9Swamp = (c: Ctx): { entrance: DungeonPortal; exit: DungeonPortal } => {
  const X = 37, ZS = 4, ZN = -73 // basin ~20% larger than the frozen waste (X 34→37, depth 70→77)
  const czAll = (ZS + ZN) / 2, w = X * 2, d = ZS - ZN
  c.floorPatch(0, czAll, w + 4, d + 4, swampFloorMat) // wet mossy mud
  const bank = (x0: number, z0: number, x1: number, z1: number, h = 7): void => {
    const len = Math.hypot(x1 - x0, z1 - z0) + 1
    const m = (tiledMaterial('moss-rock', Math.max(1, Math.round(len / 5)), Math.max(1, Math.round(h / 5))) as THREE.MeshBasicMaterial).clone()
    m.color.setHex(0x515a3a)
    c.wall(x0, z0, x1, z1, h, m)
  }
  bank(-X, ZS, X, ZS); bank(-X, ZN, X, ZN); bank(-X, ZN, -X, ZS); bank(X, ZN, X, ZS)

  // murky bog lakes shaping a winding path (wading them drags you to a crawl)
  swampLake(c, -X + 1, -26, -6, -6)
  swampLake(c, 18, -24, X - 1, -6)
  swampLake(c, -8, -48, 20, -32)
  swampLake(c, -X + 1, -64, -14, -46)
  swampLake(c, 10, -70, X - 1, -52)

  // two rotten-tree ridges with offset gaps force the path to wind
  const treeRidge = (rx0: number, rx1: number, rz: number): void => {
    const n = Math.max(3, Math.round((rx1 - rx0) / 3))
    for (let i = 0; i <= n; i++) addRottenTree(c, rx0 + ((rx1 - rx0) * i) / n, rz + (c.rnd() - 0.5) * 1.6, 1.1 + c.rnd() * 0.5)
  }
  treeRidge(-X, 12, -26) // gap on the east (x[12,20])
  treeRidge(20, X, -26)
  treeRidge(-8, X, -46) // gap on the west (x[-X,-8])

  // a LOT of old rotten trees scattered across the mire (clear of the portals)
  for (let k = 0; k < 34; k++) {
    const x = -X + 2 + c.rnd() * (w - 4), z = ZN + 3 + c.rnd() * (d - 6)
    if (Math.hypot(x, z - 2) < 6 || Math.hypot(x + 24, z + 66) < 6) continue
    addRottenTree(c, x, z, 0.9 + c.rnd() * 0.7)
  }

  // hidden bog snares on the walking lanes between the lakes
  for (const [tx, tz] of [[6, -14], [-2, -10], [14, -18], [-14, -34], [4, -38], [-20, -52], [-6, -58], [12, -42], [-12, -20]] as const) addBogTrap(c, tx, tz)

  // mossy boulders for cover + texture
  for (const [bx, bz, br] of [[-16, -14, 1.3], [10, -18, 1.1], [24, -12, 1.4], [-20, -34, 1.2], [6, -36, 1.0], [-14, -50, 1.3], [-28, -56, 1.1], [4, -56, 1.2]] as const) addBoulder(c, bx, bz, br)

  // sickly will-o'-the-wisp braziers lighting the safe route
  for (const [tx, tz] of [[0, -3], [13, -16], [16, -30], [-8, -40], [-20, -54]] as const) addBrazier(c, tx, tz)

  const entrance = { x: 0, z: 2 }, exit = { x: -24, z: -66 }
  c.portal(entrance.x, entrance.z, 0x66aa3a) // sickly swamp-green
  c.portal(exit.x, exit.z, 0x9fe08a)

  // monsters — swamprats swarm the shallows (the fodder), harpies harry from
  // above, and great armored Marsh Saurians batter up out of the mud. The bog
  // golem is now a BOSS-only encounter holding the hidden exit cove (it no longer
  // doubles as a mid-mire mob), keeping the floor to a clean three-kind roster.
  const mobSpots: Array<[number, number, MonsterKind]> = [
    [-12, -8, 'swamprat'], [12, -10, 'swamprat'], [4, -16, 'saurian'], [-18, -12, 'swamprat'],
    [17, -27, 'harpy'], [-16, -30, 'swamprat'], [2, -30, 'saurian'],
    [2, -40, 'swamprat'], [-18, -44, 'harpy'], [-8, -50, 'swamprat'], [-26, -48, 'swamprat'],
    [8, -44, 'saurian'], [-14, -58, 'harpy'], [16, -40, 'swamprat']
  ]
  mobSpots.forEach(([mx, mz, mk], k) => c.monsters.push({ id: `m${k + 1}`, x: mx, z: mz, kind: mk }))
  c.monsters.push({ id: 'boss', x: -24, z: -61, kind: 'swampGolem' })
  addBrazier(c, -27, -60.6); addBrazier(c, -21, -60.6)

  // chests — the valuable ones become pickable locks (see applyFloorLocks)
  c.chests.push({ id: 'dchest-9-boss', x: -28, z: -69, valuable: true }) // hoard behind the gate
  c.chests.push({ id: 'dchest-9-h0', x: 30, z: -40, valuable: true }) // hidden east pocket
  c.chests.push({ id: 'dchest-9-r0', x: 30, z: -14, valuable: false })
  c.chests.push({ id: 'dchest-9-a', x: -30, z: -2, valuable: false })

  c.forage.push({ kind: 'mushroomBrown', x: -20, z: -4 }, { kind: 'herb', x: 22, z: -40 }, { kind: 'mushroomRed', x: -6, z: -30 })
  c.forage.push({ kind: 'healRoot', x: -24, z: -14 }, { kind: 'manaRoot', x: 26, z: -20 },
    { kind: 'healRoot', x: 12, z: -56 }, { kind: 'manaRoot', x: -14, z: -50 })
  // the mire hides the last of them — the deepest floor, the densest sorrel
  c.forage.push({ kind: 'kingsSorrel', x: -30, z: -34 }, { kind: 'kingsSorrel', x: 28, z: -48 })
  // seams in the mire's dry banks — never in a bog lake, where you couldn't swing
  c.vein(-26, -2, 'stone')
  c.vein(10, -2, 'stone')
  c.vein(30, -30, 'gold') // the east bank pocket behind the first tree ridge
  c.vein(-30, -68, 'gold') // the deep cove past the boss
  c.bounds = { x0: -X + 0.8, z0: ZN + 0.8, x1: X - 0.8, z1: ZS - 0.8 }
  return { entrance, exit }
}

// ══ FLOOR 10 — the CYCLOPS HIGHLANDS ═════════════════════════════════════════
// A forested mountain shelf: winding paths threaded between BIG boulders and
// pine stands climb north to a walled BOSS ARENA. Both arena entries carry
// raised portcullis GATES the scene slams down the moment the player steps in
// (no fleeing the Cyclops); the arena's north wall hides a sealed stone DOOR
// that only grinds open once the boss is dead, revealing the portal room down
// to the (future) 11th floor.
export const CYCLOPS_F10 = {
  /** Stepping inside this rect (boss alive) drops both entry gates. */
  arenaTrigger: { x0: -11, z0: -69, x1: 11, z1: -51 } as Aabb,
  /** The two arena entry gaps + their portcullis colliders (added when dropped). */
  gates: [
    { prop: 'cy-gate-w', x: -7, z: -48, collider: { x0: -9.4, z0: -48.7, x1: -4.6, z1: -47.3 } as Aabb },
    { prop: 'cy-gate-e', x: 7, z: -48, collider: { x0: 4.6, z0: -48.7, x1: 9.4, z1: -47.3 } as Aabb }
  ],
  /** How far a raised gate hangs above the gap (scene animates y → 0). */
  gateRaisedY: 4.3,
  /** The sealed boss door in the arena's north wall (collider held by the
   *  scene while closed; the slab sinks into the ground on the boss's death). */
  door: { prop: 'cy-door', x: 0, z: -72, collider: { x0: -2.4, z0: -72.8, x1: 2.4, z1: -71.2 } as Aabb },
  /** The boss is NOT in the arena when the player walks in — he waits unspawned
   *  in his lair beyond the EAST wall, and only once the gates fall does he
   *  vault the wall (lair → landing arc) to open the fight. */
  lair: { x: 21, z: -60 },
  landing: { x: 5, z: -60 }
} as const

const buildFloor10Highlands = (c: Ctx): { entrance: DungeonPortal; exit: DungeonPortal } => {
  const X = 36, ZS = 4, ZN = -80 // shelf extents (entrance south, arena far north)
  const czAll = (ZS + ZN) / 2, w = X * 2, d = ZS - ZN
  // mountain meadow floor + dirt trails worn toward the arena
  c.floorPatch(0, czAll, w + 4, d + 4, tiledMaterial('floor-grass', 20, 24))
  const trail = (cx: number, cz: number, tw: number, td: number): void =>
    c.floorPatch(cx, cz, tw, td, tiledMaterial('floor-dirt', Math.max(1, Math.round(tw / 3)), Math.max(1, Math.round(td / 3))), 0.02)
  trail(0, -6, 6, 18); trail(7, -18, 16, 6); trail(13, -27, 6, 14)
  trail(2, -33, 26, 6); trail(-11, -40, 6, 14); trail(-4, -46, 16, 5); trail(0, -49, 7, 6)
  // craggy cliff walls boxing the shelf in, ringed by background peaks
  const cliff = (x0: number, z0: number, x1: number, z1: number): void => {
    const len = Math.hypot(x1 - x0, z1 - z0) + 1
    c.wall(x0, z0, x1, z1, 9, tiledMaterial('cave-rock', Math.max(1, Math.round(len / 5)), 2))
  }
  cliff(-X, ZS, X, ZS); cliff(-X, ZN, X, ZN); cliff(-X, ZN, -X, ZS); cliff(X, ZN, X, ZS)
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2
    const px = Math.cos(a) * (52 + c.rnd() * 14), pz = czAll + Math.sin(a) * (54 + c.rnd() * 12)
    addSnowyPeak(c, px, pz, 5 + c.rnd() * 6, 15 + c.rnd() * 10)
  }
  // ── BIG BOULDERS forming the pathways: two ridge lines with offset gaps ──
  const boulderRidge = (rx0: number, rx1: number, rz: number): void => {
    const n = Math.max(3, Math.round((rx1 - rx0) / 3.4))
    for (let i = 0; i <= n; i++) {
      const bx = rx0 + ((rx1 - rx0) * i) / n, bz = rz + (c.rnd() - 0.5) * 2
      addBoulder(c, bx, bz, 1.5 + c.rnd() * 0.9)
      if (c.rnd() < 0.5) addBoulder(c, bx + (c.rnd() - 0.5) * 2.4, bz + (c.rnd() - 0.5) * 2.4, 0.5 + c.rnd() * 0.5, false)
    }
  }
  boulderRidge(-X, 9, -20) // gap on the EAST (x[9,17])
  boulderRidge(17, X, -20)
  boulderRidge(-X, -16, -37) // gap mid-west (x[-16,-8]) — the path doubles back
  boulderRidge(-8, X, -37)
  // free-standing landmark boulders + clusters dotting the meadow
  for (const [bx, bz, br] of [[-14, -10, 1.8], [20, -12, 1.5], [-24, -28, 1.7], [24, -30, 1.6], [-20, -44, 1.5], [18, -44, 1.8], [28, -52, 1.4], [-28, -54, 1.6]] as const) addBoulder(c, bx, bz, br)
  for (const [bx, bz] of [[-6, -14], [12, -30], [-18, -34], [6, -42], [26, -20]] as const) addRockCluster(c, bx, bz, 1.2)
  // ── pine forest — dense off the trails, thinning near the arena ──
  for (let k = 0; k < 46; k++) {
    const x = -X + 2 + c.rnd() * (w - 4), z = ZN + 34 + c.rnd() * (d - 38)
    if (Math.hypot(x, z - 2) < 7) continue // clear of the entrance portal
    if (Math.abs(x) < 16 && z < -44) continue // clear of the arena approach
    c.tree(x, z, false, 1.1 + c.rnd() * 0.9)
  }
  for (const [fx, fz] of [[-10, -8], [16, -16], [-22, -24], [10, -24], [-14, -46], [22, -40]] as const) c.tree(fx, fz, true, 1.2)
  for (const [dx, dz] of [[-26, -14], [24, -46], [-8, -30]] as const) addDeadTree(c, dx, dz, 1.1)

  // ── the BOSS ARENA: a dressed-stone ring with two gated entries ──
  const AX0 = -14, AX1 = 14, AZ0 = -72, AZ1 = -48
  const arenaWall = (x0: number, z0: number, x1: number, z1: number): void => {
    const len = Math.hypot(x1 - x0, z1 - z0) + 1
    c.wall(x0, z0, x1, z1, 6.5, tiledMaterial('wall-stone', Math.max(1, Math.round(len / 2)), 3))
  }
  c.floorPatch(0, (AZ0 + AZ1) / 2, AX1 - AX0 - 1, AZ1 - AZ0 - 1, tiledMaterial('cobble', 14, 12), 0.03)
  // south wall, split around the two 4.4 m entry gaps (x −9.2..−4.8 and 4.8..9.2)
  arenaWall(AX0, AZ1, -9.2, AZ1)
  arenaWall(-4.8, AZ1, 4.8, AZ1)
  arenaWall(9.2, AZ1, AX1, AZ1)
  arenaWall(AX0, AZ0, -2.4, AZ0) // north wall, split around the boss-door gap
  arenaWall(2.4, AZ0, AX1, AZ0)
  arenaWall(AX0, AZ0, AX0, AZ1) // west + east walls
  arenaWall(AX1, AZ0, AX1, AZ1)
  // lintels over the entries + the door gap (visual caps, out of walking reach)
  for (const [lx, lz, lw] of [[-7, AZ1, 5.6], [7, AZ1, 5.6], [0, AZ0, 6.0]] as const)
    box(c.group, null, lx, 5.65, lz, lw, 1.7, 1.3, tiledMaterial('wall-stone', 3, 1))
  // ── the two PORTCULLIS gates, built RAISED under their lintels; the scene
  //    drops them (y → 0) + adds their colliders the moment the fight starts ──
  const ironMat = flat(0x2a2622)
  const ironLight = flat(0x4a423a)
  for (const g of CYCLOPS_F10.gates) {
    const gate = new THREE.Group()
    for (let i = 0; i < 8; i++) box(gate, null, -1.93 + i * 0.55, 2.5, 0, 0.14, 5, 0.14, ironMat) // vertical bars
    for (const by of [0.7, 2.5, 4.3]) box(gate, null, 0, by, 0, 4.4, 0.18, 0.18, ironLight) // cross braces
    for (let i = 0; i < 8; i++) { // spiked bar tips so the drop reads as a threat
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.3, 4), ironLight)
      tip.position.set(-1.93 + i * 0.55, -0.12, 0)
      tip.rotation.x = Math.PI
      gate.add(tip)
    }
    gate.position.set(g.x, CYCLOPS_F10.gateRaisedY, g.z)
    c.group.add(gate)
    c.props.set(g.prop, gate)
  }
  // ── the sealed BOSS DOOR: a rune-scored stone slab plugging the north gap.
  //    Its collider is scene-managed (held while closed, dropped on boss death
  //    as the slab sinks into the ground). ──
  {
    const door = new THREE.Group()
    box(door, null, 0, 2.6, 0, 4.6, 5.2, 0.7, tiledMaterial('wall-stone', 2, 2))
    box(door, null, 0, 2.6, 0.38, 3.6, 4.2, 0.08, flat(0x3d3831)) // recessed panel face
    for (const ry of [1.4, 2.6, 3.8]) box(door, null, 0, ry, 0.44, 2.2, 0.16, 0.05, flat(0x8fd8c8)) // faint glowing rune bands
    door.position.set(CYCLOPS_F10.door.x, 0, CYCLOPS_F10.door.z)
    c.group.add(door)
    c.props.set(CYCLOPS_F10.door.prop, door)
  }
  // braziers flanking both entries + lighting the arena corners
  for (const [tx, tz] of [[-10.6, -46.5], [-3.4, -46.5], [3.4, -46.5], [10.6, -46.5], [-12, -70], [12, -70], [-12, -50], [12, -50]] as const) addBrazier(c, tx, tz)
  // skull + rubble dressing — this ground has hosted fights before. Hand-placed
  // (NOT scatterDetail — its glowing cave-mushrooms/stalagmites read wrong in an
  // open-air arena), and every rock is small + non-colliding so the duel floor
  // stays clean to dodge across.
  for (const [sx, sz] of [[-5, -56], [7, -64], [-8, -66], [3, -53], [-3, -63], [9, -57]] as const) addFloorDecal(c, 'bones', sx, sz, 1.4)
  for (const [rx, rz] of [[-9, -54], [10, -67], [-10, -63], [6, -51]] as const) addBoulder(c, rx, rz, 0.26 + c.rnd() * 0.12, false)

  // ── the PORTAL ROOM beyond the door: the gate down to the 11th floor ──
  const PZ0 = -78, PZ1 = AZ0
  c.floorPatch(0, (PZ0 + PZ1) / 2, 15, PZ1 - PZ0 - 1, tiledMaterial('floor-paving', 7, 3), 0.03)
  arenaWall(-8, PZ0, 8, PZ0)
  arenaWall(-8, PZ0, -8, PZ1)
  arenaWall(8, PZ0, 8, PZ1)
  c.ceil(0, (PZ0 + PZ1) / 2, 16, PZ1 - PZ0) // a low stone vault over the portal
  addColumn(c, -5.5, -74.5, 4.4); addColumn(c, 5.5, -74.5, 4.4)
  addBrazier(c, -3.4, -77); addBrazier(c, 3.4, -77)

  const entrance = { x: 0, z: 2 }, exit = { x: 0, z: -75.5 }
  c.portal(entrance.x, entrance.z, 0x3aa0ff)
  c.portal(exit.x, exit.z, 0xffb45a) // amber — the unbuilt 11th floor waits beyond

  // ── monsters on the climb — packs get harder the closer the arena looms.
  //    direWolf is the plain warg reskinned bigger/tougher (see MonsterKind's
  //    comment) — floor 10 is where the roster starts reusing sprites at
  //    proper floor-10 stats instead of dragging the floor-2 warg along. ──
  // three-kind highlands roster: dire wolves (the fodder pack), shadow bears and
  // orc warriors. The bear here is the L8 SHADOW bear (also a floor-5 native) as
  // the deliberate "familiar weaker foe" — NOT the L5 thorny bear, which read as a
  // trivial pushover among these L14 highlanders (see level-progression-simulation.md).
  const mobSpots: Array<[number, number, MonsterKind]> = [
    [-8, -12, 'direWolf'], [10, -14, 'direWolf'], [22, -18, 'shadowBear'],
    [14, -26, 'orc'], [4, -30, 'direWolf'], [-12, -32, 'shadowBear'],
    [-12, -42, 'orc'], [-2, -44, 'shadowBear'], [8, -44, 'direWolf'], [24, -34, 'orc']
  ]
  mobSpots.forEach(([mx, mz, mk], k) => c.monsters.push({ id: `m${k + 1}`, x: mx, z: mz, kind: mk }))
  // the CYCLOPS is deliberately NOT spawned here — the arena stands empty until
  // the gates fall, then the scene spawns him in his lair and he vaults the
  // east wall to open the fight (see DungeonScene's tickCyclopsArena)

  // chests — the hoard sits BEHIND the boss door; a hidden pocket rewards
  // pushing past the east boulder ridge
  c.chests.push({ id: 'dchest-10-boss', x: -5, z: -75.5, valuable: true })
  c.chests.push({ id: 'dchest-10-h0', x: 30, z: -44, valuable: true })
  c.chests.push({ id: 'dchest-10-r0', x: 28, z: -8, valuable: false })
  c.chests.push({ id: 'dchest-10-a', x: -30, z: -4, valuable: false })

  c.forage.push({ kind: 'healRoot', x: -20, z: -16 }, { kind: 'manaRoot', x: 24, z: -24 },
    { kind: 'healRoot', x: -26, z: -40 }, { kind: 'herb', x: 12, z: -8 }, { kind: 'mushroomBrown', x: -16, z: -26 })
  c.forage.push({ kind: 'kingsSorrel', x: 30, z: -56 }, { kind: 'kingsSorrel', x: -30, z: -60 })
  // seams in the cliff feet — the deepest gold sits past the arena's shadow
  c.vein(-30, -8, 'stone')
  c.vein(26, -14, 'iron')
  c.vein(32, -40, 'gold') // the hidden east pocket
  c.vein(-32, -58, 'gold')
  c.bounds = { x0: -X + 0.8, z0: ZN + 0.8, x1: X - 0.8, z1: ZS - 0.8 }
  return { entrance, exit }
}

// ══ FLOOR 11 — the HOLLOW BLOOM ═══════════════════════════════════════════
// A radial cavern, not a grid: a colossal ancient mushroom (the Motherfungus)
// roots a circular plaza at the map's heart, its cap so vast the cavern roof
// has collapsed around the stalk to let it through — the plaza is the one
// patch of this floor open straight up into darkness. SIX winding, organic
// paths (never a straight corridor, never a maze cell — their edges are
// IMPLIED by paired mushroom/boulder clusters, not walls) bloom outward from
// the plaza like petals, each ending in its own themed grotto. Deepest (due
// north) is the Matriarch's throne-root, guarding the way down.
const bloomWallMat = ((): THREE.MeshBasicMaterial => { const m = (tiledMaterial('cave-rock', 3, 2) as THREE.MeshBasicMaterial).clone(); m.color.setHex(0x453a58); return m })() // deep violet cavern rock
const bloomFloorMat = ((): THREE.MeshBasicMaterial => { const m = (tiledMaterial('cave-floor', 14, 14) as THREE.MeshBasicMaterial).clone(); m.color.setHex(0x3c4838); return m })() // dark humus, faint moss
const sporeWaterMat = new THREE.MeshBasicMaterial({ color: 0x2a6a5e, transparent: true, opacity: 0.85, depthWrite: false, ...DECAL_OFFSET }) // glowing toxic spore-slime
const capFleshMat = flat(0xd8c9a0) // pale mushroom-cap flesh
const gillMat = flat(0x6e2e34) // dark maroon gill underside
const stoneStepMat = ((): THREE.MeshBasicMaterial => { const m = (tiledMaterial('cave-floor', 2, 2) as THREE.MeshBasicMaterial).clone(); m.color.setHex(0xcbb98a); return m })() // pale mushroom-cap stepping stones

/** THE MOTHERFUNGUS — a colossal ancient mushroom. A thick fluted stalk with
 *  gnarled root buttresses (this alone collides — a monument you walk AROUND,
 *  like a plaza obelisk) crowned by a huge lumpy dome cap (the same craggy-
 *  rock geometry used for boulders, just squashed flat) with a dark gill cone
 *  beneath. Cap + gills are purely visual and sit well above head height, so
 *  nothing overhangs the collider. */
const buildMotherfungus = (c: Ctx, x: number, z: number, scale = 1): void => {
  const stalkH = 9 * scale, stalkR = 3.0 * scale
  const stalk = new THREE.Mesh(new THREE.CylinderGeometry(stalkR * 0.68, stalkR, stalkH, 14), capFleshMat)
  stalk.position.set(x, stalkH / 2, z)
  c.group.add(stalk)
  for (let i = 0; i < 6; i++) { // gnarled root buttresses flaring from the base
    const a = (i / 6) * Math.PI * 2
    const rx = x + Math.cos(a) * stalkR * 0.95, rz = z + Math.sin(a) * stalkR * 0.95
    const root = new THREE.Mesh(craggyRockGeo(0.85 * scale, 1, 0.4, rx * 3.1 + rz * 5.3), capFleshMat)
    root.position.set(rx, 0.65 * scale, rz)
    root.scale.set(1, 1.5, 0.65)
    root.rotation.y = a
    c.group.add(root)
  }
  const capY = stalkH + 0.4 * scale
  const cap = new THREE.Mesh(craggyRockGeo(9.5 * scale, 2, 0.28, x * 7.1 + z * 11.3), capFleshMat)
  cap.position.set(x, capY, z)
  cap.scale.set(1, 0.3, 1)
  c.group.add(cap)
  const gills = new THREE.Mesh(craggyConeGeo(8.6 * scale, 2.6 * scale, 16, 0.18, x * 4.3 + z * 9.1), gillMat)
  gills.position.set(x, capY - 1.0 * scale, z)
  gills.rotation.x = Math.PI // flips apex DOWN — gills taper toward the stalk, flare toward the cap rim
  c.group.add(gills)
  lightPool(c.group, x, z, 6 * scale, 0x5affd0, 0.35)
  c.colliders.push({ x0: x - stalkR, z0: z - stalkR, x1: x + stalkR, z1: z + stalkR })
}

/** A winding cave path between two points — the floor's signature "no
 *  straight corridor" primitive. Its edges are never a wall: they're IMPLIED
 *  by paired giant-mushroom/boulder clusters set off the centreline, which
 *  wanders with a gentle sine wobble so the route never reads as a ruler-
 *  straight spoke. Bio-light every other step keeps it lit. */
const bloomPath = (c: Ctx, x0: number, z0: number, x1: number, z1: number, lit = true): void => {
  const dx = x1 - x0, dz = z1 - z0, len = Math.hypot(dx, dz) || 1
  const steps = Math.max(3, Math.round(len / 5))
  const nx = -dz / len, nz = dx / len
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const px = x0 + dx * t, pz = z0 + dz * t
    const wobble = Math.sin(t * Math.PI * 2.3 + x0 * 0.7) * 1.7
    const cx = px + nx * wobble, cz = pz + nz * wobble
    const side = 2.6 + c.rnd() * 0.9
    for (const s of [-1, 1] as const) {
      const fx = cx + nx * side * s, fz = cz + nz * side * s
      if (c.rnd() < 0.45) bigMushroom(c, fx, fz)
      else addRockCluster(c, fx, fz, 0.7 + c.rnd() * 0.5)
    }
    if (lit && i % 2 === 0) placeBioLight(c, cx, cz)
  }
}

/** A ring of scattered giant mushrooms/boulders around a centre — the
 *  boundary of the plaza or a petal grotto, with GAPS left open at each
 *  `gapDeg` angle (degrees, standard math convention: 0°=+X, 90°=+Z) so a
 *  `bloomPath` can pass cleanly through. Same "obstacles imply a wall"
 *  technique as floor 10's boulder ridges, just bent into a circle. */
const bloomRing = (c: Ctx, cx: number, cz: number, r: number, gapDeg: number[], gapWidth = 30): void => {
  for (let deg = 0; deg < 360; deg += 16) {
    if (gapDeg.some((g) => Math.abs(((deg - g + 540) % 360) - 180) < gapWidth / 2)) continue
    const a = (deg * Math.PI) / 180
    const x = cx + Math.cos(a) * r + (c.rnd() - 0.5) * 1.4, z = cz + Math.sin(a) * r + (c.rnd() - 0.5) * 1.4
    if (c.rnd() < 0.4) bigMushroom(c, x, z)
    else addRockCluster(c, x, z, 0.75 + c.rnd() * 0.5)
  }
}

/** The Weeping Lake's glowing spore-slime: a shallow hazard strip (standing in
 *  it burns) laid flat on the humus, crossed on pale mushroom-cap stepping
 *  stones (safe gaps between the hazard strips — the floor's platforming
 *  beat). Mirrors floor 9's `swampLake` shape, recast as poison over slow. */
const sporeLakeStrip = (c: Ctx, x0: number, z0: number, x1: number, z1: number): void => {
  const lx0 = Math.min(x0, x1), lz0 = Math.min(z0, z1), lx1 = Math.max(x0, x1), lz1 = Math.max(z0, z1)
  const cx = (lx0 + lx1) / 2, cz = (lz0 + lz1) / 2, w = lx1 - lx0, d = lz1 - lz0
  c.floorPatch(cx, cz, w, d, sporeWaterMat, 0.05)
  c.hazards.push({ x0: lx0, z0: lz0, x1: lx1, z1: lz1 })
  lightPool(c.group, cx, cz, Math.max(w, d) * 0.6, 0x46e0c0, 0.4)
}
const steppingStone = (c: Ctx, x: number, z: number): void => {
  c.floorPatch(x, z, 1.7, 1.7, stoneStepMat, 0.07)
  crossSprite(c.group, 'cave-mushroom', x, z, 1.1, 1.0, c.rnd() * Math.PI)
}

const buildFloor11Bloom = (c: Ctx): { entrance: DungeonPortal; exit: DungeonPortal } => {
  const PC = { x: 0, z: -40 } // plaza centre
  // petal directions (standard math angle, 0°=+X, 90°=+Z): 90 faces the
  // entrance (south, toward the world's +Z where the player walks in from
  // floor 10's exit), 270 is due north — deepest, farthest from the door,
  // where the Matriarch waits, matching every other floor's "boss at the far
  // end" convention.
  const DEG = { entrance: 90, nursery: 30, warcamp: 330, throne: 270, batHollow: 210, lake: 150 }
  const pt = (deg: number, r: number): { x: number; z: number } => {
    const a = (deg * Math.PI) / 180
    return { x: PC.x + Math.cos(a) * r, z: PC.z + Math.sin(a) * r }
  }

  // ── one big ground plane under the whole floor; NO single ceiling — the
  //    plaza is left open-roofed (a collapsed sinkhole the Motherfungus grows
  //    through), while each petal + its path gets its own patch of roof ──
  const ALL = { x0: -42, z0: -90, x1: 42, z1: 8 }
  c.floorPatch(0, (ALL.z0 + ALL.z1) / 2, ALL.x1 - ALL.x0, ALL.z1 - ALL.z0, bloomFloorMat)
  for (const deg of Object.values(DEG)) {
    const mouth = pt(deg, 9), petal = pt(deg, 32)
    const cx = (mouth.x + petal.x) / 2, cz = (mouth.z + petal.z) / 2
    const w = Math.abs(petal.x - mouth.x) + 24, d = Math.abs(petal.z - mouth.z) + 24
    c.ceil(cx, cz, w, d)
  }

  // ── THE PLAZA — the Motherfungus, ringed by mushrooms/boulders with six
  //    gaps for the petal mouths ──
  buildMotherfungus(c, PC.x, PC.z, 1)
  bloomRing(c, PC.x, PC.z, 10, Object.values(DEG))
  for (let i = 0; i < 5; i++) placeBioLight(c, PC.x + (c.rnd() - 0.5) * 14, PC.z + (c.rnd() - 0.5) * 14)

  // ── the six paths ──
  for (const deg of Object.values(DEG)) {
    const from = pt(deg, 10), to = pt(deg, 26)
    bloomPath(c, from.x, from.z, to.x, to.z)
  }

  let exit: DungeonPortal
  const entrance = pt(DEG.entrance, 34.5)
  c.portal(entrance.x, entrance.z, 0xffb45a) // amber — continues floor 10's exit colour
  { const p = pt(DEG.entrance, 27); bloomRing(c, p.x, p.z, 9, [270]) } // gap back toward the plaza
  c.monsters.push({ id: 'm1', ...pt(DEG.entrance, 30), kind: 'sporeCrawler' })

  // ── SPORE NURSERY (SE) — weak swarm + forage, the floor's gentle intro ──
  { const p = pt(DEG.nursery, 32)
    bloomRing(c, p.x, p.z, 9, [(DEG.nursery + 180) % 360])
    const spots: Array<[number, number]> = [[2, 1], [-2.5, 2], [1, -2.5], [-1.5, -2], [3, -1]]
    spots.forEach(([ox, oz], k) => c.monsters.push({ id: `m2${k}`, x: p.x + ox, z: p.z + oz, kind: 'sporeCrawler' }))
    for (let i = 0; i < 4; i++) bigMushroom(c, p.x + (c.rnd() - 0.5) * 12, p.z + (c.rnd() - 0.5) * 12)
    c.forage.push({ kind: 'mushroomRed', x: p.x + 3, z: p.z + 3 }, { kind: 'mushroomCave', x: p.x - 3, z: p.z - 2 }, { kind: 'manaHerb', x: p.x, z: p.z + 4 })
    c.chests.push({ id: 'dchest-11-a', x: p.x - 4, z: p.z, valuable: false })
  }

  // ── WAR-ROOT CAMP (NE) — the floor's toughest pack ──
  { const p = pt(DEG.warcamp, 32)
    bloomRing(c, p.x, p.z, 9.5, [(DEG.warcamp + 180) % 360])
    const knights: Array<[number, number]> = [[-2, 2], [2.5, 1], [0, -2.5]]
    knights.forEach(([ox, oz], k) => c.monsters.push({ id: `m3${k}`, x: p.x + ox, z: p.z + oz, kind: 'myconiteKnight' }))
    // spore bats harry the camp from the air (this floor's third kind). The old
    // gasbag fungus was pruned to keep floor 11 to three kinds — knights, bats
    // and the sporeCrawler swarm — so a bounty hunt clusters cleanly.
    const campBats: Array<[number, number]> = [[-4, -2], [4, 2.5]]
    campBats.forEach(([ox, oz], k) => c.monsters.push({ id: `m3g${k}`, x: p.x + ox, z: p.z + oz, kind: 'sporeBat' }))
    for (const [rx, rz] of [[-3, 3], [3, -3], [0, 4]] as const) addRockCluster(c, p.x + rx, p.z + rz, 1.1)
    for (let i = 0; i < 5; i++) addFloorDecal(c, 'bones', p.x + (c.rnd() - 0.5) * 8, p.z + (c.rnd() - 0.5) * 8, 1.2)
    placeBioLight(c, p.x, p.z)
    c.chests.push({ id: 'dchest-11-r0', x: p.x, z: p.z - 4, valuable: true })
  }

  // ── THE BAT HOLLOW (NW) — a dim, stalactite-choked roost ──
  { const p = pt(DEG.batHollow, 32)
    bloomRing(c, p.x, p.z, 9.5, [(DEG.batHollow + 180) % 360])
    const bats: Array<[number, number]> = [[-2, -1], [2, 1], [0, 2.5], [-3, 2]]
    bats.forEach(([ox, oz], k) => c.monsters.push({ id: `m4${k}`, x: p.x + ox, z: p.z + oz, kind: 'sporeBat' }))
    for (let i = 0; i < 4; i++) addStalactiteCluster(c, p.x + (c.rnd() - 0.5) * 10, p.z + (c.rnd() - 0.5) * 10)
    addCobweb(c, p.x - 3, p.z + 3); addCobweb(c, p.x + 3, p.z - 3)
    c.vein(p.x + 4, p.z - 4, 'stone'); c.vein(p.x - 4, p.z + 2, 'iron')
    c.forage.push({ kind: 'healRoot', x: p.x - 2, z: p.z - 3 })
    c.chests.push({ id: 'dchest-11-r1', x: p.x + 4, z: p.z + 4, valuable: false })
  }

  // ── THE WEEPING LAKE (SW) — glowing spore-slime, crossed on stepping stones
  //    to a loot island at its heart ──
  { const p = pt(DEG.lake, 32)
    bloomRing(c, p.x, p.z, 10, [(DEG.lake + 180) % 360])
    const mouth = pt(DEG.lake, 22)
    const ax = (mouth.x + p.x) / 2, az = (mouth.z + p.z) / 2 // the strip runs mouth → island, split by the stone crossing
    sporeLakeStrip(c, ax - 6, az - 6, ax - 1.2, az + 6)
    sporeLakeStrip(c, ax + 1.2, az - 6, ax + 6, az + 6)
    for (let i = 0; i < 3; i++) steppingStone(c, ax, az - 3 + i * 3)
    for (const [rx, rz] of [[-7, -3], [7, 3], [-6, 5]] as const) bigMushroom(c, p.x + rx, p.z + rz)
    c.chests.push({ id: 'dchest-11-h0', x: p.x, z: p.z, valuable: true }) // the island's hoard
  }

  // ── THE THRONEROOT (N, deepest) — the Matriarch's guarded chamber + the
  //    exit, in its own small vault beyond ──
  { const p = pt(DEG.throne, 34)
    bloomRing(c, p.x, p.z, 11, [(DEG.throne + 180) % 360, DEG.throne], 40)
    buildMotherfungus(c, p.x, p.z + 3, 0.55) // a smaller sibling stalk as the throne's backdrop
    const guards: Array<[number, number]> = [[-4, 6], [4, 6]]
    guards.forEach(([ox, oz], k) => c.monsters.push({ id: `m5${k}`, x: p.x + ox, z: p.z + oz, kind: 'myconiteKnight' }))
    c.monsters.push({ id: 'boss', x: p.x, z: p.z - 2, kind: 'fungalMatriarch' })
    placeBioLight(c, p.x - 4, p.z - 4); placeBioLight(c, p.x + 4, p.z - 4)
    c.chests.push({ id: 'dchest-11-boss', x: p.x, z: p.z - 6, valuable: true })

    // the small vault beyond, holding the way down
    const exitPt = pt(DEG.throne, 44)
    const vz0 = p.z - 6, vz1 = exitPt.z - 4, vcz = (vz0 + vz1) / 2 // vault mouth → past the sealing wall
    c.floorPatch(p.x, vcz, 12, Math.abs(vz1 - vz0), tiledMaterial('floor-paving', 6, 3), 0.03)
    c.ceil(p.x, vcz, 14, Math.abs(vz1 - vz0) + 2)
    addColumn(c, p.x - 4.5, vcz, 4.2); addColumn(c, p.x + 4.5, vcz, 4.2)
    c.wall(p.x - 6.5, exitPt.z - 3, p.x + 6.5, exitPt.z - 3, CEIL_H, bloomWallMat) // seals the vault beyond the portal
    c.portal(exitPt.x, exitPt.z, 0x9a4aff) // violet — the unbuilt 12th floor waits beyond
    exit = { x: exitPt.x, z: exitPt.z }
  }

  c.bounds = { x0: ALL.x0 + 0.6, z0: ALL.z0 + 0.6, x1: ALL.x1 - 0.6, z1: ALL.z1 - 0.6 }
  return { entrance, exit }
}

/** Post-build: turn a subset of a floor's chests into LOCKED chests. Floors
 *  4/6/7/9 → pickable (an LR lockpick pattern); 5/8 → key-locked, with the key
 *  dropped by a monster on the SAME floor (`keyDrops`, resolved by the scene). */
/**
 * FLOOR 12 — THE ASCENDANT SPIRE.
 *
 * A wall-less spiral TOWER: a great fluted stone column at the axis, ringed by
 * twenty stacked round combat platforms, joined by ONE continuous WIDE spiral
 * ramp of stone stairs winding up the outside. No shell, no roof — the whole
 * climb is open to the fog-shrouded void, lit by a brazier on every landing.
 * The player fights up the stairs and across each landing (1-2 waiting foes
 * apiece), the difficulty rising with the altitude, to the summit (the 20th
 * platform ~61 m up) where a dragon guards the exit portal.
 *
 * Geometry is the mage tower's kit (`towerKit`) inverted and scaled: platforms
 * fill the centre (not a void), the ramp winds OUTSIDE them (not inside a
 * wall), and the ramp is 2.6 m half-width — wide enough to brawl on. Every
 * ramp segment and platform disc is pushed into `c.surfaces` (the newly-wired
 * elevated-walk array), so the player, monsters and party all climb it. Monster
 * spawns carry their platform height in `y` so they stand on the right storey.
 */
const buildFloor12Tower = (c: Ctx): { entrance: DungeonPortal; exit: DungeonPortal } => {
  const CX = 0, CZ = -34
  const LEVELS = 20
  const STOREY = 3.2
  const rPlat = 6.0 // platform (landing) radius
  const halfW = 2.6 // ramp half-width — a 5.2 m stair you can fight on
  const rRamp = rPlat + halfW // ramp centre-line: its inner edge meets the platform rim
  const rOuter = rRamp + halfW // ramp outer edge (open to the void)
  const theta0 = Math.PI
  const SIDES = 48
  const heights = Array.from({ length: LEVELS }, (_, i) => i * STOREY)
  const yTop = heights[LEVELS - 1]! // 60.8 — the summit platform
  const revs = (LEVELS - 1) * 0.5 // half a turn between landings → 9.5 total revolutions
  const dTheta = revs * Math.PI * 2
  // unwrapped spiral angle where the ramp stands at a landing's height (its exit);
  // compass bearing for cutting the rim gap
  const exitU = (i: number): number => theta0 + (heights[i]! / yTop) * dTheta
  const exitA = (i: number): number => ((exitU(i) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)
  const angDiff = (a: number, b: number): number => { let d = Math.abs(a - b) % (Math.PI * 2); if (d > Math.PI) d = Math.PI * 2 - d; return d }

  // ── ultra-HD masonry: dressed arcane stone for the structure, flagstone
  //    treads/landings, a dark iron for braziers (a flat accent, per kit rules) ──
  const colStone = tiledMaterial('mage-tower-wall', 6, 12)
  const paving = tiledMaterial('floor-paving', 4, 4)
  const rimStone = tiledMaterial('wall-stone', 3, 1)
  const tread = tiledMaterial('cobble', 3, 2)
  const railMat = tiledMaterial('wall-stone', 1, 1)
  const iron = flat(0x241c16)

  // a rotated stone segment + a matching height-aware collider (rim parapets,
  // outer ramp rail) — the mage-tower railRing pattern, restated for stone.
  const wallSeg = (wx: number, wz: number, a: number, chord: number, thick: number, y: number, h: number, mat: THREE.Material, solid = true): void => {
    const tx = -Math.sin(a), tz = Math.cos(a), nx = Math.cos(a), nz = Math.sin(a)
    const seg = box(c.group, null, wx, y + h / 2, wz, chord, h, thick, mat)
    orientBox(seg, new THREE.Vector3(tx, 0, tz), new THREE.Vector3(nx, 0, nz))
    if (!solid) return
    const xs: number[] = [], zs: number[] = []
    for (const sL of [-chord / 2, chord / 2]) for (const sT of [-thick / 2, thick / 2]) { xs.push(wx + tx * sL + nx * sT); zs.push(wz + tz * sL + nz * sT) }
    c.colliders.push({ x0: Math.min(...xs), z0: Math.min(...zs), x1: Math.max(...xs), z1: Math.max(...zs), y0: y, y1: y + h, wall: true })
  }

  // ── ground base so the void has a floor (fog swallows it past ~78 m anyway) ──
  c.floorPatch(CX, CZ, 52, 52, tiledMaterial('basalt-rock', 14, 14))

  // ── the central column: a fluted stone pillar, full-height collider, capstone ──
  const rCol = 1.95
  const colH = yTop + 4
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(rCol * 0.84, rCol, colH, SIDES), colStone)
  shaft.position.set(CX, colH / 2, CZ)
  c.group.add(shaft)
  c.colliders.push({ x0: CX - 1.38, z0: CZ - 1.38, x1: CX + 1.38, z1: CZ + 1.38 }) // solid at every storey
  for (let r = 0; r < 8; r++) { // vertical flute ribs
    const a = (r / 8) * Math.PI * 2
    const rib = box(c.group, null, CX + Math.cos(a) * rCol, colH / 2, CZ + Math.sin(a) * rCol, 0.2, colH, 0.2, colStone)
    orientBox(rib, new THREE.Vector3(-Math.sin(a), 0, Math.cos(a)), new THREE.Vector3(Math.cos(a), 0, Math.sin(a)))
  }
  const cap = new THREE.Mesh(new THREE.ConeGeometry(rCol + 0.7, 3.2, SIDES), rimStone)
  cap.position.set(CX, colH + 1.6, CZ)
  c.group.add(cap)

  // ── the twenty landings ──
  const parN = Math.round(SIDES / 3) // parapet chord count (coarser than the disc — still reads round)
  heights.forEach((h, i) => {
    const eA = exitA(i)
    // flagstone slab
    const slab = new THREE.Mesh(new THREE.CylinderGeometry(rPlat, rPlat, 0.3, SIDES), paving)
    slab.position.set(CX, h - 0.15, CZ)
    c.group.add(slab)
    // corbels bracing the slab back to the column so it doesn't read as floating
    if (i > 0) for (let j = 0; j < 6; j++) {
      const a = (j / 6) * Math.PI * 2
      const cb = box(c.group, null, CX + Math.cos(a) * (rPlat / 2), h - 0.55, CZ + Math.sin(a) * (rPlat / 2), rPlat, 0.4, 0.34, rimStone)
      orientBox(cb, new THREE.Vector3(Math.cos(a), 0, Math.sin(a)), new THREE.Vector3(-Math.sin(a), 0, Math.cos(a)))
    }
    // the walkable landing (lap the ramp inner edge so there's no gap to fall through)
    discSurfaces(c.surfaces, CX, CZ, rPlat + 0.18, h)
    // rim parapet — a stone balustrade, cut open only at the ramp exit
    const pChord = 2 * rPlat * Math.sin(Math.PI / parN) + 0.06
    for (let k = 0; k < parN; k++) {
      const a = (k / parN) * Math.PI * 2
      if (angDiff(a, eA) < 0.5) continue // the way onto the stairs — never fence it
      wallSeg(CX + Math.cos(a) * rPlat, CZ + Math.sin(a) * rPlat, a, pChord, 0.3, h, 0.95, rimStone)
    }
    // a brazier on the far side from the exit (never in the doorway you climb through)
    const ba = eA + Math.PI
    const bx = CX + Math.cos(ba) * (rPlat - 1.5), bz = CZ + Math.sin(ba) * (rPlat - 1.5)
    const lvl = new THREE.Group()
    lvl.position.y = h
    c.group.add(lvl)
    box(lvl, null, bx, 0.35, bz, 0.5, 0.7, 0.5, iron) // brazier bowl on a foot
    box(lvl, null, bx, 0.72, bz, 0.34, 0.14, 0.34, iron)
    buildFire(lvl, bx, bz, 0.36).position.y = 0.72
    lightPool(lvl, bx, bz, rPlat * 0.95, 0xffb060, 0.17) // warm fill on the flagstones
  })

  // ── the continuous WIDE spiral stair, its inner rail cut open at each landing ──
  spiralRamp(c.group, c.surfaces, CX, CZ, rRamp, halfW, 0, yTop, theta0, revs, 24, tread, railMat, heights.map((h, i) => exitU(i)))
  // ── an outer balustrade so a brawl doesn't spill you off the open edge ──
  {
    const OSEG = Math.round(revs * 16)
    for (let s = 0; s <= OSEG; s++) {
      const t = (s / OSEG) * dTheta
      const a = theta0 + t
      const y = (t / dTheta) * yTop
      const wx = CX + Math.cos(a) * rOuter, wz = CZ + Math.sin(a) * rOuter
      if (s % 2 === 0) box(c.group, null, wx, y + 0.5, wz, 0.14, 1.0, 0.14, railMat) // baluster post
      // top rung between posts
      if (s < OSEG) {
        const t2 = ((s + 1) / OSEG) * dTheta, a2 = theta0 + t2, y2 = (t2 / dTheta) * yTop
        const wx2 = CX + Math.cos(a2) * rOuter, wz2 = CZ + Math.sin(a2) * rOuter
        const mx = (wx + wx2) / 2, mz = (wz + wz2) / 2, my = (y + y2) / 2
        const len = Math.hypot(wx2 - wx, wz2 - wz, y2 - y) * 1.05
        const rung = box(c.group, null, mx, my + 0.95, mz, len, 0.12, 0.12, railMat)
        orientBox(rung, new THREE.Vector3(wx2 - wx, y2 - y, wz2 - wz), new THREE.Vector3(Math.cos(a), 0, Math.sin(a)))
      }
    }
  }

  // ── portals: entrance on the ground landing, exit at the SUMMIT (elevated) ──
  const entrance: DungeonPortal = { x: CX, z: CZ + (rPlat - 1.2), y: 0 }
  c.portal(entrance.x, entrance.z, 0x3aa0ff) // blue — back to Dreamis, at ground
  const exA = exitA(LEVELS - 1)
  const exit: DungeonPortal = { x: CX + Math.cos(exA + Math.PI) * (rPlat - 1.9), z: CZ + Math.sin(exA + Math.PI) * (rPlat - 1.9), y: yTop }
  const summit = new THREE.Group() // lift the exit gate to the top platform
  summit.position.y = yTop
  c.group.add(summit)
  buildPortal(summit, null, exit.x, exit.z, 0x9a4aff) // violet — the way on, whatever waits above

  // ── the wardens of the spire: 1-2 per landing, rising in menace with height;
  //    a dragon crowns the summit. Placed near the crossing line so the climber
  //    must meet them. Each carries its landing height in `y`. ──
  const ring: MonsterKind[][] = [
    ['skeleton'], ['skeleton', 'skeletonWolf'], ['revenant'], ['skeletonMage', 'skeleton'],
    ['dreadKnight'], ['wight', 'skeletonWolf'], ['revenant', 'skeletonMage'], ['dreadKnight'],
    ['emberWraith'], ['stalker', 'wight'], ['orc'], ['dreadKnight', 'emberWraith'],
    ['orcShaman', 'stalker'], ['shadowBear'], ['orc', 'wight'], ['emberWraith', 'orcShaman'],
    ['shadowBear', 'orc'], ['dreadKnight', 'emberWraith'] // landings 1..18
  ]
  let mid = 0
  for (let i = 1; i <= 18; i++) {
    const kinds = ring[i - 1]!
    const h = heights[i]!
    const eA = exitA(i)
    kinds.forEach((kind, j) => {
      // spread the foes across the crossing chord (from the exit toward centre)
      const a = eA + Math.PI + (j - (kinds.length - 1) / 2) * 0.7
      const r = 3.4 - j * 0.6
      c.monsters.push({ id: `m${++mid}`, x: CX + Math.cos(a) * r, z: CZ + Math.sin(a) * r, kind, y: h })
    })
  }
  // the summit: a dragon at the exit + a last orc honour-guard
  c.monsters.push({ id: 'boss', x: CX + Math.cos(exA) * 2.6, z: CZ + Math.sin(exA) * 2.6, kind: 'dragon', y: yTop })
  c.monsters.push({ id: `m${++mid}`, x: CX + Math.cos(exA + Math.PI) * 3.2, z: CZ + Math.sin(exA + Math.PI) * 3.2, kind: 'orc', y: yTop })

  // King's Sorrel + tier-3 plants on the ground landing (deep-only reagents; the
  // dragon's hoard is the summit reward — chests aren't elevation-aware, so they
  // stay on the ground landing rather than being mislaid at y=0 up top)
  c.forage.push(
    { kind: 'kingsSorrel', x: CX + 3.6, z: CZ - 2.2 },
    { kind: 'healRoot', x: CX - 3.4, z: CZ + 2.6 },
    { kind: 'manaRoot', x: CX + 2.4, z: CZ + 3.4 }
  )

  c.bounds = { x0: CX - 13.5, z0: CZ - 13.5, x1: CX + 13.5, z1: CZ + 13.5 }
  return { entrance, exit }
}

const applyFloorLocks = (c: Ctx, floor: number): void => {
  const seq = (len: number): string => Array.from({ length: len }, () => (c.rnd() < 0.5 ? 'L' : 'R')).join('')
  if (floor === 4 || floor === 6 || floor === 7 || floor === 9 || floor === 10 || floor === 11) {
    let n = 0
    for (const ch of c.chests) if (ch.valuable && !ch.lock) ch.lock = { sequence: seq(3 + (n++ % 3)) }
  } else if (floor === 5) {
    const vault = c.chests.find((ch) => ch.id.endsWith('-h0')) ?? c.chests.find((ch) => ch.valuable)
    if (vault) { vault.lock = { keyId: 'itmi_keyAbyssVault' }; c.keyDrops.push({ monsterId: 'boss', itemId: 'itmi_keyAbyssVault' }) }
  } else if (floor === 8) {
    const vault = c.chests.find((ch) => ch.id.includes('-boss'))
    if (vault) { vault.lock = { keyId: 'itmi_keyGlacierVault' }; c.keyDrops.push({ monsterId: 'boss', itemId: 'itmi_keyGlacierVault' }) }
  }
}

export const buildDungeonWorld = (floor = 1): DungeonWorld => {
  const c = makeCtx(floor * 131 + 7, `d${floor}`)
  let theme: DungeonWorld['theme']
  let ends: { entrance: DungeonPortal; exit: DungeonPortal }
  if (floor === 2) { theme = 'mountain'; ends = buildFloor2Mountain(c) }
  else if (floor === 3) { theme = 'forest'; ends = buildFloor3Forest(c) }
  else if (floor === 4) { theme = 'crypt'; ends = buildFloor4Crypt(c) }
  else if (floor === 5) { theme = 'depths'; ends = buildFloor5Depths(c) }
  else if (floor === 6) { theme = 'fungal'; ends = buildFloor6Fungal(c) }
  else if (floor === 7) { theme = 'volcano'; ends = buildFloor7Volcano(c) }
  else if (floor === 8) { theme = 'glacier'; ends = buildFloor8Glacier(c) }
  else if (floor === 9) { theme = 'swamp'; ends = buildFloor9Swamp(c) }
  else if (floor === 10) { theme = 'highlands'; ends = buildFloor10Highlands(c) }
  else if (floor === 11) { theme = 'bloomhollow'; ends = buildFloor11Bloom(c) }
  else if (floor === 12) { theme = 'tower'; ends = buildFloor12Tower(c) }
  else { theme = 'cave'; ends = buildFloor1Cave(c) }
  applyFloorLocks(c, floor) // lock a subset of chests (pick / key) per the floor rules
  if (theme === 'mountain' || theme === 'forest' || theme === 'glacier' || theme === 'swamp' || theme === 'highlands' || theme === 'tower') buildNightSky(c.group) // open-air floors get a sky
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
    forage: c.forage,
    veins: c.veins,
    trees: c.trees,
    hazards: c.hazards,
    slowZones: c.slowZones,
    traps: c.traps,
    keyDrops: c.keyDrops,
    props: c.props,
    surfaces: c.surfaces
  }
}
