/**
 * SPELL SCROLL ITEM ICONS — one per spell, so a readied/held scroll is
 * identifiable (which spell) AND clearly a SCROLL, not a rune. A scroll is a
 * cream PARCHMENT sheet with rolled top/bottom ends; the SAME glowing glyph the
 * spell's rune carries (the "orange part" of the fire rune, the pale ice spike,
 * the yellow bolt, …) is inked onto the sheet — so rune vs scroll reads at a
 * glance (stone slab vs parchment) while the glyph names the spell.
 *
 * Cutouts (`wrap = false`, `authored4x`): S-gated detail — writing lines + roll
 * shading at S>=2, parchment fibre grain at S>=4.
 */
import { Img, hex, shade, mulberry32 } from '../lib/spritegen.mjs'
import {
  stroke, disc, halo, c,
  glyphFireball, glyphIceLance, glyphZap, glyphThunderbolt,
  glyphHealLight, glyphHeal, glyphWolfPaw, glyphGolemHead
} from './rune-icons.mjs'

const PARCH = hex('#d8c69a')
const PARCH_HI = hex('#efe3c0')
const PARCH_LO = hex('#b39a66')
const ROLL = hex('#b8965c')
const ROLL_HI = hex('#d2b074')
const ROLL_LO = hex('#8f7440')

/** A rolled parchment sheet: cream body, darker cylindrical rolls top + bottom,
 *  faint ruled writing lines. `seed` keeps each scroll's fibre grain unique. */
const parchment = (S, seed) => {
  const rnd = mulberry32(seed)
  const img = new Img(16 * S, 16 * S)
  // the sheet
  img.rect(3 * S, 3 * S, 10 * S, 10 * S, PARCH)
  img.rect(3 * S, 3 * S, 10 * S, 1, PARCH_HI) // top-of-sheet catch light
  img.rect(3 * S, 12 * S + S - 1, 10 * S, 1, PARCH_LO)
  // rolled ends (a small cylinder above + below the writing field)
  img.rect(2 * S, 2 * S, 12 * S, 2 * S, ROLL)
  img.rect(2 * S, 2 * S, 12 * S, Math.max(1, Math.round(S * 0.6)), ROLL_HI)
  img.rect(2 * S, 3 * S + S - 1, 12 * S, 1, ROLL_LO)
  img.rect(2 * S, 12 * S, 12 * S, 2 * S, ROLL)
  img.rect(2 * S, 12 * S, 12 * S, Math.max(1, Math.round(S * 0.6)), ROLL_HI)
  img.rect(2 * S, 13 * S + S - 1, 12 * S, 1, ROLL_LO)
  if (S >= 2) {
    // side edges of the sheet, and two faint ruled lines behind the glyph
    img.rect(3 * S, 3 * S, 1, 10 * S, PARCH_HI)
    img.rect(12 * S + S - 1, 3 * S, 1, 10 * S, PARCH_LO)
    img.rect(4 * S, 5.5 * S, 8 * S, 1, shade(PARCH, 0.86))
    img.rect(4 * S, 10.5 * S, 8 * S, 1, shade(PARCH, 0.86))
  }
  if (S >= 4) {
    for (let i = 0; i < 90; i++) {
      const x = 3 * S + Math.floor(rnd() * 10 * S)
      const y = 3 * S + Math.floor(rnd() * 10 * S)
      img.set(x, y, shade(PARCH, rnd() < 0.5 ? 0.94 : 1.05))
    }
  }
  return img
}

