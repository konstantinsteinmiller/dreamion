/**
 * JOB-SYSTEM REAGENT ICONS — 16*S cutout icons for the four crafting ingredients
 * added for the job system: `item-charcoal`, `item-sulfur`, `item-alcohol`,
 * `item-fat`.
 *
 * CUTOUTS: `wrap = false` (saveLod clamps its Scale2x, runs no finishTile), so the
 * authored alpha/edges survive exactly. `authored4x: true` — the `if (S >= 4)`
 * branches carry the micro-grain, so the `.4x` LOD genuinely resolves more instead
 * of being an EPX upscale. Every mark stays inside x/y ∈ [1*S, 14*S] so the closing
 * `img.outline()` has a free border texel on all four sides.
 */
import { Img, hex, shade, mulberry32 } from '../lib/spritegen.mjs'

/**
 * A rough angular MINERAL lump (shared silhouette for charcoal + sulfur, so the
 * two read as one "chunk" family, distinguished only by palette). `base/light/dark`
 * shade the top-left-lit facets; `sparkle` (optional) drops a few bright specular
 * points at S>=4. `cracks` paints thin dark fracture lines a hair into the body.
 */
const chunk = (seed, base, light, dark, opts = {}) => (S) => {
  const rnd = mulberry32(seed)
  const img = new Img(16 * S, 16 * S)
  const cx = 8 * S, cy = 9 * S

  // angular lump from overlapping discs, each shaded by a top-left key light
  const lobes = [[0, 0, 4.5], [-2.3, 1.3, 3.0], [2.4, 1.1, 2.9], [0.5, -2.5, 2.7], [-1.7, -1.5, 2.6]]
  for (const [ox, oy, r] of lobes) {
    const R = r * S, ix = cx + ox * S, iy = cy + oy * S, inv = 1 / R
    for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
      const d2 = dx * dx + dy * dy
      if (d2 > R * R) continue
      const lit = (-dx * inv - dy * inv) * 0.7071 // top-left key light
      img.set(ix + dx, iy + dy, shade(base, 1 + lit * 0.45 - (d2 * inv * inv) * 0.2))
    }
  }
  // a flat top facet catches the light; the underside gets ambient occlusion
  for (let y = 0; y < 16 * S; y++) for (let x = 0; x < 16 * S; x++) {
    if (img.get(x, y)[3] === 0) continue
    if (y < cy - 2 * S && x < cx + 1 * S) img.set(x, y, shade(img.get(x, y), 1.16))
    if (y > cy + 2.4 * S) img.set(x, y, shade(img.get(x, y), 0.78))
  }
  // scattered facet chips — darker & lighter flecks that read as a fractured face
  for (let i = 0; i < 10 * S; i++) {
    const x = Math.floor(rnd() * 16 * S), y = Math.floor(rnd() * 16 * S)
    if (img.get(x, y)[3] === 0) continue
    img.set(x, y, rnd() < 0.5 ? light : dark)
  }
  // S>=2: real fracture cracks snaking across the body + a highlit top edge
  if (S >= 2) {
    for (let c = 0; c < (opts.cracks ?? 2); c++) {
      let sx = cx + (rnd() - 0.5) * 5 * S, sy = cy - 2 * S + rnd() * 5 * S
      for (let s = 0; s < 9 * S; s++) {
        if (img.get(sx, sy)[3] > 0) {
          img.set(sx, sy, dark)
          if (img.get(sx, sy - 1)[3] > 0) img.set(sx, sy - 1, light) // lit lip of the crack
          if (opts.emberCrack && rnd() < 0.35 && img.get(sx, sy + 1)[3] > 0) img.set(sx, sy + 1, opts.emberCrack)
        }
        sx += rnd() < 0.6 ? 1 : rnd() < 0.5 ? 0 : -1
        sy += rnd() < 0.55 ? 1 : 0
      }
    }
  }
  // S>=4: pebbled micro-grain + a handful of bright specular points
  if (S >= 4) {
    for (let i = 0; i < 95 * S; i++) {
      const x = Math.floor(rnd() * 16 * S), y = Math.floor(rnd() * 16 * S)
      if (img.get(x, y)[3] === 0) continue
      img.set(x, y, shade(img.get(x, y), rnd() < 0.5 ? 0.9 : 1.1))
    }
    if (opts.sparkle) for (let i = 0; i < 12 * S; i++) {
      const x = Math.floor(rnd() * 16 * S), y = Math.floor(rnd() * 16 * S)
      if (img.get(x, y)[3] === 0 || y > cy) continue
      img.set(x, y, opts.sparkle)
    }
  }
  img.outline()
  return img
}

