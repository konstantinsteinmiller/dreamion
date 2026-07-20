/**
 * ALCHEMY ITEM ICONS — the inventory twins of `plant-sprites.mjs`, plus the
 * three new permanent elixirs.
 *
 * 16*S cutouts, `wrap: false`. An icon is NOT a shrunken world sprite: at 16px
 * a whole plant becomes a green smudge, so each icon is the PICKED thing — a
 * cut sprig held sideways, bloom end leading — which is both legible and honest
 * about what is in the bag. Tier still reads off the silhouette (sprig length +
 * bloom count), matching the world sprite it came from.
 *
 * The elixirs reuse the monolith's `flaskIcon` construction verbatim (cork,
 * neck, round belly, meniscus, glass glint) because they sit directly beside
 * `item-potion-hp` / `item-potion-mana` / `item-elixir-str` in the same grid —
 * a differently-built flask would read as a different KIND of thing.
 */
import { Img, hex, shade, mulberry32 } from '../lib/spritegen.mjs'

const CONTOUR = [18, 14, 12, 255]

/** A picked sprig: a stem from the lower-left to the upper-right, leaves along
 *  it, blooms at the head. `tier` (1..3) drives length and bloom count. */
const sprig = (seed, tier, leafD, leafL, bloom, bloomL) => (S) => {
  const rnd = mulberry32(seed)
  const img = new Img(16 * S, 16 * S)
  // stem: cut end bottom-left, head top-right
  const x0 = 3.0, y0 = 13.5
  const x1 = [8.5, 9.5, 10.5][tier - 1]
  const y1 = [7.0, 5.5, 4.5][tier - 1]
  const stemSteps = 18
  const at = (t) => [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t]
  for (let i = 0; i <= stemSteps; i++) {
    const [x, y] = at(i / stemSteps)
    img.ellipse(x * S, y * S, 0.75 * S, 0.75 * S, leafD)
  }
  for (let i = 0; i <= stemSteps; i++) {
    const [x, y] = at(i / stemSteps)
    img.set(Math.round((x - 0.35) * S), Math.round(y * S), leafL) // lit side of the stem
  }
  // leaves: pairs fanning off the stem, more of them the higher the tier
  const pairs = [1, 2, 3][tier - 1]
  for (let i = 0; i < pairs; i++) {
    const t = 0.32 + 0.26 * i
    const [sx, sy] = at(t)
    for (const dir of [-1, 1]) {
      const lx = sx + dir * (2.4 + 0.4 * i), ly = sy + 1.2
      for (let k = 0; k <= 8; k++) {
        const u = k / 8
        const w = 1.25 * (1 - u) + 0.3
        img.ellipse((sx + (lx - sx) * u) * S, (sy + (ly - sy) * u) * S, w * S, w * S, k > 4 ? leafD : leafL)
      }
    }
  }
  // the bloom head — the colour cue, sized by tier
  const heads = [[[0, 0]],
    [[0, 0], [-1.5, 0.9], [1.4, 0.9]],
    [[0, 0], [-1.7, 0.8], [1.6, 0.8], [-0.9, 2.1], [1.0, 2.1]]][tier - 1]
  const r = [1.5, 1.35, 1.3][tier - 1]
  for (const [dx, dy] of heads) img.ellipse((x1 + dx) * S, (y1 + dy) * S, r * S, r * S, bloom)
  for (const [dx, dy] of heads) img.ellipse((x1 + dx - r * 0.35) * S, (y1 + dy - r * 0.35) * S, r * 0.42 * S, r * 0.42 * S, bloomL)
  if (S >= 2) img.speckle(rnd, leafD, 0.04, 2 * S, 4 * S, 14 * S, 14 * S)
  if (S >= 4) for (const [dx, dy] of heads) img.set(Math.round((x1 + dx + r * 0.45) * S), Math.round((y1 + dy + r * 0.45) * S), shade(bloom, 0.75))
  img.outline(CONTOUR)
  return img
}

