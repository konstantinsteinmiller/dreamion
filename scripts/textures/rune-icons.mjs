/**
 * RUNE ITEM ICONS — the rune-magic expansion's stone tablets (16*S cutouts).
 * Contract ids: `item-rune-fireball`, `item-rune-icelance`, `item-rune-zap`,
 * `item-rune-thunderbolt`, `item-rune-heallight`, `item-rune-heal`,
 * `item-rune-summonwolf`, `item-rune-summonicegolem`, `item-rune-blank`.
 *
 * Same family read as the legacy `item-rune-fire/ice/storm` (a chiselled grey
 * stone slab with a glowing engraving), but each spell gets a DISTINCT glyph +
 * glow colour so no two runes are confusable in the inventory grid:
 * fireball = orb, ice lance = pale spike, zap = zigzag, thunderbolt = double
 * bolt, heal light = sun, heal = cross, wolf = paw, golem = blocky head,
 * blank = an uncarved recess (no glyph — it is the raw craft material).
 *
 * Cutouts: `wrap = false`; every icon is `authored4x` with S-gated detail
 * (bevels/chips at S>=2, stone grain + glyph bloom at S>=4).
 */
import { Img, hex, shade, mulberry32 } from '../lib/spritegen.mjs'

const STONE = hex('#5a5e68')

/** The shared slab: lit top, shadowed bottom, S>=2 side bevels + edge chips,
 *  S>=4 mineral grain. `seed` keeps each rune's chips/grain unique but stable. */
export const tablet = (S, seed) => {
  const rnd = mulberry32(seed)
  const img = new Img(16 * S, 16 * S)
  img.rect(2 * S, 2 * S, 12 * S, 12 * S, STONE)
  img.rect(2 * S, 2 * S, 12 * S, S, shade(STONE, 1.25))
  img.rect(2 * S, 13 * S, 12 * S, S, shade(STONE, 0.7))
  if (S >= 2) {
    img.rect(2 * S, 2 * S, 1, 12 * S, shade(STONE, 1.15))
    img.rect(13 * S + S - 1, 2 * S, 1, 12 * S, shade(STONE, 0.75))
    // chipped corners/edges — a quarried slab, not a machined tile
    for (let i = 0; i < 5; i++) {
      const onTop = rnd() < 0.5
      const x = (3 + Math.floor(rnd() * 10)) * S
      const y = onTop ? 2 * S : 13 * S + S - 1
      img.set(x, y, shade(STONE, onTop ? 0.85 : 0.6))
    }
  }
  if (S >= 4) {
    // mineral grain — single-texel flecks so the 4x genuinely resolves more
    for (let i = 0; i < 140; i++) {
      const x = 2 * S + Math.floor(rnd() * 12 * S)
      const y = 2 * S + Math.floor(rnd() * 12 * S)
      img.set(x, y, shade(STONE, rnd() < 0.5 ? 0.9 : 1.1))
    }
  }
  return img
}

/** Thick polyline in glyph colour (round caps, width in 16-grid units). */
export const stroke = (img, S, pts, w, c) => {
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i]
    const [x1, y1] = pts[i + 1]
    const steps = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) * S * 2))
    const r = Math.max(S >= 2 ? 1 : 0.5, (w * S) / 2)
    for (let s = 0; s <= steps; s++) {
      const t = s / steps
      const x = (x0 + (x1 - x0) * t) * S
      const y = (y0 + (y1 - y0) * t) * S
      for (let dy = Math.ceil(-r); dy <= r; dy++) {
        for (let dx = Math.ceil(-r); dx <= r; dx++) {
          if (dx * dx + dy * dy <= r * r) img.set(x + dx, y + dy, c)
        }
      }
    }
  }
}

/** Radially-shaded glowing disc. */
export const disc = (img, S, cx, cy, r, glow, hi) => {
  const R = Math.max(1, r * S)
  for (let dy = -R; dy <= R; dy++) {
    for (let dx = -R; dx <= R; dx++) {
      const d2 = dx * dx + dy * dy
      if (d2 > R * R) continue
      const edge = d2 / (R * R)
      img.set(cx * S + dx, cy * S + dy, shade(glow, 1.05 - edge * 0.35))
    }
  }
  img.set(cx * S - R * 0.4, cy * S - R * 0.4, hi)
}

/** S>=2 bloom: a sparse ring of halo texels around the glyph's bounding pts. */
export const halo = (img, S, pts, c) => {
  if (S < 2) return
  for (const [x, y] of pts) img.set(x * S, y * S, c)
}

export const runeIcon = (seed, glyph) => (S) => {
  const img = tablet(S, seed)
  glyph(img, S)
  img.outline()
  return img
}

