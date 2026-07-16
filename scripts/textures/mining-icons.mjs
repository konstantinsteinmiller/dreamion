/**
 * MINING ITEM ICONS — 16*S cutout icons for the mining loop.
 * Contract ids: `item-pickaxe`, `item-iron-ore`, `item-gold-ore`, `item-stone-chunk`.
 *
 * These are CUTOUTS: `wrap = false`, so `saveLod` runs no `finishTile` and the
 * Scale2x clamps instead of wrapping — authored alpha/edges survive exactly, and
 * the far edge never bleeds into the silhouette. Each ends with `img.outline()`,
 * the signature dark contour that makes an icon read in the inventory grid.
 */
import { Img, hex, shade, mulberry32 } from '../lib/spritegen.mjs'

const p = {
  steel: hex('#c8d0dc'), steelD: hex('#8a94a4'), steelDD: hex('#5a6474'),
  wood: hex('#8a5a30'), woodD: hex('#5a3a1c'), woodL: hex('#a5713a'),
  gold: hex('#e8b23a'), goldD: hex('#a87818'), goldL: hex('#fff0b0'),
  rock: hex('#6f6c64'), rockD: hex('#4a4740'), rockL: hex('#96928a'),
  rust: hex('#8a4a24')
}

/**
 * A rough ore chunk: an angular lump of `rockC` with `oreC` inclusions.
 * Shared by all three ore icons so the set reads as one family.
 */
const oreChunk = (seed, rockC, oreC, oreL, oreD, opts = {}) => (S) => {
  const rnd = mulberry32(seed)
  const img = new Img(16 * S, 16 * S)
  const cx = 8 * S, cy = 9 * S

  // angular lump silhouette: a polygon-ish blob from overlapping discs
  const lobes = [[0, 0, 4.4], [-2.2, 1.2, 3.0], [2.4, 1.0, 2.8], [0.6, -2.4, 2.6], [-1.6, -1.4, 2.6]]
  for (const [ox, oy, r] of lobes) {
    const R = r * S, ix = cx + ox * S, iy = cy + oy * S, inv = 1 / R
    for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
      const d2 = dx * dx + dy * dy
      if (d2 > R * R) continue
      const lit = (-dx * inv - dy * inv) * 0.7071 // top-left key light
      img.set(ix + dx, iy + dy, shade(rockC, 1 + lit * 0.42 - (d2 * inv * inv) * 0.18))
    }
  }

  // flat top facet — reads as a fractured, chiselled face
  for (let y = 0; y < 16 * S; y++) for (let x = 0; x < 16 * S; x++) {
    if (img.get(x, y)[3] === 0) continue
    if (y < cy - 2 * S && x < cx + 1 * S) img.set(x, y, shade(img.get(x, y), 1.16))
    if (y > cy + 2 * S) img.set(x, y, shade(img.get(x, y), 0.8)) // underside AO
  }

  // ore inclusions — only ever inside the silhouette
  const veins = opts.veins ?? 9
  for (let i = 0; i < veins * S; i++) {
    const x = Math.floor(rnd() * 16 * S), y = Math.floor(rnd() * 16 * S)
    if (img.get(x, y)[3] === 0) continue
    img.set(x, y, oreC)
    if (rnd() < 0.45 && img.get(x, y - 1)[3] > 0) img.set(x, y - 1, oreL) // glint
    if (rnd() < 0.4 && img.get(x + 1, y + 1)[3] > 0) img.set(x + 1, y + 1, oreD) // shadow
  }

  // S>=2: a real ore seam snaking across the face + chip facets
  if (S >= 2) {
    let sx = cx - 3 * S, sy = cy - 1 * S
    for (let s = 0; s < 10 * S; s++) {
      if (img.get(sx, sy)[3] > 0) {
        img.set(sx, sy, oreC)
        if (img.get(sx, sy - 1)[3] > 0) img.set(sx, sy - 1, oreL)
      }
      sx += rnd() < 0.7 ? 1 : 0
      sy += rnd() < 0.5 ? 1 : rnd() < 0.5 ? 0 : -1
    }
    // chipped corner facets
    for (let i = 0; i < 6 * S; i++) {
      const x = Math.floor(rnd() * 16 * S), y = Math.floor(rnd() * 16 * S)
      if (img.get(x, y)[3] === 0) continue
      img.set(x, y, shade(img.get(x, y), rnd() < 0.5 ? 0.8 : 1.2))
    }
  }

  // S>=4: pebbled micro-grain + hot specular points on the ore
  if (S >= 4) {
    for (let i = 0; i < 90 * S; i++) {
      const x = Math.floor(rnd() * 16 * S), y = Math.floor(rnd() * 16 * S)
      if (img.get(x, y)[3] === 0) continue
      img.set(x, y, shade(img.get(x, y), rnd() < 0.5 ? 0.9 : 1.1))
    }
    for (let i = 0; i < 14 * S; i++) {
      const x = Math.floor(rnd() * 16 * S), y = Math.floor(rnd() * 16 * S)
      const u = img.get(x, y)
      if (u[3] === 0) continue
      if (Math.abs(u[0] - oreC[0]) + Math.abs(u[1] - oreC[1]) + Math.abs(u[2] - oreC[2]) > 90) continue
      img.set(x, y, oreL)
    }
  }
  img.outline()
  return img
}

