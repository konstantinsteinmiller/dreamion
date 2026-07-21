import type { Placement, EditorPlacementOverride } from '@/game/systems/levelEditor'
import type { InvEntry } from '@/game/systems/inventory'
import { applyPlacementOverride, setSceneBase, registerBookStand } from '@/game/systems/levelEditor'
import worldOverrides from 'virtual:world-placements'
import { towerGeom } from './towerKit'
import { MAGE_TOWER } from './dreamisWorld'
import { castleTorchSpots } from './g2props/rich'

/**
 * Town interiors ship pre-furnished with real catalog props, seeded as
 * LEVEL-EDITOR placements so the player can pick them up, move or delete them
 * in editor mode (code word "copoc"). Everything is `solid: false` so furniture
 * never blocks a doorway or shoves the townsfolk off their dining/sleeping/work
 * spots — the same non-colliding treatment the tavern always used.
 *
 * FUNCTIONAL fixtures stay built in the world (they carry game logic the editor
 * can't yet re-wire): openable beds, craft stations (forge/anvil/grindstone/
 * alchemy bench) and cooking stoves. Everything else is a seeded placement —
 * DECOR (tables, seating, shelves, racks, banners) AND the lootable CONTAINERS
 * (chests, barrels, wardrobes; see CONTAINERS below) which carry baked loot and
 * open / deposit-withdraw / R-refill like any placed container.
 *
 * Bump WORLD_FURNISH_VERSION whenever these lists change: on load every seeded
 * default is RE-APPLIED at its current transform, so a layout fix reaches
 * existing saves (player-placed objects + player deletions are preserved).
 */

const HALF = Math.PI / 2
const N = Math.PI // face −z
const S = 0 // face +z
const E = HALF // face +x
const W = -HALF // face −x

// Collision is now decided per-PROP by the level editor's collider table (rigid
// tables/counters/racks block + get walkable tops; seats + flat decor stay
// passable so NPCs keep their places), so placements no longer force solid:false.
const p = (propId: string, x: number, z: number, rot: number, seedId: string): Placement =>
  ({ propId, x, z, rot, seedId })

const GUILD_MEZZ_Y = 3.9 // the guild hall's mezzanine floor height
/** A placement elevated onto the guild mezzanine (second floor). */
const pm = (propId: string, x: number, z: number, rot: number, seedId: string): Placement =>
  ({ propId, x, z, rot, seedId, y: GUILD_MEZZ_Y })

/** Face a wall-standing prop toward the centre of its building. */
const faceCenter = (px: number, pz: number, cx: number, cz: number): number =>
  Math.abs(px - cx) >= Math.abs(pz - cz) ? (px > cx ? W : E) : (pz > cz ? N : S)

// v13: purge stale cached editor placements from existing saves — a stray
// stone-brick cube and a row of blank grey placeholder boxes lingered in the
// editing browser's localStorage as ORPHANED seeded defaults (their seedIds are
// no longer in WORLD_PLACEMENTS). On load, restorePlacements() drops every
// seedId-carrying placement whose id isn't a current default and re-seeds clean
// (player-placed objects + deletions are preserved). Neither object exists in the
// source geometry or in WORLD_PLACEMENTS, so this bump is the whole fix.
// v14: seed the READABLE test bookstand ('gd-bookstand') in the Guild hall,
// bound to the 'bookWorld' lore book (see registerBookStand below). The bump is
// what re-seeds existing saves so the new placement appears.
// v15: the mage-tower scribe corner now uses the FUNCTIONAL writingTable
// (scrollDesk station, 'mt-2-scribe') instead of the decorative writingDesk — the
// old 'mt-2-desk' seedId is dropped as an orphan on re-seed and the table added.
// v16: the hard-built `world.containers` (crates/barrels/wardrobes with random
// rollLoot) are gone; they ship as the CONTAINERS placements below (baked loot),
// so existing saves must re-seed to receive them.
// v22: the castle keep's 24 NOBLE STANDING TORCHES are no longer baked into the
// castle mesh/collider table — they ship as the CASTLE_TORCHES placements below
// ('castle-torch-1'…'castle-torch-24'), so existing saves must re-seed to
// receive the movable torches (the baked ones vanish with the new mesh). The
// jump 16→22 clears the committed editor override's version (21 in
// data/world-placements.json): WORLD_FURNISH_VERSION is max(base, override), so
// a base of 17 would have collapsed to the already-seen 21 and never re-seeded.
// v23: the guild kitchen HEARTH ('guild-stove', a `stove` cook prop) and the
// scribe's WRITING TABLE ('gd-scribe', a `writingTable` scrollDesk) are no
// longer hard-built in dreamisWorld.ts — they ship as movable GUILD placements
// so the player can rearrange them; existing saves must re-seed to receive them.
const WORLD_FURNISH_BASE_VERSION = 23

