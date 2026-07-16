/**
 * ALCHEMY PLANT SPRITES — the world cutouts the player walks up to and picks.
 *
 * These are `crossSprite` forage art, siblings of `herb-plant` /
 * `mushroom-red` / `berry-bush` (generate-dream-assets.mjs), so they share that
 * family's language exactly: a 16*S × 18*S canvas, a squashed ground shadow at
 * the foot, tapered leaves fanning from a single base point, a flower/berry
 * cluster carrying the colour, and the signature dark `outline()`. Anything that
 * drifts from that reads as a prop rather than something you can pick.
 *
 * The three-tier lines (heal 1→3, mana 1→3) are separated by SILHOUETTE, not
 * hue: leaf count, plant height and cluster size all step up together, so a
 * player reads the value off the shape at range and walks to the good one. Two
 * plants that differ only in tint would be a tooltip mechanic, not a world one.
 *
 * Health is the crimson line (matching `item-potion-hp`), mana the blue one
 * (matching `item-potion-mana`) — the game already spent two icons teaching that
 * red = HP and blue = mana, so the plants inherit it for free.
 */
import { Img, hex, mulberry32 } from '../lib/spritegen.mjs'

const SHADOW = hex('#3a2c1c')
const CONTOUR = [18, 30, 16, 255]

/**
 * A tapered leaf from the plant's base to (tx,ty) — `herb-plant`'s exact
 * construction: walk the line, shrinking the brush so the tip comes to a point.
 */
const leafTo = (img, S, cx, base, tx, ty, c, wide = 1.5) => {
  const steps = 14
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const x = cx + (tx - cx) * t
    const y = base + (ty - base) * t
    const w = wide * (1 - t) + 0.3
    img.ellipse(x * S, y * S, w * S, w * S, c)
  }
}

/**
 * One tier of a two-colour herb. `tier` (1..3) drives height, leaf count and
 * cluster size together — the whole point of the family.
 */
const herbTier = (seed, tier, leafD, leafL, bloom, bloomL) => (S) => {
  const rnd = mulberry32(seed)
  const img = new Img(16 * S, 18 * S)
  const cx = 8, base = 15
  const top = [9.5, 6.5, 3.2][tier - 1] // taller each tier
  const spread = [3.4, 5.2, 6.4][tier - 1]

  img.ellipse(8 * S, 16.4 * S, (3.2 + tier * 0.7) * S, 1 * S, SHADOW) // ground shadow

  // back leaves (dark), then front leaves (lit) over them — depth in two passes
  const pairs = [2, 3, 4][tier - 1]
  for (let i = 0; i < pairs; i++) {
    const t = pairs === 1 ? 0.5 : i / (pairs - 1)
    const ty = base - (base - top - 1) * (0.45 + 0.55 * t)
    const tx = cx - spread * (0.5 + 0.5 * t)
    leafTo(img, S, cx, base, tx, ty, leafD, 1.4)
    leafTo(img, S, cx, base, 16 - tx, ty, leafD, 1.4)
  }
  for (let i = 0; i < pairs; i++) {
    const t = pairs === 1 ? 0.5 : i / (pairs - 1)
    const ty = base - (base - top) * (0.5 + 0.5 * t)
    const tx = cx - spread * 0.72 * (0.5 + 0.5 * t)
    leafTo(img, S, cx, base, tx, ty, leafL, 1.2)
    leafTo(img, S, cx, base, 16 - tx, ty, leafL, 1.2)
  }

  // the bloom cluster — the colour that names the plant, and it grows per tier
  const blooms = [[[8, top + 0.6]],
    [[8, top + 0.4], [6.6, top + 1.4], [9.4, top + 1.4]],
    [[8, top], [6.4, top + 1.1], [9.6, top + 1.1], [7.2, top + 2.3], [8.8, top + 2.3]]][tier - 1]
  const r = [1.05, 1.2, 1.35][tier - 1]
  for (const [bx, by] of blooms) img.ellipse(bx * S, by * S, r * S, r * S, bloom)
  // one lit facet per bloom so the cluster doesn't read as a flat blob
  for (const [bx, by] of blooms) img.ellipse((bx - r * 0.35) * S, (by - r * 0.35) * S, r * 0.4 * S, r * 0.4 * S, bloomL)

  if (S >= 2) {
    // authored detail: a stem seam + a few leaf speckles, texel-sized so higher
    // LODs resolve more plant rather than a smoother blur
    for (let y = top + 2; y < base; y += 1) img.set(Math.round(cx * S), Math.round(y * S), leafD)
    img.speckle(rnd, leafD, 0.05, 2 * S, top * S, 14 * S, base * S)
  }
  if (S >= 4) {
    for (const [bx, by] of blooms) img.set(Math.round((bx + r * 0.4) * S), Math.round((by + r * 0.4) * S), bloom)
  }
  img.outline(CONTOUR)
  return img
}

