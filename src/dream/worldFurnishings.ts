import type { Placement } from '@/game/systems/levelEditor'

/**
 * Town interiors ship pre-furnished with real catalog props, seeded as
 * LEVEL-EDITOR placements so the player can pick them up, move or delete them
 * in editor mode (code word "cmonc"). Everything is `solid: false` so furniture
 * never blocks a doorway or shoves the townsfolk off their dining/sleeping/work
 * spots — the same non-colliding treatment the tavern always used.
 *
 * FUNCTIONAL fixtures stay built in the world (they carry game logic the editor
 * can't yet re-wire): openable beds, lootable chests/wardrobes, craft stations
 * (forge/anvil/grindstone/alchemy bench) and cooking stoves. Only the DECOR
 * furniture around them (tables, seating, shelves, racks, barrels, crates,
 * banners) is seeded here as movable placements.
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

export const WORLD_FURNISH_VERSION = 10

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
  p('roundTable', 14.2, 13.6, S, 'tv-t2'),
  p('stool', 14.2, 12.5, S, 'tv-s2a'),
  p('stool', 15.2, 13.6, S, 'tv-s2b'),
  p('stool', 13.3, 13.6, S, 'tv-s2c'),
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

// ── Farmhouse (east farmland, at (72,-6)): work table + shelf + storage ──
const FARMHOUSE: Placement[] = [
  p('plankTable', 74, -6.4, S, 'fh-table'),
  p('chair', 72.8, -6.4, E, 'fh-ch1'),
  p('chair', 75.2, -6.4, W, 'fh-ch2'),
  p('bookshelf', 67.6, -6.5, faceCenter(67.6, -6.5, 72, -6), 'fh-shelf'),
  p('barrel', 69, -9, S, 'fh-barrel'),
  p('crate', 70.6, -9, S, 'fh-crate')
]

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
  // market stalls flanking the trading-district street
  p('marketStall', -8, 13, S, 'stall-0'), p('marketStall', -8, 19, S, 'stall-1'),
  p('marketStall', 8, 19, S, 'stall-2'), p('marketStall', 8, 22, S, 'stall-3'),
  p('marketStall', -8, 7, S, 'stall-4'), p('marketStall', 8, 13, S, 'stall-5'),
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

/** Everything the town scene seeds — passed to registerSceneDefaults('world'). */
export const WORLD_PLACEMENTS: Placement[] = [
  ...TAVERN, ...BARRACKS, ...TRADER, ...MAYOR, ...SMITHY, ...ARMOURY,
  ...ALCHEMIST, ...COURT, ...FINEGOODS, ...ESTATE_W, ...ESTATE_E, ...FARMHOUSE, ...GUILD, ...HUNTER,
  ...STREETLAMPS, ...STREET
]
