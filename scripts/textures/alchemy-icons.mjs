/**
 * VERA'S NEW BREWS — the four new bottle FAMILIES of the alchemy expansion.
 * 16*S cutouts, `wrap: false`, all `authored4x`.
 *
 * Each family gets its own SILHOUETTE so the tier reads off the shape alone
 * (the mutual-distinguishability rule): a family is told apart from the next
 * by outline, and inside a family only the liquid colour changes:
 *
 *  • EXTRACT — a slim graduated vial with a side bulb (lab glass, not a field
 *    flask): the "concentrated essence" tier. Red / blue.
 *  • BIG     — a wide-bellied field flask with a strap band and a heavy cork:
 *    the "turns a lost fight" tier. Red / blue.
 *  • BOOST   — an angular cut-glass flask, wax-sealed: the battle draughts.
 *    Orange (attack, blade glyph) / purple (defense, shield glyph).
 *  • STAT    — the ornate stoppered decanter with a gold collar and a star
 *    glint: the permanent boosters. Gold STR / light-green DEX / blue MANA /
 *    dark-red HP.
 *
 * Same construction grammar as the monolith's `flaskIcon` (cork, neck, body,
 * meniscus, glint, `outline()`), so they sit naturally beside the existing
 * potions in the inventory grid while reading as four NEW kinds of thing.
 */
import { Img, hex, shade } from '../lib/spritegen.mjs'

const GLASS = hex('#aab4c4')
const GLINT = hex('#e8f0ff')
const CORK = hex('#b8a888')
const WAX_A = hex('#c86018') // attack seal
const WAX_D = hex('#7040a8') // defense seal
const GOLD = hex('#e0b040')
const GOLD_D = hex('#8a6410')

/** EXTRACT: slim vial, flat shoulders, a small round side-bulb at the hip and
 *  three graduation ticks — laboratory glass. */
const extractIcon = (liquid, liquidD) => (S) => {
  const img = new Img(16 * S, 16 * S)
  // cork + collar
  img.rect(7 * S, 1 * S, 2 * S, 2 * S, CORK)
  if (S >= 2) img.rect(7 * S, 1 * S, 2 * S, 1, shade(CORK, 1.2))
  img.rect(6.5 * S, 3 * S, 3 * S, 1 * S, GLASS)
  // slim body
  img.rect(6 * S, 4 * S, 4 * S, 10 * S, GLASS)
  img.rect(6.5 * S, 6 * S, 3 * S, 7.5 * S, liquid)
  img.rect(7 * S, 9 * S, 2 * S, 4.5 * S, liquidD)
  // side bulb at the hip (the extractor's retort)
  img.ellipse(11.2 * S, 11 * S, 1.8 * S, 1.8 * S, GLASS)
  img.ellipse(11.2 * S, 11.3 * S, 1.1 * S, 1.1 * S, liquid)
  // glass shine
  img.set(6 * S, 5 * S, GLINT)
  if (S >= 2) {
    img.rect(6 * S, 5 * S, 1, 2 * S, GLINT) // long vial highlight
    for (let x = 6.5 * S; x <= 9 * S; x++) img.set(Math.round(x), 6 * S, shade(liquid, 1.25)) // meniscus
    // graduation ticks — the "measured" look
    for (const ty of [7.5, 9.5, 11.5]) img.rect(9 * S, ty * S, 1 * S, 1, shade(GLASS, 0.75))
  }
  if (S >= 4) {
    img.set(Math.round(11.7 * S), Math.round(10.4 * S), GLINT) // bulb catch-light
    img.rect(7 * S, 13 * S, 2 * S, 1, shade(liquidD, 0.8)) // sediment line
  }
  img.outline()
  return img
}

/** BIG: the wide field flask — broad belly, short neck, heavy cork, a leather
 *  strap band across the equator. Unmistakably the LARGE one in the bag. */