/** Snapperkraut: a low, wiry sprinter's herb — sharp blades, no soft bloom. */
const drawSwift = (S) => {
  const rnd = mulberry32(7311)
  const img = new Img(16 * S, 18 * S)
  const cx = 8, base = 15
  const blade = hex('#4a9a3a'), bladeL = hex('#7ad24a'), tipC = hex('#e8e04a')
  img.ellipse(8 * S, 16.4 * S, 3.6 * S, 1 * S, SHADOW)
  // narrow blades raked to one side — reads as motion, which is the whole idea
  const tips = [[2.0, 8.0], [3.6, 4.6], [6.0, 3.0], [9.2, 3.4], [12.0, 5.6], [13.6, 9.0]]
  for (const [tx, ty] of tips) leafTo(img, S, cx, base, tx, ty, blade, 1.0)
  for (const [tx, ty] of tips) leafTo(img, S, cx, base, cx + (tx - cx) * 0.82, base + (ty - base) * 0.82, bladeL, 0.6)
  for (const [tx, ty] of tips) img.ellipse(tx * S, ty * S, 0.7 * S, 0.7 * S, tipC) // yellow tips
  if (S >= 2) img.speckle(rnd, blade, 0.04, 2 * S, 3 * S, 14 * S, base * S)
  img.outline(CONTOUR)
  return img
}

/** King's Sorrel: the deep-floor gate on every permanent elixir. Tallest of the
 *  set, crowned in gold, unmistakable in a dark cave — it has to be findable. */
const drawSorrel = (S) => {
  const rnd = mulberry32(7312)
  const img = new Img(16 * S, 20 * S) // taller canvas: this one stands above the rest
  const cx = 8, base = 17
  const leafD = hex('#2f5a34'), leafL = hex('#46804a')
  const gold = hex('#e8b23a'), goldL = hex('#fff0b0'), goldD = hex('#a87818')
  img.ellipse(8 * S, 18.4 * S, 4.2 * S, 1.1 * S, SHADOW)
  // a broad low skirt of leaves
  for (const [tx, ty] of [[1.6, 12.0], [14.4, 12.0], [3.0, 9.0], [13.0, 9.0]]) leafTo(img, S, cx, base, tx, ty, leafD, 1.7)
  for (const [tx, ty] of [[3.2, 11.0], [12.8, 11.0], [4.6, 8.6], [11.4, 8.6]]) leafTo(img, S, cx, base, tx, ty, leafL, 1.3)
  // a single upright stalk to the crown
  for (let y = 6; y <= base; y++) img.ellipse(cx * S, y * S, 0.7 * S, 0.7 * S, leafD)
  for (let y = 6; y <= base; y++) img.set(Math.round((cx - 0.4) * S), Math.round(y * S), leafL)
  // the crown: a ring of gold points, the read at range
  const crown = [[8, 2.6], [5.8, 3.8], [10.2, 3.8], [6.6, 5.6], [9.4, 5.6], [8, 4.6]]
  for (const [bx, by] of crown) img.ellipse(bx * S, by * S, 1.3 * S, 1.3 * S, goldD)
  for (const [bx, by] of crown) img.ellipse(bx * S, by * S, 0.9 * S, 0.9 * S, gold)
  for (const [bx, by] of crown) img.set(Math.round((bx - 0.4) * S), Math.round((by - 0.4) * S), goldL)
  if (S >= 2) {
    img.speckle(rnd, leafD, 0.05, 2 * S, 8 * S, 14 * S, base * S)
    img.ellipse(8 * S, 4.2 * S, 0.5 * S, 0.5 * S, goldL) // a glint at the crown's heart
  }
  if (S >= 4) for (const [bx, by] of crown) img.set(Math.round((bx + 0.5) * S), Math.round((by + 0.5) * S), goldD)
  img.outline(CONTOUR)
  return img
}

// crimson = health (item-potion-hp's register), blue = mana (item-potion-mana's)
const HEAL = [hex('#c03030'), hex('#e0655c')]
const MANA = [hex('#3050c8'), hex('#7a9cf0')]
const LEAF_D = hex('#3d7a3c'), LEAF_L = hex('#4f9a4a')
const LEAF_D2 = hex('#2f6a4c'), LEAF_L2 = hex('#3f8a68') // mana line: cooler foliage

export const textures = [
  { name: 'plant-heal-1', wrap: false, authored4x: true, draw: herbTier(7301, 1, LEAF_D, LEAF_L, HEAL[0], HEAL[1]) },
  { name: 'plant-heal-2', wrap: false, authored4x: true, draw: herbTier(7302, 2, LEAF_D, LEAF_L, HEAL[0], HEAL[1]) },
  { name: 'plant-heal-3', wrap: false, authored4x: true, draw: herbTier(7303, 3, LEAF_D, LEAF_L, HEAL[0], HEAL[1]) },
  { name: 'plant-mana-1', wrap: false, authored4x: true, draw: herbTier(7304, 1, LEAF_D2, LEAF_L2, MANA[0], MANA[1]) },
  { name: 'plant-mana-2', wrap: false, authored4x: true, draw: herbTier(7305, 2, LEAF_D2, LEAF_L2, MANA[0], MANA[1]) },
  { name: 'plant-mana-3', wrap: false, authored4x: true, draw: herbTier(7306, 3, LEAF_D2, LEAF_L2, MANA[0], MANA[1]) },
  { name: 'plant-swift', wrap: false, authored4x: true, draw: drawSwift },
  { name: 'plant-sorrel', wrap: false, authored4x: true, draw: drawSorrel }
]