// ─── PICKAXE — the mining tool (contract: a TOOL, not a weapon) ──────────────
// LAYOUT NOTE: every mark stays inside x/y ∈ [1*S, 14*S] of the 16*S canvas.
// `outline()` needs a free texel on all four sides — if the art touches the
// border the contour is clipped and the icon reads as cut off in the grid.
const drawPickaxe = (S) => {
  const rnd = mulberry32(6401)
  const img = new Img(16 * S, 16 * S)

  // head sits at the top of the haft
  const hx = 10 * S, hy = 3 * S

  // haft — diagonal, bottom-left up to the head
  const haftLen = 10 * S
  for (let i = 0; i < haftLen; i++) {
    const x = 4 * S + Math.round(i * 0.6), y = 13 * S - i
    for (let t = 0; t < Math.max(1, Math.round(S * 1.2)); t++) {
      img.set(x + t, y, p.wood)
      img.set(x + t + Math.max(1, Math.round(S * 1.2)), y, p.woodD)
    }
    if (S >= 2) img.set(x - 1, y, p.woodL) // lit edge
    if (S >= 2 && i % 4 === 0) img.set(x + 1, y, shade(p.wood, 0.82)) // grain band
  }

  // Head — a double-ended pick. The tips DROOP (y grows with distance from the
  // eye): that shallow downward arc is the pickaxe silhouette. Sweeping the tips
  // UP instead reads as a bird/anchor, not a tool.
  const droop = (t) => Math.round(t * t * 2.4 * S)
  // pointed end, sweeping right — reaches x = hx + 4S - 1 = 13S (border-safe)
  for (let i = 0; i < 4 * S; i++) {
    const t = i / (4 * S)
    const x = hx + i, y = hy + droop(t)
    const th = Math.max(1, Math.round((1.9 - t * 1.1) * S))
    for (let k = 0; k < th; k++) img.set(x, y + k, k === 0 ? p.steel : p.steelD)
    if (S >= 2) img.set(x, y - 1, shade(p.steel, 1.25)) // lit top bevel
  }
  // chisel end, sweeping left — a stubbier, blunter blade
  for (let i = 0; i < 4 * S; i++) {
    const t = i / (4 * S)
    const x = hx - i, y = hy + droop(t)
    const th = Math.max(1, Math.round((2.1 - t * 0.6) * S))
    for (let k = 0; k < th; k++) img.set(x, y + k, k === 0 ? p.steel : p.steelD)
    if (S >= 2) img.set(x, y - 1, shade(p.steel, 1.2))
  }
  // eye / collar where the head is wedged onto the haft
  img.rect(hx - Math.round(S * 0.8), hy, Math.max(1, Math.round(2.2 * S)), Math.max(1, Math.round(3.4 * S)), p.steelDD)
  img.rect(hx - Math.round(S * 0.8), hy, Math.max(1, Math.round(2.2 * S)), Math.max(1, Math.round(S * 0.6)), p.steel)

  // S>=2: leather grip wrap at the bottom of the haft + a worn steel tip
  if (S >= 2) {
    for (let i = 0; i < 4 * S; i++) {
      const x = 4 * S + Math.round(i * 0.6), y = 13 * S - i
      img.set(x, y, hex('#5a3a20'))
      if (i % 2 === 0) img.set(x + 1, y, hex('#7a5230'))
    }
    img.set(hx + 4 * S - 1, hy + droop(1) - 1, shade(p.steel, 1.4)) // bright point
  }

  // S>=4: rust freckles, hammer-peen dimples and a specular streak
  if (S >= 4) {
    for (let i = 0; i < 26 * S; i++) {
      const x = Math.floor(rnd() * 16 * S), y = Math.floor(rnd() * 16 * S)
      const u = img.get(x, y)
      if (u[3] === 0) continue
      if (u[0] > 150 && rnd() < 0.5) img.set(x, y, p.rust) // rust only on steel
      else img.set(x, y, shade(u, rnd() < 0.5 ? 0.92 : 1.08)) // peen dimples
    }
    // specular streak along the top bevel of the point — ALPHA-GUARDED: it must
    // follow the head's droop, never paint into empty space beside it.
    for (let i = 0; i < 3 * S; i++) {
      const t = i / (4 * S), x = hx + 1 + i, y = hy + Math.round(t * t * 2.4 * S)
      if (img.get(x, y)[3] > 0) img.set(x, y, shade(p.steel, 1.35))
    }
  }
  img.outline()
  return img
}

export const textures = [
  { name: 'item-pickaxe', wrap: false, draw: drawPickaxe, authored4x: true },
  // The three ore chunks share one silhouette on purpose (they are one family),
  // so the ROCK TONE + ore colour must carry the read: iron is dark rock + a
  // cold steel seam, gold is dark rock + a hot gold seam, and stone is plainly
  // PALER rock with almost no seam — it is the worthless one and must look it.
  {
    name: 'item-iron-ore', wrap: false, authored4x: true,
    draw: oreChunk(6402, hex('#57544d'), hex('#aab3bf'), hex('#e2e8f0'), hex('#5a6474'), { veins: 10 })
  },
  {
    name: 'item-gold-ore', wrap: false, authored4x: true,
    draw: oreChunk(6403, hex('#544f46'), p.gold, p.goldL, p.goldD, { veins: 11 })
  },
  {
    name: 'item-stone-chunk', wrap: false, authored4x: true,
    draw: oreChunk(6404, hex('#8e8a80'), hex('#a09c92'), hex('#c4c0b4'), hex('#5e5a52'), { veins: 3 })
  }
]