// ── The Anchor (tavern/inn), building at (12,13), door at x12/z17 ──────────────
const TAVERN: Placement[] = [
  // the bar along the back (north) wall, facing the entrance
  p('kitchenCounter', 10.0, 9.9, S, 'tv-bar1'),
  p('kitchenCounter', 13.4, 9.9, S, 'tv-bar2'),
  p('wineRack', 8.4, 9.8, S, 'tv-wine'),
  p('barrel', 11.7, 9.7, S, 'tv-keg1'),
  p('tapestry', 12.0, 9.4, S, 'tv-crest'), // a woven crest above the bar
  // the inn's beds along the west wall (headboards to the wall)
  p('bed', 8.8, 12.2, HALF, 'tv-bed1'),
  p('bed', 8.8, 14.8, HALF, 'tv-bed2'),
  // the kitchen side (east): a roast on the spit + a brewing keg
  p('spitRoast', 15.2, 12.9, S, 'tv-spit'),
  p('fatBarrel', 15.6, 14.9, S, 'tv-keg2'),
  // dining tables with stools in the middle of the floor
  p('plankTable', 12.0, 12.3, S, 'tv-t1'),
  p('stool', 11.0, 12.3, S, 'tv-s1a'),
  p('stool', 13.0, 12.3, S, 'tv-s1b'),
  p('stool', 12.0, 11.3, S, 'tv-s1c'),
  // this round table sat 0.32 m inside the spit-roast above — pulled west and
  // south into open floor, stools following it
  p('roundTable', 13.2, 14.4, S, 'tv-t2'),
  p('stool', 13.2, 13.3, S, 'tv-s2a'),
  p('stool', 14.2, 14.4, S, 'tv-s2b'),
  p('stool', 12.3, 14.4, S, 'tv-s2c'),
  // a standing brazier by the entrance for warmth + light
  p('cresset', 9.9, 15.9, S, 'tv-light1')
]

// ── Barracks (24,16): mess table + records shelf (bunks + stove stay built) ──
const BARRACKS: Placement[] = [
  p('nobleTable', 24, 15.5, S, 'bk-table'),
  p('chair', 22.4, 15.5, E, 'bk-ch1'),
  p('chair', 25.6, 15.5, W, 'bk-ch2'),
  p('bookshelf', 18.7, 16.5, faceCenter(18.7, 16.5, 24, 16), 'bk-shelf')
]

// ── Trader (-24,16): work table + wares shelf (bed + stove stay built) ──
const TRADER: Placement[] = [
  p('plankTable', -24, 14.4, S, 'tr-table'),
  p('chair', -25.4, 14.4, E, 'tr-ch1'),
  p('chair', -22.6, 14.4, W, 'tr-ch2'),
  p('bookshelf', -27.6, 15.5, faceCenter(-27.6, 15.5, -24, 16), 'tr-shelf'),
  p('barrel', -20.6, 14.0, S, 'tr-keg')
]

// ── Mayor's Manor (-15,-39): grand table + wall of books (bed + stove built) ──
const MAYOR: Placement[] = [
  p('nobleTable', -15, -39, S, 'my-table'),
  p('chair', -16.7, -39, E, 'my-ch1'),
  p('chair', -13.3, -39, W, 'my-ch2'),
  p('chair', -15, -37.6, S, 'my-ch3'),
  p('bookshelf', -19.6, -39, faceCenter(-19.6, -39, -15, -39), 'my-shelf'),
  p('urn', -19.6, -41.5, S, 'my-urn')
]

// ── Smithy (-22,0): workbench + weapon rack + stock (forge/anvil/grind built) ──
const SMITHY: Placement[] = [
  p('plankTable', -17.6, -1.9, S, 'sm-table'),
  p('weaponRack', -26.6, 1.4, faceCenter(-26.6, 1.4, -22, 0), 'sm-rack'),
  p('barrel', -19, 2.6, S, 'sm-barrel'),
  p('crate', -25, 2.6, S, 'sm-crate')
]

// ── Armoury (22,0): armour stands, weapon rack, fitting table ──
const ARMOURY: Placement[] = [
  p('armorRack', 18.5, -2, faceCenter(18.5, -2, 22, 0), 'ar-stand1'),
  p('armorRack', 19.8, -2, faceCenter(19.8, -2, 22, 0), 'ar-stand2'),
  p('weaponRack', 26.6, 0, faceCenter(26.6, 0, 22, 0), 'ar-rack'),
  p('plankTable', 24, -2, S, 'ar-table'),
  p('barrel', 18, 2, S, 'ar-barrel'),
  p('crate', 25, 2, S, 'ar-crate')
]

// ── Alchemist (-22,-11): potion shelves (alchemy bench stays built) ──
const ALCHEMIST: Placement[] = [
  p('shelfBig', -26.3, -11, faceCenter(-26.3, -11, -22, -11), 'al-shelf'),
  p('barrel', -25.5, -8.6, S, 'al-barrel')
]