const bigIcon = (liquid, liquidD) => (S) => {
  const img = new Img(16 * S, 16 * S)
  img.rect(6.5 * S, 0.5 * S, 3 * S, 2 * S, CORK)
  if (S >= 2) img.rect(6.5 * S, 0.5 * S, 3 * S, 1, shade(CORK, 1.2))
  img.rect(6 * S, 2.5 * S, 4 * S, 1.5 * S, GLASS)
  // broad belly
  img.ellipse(8 * S, 9.5 * S, 5.6 * S, 5.4 * S, GLASS)
  img.ellipse(8 * S, 10 * S, 4.6 * S, 4.3 * S, liquid)
  img.ellipse(8 * S, 11 * S, 3.2 * S, 2.8 * S, liquidD)
  // leather strap band across the equator
  img.rect(2.6 * S, 8.6 * S, 10.8 * S, 1.2 * S, hex('#6a4a26'))
  if (S >= 2) img.rect(2.6 * S, 8.6 * S, 10.8 * S, 1, hex('#8a6436'))
  // shine
  img.set(4.6 * S, 6.6 * S, GLINT)
  if (S >= 2) {
    img.set(Math.round(4.6 * S) + 1, Math.round(6.6 * S) + 1, GLINT)
    for (let x = 4.5 * S; x <= 11.5 * S; x++) img.set(Math.round(x), Math.round(6.9 * S), shade(liquid, 1.25))
  }
  if (S >= 4) {
    // stitches on the strap + a second small catch-light
    for (let x = 3.2; x <= 12.6; x += 1.6) img.set(Math.round(x * S), Math.round(9.2 * S), hex('#4a3418'))
    img.set(Math.round(5.4 * S), Math.round(12.4 * S), shade(liquidD, 0.75))
  }
  img.outline()
  return img
}

/** BOOST: an angular cut-glass flask (diamond profile) with a wax seal and a
 *  battle glyph floating in the liquid — the drink-before-the-fight bottle. */
const boostIcon = (liquid, liquidD, wax, glyph) => (S) => {
  const img = new Img(16 * S, 16 * S)
  // wax-sealed stopper
  img.rect(7 * S, 1 * S, 2 * S, 1.5 * S, wax)
  img.ellipse(8 * S, 2.8 * S, 1.8 * S, 0.9 * S, wax)
  img.rect(6.8 * S, 3.4 * S, 2.4 * S, 1.2 * S, GLASS)
  // diamond body: widening then tapering back — drawn as stacked rows
  const midY = 9.6, topY = 4.6, botY = 14.6, maxHw = 4.6
  for (let y = topY; y <= botY; y += 0.5) {
    const t = y < midY ? (y - topY) / (midY - topY) : 1 - (y - midY) / (botY - midY)
    const hw = (0.9 + (maxHw - 0.9) * t) * S
    img.rect(8 * S - hw, y * S, hw * 2, 0.6 * S, GLASS)
    if (y > topY + 1.2) {
      const lw = Math.max(0, hw - 0.9 * S)
      img.rect(8 * S - lw, y * S, lw * 2, 0.6 * S, y > midY + 1.6 ? liquidD : liquid)
    }
  }
  // facet shine down the left edge
  img.set(Math.round(5.4 * S), Math.round(8.4 * S), GLINT)
  if (S >= 2) {
    for (let x = 6 * S; x <= 10 * S; x++) img.set(Math.round(x), Math.round(6.2 * S), shade(liquid, 1.3)) // meniscus
    // the glyph, centred in the belly
    if (glyph === 'blade') {
      img.rect(7.8 * S, 8 * S, 0.5 * S, 3.6 * S, shade(liquid, 1.5))
      img.rect(7 * S, 8.8 * S, 2.1 * S, 0.5 * S, shade(liquid, 1.5)) // crossguard
    } else {
      img.rect(7 * S, 8.4 * S, 2.1 * S, 2 * S, shade(liquid, 1.5))
      img.rect(7.4 * S, 10.4 * S, 1.3 * S, 0.9 * S, shade(liquid, 1.5)) // shield taper
    }
  }
  if (S >= 4) {
    img.set(Math.round(5.9 * S), Math.round(9 * S), GLINT) // second facet light
    img.set(Math.round(8 * S), Math.round(2.4 * S), shade(wax, 1.3)) // seal stamp
  }
  img.outline()
  return img
}

/** STAT: the ornate permanent-boost decanter — faceted stopper, gold collar,
 *  fluted shoulders and a star glint in the liquid. The prestige bottle. */