// palette per spell — glow / highlight / dim halo
export const c = {
  fire: [hex('#ff8a2c'), hex('#ffd28a'), hex('#9a5c28')],
  lance: [hex('#d8f2ff'), hex('#ffffff'), hex('#6a9cc0')],
  zap: [hex('#ffe84a'), hex('#fff8c0'), hex('#a08a18')],
  thunder: [hex('#e6d8ff'), hex('#ffffff'), hex('#7a68b0')],
  sun: [hex('#ffe6a0'), hex('#fff8dc'), hex('#a08040')],
  cross: [hex('#fff2c8'), hex('#ffffff'), hex('#b09858')],
  wolf: [hex('#9ad0ff'), hex('#e0f2ff'), hex('#4a70a0')],
  golem: [hex('#9fd8ff'), hex('#e8ffff'), hex('#4a80a8')]
}

// ── fireball: a heavy molten ORB with a trailing flick ─────────────────────
export const glyphFireball = (img, S) => {
  const [glow, hi, ha] = c.fire
  disc(img, S, 8, 7.6, 2.6, glow, hi)
  stroke(img, S, [[6.4, 9.6], [5.2, 11.2]], 0.9, glow) // the comet tail
  halo(img, S, [[8, 4.2], [11.2, 7.6], [4.8, 7.2], [4.4, 11.8]], ha)
  if (S >= 4) disc(img, S, 7.3, 6.9, 0.7, hi, hi) // hot core catch-light
}

// ── ice lance: a long pale SPIKE with side barbs ───────────────────────────
export const glyphIceLance = (img, S) => {
  const [glow, hi, ha] = c.lance
  stroke(img, S, [[4.6, 11.4], [11.4, 4.6]], 1.2, glow)
  stroke(img, S, [[9.9, 6.1], [11.4, 4.6]], 0.5, hi) // tapered bright tip
  if (S >= 2) {
    stroke(img, S, [[7, 9], [6.2, 7.4]], 0.6, glow) // barbs
    stroke(img, S, [[8.2, 7.8], [9, 9.4]], 0.6, glow)
  }
  halo(img, S, [[4, 12], [12, 4], [6.4, 6.6], [9.6, 9.6]], ha)
}

// ── zap: the single ZIGZAG bolt ────────────────────────────────────────────
export const glyphZap = (img, S) => {
  const [glow, hi, ha] = c.zap
  stroke(img, S, [[9.6, 3.4], [7.2, 7.2], [9, 7.2], [6.2, 11.8]], 1.0, glow)
  if (S >= 2) stroke(img, S, [[9.6, 3.4], [7.6, 6.6]], 0.4, hi)
  halo(img, S, [[10.4, 4], [6.4, 8], [9.6, 8.2], [5.6, 11]], ha)
}

// ── thunderbolt: the DOUBLE bolt ───────────────────────────────────────────
export const glyphThunderbolt = (img, S) => {
  const [glow, hi, ha] = c.thunder
  stroke(img, S, [[7.4, 3.2], [5.6, 6.6], [7.2, 6.6], [5.2, 10.4]], 0.9, glow)
  stroke(img, S, [[10.8, 4.4], [9, 7.8], [10.6, 7.8], [8.6, 11.8]], 0.9, glow)
  if (S >= 2) {
    stroke(img, S, [[7.4, 3.2], [6, 6]], 0.4, hi)
    stroke(img, S, [[10.8, 4.4], [9.4, 7.2]], 0.4, hi)
  }
  halo(img, S, [[6.4, 4.4], [4.6, 9.4], [11.6, 5.6], [9.6, 10.8]], ha)
}

// ── heal light: a small SUN — core disc + eight rays ───────────────────────
export const glyphHealLight = (img, S) => {
  const [glow, hi, ha] = c.sun
  disc(img, S, 8, 8, 1.6, glow, hi)
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2
    const dx = Math.cos(a)
    const dy = Math.sin(a)
    stroke(img, S, [[8 + dx * 2.3, 8 + dy * 2.3], [8 + dx * 3.6, 8 + dy * 3.6]], 0.5, glow)
  }
  halo(img, S, [[8, 3.4], [12.6, 8], [8, 12.6], [3.4, 8]], ha)
}

// ── heal: the big CROSS ────────────────────────────────────────────────────
export const glyphHeal = (img, S) => {
  const [glow, hi, ha] = c.cross
  img.rect(7 * S, 4 * S, 2 * S, 8 * S, glow)
  img.rect(5 * S, 7 * S, 6 * S, 2 * S, glow)
  img.rect(7 * S, 4 * S, 2 * S, Math.max(1, Math.round(S * 0.5)), hi) // lit top
  if (S >= 2) img.rect(5 * S, 7 * S, 1, 2 * S, hi) // lit left arm edge
  halo(img, S, [[6.4, 4.4], [9.6, 4.4], [4.4, 6.4], [11.6, 9.6], [6.4, 11.6], [9.6, 11.6]], ha)
}