// ── Courthouse (-24,-22): judge's bench, gavel table, spectator pews, banners ──
const COURT: Placement[] = [
  p('banquetTable', -24, -24.6, S, 'co-table'),
  p('chair', -24, -25.4, N, 'co-ch'),
  p('benchLong', -24, -20.4, S, 'co-pew1'),
  p('benchLong', -24, -19.2, S, 'co-pew2'),
  p('banner', -28.8, -23, S, 'co-ban1'),
  p('banner', -19.2, -23, S, 'co-ban2')
]

// ── Fine Goods (24,-22): display shelves, counter, wares ──
const FINEGOODS: Placement[] = [
  p('shelfBig', 19.2, -22, faceCenter(19.2, -22, 24, -22), 'fg-shelf'),
  p('plankTable', 24, -22, S, 'fg-table'),
  p('armorRack', 20, -24, faceCenter(20, -24, 24, -22), 'fg-stand'),
  p('crate', 20.5, -20, S, 'fg-crate1'),
  p('crate', 27, -24, S, 'fg-crate2')
]

// ── The two Estates: furnished noble lodgings (bed + wardrobe stay built) ──
const ESTATE_W: Placement[] = [
  p('nobleTable', -29.5, -31, S, 'ew-table'),
  p('chair', -28.4, -31, W, 'ew-ch'),
  p('bookshelf', -26.4, -30.5, faceCenter(-26.4, -30.5, -30, -32), 'ew-shelf')
]
const ESTATE_E: Placement[] = [
  p('nobleTable', 21.5, -33, S, 'ee-table'),
  p('chair', 20.4, -33, W, 'ee-ch'),
  p('bookshelf', 18.2, -31.6, faceCenter(18.2, -31.6, 22, -34), 'ee-shelf')
]

// (the Farmhouse furniture was removed with the farmstead — its site now sits
//  UNDER the extended rich plateau.)

// ── ADVENTURERS' GUILD HALL (14,-48): a grand two-storey hall. GROUND: a long
//    bar (the receptionist stands behind it), the quest board on the west wall,
//    a hearth, kegs, arms + a few ground tables. MEZZANINE (y=3.9): a whole
//    dining gallery of tables + stools where adventurers drink + find companions.
//    The hall shell + staircase are built in the world; everything here is movable. ──
const GUILD: Placement[] = [
  // — the long BAR along the back wall (receptionist stands behind it) —
  p('barCounter', 11.6, -55.6, S, 'gd-bar1'),
  p('barCounter', 15.4, -55.6, S, 'gd-bar2'),
  p('wineRack', 8.4, -56.6, S, 'gd-wine'),
  p('shelfBig', 19.5, -56.6, S, 'gd-backbar'),
  p('fatBarrel', 21.6, -56.4, S, 'gd-keg1'),
  p('barrel', 6.6, -56.4, S, 'gd-keg2'),
  p('tapestry', 5.6, -57.5, S, 'gd-ban1'),
  p('tapestry', 22.4, -57.5, S, 'gd-ban2'),
  // — the QUEST BOARD on the WEST wall, facing east into the hall —
  p('noticeBoard', 4.1, -45, E, 'gd-board'),
  // — the SW kitchen nook: a cooking hearth (movable now) + the scribe's desk —
  p('stove', 8.4, -40.9, S, 'guild-stove'), // firebox faces +z into the room; a `cauldron` cook station
  p('writingTable', 4.1, -53.3, E, 'gd-scribe'), // scrollDesk against the west wall, drawer facing east
  // — a grand HEARTH on the west wall, records shelf back-against the wall,
  //   and a fine noble table in the cosy west lounge; arms racks on the east —
  p('fireplace', 4.0, -51, E, 'gd-fire'),
  p('bookshelf', 3.9, -57, E, 'gd-records'), // back against the west wall
  p('nobleTable', 7.5, -53, S, 'gd-noble'),
  p('chair', 7.5, -51.9, N, 'gd-nc1'), p('chair', 7.5, -54.1, S, 'gd-nc2'),
  p('weaponRack', 24.2, -54, W, 'gd-rack'),
  p('armorRack', 24.2, -56.4, W, 'gd-armor'),
  // — mounted hunting trophies high on the hall walls (adventurers' spoils) —
  p('huntTrophy', 3.5, -48, E, 'gd-trophy1'), p('huntTrophy', 3.5, -54.5, E, 'gd-trophy2'),
  p('huntTrophy', 24.6, -45, W, 'gd-trophy3'), p('huntTrophy', 12, -57.7, S, 'gd-trophy4'),
  // — a few ground-floor drinking tables in the open hall —
  p('banquetTable', 9.5, -44, S, 'gd-gt1'),
  p('benchLong', 9.5, -45.4, S, 'gd-gb1a'), p('benchLong', 9.5, -42.6, S, 'gd-gb1b'),
  p('banquetTable', 16, -44, S, 'gd-gt2'),
  p('benchLong', 16, -45.4, S, 'gd-gb2a'), p('benchLong', 16, -42.6, S, 'gd-gb2b'),
  p('roundTable', 8, -49, S, 'gd-gt3'), p('stool', 6.9, -49, S, 'gd-gs3a'), p('stool', 9.1, -49, S, 'gd-gs3b'),
  // — a READABLE BOOKSTAND in the open hall (bound to the 'bookWorld' lore book
  //   below via `registerBookStand`). Faces +z (S) so an adventurer walking in
  //   from the south entrance steps up to the reading side. The ONLY functional
  //   bookstand in the world — every other lectern (the mage tower's) is decor. —
  p('lectern', 13, -47, S, 'gd-bookstand'),
  // — lighting for the big hall —
  p('cresset', 6.5, -47, S, 'gd-l1'), p('cresset', 21.5, -47, S, 'gd-l2'), p('cresset', 13, -40.5, S, 'gd-l3'),
  // ══ MEZZANINE dining gallery (second floor, y=3.9) — lots of tables + stools ══
  pm('roundTable', 6.5, -52.5, S, 'gm-t1'), pm('stool', 5.3, -52.5, S, 'gm-s1a'), pm('stool', 7.7, -52.5, S, 'gm-s1b'), pm('stool', 6.5, -53.7, S, 'gm-s1c'),
  pm('roundTable', 11.5, -52.5, S, 'gm-t2'), pm('stool', 10.3, -52.5, S, 'gm-s2a'), pm('stool', 12.7, -52.5, S, 'gm-s2b'), pm('stool', 11.5, -53.7, S, 'gm-s2c'),
  pm('roundTable', 16.5, -52.5, S, 'gm-t3'), pm('stool', 15.3, -52.5, S, 'gm-s3a'), pm('stool', 17.7, -52.5, S, 'gm-s3b'), pm('stool', 16.5, -53.7, S, 'gm-s3c'),
  pm('roundTable', 21.5, -52.5, S, 'gm-t4'), pm('stool', 20.3, -52.5, S, 'gm-s4a'), pm('stool', 22.5, -52.5, S, 'gm-s4b'), pm('stool', 21.5, -53.7, S, 'gm-s4c'),
  pm('plankTable', 9, -56, S, 'gm-t5'), pm('stool', 9, -55, S, 'gm-s5a'), pm('stool', 7.9, -56, S, 'gm-s5b'), pm('stool', 10.1, -56, S, 'gm-s5c'),
  // (the centre plank table is gone — it left a clear approach to the new
  //  guildmaster's-office archway in the north wall at x≈14)
  pm('plankTable', 19, -56, S, 'gm-t7'), pm('stool', 19, -55, S, 'gm-s7a'), pm('stool', 17.9, -56, S, 'gm-s7b'), pm('stool', 20.1, -56, S, 'gm-s7c'),
  // mezzanine kegs of ale + braziers for light
  pm('fatBarrel', 4.6, -57, S, 'gm-keg1'), pm('barrel', 23.4, -57, S, 'gm-keg2'),
  pm('cresset', 5, -53, S, 'gm-l1'), pm('cresset', 23, -53, S, 'gm-l2'),
  // tapestries flanking the office archway (clear of the doorway at x≈14)
  pm('tapestry', 7, -57.6, S, 'gm-ban'), pm('tapestry', 21, -57.6, S, 'gm-ban2')
]