const statIcon = (liquid, liquidD) => (S) => {
  const img = new Img(16 * S, 16 * S)
  // faceted glass stopper
  img.ellipse(8 * S, 1.6 * S, 1.4 * S, 1.3 * S, GLASS)
  img.set(Math.round(7.4 * S), Math.round(1.1 * S), GLINT)
  // gold collar
  img.rect(6.8 * S, 3 * S, 2.4 * S, 1.4 * S, GOLD)
  if (S >= 2) img.rect(6.8 * S, 3 * S, 2.4 * S, 1, shade(GOLD, 1.25))
  // fluted shoulders into a tall belly
  img.ellipse(8 * S, 6 * S, 2.6 * S, 1.8 * S, GLASS)
  img.ellipse(8 * S, 10.4 * S, 4.4 * S, 4.6 * S, GLASS)
  img.ellipse(8 * S, 10.8 * S, 3.5 * S, 3.7 * S, liquid)
  img.ellipse(8 * S, 11.8 * S, 2.3 * S, 2.3 * S, liquidD)
  // gold foot ring
  img.rect(5.4 * S, 14.4 * S, 5.2 * S, 0.9 * S, GOLD_D)
  // star glint in the liquid — the "permanent" tell
  img.set(8 * S, 9.6 * S, GLINT)
  if (S >= 2) {
    img.rect(8 * S - 1, 9.6 * S, 3, 1, GLINT)
    img.rect(8 * S, 9.6 * S - 1, 1, 3, GLINT)
    for (let x = 5.5 * S; x <= 10.5 * S; x++) img.set(Math.round(x), Math.round(7.6 * S), shade(liquid, 1.25))
    img.set(Math.round(5.2 * S), Math.round(8.8 * S), GLINT) // glass catch-light
  }
  if (S >= 4) {
    // engraved flutes on the shoulder + star sparkle tips
    for (const fx of [6.6, 8, 9.4]) img.rect(fx * S, 5.2 * S, 1, 1.4 * S, shade(GLASS, 0.78))
    img.set(Math.round(8 * S) + 2, Math.round(9.6 * S) + 2, shade(GLINT, 0.85))
    img.set(Math.round(8 * S) - 2, Math.round(9.6 * S) - 2, shade(GLINT, 0.85))
  }
  img.outline()
  return img
}

export const textures = [
  // EXTRACT tier — red health, blue mana
  { name: 'item-potion-extract-hp', wrap: false, authored4x: true, draw: extractIcon(hex('#c03030'), hex('#8a1a1a')) },
  { name: 'item-potion-extract-mana', wrap: false, authored4x: true, draw: extractIcon(hex('#3050c8'), hex('#1e3488')) },
  // BIG tier — red health, blue mana
  { name: 'item-potion-big-hp', wrap: false, authored4x: true, draw: bigIcon(hex('#c03030'), hex('#8a1a1a')) },
  { name: 'item-potion-big-mana', wrap: false, authored4x: true, draw: bigIcon(hex('#3050c8'), hex('#1e3488')) },
  // BOOST draughts — orangish attack (blade), purpleish defense (shield)
  { name: 'item-potion-boost-attack', wrap: false, authored4x: true, draw: boostIcon(hex('#e07818'), hex('#8a4008'), WAX_A, 'blade') },
  { name: 'item-potion-boost-defense', wrap: false, authored4x: true, draw: boostIcon(hex('#8858c8'), hex('#4a2a78'), WAX_D, 'shield') },
  // STAT decanters — goldish STR, light-green DEX, blue MANA, dark-red HP
  { name: 'item-potion-stat-str', wrap: false, authored4x: true, draw: statIcon(hex('#e0b040'), hex('#8a6410')) },
  { name: 'item-potion-stat-dex', wrap: false, authored4x: true, draw: statIcon(hex('#7ad06a'), hex('#3a8a34')) },
  { name: 'item-potion-stat-mana', wrap: false, authored4x: true, draw: statIcon(hex('#3a78d8'), hex('#1e3488')) },
  { name: 'item-potion-stat-hp', wrap: false, authored4x: true, draw: statIcon(hex('#a02028'), hex('#5a0e12')) }
]
