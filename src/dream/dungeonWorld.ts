import * as THREE from 'three'
import { tiledMaterial, cutoutMaterial } from './textures'
import { box, crossSprite, buildNightSky, makeRng, type DreamWorld, type Aabb, type ForageKind } from './worldKit'
import { buildFire } from './fireMesh'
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
 * Each floor has an entrance portal (back to Dreamis) and an exit portal (down
 * to the next). Labyrinth floors hide their best loot in the deepest dead-ends.
 */

export type MonsterKind =
  | 'crawler' | 'lurker' | 'guardian' // floor 1 (weak)
  | 'warg' | 'ogre' // floor 2 (mountain)
  | 'stalker' | 'bandit' | 'marauder' // floor 3 (forest, smart)
  | 'wight' | 'revenant' // floor 4 (crypt labyrinth)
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
  // ── new bestiary (distinct sprites; sprinkled across the fitting floors) ──
  | 'goblin' | 'gnome' | 'molerat' | 'orc' | 'thornyBear' | 'shadowBear' | 'dragonfly'
export interface MonsterSpawn { id: string; x: number; z: number; kind: MonsterKind }
/** A chest lock. `sequence` = a Left/Right lockpick pattern (needs picks/DEX);
 *  `keyId` = an item that opens it (found elsewhere on the floor). */
export interface ChestLock { sequence?: string; keyId?: string }
/** `fixedLoot` = items this chest ALWAYS holds, on top of its rolled loot (same
 *  guaranteed-drop role as `keyDrops` below). Typed inline for the same reason
 *  as `VeinKind`: the dream layer keeps no dependency on the game layer. */
export interface DungeonChest { id: string; x: number; z: number; valuable: boolean; lock?: ChestLock; fixedLoot?: Array<{ id: string; count: number }> }
export interface DungeonPortal { x: number; z: number }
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

export interface DungeonWorld extends DreamWorld {
  floor: number
  theme: 'cave' | 'mountain' | 'forest' | 'crypt' | 'depths' | 'fungal' | 'volcano' | 'glacier' | 'swamp'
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
  /** Damage zones (lava seas) — standing in one deals high repeating burn damage. */
  hazards: Aabb[]
  /** Slow zones (swamp water) — moving through one drags the player to a crawl. */
  slowZones: Aabb[]
  /** Bog snares (floor 9) — stepping in traps the player until they struggle free. */
  traps: DungeonTrap[]
  /** Keys that drop from a named monster on this floor (for key-locked chests). */
  keyDrops: Array<{ monsterId: string; itemId: string }>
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
  hazards: Aabb[]
  slowZones: Aabb[]
  traps: DungeonTrap[]
  keyDrops: DungeonWorld['keyDrops']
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
  const rnd = makeRng(seed)
  const c: Ctx = {
    group, colliders, billboards, torches, pois: [], monsters: [], chests: [], forage: [], veins, hazards: [],
    slowZones: [], traps: [], keyDrops: [],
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
      crossSprite(group, oak ? 'tree-oak' : 'pine', x, z, (oak ? 3 : 2.4) * scale, (oak ? 4 : 3.6) * scale, rnd() * Math.PI)
      colliders.push({ x0: x - 0.35, z0: z - 0.35, x1: x + 0.35, z1: z + 0.35 })
      groundShadow(group, x, z, (oak ? 1.3 : 1.0) * scale, 0.5) // ground the tree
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
    else if (r < 0.72) crossSprite(c.group, 'cave-mushroom', x, z, 0.7, 0.7, c.rnd() * Math.PI)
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
  // cave dwellers — burrowing mole-rats + a goblin/gnome pair skulking the flanks
  c.monsters.push(
    { id: 'm14', x: 4 * F, z: -5 * F, kind: 'molerat' }, { id: 'm15', x: -4 * F, z: -33 * F, kind: 'molerat' },
    { id: 'm16', x: 26 * F, z: -23 * F, kind: 'goblin' }, { id: 'm17', x: -26 * F, z: -19 * F, kind: 'gnome' }
  )
  // the west chamber's chest holds the PICKAXE — floor 1 is an iron mine, so the
  // tool to work its seams is found on the floor itself
  c.chests.push({ id: 'dchest-1c', x: -27 * F, z: -23 * F, valuable: false, fixedLoot: [{ id: 'pickaxe', count: 1 }] }, { id: 'dchest-1d', x: 28 * F, z: -25 * F, valuable: false }, { id: 'dchest-1e', x: -5 * F, z: -52 * F, valuable: true })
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
    { id: 'm7', x: 14, z: -46, kind: 'warg' }, { id: 'm8', x: 4, z: -52, kind: 'warg' }, { id: 'm9', x: -2, z: -60, kind: 'ogre' }, { id: 'm10', x: 3, z: -60, kind: 'ogre' }
  )
  // an orc war-band holding the high switchbacks (Gothic-2 brutes)
  c.monsters.push({ id: 'm11', x: -12, z: -10, kind: 'orc' }, { id: 'm12', x: 12, z: -40, kind: 'orc' })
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
  // woodland beasts — a thorn-bear guarding a clearing + huge dragonflies over the trails
  c.monsters.push(
    { id: 'm13', x: 20, z: -30, kind: 'thornyBear' }, { id: 'm14', x: -8, z: -22, kind: 'dragonfly' }, { id: 'm15', x: 8, z: -46, kind: 'dragonfly' }
  )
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
    mobKinds: ['wight', 'wight', 'revenant'], mobCount: 9,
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
    veins: c.veins, hazards: c.hazards, slowZones: c.slowZones, traps: c.traps, keyDrops: c.keyDrops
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