// ── HUNTER'S LODGE (−13,−52): the town furrier + game-trader. Hide-curing
//    frames, pelts in crates, hunting bows on the wall and a wall of the
//    hunter's proudest mounted trophies. ──
const HUNTER: Placement[] = [
  p('plankTable', -13, -50, S, 'hl-counter'), // the trading counter
  p('leatherStand', -16.2, -54, S, 'hl-hide1'),
  p('leatherStand', -14.2, -54, S, 'hl-hide2'),
  p('crate', -17, -49.6, S, 'hl-crate1'), p('crate', -16.1, -49.4, E, 'hl-crate2'),
  p('barrel', -9.4, -54.6, S, 'hl-barrel'),
  p('weaponRack', -8.6, -51, W, 'hl-rack'), // hunting bows + spears
  p('shelfBig', -11.6, -55.4, S, 'hl-shelf'), // tanned leather + oils
  // mounted trophies — the hunter's proudest kills, on every wall
  p('huntTrophy', -17.6, -52, E, 'hl-trophy1'),
  p('huntTrophy', -14, -55.6, S, 'hl-trophy2'),
  p('huntTrophy', -8.5, -53.5, W, 'hl-trophy3'),
  p('cresset', -10.5, -49.4, S, 'hl-light')
]

// ── WROUGHT-IRON STREET LANTERNS along the central street (x=±3.4), formerly built
//    inline in dreamisWorld.ts. Now MOVABLE editor placements of the 'streetLantern'
//    prop. Same z-cadence as the old loop (z from ZS−4=22 down past ZN=−66 in steps
//    of 8) BUT every position that fell inside a building is OMITTED — chiefly the
//    x=+3.4 posts for z −42/−50/−58 that were buried in the Guild's west wall
//    (Guild footprint x[3,25], z[−58,−38]). The west line (x=−3.4) is fully clear. ──
const STREETLAMPS: Placement[] = [
  // west side of the street (x=−3.4) — all clear of building footprints
  p('streetLantern', -3.4, 22, S, 'lamp-w0'),
  p('streetLantern', -3.4, 14, S, 'lamp-w1'),
  p('streetLantern', -3.4, 6, S, 'lamp-w2'),
  p('streetLantern', -3.4, -2, S, 'lamp-w3'),
  p('streetLantern', -3.4, -10, S, 'lamp-w4'),
  p('streetLantern', -3.4, -18, S, 'lamp-w5'),
  p('streetLantern', -3.4, -26, S, 'lamp-w6'),
  p('streetLantern', -3.4, -34, S, 'lamp-w7'),
  p('streetLantern', -3.4, -42, S, 'lamp-w8'),
  p('streetLantern', -3.4, -50, S, 'lamp-w9'),
  p('streetLantern', -3.4, -58, S, 'lamp-w10'),
  // east side of the street (x=+3.4) — STOP at z −34; z −42/−50/−58 sit inside the Guild
  p('streetLantern', 3.4, 22, S, 'lamp-e0'),
  p('streetLantern', 3.4, 14, S, 'lamp-e1'),
  p('streetLantern', 3.4, 6, S, 'lamp-e2'),
  p('streetLantern', 3.4, -2, S, 'lamp-e3'),
  p('streetLantern', 3.4, -10, S, 'lamp-e4'),
  p('streetLantern', 3.4, -18, S, 'lamp-e5'),
  p('streetLantern', 3.4, -26, S, 'lamp-e6'),
  p('streetLantern', 3.4, -34, S, 'lamp-e7')
]