/** Snapperkraut sprig: wiry blades, yellow tips, no bloom. */
const drawSwiftIcon = (S) => {
  const img = new Img(16 * S, 16 * S)
  const blade = hex('#4a9a3a'), bladeL = hex('#7ad24a'), tipC = hex('#e8e04a')
  const bx = 3.5, by = 13.0
  const tips = [[7.5, 3.0], [10.0, 4.4], [12.2, 7.0], [11.4, 10.4], [6.0, 6.4]]
  for (const [tx, ty] of tips) {
    for (let k = 0; k <= 12; k++) {
      const u = k / 12
      const w = 1.0 * (1 - u) + 0.28
      img.ellipse((bx + (tx - bx) * u) * S, (by + (ty - by) * u) * S, w * S, w * S, k > 6 ? blade : bladeL)
    }
  }
  for (const [tx, ty] of tips) img.ellipse(tx * S, ty * S, 0.8 * S, 0.8 * S, tipC)
  if (S >= 2) for (const [tx, ty] of tips) img.set(Math.round((tx - 0.4) * S), Math.round((ty - 0.4) * S), hex('#fff8b0'))
  img.outline(CONTOUR)
  return img
}

/** King's Sorrel: a crowned head on a cut stalk — gold, and clearly the rare one. */
const drawSorrelIcon = (S) => {
  const img = new Img(16 * S, 16 * S)
  const leafD = hex('#2f5a34'), leafL = hex('#46804a')
  const gold = hex('#e8b23a'), goldL = hex('#fff0b0'), goldD = hex('#a87818')
  for (let y = 5; y <= 14; y++) img.ellipse(7.5 * S, y * S, 0.8 * S, 0.8 * S, leafD)
  for (let y = 5; y <= 14; y++) img.set(Math.round(7.1 * S), Math.round(y * S), leafL)
  for (const dir of [-1, 1]) {
    for (let k = 0; k <= 8; k++) {
      const u = k / 8, w = 1.3 * (1 - u) + 0.3
      img.ellipse((7.5 + dir * 3.4 * u) * S, (11.5 + 1.4 * u) * S, w * S, w * S, k > 4 ? leafD : leafL)
    }
  }
  const crown = [[7.5, 3.2], [5.3, 4.6], [9.7, 4.6], [6.2, 6.4], [8.8, 6.4], [7.5, 5.2]]
  for (const [cx, cy] of crown) img.ellipse(cx * S, cy * S, 1.6 * S, 1.6 * S, goldD)
  for (const [cx, cy] of crown) img.ellipse(cx * S, cy * S, 1.1 * S, 1.1 * S, gold)
  for (const [cx, cy] of crown) img.set(Math.round((cx - 0.5) * S), Math.round((cy - 0.5) * S), goldL)
  if (S >= 2) img.ellipse(7.5 * S, 4.8 * S, 0.6 * S, 0.6 * S, goldL)
  if (S >= 4) for (const [cx, cy] of crown) img.set(Math.round((cx + 0.6) * S), Math.round((cy + 0.6) * S), goldD)
  img.outline(CONTOUR)
  return img
}

/**
 * `flaskIcon` from generate-dream-assets.mjs, reproduced so the new elixirs are
 * built the same way as the potions they sit beside. `tall` = an elixir bottle
 * (they are the prestigious ones); `marker` adds the swirl that says "not a
 * plain potion".
 */
