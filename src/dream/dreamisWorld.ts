import * as THREE from 'three'
import { tiledMaterial } from './textures'
import { texFor } from './g2props/kit'
import { box, crossSprite, makeRng, buildNightSky, SKIN, type DreamWorld, type Aabb, type WalkSurface, type ForageKind } from './worldKit'
import { buildFire } from './fireMesh'
import { buildPortal } from './portalMesh'
import { buildMageTower } from './towerKit'
import { groundShadow, lightPool } from './decals'
import { ALL_G2_PROPS } from './g2props'
import { castleColliders, castleGates, castleWalkSurfaces } from './g2props/rich'
import { buildWestPlateau } from './g2props/west'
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
 *   • The RICH PLATEAU  (east of the wall) — an elevated terrace at y 6 behind
 *     a broken wall hole + grand staircase, crowned by the castle. The old
 *     money promenades up there; its houses are placed via the level editor.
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
  /** guild-trainer id (systems trainer table), if this NPC teaches stats/skills. */
  trainer?: string
  /** Spawn floor height (feet y) — e.g. 3.9 for the guildmaster in the upstairs
   *  office. Defaults to the ground (0). */
  y?: number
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

/** Mirrors `lumber.ts`'s `TreeKind` — restated here rather than imported for the
 *  same reason `DungeonVein` restates `VeinKind`: the dream layer keeps no
 *  dependency on the game layer. */
export type WorldTreeKind = 'pine' | 'oak'
/**
 * A choppable tree of the forest ring — the overworld's `DungeonVein`. `mesh` is
 * the tree's OWN group (its crossed sprites + ground shadow), so the scene can
 * lift the whole tree out in one `remove` when it is felled and drop a stump in
 * its place.
 *
 * These carry NO collider, exactly like every other tree in the ring. That is
 * what makes felling safe here: mining must KEEP a spent vein's rock because the
 * rock has a collider that would otherwise stand as an invisible wall, whereas a
 * sprite tree blocks nothing and can simply be removed.
 */
export interface DreamisTree { id: string; x: number; z: number; kind: WorldTreeKind; stems: number; mesh: THREE.Group }