// ── STREET FURNITURE — market stalls, hand-carts + hanging shop signs, all
//    now movable/removable editor placements (were built into the world) ──
const STREET: Placement[] = [
  // Market stalls flanking the trading-district street. The +x column is only
  // free SOUTH of the Tavern: that building is `building(12, 13, 9, 8, …)`, i.e.
  // x[7.5,16.5]·z[9,17], and a stall's collider is 2.6 m wide — so a stall at
  // x=8 with 9 <= z <= 17 stands inside the tavern's west wall. `stall-5` did
  // exactly that (it sat between the two inn beds); it now sits at z=6, clear of
  // the building's south face. tests/game/placement-overlaps.test.ts pins this.
  p('marketStall', -8, 13, S, 'stall-0'), p('marketStall', -8, 19, S, 'stall-1'),
  p('marketStall', 8, 19, S, 'stall-2'), p('marketStall', 8, 22, S, 'stall-3'),
  p('marketStall', -8, 7, S, 'stall-4'), p('marketStall', 8, 6, S, 'stall-5'),
  // a couple of hand-carts for market bustle
  p('handCart', -4, 24, S, 'cart-0'), p('handCart', 5, 10, S, 'cart-1'),
  // carved hanging shop signs beside each shop door (all doors face +z)
  p('shopSign-trader', -22.1, 19.5, S, 'sign-trader'),
  p('shopSign-tavern', 13.9, 17, S, 'sign-tavern'),
  p('shopSign-smithy', -20.1, 4, S, 'sign-smithy'),
  p('shopSign-armoury', 23.9, 4, S, 'sign-armoury'),
  p('shopSign-alchemist', -20.1, -7.5, S, 'sign-alchemist'),
  p('shopSign-finegoods', 25.9, -18, S, 'sign-finegoods')
]

// ══ THE MAGE TOWER (−28,−57.5) — the mages' living quarters ═══════════════════
//
// The tower is a ROUND room, so its furniture is laid out in POLAR coordinates
// and every number below is DERIVED from `towerGeom()` — the same function the
// builder uses — rather than hand-typed x/z that would silently drift if the
// tower ever moved, changed radius or turned its door.
//
// The geometry that constrains a layout here (all from towerKit):
//
//   • each storey is a floor DISC of radius `rIn` = 3.35 around the central
//     column. Past that rim is the stairwell void and the spiral ramp — a prop
//     placed there is not "against a wall", it is HANGING IN MID-AIR.
//   • the column is solid to r ≈ 0.78 (its collider's corner), so the usable
//     floor is an annulus roughly 0.8 → 3.35.
//   • floors 2 and 3 carry a rim rail on the ring `rIn − 0.10` = 3.25, whose
//     inner face is at 3.18. Every prop's furthest mesh corner — for a body of
//     tangential half-width hw sitting at radius r with radial half-depth hd,
//     that is hypot(r + hd, hw) — is held under 3.12, so no shelf corner pokes
//     out through the banisters.
//   • the ground floor has no rail, so there the limit is the ramp's inner edge
//     `rIn` itself, and the same corner is held under 3.30.
//   • `exitAngleAt(y)` is where the spiral arrives at height y and the rim rail
//     is cut open. That arc is the storey's DOORWAY: it is left empty (±35°), or
//     the mages would be fenced out of their own rooms.
//   • the kit already stands a brazier opposite each exit at r = 2.35, and one
//     on the ground at `doorA + 0.6π`. Those spots are taken.
//
// `tp()` does the polar → world conversion, so each line below reads as "prop at
// bearing B°, radius R" and every one of the invariants above is checkable by eye.
//
// Bearings match the tower's own frame (the shell is laid out as (cos a, sin a)):
// 0° = +x, 90° = +z = the doorway, angles increase the way the spiral climbs.