// ─── ALCOHOL — a corked bottle of high-proof spirit ─────────────────────────
const drawAlcohol = (S) => {
  const rnd = mulberry32(7103)
  const img = new Img(16 * S, 16 * S)
  const glass = hex('#8fb8a4'), glassL = hex('#d6efe4'), glassD = hex('#4f7062')
  const liquid = hex('#d79a3e'), liquidL = hex('#f2c877'), liquidD = hex('#a56a22')
  const cork = hex('#8a5a30'), corkD = hex('#573619'), corkL = hex('#a5713a')
  const cx = 8 * S

  // BODY — a rounded bottle: straight sides, rounded shoulders + base
  img.rect(cx - 3.4 * S, 8 * S, 6.8 * S, 5 * S, glass)
  img.ellipse(cx, 13 * S, 3.4 * S, 1.6 * S, glass)           // rounded base
  img.ellipse(cx, 8 * S, 3.4 * S, 1.8 * S, glass)            // shoulders
  // NECK + lip
  img.rect(cx - 1.2 * S, 3.4 * S, 2.4 * S, 4 * S, glass)
  img.rect(cx - 1.6 * S, 3.2 * S, 3.2 * S, 0.9 * S, glassD)  // lip flare
  // LIQUID fills the lower ~⅔ of the body
  img.rect(cx - 3 * S, 9.6 * S, 6 * S, 3.4 * S, liquid)
  img.ellipse(cx, 13 * S, 3 * S, 1.4 * S, liquid)            // meniscus at the base
  img.rect(cx - 3 * S, 9.6 * S, 6 * S, 0.8 * S, liquidL)     // bright surface line
  img.rect(cx - 3 * S, 12 * S, 6 * S, 1 * S, liquidD)        // settled dregs
  // CORK
  img.rect(cx - 1.4 * S, 1.4 * S, 2.8 * S, 2.4 * S, cork)
  img.rect(cx - 1.4 * S, 1.4 * S, 2.8 * S, 0.8 * S, corkL)
  img.rect(cx - 1.4 * S, 3 * S, 2.8 * S, 0.8 * S, corkD)
  // glass shine — a bright vertical streak down the left of the body
  img.rect(cx - 2.6 * S, 8.4 * S, 1 * S, 4 * S, glassL)
  if (S >= 2) {
    img.rect(cx + 2 * S, 9 * S, 0.8 * S, 3 * S, glassD)      // right-side shadow
    img.set(cx - 2.2 * S, 8.8 * S, hex('#f2fff9'))           // specular dot
    for (let i = 0; i < 5; i++) img.set((cx - 2 + i) * S, 9.6 * S, liquidL) // surface glints
  }
  if (S >= 4) {
    // faint bubbles rising in the spirit + wood grain on the cork
    for (let i = 0; i < 10 * S; i++) {
      const x = Math.floor((cx - 2.6 * S) + rnd() * 5.2 * S), y = Math.floor((9.8 * S) + rnd() * 2.6 * S)
      if (img.get(x, y)[3] > 0) img.set(x, y, shade(liquid, 1.28))
    }
    for (let i = 0; i < 4 * S; i++) img.set(Math.floor((cx - 1.2 * S) + rnd() * 2.4 * S), Math.floor(1.8 * S + rnd() * 1.6 * S), corkD)
    img.rect(cx - 2.6 * S, 8.4 * S, 0.5 * S, 3.4 * S, hex('#eafff7')) // sharper shine core
  }
  img.outline()
  return img
}