const flaskIcon = (liquid, liquidD, tall, marker) => (S) => {
  const img = new Img(16 * S, 16 * S)
  const creamD = hex('#b8a888')
  const topY = (tall ? 1 : 2) * S
  img.rect(7 * S, topY, 2 * S, 2 * S, creamD)
  if (S >= 2) img.rect(7 * S, topY, 2 * S, 1, shade(creamD, 1.2)) // cork top
  img.rect(6 * S, topY + 2 * S, 4 * S, 2 * S, hex('#aab4c4'))
  const cy = 10 * S
  const r = (tall ? 4.4 : 4) * S
  img.ellipse(8 * S, cy, r, r, hex('#aab4c4'))
  img.ellipse(8 * S, cy + 0.5 * S, r - S, r - 1.2 * S, liquid)
  img.ellipse(8 * S, cy + 1.4 * S, r - 2 * S, r - 2.2 * S, liquidD)
  img.set(6 * S, cy - 2 * S, hex('#e8f0ff'))
  if (S >= 2) {
    img.set(6 * S + 1, cy - 2 * S + 1, hex('#e8f0ff'))
    for (let x = 6 * S; x <= 10 * S; x++) img.set(x, cy - r + 2.2 * S, shade(liquid, 1.25)) // meniscus
    if (marker) { img.set(8 * S, cy + S, shade(liquid, 1.4)); img.set(9 * S, cy, shade(liquid, 1.3)) }
  }
  if (S >= 4) { img.set(Math.round(7 * S), Math.round(cy + 2.4 * S), shade(liquidD, 0.8)) } // sediment
  img.outline()
  return img
}

const HEAL = [hex('#c03030'), hex('#e0655c')]
const MANA = [hex('#3050c8'), hex('#7a9cf0')]
const LEAF_D = hex('#3d7a3c'), LEAF_L = hex('#4f9a4a')
const LEAF_D2 = hex('#2f6a4c'), LEAF_L2 = hex('#3f8a68')

export const textures = [
  { name: 'item-heal-plant', wrap: false, authored4x: true, draw: sprig(7401, 1, LEAF_D, LEAF_L, HEAL[0], HEAL[1]) },
  { name: 'item-heal-herb', wrap: false, authored4x: true, draw: sprig(7402, 2, LEAF_D, LEAF_L, HEAL[0], HEAL[1]) },
  { name: 'item-heal-root', wrap: false, authored4x: true, draw: sprig(7403, 3, LEAF_D, LEAF_L, HEAL[0], HEAL[1]) },
  { name: 'item-mana-nettle', wrap: false, authored4x: true, draw: sprig(7404, 1, LEAF_D2, LEAF_L2, MANA[0], MANA[1]) },
  { name: 'item-mana-herb', wrap: false, authored4x: true, draw: sprig(7405, 2, LEAF_D2, LEAF_L2, MANA[0], MANA[1]) },
  { name: 'item-mana-root', wrap: false, authored4x: true, draw: sprig(7406, 3, LEAF_D2, LEAF_L2, MANA[0], MANA[1]) },
  { name: 'item-swift-leaf', wrap: false, authored4x: true, draw: drawSwiftIcon },
  { name: 'item-kings-sorrel', wrap: false, authored4x: true, draw: drawSorrelIcon },
  // the elixirs: DEX green, HP deep red, MANA deep blue — each distinct from the
  // plain potions (taller bottle + swirl) and from elixir-str's violet
  { name: 'item-elixir-dex', wrap: false, authored4x: true, draw: flaskIcon(hex('#3a9a5a'), hex('#1e6838'), true, true) },
  { name: 'item-elixir-hp', wrap: false, authored4x: true, draw: flaskIcon(hex('#d04040'), hex('#8a1a1a'), true, true) },
  { name: 'item-elixir-mana', wrap: false, authored4x: true, draw: flaskIcon(hex('#3a78d8'), hex('#1e3488'), true, true) },
  // Vera's TWO apprentice-only master elixirs. Built as tall marked flasks like
  // the others so they read as the same KIND of thing, but with signature hues:
  //  • arcane-well = luminous cyan/teal (a deeper, brighter mana than elixir-mana)
  //  • mastery     = warrior amber/gold (weapon skill, not a school of magic)
  { name: 'item-elixir-arcane', wrap: false, authored4x: true, draw: flaskIcon(hex('#2fc8c0'), hex('#146a78'), true, true) },
  { name: 'item-elixir-mastery', wrap: false, authored4x: true, draw: flaskIcon(hex('#e0a028'), hex('#8a5810'), true, true) }
]