const MT = towerGeom({ doorA: MAGE_TOWER.doorA })
const MT_F2 = MT.floorYs[0]! // 3 — the living floor
const MT_F3 = MT.floorYs[1]! // 6 — the study
const DEG = Math.PI / 180

/**
 * A placement inside the mage tower.
 *
 * `deg` is a compass bearing in the tower's frame, `rad` the distance from its
 * axis, `y` the floor's height. The prop is turned to face the room's centre:
 * a prop's front is +z and `rotation.y = θ` sends +z to (sin θ, cos θ), while
 * the inward direction at bearing `a` is (−cos a, −sin a) — which solves to
 * θ = 3π/2 − a. Pass `out` to face a prop the other way (a chair pulled up to a
 * desk that itself stands at the rim).
 */
const tp = (
  propId: string, deg: number, rad: number, y: number, seedId: string, out = false
): Placement => {
  const a = deg * DEG
  return {
    propId,
    x: MAGE_TOWER.x + Math.cos(a) * rad,
    z: MAGE_TOWER.z + Math.sin(a) * rad,
    rot: (Math.PI * 1.5 - a + (out ? Math.PI : 0)) % (Math.PI * 2),
    seedId,
    y
  }
}

// ── GROUND FLOOR (y=0): the working laboratory. Entered straight off the street
//    through the doorway at 90°, where the spiral also starts — so the 60°..120°
//    approach is kept clear, as is the kit's brazier at 198°. Ceiling = the
//    floor-2 disc at y=3, so the 2.1 m shelves have a metre of headroom. ──
const MAGE_TOWER_GROUND: Placement[] = [
  // the warding circle set into the flagstones, filling the open middle of the
  // room (r 0.85..3.25 — it laps the column without swallowing it)
  tp('runeCircle', 5, 2.05, 0, 'mt-g-rune'),
  tp('cresset', 47, 2.75, 0, 'mt-g-light1'),
  tp('cresset', 131, 2.75, 0, 'mt-g-light2'),
  // the reading side
  tp('lectern', 155, 2.4, 0, 'mt-g-lectern'),
  tp('bookPile', 179, 2.5, 0, 'mt-g-books'),
  // the distilling side: the bench and its glassware, wrapped round the rim
  tp('alchemyBench', 228, 2.7, 0, 'mt-g-bench'),
  tp('alembic', 258, 2.75, 0, 'mt-g-still'),
  tp('mortarPestle', 277, 2.7, 0, 'mt-g-mortar'),
  tp('potionShelf', 295, 2.95, 0, 'mt-g-potions'),
  tp('bookshelf', 318, 2.8, 0, 'mt-g-shelf')
]

// ── FLOOR 2 (y=3): the living quarters. The spiral arrives at 288.9°
//    (`exitAngleAt(3)`), so 254°..324° is the doorway and stays empty; the kit's
//    brazier holds 108.9° at r 2.35. Ceiling = the floor-3 disc at y=6. ──
const MAGE_TOWER_F2: Placement[] = [
  // the bed with its head to the rim, foot toward the middle of the room
  tp('bed', 341, 2.0, MT_F2, 'mt-2-bed'),
  tp('chest', 10, 2.66, MT_F2, 'mt-2-chest'),
  tp('wardrobe', 38, 2.64, MT_F2, 'mt-2-wardrobe'),
  tp('dresser', 64, 2.78, MT_F2, 'mt-2-dresser'),
  tp('candelabra', 88, 2.65, MT_F2, 'mt-2-light'),
  tp('bookshelf', 135, 2.75, MT_F2, 'mt-2-shelf1'),
  // the scribe's corner: the functional SCROLL-WRITING table (scrollDesk station)
  // at the rim — Haynold's floor, so [E] here writes scrolls — its chair pulled up
  // FACING it. (Was the decorative `writingDesk`; new seedId so the swap re-seeds.)
  tp('writingTable', 164, 2.75, MT_F2, 'mt-2-scribe'),
  // the chair is pulled up OFF the desk's radial approach (152° vs the desk's
  // 164°) so it doesn't sit on the interact line and steal [E] focus from the
  // scroll desk — you stand at the table to write.
  tp('chairSimple', 152, 1.85, MT_F2, 'mt-2-chair', true),
  tp('rug', 200, 1.9, MT_F2, 'mt-2-rug'),
  tp('bookshelf', 240, 2.75, MT_F2, 'mt-2-shelf2')
]