export interface DreamisWorld extends DreamWorld {
  props: Map<string, THREE.Object3D>
  npcSpots: NpcSpot[]
  gates: Array<{
    id: string; x: number; z: number
    /** Ground height at the gate (deck gates like the castle's sit at y 6);
     *  the scene lifts the focus label by it. Defaults to street level (0). */
    y?: number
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
  /** Craft stations (forge/anvil/grindstone/alchemy/cauldron/tanningRack/
   *  workbench) — the scene registers each as an interactable that opens the
   *  craft panel for its kind. */
  stations: Array<{
    id: string
    kind: 'forge' | 'anvil' | 'grindstone' | 'alchemy' | 'cauldron' | 'tanningRack' | 'workbench' | 'woodwork' | 'scrollDesk' | 'runeShrine' | 'spellCrystal'
    x: number
    z: number
    nameKey: string
    /** Floor height (feet y) for stations on an upper storey — the spell
     *  crystal stands on the mage tower's TOP DECK (y 9.5), and its
     *  interactable must be floor-aware or the prompt leaks to the ground
     *  lab three discs below (pass it as `y` when registering). */
    y?: number
  }>
  /** Choppable trees in the outskirts (the scene registers each as an axe
   *  interactable and swaps it for a stump once felled). */
  trees: DreamisTree[]
  /** Beds — interactable spots to pass time; `owner` NPC grumbles if it's theirs. */
  beds: Array<{ id: string; x: number; z: number; owner: string }>
  /** Forageable plants in the outskirts (scene spawns pickupable sprites). */
  /** Forageable plants in the outskirts. Only TIER-1 alchemy plants grow here —
   *  the better tiers are the dungeon's reward, and `kingsSorrel` never grows in
   *  the overworld at all (see alchemy-job.md). */
  forage: Array<{ kind: ForageKind; x: number; z: number }>
  /** Every building footprint (centre + size). This is the authority the builder
   *  itself uses for "is this spot inside a house" (`inBuilding`), exposed so
   *  tests can ask the same question — a hand-typed coordinate landing in a
   *  footprint is otherwise invisible until someone walks in and sees a herb
   *  growing through the floor. */
  buildingRects: Array<{ x: number; z: number; w: number; d: number }>
  /** The dungeon portal's spot (the scene wires it to the /dungeon route). */
  dungeonPortal: { x: number; z: number }
  guildBoard: { x: number; z: number }
}

// ── named waypoints: the street network the townsfolk walk between ──
const WP: Record<string, [number, number]> = {
  DOCK: [0, 34], GATE_S: [0, 24], MARKET: [0, 15], CROSS_T: [0, 8],
  FORGE_JCT: [0, 2], ART: [0, -4], CROSS_A: [0, -10], PLAZA: [0, -20],
  HIGH: [0, -30], GUILD_SQ: [0, -44], GATE_N: [0, -62],
  // Guild Quarter (the extended north end) — the Adventurers' Guild hall
  GUILD: [14, -43], GUILD_YARD: [-14, -47],
  // guild INTERIOR vertical route: door → up the east staircase → across the
  // mezzanine's clear south lane (in front of the dining tables) → through the
  // archway to the guildmaster's upstairs office (lets NPCs climb to floor 2)
  GUILD_DOOR: [14, -40], GD_STAIR_B: [21, -41], GD_STAIR_T: [21, -49],
  GD_MEZZ2: [21, -50.5], GD_MEZZ: [14, -50.5], GD_ARCH: [14, -57], GD_OFFICE: [14, -60],
  // trading district spurs — building nodes sit OUTSIDE the door so agents
  // approach from the street and enter through the doorway (never a wall)
  // STALL_E sits in open market ground, clear of the tavern's west wall
  // (x 7.35..7.65) AND the bench at z≈17 that hem the old corner spot
  TRADER: [-24, 21.5], TAVERN: [12, 19], STALL_W: [-8, 16.8], STALL_E: [6.5, 15],
  BARRACKS: [24, 10], YARD: [18, 22], PRISON: [23, 24],
  // artisan spurs
  SMITHY: [-15, 5], ARMOURY: [22, 6], ALCHEMY: [-22, -8.5],
  // high district spurs
  // FOUNTAIN sits EAST of the basin with ≥0.5 clearance from the rim collider:
  // agents advance a path node only within 0.18 while the solver holds them
  // 0.3 off collider faces, so a node inside (or hugging) the rim is
  // unreachable — the warden jammed on the fountain for exactly this.
  // COURT + ESTATE_W sit centred in the gap between the z≈−14.5 garden fence
  // and the building fronts (same reachability rule as FOUNTAIN above)
  COURT: [-24, -16], FINEGOODS: [24, -15.5], FOUNTAIN: [3.2, -22], MAYOR: [-15, -33],
  // FOUNT_W bends the main-street spine AROUND the plaza fountain: the basin
  // (x ±2.11 · z −26.11..−21.68) sits dead-centre on the old PLAZA↔HIGH leg, so
  // any agent walking that leg at x≈0 hit the rim face head-on — and a face-
  // centre hit gives a push exactly anti-parallel to the motion: a deadlock
  // (Lady Sabine froze there commuting from the plateau to the tavern; the
  // mayor's nightly walk home had the same landmine). The dogleg passes the
  // basin's west side with corner-graze at worst, which slides.
  FOUNT_W: [-4.4, -24],
  ESTATE_W: [-30, -27.6], ESTATE_E: [22, -29],
  // outskirts
  MINE: [-46, -6],
  // the Farm Gate post (outside the east wall) — the gate watch's meal-route anchor
  GATE_E: [41.5, -7],
  // the RICH PLATEAU (the elevated terrace behind the east wall): the chain
  // leaves the upper cross street at ESTATE_E, follows the cobble path to the
  // broken WALL HOLE at z −36 (open ground — the old z −48 entry was crowded
  // by the guild's east wings), climbs the grand stairs (y 0 → 6) and crosses
  // the terrace to the castle gate. RICH_STAIRS sits ON the stairs (~y 3);
  // RICH_TOP / RICH / CASTLE_WP live at deck height y 6.
  RICH_PATH: [33, -31], RICH_HOLE: [40, -36], RICH_STAIRS: [46, -36],
  RICH_TOP: [54, -36], RICH: [64, -48], CASTLE_WP: [70, -48],
  // the ROYAL COURT posts — one personal anchor node per royal, exactly ON
  // their fixture freepoint. A routine's enter always walks gotoWp() first,
  // and three fixtures sharing CASTLE_WP all converged on that one node at
  // spawn and deadlocked (advance 0.18 < separation 0.84 — the ART landmine,
  // twice over). With a personal node at the post, nearestWaypoint() IS the
  // post: the path is a zero-length no-op and nobody ever contests a node.
  // The posts stand on the FORECOURT, west of the castle prop's gatehouse
  // door plane (x ≈ 63.6 — the prop's studded-oak leaves are visual-only, but
  // royals holding court BEHIND a shut-looking gate read as missing). A loose
  // arc facing the stair head; every post keeps ≥2.0 clear of the RICH node
  // (64,−48) and the plateau gentry's SIT freepoints so nothing ever jams.
  KING_POST: [61.8, -48], QUEEN_POST: [60.9, -45.8], HEIR_POST: [60.9, -50.2],
  // the WEST TERRACE (the town's other elevated district — a promenade at deck
  // y 6, WEST of the wall). Mirror of the plateau chain: the housing district
  // leaves at WEST_PATH, through the broken WALL HOLE at z −36 (WEST_HOLE),
  // climbs the grand stairs (WEST_STAIRS ~y 3) to the deck lip (WEST_TOP, y 6)
  // and out onto the plaza by the fountain (WEST_PLAZA, y 6). All deck nodes
  // keep ≥0.5 clear of the parapet, the stair cheeks and the fountain kerb.
  WEST_PATH: [-50, -31], WEST_HOLE: [-66, -36], WEST_STAIRS: [-74, -36],
  WEST_TOP: [-84, -36], WEST_PLAZA: [-91, -36],
  // ── MAGE-TOWER teacher posts — one personal anchor node per tower mage,
  // exactly ON that mage's fixture freepoint (the KING_POST lesson): a routine's
  // enter always walks gotoWp() first, and `nearestWaypoint` for a mage standing
  // on a tower floor would otherwise anchor to GUILD_YARD, ~15 m away THROUGH
  // the tower shell — the mage would grind against the wall forever. With a
  // personal node at the post, nearestWaypoint() IS the post and the path is a
  // zero-length no-op (findPath start===goal → [start] needs no edges).
  // These nodes are deliberately UNCONNECTED: the waynet is 2-D and the posts
  // sit on the tower's stacked floor discs (y 0 / 6 / 9.5) — any edge to the
  // street graph would be a "walkable" straight line through the stone shell
  // (and, for the upper floors, through thin air). Nothing else ever anchors
  // here: the nearest exterior walk line (the z −48 cross street) stays ≥5 m
  // away, and GUILD_YARD wins for everything on it.
  MT_FONTRADIS: [-29.84, -57.01], MT_SERPENTIS: [-28.84, -59.15],
  MT_VYLAN: [-29.82, -57.82], MT_AETHERIS: [-28.63, -59.24],
  MT_ZYRON: [-29.73, -58.5], MT_RYKAR: [-28, -59.4]
}

/** Freepoints — [prefix, x, z, yaw, wp, via?]. `via` is a chain of doorway
 *  approach points the agent walks THROUGH before the spot, so it enters a
 *  building by the door (last via point is just inside the doorway). */
type Fp = [string, number, number, number, string, Array<[number, number]>?]
const FREEPOINTS: Fp[] = [
  // ── EXTERIOR posts (clear of walls/counters) ──
  ['GUARD', -3.7, 22.4, 0, 'GATE_S'], ['GUARD', 3.7, 22.4, 0, 'GATE_S'],
  ['GUARD', -3.7, -40.4, Math.PI, 'GATE_N'], ['GUARD', 3.7, -40.4, Math.PI, 'GATE_N'],
  // Farm Gate posts: OUTSIDE the town, flanking the road, facing east (+x =
  // yaw −π/2) toward arriving travellers — G2 gate-watch style
  ['GUARD', 41.5, -3.6, -Math.PI / 2, 'GATE_E'], ['GUARD', 41.5, -10.4, -Math.PI / 2, 'GATE_E'],
  // the rich PLATEAU promenade (deck y 6): strolling/resting spots on the
  // terrace lawn by the stair head + along the castle path — every spot keeps
  // ≥0.48 clearance from the parapet, the stair cheeks and the castle footprint
  // (the same reachability rule the waypoints obey)
  ['STAND', 56, -41, 0, 'RICH_TOP'], ['STAND', 55.5, -31.5, Math.PI, 'RICH_TOP'],
  ['SIT', 61.5, -41.5, 0, 'RICH'], ['SIT', 60, -52, Math.PI, 'RICH'],
  // the ROYAL COURT at the castle gate (deck y 6): one fixture post each for
  // the King, Queen and Heir — the castle interior is not yet dressed, so they
  // hold court OUTSIDE, in the mouth of the gate corridor (open x < 71 ·
  // z −51..−45). Every post keeps ≥1.2 clearance from the castle-wing collider
  // faces (x 71 / z −45 / z −51) and stays ≥1.4 off the CASTLE_WP node itself
  // so routed agents can still arrive there — the same care the waypoints get.
  // Each is anchored to its OWN *_POST waypoint (see the WP table) so the
  // routine's gotoWp is a zero-length no-op — three fixtures sharing one
  // anchor node contest it at spawn and deadlock (advance 0.18 < separation
  // 0.84). yaw π/2 faces −x (west), toward petitioners coming up the stairs.
  ['KING', 61.8, -48, Math.PI / 2, 'KING_POST'],
  ['QUEEN', 60.9, -45.8, Math.PI / 2, 'QUEEN_POST'],
  ['HEIR', 60.9, -50.2, Math.PI / 2, 'HEIR_POST'],
  // the WEST TERRACE promenade (deck y 6): strolling/resting spots on the plaza
  // by the fountain + the far obelisk end — each ≥0.5 off the parapet, the stair
  // cheeks and the fountain kerb (x −101..−97 · z −38..−34), like the RICH spots
  ['STAND', -88, -41, 0, 'WEST_TOP'], ['SIT', -92, -31, Math.PI, 'WEST_PLAZA'],
  ['STAND', -108, -36, -Math.PI / 2, 'WEST_PLAZA'],
  // ── MAGE-TOWER teacher posts: one unique fixture freepoint per tower mage, AT
  // its spawn and ON its personal MT_* anchor node (see the WP table), so every
  // routine block resolves without navigation — the whole routine of each mage
  // lives on ONE floor because the 2-D waynet cannot path the spiral between
  // floors (Haynold's rule, applied five more times). No `via`: they never
  // transit a doorway. Each yaw faces the tower's axis (yaw 0 = −z), i.e. into
  // the room. Positions are the tower's polar frame written out as literals
  // (MAGE_TOWER is declared below FREEPOINTS — TDZ forbids referencing it here);
  // the npcSpots that must match are derived from MAGE_TOWER and land within
  // ~0.01 m, far under gotoPoint's 0.12 arrival slack. ──
  ['MAGE_FONTRADIS', -29.84, -57.01, -1.31, 'MT_FONTRADIS'], // ground, bearing 165° r 1.9
  ['MAGE_SERPENTIS', -28.84, -59.15, -2.67, 'MT_SERPENTIS'], // ground, bearing 243° r 1.85
  ['MAGE_VYLAN', -29.82, -57.82, -1.75, 'MT_VYLAN'], // study floor y 6, bearing 190° r 1.85
  ['MAGE_AETHERIS', -28.63, -59.24, -2.79, 'MT_AETHERIS'], // study floor y 6, bearing 250° r 1.85
  ['MAGE_ZYRON', -29.73, -58.5, -2.09, 'MT_ZYRON'], // top deck y 9.5, bearing 210° r 2.0
  ['MAGE_RYKAR', -28, -59.4, -Math.PI, 'MT_RYKAR'], // top deck y 9.5, bearing 270° r 1.9
  // shopkeepers stand at the FRONT of their counter, clear of the solid box
  // (each is nudged ~0.6 m off the counter face so the sprite never clips it)
  ['STAND', -27, 19.4, Math.PI, 'TRADER'], ['STAND', 25, 3.9, Math.PI, 'ARMOURY'],
  ['STAND', -25, -10.6, Math.PI, 'ALCHEMY'], ['STAND', 27, -18.1, Math.PI, 'FINEGOODS'],
  ['STAND', -8, 16, Math.PI, 'STALL_W'], ['STAND', 8, 16, Math.PI, 'STALL_E'],
  ['SMITH', -14.5, 3, 0, 'SMITHY'], // beside the anvil, clear of its collider
  ['STAND', 17, 21, Math.PI, 'YARD'], ['STAND', 19, 21, Math.PI, 'YARD'],
  // both sitters clear of the basin's rim collider (x ±2.11 · z −25.9..−21.89);
  // the west one faces east toward the water (yaw −π/2 → facing +x)
  ['SIT', 3, -22, 0, 'FOUNTAIN'], ['SIT', -3.2, -22, -Math.PI / 2, 'FOUNTAIN'],
  ['STAND', 2, 15, 0, 'MARKET'], ['STAND', -2, 15, 0, 'MARKET'],
  // ART-junction posts for the two generic citizens. WITHOUT these their STAND
  // blocks parked them exactly ON the ART spine node — and separateBodies holds
  // every other agent ≥0.84 away, so nobody crossing town could ever "arrive"
  // (0.18) at ART while they stood there (Lady Sabine orbited them for hours on
  // her way from the plateau to lunch). Both posts stand just off the street.
  ['STAND', -5.2, -4.2, -Math.PI / 2, 'ART'], ['STAND', 5.2, -3.6, Math.PI / 2, 'ART'],
  ['PICK', -46, -4, 0, 'MINE'],
  ['SLEEP', -44, -4, 0, 'MINE'], // the miner dosses at the worksite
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
  ['SIT', 24, 24, 0, 'PRISON'],
  // Adventurers' Guild hall (door x14, z−38): inside via (14,−40). The
  // receptionist stands behind the bar; adventurers dine at the ground tables.
  ['STAND', 13.5, -56.3, 0, 'GUILD', [[14, -40]]],
  ['EAT', 9.5, -45.4, 0, 'GUILD', [[14, -40]]], ['EAT', 9.5, -42.6, Math.PI, 'GUILD', [[14, -40]]],
  ['EAT', 16, -45.4, 0, 'GUILD', [[14, -40]]], ['EAT', 16, -42.6, Math.PI, 'GUILD', [[14, -40]]],
  ['SIT', 8, -49, 0, 'GUILD', [[14, -40]]], ['STAND', 20, -46, Math.PI, 'GUILD', [[14, -40]]],
  // the guild kitchen nook: the cook's post, standing at the FRONT of the hearth
  // stove (`stove-guild`, body x[7.85,8.95]·z[−41.35,−40.45], firebox facing +z)
  // and facing it (yaw 0 = −z). 0.5 m off the stove face (agent radius 0.3 → 0.2 m
  // clear, so she is never ejected off her own spot), 1.75 m off the hall's south
  // wall (inner face z−38.2) and 2.2 m from the alchemy bench — genuinely INSIDE
  // the room, not buried in a wall like the older FP_STANDs. Reached down the
  // clear z≈−40 lane from the door approach point (14,−40).
  ['COOK', 8.4, -39.95, 0, 'GUILD', [[14, -40]]],
  // the cook's night berth — she lies down in the kitchen nook rather than trek
  // to the inn (see `cookRoutine`). Off the stove, clear floor.
  ['SLEEP', 10.4, -40.2, 0, 'GUILD', [[14, -40]]],
  // ── FIXTURE posts: one unique freepoint per stationary NPC, AT its spawn, so
  //    its routine (day stand / night lie-down) never moves it off its spot. The
  //    three trainers stand in a row inside the guild hall; the via enters by the
  //    door like every other guild freepoint. ──
  ['TEACH_STR', 6, -47, Math.PI, 'GUILD', [[14, -40]]],
  ['TEACH_BOW', 11.5, -47, Math.PI, 'GUILD', [[14, -40]]],
  ['TEACH_MAG', 16.5, -47, Math.PI, 'GUILD', [[14, -40]]],
  // the herald preaches in the plaza by the fountain; the warden watches the
  // dungeon portal; the furrier keeps his Hunter's-Lodge counter
  ['HERALD', -4.5, -23.5, 0, 'PLAZA'],
  ['WARDEN', 10.5, -20.5, Math.PI, 'PLAZA'],
  ['FURRIER', -13, -51.3, 0, 'GUILD_YARD', [[-13, -49]]],
  // the guildmaster's UPSTAIRS office — the GD_* waynet chain climbs the stairs
  // to reach it, so no via list is needed here
  ['STAND', 14, -61, Math.PI, 'GD_OFFICE']
]

/** Build the shared town waynet: a connected street graph + freepoints. */
export const buildDreamisWaynet = (): Waynet => {
  const net = new Waynet()
  for (const [name, [x, z]] of Object.entries(WP)) net.addWaypoint(name, x, z)
  // main street spine (harbour → upper gate)
  // the spine doglegs through FOUNT_W between PLAZA and HIGH — see the WP note
  const spine = ['DOCK', 'GATE_S', 'MARKET', 'CROSS_T', 'FORGE_JCT', 'ART', 'CROSS_A', 'PLAZA', 'FOUNT_W', 'HIGH', 'GUILD_SQ', 'GATE_N']
  for (let i = 0; i < spine.length - 1; i++) net.connect(spine[i]!, spine[i + 1]!)
  // district spurs off the spine
  const spurs: Array<[string, string]> = [
    ['MARKET', 'TRADER'], ['MARKET', 'TAVERN'], ['MARKET', 'STALL_W'], ['MARKET', 'STALL_E'],
    ['MARKET', 'BARRACKS'], ['MARKET', 'YARD'],
    ['FORGE_JCT', 'SMITHY'], ['ART', 'ARMOURY'], ['CROSS_A', 'ALCHEMY'],
    ['PLAZA', 'COURT'], ['PLAZA', 'FINEGOODS'], ['PLAZA', 'FOUNTAIN'],
    ['HIGH', 'MAYOR'], ['HIGH', 'ESTATE_W'], ['HIGH', 'ESTATE_E'],
    ['GUILD_SQ', 'GUILD'], ['GUILD_SQ', 'GUILD_YARD'],
    ['ART', 'MINE'],
    // GATE_E gives the Farm Gate guards a post node with meal routing back to town
    ['ART', 'GATE_E'],
    // the plateau chain: street → cobble path → wall hole → grand stairs →
    // terrace deck → castle gate (ESTATE_E hangs off HIGH already, above)
    ['ESTATE_E', 'RICH_PATH'], ['RICH_PATH', 'RICH_HOLE'], ['RICH_HOLE', 'RICH_STAIRS'],
    ['RICH_STAIRS', 'RICH_TOP'], ['RICH_TOP', 'RICH'], ['RICH', 'CASTLE_WP'],
    // the royal-court post nodes hang off RICH, the open-air promenade node
    // before the forecourt (CASTLE_WP sits behind the gatehouse door plane)
    ['RICH', 'KING_POST'], ['RICH', 'QUEEN_POST'], ['RICH', 'HEIR_POST'],
    // the WEST TERRACE chain: the housing district → wall hole → grand stairs →
    // deck lip → plaza (mirror of the east plateau chain). ESTATE_W already
    // hangs off HIGH, so the west promenade joins the street network there.
    ['ESTATE_W', 'WEST_PATH'], ['WEST_PATH', 'WEST_HOLE'], ['WEST_HOLE', 'WEST_STAIRS'],
    ['WEST_STAIRS', 'WEST_TOP'], ['WEST_TOP', 'WEST_PLAZA'],
    // guild vertical route (chained: hall → stairs → mezzanine south lane → office)
    ['GUILD', 'GUILD_DOOR'], ['GUILD_DOOR', 'GD_STAIR_B'], ['GD_STAIR_B', 'GD_STAIR_T'],
    ['GD_STAIR_T', 'GD_MEZZ2'], ['GD_MEZZ2', 'GD_MEZZ'], ['GD_MEZZ', 'GD_ARCH'], ['GD_ARCH', 'GD_OFFICE']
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
  r(20, 22, SIT, 'TAVERN', 'EAT'),
  // to bed by 22:00 — the town's blanket rule (matches G2, where 22-23h is the
  // overwhelming sleep-start). The SLEEP freepoint is by the inn beds, and a
  // sleeper climbs the nearest one (agentSprites.nearestSleepSpot).
  r(22, 7, SLEEP, 'TAVERN', 'SLEEP')
]
/** Noble/official: hold court/office, dine, take the evening air, sleep home. */
const nobleRoutine = (seatWp: string, seatFp: string, homeWp: string): RoutineEntry[] => [
  r(8, 13, SIT, seatWp, seatFp),
  r(13, 14, SIT, 'TAVERN', 'EAT'),
  r(14, 19, SIT, seatWp, seatFp),
  r(19, 22, SIT, 'FOUNTAIN', 'SIT'),
  r(22, 8, SLEEP, homeWp, 'SLEEP')
]
/** Guild cook: work the hall's kitchen stove either side of the midday service
 *  and take her own meals at the guild tables — she never leaves the hall (the
 *  guild feeds itself), so she needs no night trek across town to the inn. */
const cookRoutine = (): RoutineEntry[] => [
  r(5, 12, WORK, 'GUILD', 'COOK'),
  r(12, 13, SIT, 'GUILD', 'EAT'),
  r(13, 21, WORK, 'GUILD', 'COOK'),
  r(21, 22, SIT, 'GUILD', 'EAT'),
  // she beds down IN the hall (a `GUILD`/`SLEEP` freepoint by the kitchen) — she
  // was the one routine with no sleep block at all, and trekking her across town
  // to the inn would contradict "never leaves the hall". Lies on the floor there.
  r(22, 5, SLEEP, 'GUILD', 'SLEEP')
]
/**
 * Stationary FIXTURE NPCs (teachers, the herald, the dungeon warden, the
 * furrier) — they hold one post all day and must NOT wander, because the player
 * looks for them at a known spot. They still sleep: this holds them at their own
 * freepoint by day and lies them down on it at 22:00. Day and night name the
 * SAME freepoint, so the agent never navigates — it only swaps stand→lie in
 * place (no cross-town pathing, no walk-through-walls risk). They have no bed, so
 * they lie flat on the ground where they work, which G2 fixture NPCs also do.
 */
const fixtureRoutine = (wp: string, fp: string): RoutineEntry[] => [
  r(7, 22, STAND, wp, fp),
  r(22, 7, SLEEP, wp, fp)
]
/** Mine labourer: work the site all day, sleep on-site (fallback idle). */
const labourRoutine = (siteWp: string, workFp: string): RoutineEntry[] => [
  r(6, 20, WORK, siteWp, workFp),
  // the miner dosses down at the worksite (a SLEEP freepoint at MINE) — a remote
  // labourer sleeping by his work, and no cross-map trek home at dusk
  r(20, 6, SLEEP, siteWp, 'SLEEP')
]

/**
 * THE MAGE TOWER — the town's arcane landmark, in the north-west of the High
 * District. Exported because `worldFurnishings.ts` derives the tower's whole
 * interior layout from these three numbers (see `MAGE_TOWER_*` there): the
 * furniture is placed in POLAR coordinates around this axis, so the site and the
 * furnishings can never drift apart.
 *
 * ── siting ──
 * The free ground in the upper town is the north-west corner: the Guild Hall
 * fills x[3,25]·z[−58,−38], the Hunter's Lodge x[−18,−8]·z[−56,−48] and the
 * Mayor's Manor x[−21.5,−8.5]·z[−43.5,−34.5]. Centred here the tower's widest
 * part (the roof cone, R+0.7 = 6.2) clears the Hunter's Lodge by 3.8 m, the west
 * wall by 3.1 m, the north wall by 1.6 m and the z=−48 cross street by 0.8 m —
 * so it fronts onto that street without ever standing in it.
 *
 * ── door angle ──
 * `doorA` is a compass bearing in the tower's own frame: the shell is laid out
 * as (cos a, sin a), so 0 = +x and π/2 = +z. The player reaches this corner by
 * turning west off the main street onto the z=−48 cross street and walking north,
 * i.e. they arrive from the SOUTH — so the doorway faces +z (π/2) and greets
 * them head-on. (The kit's default of π faces −x, into the west town wall; the
 * +x face that a mid-town site would want is here just the 3.8 m gap between the
 * tower and the back of the Hunter's Lodge.) The `banner: true` flag hangs the
 * `flag-mage` colours over this doorway AND on the far side, so the tower reads
 * as a mage tower both from the street and from the north gate road.
 */
export const MAGE_TOWER = { x: -28, z: -57.5, doorA: Math.PI / 2 }

// town interior extents (wall runs just outside these)
const X0 = -38
const X1 = 38
// the WEST wall is pushed 15 m further out than the other interior faces to open
// up a new PRIVATE-HOUSING DISTRICT on the west side (empty ground, dressed later
// via the level editor). Only the wall geometry uses WEST_X; the mine road,
// forage and forest-ring scatter keep referencing X0 so their layout (and the
// persisted forest-tree rnd stream) is unchanged.
const WEST_X = X0 - 30 // −68 (west wall pushed out twice for the housing district)
const ZS = 26 // south wall (Harbour Gate)
const ZN = -66 // north wall (Upper Gate) — extended north to clear the Guild Hall's back wall (z−58)
const WALL_H = 5
// the east-wall Farm Gate (the third town gate, onto the east farmland road)
const FARM_GZ = -7
// ── the RICH PLATEAU: an elevated stone terrace (the town's "second floor",
//    deck at y 6) EAST of the wall, reached through a broken WALL HOLE at
//    z −36 and a grand balustraded staircase. It replaces the old ground-level
//    walled annex (which crowded its z −48 gate against the guild's wings). ──
const PLAT_X0 = 52
const PLAT_X1 = 106 // pushed east so the enlarged castle (keep 24×21) + bailey housing strips fit
const PLAT_Z0 = -72 // north edge
const PLAT_Z1 = -1 // south edge (extended +15 m south to seat rich houses clear of the castle)
const PLAT_Y = 6 // terrace deck height
const HOLE_Z = -36 // wall-hole centre; the opening spans z −38.5..−33.5
const HOLE_W = 5

const flat = (color: number): THREE.MeshBasicMaterial => new THREE.MeshBasicMaterial({ color })

export const buildDreamisWorld = (): DreamisWorld => {
  const group = new THREE.Group()
  const colliders: Aabb[] = []
  const surfaces: WalkSurface[] = [] // walkable elevated floors (the guild mezzanine)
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
  // The sea is a real, VISIBLE surface: it starts at the shoreline just past the
  // harbour front (the map art puts the shore at world z≈40) and runs south past
  // the roam bounds. It sits at y 0.012 — above the land plane (0) but below the
  // hull shadows (0.02) and every wooden walkway over it (causeway 0.05 / piers
  // 0.06 / dock 0.07), so no two planes are coplanar. Matching colliders are
  // pushed after the harbour is built (they reference the dock/pier/cog extents)
  // so the water is unwalkable.
  const SEA_SHORE_Z = 42
  // the sea runs south + sideways all the way UNDER the mountain-silhouette
  // ring (r 150), because the rich plateau's deck (y 6) sees over every nearby
  // edge: a plane that stopped short left a sky-blue band between the water
  // and the tree line. Same texel density as the old 260×90 plane.
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(400, 128), tiledMaterial('water', 25, 9))
  sea.rotation.x = -Math.PI / 2
  sea.position.set(0, 0.012, SEA_SHORE_Z + 64)
  group.add(sea)
  const waterTexture = (sea.material as THREE.MeshBasicMaterial).map

  // ONE ground plane (a second coplanar dirt plane z-fought with this one);
  // paving sits clearly above it, cross streets clearly above the main street,
  // so nothing shares a height and there is no z-fighting.
  // 400×400 (not 260): the plane must reach PAST the mountain ring (r 150) in
  // every direction, or the elevated plateau looks over its edge into the sky
  // dome — the "hole in the world" seen from the deck. Texel density kept at
  // 5 m/repeat (80 repeats over 400 m = the old 52 over 260).
  const land = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), tiledMaterial('floor-dirt', 80, 80))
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
  for (const cz of [16, -2, -22, -48]) {
    const cross = new THREE.Mesh(new THREE.PlaneGeometry(X1 - X0 - 6, 5), tiledMaterial('cobble', 18, 4))
    cross.rotation.x = -Math.PI / 2
    cross.position.set(0, 0.04, cz)
    group.add(cross)
  }

  // ── town wall + battlements ──
  // real per-run length varies ~24-65m across the perimeter, so a single fixed
  // repeat (the old tiledMaterial('wall-stone', 4, 2)) made short runs show
  // tiny stones and long runs show huge ones. texFor derives the repeat from
  // each run's OWN real length/height instead, at a fixed 3m-per-tile density
  // (matches the castle's own `castle-stone` tileMeters=3, and is close to the
  // old (4,2)-over-WALL_H=5 vertical tile size of 2.5m, so the wall's stone
  // scale reads the same as before — just now consistent along its length).
  const wallMatFor = (w: number, h: number): THREE.Material => texFor('wall-stone', w, h, 3)
  const merlon = flat(0x6b6b73)
  const wallRun = (x0: number, z0: number, x1: number, z1: number): void => {
    const cx = (x0 + x1) / 2
    const cz = (z0 + z1) / 2
    const len = Math.hypot(x1 - x0, z1 - z0)
    const horiz = Math.abs(x1 - x0) > Math.abs(z1 - z0)
    const sx = horiz ? len : 1.4
    const sz = horiz ? 1.4 : len
    box(group, colliders, cx, WALL_H / 2, cz, sx, WALL_H, sz, wallMatFor(len, WALL_H))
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
  // south wall (harbour) with a central gate gap — the WEST run reaches to WEST_X
  // so it closes the corner with the pushed-out west wall (private-housing district)
  wallRun(WEST_X, ZS, -GATE_W / 2, ZS)
  wallRun(GATE_W / 2, ZS, X1, ZS)
  // north wall (upper) with a central gate gap — WEST run likewise reaches WEST_X
  wallRun(WEST_X, ZN, -GATE_W / 2, ZN)
  wallRun(GATE_W / 2, ZN, X1, ZN)
  // west wall — pushed 15 m west of X0 to enclose the housing district, and now
  // BROKEN by a wall hole at z −36 (mirror of the east plateau's hole) that leads
  // out to the WEST TERRACE's grand staircase (z −38.5..−33.5 — a hole, no gate)
  wallRun(WEST_X, ZS, WEST_X, HOLE_Z + HOLE_W / 2)
  wallRun(WEST_X, HOLE_Z - HOLE_W / 2, WEST_X, ZN)
  // east wall — split by the Farm Gate (z −7) and the broken WALL HOLE that
  // leads to the rich plateau's grand stairs (z −38.5..−33.5 — a hole, no gate)
  wallRun(X1, ZS, X1, FARM_GZ + GATE_W / 2)
  wallRun(X1, FARM_GZ - GATE_W / 2, X1, HOLE_Z + HOLE_W / 2)
  wallRun(X1, HOLE_Z - HOLE_W / 2, X1, ZN)

  // ── gate towers + a closable DOUBLE fortress gate ──
  const buildGate = (id: string, gz: number, facing: number): void => {
    for (const sx of [-1, 1]) {
      const tx = sx * (GATE_W / 2 + 1.8)
      box(group, colliders, tx, 3.4, gz, 3.4, 6.8, 3.4, wallMatFor(3.4, 6.8))
      box(group, null, tx, 7, gz, 3.8, 0.6, 3.8, merlon)
      for (let a = 0; a < 4; a++) box(group, null, tx + (a % 2 ? 1.4 : -1.4), 7.6, gz + (a < 2 ? 1.4 : -1.4), 0.8, 0.9, 0.8, merlon)
    }
    // lintel: 1.7 deep, NOT 1.6 — at 1.6 its wall-plane faces landed exactly on
    // the flanking wallRun merlons' 1.6-deep faces and the overlap z-fought
    box(group, null, 0, 6.2, gz, GATE_W + 1.2, 1.4, 1.7, wallMatFor(GATE_W + 1.2, 1.4)) // lintel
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
      const leafT = 0.32, bandT = 0.42
      // The iron straps must BITE INTO the leaf, not sit flush with it. At the
      // old `0.05` the band's back face landed on exactly `-leafT/2` — the leaf's
      // own back face — so from behind the gate the two fought per-pixel and the
      // straps dithered. Deriving the offset keeps the back edge strictly inside
      // the plank however either thickness is tuned later.
      const bandZ = (bandT - leafT) / 2 + SKIN * 4 // back face sits SKIN*4 inside the leaf
      box(pivot, null, cx, 2.6, 0, halfW, 5.2, leafT, gateMat)
      for (const by of [1, 2.6, 4.2]) box(pivot, null, cx, by, bandZ, halfW + 0.1, 0.3, bandT, bandMat)
      box(pivot, null, cx, 2.6, bandZ, 0.32, 5, bandT, bandMat)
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

  // ── the same fortress gate, rotated 90° for gates in a north–south wall
  //    (gateway at x = gx, passage along x). `facing` +1 = opens onto x > gx. ──
  const buildGateEW = (id: string, gx: number, gz: number, facing: number): void => {
    for (const sz of [-1, 1]) {
      const tz = gz + sz * (GATE_W / 2 + 1.8)
      box(group, colliders, gx, 3.4, tz, 3.4, 6.8, 3.4, wallMatFor(3.4, 6.8))
      box(group, null, gx, 7, tz, 3.8, 0.6, 3.8, merlon)
      for (let a = 0; a < 4; a++) box(group, null, gx + (a % 2 ? 1.4 : -1.4), 7.6, tz + (a < 2 ? 1.4 : -1.4), 0.8, 0.9, 0.8, merlon)
    }
    // lintel 1.7 deep (not the merlons' 1.6) — see buildGate's lintel note
    box(group, null, gx, 6.2, gz, 1.7, 1.4, GATE_W + 1.2, wallMatFor(GATE_W + 1.2, 1.4)) // lintel
    const gateMat = flat(0x5a3e20)
    const bandMat = flat(0x2c2824)
    const halfW = GATE_W / 2
    // fold the leaves toward the town side (foldX = the town-ward x direction)
    const foldX = facing > 0 ? -1 : 1
    const leaves: Array<{ pivot: THREE.Object3D; openRot: number; openAabb: Aabb }> = []
    for (const s of [-1, 1]) { // s = -1 north leaf, +1 south leaf
      const hingeZ = gz + s * halfW
      const pivot = new THREE.Group()
      pivot.position.set(gx, 0, hingeZ)
      const cz = -s * (halfW / 2) // plank reaches from the hinge to the centre
      const leafT = 0.32, bandT = 0.42
      const bandX = (bandT - leafT) / 2 + SKIN * 4 // strap back face inside the plank
      box(pivot, null, 0, 2.6, cz, leafT, 5.2, halfW, gateMat)
      for (const by of [1, 2.6, 4.2]) box(pivot, null, bandX, by, cz, bandT, 0.3, halfW + 0.1, bandMat)
      box(pivot, null, bandX, 2.6, cz, bandT, 5, 0.32, bandMat)
      group.add(pivot)
      // mirror of buildGate's swing: the x↔z swap flips rotation handedness
      const openRot = s * foldX * 1.8
      const openAabb: Aabb = {
        x0: gx + (foldX < 0 ? -2.7 : -0.3), x1: gx + (foldX < 0 ? 0.3 : 2.7),
        z0: hingeZ - 0.7, z1: hingeZ + 0.7
      }
      leaves.push({ pivot, openRot, openAabb })
    }
    const centerAabb: Aabb = { x0: gx - 0.4, z0: gz - halfW - 0.3, x1: gx + 0.4, z1: gz + halfW + 0.3 }
    colliders.push(centerAabb) // starts shut; the scene opens it
    gates.push({ id, x: gx, z: gz, leaves, centerAabb })
  }
  buildGateEW('farm', X1, FARM_GZ, 1) // the third town gate → east farmland road
  // (the old 'rich' gate at z −48 is gone — the plateau is entered through the
  //  broken wall hole at z −36 instead; see THE RICH PLATEAU below)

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
  // each house flies a tall profession banner (generated flag-* textures) so its
  // trade is readable from the fountain square
  const PROFESSION_FLAG: Record<string, string> = {
    Tavern: 'flag-tavern', Smithy: 'flag-smithy', Armoury: 'flag-armory', Alchemist: 'flag-alchemist',
    'Fine Goods': 'flag-jeweler', Trader: 'flag-trader', Courthouse: 'flag-courthouse',
    Barracks: 'flag-barracks', 'Mayor Manor': 'flag-mayor',
    Estate: 'flag-estate', Prison: 'flag-prison'
  }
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
    // wood houses wear FACHWERK (half-timber plaster + beams); stone stays stone.
    // Every wall box below gets its OWN world-sized material (`matFor(w,h)`, the
    // real width×height of THAT box) instead of one fixed tinted('wall-stone',2,2)
    // reused across walls of different real widths — the same mismatched-stone
    // scale bug as the housing shells, just tinted per-building here.
    const wallName = stone ? 'wall-stone' : 'fachwerk'
    const wallColor = pick(stone ? WALL_TINT_STONE : WALL_TINT_WOOD)
    const matFor = (w2: number, h2: number): THREE.Material => tinted(wallName, w2 / 2.2, h2 / 2.2, wallColor)
    const roofMat = tinted('roof-shingle', 0.5, 0.5, pick(ROOF_COLORS)) // real shingles
    const t = 0.3
    const dir = opts.door ?? 1
    const doorW = 1.6
    const backZ = cz - dir * (d / 2)
    const frontZ = cz + dir * (d / 2)
    // walls
    box(group, colliders, cx, h / 2, backZ, w, h, t, matFor(w, h))
    box(group, colliders, cx - w / 2, h / 2, cz, t, h, d, matFor(d, h))
    box(group, colliders, cx + w / 2, h / 2, cz, t, h, d, matFor(d, h))
    const segW = (w - doorW) / 2
    box(group, colliders, cx - (doorW / 2 + segW / 2), h / 2, frontZ, segW, h, t, matFor(segW, h))
    box(group, colliders, cx + (doorW / 2 + segW / 2), h / 2, frontZ, segW, h, t, matFor(segW, h))
    box(group, null, cx, (2.3 + h) / 2, frontZ, doorW, h - 2.3, t, matFor(doorW, h - 2.3)) // masonry filling the wall ABOVE the door (same density-matched wall material)
    // ── optional half-timber accents on wood houses (corner posts + a mid rail).
    //    Every dimension here is chosen so NO face of the beam lands on a face of
    //    the wall or the corner quoin — see SKIN in worldKit.ts. The old numbers
    //    (`frontZ + dir * 0.08`, span exactly `w`) put the beam's front face at
    //    frontZ+0.13, which is EXACTLY the quoin's face, and its ends exactly on
    //    the wall's x-faces: three coplanar pairs per house, and the dithered
    //    flicker they caused was the most visible z-fighting in the town.
    //    They were also buried: the wall's own face is at frontZ + t/2 = +0.15,
    //    i.e. in FRONT of the beam, so the timbering barely read at all.
    if (!stone && rng() < 0.55) {
      const beam = flat(0x3a2a1a)
      const bDepth = 0.1
      // sit PROUD of the wall, with the back edge sunk into it: overlapping
      // volumes never z-fight, only touching faces do
      const bz = frontZ + dir * (t / 2 + bDepth / 2 - SKIN * 3)
      for (const bx of [-w / 2 + 0.1 + SKIN * 4, w / 2 - 0.1 - SKIN * 4]) {
        box(group, null, cx + bx, h / 2, bz, 0.2, h, bDepth, beam) // corner posts
      }
      box(group, null, cx, h * 0.6, bz, w - SKIN * 8, 0.18, bDepth, beam) // mid rail
    }
    // ── base plinth: a paler dressed-stone foundation course, slightly proud, so
    //    the walls sit on a visible base instead of springing from bare dirt ──
    const pH = 0.45, pO = 0.11
    // same fix as the walls above: the plinth's own real length (which differs
    // between the front/back run, the side runs and the door-flanking segments)
    // decides its stone density, instead of one fixed tinted('wall-stone',3,1).
    const plinthFor = (w2: number, h2: number): THREE.Material => tinted('wall-stone', w2 / 2.2, h2 / 2.2, 0xa6a29a)
    box(group, null, cx, pH / 2, backZ, w + 2 * pO, pH, t + 2 * pO, plinthFor(w + 2 * pO, pH))
    for (const sx of [-1, 1]) box(group, null, cx + sx * w / 2, pH / 2, cz, t + 2 * pO, pH, d + 2 * pO, plinthFor(d + 2 * pO, pH))
    for (const sx of [-1, 1]) box(group, null, cx + sx * (doorW / 2 + segW / 2), pH / 2, frontZ, segW + pO, pH, t + 2 * pO, plinthFor(segW + pO, pH))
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
      const plank = (px: number, py: number, pz: number, sx: number, sy: number, sz: number): void => { box(group, null, px, py, pz, sx, sy, sz, shutter) }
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

    // ── PROFESSION FLAG: a tall banner rising above the roofline so the trade
    //    is readable from the fountain square.
    //
    //    It hangs on the building's STREET-FACING SIDE, not its front. The houses
    //    line the main street to the east and west and their doors face ±z, so a
    //    front-mounted banner presents its EDGE to anyone standing on the street
    //    — which is why they read as slivers from the fountain. Turning the
    //    banner to face x=0 is what makes it a sign rather than a decoration. ──
    const flagTex = PROFESSION_FLAG[label]
    if (flagTex) {
      const fmat = tiledMaterial(flagTex, 1, 1); fmat.side = THREE.DoubleSide
      const bw = 1.3, bh = 2.0
      const sdir = cx >= 0 ? -1 : 1 // toward the central street at x = 0
      const sideX = cx + (w / 2) * sdir // the street-facing wall face
      const mz = cz + d * 0.24 // along that wall, clear of both corners
      const poleBaseY = h * 0.7
      const topY = h + roofH + 1.9 // proud of the ridge, readable from afar
      const outX = sideX + sdir * 0.36
      box(group, null, sideX + sdir * 0.16, (poleBaseY + topY) / 2, mz, 0.12, topY - poleBaseY, 0.12, flat(0x3a2a1a)) // pole up the side face
      box(group, null, (sideX + outX) / 2, topY, mz, Math.abs(outX - sideX) + 0.2, 0.12, 0.12, flat(0x3a2a1a)) // cross-arm holding it proud
      box(group, null, sideX + sdir * 0.16, topY + 0.14, mz, 0.2, 0.26, 0.2, flat(0xc9a63a)) // gold finial
      const banner = new THREE.Mesh(new THREE.PlaneGeometry(bw, bh), fmat)
      banner.position.set(outX, topY - bh / 2 - 0.12, mz)
      // plane normal is +z; +π/2 turns it to +x, −π/2 to −x
      banner.rotation.y = sdir > 0 ? Math.PI / 2 : -Math.PI / 2
      group.add(banner)
    }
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
  // The Anchor — tavern/inn. The interior furniture (bar, beds, dining tables,
  // kegs, spit) is seeded as MOVABLE level-editor placements — see
  // worldFurnishings.ts / registerSceneDefaults('world', …) in WorldScene — so
  // it can be rearranged in editor mode. Only the shell + functional oven are
  // built here; the old solid tables that blocked the room are gone.
  building(12, 13, 9, 8, 4.2, 'Tavern')
  // The two inn beds along the tavern's west wall are seeded as EDITOR placements
  // (worldFurnishings `tv-bed1`/`tv-bed2`), so they draw but are not in `beds` —
  // meaning the townfolk who lodge here (citizens, cook, shopkeepers all route to
  // the tavern SLEEP freepoints) had no claimable bed and lay on the floor.
  // Register the two positions as claimable sleep spots so the nearest sleepers
  // climb them; the overflow still lies flat nearby, as a common-room inn should.
  beds.push({ id: 'bed-tavern-1', x: 8.8, z: 12.2, owner: 'inn' }, { id: 'bed-tavern-2', x: 8.8, z: 14.8, owner: 'inn' })

  // Bjoern's WEAPON STAND — a specialised market stall (counter + awning +
  // a rack of blades/hafts on display) in the open market street, clear of
  // the Trader/Fishwife stalls to the west and the Tavern/recruits to the
  // east. A bespoke fixture (like the smith's forge/anvil below), not one of
  // the movable editor-placed generic `marketStall` props.
  {
    const bx = -3, bz = 14
    const counterMat = tiledMaterial('crate-a', 1, 1)
    const postMat = tiledMaterial('wood-dark', 1, 2)
    const awnMat = tiledMaterial('awning', 3, 2)
    box(group, colliders, bx, 0.5, bz, 2.7, 1.0, 1.1, counterMat) // counter
    box(group, null, bx, 1.04, bz, 2.8, 0.08, 1.2, flat(0x6a4a28)) // counter top
    for (const [px, pz] of [[bx - 1.25, bz - 0.5], [bx + 1.25, bz - 0.5], [bx - 1.25, bz + 0.5], [bx + 1.25, bz + 0.5]] as const)
      box(group, colliders, px, 1.4, pz, 0.12, 2.8, 0.12, postMat) // canopy corner posts
    box(group, null, bx, 2.85, bz, 3.0, 0.12, 1.35, awnMat) // flat awning roof
    box(group, null, bx, 2.4, bz - 0.68, 3.0, 0.28, 0.04, awnMat) // front valance
    // a rack of wares behind the counter: sword blades fanned upright, an axe
    // head, a hammer — reads as a weaponsmith's stall from across the street
    const steelMat = flat(0x9aa0aa)
    const hiltMat = flat(0x4a3a24)
    for (const [rx, ang] of [[-0.85, -0.18], [-0.35, -0.06], [0.15, 0.06], [0.65, 0.18]] as const) {
      const blade = box(group, null, bx + rx, 1.55, bz + 0.35, 0.09, 1.1, 0.03, steelMat)
      blade.rotation.z = ang
      box(group, null, bx + rx, 1.0, bz + 0.35, 0.13, 0.22, 0.13, hiltMat)
    }
    box(group, null, bx - 1.05, 1.5, bz + 0.35, 0.42, 0.34, 0.1, steelMat) // an axe head leaned in the rack
    box(group, null, bx - 1.05, 1.0, bz + 0.35, 0.08, 1.0, 0.08, postMat) // its haft
    groundShadow(group, bx, bz, 1.5, 0.4, 0.165)
  }
  npcSpots.push(
    { id: 'guard-harbour-1', kind: 'guard', x: -3.7, z: 22.4, name: 'Gate Guard', routine: guardRoutine('GATE_S', 12) },
    { id: 'guard-harbour-2', kind: 'guard', x: 3.7, z: 22.4, name: 'Gate Guard', routine: guardRoutine('GATE_S', 19) },
    { id: 'merchant-trader', kind: 'merchant', x: -22, z: 19.5, name: 'Bartok', merchant: 'trader', dialogue: 'merchant-trader', routine: shopRoutine('TRADER', STAND, 'STAND') },
    { id: 'stall-fishwife', kind: 'citizen', x: -8, z: 15.4, name: 'Fishwife', dialogue: 'town-citizen', routine: shopRoutine('STALL_W', STAND, 'STAND', 'TAVERN') },
    // Bjoern — the specialist weapons trader, at his own stall in the market
    // street (see the weapon stand built just above)
    { id: 'bjoern', kind: 'merchant', x: -3, z: 14.9, name: 'Bjoern', merchant: 'bjoern', dialogue: 'town-bjoern', routine: shopRoutine('MARKET', STAND, 'STAND') },
    { id: 'recruit-1', kind: 'recruit', x: 17, z: 20, name: 'Recruit', routine: recruitRoutine() },
    { id: 'recruit-2', kind: 'recruit', x: 19, z: 20, name: 'Recruit', routine: recruitRoutine() },
    // the barracks officer takes the fine for raising arms in town
    { id: 'barracks-officer', kind: 'guard', x: 24, z: 13.2, name: 'Barracks Officer', dialogue: 'barracks-officer' },
    { id: 'prisoner-1', kind: 'prisoner', x: 22, z: 22.5, name: 'Prisoner', routine: [r(0, 24, SIT, 'PRISON', 'SIT')] },
    { id: 'citizen-t1', kind: 'citizen', x: 0, z: 34, name: 'Dockhand', dialogue: 'town-citizen', routine: citizenRoutine('DOCK') },
    // Carlson — the harbour hand who receives new arrivals off the ships (the
    // prologue auto-opens his greet the moment the player steps ashore, 9:00).
    // He works the dock through the day — longer hours than a market citizen —
    // and takes the blanket 22:00 bed at the tavern like everyone else.
    { id: 'carlson', kind: 'citizen', x: 2.6, z: 35.6, name: 'Carlson', dialogue: 'carlson', routine: [
      r(6, 13, STAND, 'DOCK', 'STAND'),
      r(13, 14, SIT, 'TAVERN', 'EAT'),
      r(14, 21, STAND, 'DOCK', 'STAND'),
      r(21, 22, SIT, 'TAVERN', 'EAT'),
      r(22, 6, SLEEP, 'TAVERN', 'SLEEP')
    ] }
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
    { id: 'smith', kind: 'artisan', x: -16, z: 3.6, name: 'Smith Gorlan', dialogue: 'smith', merchant: 'smith', routine: shopRoutine('SMITHY', WORK, 'SMITH') },
    // the Armourer also TEACHES the trophy/leather trades (skinning, horn cutting,
    // tanning, hardening, armour crafting) — his tanning rack + workbench stand
    // along the Armoury's back wall
    { id: 'armorer', kind: 'artisan', x: 20, z: 3.6, name: 'Armourer Dorn', dialogue: 'armorer', trainer: 'armorer', merchant: 'edgar', routine: shopRoutine('ARMOURY', STAND, 'STAND') },
    // Vera is a MERCHANT and a TRAINER (like the armourer): her bespoke
    // `alchemist` DIA carries the trade topic AND the "What can you teach me?"
    // topic that opens `TrainerPanel` (she teaches the alchemy brews for LP —
    // see data/trainers.ts). She is the only source of `flask` (see merchants.ts).
    { id: 'alchemist', kind: 'artisan', x: -19, z: -9.6, name: 'Alchemist Vera', dialogue: 'alchemist', trainer: 'alchemist', merchant: 'alchemist', routine: shopRoutine('ALCHEMY', STAND, 'STAND') },
    // both spawn ON their ART posts (see the FP_STAND note above) so they never
    // stand on the spine node itself
    { id: 'citizen-a1', kind: 'citizen', x: 5.2, z: -3.6, name: 'Townswoman', dialogue: 'town-citizen', routine: citizenRoutine('ART') },
    { id: 'citizen-a2', kind: 'citizen', x: -5.2, z: -4.2, name: 'Porter', routine: citizenRoutine('ART') }
  )

  // ══ HIGH DISTRICT (upper town, z ~ -40..-12) ══
  building(-13, -52, 10, 8, 4.2, "Hunter's Lodge") // furrier + game-trader, west of the Guild
  building(-24, -22, 12, 9, 5, 'Courthouse', { stone: true })
  // manor moved off the central corridor so the upper gate is not walled off
  building(-15, -39, 13, 9, 6, 'Mayor Manor', { stone: true })
  building(24, -22, 11, 8, 4.6, 'Fine Goods', { stone: true })
  building(-30, -32, 9, 7, 4.2, 'Estate', { stone: true })
  building(22, -34, 9, 7, 4.2, 'Estate', { stone: true })

  // ══ THE MAGE TOWER — a round, Xardas-style stone tower in the north-west
  //    corner, opposite the Guild Hall across the main street. Unlike the houses
  //    it is NOT a `building()`: it is raised straight from the reusable
  //    `towerKit`, which contributes its own shell/column/rail colliders and the
  //    walk-surfaces for its ground floor, its two living-quarter floors (y=3,
  //    y=6) and the top deck (y=9.5) — those surfaces are what let the player
  //    climb the spiral, so they go into the same `surfaces` array the guild
  //    mezzanine uses and reach the player via DreamisWorld.surfaces.
  //    The floors are furnished from the level-editor catalog — see
  //    worldFurnishings.ts / MAGE_TOWER_* — not built here. ══
  buildMageTower(group, colliders, surfaces, MAGE_TOWER.x, MAGE_TOWER.z, { doorA: MAGE_TOWER.doorA, banner: true })
  // reserve the footprint so the scattered street props/trees below (which test
  // `inBuilding`) can never spawn inside the shell. 12.4 = the roof cone's 6.2 m
  // reach doubled — the tower's widest part.
  buildingRects.push({ x: MAGE_TOWER.x, z: MAGE_TOWER.z, w: 12.4, d: 12.4 })
  labels.push({ x: MAGE_TOWER.x, z: MAGE_TOWER.z + 5.6, text: 'Mage Tower' }) // at the doorway (bearing π/2 → +z)

  // ── HAYNOLD — the tower scribe, on the FIRST living floor (y=3). He stands in
  //    front of the floor-2 bookshelf at bearing 135° (the shelf itself is at
  //    r 2.75; he reads a step inward at r 1.7), well clear of the spiral exit
  //    (254°..324°) and the bed/desk cluster. No routine: a fixture NPC who
  //    stays where he reads — the agent snaps to the floor-2 walk-surface, so
  //    y=3 puts his feet on the disc. Merchant AND trainer (scroll-writing).
  npcSpots.push(
    {
      id: 'haynold', kind: 'noble',
      x: MAGE_TOWER.x + Math.cos((135 * Math.PI) / 180) * 1.7,
      z: MAGE_TOWER.z + Math.sin((135 * Math.PI) / 180) * 1.7,
      y: 3,
      name: 'Haynold', dialogue: 'haynold', trainer: 'haynold', merchant: 'haynold'
    }
  )

  // ── THE FIVE MAGE TEACHERS — the tower's resident circle, one master per
  //    school of rune magic, spread over the tower's OTHER floors so nobody
  //    crowds Haynold (living floor y=3, bearing 135°). All five are fixtures
  //    in Haynold's sense: the 2-D waynet cannot path the spiral between
  //    floors, so each mage's WHOLE daily routine stays on ONE floor, anchored
  //    to a personal MT_* node + MAGE_* freepoint AT the spawn (see the WP and
  //    FREEPOINTS tables) — every routine block resolves in place, swapping
  //    only the pose (stand/sit/work → lie down), and no schedule ever walks a
  //    teacher through a floor gap. Positions keep r 1.85–2.0 from the axis:
  //    well inside the disc rim (r 3.35), clear of the central column collider
  //    (corner reach 0.78) and one step INWARD of the r ≥ 2.4 furniture ring —
  //    the same "reads a step inward" placement Haynold uses. ──
  const mtSpot = (deg: number, rad: number): { x: number; z: number } => ({
    x: MAGE_TOWER.x + Math.cos((deg * Math.PI) / 180) * rad,
    z: MAGE_TOWER.z + Math.sin((deg * Math.PI) / 180) * rad
  })
  npcSpots.push(
    // FONTRADIS — healing & the general arts, on the GROUND floor's reading
    // side at bearing 165°, r 1.9: between the lectern (155°, r 2.4) and the
    // book pile (179°, r 2.5), clear of the doorway + spiral start (60°..120°),
    // the kit's ground brazier (198°, r 2.35 → 1.28 m away) and the rune
    // shrine (5°, r 2.05 → ~3.9 m). The greeter of the tower: the first master
    // a visitor meets stepping in off the street.
    {
      id: 'fontradis', kind: 'noble', ...mtSpot(165, 1.9),
      name: 'Fontradis', dialogue: 'fontradis', trainer: 'fontradis',
      routine: fixtureRoutine('MT_FONTRADIS', 'MAGE_FONTRADIS')
    },
    // SERPENTIS — fire, on the GROUND floor's distilling side at bearing 243°,
    // r 1.85: working the flame between the alchemy bench (228°, r 2.7 →
    // 1.03 m) and the alembic (258°, r 2.75 → 1.08 m), 1.6 m off the ground
    // brazier (198°, r 2.35) and 3.4 m from the rune shrine. A fire mage
    // belongs at the burners, so his day block is WORK, not idle.
    {
      id: 'serpentis', kind: 'noble', ...mtSpot(243, 1.85),
      name: 'Serpentis', dialogue: 'serpentis', trainer: 'serpentis',
      routine: [
        r(8, 22, WORK, 'MT_SERPENTIS', 'MAGE_SERPENTIS'),
        r(22, 8, SLEEP, 'MT_SERPENTIS', 'MAGE_SERPENTIS')
      ]
    },
    // VYLAN — ice, on the STUDY floor (y=6) at bearing 190°, r 1.85: a step in
    // from the library wall, between bookshelf mt-3-shelf2 (178°, r 2.75 →
    // 1.02 m) and the scroll rack (202°, r 2.8 → 1.06 m), well clear of the
    // spiral exit arc (93°..163° on this floor) and the floor's brazier
    // (307.9°, r 2.35). The cold scholar among his tomes.
    {
      id: 'vylan', kind: 'noble', ...mtSpot(190, 1.85), y: 6,
      name: 'Vylan', dialogue: 'vylan', trainer: 'vylan',
      routine: fixtureRoutine('MT_VYLAN', 'MAGE_VYLAN')
    },
    // AETHERIS — summoning, on the STUDY floor (y=6) at bearing 250°, r 1.85:
    // beside the standing mage banner (252°, r 2.9 → 1.05 m), between shelf3
    // (226°, r 2.75 → 1.30 m) and the crystal ball (272°, r 2.5 → 1.04 m),
    // 1.85 m from Vylan (> the 0.84 separation radius) and clear of the exit
    // arc + brazier like him. He greets the dawn in meditation (04–08 SIT)
    // before a standing day of study — a schedule of his own, all in place.
    {
      id: 'aetheris', kind: 'noble', ...mtSpot(250, 1.85), y: 6,
      name: 'Aetheris', dialogue: 'aetheris', trainer: 'aetheris',
      routine: [
        r(4, 8, SIT, 'MT_AETHERIS', 'MAGE_AETHERIS'),
        r(8, 22, STAND, 'MT_AETHERIS', 'MAGE_AETHERIS'),
        r(22, 4, SLEEP, 'MT_AETHERIS', 'MAGE_AETHERIS')
      ]
    },
    // ZYRON — lightning, on the TOP DECK (y=9.5) at bearing 210°, r 2.0: under
    // the open cone where the weather actually is, clear of the deck's rail-
    // gap exit (bearing 0° ± ~26°) and 1.2 m off the deck brazier (180°,
    // r 2.35 — visual only, no collider). NOCTURNAL by design: a lightning
    // mage watches the storms through the night (20–06 WORK), sleeps the
    // morning away and takes the afternoon standing — the town's one lawful
    // exception to the 22:00 sleep rule (townSleep.test exempts him).
    {
      id: 'zyron', kind: 'noble', ...mtSpot(210, 2.0), y: 9.5,
      name: 'Zyron', dialogue: 'zyron', trainer: 'zyron',
      routine: [
        r(20, 6, WORK, 'MT_ZYRON', 'MAGE_ZYRON'),
        r(6, 14, SLEEP, 'MT_ZYRON', 'MAGE_ZYRON'),
        r(14, 20, STAND, 'MT_ZYRON', 'MAGE_ZYRON')
      ]
    },
    // RYKAR — the SPELL-SHAPER (the sixth mage: he studies the MAKING of new
    // spells, not any one element), on the TOP DECK (y=9.5) at bearing 270°,
    // r 1.9 — the deck's south point, the one arc with room left for his whole
    // rig: 60° (2.0 m) off Zyron's 210° post, well clear of the deck brazier
    // (180°, r 2.35 → 2.5 m) and the rail-gap exit (bearing 0° ± ~26°). His
    // crystal ball stands a step east (295°, r 2.5 → 1.1 m) and the two
    // practice dummies across the open middle (36°/58°) — a miscast braid
    // disperses into open sky up here, which is why he moved his bench past
    // Zyron in the first place. CLOCKLESS by obsession: he works 6–14, sleeps
    // the afternoon away when the figures blur (14–20), works again 20–2 —
    // townSleep.test exempts him alongside Zyron — and stands over the night's
    // results 2–6. All in place, on one floor, like the other five.
    {
      id: 'rykar', kind: 'noble', ...mtSpot(270, 1.9), y: 9.5,
      name: 'Rykar', dialogue: 'rykar', trainer: 'rykar',
      routine: [
        r(6, 14, WORK, 'MT_RYKAR', 'MAGE_RYKAR'),
        r(14, 20, SLEEP, 'MT_RYKAR', 'MAGE_RYKAR'),
        r(20, 2, WORK, 'MT_RYKAR', 'MAGE_RYKAR'),
        r(2, 6, STAND, 'MT_RYKAR', 'MAGE_RYKAR')
      ]
    }
  )

  // ══ GUILD QUARTER (the extended north end) — the grand two-storey ADVENTURERS'
  // GUILD HALL (built below, after the furniture materials are ready). Reserve its
  // footprint now so stalls/trees never spawn inside it. ══
  const guildC = { x: 14, z: -48 }
  buildingRects.push({ x: guildC.x, z: guildC.z, w: 22, d: 20 }) // main hall
  buildingRects.push({ x: 29.5, z: -50.5, w: 9, d: 9 }) // east companions' wing
  buildingRects.push({ x: 29.5, z: -42.2, w: 8, d: 5 }) // east store wing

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
  // (addTable/addChair/addBookshelf/addCrateProp/addWeaponRack/addArmorStand/
  //  addPotionShelf/addBanner were removed — that interior DECOR is now seeded as
  //  movable editor placements; see worldFurnishings.ts / WORLD_PLACEMENTS.)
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
  // ── stations raised straight from the shared G2 prop catalog ──
  // The leather stations already exist as catalog props (origin on the ground,
  // front faces +z), so we build them from the SAME builder the level-editor
  // palette uses rather than re-modelling them here — edit the prop once and the
  // station, the palette and the gauntlet showcase all follow.
  const g2Prop = (propId: string): THREE.Group => {
    const prop = ALL_G2_PROPS.find((p) => p.id === propId)
    if (!prop) throw new Error(`[dreamisWorld] missing G2 prop '${propId}'`)
    return prop.build()
  }
  /** Tanning rack — stretch and cure hides into leather (skin → leather → hardened). */
  const addTanningRack = (id: string, x: number, z: number): void => {
    const g = g2Prop('tanningRack'); g.position.set(x, 0, z); group.add(g)
    // A-frame: ridge beam 1.36 wide, leaning posts reach ~±0.42 in z
    colliders.push({ x0: x - 0.7, z0: z - 0.45, x1: x + 0.7, z1: z + 0.45 })
    stations.push({ id, kind: 'tanningRack', x, z: z + 0.75, nameKey: 'dream.craft.tanningRack' })
  }
  /** Workbench — cut and stitch cured leather into armour. */
  const addWorkbench = (id: string, x: number, z: number): void => {
    const g = g2Prop('workbench'); g.position.set(x, 0, z); group.add(g)
    // bench top 1.4 × 0.6 (the vice overhangs the front lip — not blocking)
    colliders.push({ x0: x - 0.72, z0: z - 0.4, x1: x + 0.72, z1: z + 0.4 })
    stations.push({ id, kind: 'workbench', x, z: z + 0.7, nameKey: 'dream.craft.workbench' })
  }
  /** Woodworking bench — split felled stems down into shafts. */
  const addWoodworkBench = (id: string, x: number, z: number): void => {
    const g = g2Prop('woodworkBench'); g.position.set(x, 0, z); group.add(g)
    // plank top 1.7 × 0.64 (the leg-vice chop overhangs the front lip — not blocking)
    colliders.push({ x0: x - 0.87, z0: z - 0.34, x1: x + 0.87, z1: z + 0.34 })
    stations.push({ id, kind: 'woodwork', x, z: z + 0.9, nameKey: 'dream.craft.woodwork' })
  }
  // (the guild WRITING TABLE is now a movable LevelEditor placement — see
  //  worldFurnishings GUILD list; `writingTable` is a scrollDesk station prop.)
  /** RUNE SHRINE — the brass armillary orrery raised as a real crafting station
   *  (kind 'runeShrine': forge one-charge runes at it). Same catalog-prop reuse
   *  as the leather stations above — edit the `orrery` prop once and the shrine,
   *  the editor palette and the F3 showpiece all follow. `rotY` is cosmetic (the
   *  armillary is near-symmetric) but kept so the sun-arm reads deliberate. */
  const addRuneShrine = (id: string, x: number, z: number, rotY: number): void => {
    const g = g2Prop('orrery'); g.position.set(x, 0, z); g.rotation.y = rotY; group.add(g)
    // plinth radius 0.46, meridian-ring reach ~0.55 → a snug square collider.
    // HEIGHT-BANDED (0..1.9, the armature's top), unlike the house stations:
    // the shrine stands on the mage tower's GROUND floor with three walkable
    // discs stacked directly above (y 3 / 6 / 9.5) — a full-height collider
    // would be an invisible wall on every one of them.
    colliders.push({ x0: x - 0.55, z0: z - 0.55, x1: x + 0.55, z1: z + 0.55, y0: 0, y1: 1.9 })
    // interaction point sits in FRONT of the shrine (local +z), rotated by rotY
    const fx = Math.sin(rotY) * 0.95, fz = Math.cos(rotY) * 0.95
    stations.push({ id, kind: 'runeShrine', x: x + fx, z: z + fz, nameKey: 'dream.craft.runeShrine' })
  }
  /** SPELL CRYSTAL — the scrying orb raised as the experimental SPELL-SHAPING
   *  station (kind 'spellCrystal': compose custom spells, SpellCraftPanel).
   *  Same catalog-prop reuse as the rune shrine — the `crystalBall` builder
   *  (g2props/arcane.ts) backs the station, the editor palette and the F3
   *  showpiece alike. The PROP is always built (a mage tower owns a scrying
   *  orb either way); the STATION only registers while the spell-creation
   *  experiment is on (VITE_OBLIVION_SPELL_CREATION — systems/spellcraft.ts),
   *  so with the flag off there is no interactable, just decor. `y` is the
   *  floor height: the rig stands on the tower's TOP DECK, and the collider is
   *  HEIGHT-BANDED for the same reason the rune shrine's is — a full-height
   *  box would wall the three floor discs stacked below it. */
  const addSpellCrystal = (id: string, x: number, z: number, y: number, rotY: number): void => {
    const g = g2Prop('crystalBall'); g.position.set(x, y, z); g.rotation.y = rotY; group.add(g)
    // pedestal + claw cradle: footprint 0.4 → a snug square, orb top ~1.4
    colliders.push({ x0: x - 0.45, z0: z - 0.45, x1: x + 0.45, z1: z + 0.45, y0: y, y1: y + 1.4 })
    if (import.meta.env.VITE_OBLIVION_SPELL_CREATION === 'true') {
      // interaction point sits in FRONT of the orb (local +z), rotated by rotY
      const fx = Math.sin(rotY) * 0.95, fz = Math.cos(rotY) * 0.95
      stations.push({ id, kind: 'spellCrystal', x: x + fx, z: z + fz, y, nameKey: 'dream.craft.spellCrystal' })
    }
  }
  // (wardrobes, crates and barrels are no longer hard-built containers — they
  //  are editor placements now, with their baked loot, in worldFurnishings.ts
  //  CONTAINERS; they open + refill like any placed container.)
  // (market stalls, hand-carts + hanging shop signs are now movable editor
  //  placements — see worldFurnishings.ts STREET; their builders live in the
  //  g2props catalog as `marketStall`, `handCart` and `shopSign-*`.)

  // Barracks (24,16) stone, door faces south (−z): bunks along the back wall,
  // a mess table with benches, a weapons shelf and a cooking stove
  // NOTE: interior DECOR (tables, seating, shelves, racks, barrels, crates,
  // banners) is now seeded as MOVABLE editor placements — see worldFurnishings.ts
  // (WORLD_PLACEMENTS) + registerSceneDefaults('world', …) in WorldScene. Only
  // FUNCTIONAL fixtures are built here: openable beds, cooking stoves, craft
  // stations, wardrobes and the tavern oven.
  addBed('bed-barracks-1', 'recruit-1', 20, 18.6, 'z', 1); addBed('bed-barracks-2', 'recruit-2', 24, 18.6, 'z', 1); addBed('bed-barracks-3', 'barracks-officer', 28, 18.6, 'z', 1)
  addStove('stove-barracks', 28.6, 13.6, -1)
  // Trader house (−24,16): bed in the corner + a stove
  addBed('bed-trader', 'merchant-trader', -21, 13.4, 'x', 1)
  addStove('stove-trader', -20.4, 17.6, 1)
  // Mayor Manor (−15,−39): a fine bed + a stove
  addBed('bed-mayor', 'mayor', -11, -41.6, 'x', -1)
  addStove('stove-mayor', -11, -35.6, 1)
  // Smithy (−22,0) — INTERACTABLE forge + anvil + grindstone
  addForge('st-forge', -25, -2, 1); addAnvil('st-anvil', -23, -1.9); addGrindstone('st-grind', -19.5, -1.9)
  // Alchemist (−22,−11) — INTERACTABLE alchemy bench
  addAlchemyTable('st-alchemy', -22, -12.6)
  // Armoury (22,0) — the LEATHER stations, so the Armourer teaches the trophy/
  // leather talents AND you can work them at his bench. Both stand along the BACK
  // (−z) wall, the one strip of the room nothing else uses: the interior runs
  // x[16.65,27.35]·z[−3.85,3.85], and the seeded decor all sits at z ≥ −2.5
  // (armour stands 18.5/19.8 z−2, fitting table 24 z−2, weapon rack 26.6 z0,
  // barrel 18 z2, crate 25 z2). Facing +z they greet you from the door (x[21.2,
  // 22.8] at z4) without ever standing in it, and they are ~6.5 m clear of both
  // the Armourer's spawn (20,3.6) and his FP_STAND post (25,3.9).
  addTanningRack('st-tanning', 21.2, -3) // back wall (plinth face z−3.74) → 0.29 m; armour stand x1 20.14 → 0.36 m
  addWorkbench('st-workbench', 26.2, -3) // east wall (inner face x27.35) → 0.43 m; fitting table x1 25 → 0.48 m
  // Tavern (12,13) — the functional brick oven, tucked into the NE kitchen corner
  addOven('st-oven', 15.0, 10.6, 1)
  // Adventurers' Guild (14,−48) — a workshop nook in the SW of the hall: an
  // alchemy bench for brewing + a kitchen hearth for cooking between quests
  addAlchemyTable('st-guild-alchemy', 5.4, -42.6)
  // the guild kitchen HEARTH ('guild-stove') and the scribe's WRITING TABLE
  // ('gd-scribe') are now MOVABLE LevelEditor placements (worldFurnishings GUILD
  // list) — a placed `stove`/`writingTable` keeps its cooking / scroll-desk
  // function, so the player can rearrange them. (Were hard-built here.)
  // ── the RUNE SHRINE — the Mage Tower's arcane centrepiece, on the GROUND
  // floor at bearing 5°, r 2.05: dead-centre of the warding circle set into the
  // flagstones (`mt-g-rune`, same bearing + radius — the orrery stands INSIDE
  // the permanent floor working, which is exactly what a shrine should do; the
  // circle's four low quarter-stones sit ~1.0 out from its centre, clear of the
  // 0.46 plinth). Clear of the doorway + spiral start (60°..120°), the ground
  // brazier (198°, r 2.35 → 2.2 m), the r ≥ 2.4 rim furniture (bookshelf 318°,
  // cresset 47° → ~1.8+ m) and both ground-floor teachers (≥3.4 m). Faces the
  // axis (rot 1.5π − 5°), so the interact point lands INWARD at r ≈ 1.1 — on
  // the open circle, never between the shrine and the rim shelves.
  addRuneShrine(
    'st-rune-shrine',
    MAGE_TOWER.x + Math.cos((5 * Math.PI) / 180) * 2.05,
    MAGE_TOWER.z + Math.sin((5 * Math.PI) / 180) * 2.05,
    Math.PI * 1.5 - (5 * Math.PI) / 180
  )
  // ── the SPELL CRYSTAL + practice range — Rykar's shaping rig on the Mage
  // Tower's TOP DECK (y 9.5, the one floor with an open arc left; a miscast
  // braid disperses into open sky instead of a ceiling). The orb stands at
  // bearing 295°, r 2.5 — one step east of Rykar's 270° post (1.1 m), 39° off
  // the rail-gap exit edge (334°) and ≥3 m from Zyron (210°) and the deck
  // brazier (180°). It faces the axis (rot 1.5π − 295°), so the interact point
  // lands INWARD at r ≈ 1.55 — and from there the firing lane to both dummies
  // passes EAST of the central column (closest approach ≥ 0.92 m > the
  // column's 0.78 corner reach; targets across the axis would be blocked). ──
  addSpellCrystal(
    'st-spell-crystal',
    MAGE_TOWER.x + Math.cos((295 * Math.PI) / 180) * 2.5,
    MAGE_TOWER.z + Math.sin((295 * Math.PI) / 180) * 2.5,
    9.5,
    Math.PI * 1.5 - (295 * Math.PI) / 180
  )
  // the two PRACTICE DUMMIES that take the test casts: `armorRack` from the
  // catalog (a post, a shoulder bar, a breastplate and a helm — the closest
  // thing the prop set has to a pell; the gauntlet's attackable dummies are
  // scene-spawned combat SPRITES, not world props, so these are decorative aim
  // markers). Across the deck's open middle at 36°/58°, r 2.6 — 3.3–3.7 m of
  // clear lane from the orb's interact point, ≥0.45 m off the rail-gap edge
  // (26°), 1.0 m apart, and turned to face their tormentor. HEIGHT-BANDED
  // colliders like the orb's, for the three floor discs below.
  for (const dummyDeg of [36, 58]) {
    const dx = MAGE_TOWER.x + Math.cos((dummyDeg * Math.PI) / 180) * 2.6
    const dz = MAGE_TOWER.z + Math.sin((dummyDeg * Math.PI) / 180) * 2.6
    const dg = g2Prop('armorRack'); dg.position.set(dx, 9.5, dz)
    dg.rotation.y = Math.PI * 1.5 - (dummyDeg * Math.PI) / 180 // face the axis (and the caster beyond it)
    group.add(dg)
    // splayed feet reach ~0.42; the scorched torso is the target, not a wall
    colliders.push({ x0: dx - 0.35, z0: dz - 0.35, x1: dx + 0.35, z1: dz + 0.35, y0: 9.5, y1: 11.3 })
  }
  // the two Estates — the noble bed + wardrobe (openable) stay built
  addBed('bed-estate-w', 'noble-1', -32, -33, 'z', 1)
  addBed('bed-estate-e', 'noble-1', 24.4, -35, 'x', -1)

  // market stalls + hand-carts + carved hanging shop signs are now MOVABLE
  // editor placements (see worldFurnishings.ts → STREET) so the player can
  // rearrange/remove them like the rest of the town furniture.

  // ── the grand two-storey ADVENTURERS' GUILD HALL: an open, double-height hall
  //    with a walkable MEZZANINE gallery of dining tables reached by a staircase,
  //    two side wings, a tall gabled roof, and a columned stone portico. All the
  //    furniture is seeded as MOVABLE editor placements (worldFurnishings.ts). ──
  const guildBoard = ((): { x: number; z: number } => {
    const cx = guildC.x, cz = guildC.z, t = 0.4
    const W = 22, D = 20, H = 8.6, YM = 3.9 // hall + mezzanine height
    const x0 = cx - W / 2, x1 = cx + W / 2, zB = cz - D / 2, zF = cz + D / 2 // x[3,25], z[-58,-38]
    const doorW = 2.6
    const tint = (name: string, rx: number, ry: number, hex: number): THREE.MeshBasicMaterial => { const m = (tiledMaterial(name, rx, ry) as THREE.MeshBasicMaterial).clone(); m.color.setHex(hex); return m }
    const wallMat = tiledMaterial('wall-stone', 3, 4)
    const railWood = tiledMaterial('wood-dark', 2, 1)
    const slabMat = tiledMaterial('floor-wood', 8, 6)
    // apron + ground floor
    const apron = new THREE.Mesh(new THREE.PlaneGeometry(W + 3, D + 3), tiledMaterial('cobble', 16, 15)); apron.rotation.x = -Math.PI / 2; apron.position.set(cx, 0.02, cz); group.add(apron)
    const gfloor = new THREE.Mesh(new THREE.PlaneGeometry(W - 2 * t, D - 2 * t), tiledMaterial('floor-wood', 11, 10)); gfloor.rotation.x = -Math.PI / 2; gfloor.position.set(cx, 0.05, cz); group.add(gfloor)
    // outer walls (two storeys), front split for a wide door
    // ── back (north) wall — SPLIT to leave an arched GUILDMASTER'S-OFFICE DOORWAY
    //    at mezzanine height (the office is an annex projecting north; see below) ──
    const oW = 10, oD = 6 // office footprint (x-span north of the back wall)
    const ox0 = cx - oW / 2, ox1 = cx + oW / 2 // x[9,19] — inside the hall's x-span, clear of the gate
    const ozF = zB, ozB = zB - oD // office south = the guild back wall (−58); north wall at −64 (clears town wall −66)
    const ozC = (ozF + ozB) / 2 // −61
    const doorWo = 3.2, dHi = YM + 2.4 // arched doorway span + head height (6.3)
    const dx0 = cx - doorWo / 2, dx1 = cx + doorWo / 2 // x[12.4,15.6]
    const oCeil = YM + 2.8, oTop = YM + 3.0 // office ceiling (6.7) + outer-wall/eave height (6.9)
    box(group, colliders, (x0 + dx0) / 2, H / 2, zB, dx0 - x0, H, t, wallMat) // back wall, WEST of the door
    box(group, colliders, (dx1 + x1) / 2, H / 2, zB, x1 - dx1, H, t, wallMat) // back wall, EAST of the door
    // GROUND-floor doorway into the guildmaster's BACKROOM (the office's base):
    // a gap x[dx0,dx1] y[0,2.6], with masonry filling up to the office archway
    // top stops a SKIN below YM so it tucks UNDER the office floor slab (also at YM)
    // instead of sharing its plane — otherwise the two tops fought at the threshold
    box(group, null, cx, (2.6 + YM - SKIN) / 2, zB, doorWo, YM - 2.6 - SKIN, t, wallMat) // masonry between the two stacked doorways
    box(group, null, cx, 0.09, zB, doorWo, 0.18, t + 0.34, flat(0x5a5a62)) // stone threshold
    for (const jx of [dx0, dx1]) box(group, null, jx, 1.3, zB, 0.2, 2.6, t + 0.18, frameMat) // doorway jambs
    box(group, null, cx, 2.62, zB, doorWo + 0.4, 0.24, t + 0.18, frameMat) // doorway lintel
    box(group, null, cx, (dHi + H) / 2, zB, doorWo, H - dHi, t, wallMat) // masonry ABOVE the doorway head
    box(group, colliders, x0, H / 2, cz, t, H, D, wallMat) // west
    // east wall — split to leave DOORWAY gaps into the two side wings (z −50.5, −42.3)
    for (const [ez0, ez1] of [[zB, -51.6], [-49.4, -43.4], [-41.2, zF]] as const)
      box(group, colliders, x1, H / 2, (ez0 + ez1) / 2, t, H, ez1 - ez0, wallMat)
    for (const dz of [-50.5, -42.3]) {
      box(group, null, x1, (2.6 + H) / 2, dz, t, H - 2.6, 2.2, wallMat) // masonry above each doorway
      // …with an upper-band collider so the walkable MEZZANINE (y≈YM) can't walk
      // out through the doorway HEAD and fall into the single-storey wing. Only the
      // ground passage (y[0,2.6]) stays open — a ground player's head never reaches 2.6.
      colliders.push({ x0: x1 - t / 2, z0: dz - 1.1, x1: x1 + t / 2, z1: dz + 1.1, y0: 2.6, y1: H })
      // a proper timbered doorway: a lintel beam over the opening + side jambs, so
      // the head of the door reads as finished joinery, not a raw stone cutout
      box(group, null, x1, 2.62, dz, t + 0.24, 0.28, 2.5, frameMat) // lintel
      for (const jz of [-1, 1]) box(group, null, x1, 1.3, dz + jz * 1.12, t + 0.2, 2.6, 0.22, frameMat) // jambs
      box(group, null, x1, 0.09, dz, t + 0.34, 0.18, 2.6, flat(0x5a5a62)) // stone threshold
      // a real plank DOOR, hinged on the −z jamb and standing ajar into the wing
      const wHinge = new THREE.Group(); wHinge.position.set(x1 + 0.06, 0, dz - 1.0)
      const wLeaf = new THREE.Group()
      box(wLeaf, null, 0, 1.16, 1.0, 0.09, 2.32, 2.0, flat(0x5a3e20)) // oak leaf (hinge edge at local z=0)
      for (const bx of [0.06, -0.06]) for (const by of [0.5, 1.16, 1.82]) box(wLeaf, null, bx, by, 1.0, 0.05, 0.14, 1.86, flat(0x3a2718)) // iron bands (both faces)
      for (const hx of [0.1, -0.1]) box(wLeaf, null, hx, 1.16, 1.86, 0.06, 0.4, 0.1, goldTrim) // ring handle on BOTH faces
      wHinge.add(wLeaf); wHinge.rotation.y = 1.2; group.add(wHinge) // swung open into the room
    }
    const segW = (W - doorW) / 2
    box(group, colliders, cx - (doorW / 2 + segW / 2), H / 2, zF, segW, H, t, wallMat)
    box(group, colliders, cx + (doorW / 2 + segW / 2), H / 2, zF, segW, H, t, wallMat)
    box(group, null, cx, (2.85 + H) / 2, zF, doorW, H - 2.85, t, wallMat) // over-door masonry (fills above the leaf)
    // plinth + corner quoins + a string-course band marking the upper storey
    box(group, null, cx, 0.26, zB, W + 0.3, 0.52, t + 0.3, tint('wall-stone', 3, 1, 0xa6a29a))
    box(group, null, x0, 0.26, cz, t + 0.3, 0.52, D + 0.3, tint('wall-stone', 3, 1, 0xa6a29a)) // west wall plinth (solid — no doorways)
    // east wall plinth — SPLIT to match the wall segments so it never crosses the two
    // wing doorways (the old solid band was a low grey sill you had to hop over)
    for (const [pz0, pz1] of [[zB, -51.6], [-49.4, -43.4], [-41.2, zF]] as const)
      box(group, null, x1, 0.26, (pz0 + pz1) / 2, t + 0.3, 0.52, pz1 - pz0, tint('wall-stone', 3, 1, 0xa6a29a))
    for (const ex of [x0, x1]) for (const ez of [zB, zF]) box(group, null, ex, H / 2, ez, 0.52, H, 0.52, tint('wall-stone', 1, 4, 0xb6b2a8))
    for (const sx of [-1, 1]) box(group, null, cx + sx * W / 2, YM + 0.3, cz, t + 0.16, 0.22, D, tint('wall-stone', 4, 1, 0xb0aca2)) // string course
    // tall framed windows on both long sides, both storeys
    const windowMat = new THREE.MeshBasicMaterial({ color: 0x2a3f5c, side: THREE.DoubleSide })
    for (const sx of [-1, 1]) for (const wz of [cz - 5.5, cz + 1.5]) for (const wy of [1.9, YM + 1.9]) {
      const gpane = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 2.0), windowMat); gpane.position.set(cx + sx * (W / 2 + 0.02), wy, wz); gpane.rotation.y = Math.PI / 2; group.add(gpane)
      box(group, null, cx + sx * (W / 2 + 0.05), wy + 1.1, wz, 0.2, 0.18, 1.4, frameMat); box(group, null, cx + sx * (W / 2 + 0.05), wy - 1.1, wz, 0.24, 0.2, 1.4, frameMat) // head/sill
      for (const jz of [-1, 1]) box(group, null, cx + sx * (W / 2 + 0.05), wy, wz + jz * 0.65, 0.2, 2.3, 0.18, frameMat) // jambs
      box(group, null, cx + sx * (W / 2 + 0.05), wy, wz, 0.22, 2.0, 0.06, frameMat) // mullion
    }
    // ── MEZZANINE gallery along the back (a balcony overlooking the open hall) ──
    const GLz = -49 // the gallery's open (south) edge
    box(group, null, cx, YM - 0.1, (zB + t + GLz) / 2, W - 2 * t, 0.2, GLz - (zB + t), slabMat) // gallery floor slab
    surfaces.push({ x0: x0 + t, z0: zB + t, x1: x1 - t, z1: GLz, yAt0: YM, yAt1: YM, axis: 'x' }) // walkable
    // ── STAIRCASE up the east side — HALF-width (x[20,22]) so the east wing
    //    doorways beside it stay visible + reachable via the x[22,25] corridor.
    //    Solid STEPPED STRINGERS fill each flank (no hollow step-backs on show)
    //    and thin full-height flank colliders stop you walking into the stair. ──
    const sX0 = 20, sX1 = 22, sZ0 = -40, sZ1 = -49.5 // ramp: y0 at +z (front), YM at −z (back)
    surfaces.push({ x0: sX0, z0: sZ1, x1: sX1, z1: sZ0, yAt0: YM, yAt1: 0, axis: 'z' })
    const STEPS = 12, run = sZ0 - sZ1, dep = run / STEPS
    for (let i = 0; i < STEPS; i++) {
      // the top tread caps a SKIN below YM so its top tucks under the mezzanine
      // floor slab (also at YM) rather than sharing its plane and fighting it
      const h = Math.min((YM * (i + 1)) / STEPS, YM - SKIN), sz = sZ0 - dep * (i + 0.5)
      // SOLID tread: a floor-to-step-top collider (not just visual) so the space
      // UNDER/behind the stair is walled — you walk UP the ramp surface (above),
      // but can't clip in from the back/underside. (Matches the villa grand stair.)
      box(group, colliders, (sX0 + sX1) / 2, h / 2, sz, sX1 - sX0, h, dep + 0.04, slabMat) // tread + riser
      // stepped stringer skirt on each flank, filling the triangle below the tread
      for (const sx of [sX0 - 0.07, sX1 + 0.07]) box(group, null, sx, h / 2, sz, 0.14, h, dep + 0.04, railWood)
    }
    colliders.push({ x0: sX0 - 0.16, z0: sZ1, x1: sX0 + 0.02, z1: sZ0, y0: 0, y1: YM }) // west flank wall
    colliders.push({ x0: sX1 - 0.02, z0: sZ1, x1: sX1 + 0.16, z1: sZ0, y0: 0, y1: YM }) // east flank wall
    // railings along the gallery's open edge (turned balusters), leaving the stair gap
    const railing = (rx0: number, rz0: number, rx1: number, rz1: number): void => {
      const horiz = Math.abs(rx1 - rx0) >= Math.abs(rz1 - rz0), len = Math.hypot(rx1 - rx0, rz1 - rz0), mx = (rx0 + rx1) / 2, mz = (rz0 + rz1) / 2
      box(group, null, mx, YM + 1.0, mz, horiz ? len : 0.12, 0.13, horiz ? 0.12 : len, railWood) // top rail
      box(group, null, mx, YM + 0.14, mz, horiz ? len : 0.09, 0.1, horiz ? 0.09 : len, railWood) // bottom rail
      const n = Math.max(2, Math.round(len / 0.55)); for (let i = 0; i <= n; i++) { const tt = i / n; box(group, null, rx0 + (rx1 - rx0) * tt, YM + 0.57, rz0 + (rz1 - rz0) * tt, 0.07, 0.86, 0.07, railWood) }
      colliders.push({ x0: Math.min(rx0, rx1) - 0.09, z0: Math.min(rz0, rz1) - 0.09, x1: Math.max(rx0, rx1) + 0.09, z1: Math.max(rz0, rz1) + 0.09, y0: YM, y1: YM + 1.06 })
    }
    railing(x0 + t, GLz, sX0 - 0.2, GLz) // gallery front rail, WEST of the stairwell
    railing(sX1 + 0.2, GLz, x1 - t, GLz) // gallery front rail, EAST of the stairwell (over the corridor)
    // (no rail down the stairwell side — the solid stepped stringer already walls
    //  that flank; a level rail there would float over the descending steps)
    // high ceiling (hides the roof underside) + exposed tie-beams over the open hall
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(W - 2 * t, D - 2 * t), flat(0x3a2c1e)); ceil.rotation.x = Math.PI / 2; ceil.position.set(cx, H - 0.08, cz); group.add(ceil)
    for (let i = 1; i <= 4; i++) box(group, null, cx, H - 0.32, zB + (i * D) / 5, W - 2 * t, 0.3, 0.34, flat(0x2e2216))
    // ── SIDE WINGS (two smaller rooms off the east wall, via interior doorways) ──
    const wing = (wx0: number, wz0: number, wx1: number, wz1: number, wh: number, doorZ: number): void => {
      const wcx = (wx0 + wx1) / 2, wcz = (wz0 + wz1) / 2, ww = wx1 - wx0, wd = wz1 - wz0
      const apr = new THREE.Mesh(new THREE.PlaneGeometry(ww + 1.5, wd + 1.5), tiledMaterial('cobble', 8, 6)); apr.rotation.x = -Math.PI / 2; apr.position.set(wcx, 0.03, wcz); group.add(apr)
      const wfl = new THREE.Mesh(new THREE.PlaneGeometry(ww, wd), tiledMaterial('floor-wood', 6, 5)); wfl.rotation.x = -Math.PI / 2; wfl.position.set(wcx, 0.06, wcz); group.add(wfl)
      box(group, colliders, wcx, wh / 2, wz0, ww, wh, t, wallMat); box(group, colliders, wcx, wh / 2, wz1, ww, wh, t, wallMat) // z walls
      box(group, colliders, wx1, wh / 2, wcz, t, wh, wd, wallMat) // outer (east) wall
      void doorZ // the doorway is the gap in the shared hall east wall (built above)
      const wceil = new THREE.Mesh(new THREE.PlaneGeometry(ww, wd), flat(0x33302a)); wceil.rotation.x = Math.PI / 2; wceil.position.set(wcx, wh - 0.06, wcz); group.add(wceil)
      // exposed ceiling beams + a proper gabled roof CAPPING the walls. The old
      // "shed roof" was a flat box tilted rotation.z=0.24: over a ~9 m span its
      // low edge dropped ~1.1 m BELOW the wall head, so a red plane knifed
      // diagonally through the wing's walls. This is a closed prism (capped
      // gable ends) like the office roof: eaves rest on the wall tops, ridge
      // runs out from the hall, the west end sinks into the tall hall wall.
      for (let i = 1; i <= 2; i++) box(group, null, wcx, wh - 0.14, wz0 + (i * wd) / 3, ww, 0.12, 0.16, flat(0x3a2a1a))
      const wrH = Math.max(1.3, wd * 0.16), we = 0.4, wrun = wd / 2 + we
      // The ridge runs out along X from the hall wall (wx0 = the hall's east wall)
      // to the wing's outer end. The INNER end must NOT overhang — a west eave would
      // push the big triangular gable cap ~0.4 m WEST of the hall wall and it would
      // float, red, inside the hall (the reported bug). So the eave is on the OUTER
      // end only: the roof spans [wx0, wx1 + we], its inner cap buried in the tall
      // hall wall (H ≫ roof) which fully occludes it from the hall interior.
      const wxLen = ww + we, wrx = wcx + we / 2
      const wsh = new THREE.Shape(); wsh.moveTo(-wrun, 0); wsh.lineTo(wrun, 0); wsh.lineTo(0, wrH); wsh.closePath()
      const wgeo = new THREE.ExtrudeGeometry(wsh, { depth: wxLen, bevelEnabled: false }); wgeo.translate(0, 0, -wxLen / 2); wgeo.rotateY(Math.PI / 2)
      const wroof = new THREE.Mesh(wgeo, tint('roof-shingle', 3, 3, 0xd0c0b4)); wroof.position.set(wrx, wh, wcz); group.add(wroof)
      box(group, null, wrx, wh + wrH, wcz, wxLen + 0.1, 0.14, 0.2, flat(0x3a2a22)) // ridge cap
      for (const sz of [-1, 1]) box(group, null, wrx, wh + 0.03, wcz + sz * wrun, wxLen + 0.12, 0.18, 0.12, flat(0x3a2a22)) // eave trims
    }
    wing(x1, -55, 34, -46, 4.6, -50.5) // east companions' bunkroom
    wing(x1, -44.5, 33, -40, 4.0, -42.3) // east store / spare bunk
    // bunk BEDS for travelling adventurers — a paid inn (owner 'inn' → the sleep
    // flow charges 20g/night or 200g for a permanent stay)
    addBed('bed-inn-1', 'inn', 31.5, -53, 'x', 1)
    addBed('bed-inn-2', 'inn', 31.5, -49, 'x', 1)
    addBed('bed-inn-3', 'inn', 30, -42, 'x', 1)
    // ── tall gabled roof over the main hall ──
    const roofH = 2.2, eave = 0.5, rrun = D / 2 + eave
    const rs2 = new THREE.Shape(); rs2.moveTo(-rrun, 0); rs2.lineTo(rrun, 0); rs2.lineTo(0, roofH); rs2.closePath()
    const rgeo = new THREE.ExtrudeGeometry(rs2, { depth: W + 2 * eave, bevelEnabled: false }); rgeo.translate(0, 0, -(W + 2 * eave) / 2); rgeo.rotateY(Math.PI / 2)
    const roof = new THREE.Mesh(rgeo, tint('roof-shingle', 0.5, 0.5, 0xd8c8bc)); roof.position.set(cx, H, cz); group.add(roof)
    box(group, null, cx, H + roofH, cz, W + 2 * eave + 0.1, 0.16, 0.24, flat(0x3a2a22)) // ridge
    for (const sz of [-1, 1]) box(group, null, cx, H + 0.03, cz + sz * rrun, W + 0.16, 0.22, 0.14, flat(0x3a2a22)) // eaves
    box(group, null, cx - W * 0.32, H + 1.3, cz - D * 0.2, 0.8, 2.8, 0.8, tiledMaterial('wall-stone', 1, 1)) // chimney
    box(group, null, cx - W * 0.32, H + 2.7, cz - D * 0.2, 0.98, 0.24, 0.98, flat(0x241f1a))
    // ── grand columned PORTICO + carved guild crest + banners at the entrance.
    //    Proper dressed classical columns — stepped plinth, a fluted round
    //    shaft, a necking ring and a flared capital — not the plain wall-stone
    //    boxes this used to be (they read as an afterthought, identical to the
    //    surrounding wall). A dedicated pale ashlar picks the portico out from
    //    the hall's own darker wall-stone, the way a real portico contrasts
    //    with its building. ──
    const columnMat = (w: number, h: number): THREE.Material => texFor('stone-ashlar', w, h, 1.1)
    const fluteMat = flat(0x9c9488) // shadowed flute grooves — a fraction darker than the shaft
    for (const sx of [-2.4, 2.4]) {
      // shaftH deliberately NOT a round 4.5 — the capital stack's math put its
      // abacus face at exactly y=6.00, coplanar with an unrelated wall-stone
      // surface elsewhere on the facade (a z-fight the regression test caught)
      const px = cx + sx, pz = zF + 1.3, shaftH = 4.42, baseH = 0.7, capH = 0.5
      box(group, colliders, px, baseH / 2, pz, 1.3, baseH, 1.3, columnMat(1.3, baseH)) // stepped plinth
      box(group, null, px, baseH + 0.08, pz, 1.1, 0.16, 1.1, columnMat(1.1, 0.16)) // torus step
      const shaftY = baseH + 0.16 + shaftH / 2
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.58, shaftH, 20), columnMat(2 * Math.PI * 0.54, shaftH))
      shaft.position.set(px, shaftY, pz)
      group.add(shaft)
      // fluting: 12 shallow vertical grooves engraved into the shaft — thin
      // dark slivers just proud of the drum so they read as carved shadow
      // lines, not applique
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2
        const flute = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, shaftH - 0.3, 4, 1, true), fluteMat)
        flute.position.set(px + Math.cos(a) * 0.5, shaftY, pz + Math.sin(a) * 0.5)
        group.add(flute)
      }
      const neckY = baseH + 0.16 + shaftH
      box(group, null, px, neckY + 0.07, pz, 1.02, 0.14, 1.02, columnMat(1.02, 0.14)) // necking ring
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.56, capH, 16), columnMat(2 * Math.PI * 0.64, capH))
      cap.position.set(px, neckY + 0.14 + capH / 2, pz)
      group.add(cap)
      box(group, null, px, neckY + 0.14 + capH + 0.1, pz, 1.4, 0.2, 1.4, columnMat(1.4, 0.2)) // abacus slab
    }
    box(group, null, cx, 6.3, zF + 1.4, 6.6, 0.6, 0.9, stoneMat) // architrave
    for (let i = 0; i < 4; i++) box(group, null, cx, 6.7 + i * 0.36, zF + 1.4, 6.0 - i * 1.5, 0.36, 0.76, stoneMat) // pediment
    // the GUILD EMBLEM — crossed adventurer's swords over a heraldic shield —
    //    built from real geometry so it reads sharp from across the plaza
    const gold = goldTrim, steel = flat(0xd2d8e0), steelDk = flat(0x8a929e), gule = flat(0x7a1f26)
    const emblem = (px: number, py: number, pz: number, s: number): void => {
      // shield: a heater blazon (field + border + lower point)
      box(group, null, px, py + 0.05 * s, pz + 0.02, 1.5 * s, 1.7 * s, 0.05, gule)
      box(group, null, px, py - 0.95 * s, pz + 0.03, 0.7 * s, 0.7 * s, 0.05, gule) // rounded point
      box(group, null, px, py + 0.9 * s, pz + 0.05, 1.62 * s, 0.14 * s, 0.04, gold) // chief border
      for (const bx of [-1, 1]) box(group, null, px + bx * 0.78 * s, py + 0.05 * s, pz + 0.05, 0.12 * s, 1.75 * s, 0.04, gold)
      // Two crossed swords, hilts down. The two are laid at DIFFERENT depths:
      // drawn at the same z they were perfectly coplanar, so the blades diced
      // each other into dithered facets where they cross. Swords cross by one
      // lying over the other anyway, so the offset reads as correct, not as a
      // fudge — `sgn` puts the right-hand blade in front.
      for (const sgn of [-1, 1]) {
        const lay = sgn * SKIN * 2 // ±12 mm: under a texel, over any depth tie
        const blade = box(group, null, px, py + 0.15 * s, pz + 0.08 + lay, 0.11 * s, 1.9 * s, 0.05, steel); blade.rotation.z = sgn * 0.62
        const edge = box(group, null, px, py + 0.15 * s, pz + 0.075 + lay, 0.04 * s, 1.9 * s, 0.05, steelDk); edge.rotation.z = sgn * 0.62
        const guard = box(group, null, px + sgn * 0.5 * s, py - 0.62 * s, pz + 0.1, 0.5 * s, 0.12 * s, 0.05, gold); guard.rotation.z = sgn * 0.62
        const grip = box(group, null, px + sgn * 0.62 * s, py - 0.78 * s, pz + 0.1, 0.1 * s, 0.34 * s, 0.05, flat(0x3a2718)); grip.rotation.z = sgn * 0.62
        const pommel = box(group, null, px + sgn * 0.74 * s, py - 0.95 * s, pz + 0.1, 0.16 * s, 0.16 * s, 0.06, gold); pommel.rotation.z = sgn * 0.62
        void edge; void guard; void grip; void pommel
      }
    }
    // carved crest above the door (kept as stonework; now bears the real emblem)
    box(group, null, cx, H - 1.9, zF + 0.22, 3.6, 2.0, 0.14, furnDark)
    box(group, null, cx, H - 1.9, zF + 0.28, 3.3, 1.75, 0.05, flat(0x1c2c52)) // blazon field
    emblem(cx, H - 1.85, zF + 0.34, 0.7)
    // ── the GUILD FLAG: a tall swallow-tailed banner on the LEFT of the facade,
    //    well clear of the portico columns, so it's recognizable from afar ──
    {
      const fx = x0 + 3.2, fy = 5.4, fz = zF + 0.36 // west end of the front wall, proud of the face
      const cloth = tint('linen', 1, 3, 0x35539e); cloth.side = THREE.DoubleSide
      const clothDk = tint('linen', 1, 1, 0x243a72); clothDk.side = THREE.DoubleSide
      box(group, null, fx, fy + 2.35, fz + 0.02, 2.9, 0.18, 0.18, flat(0x3a2a1a)) // cross-pole
      for (const sgn of [-1, 1]) box(group, null, fx + sgn * 1.5, fy + 2.35, fz + 0.02, 0.22, 0.26, 0.26, gold) // finials
      box(group, null, fx, fy + 2.35, fz - 0.16, 0.26, 0.28, 0.36, flat(0x2a1e12)) // wall bracket
      const field = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 4.4), cloth); field.position.set(fx, fy, fz); group.add(field)
      // swallow-tail: notch the bottom with a wall-coloured wedge between two tails
      const notch = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.1), clothDk); notch.position.set(fx, fy - 2.2, fz + 0.005); notch.rotation.z = Math.PI / 4; group.add(notch)
      for (const [oy, ln] of [[2.2, 2.5], [-2.05, 2.5]] as const) box(group, null, fx, fy + oy, fz + 0.03, ln, 0.13, 0.03, gold) // top/bottom bands
      for (const ox of [-1.25, 1.25]) box(group, null, fx + ox, fy + 0.15, fz + 0.03, 0.12, 4.1, 0.03, gold) // side bands
      emblem(fx, fy + 0.35, fz + 0.05, 0.92)
    }
    // ── the openable grand door (single wide leaf, hinged left; scene swings it) ──
    const fz = zF + 0.07
    for (const jx of [-(doorW / 2 + 0.14), doorW / 2 + 0.14]) box(group, null, cx + jx, 1.3, fz, 0.2, 2.7, 0.24, frameMat)
    box(group, null, cx, 2.75, fz, doorW + 0.7, 0.24, 0.24, frameMat)
    box(group, null, cx, 0.08, fz, doorW + 0.3, 0.14, 0.42, flat(0x5a5a62)) // stone step
    const hinge = new THREE.Group(); hinge.position.set(cx - (doorW / 2 - 0.05), 0, fz)
    const leaf = new THREE.Group()
    box(leaf, null, (doorW - 0.1) / 2, 1.28, 0, doorW - 0.1, 2.55, 0.1, flat(0x5a3e20))
    for (const by of [0.55, 1.28, 2.0]) box(leaf, null, (doorW - 0.1) / 2, by, 0.06, doorW - 0.24, 0.16, 0.05, flat(0x3a2718)) // iron bands
    box(leaf, null, doorW - 0.24, 1.28, 0.09, 0.09, 0.42, 0.06, goldTrim) // handle
    hinge.add(leaf); group.add(hinge)
    const aabb: Aabb = { x0: cx - doorW / 2 - 0.1, z0: zF - 0.24, x1: cx + doorW / 2 + 0.1, z1: zF + 0.24 }
    colliders.push(aabb)
    doors.push({ id: `door-${doors.length}`, x: cx, z: zF + 0.6, hinge, dir: 1, label: 'Adventurers Guild', aabb })
    labels.push({ x: cx, z: zF + 0.02, text: 'Adventurers Guild' })
    // a warm light pool marks the reception (the old floating diamond beacon was
    // removed — it poked up through the mezzanine floor above the bar)
    lightPool(group, 13.5, -56.5, 3.2, 0xffd24a, 0.5)
    // ══ GUILDMASTER'S OFFICE — a 2nd-floor annex projecting NORTH off the mezzanine,
    //    reached through the arched doorway cut into the back wall (above). Its OUTER
    //    WALLS run ground-to-roof so the room rests on a solid masonry base, not air. ══
    {
      const oWood = tiledMaterial('wood-dark', 2, 1)
      // outer walls (ground → eave) — enclose the base tower + the office above it
      box(group, colliders, ox0, oTop / 2, ozC, t, oTop, oD, wallMat) // west
      box(group, colliders, ox1, oTop / 2, ozC, t, oTop, oD, wallMat) // east
      // North wall runs BETWEEN the two side walls (width oW, not oW+t): its ends
      // sink t/2 into each side wall instead of stopping flush with their outer
      // faces, so the corner is a solid interpenetration and not two coplanar
      // faces fighting for the depth test (see SKIN in worldKit.ts).
      box(group, colliders, cx, oTop / 2, ozB, oW, oTop, t, wallMat) // north
      // plinth band around the annex base
      box(group, null, cx, 0.26, ozB, oW + 0.3, 0.52, t + 0.3, tint('wall-stone', 3, 1, 0xa6a29a))
      for (const sx of [ox0, ox1]) box(group, null, sx, 0.26, ozC, t + 0.3, 0.52, oD, tint('wall-stone', 1, 1, 0xa6a29a))
      // FLOOR SLAB at mezzanine height + a walkable surface (overlaps the mezzanine
      // so there is no gap across the doorway threshold)
      box(group, null, cx, YM - 0.1, ozC - 0.3, oW - 0.2, 0.2, oD + 0.8, slabMat)
      surfaces.push({ x0: ox0 + t, z0: ozB + t, x1: ox1 - t, z1: zB + 0.4, yAt0: YM, yAt1: YM, axis: 'x' })
      // ceiling + exposed tie-beams
      const oceil = new THREE.Mesh(new THREE.PlaneGeometry(oW - 0.2, oD - 0.2), flat(0x33302a)); oceil.rotation.x = Math.PI / 2; oceil.position.set(cx, oCeil, ozC); group.add(oceil)
      for (let i = 1; i <= 2; i++) box(group, null, cx, oCeil - 0.14, ozB + (i * oD) / 3, oW - 0.2, 0.12, 0.16, flat(0x3a2a1a))
      // small pitched shed roof outside above the office (south eave meets the tall
      // guild wall; the north eave overhangs the annex, still south of the town wall)
      const orH = 1.3, oe = 0.4, orun = oD / 2 + oe, oRoofC = ozF - orun
      const osh = new THREE.Shape(); osh.moveTo(-orun, 0); osh.lineTo(orun, 0); osh.lineTo(0, orH); osh.closePath()
      const ogeo = new THREE.ExtrudeGeometry(osh, { depth: oW + 2 * oe, bevelEnabled: false }); ogeo.translate(0, 0, -(oW + 2 * oe) / 2); ogeo.rotateY(Math.PI / 2)
      const oroof = new THREE.Mesh(ogeo, tint('roof-shingle', 0.5, 0.5, 0xd0c0b4)); oroof.position.set(cx, oTop, oRoofC); group.add(oroof)
      box(group, null, cx, oTop + orH, oRoofC, oW + 2 * oe + 0.1, 0.16, 0.2, flat(0x3a2a22)) // ridge
      for (const sz of [-1, 1]) box(group, null, cx, oTop + 0.03, oRoofC + sz * orun, oW + 0.12, 0.2, 0.12, flat(0x3a2a22)) // eaves
      // ── arched doorway joinery in the back wall + an open door leaf ──
      for (const jx of [dx0, dx1]) box(group, null, jx, YM + 1.2, zB, 0.22, 2.4, t + 0.22, frameMat) // jambs
      box(group, null, cx, dHi + 0.05, zB, doorWo + 0.5, 0.28, t + 0.24, frameMat) // lintel
      box(group, null, cx, YM + 0.09, zB, doorWo, 0.18, t + 0.34, flat(0x5a5a62)) // stone threshold
      box(group, null, cx, dHi + 0.34, zB, doorWo + 0.1, 0.4, t + 0.1, tint('wall-stone', 2, 1, 0xb6b2a8)) // relieving-arch voussoir band
      const oHinge = new THREE.Group(); oHinge.position.set(dx0 + 0.12, YM, zB - 0.1)
      const oLeaf = new THREE.Group()
      box(oLeaf, null, (doorWo - 0.2) / 2, 1.16, 0, doorWo - 0.2, 2.32, 0.09, flat(0x5a3e20))
      for (const bz of [0.06, -0.06]) for (const by of [0.5, 1.16, 1.82]) box(oLeaf, null, (doorWo - 0.2) / 2, by, bz, doorWo - 0.36, 0.14, 0.05, flat(0x3a2718)) // iron bands (both faces)
      for (const hz of [0.09, -0.09]) box(oLeaf, null, doorWo - 0.34, 1.16, hz, 0.08, 0.38, 0.05, goldTrim) // handle on BOTH faces
      oHinge.add(oLeaf); oHinge.rotation.y = -2.0; group.add(oHinge) // swung open into the office
      // ── light built-in FURNISHINGS: a rug, a writing desk + chair, records shelves ──
      box(group, null, cx, YM + 0.02, ozC + 0.4, 4.2, 0.04, 3.0, flat(0x6a2620)) // deep-red rug
      box(group, colliders, cx, YM + 0.74, ozB + 0.7, 2.8, 0.14, 1.1, oWood) // desk top
      for (const lx of [-1.2, 1.2]) for (const lz of [-0.45, 0.45]) box(group, null, cx + lx, YM + 0.36, ozB + 0.7 + lz, 0.12, 0.72, 0.12, furnDark) // desk legs
      box(group, null, cx, YM + 0.9, ozB + 0.38, 2.4, 0.18, 0.14, flat(0x2a1e12)) // inkstand back-ledge
      box(group, null, cx, YM + 0.44, ozB + 1.85, 0.72, 0.1, 0.72, oWood) // chair seat
      for (const [lx, lz] of [[-0.28, -0.28], [0.28, -0.28], [-0.28, 0.28], [0.28, 0.28]] as const) box(group, null, cx + lx, YM + 0.22, ozB + 1.85 + lz, 0.08, 0.44, 0.08, furnDark) // chair legs
      box(group, null, cx, YM + 0.92, ozB + 1.55, 0.72, 0.86, 0.1, oWood) // chair back
      box(group, colliders, ox1 - 0.35, YM + 1.15, ozC + 0.2, 0.4, 2.3, 2.4, oWood) // east records shelf
      for (let i = 0; i < 3; i++) box(group, null, ox1 - 0.35, YM + 0.5 + i * 0.7, ozC + 0.2, 0.5, 0.06, 2.2, flat(0x2a1e12)) // shelf boards
      box(group, colliders, ox0 + 0.35, YM + 1.0, ozC - 1.0, 0.4, 2.0, 1.6, oWood) // west cabinet
      const ocloth = tint('linen', 1, 2, 0x35539e); ocloth.side = THREE.DoubleSide
      const obanner = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 2.6), ocloth); obanner.position.set(cx, YM + 1.5, ozB + 0.12); group.add(obanner) // guild banner on the north wall
      // real wrought-iron wall SCONCES (bracket + live flame + a warm floor pool)
      // on each side wall, instead of a flat glowing card. `baseY` is the floor
      // the sconce hangs above, so the ground-floor backroom below can mount the
      // same fitting rather than fake its light with a glowing plane.
      const oSconce = (sx: number, sz: number, nx: number, baseY: number): void => {
        box(group, null, sx + nx * 0.02, baseY + 1.52, sz, 0.06, 0.52, 0.16, flat(0x161009)) // wall backplate
        box(group, null, sx + nx * 0.14, baseY + 1.44, sz, 0.28, 0.06, 0.06, flat(0x0e0a07)) // bracket arm
        const tipx = sx + nx * 0.26
        box(group, null, tipx, baseY + 1.52, sz, 0.17, 0.16, 0.19, flat(0x241c16)) // fuel cup
        const f = buildFire(group, tipx, sz, 0.2); f.position.y = baseY + 1.64 // live flame
        const lp = lightPool(group, tipx + nx * 0.3, sz, 2.0, 0xffb24a, 0.42); lp.position.y = baseY + 0.06 // warm pool on the floor
      }
      oSconce(ox0 + 0.06, ozC, 1, YM) // west wall, facing into the room
      oSconce(ox1 - 0.06, ozC, -1, YM) // east wall
      // ── BACKROOM (GROUND floor, below the office): the guild storeroom, entered
      //    from behind the bar through the ground doorway cut in the back wall ──
      const bkWood = tiledMaterial('furniture-wood', 1, 1)
      const bkFloor = new THREE.Mesh(new THREE.PlaneGeometry(oW - 2 * t, oD - 2 * t), tiledMaterial('floor-wood', 5, 3))
      bkFloor.rotation.x = -Math.PI / 2; bkFloor.position.set(cx, 0.06, ozC); group.add(bkFloor)
      // stacked storage crates in the NW corner
      for (const [bx, by, bz] of [[ox0 + 1.0, 0.45, ozB + 1.0], [ox0 + 1.95, 0.45, ozB + 1.0], [ox0 + 1.0, 0.45, ozB + 1.95], [ox0 + 1.0, 1.35, ozB + 1.0]] as const)
        box(group, colliders, bx, by, bz, 0.9, 0.9, 0.9, bkWood)
      // brewing barrels in the NE corner
      for (const bx of [ox1 - 1.0, ox1 - 1.85]) {
        const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.38, 0.9, 10), bkWood); bar.position.set(bx, 0.45, ozB + 1.2); group.add(bar)
        for (const hy of [0.2, 0.7]) { const hoop = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.06, 10), flat(0x3a2a1a)); hoop.position.set(bx, hy, ozB + 1.2); group.add(hoop) }
        colliders.push({ x0: bx - 0.4, z0: ozB + 0.8, x1: bx + 0.4, z1: ozB + 1.6 })
      }
      // a long records shelf against the north wall
      box(group, colliders, cx, 1.1, ozB + 0.32, oW - 2.6, 2.1, 0.4, oWood)
      for (let i = 0; i < 3; i++) box(group, null, cx, 0.55 + i * 0.62, ozB + 0.55, oW - 2.7, 0.06, 0.34, flat(0x2a1e12)) // shelf boards
      // REAL torches, matching the office above: the storeroom is fully enclosed
      // (its only opening is the ground archway behind the bar), so it was lit by
      // a single flat glowing card — which reads as a bright rectangle stuck to
      // the wall rather than a flame, and casts nothing. Three wall sconces on
      // the same fitting as the office: one per side wall plus one by the door,
      // since this room is 10 m wide and two pools left the middle dark.
      oSconce(ox0 + 0.06, ozC, 1, 0) // west wall
      oSconce(ox1 - 0.06, ozC, -1, 0) // east wall
      oSconce(ox0 + 0.06, ozB + 1.6, 1, 0) // NW, over the crates
      // a low fill pool so the floor between the sconces still reads
      lightPool(group, cx, ozC, 3.0, 0xffc878, 0.22)
    }
    buildingRects.push({ x: cx, z: ozC, w: oW, d: oD }) // reserve the office footprint so stalls/props never spawn beneath it
    // the QUEST BOARD stands against the WEST wall facing east into the hall (its
    // stand is a movable placement; this is where the player reads it)
    return { x: x0 + 1.9, z: cz + 3 }
  })()
  // a couple of hand-carts + a barrel group for market bustle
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
    { id: 'dungeon-guide', kind: 'noble', x: dungeonPortal.x - 3.5, z: dungeonPortal.z + 1.5, name: 'Warden Ksenia', dialogue: 'dungeon-guide', routine: fixtureRoutine('PLAZA', 'WARDEN') },
    // the HERALD — a mage-priest who preaches (SVM only) about the evil in the
    // dungeon, standing WEST of the fountain (0,-24), opposite the east portal
    { id: 'herald', kind: 'noble', x: -4.5, z: -23.5, name: 'Herald Mordecai', routine: fixtureRoutine('PLAZA', 'HERALD') },
    { id: 'guard-upper-1', kind: 'guard', x: -2, z: -63.5, name: 'Gate Guard', routine: guardRoutine('GATE_N', 13) },
    { id: 'guard-upper-2', kind: 'guard', x: 2, z: -63.5, name: 'Gate Guard', routine: guardRoutine('GATE_N', 20) },
    // the Guild Receptionist — hands out bounties + handles the rank ladder
    // the receptionist stands BEHIND the bar counter all day (isekai-guild style)
    { id: 'guild-receptionist', kind: 'noble', x: 13.5, z: -56.6, name: 'Guildmistress Aria', dialogue: 'guild-receptionist', routine: [r(7, 22, STAND, 'GUILD', 'STAND'), r(22, 7, SLEEP, 'GUILD', 'STAND')] },
    // Tropher — the guild's TROPHY MASTER: teaches every trophy-taking skill
    // (the Armourer teaches them too) plus the thief skills lockpicking &
    // pickpocket. Stands in the guild hall near the receptionist's counter.
    { id: 'tropher', kind: 'artisan', x: 17.5, z: -54, name: 'Tropher', dialogue: 'tropher', trainer: 'tropher', routine: [r(7, 22, STAND, 'GUILD', 'STAND'), r(22, 7, SLEEP, 'GUILD', 'STAND')] },
    // adventurers dining + drinking at the ground-floor tables
    { id: 'adventurer-1', kind: 'citizen', x: 9.5, z: -45.4, name: 'Adventurer', dialogue: 'town-citizen', routine: [r(7, 22, SIT, 'GUILD', 'EAT'), r(22, 7, SLEEP, 'GUILD', 'EAT')] },
    { id: 'adventurer-2', kind: 'recruit', x: 16, z: -42.6, name: 'Adventurer', routine: [r(7, 22, SIT, 'GUILD', 'EAT'), r(22, 7, SLEEP, 'GUILD', 'EAT')] },
    { id: 'adventurer-3', kind: 'citizen', x: 8, z: -49, name: 'Adventurer', dialogue: 'town-citizen', routine: [r(7, 22, SIT, 'GUILD', 'SIT'), r(22, 7, SLEEP, 'GUILD', 'SIT')] },
    // the GUILD COOK — the town had no cook at all, and the hall's kitchen nook
    // (`stove-guild`, the same stove interactable the player cooks at) stood
    // unmanned. She spawns ON her freepoint, so her first routine hop is a
    // no-op; the two spare GUILD 'EAT' seats (adventurer-1/-2 hold the other
    // two around the clock) carry her meal + evening blocks.
    // `town-merchant` (not `town-citizen`) so her dialogue carries a trade topic —
    // she is the fallback source for the deep recipe scrolls (see merchants.ts `cook`)
    { id: 'guild-cook', kind: 'citizen', x: 8.4, z: -39.95, name: 'Cook Hedda', dialogue: 'town-merchant', merchant: 'cook', routine: cookRoutine() },
    // ── the GUILDMASTER — presides from the upstairs office (spawns on the 2nd
    //    floor at y=3.9; comes DOWN the stairs to dine at midday, then back up) ──
    { id: 'guildmaster', kind: 'noble', x: 14, z: -61, y: 3.9, name: 'Guildmaster Aldwin', dialogue: 'guildmaster', routine: [r(0, 11, STAND, 'GD_OFFICE', 'STAND'), r(11, 12, SIT, 'GUILD', 'EAT'), r(12, 22, STAND, 'GD_OFFICE', 'STAND'), r(22, 24, SLEEP, 'GD_OFFICE', 'STAND')] },
    // ── guild TEACHERS — train attributes, weapon skills + magic for Learning Points ──
    // each greets you through their own DIA — the "teach me" topic opens the
    // learning menu (dialogue wins the interact; `trainer` keys the offer table)
    { id: 'teacher-str', kind: 'noble', x: 6, z: -47, name: 'Theodor', dialogue: 'theodor', trainer: 'theodor', routine: fixtureRoutine('GUILD', 'TEACH_STR') },
    { id: 'teacher-bow', kind: 'noble', x: 11.5, z: -47, name: 'Leoniras', dialogue: 'leoniras', trainer: 'leoniras', routine: fixtureRoutine('GUILD', 'TEACH_BOW') },
    { id: 'teacher-mag', kind: 'noble', x: 16.5, z: -47, name: 'Konstantin', dialogue: 'konstantin', trainer: 'konstantin', routine: fixtureRoutine('GUILD', 'TEACH_MAG') },
    { id: 'judge', kind: 'noble', x: -24, z: -20, name: 'Judge Halvard', dialogue: 'town-noble', routine: nobleRoutine('COURT', 'SIT', 'COURT') },
    { id: 'mayor', kind: 'noble', x: -15, z: -35, name: 'Mayor Aldric', dialogue: 'town-mayor', routine: nobleRoutine('MAYOR', 'SIT', 'MAYOR') },
    { id: 'fine-trader', kind: 'merchant', x: 24, z: -18, name: 'Isolde', merchant: 'isolde', dialogue: 'fine-trader', routine: shopRoutine('FINEGOODS', STAND, 'STAND') },
    { id: 'furrier', kind: 'merchant', x: -13, z: -51.3, name: 'Furrier Rurik', merchant: 'edgar', dialogue: 'town-merchant', routine: fixtureRoutine('GUILD_YARD', 'FURRIER') }, // Hunter's Lodge — stands behind the counter
    { id: 'noble-1', kind: 'noble', x: 3, z: -22, name: 'Noblewoman', dialogue: 'town-noble', routine: nobleRoutine('FOUNTAIN', 'SIT', 'TAVERN') },
    { id: 'guard-patrol', kind: 'guard', x: 0, z: -20, name: 'Town Guard', routine: [r(0, 12, STAND, 'MARKET', 'STAND'), r(12, 13, SIT, 'TAVERN', 'EAT'), r(13, 24, STAND, 'PLAZA', 'SIT')] },
    // the Farm Gate watch: posted OUTSIDE the walls, flanking the farmland road
    { id: 'guard-farm-1', kind: 'guard', x: 41.5, z: -3.6, name: 'Gate Guard', routine: guardRoutine('GATE_E', 12) },
    { id: 'guard-farm-2', kind: 'guard', x: 41.5, z: -10.4, name: 'Gate Guard', routine: guardRoutine('GATE_E', 19) },
    // the plateau gentry: they promenade the rich terrace (deck y 6) by day —
    // climbing the grand stairs via the waynet chain — dine at the tavern and
    // lodge at the inn (their old annex manors are demolished)
    { id: 'noble-r1', kind: 'noble', x: 61.5, z: -41.5, y: 6, name: 'Lord Aurel', dialogue: 'town-noble', routine: [r(8, 13, SIT, 'RICH', 'SIT'), r(13, 14, SIT, 'TAVERN', 'EAT'), r(14, 19, STAND, 'RICH_TOP', 'STAND'), r(19, 22, SIT, 'TAVERN', 'EAT'), r(22, 8, SLEEP, 'TAVERN', 'SLEEP')] },
    { id: 'noble-r2', kind: 'noble', x: 56, z: -41, y: 6, name: 'Lady Sabine', dialogue: 'town-noble', routine: [r(8, 12, STAND, 'RICH_TOP', 'STAND'), r(12, 13, SIT, 'TAVERN', 'EAT'), r(13, 20, SIT, 'RICH', 'SIT'), r(20, 22, SIT, 'TAVERN', 'EAT'), r(22, 8, SLEEP, 'TAVERN', 'SLEEP')] },
    // ── the ROYAL FAMILY — they hold court OUTSIDE the castle gate (the keep's
    //    interior is not yet dressed): fixture posts on the FORECOURT before
    //    the gatehouse door at deck height (y 6), a loose arc facing the stair
    //    head. Each spawns ON its own freepoint/waypoint so the first routine
    //    hop is a no-op; at night they simply remain by the gate
    //    (fixtureRoutine swaps stand→lie in place — a crown does not lodge at
    //    the inn). Each carries a bespoke DIA (see data/dialogs/DIA_KING etc.):
    //    the King's Proving, the Queen's Favour and the Heir's Gauntlet.
    { id: 'king', kind: 'noble', x: 61.8, z: -48, y: 6, name: 'King Osmund', dialogue: 'king', routine: fixtureRoutine('KING_POST', 'KING') },
    { id: 'queen', kind: 'noble', x: 60.9, z: -45.8, y: 6, name: 'Queen Ysolde', dialogue: 'queen', routine: fixtureRoutine('QUEEN_POST', 'QUEEN') },
    { id: 'princess', kind: 'noble', x: 60.9, z: -50.2, y: 6, name: 'Princess Ravenna', dialogue: 'princess', routine: fixtureRoutine('HEIR_POST', 'HEIR') },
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
    // The deck sits INSIDE the hull footprint; at the old y its top (1.35) landed
    // on exactly the hull rim's top (0.7 + 1.3/2 = 1.35), so the two plank surfaces
    // fought per-pixel across the whole 17 m² deck. Lift it a SKIN so the deck reads
    // as proud of the rim instead of coplanar with it.
    box(group, null, sx, 1.3 + SKIN, sz, 2.7, 0.1, 6.4, furnMid) // planked deck
    for (const s of [-1, 1]) box(group, null, sx + s * 1.52, 1.5, sz, 0.14, 0.32, 6.6, furnDark) // gunwale rails
    box(group, colliders, sx, 1.95, sz + 2.5, 2.2, 1.1, 1.5, furnMid) // stern cabin
    box(group, null, sx, 2.6, sz + 2.5, 2.42, 0.2, 1.7, roofMat) // cabin roof
    box(group, colliders, sx, 3.6, sz - 0.6, 0.28, 5.0, 0.28, furnDark) // mast
    box(group, null, sx, 4.9, sz - 0.6, 3.6, 0.16, 0.16, furnDark) // yard (crossbeam)
    const sail = new THREE.Mesh(new THREE.PlaneGeometry(3.5, 2.8), sailMat); sail.position.set(sx, 3.55, sz - 0.55); sail.rotation.y = 0.14; group.add(sail) // square canvas sail
    box(group, null, sx, 4.85, sz - 0.6, 0.2, 0.2, 0.2, flat(0x8a2f24)) // mast-head pennant knob
    const cargo = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.82, 10), hullMat); cargo.position.set(sx - 0.6, 1.72, sz - 1.6); group.add(cargo) // deck cargo barrel
  }
  // ── the sea is UNWALKABLE: AABB slabs cover everything south of the shoreline
  //    (SEA_SHORE_Z) except the three wooden walkways over the water — the dock
  //    strip (x −4..4, to its end at z 47) and the two pier strips (x ±10 ±1.5,
  //    to z 47). `wall: true` declares the slabs structure for validateWorld
  //    (like the curved shells). The slabs stay STRICTLY clear of every cog
  //    collider — hull (west x −13.6..−10.4 · z 40.5..47.5, east x 10.4..13.6 ·
  //    z 42.5..49.5), STERN CABIN (±0.5 z-proud of the hull centre at z+2.5 —
  //    the pair the first cut of these slabs clipped), and mast — with ≥0.05
  //    clearance so no slab∩cog pair reads as a penetration. The cogs' own
  //    colliders plug the water they float in; the residual gaps between slab
  //    edges and hull faces are ≤0.1 — far below the agent radius, unwalkable.
  {
    const seaBlock = (x0: number, z0: number, x1: number, z1: number): void => {
      colliders.push({ x0, z0, x1, z1, wall: true })
    }
    const SEA_S = 132 // the sea plane's south edge (roam bounds already end at z 72)
    seaBlock(-130, SEA_SHORE_Z, -13.7, SEA_S) // open water west of the west cog
    seaBlock(-13.7, 47.55, -8.5, SEA_S) // south of the west cog + beyond the west pier
    seaBlock(-10.4, 47, -8.5, 47.55) // west pier-end pocket, east of the hull
    seaBlock(-8.5, SEA_SHORE_Z, -4, SEA_S) // between the west pier and the dock
    seaBlock(-4, 47, 4, SEA_S) // beyond the dock's end
    seaBlock(4, SEA_SHORE_Z, 8.5, SEA_S) // between the dock and the east pier
    seaBlock(8.5, 47, 10.4, SEA_S) // beyond the east pier's end, west of the hull
    seaBlock(11.5, SEA_SHORE_Z, 13.7, 42.45) // shoreline pocket north of the east cog
    seaBlock(10.4, 49.6, 13.7, SEA_S) // south of the east cog (hull ends z 49.5, cabin z 49.25)
    seaBlock(13.7, SEA_SHORE_Z, 130, SEA_S) // open water east of the east cog
  }
  // spawn in the heart of town — the central crossroads (CROSS_A), facing up
  // the main street toward the plaza + fountain
  const spawn = { x: 0, z: -10, yaw: 0 }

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
  // wrought-iron street lanterns are now MOVABLE editor placements ('streetLantern',
  // seeded in worldFurnishings.ts / STREETLAMPS) — hand-picked street positions that
  // skip every spot inside a building (the old inline x=+3.4 loop buried lanterns in
  // the Guild's west wall). See WORLD_PLACEMENTS.

  // Lootable containers (crates→chests, barrels, wardrobes) are no longer
  // hard-built here — they ship as editor placements with baked loot (see
  // worldFurnishings.ts CONTAINERS) so they open, deposit/withdraw and R-refill
  // like any placed container, and edits ride "Save to code".

  // ══ THE RICH PLATEAU — the town's "second floor": an elevated stone terrace
  //    EAST of the wall (x 52..90 · z −72..−1, deck at y 6), reached through a
  //    broken hole in the east wall and a grand balustraded staircase. The deck
  //    is left largely OPEN — the rich houses are placed via the level editor;
  //    only the pre-placed CASTLE anchors it. ══
  {
    // repeats are sized for the pieces they cover (~1.5 m of wall per repeat,
    // the town-wall texel scale) — dense repeats mud a face into dark speckle,
    // stretched ones smear it (the first cut of the parapet did both)
    const stoneLight = tinted('wall-stone', 1, 1, 0xc6c2b8)
    const cheekMat = tiledMaterial('wall-stone', 1, 2)

    // ── the WALL HOLE dressing (opening z −38.5..−33.5, cut by the wall runs
    //    above): dressed stone jamb piers + a relieving lintel + rubble, so the
    //    breakthrough reads deliberate. All VISUAL-only: collision is the wall
    //    runs themselves, and a jamb collider would read to validateWorld as a
    //    small prop sunk in the wall.
    for (const s of [-1, 1]) {
      const jz = HOLE_Z + s * (HOLE_W / 2 + 0.5) // half sunk into each wall end
      box(group, null, X1, 2.3, jz, 2.2, 4.6, 1.1, stoneLight) // jamb pier, proud both sides
      box(group, null, X1, 4.72, jz, 2.4, 0.44, 1.3, stoneLight) // pier cap
    }
    // lintel tops at 4.93, a SKIN-class step below the wall top (5.0), so the
    // two upward faces never share a plane where they overlap in plan
    box(group, null, X1, 4.49, HOLE_Z, 1.9, 0.88, HOLE_W + 1.2, stoneLight)
    box(group, null, X1 - 0.8, 0.22, HOLE_Z - 3.3, 0.7, 0.44, 0.6, stoneMat) // tumbled block
    box(group, null, X1 + 0.9, 0.16, HOLE_Z + 3.4, 0.55, 0.32, 0.7, stoneMat) // tumbled block

    // ── the cobble PATH: upper cross street (z −22) → dog-legs south-east to
    //    the hole → through it to the stair base. Every ground layer gets its
    //    OWN height, so nothing is coplanar (see the street layers above).
    const pathA = new THREE.Mesh(new THREE.PlaneGeometry(5, 12), tiledMaterial('cobble', 4, 10))
    pathA.rotation.x = -Math.PI / 2
    pathA.position.set(32.5, 0.045, -27) // x 30..35 · z −33..−21
    group.add(pathA)
    const pathBend = new THREE.Mesh(new THREE.PlaneGeometry(5, 7), tiledMaterial('cobble', 4, 6))
    pathBend.rotation.x = -Math.PI / 2
    pathBend.rotation.z = -Math.PI / 4 // in-plane turn — the dog-leg's curve
    pathBend.position.set(33.2, 0.05, -32.2)
    group.add(pathBend)
    const pathB = new THREE.Mesh(new THREE.PlaneGeometry(11, 5), tiledMaterial('cobble', 9, 4))
    pathB.rotation.x = -Math.PI / 2
    pathB.position.set(34.5, 0.055, HOLE_Z) // x 29..40 · through the hole to the stairs
    group.add(pathB)

    // ── the GRAND STAIRS: 6 m wide (z −39..−33), rising EAST from the hole
    //    (x 40, ground) to the terrace lip (x 52, y 6): two flights of solid
    //    stone steps around a mid landing, balustraded cheeks with ball
    //    finials, lantern-ready pedestals. Climbable exactly the mage tower's
    //    way: WalkSurface ramps in `surfaces` (surfaceHeightAt rides player +
    //    NPCs up), with the drawn steps as full-height masonry beneath. ──
    const S_X0 = 40, S_MID0 = 45, S_MID1 = 47, S_X1 = PLAT_X0
    const S_ZL = HOLE_Z - 3, S_ZR = HOLE_Z + 3
    const S_W = S_ZR - S_ZL
    const stepMat = tinted('wall-stone', 4, 1, 0xe6e2d8) // pale dressed treads
    surfaces.push({ x0: S_X0, z0: S_ZL, x1: S_MID0, z1: S_ZR, yAt0: 0, yAt1: 3, axis: 'x' }) // lower flight
    surfaces.push({ x0: S_MID0, z0: S_ZL, x1: S_MID1, z1: S_ZR, yAt0: 3, yAt1: 3, axis: 'x' }) // landing
    surfaces.push({ x0: S_MID1, z0: S_ZL, x1: S_X1, z1: S_ZR, yAt0: 3, yAt1: PLAT_Y, axis: 'x' }) // upper flight
    // solid stepped flights. Tops that would land on a neighbouring plane (the
    // landing / the deck facing) stop a couple of SKINs short of it; the treads
    // run 0.1 INTO each flank stringer (S_W + 0.2) so their side faces sink
    // inside the cheeks instead of sharing the stringers' z-planes.
    // Each riser box is anchored at the FLIGHT'S OWN BASE (fy0), not the world
    // ground — box()'s cy/sy always span [cy-sy/2, cy+sy/2], so a box centred
    // at h/2 with height h unconditionally reaches y=0. That was fine for the
    // ground-anchored lower flight (fy0=0) but turned the upper flight (fy0=3)
    // into one near-solid ~6 m slab reaching all the way to the ground instead
    // of ten risers stacked on the landing — the "ramp with disconnected boxes
    // underneath" bug. Centring on (fy0+top)/2 with height (top-fy0) fixes both
    // flights uniformly.
    const flight = (fx0: number, fx1: number, fy0: number, fy1: number): void => {
      const steps = 10, dep = (fx1 - fx0) / steps
      for (let i = 0; i < steps; i++) {
        const top = Math.min(fy0 + ((fy1 - fy0) * (i + 1)) / steps, fy1 - SKIN * 2)
        const h = top - fy0
        box(group, null, fx0 + dep * (i + 0.5), fy0 + h / 2, HOLE_Z, dep + 0.05, h, S_W + 0.2, stepMat)
      }
    }
    flight(S_X0, S_MID0, 0, 3)
    flight(S_MID1, S_X1, 3, PLAT_Y)
    // the landing block (top at 3 − SKIN: under the walk height, off the flight tops)
    box(group, null, (S_MID0 + S_MID1) / 2, (3 - SKIN) / 2, HOLE_Z, S_MID1 - S_MID0 + 0.1, 3 - SKIN, S_W + 0.2, tiledMaterial('wall-stone', 2, 2))
    // balustraded cheeks: stepped stone stringers + posts with ball finials
    const rampY = (x: number): number =>
      x <= S_MID0 ? ((x - S_X0) * 3) / (S_MID0 - S_X0) : x <= S_MID1 ? 3 : 3 + ((x - S_MID1) * 3) / (S_X1 - S_MID1)
    for (const sz of [S_ZL - 0.175, S_ZR + 0.175]) {
      for (let x = S_X0; x < S_X1; x += 1) { // stepped stringer blocks
        const h = rampY(Math.min(x + 0.5, S_X1)) + 0.55
        // adjacent blocks interpenetrate 0.06 in x, but at one shared depth all
        // their side faces landed on the SAME two z-planes — every metre joint
        // z-fought as a full-height shimmering strip (the "ribbed" flicker on
        // the wall by the stairs). Alternate the depth: odd blocks sit 3 cm
        // recessed per side, so the joints stay overlapped with no shared plane.
        const d = (x - S_X0) % 2 ? 0.29 : 0.35
        box(group, null, x + 0.5, h / 2, sz, 1.06, h, d, cheekMat)
      }
      for (let x = S_X0 + 1.5; x <= S_X1 - 0.5; x += 1.5) { // balusters + ball finials
        const base = rampY(x) + 0.55
        box(group, null, x, base + 0.3, sz, 0.16, 0.6, 0.16, stoneLight)
        const ball = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), stoneLight)
        ball.position.set(x, base + 0.72, sz)
        group.add(ball)
      }
      // lantern-ready pedestals (flat caps) at the base, the landing and the head
      for (const [px, py] of [[S_X0 - 0.35, 0], [(S_MID0 + S_MID1) / 2, 3], [S_X1 - 0.3, PLAT_Y]] as const) {
        box(group, null, px, py + 0.7, sz, 0.55, 1.4, 0.55, stoneLight)
        box(group, null, px, py + 1.46, sz, 0.68, 0.14, 0.68, stoneLight)
      }
    }
    // cheek COLLIDERS: full-height flank walls — you can't fall (or walk) off
    // the stair sides, and they seal the deck's parapet gap at the stair head
    colliders.push({ x0: S_X0 - 0.7, z0: S_ZL - 0.35, x1: S_X1 + 0.4, z1: S_ZL, wall: true })
    colliders.push({ x0: S_X0 - 0.7, z0: S_ZR, x1: S_X1 + 0.4, z1: S_ZR + 0.35, wall: true })

    // ── the PLATEAU body: one solid y-ranged core collider (unwalkable under —
    //    it stops 0.4 below the deck so climbers cresting the top flight are
    //    never ejected; deck walkers at y 6 skip it by the height rule), a
    //    cliff-core block, and dressed retaining FACES with plinth + string
    //    courses so the drop reads as built masonry, not a blank slab. ──
    colliders.push({ x0: PLAT_X0, z0: PLAT_Z0, x1: PLAT_X1, z1: PLAT_Z1, y0: 0, y1: PLAT_Y - 0.4, wall: true })
    box(group, null, (PLAT_X0 + PLAT_X1) / 2, (PLAT_Y - 0.03) / 2, (PLAT_Z0 + PLAT_Z1) / 2,
      PLAT_X1 - PLAT_X0 - 0.5, PLAT_Y - 0.03, PLAT_Z1 - PLAT_Z0 - 0.5, tinted('wall-stone', 20, 3, 0x8e8a82))
    const face = (cx: number, cz: number, sx: number, sz: number): void => {
      const horiz = sx > sz
      box(group, null, cx, PLAT_Y / 2, cz, sx, PLAT_Y, sz, tiledMaterial('wall-stone', Math.max(2, Math.round(Math.max(sx, sz) / 2)), 3))
      // the plinth and string courses of PERPENDICULAR faces cross at each
      // plateau corner, and at one shared height every band's top AND underside
      // landed on the other family's exact y-planes (the flickering band
      // undersides). The x-run and z-run families get slightly different band
      // heights (same centres — a 2 cm relief the eye can't read), so crossing
      // bands overlap volumetrically with no shared face.
      box(group, null, cx, 0.35, cz, sx + (horiz ? 0.12 : 0.24), horiz ? 0.7 : 0.74, sz + (horiz ? 0.24 : 0.12), tinted('wall-stone', 6, 1, 0xa6a29a)) // plinth
      for (const sy of [2.3, 4.3]) box(group, null, cx, sy, cz, sx + (horiz ? 0.1 : 0.2), horiz ? 0.26 : 0.3, sz + (horiz ? 0.2 : 0.1), tinted('wall-stone', 6, 1, 0xb0aca2)) // string courses
    }
    // the west segments stop INSIDE the stair-cheek stringers (z −39.15/−32.85,
    // sunk past the stringers' −39.0/−33.0 inner planes) so their end faces
    // never share the stringers' planes; their OUTER ends stop at −71.9/−16.1,
    // sunk inside the north/south face bodies — at −72.0/−16.0 they landed
    // exactly on the deck parapets' outer z-planes and the two fought
    face(52.15, -55.525, 0.8, 32.75) // west, north of the stair head
    face(52.15, -16.975, 0.8, 31.75) // west, south of the stair head (runs to the new south edge)
    face(89.85, -36.5, 0.8, 71.8) // east
    face(71, -71.85, 38.8, 0.8) // north
    face(71, -1.15, 38.8, 0.8) // south

    // ── the DECK: lawn over the whole top + a cobbled promenade, all walkable
    //    at y 6 via one WalkSurface (agents + player skip the core collider up
    //    here — see Agent.resolveCollision's height rule) ──
    const lawn = new THREE.Mesh(new THREE.PlaneGeometry(PLAT_X1 - PLAT_X0, PLAT_Z1 - PLAT_Z0), tiledMaterial('floor-grass', 27, 36))
    lawn.rotation.x = -Math.PI / 2
    lawn.position.set((PLAT_X0 + PLAT_X1) / 2, PLAT_Y + 0.008, (PLAT_Z0 + PLAT_Z1) / 2)
    group.add(lawn)
    surfaces.push({ x0: PLAT_X0, z0: PLAT_Z0, x1: PLAT_X1, z1: PLAT_Z1, yAt0: PLAT_Y, yAt1: PLAT_Y, axis: 'x' })
    const deckPath = (cx: number, cz: number, w: number, d: number, lift: number): void => {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(w, d), tiledMaterial('cobble', Math.round(w / 1.3), Math.round(d / 1.3)))
      p.rotation.x = -Math.PI / 2
      p.position.set(cx, PLAT_Y + lift, cz)
      group.add(p)
    }
    deckPath(57.5, -36, 11, 5, 0.02) // off the stair head, east
    deckPath(63.5, -42, 5, 17, 0.03) // wheeling south toward the gate
    deckPath(67.5, -48, 7, 5, 0.04) // up to the castle gate recess

    // ── stone PARAPET around every deck edge (the west run parts for the stair
    //    head; that gap is sealed by the stair cheeks). Bodies sink 0.2 into
    //    the deck; colliders are y-ranged so only deck walkers hit them and the
    //    ground-level waynet never sees them. Segment ends interpenetrate their
    //    neighbours (never flush) so no two end faces share a plane. ──
    const parapet = (cx: number, cz: number, sx: number, sz: number): void => {
      const horiz = sx > sz
      const pMat = tiledMaterial('wall-stone', Math.max(2, Math.round(Math.max(sx, sz) / 1.5)), 1)
      box(group, null, cx, PLAT_Y + 0.45, cz, sx, 1.3, sz, pMat) // body y 5.8..7.1
      // copings of perpendicular runs cross at the corners: the z-run family is
      // 4 cm taller (same centre) so the crossings never share a y-plane
      box(group, null, cx, PLAT_Y + 1.14, cz, sx + (horiz ? 0.08 : 0.16), horiz ? 0.16 : 0.2, sz + (horiz ? 0.16 : 0.08), stoneLight) // coping
      colliders.push({ x0: cx - sx / 2, z0: cz - sz / 2, x1: cx + sx / 2, z1: cz + sz / 2, y0: PLAT_Y - 0.2, y1: PLAT_Y + 1.2, wall: true })
    }
    // the west/east runs sit 5 cm INSIDE the north/south runs' end planes
    // (x 52.05/105.95 vs 52.0/106.0) — flush at 52.2/105.8 their outer faces
    // landed exactly on the north/south runs' end faces and the corners fought
    parapet(52.25, -55.375, 0.4, 32.65) // west, north of the stair head (ends at −39.05, tucked inside the stair cheek)
    parapet(52.25, -17.125, 0.4, 31.65) // west, south of the stair head (starts at −32.95, runs to the new south edge)
    parapet(105.75, -36.5, 0.4, 70.4) // east
    parapet((PLAT_X0 + PLAT_X1) / 2, -71.8, PLAT_X1 - PLAT_X0, 0.4) // north
    parapet((PLAT_X0 + PLAT_X1) / 2, -1.2, PLAT_X1 - PLAT_X0, 0.4) // south

    // ── the CASTLE anchor: pre-placed at (74,−48) on the deck, FACING WEST
    //    toward the stair head. Defensive: the `castle` prop is another
    //    builder's work-in-progress — instantiate it from the shared catalog IF
    //    it has landed; otherwise skip the mesh + gate wiring. The collider
    //    set, label and waynet anchor stand either way. ──
    const CASTLE_X = 81, CASTLE_Z = -48, CASTLE_ROT = -Math.PI / 2 // gate front stays at x ≈ 64.5
    const castleProp = ALL_G2_PROPS.find((p) => p.id === 'castle')
    // build() itself is defensive too: while the castle prop is mid-edit it can
    // throw (e.g. a helper referenced before it lands) — a broken castle must
    // not take the whole town down, so treat a throwing build like a missing one
    let castle: THREE.Group | null = null
    if (castleProp) {
      try { castle = castleProp.build() } catch { castle = null }
    }
    if (castle) {
      castle.position.set(CASTLE_X, PLAT_Y, CASTLE_Z)
      castle.rotation.y = CASTLE_ROT // catalog fronts face +z → turn to −x (west)
      group.add(castle)
      // the gatehouse double door + the keep's throne-hall door, wired exactly
      // like the town fortress gates (the scene auto-registers world.gates).
      // The pivots live INSIDE the rotated castle group, so openRot stays local;
      // the AABBs come out of the placement transform in world space.
      for (const spec of castleGates(castle, CASTLE_X, PLAT_Y, CASTLE_Z, CASTLE_ROT)) {
        colliders.push(spec.centerAabb) // starts shut; the scene opens it
        gates.push({ ...spec, y: PLAT_Y })
      }
    }
    // ACCURATE collider set derived from the prop's real layout (curtain runs at
    // plinth extents, tower octagons, buttresses, gatehouse, the hollow keep and
    // its throne furniture) — replaces the old three hand boxes whose faces sat
    // up to a metre off the visuals (invisible walls in the courtyard, walk-into
    // walls elsewhere). The z −48 corridor runs open through the gate tunnel, so
    // CASTLE_WP (70,−48) stays reachable (≥0.48 clear of every face).
    colliders.push(...castleColliders(CASTLE_X, PLAT_Y, CASTLE_Z, CASTLE_ROT))
    // the throne dais is climbable: deck 6 → step 6.22 → platform 6.44 (≤ stepUp)
    surfaces.push(...castleWalkSurfaces(CASTLE_X, PLAT_Y, CASTLE_Z, CASTLE_ROT))
    buildingRects.push({ x: 81.5, z: -48, w: 40, d: 45 }) // full footprint incl. corner towers
    labels.push({ x: 67.5, z: -48, text: 'Castle' })
  }

  // ══ THE WEST TERRACE — the town's OTHER elevated district: a genteel promenade
  //    on a raised stone deck (y 6) WEST of the wall, reached through a broken
  //    wall hole at z −36 and a grand balustraded staircase — a mirror of the
  //    RICH PLATEAU. Built entirely in g2props/west.ts and folded in exactly like
  //    the castle: its group is added to the scene and its enclosure colliders +
  //    walk surfaces are appended so the deck is a continuous, fully-parapeted
  //    walkable surface with no fall-through. ══
  {
    const west = buildWestPlateau(ALL_G2_PROPS, { wallX: WEST_X, holeZ: HOLE_Z, holeW: HOLE_W })
    group.add(west.group)
    colliders.push(...west.colliders)
    surfaces.push(...west.surfaces)
    buildingRects.push({ x: -99, z: -36, w: 34, d: 40 }) // deck footprint — keeps forest/forage off it
  }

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
  // (the east "farm road" was removed with the farmstead — its ground strip now
  //  sits UNDER the extended rich plateau, whose deck reaches z −1.)
  // (the west "mine road" ground strip + its signpost were removed: the west
  //  side is now the walled-in private-housing district, not a road out.)
  // signposts marking the roads
  const signpost = (x: number, z: number): void => {
    box(group, colliders, x, 1.2, z, 0.16, 2.4, 0.16, woodMat)
    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.4, 0.1), roofMat)
    arm.position.set(x + 0.6, 2.1, z)
    group.add(arm)
  }
  signpost(3, ZN - 4)
  // (the eastern farmstead — farmhouse, tilled patches, barn and the Farmhand —
  //  was removed: its ground now sits UNDER the extended rich plateau. Only the
  //  woodcutter's bench survives, relocated to open ground just outside the east
  //  wall, clear of the plateau's west cliff foot (x 52) and the Farm Gate watch.)
  addWoodworkBench('station-woodwork-farm', X1 + 9, -16)
  // mine head to the west (stone frame + a dark adit)
  box(group, colliders, X0 - 34, 2.2, -6, 6, 4.4, 5, stoneMat)
  box(group, null, X0 - 34, 1.4, -3.2, 2.4, 2.8, 0.4, flat(0x14100c)) // mine mouth
  // mountains foothill blocks to the north. Spacing 14.5 > the 14 max block
  // width, so no two neighbours' colliders can intersect (12 used to let two
  // wide rolls overlap — validateWorld flagged the pair). Same rnd() call
  // count per block, so every later rnd consumer (street props, forest ring,
  // persisted choppable-tree ids) keeps its exact layout — the texture fix
  // below reads the already-drawn w/h, it does NOT call rnd() again.
  for (let i = 0; i < 6; i++) {
    // pulled into named consts (same rnd() call order as before: cy, cz, sx,
    // sy) purely so the width/height can also feed the texture below — the
    // rnd() stream position is unchanged, still 4 draws/iteration
    const fcy = 3 + rnd() * 4, fcz = ZN - 40 - rnd() * 10, fw = 8 + rnd() * 6, fh = 8 + rnd() * 6
    // these used to be flat(0x4a4640) — an untextured grey placeholder box,
    // never given real rock — texFor-derived so the hillside reads as one
    // consistent stone/moss density instead of a flat slab
    const foothillMat = (texFor('moss-rock', fw, fh, 2.2) as THREE.MeshBasicMaterial).clone()
    foothillMat.color.setHex(0x5a5c4a)
    box(group, colliders, -33 + i * 14.5, fcy, fcz, fw, fh, 8, foothillMat)
  }

  // forest ring: pines + oaks around the town perimeter (kept off the roads).
  // EVERY tree is CHOPPABLE — it gets its own group (so the scene can lift it
  // out whole and leave a stump) and an entry in `trees`. A felled tree never
  // grows back, so a determined woodcutter really can thin the whole ring — the
  // wood stems it yields are the raw feedstock for the sticks/arrows economy.
  const trees: DreamisTree[] = []
  for (let i = 0; i < 140; i++) {
    const ang = (i / 140) * Math.PI * 2
    const rad = 52 + rnd() * 30
    const px = Math.cos(ang) * rad
    const pz = Math.sin(ang) * rad * 0.85 - 10
    // never inside the walled town (the ring must stay OUTSIDE the walls)
    if (px > X0 - 1 && px < X1 + 1 && pz > ZN - 1 && pz < ZS + 1) continue
    // …nor inside the OLD rich-district annex rect. The annex is demolished,
    // but this skip is kept VERBATIM: it fires before this tree's oak/yaw
    // rnd() draws, so replacing it would shift the shared stream and scramble
    // every persisted tree id after the first change. The live plateau
    // exclusion happens below, AFTER the draws, for the same reason.
    if (px > X1 - 1 && px < 67 && pz > ZN - 1 && pz < -29) continue
    // skip near the three roads + the harbour front
    if (Math.abs(px) < 5 && pz < ZN) continue
    if (Math.abs(pz + 8) < 5 && Math.abs(px) > X1) continue
    if (pz > 24) continue // leave the harbour clear
    const oak = rnd() < 0.35
    const treeYaw = rnd() * Math.PI
    // the PLATEAU + grand-stair ground: skip AFTER consuming this tree's rnd
    // draws (oak + yaw above), so the shared stream — and every persisted tree
    // id after this point — keeps its exact layout
    if (px > PLAT_X0 - 1 && px < PLAT_X1 + 1 && pz > PLAT_Z0 - 1 && pz < PLAT_Z1 + 1) continue
    if (px > 39 && px < PLAT_X0 + 1 && pz > -40 && pz < -32) continue // the stair run
    // the new WEST housing district (x WEST_X..X0, now inside the pushed-out west
    // wall): skip AFTER the rnd draws above, same stream rule as the plateau, so
    // no forest tree grows inside the walled district
    if (px > WEST_X - 1 && px < X0 && pz > ZN - 1 && pz < ZS + 1) continue
    // the WEST TERRACE deck + grand-stair run (outside the west wall): skip AFTER
    // the rnd draws above, same stream rule as the plateau, so no tree grows up
    // through the promenade or its stairs (the ring reaches px −82 at closest)
    if (px > -117 && px < -69 && pz > -57 && pz < -15) continue
    // `i` (not `trees.length`) keys the tree: the id is persisted, so it must not
    // shift if the choppable predicate is ever retuned.
    const choppable = true
    const host = choppable ? new THREE.Group() : group
    crossSprite(host, oak ? 'tree-oak' : 'pine', px, pz, oak ? 3 : 2.4, oak ? 4 : 3.6, treeYaw)
    groundShadow(host, px, pz, oak ? 1.4 : 1.0, 0.5) // ground the tree so it doesn't float
    if (choppable) {
      group.add(host)
      // an oak's trunk is thicker than a pine's — one more stem in it
      trees.push({ id: `tree-${i}`, x: px, z: pz, kind: oak ? 'oak' : 'pine', stems: oak ? 4 : 3, mesh: host })
    }
  }
  // foraged herbs + mushrooms in the wooded outskirts (near the tree line) and
  // a few herbs by the eastern farmland — pickupable in the scene
  for (let i = 0; i < 14; i++) {
    const ang = (i / 14) * Math.PI * 2 + 0.3
    const rad = 44 + rnd() * 12
    const px = Math.cos(ang) * rad
    const pz = Math.sin(ang) * rad * 0.85 - 10
    if (px > X0 && px < X1 && pz > ZN && pz < ZS) continue // not inside the walls
    // the OLD annex rect — kept verbatim (fires before this plant's kind draw)
    // so the shared rnd stream never shifts; see the tree ring above
    if (px > X1 && px < 66 && pz > ZN && pz < -30) continue
    if (Math.abs(px) < 6 && pz < ZN) continue
    if (pz > 22) continue
    const r = rnd()
    // the plateau: skip AFTER consuming the kind draw (same stream rule)
    if (px > PLAT_X0 && px < PLAT_X1 && pz > PLAT_Z0 && pz < PLAT_Z1) continue
    // the new west housing district — skip AFTER the kind draw (same rule)
    if (px > WEST_X && px < X0 && pz > ZN && pz < ZS) continue
    forage.push({ kind: r < 0.4 ? 'herb' : r < 0.6 ? 'berry' : r < 0.8 ? 'mushroomBrown' : 'mushroomRed', x: px, z: pz })
  }
  // (spots that sat inside the plateau's footprint were removed; these grow at
  //  the cliff foot on the town side, WEST of the terrace (x < 52))
  for (const [fx, fz] of [[44, -20], [49, -26]] as const) forage.push({ kind: 'herb', x: fx, z: fz })
  // BERRY BUSHES — the fruit third of the cooking ingredients (herbs, mushrooms,
  // fruit). Fixed spots, so a cook can rely on a berry run rather than on what
  // the outskirts loop happened to roll: the hedgerows west of the plateau, the
  // west mine road, the north road's tree line, and two by the walls near each
  // gate road. All on open ground — the roads are 5 m wide about z−8 / x0 and the
  // mine head fills x[−75,−69]·z[−8.5,−3.5], so nothing here sits in a building.
  for (const [fx, fz] of [
    // east: hedgerows at the plateau's cliff foot (kept WEST of the terrace
    // footprint x52..106 · z−72..−1 and clear of the grand stairs)
    [46, -24], [48, -29],
    [X0 - 16, -18], [X0 - 22, -26], // west: mine-road scrub
    [-14, ZN - 12], [12, ZN - 14], // north: the road's tree line
    [X1 + 8, 8], [X0 - 10, 6] // the open ground either side of the town's south end
  ] as const) forage.push({ kind: 'berry', x: fx, z: fz })
  // ALCHEMY PLANTS — TIER 1 ONLY. The outskirts teach the two lines (red heals,
  // blue restores mana) and supply the first brews, but they never yield the
  // better tiers: those are what the dungeon is FOR, and a town that sold the
  // whole ladder would flatten the reason to descend. `kingsSorrel` grows here
  // not at all. Fixed spots on the same open ground the berry run uses.
  for (const [fx, fz] of [
    [X0 - 14, -10], [X0 - 20, -20], [X0 - 26, -30], // west: mine-road scrub
    [-18, ZN - 8], [16, ZN - 10] // north: the tree line
  ] as const) forage.push({ kind: 'healPlant', x: fx, z: fz })
  for (const [fx, fz] of [
    [X0 - 24, -12], [-8, ZN - 16], [X1 + 10, 12], [X0 - 14, 10]
  ] as const) forage.push({ kind: 'manaNettle', x: fx, z: fz })
  // Snapperkraut likes the dry verges by the roads out of town — one only now
  // (the eastern spot sat under the extended plateau), since 15 s of sprint is a
  // strong tool and it should feel like a find, not a crop. The surviving spot is
  // by the mine head (x[−75,−69]·z[−8.5,−3.5]) — kept well clear of it;
  // `placement-overlaps.test.ts` fails if a plant ever lands in a footprint.
  for (const [fx, fz] of [[X0 - 30, -18]] as const) forage.push({ kind: 'swiftLeaf', x: fx, z: fz })

  return {
    group,
    colliders,
    billboards,
    shardSpots: [],
    npcPos: new THREE.Vector3(0, 0, 0),
    waterTexture: waterTexture ?? null,
    // roam the whole map (town + forest + roads + farm + mine + mountains),
    // not just the walled town — the gates lead somewhere now. x0 reaches past
    // the WEST TERRACE deck's far parapet (west.ts W_X0 = −116) so its whole
    // elevated promenade + fountain plaza is walkable, not clipped at −92.
    bounds: { x0: -120, z0: -104, x1: 110, z1: 72 },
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
    trees,
    beds,
    forage,
    buildingRects,
    dungeonPortal,
    guildBoard,
    surfaces
  }
}

// (bounds are set generously below so the player can walk OUT of both gates and
//  roam the forest, roads, farmland and mine — not be fenced into the town)