// ── summon wolf: the PAW print — pad + four toes ───────────────────────────
export const glyphWolfPaw = (img, S) => {
  const [glow, hi, ha] = c.wolf
  // main pad — a squashed disc
  const R = 2.1 * S
  for (let dy = -R; dy <= R; dy++) {
    for (let dx = -R; dx <= R; dx++) {
      const d2 = dx * dx + (dy * 1.35) * (dy * 1.35)
      if (d2 > R * R) continue
      img.set(8 * S + dx, 9.6 * S + dy, shade(glow, 1.02 - (d2 / (R * R)) * 0.3))
    }
  }
  disc(img, S, 5.4, 6.8, 0.8, glow, hi)
  disc(img, S, 7.2, 5.8, 0.8, glow, hi)
  disc(img, S, 8.9, 5.8, 0.8, glow, hi)
  disc(img, S, 10.6, 6.8, 0.8, glow, hi)
  halo(img, S, [[4.2, 5.6], [8, 4.4], [11.8, 5.6], [8, 12.2]], ha)
}

// ── summon ice golem: the blocky HEAD with lit eyes ────────────────────────
export const glyphGolemHead = (img, S) => {
  const [glow, hi, ha] = c.golem
  const dim = shade(glow, 0.55)
  img.rect(5 * S, 4 * S, 6 * S, 6 * S, dim) // skull block
  img.rect(6 * S, 10 * S, 4 * S, 2 * S, shade(glow, 0.45)) // jaw slab
  img.rect(5 * S, 4 * S, 6 * S, Math.max(1, Math.round(S * 0.6)), glow) // crown edge
  img.rect(5 * S, 4 * S, Math.max(1, Math.round(S * 0.6)), 6 * S, shade(glow, 0.8))
  // the eyes — the only HOT texels, so they read as lit from within
  img.rect(6 * S, 6 * S, S, S, hi)
  img.rect(9 * S, 6 * S, S, S, hi)
  if (S >= 2) {
    img.rect(6 * S, 8.5 * S, 4 * S, 1, shade(glow, 0.35)) // brow/cheek crack
    halo(img, S, [[4.2, 5], [11.8, 5], [4.6, 9.4], [11.4, 9.4]], ha)
  }
  if (S >= 4) {
    img.set(6 * S + S, 6 * S, glow) // eye bloom
    img.set(9 * S + S, 6 * S, glow)
  }
}

// ── blank: NO glyph — an uncarved, slightly recessed face ──────────────────
const glyphBlank = (img, S) => {
  // a shallow chiselled recess awaiting an engraving
  for (let y = 5 * S; y < 11 * S; y++) {
    for (let x = 5 * S; x < 11 * S; x++) {
      img.set(x, y, shade(STONE, 0.9))
    }
  }
  img.rect(5 * S, 5 * S, 6 * S, 1, shade(STONE, 0.72)) // recess top shadow
  img.rect(5 * S, 11 * S - 1, 6 * S, 1, shade(STONE, 1.12)) // lit bottom lip
  if (S >= 2) {
    img.rect(5 * S, 5 * S, 1, 6 * S, shade(STONE, 0.78))
    img.rect(11 * S - 1, 5 * S, 1, 6 * S, shade(STONE, 1.08))
  }
}

export const textures = [
  { name: 'item-rune-fireball', wrap: false, authored4x: true, draw: runeIcon(7301, glyphFireball) },
  { name: 'item-rune-icelance', wrap: false, authored4x: true, draw: runeIcon(7302, glyphIceLance) },
  { name: 'item-rune-zap', wrap: false, authored4x: true, draw: runeIcon(7303, glyphZap) },
  { name: 'item-rune-thunderbolt', wrap: false, authored4x: true, draw: runeIcon(7304, glyphThunderbolt) },
  { name: 'item-rune-heallight', wrap: false, authored4x: true, draw: runeIcon(7305, glyphHealLight) },
  { name: 'item-rune-heal', wrap: false, authored4x: true, draw: runeIcon(7306, glyphHeal) },
  { name: 'item-rune-summonwolf', wrap: false, authored4x: true, draw: runeIcon(7307, glyphWolfPaw) },
  { name: 'item-rune-summonicegolem', wrap: false, authored4x: true, draw: runeIcon(7308, glyphGolemHead) },
  { name: 'item-rune-blank', wrap: false, authored4x: true, draw: runeIcon(7309, glyphBlank) }
]