// ── FLOOR 3 (y=6): the study — where the mages actually work. The spiral
//    arrives at 127.9° (`exitAngleAt(6)`), so 93°..163° is the doorway and stays
//    empty; the kit's brazier holds 307.9°. Ceiling = the top deck at y=9.5, a
//    3.5 m storey — the only one tall enough for the 2.96 m standing banner. ──
const MAGE_TOWER_F3: Placement[] = [
  // the two showpieces the room is arranged around
  tp('orrery', 0, 2.2, MT_F3, 'mt-3-orrery'),
  tp('roundTable', 30, 2.3, MT_F3, 'mt-3-table'),
  tp('armchair', 55, 2.6, MT_F3, 'mt-3-armchair'),
  // the library wall, broken by the stair doorway
  tp('bookshelf', 78, 2.75, MT_F3, 'mt-3-shelf1'),
  tp('bookshelf', 178, 2.75, MT_F3, 'mt-3-shelf2'),
  tp('scrollRack', 202, 2.8, MT_F3, 'mt-3-scrolls'),
  tp('bookshelf', 226, 2.75, MT_F3, 'mt-3-shelf3'),
  // the guild's colours on a standing pole (the catalog's `tapestry` is a
  // WALL hanging and there is no wall at a floor disc's rim — it would hang in
  // the stairwell — so the tower flies the free-standing banner instead)
  tp('mageBanner', 252, 2.9, MT_F3, 'mt-3-banner'),
  tp('crystalBall', 272, 2.5, MT_F3, 'mt-3-orb'),
  tp('bookPile', 289, 2.55, MT_F3, 'mt-3-books'),
  tp('lectern', 334, 2.4, MT_F3, 'mt-3-lectern')
]

/** The tower's three furnished storeys. Exported so the layout invariants above
 *  (inside the disc · clear of the column · clear of the storey exit) can be
 *  asserted against `towerGeom()` in a test rather than trusted — a prop past
 *  the rim is not visibly wrong from the doorway, it is floating in the void. */
export const MAGE_TOWER_PLACEMENTS: Placement[] = [...MAGE_TOWER_GROUND, ...MAGE_TOWER_F2, ...MAGE_TOWER_F3]

/** The PRISTINE, hand-authored town furnishings — the source of truth before any
 *  in-editor "Save to code" override is merged on top. */
// Lootable CONTAINERS — formerly hard-built `world.containers` (crates rendered
// as iron-banded chests, storage barrels, estate wardrobes) with random
// per-id `rollLoot`. Converted to editor placements carrying that exact baked
// loot, so they open + deposit/withdraw + can be R-refilled like any placed
// container, and ship via "Save to code". Kinds mapped: crate→chest (they were
// drawn as chests), barrel→barrel, wardrobe→wardrobe.
const CONTAINERS: Placement[] = [
  { propId: 'wardrobe', x: -26.3, z: -33.5, rot: HALF, seedId: 'ct-wardrobe-0', loot: [{ id: 'itmi_torch', count: 1 }, { id: 'itfo_bread', count: 2 }] },
  { propId: 'wardrobe', x: 18.2, z: -34.5, rot: HALF, seedId: 'ct-wardrobe-1', loot: [{ id: 'itmu_arrow', count: 10 }, { id: 'itmu_bolt', count: 2 }] },
  { propId: 'chest', x: 20, z: 17, rot: S, seedId: 'ct-chest-2', loot: [{ id: 'itfo_apple', count: 1 }, { id: 'itmu_arrow', count: 8 }] },
  { propId: 'chest', x: 28, z: 17, rot: S, seedId: 'ct-chest-3', loot: [{ id: 'itfo_herb', count: 2 }, { id: 'itpo_potionHp', count: 1 }, { id: 'itfo_meat', count: 1 }] },
  { propId: 'chest', x: -22.9, z: 13.5, rot: S, seedId: 'ct-chest-4', loot: [{ id: 'itfo_apple', count: 1 }] },
  { propId: 'chest', x: -12.8, z: -41.6, rot: S, seedId: 'ct-chest-5', loot: [{ id: 'itmi_torch', count: 1 }, { id: 'itpo_potionHp', count: 1 }, { id: 'itfo_herb', count: 1 }] },
  { propId: 'chest', x: -30.6, z: -33, rot: S, seedId: 'ct-chest-6', loot: [{ id: 'itfo_apple', count: 2 }, { id: 'itpo_potionHp', count: 1 }] },
  { propId: 'chest', x: 22.6, z: -35, rot: S, seedId: 'ct-chest-7', loot: [{ id: 'itmi_torch', count: 1 }, { id: 'itfo_bread', count: 1 }] },
  // (ct-chest-8 stood in the Farmhouse, removed with the farmstead)
  { propId: 'barrel', x: 24, z: 17, rot: S, seedId: 'ct-barrel-9', loot: [{ id: 'itmi_torch', count: 1 }, { id: 'itmi_gold', count: 33 }, { id: 'itfo_apple', count: 1 }] },
  { propId: 'barrel', x: -18.5, z: -9, rot: S, seedId: 'ct-barrel-10', loot: [{ id: 'itfo_stew', count: 1 }] },
  { propId: 'barrel', x: -18.5, z: 1.5, rot: S, seedId: 'ct-barrel-11', loot: [{ id: 'itfo_apple', count: 1 }] },
  { propId: 'barrel', x: 21.5, z: 2.5, rot: S, seedId: 'ct-barrel-12', loot: [{ id: 'itfo_herb', count: 2 }] },
  // by the bar's west end (9.6/10.2 sat 0.46 m inside the tv-bar1 counter box)
  { propId: 'barrel', x: 9.0, z: 10.9, rot: S, seedId: 'ct-barrel-13', loot: [{ id: 'itpo_potionMana', count: 1 }, { id: 'itmu_arrow', count: 7 }, { id: 'itmi_torch', count: 1 }] },
  { propId: 'barrel', x: -28, z: -25, rot: S, seedId: 'ct-barrel-14' },
  { propId: 'barrel', x: 21.5, z: -24.5, rot: S, seedId: 'ct-barrel-15', loot: [{ id: 'itfo_herb', count: 1 }] }
]