// ── extra glyphs the base/tier spells need (the fire-bolt/ice-bolt/… families
//    whose runes live in the legacy monolith) — kept simple + on-palette ──
const glyphFlame = (img, S) => {
  const [glow, hi, ha] = c.fire
  disc(img, S, 8, 9.4, 2.2, glow, hi) // molten base
  stroke(img, S, [[8, 7.4], [8.6, 4.6], [7.6, 3.0]], 1.1, glow) // licking tip
  if (S >= 4) disc(img, S, 7.6, 8.8, 0.7, hi, hi)
  halo(img, S, [[8, 2.6], [10.6, 9.4], [5.4, 9.4]], ha)
}
const glyphStorm = (pal) => (img, S) => {
  const [glow, hi, ha] = pal
  disc(img, S, 8, 8, 1.3, glow, hi) // eye of the storm
  stroke(img, S, [[8, 3.2], [6.6, 5.6], [8, 6.7]], 0.8, glow) // three lashing bolts
  stroke(img, S, [[12.6, 8.4], [10.2, 9], [9.3, 8]], 0.8, glow)
  stroke(img, S, [[8, 12.8], [9.4, 10.4], [8, 9.3]], 0.8, glow)
  if (S >= 2) disc(img, S, 8, 8, 0.6, hi, hi)
  halo(img, S, [[8, 2.6], [13.2, 8], [8, 13.4]], ha)
}
const glyphIceShard = (img, S) => {
  const [glow, hi, ha] = c.lance
  stroke(img, S, [[8, 12.2], [8, 3.8]], 1.3, glow) // upright shard
  stroke(img, S, [[8, 6], [8, 3.8]], 0.5, hi) // bright tip
  if (S >= 2) { stroke(img, S, [[8, 8.4], [6.6, 7]], 0.6, glow); stroke(img, S, [[8, 9], [9.4, 7.6]], 0.6, glow) }
  halo(img, S, [[8, 3], [8, 12.8], [6.2, 7]], ha)
}
const glyphIceCube = (img, S) => {
  const [glow, hi, ha] = c.lance
  // a frosted diamond (gem/cube read) — width swells to the middle row
  for (let y = -3.2; y <= 3.2; y += 1 / S) {
    const w = (3.2 - Math.abs(y)) * 1.15
    for (let x = -w; x <= w; x += 1 / S) img.set((8 + x) * S, (8 + y) * S, shade(glow, 1.02 - Math.abs(y) / 4.2))
  }
  stroke(img, S, [[8, 4.9], [5.1, 8]], 0.5, hi) // top-left facet highlight
  halo(img, S, [[8, 4.4], [11.7, 8], [8, 11.6], [4.3, 8]], ha)
}
const glyphShield = (img, S) => {
  const glow = hex('#cdd6e0'), hi = hex('#ffffff'), ha = hex('#6a7484')
  // a heater shield: full-width shoulders tapering to a point
  for (let y = 0; y <= 8; y += 1 / S) {
    const t = y / 8
    const w = (1 - t * t * 0.85) * 3.1
    for (let x = -w; x <= w; x += 1 / S) img.set((8 + x) * S, (4 + y) * S, shade(glow, 1.05 - t * 0.4))
  }
  img.rect(7.6 * S, 4.5 * S, Math.max(1, Math.round(0.8 * S)), 6 * S, hi) // vertical boss line
  img.rect(5.2 * S, 6.2 * S, 5.6 * S, Math.max(1, Math.round(0.8 * S)), hi) // cross-bar
  halo(img, S, [[8, 3.4], [11.6, 5], [8, 12.8], [4.4, 5]], ha)
}

const scrollIcon = (seed, glyph) => (S) => {
  const img = parchment(S, seed)
  glyph(img, S)
  img.outline()
  return img
}

// scroll icon per spell → reuses the spell's rune glyph where one exists, else a
// family glyph. Names are `item-scroll-<spellId lowercased>` (see items.ts).
const glyphStormFire = glyphStorm(c.fire)
const glyphStormZap = glyphStorm(c.zap)
export const textures = [
  { name: 'item-scroll-firebolt', wrap: false, authored4x: true, draw: scrollIcon(8401, glyphFlame) },
  { name: 'item-scroll-fireball', wrap: false, authored4x: true, draw: scrollIcon(8402, glyphFireball) },
  { name: 'item-scroll-pyrokinesis', wrap: false, authored4x: true, draw: scrollIcon(8403, glyphFlame) },
  { name: 'item-scroll-firestorm', wrap: false, authored4x: true, draw: scrollIcon(8404, glyphStormFire) },
  { name: 'item-scroll-firerain', wrap: false, authored4x: true, draw: scrollIcon(8405, glyphStormFire) },
  { name: 'item-scroll-icebolt', wrap: false, authored4x: true, draw: scrollIcon(8406, glyphIceShard) },
  { name: 'item-scroll-icelance', wrap: false, authored4x: true, draw: scrollIcon(8407, glyphIceLance) },
  { name: 'item-scroll-icecube', wrap: false, authored4x: true, draw: scrollIcon(8408, glyphIceCube) },
  { name: 'item-scroll-icewave', wrap: false, authored4x: true, draw: scrollIcon(8409, glyphIceShard) },
  { name: 'item-scroll-zap', wrap: false, authored4x: true, draw: scrollIcon(8410, glyphZap) },
  { name: 'item-scroll-thunderbolt', wrap: false, authored4x: true, draw: scrollIcon(8411, glyphThunderbolt) },
  { name: 'item-scroll-thunderstorm', wrap: false, authored4x: true, draw: scrollIcon(8412, glyphStormZap) },
  { name: 'item-scroll-heallight', wrap: false, authored4x: true, draw: scrollIcon(8413, glyphHealLight) },
  { name: 'item-scroll-heal', wrap: false, authored4x: true, draw: scrollIcon(8414, glyphHeal) },
  { name: 'item-scroll-summonwolf', wrap: false, authored4x: true, draw: scrollIcon(8415, glyphWolfPaw) },
  { name: 'item-scroll-summonguardian', wrap: false, authored4x: true, draw: scrollIcon(8416, glyphShield) },
  { name: 'item-scroll-summongolem', wrap: false, authored4x: true, draw: scrollIcon(8417, glyphGolemHead) },
  { name: 'item-scroll-summonicegolem', wrap: false, authored4x: true, draw: scrollIcon(8418, glyphGolemHead) }
]