  // monsters — swamprats swarm the shallows, harpies harry from above, swamp
  // golems lurk mid-mire, and the BOSS golem holds the hidden exit cove
  const mobSpots: Array<[number, number, MonsterKind]> = [
    [-12, -8, 'swamprat'], [12, -10, 'swamprat'], [4, -16, 'swamprat'], [-18, -12, 'swamprat'],
    [17, -27, 'harpy'], [-16, -30, 'swamprat'], [2, -30, 'swampGolem'],
    [2, -40, 'swamprat'], [-18, -44, 'harpy'], [-8, -50, 'swamprat'], [-26, -48, 'swamprat'],
    [8, -44, 'swamprat'], [-14, -58, 'harpy'], [16, -40, 'swamprat']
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

/** Post-build: turn a subset of a floor's chests into LOCKED chests. Floors
 *  4/6/7/9 → pickable (an LR lockpick pattern); 5/8 → key-locked, with the key
 *  dropped by a monster on the SAME floor (`keyDrops`, resolved by the scene). */
const applyFloorLocks = (c: Ctx, floor: number): void => {
  const seq = (len: number): string => Array.from({ length: len }, () => (c.rnd() < 0.5 ? 'L' : 'R')).join('')
  if (floor === 4 || floor === 6 || floor === 7 || floor === 9) {
    let n = 0
    for (const ch of c.chests) if (ch.valuable && !ch.lock) ch.lock = { sequence: seq(3 + (n++ % 3)) }
  } else if (floor === 5) {
    const vault = c.chests.find((ch) => ch.id.endsWith('-h0')) ?? c.chests.find((ch) => ch.valuable)
    if (vault) { vault.lock = { keyId: 'keyAbyssVault' }; c.keyDrops.push({ monsterId: 'boss', itemId: 'keyAbyssVault' }) }
  } else if (floor === 8) {
    const vault = c.chests.find((ch) => ch.id.includes('-boss'))
    if (vault) { vault.lock = { keyId: 'keyGlacierVault' }; c.keyDrops.push({ monsterId: 'boss', itemId: 'keyGlacierVault' }) }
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
  else { theme = 'cave'; ends = buildFloor1Cave(c) }
  applyFloorLocks(c, floor) // lock a subset of chests (pick / key) per the floor rules
  if (theme === 'mountain' || theme === 'forest' || theme === 'glacier' || theme === 'swamp') buildNightSky(c.group) // open-air floors get a sky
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
    hazards: c.hazards,
    slowZones: c.slowZones,
    traps: c.traps,
    keyDrops: c.keyDrops
  }
}