// ── Castle keep: the NOBLE STANDING TORCHES (movable editor placements) ───────
// The castle prop itself is hard-anchored in dreamisWorld.ts ("the CASTLE
// anchor": CASTLE_X 81, deck PLAT_Y 6, CASTLE_Z −48, rotated −π/2 so the gate
// faces west). The torch spots are authored in the prop's LOCAL frame
// (KEEP_TORCHES in g2props/rich.ts — dais pair, dais-step ends, both aisles,
// door flanks, stair hall, landings, family floors) and castleTorchSpots()
// runs them through the same rotation the castle mesh gets. If the anchor in
// dreamisWorld.ts ever moves, update these four constants to match and every
// torch follows. `y` is the ABSOLUTE floor height (deck 6 + local floor), so
// upper-storey torches keep their storey.
const CASTLE_X = 81, CASTLE_Y = 6, CASTLE_Z = -48, CASTLE_ROT = -Math.PI / 2
const CASTLE_TORCHES: Placement[] = castleTorchSpots(CASTLE_X, CASTLE_Y, CASTLE_Z, CASTLE_ROT)
  .map((s, i) => ({ propId: 'nobleTorch', x: s.x, z: s.z, rot: CASTLE_ROT, seedId: `castle-torch-${i + 1}`, y: s.y }))

export const WORLD_PLACEMENTS_BASE: Placement[] = [
  ...TAVERN, ...BARRACKS, ...TRADER, ...MAYOR, ...SMITHY, ...ARMOURY,
  ...ALCHEMIST, ...COURT, ...FINEGOODS, ...ESTATE_W, ...ESTATE_E, ...GUILD, ...HUNTER,
  ...MAGE_TOWER_PLACEMENTS, ...STREETLAMPS, ...STREET, ...CONTAINERS, ...CASTLE_TORCHES
]

// Register the pristine base so the editor's save-to-code diffs against SOURCE
// (idempotent) rather than the already-merged defaults. Runs at import time,
// before WorldScene mounts and calls registerSceneDefaults.
setSceneBase('world', WORLD_PLACEMENTS_BASE)

// Designate the Guild-hall lectern as a READABLE bookstand bound to the world-lore
// book. Runs at import time, before restorePlacements() spawns the placement, so
// the placement wires up as functional. To add another readable bookstand: place
// a `lectern` with a stable seedId, add a BookDef (books.ts) + its title/page i18n
// keys, then registerBookStand(seedId, bookId) here.
registerBookStand('gd-bookstand', 'bookWorld')

/** The town editor's on-disk override (from `data/world-placements.json` via the
 *  `virtual:world-placements` module). Empty until "Save to code" is used. */
const WORLD_OVERRIDE =
  (worldOverrides as Record<string, EditorPlacementOverride | undefined>).world ?? null

/** The town scene's seed version — bumped past the hand-authored base whenever an
 *  editor override raises it, so existing saves re-seed and pick up the change. */
export const WORLD_FURNISH_VERSION = Math.max(WORLD_FURNISH_BASE_VERSION, WORLD_OVERRIDE?.version ?? 0)

/** Everything the town scene seeds — base defaults with any committed editor
 *  override merged in — passed to registerSceneDefaults('world'). */
export const WORLD_PLACEMENTS: Placement[] = applyPlacementOverride(WORLD_PLACEMENTS_BASE, WORLD_OVERRIDE)

/** Committed LevelEditor contents for HARD-BUILT town containers (crates/barrels/
 *  chests in `world.containers`), keyed by container id. Applied by WorldScene
 *  over each container's random `rollLoot`. Empty until "Save to code" is used. */
export const WORLD_CONTAINER_LOOT: Record<string, InvEntry[]> = WORLD_OVERRIDE?.containerLoot ?? {}