// ─── FAT — a soft rounded lump of rendered tallow ───────────────────────────
const drawFat = (S) => {
  const rnd = mulberry32(7104)
  const img = new Img(16 * S, 16 * S)
  const fat = hex('#ecdcbe'), fatL = hex('#f9efd8'), fatD = hex('#c6b088'), fatDD = hex('#9c855e')
  const marble = hex('#d79a86')  // faint pink marbling of raw fat
  const cx = 8 * S, cy = 9 * S

  // soft blobby silhouette (rounder than the mineral chunk — fat is squishy)
  const lobes = [[0, 0, 4.8], [-2.4, 1.2, 3.4], [2.5, 1.4, 3.2], [0.4, -2.4, 3.2], [-1.6, -1.6, 3.0], [1.8, -1.4, 2.8]]
  for (const [ox, oy, r] of lobes) {
    const R = r * S, ix = cx + ox * S, iy = cy + oy * S, inv = 1 / R
    for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
      const d2 = dx * dx + dy * dy
      if (d2 > R * R) continue
      const lit = (-dx * inv - dy * inv) * 0.7071
      img.set(ix + dx, iy + dy, shade(fat, 1 + lit * 0.3 - (d2 * inv * inv) * 0.16))
    }
  }
  // broad soft top highlight (glossy, waxy) + underside shadow
  img.ellipse(cx - 1 * S, cy - 2.6 * S, 3 * S, 1.6 * S, fatL)
  for (let y = 0; y < 16 * S; y++) for (let x = 0; x < 16 * S; x++) {
    if (img.get(x, y)[3] === 0) continue
    if (y > cy + 2.6 * S) img.set(x, y, shade(img.get(x, y), 0.82))
  }
  // pink marbling streaks (raw animal fat)
  for (let i = 0; i < 3; i++) {
    let sx = cx + (rnd() - 0.5) * 5 * S, sy = cy - 1 * S + rnd() * 3 * S
    for (let s = 0; s < 6 * S; s++) {
      if (img.get(sx, sy)[3] > 0 && rnd() < 0.8) img.set(sx, sy, marble)
      sx += rnd() < 0.7 ? 1 : 0
      sy += rnd() < 0.5 ? 1 : rnd() < 0.5 ? 0 : -1
    }
  }
  if (S >= 2) {
    img.set(cx - 1.6 * S, cy - 3 * S, hex('#fffef6')) // wet specular glint
    // a few dimples/creases
    for (let i = 0; i < 4 * S; i++) {
      const x = Math.floor(rnd() * 16 * S), y = Math.floor(rnd() * 16 * S)
      if (img.get(x, y)[3] > 0 && y > cy) img.set(x, y, fatD)
    }
  }
  if (S >= 4) {
    for (let i = 0; i < 85 * S; i++) {
      const x = Math.floor(rnd() * 16 * S), y = Math.floor(rnd() * 16 * S)
      if (img.get(x, y)[3] === 0) continue
      img.set(x, y, shade(img.get(x, y), rnd() < 0.5 ? 0.94 : 1.06)) // fine waxy grain
    }
    // sharpen a couple of marble specks
    for (let i = 0; i < 6 * S; i++) {
      const x = Math.floor(rnd() * 16 * S), y = Math.floor(rnd() * 16 * S)
      if (img.get(x, y)[3] > 0 && rnd() < 0.4) img.set(x, y, shade(marble, 0.85))
    }
    void fatDD
  }
  img.outline()
  return img
}

export const textures = [
  // charcoal: near-black lump, dull facets, faint ember-orange down the cracks
  {
    name: 'item-charcoal', wrap: false, authored4x: true,
    draw: chunk(7101, hex('#33302e'), hex('#565250'), hex('#191716'), { cracks: 3, emberCrack: hex('#c85a1e') })
  },
  // sulfur: bright brimstone yellow, crystalline, cold specular sparkle
  {
    name: 'item-sulfur', wrap: false, authored4x: true,
    draw: chunk(7102, hex('#d8bf22'), hex('#f4e468'), hex('#8f720e'), { cracks: 2, sparkle: hex('#fbf6c0') })
  },
  { name: 'item-alcohol', wrap: false, draw: drawAlcohol, authored4x: true },
  { name: 'item-fat', wrap: false, draw: drawFat, authored4x: true }
]
