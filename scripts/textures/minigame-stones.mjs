/**
 * RUNESTONE PUZZLE minigame textures — a self-contained "lights-out" board of
 * glowing runestones (Zanzarah-style lockpick). Three cutout/tile assets, all
 * authored4x with REAL gated detail (structural sizes × S, fine detail
 * texel-sized, extras behind `if (S >= 2)` / `if (S >= 4)`):
 *
 *  • `stone-rune-lit`  — a CUTOUT rounded slab of arcane stone with a carved
 *    Algiz-style rune blazing cyan: bright emissive core, a soft glow halo
 *    bleeding onto the stone, and a lit top-left bevel.
 *  • `stone-rune-dim`  — the SAME slab silhouette, unlit: cold dark stone, the
 *    rune only a faint recessed groove (so the player can read what it WILL
 *    become). Sharing the silhouette makes the toggle read as one stone.
 *  • `stone-board-frame` — a SEAMLESS (`wrap: true`) tile of dark carved
 *    granite for the puzzle's backing panel, with a chiselled lattice and
 *    texel grain.
 *
 * Cutouts pass `wrap: false` (authored alpha/edges survive; no `finishTile`);
 * the backing tile passes `wrap: true` (gets the unifier + wrapping Scale2x).
 * Unique mulberry32 seeds in the 5210–5219 block (verified free of collisions
 * with the existing plugins). Re-runs are byte-identical.
 */
import { Img, hex, shade, mix, mulberry32 } from '../lib/spritegen.mjs'

// Algiz-like rune, in normalised [0,1] coords inside the stone's inner face:
// a central shaft with two arms sweeping up-and-out from mid height.
const RUNE = [
  [0.5, 0.16, 0.5, 0.84], // shaft
  [0.5, 0.44, 0.24, 0.2], // left arm
  [0.5, 0.44, 0.76, 0.2] // right arm
]

/** Round wrapper for reads (see the `Img.get()` fractional-index trap). */
const reader = (img) => (x, y) => img.get(Math.round(x), Math.round(y))

/** Stroke the rune polyline with colour `col`, thickness `thick` texels, but
 *  ONLY over pixels that are already opaque stone (the groove is carved IN). */
const strokeRune = (img, S, N, m, col, thick, blend = 1) => {
  const inner = N - 2 * m
  const P = (nx, ny) => [m + nx * inner, m + ny * inner]
  const at = reader(img)
  const half = (thick - 1) / 2
  for (const [ax, ay, bx, by] of RUNE) {
    const [x0, y0] = P(ax, ay)
    const [x1, y1] = P(bx, by)
    const dx = x1 - x0, dy = y1 - y0
    const steps = Math.max(Math.abs(dx), Math.abs(dy)) * 2
    for (let s = 0; s <= steps; s++) {
      const cx = x0 + (dx * s) / steps, cy = y0 + (dy * s) / steps
      for (let oy = -Math.ceil(half); oy <= Math.ceil(half); oy++)
        for (let ox = -Math.ceil(half); ox <= Math.ceil(half); ox++) {
          if (ox * ox + oy * oy > (half + 0.35) * (half + 0.35)) continue
          const px = Math.round(cx + ox), py = Math.round(cy + oy)
          const u = at(px, py)
          if (u[3] === 0) continue // never paint off the stone
          img.set(px, py, blend >= 1 ? col : mix(u, col, blend))
        }
    }
  }
}

/**
 * Both runestones share one factory so the LIT and DIM tiles are the exact same
 * carved slab — only the rune's fill/glow and the stone's tone differ.
 */
const runeStone = (seed, lit) => (S) => {
  const rnd = mulberry32(seed)
  const N = 24 * S
  const img = new Img(N, N)
  const m = 3 * S // slab inset — leaves cutout headroom for the outline
  const r = 4 * S // corner radius
  const x0 = m, y0 = m, x1 = N - m, y1 = N - m

  // arcane stone tones — the lit slab is warmer/brighter (charged), the dim one
  // is a cold near-black granite.
  const base = lit ? hex('#6b6480') : hex('#37343d')
  const baseD = lit ? hex('#453f57') : hex('#232128')
  const baseL = lit ? hex('#8f88a6') : hex('#4a4753')
  const grain = lit ? hex('#575173') : hex('#2b2933')

  // rounded-rect slab body with a directional shade (top-left key light)
  const inRound = (x, y) => {
    const cxl = x < x0 + r ? x0 + r : x > x1 - 1 - r ? x1 - 1 - r : x
    const cyl = y < y0 + r ? y0 + r : y > y1 - 1 - r ? y1 - 1 - r : y
    const dx = x - cxl, dy = y - cyl
    return dx * dx + dy * dy <= r * r
  }
  for (let y = y0; y < y1; y++)
    for (let x = x0; x < x1; x++) {
      if (!inRound(x, y)) continue
      // diagonal gradient: brighter top-left, darker bottom-right
      const g = ((x - x0) + (y - y0)) / (2 * (x1 - x0))
      img.set(x, y, mix(baseL, baseD, g * 0.85 + 0.08))
    }

  // recessed inner face: a slightly darker, inset panel the rune is carved into
  const fm = m + 2 * S
  for (let y = fm; y < N - fm; y++)
    for (let x = fm; x < N - fm; x++) {
      if (img.get(x, y)[3] === 0) continue
      img.set(x, y, shade(img.get(x, y), 0.86))
    }

  // texel grain speckle over the whole slab (fine detail, stays texel-sized)
  img.speckle(rnd, grain, 0.1, x0, y0, x1, y1)

  // carve the rune groove (always): a dark recess, so the DIM stone still shows
  // the glyph faintly and the LIT stone has something to glow out of.
  const groove = lit ? hex('#141a1e') : hex('#201e25')
  strokeRune(img, S, N, fm, groove, Math.max(1, 1.6 * S))

  if (lit) {
    // glowing rune: mid-teal body, then a hot near-white core on top
    const glowMid = hex('#25c9bd')
    const glowCore = hex('#d9fff7')
    strokeRune(img, S, N, fm, glowMid, Math.max(1, 1.6 * S))
    strokeRune(img, S, N, fm, glowCore, Math.max(1, 0.8 * S))
  }

  if (S >= 2) {
    // crisp bevel: a lit rim along the top/left edges, an AO rim bottom/right
    const at = reader(img)
    for (let y = y0; y < y1; y++)
      for (let x = x0; x < x1; x++) {
        if (img.get(x, y)[3] === 0) continue
        const empty = (px, py) => at(px, py)[3] === 0
        if (empty(x - 1, y) || empty(x, y - 1)) img.set(x, y, shade(img.get(x, y), 1.28))
        else if (empty(x + 1, y) || empty(x, y + 1)) img.set(x, y, shade(img.get(x, y), 0.68))
      }
    // inner-panel bevel edge for depth
    for (let x = fm; x < N - fm; x++) {
      if (img.get(x, fm)[3] > 0) img.set(x, fm, shade(img.get(x, fm), 0.72))
      if (img.get(x, N - fm - 1)[3] > 0) img.set(x, N - fm - 1, shade(img.get(x, N - fm - 1), 1.16))
    }
    if (lit) {
      // soft glow halo: bleed cyan onto stone near the rune (over the dark
      // groove neighbourhood), fading with distance — a real emissive bloom.
      const halo = hex('#2fd8c8')
      const src = new Img(N, N)
      src.data.set(img.data)
      const isGlow = (px, py) => {
        const c = src.get(Math.round(px), Math.round(py))
        return c[3] > 0 && c[1] > 150 && c[2] > 120 && c[0] < 160
      }
      for (let y = fm; y < N - fm; y++)
        for (let x = fm; x < N - fm; x++) {
          const u = img.get(x, y)
          if (u[3] === 0) continue
          if (isGlow(x, y)) continue
          let near = 0
          const rad = 2 * S
          for (let oy = -rad; oy <= rad; oy++)
            for (let ox = -rad; ox <= rad; ox++)
              if (isGlow(x + ox, y + oy)) { near = Math.max(near, 1 - Math.hypot(ox, oy) / (rad + 1)) }
          if (near > 0) img.set(x, y, mix(u, halo, near * 0.5))
        }
    }
  }

  if (S >= 4) {
    const at = reader(img)
    // micro grain: pebbled light/dark flecks across the stone face
    for (let i = 0; i < 130 * S; i++) {
      const x = Math.floor(rnd() * N), y = Math.floor(rnd() * N)
      const u = img.get(x, y)
      if (u[3] === 0) continue
      img.set(x, y, shade(u, rnd() < 0.5 ? 0.92 : 1.08))
    }
    // a couple of hairline cracks wandering across the slab
    for (let k = 0; k < 3; k++) {
      let cx = fm + rnd() * (N - 2 * fm), cy = fm + rnd() * 2 * S
      for (let t = 0; t < 12 * S; t++) {
        if (at(cx, cy)[3] > 0) img.set(cx, cy, shade(at(cx, cy), 0.7))
        cx += (rnd() - 0.4) * 1.2
        cy += 0.6 + rnd() * 0.6
        if (cy >= N - fm) break
      }
    }
    if (lit) {
      // hot specular pips riding the glowing core + a few escaping sparkles
      const spark = hex('#ffffff')
      strokeRune(img, S, N, fm, hex('#f2fffb'), Math.max(1, 0.4 * S))
      for (let i = 0; i < 10; i++) {
        const x = Math.floor(fm + rnd() * (N - 2 * fm))
        const y = Math.floor(fm + rnd() * (N - 2 * fm))
        const u = img.get(x, y)
        if (u[3] === 0) continue
        if (u[1] > 170 && u[2] > 150) img.set(x, y, spark) // only atop the glow
      }
    }
  }

  img.outline([12, 10, 14, 255])
  return img
}

// ── carved granite backing — seamless tile behind the whole board ────────────
const drawBoardFrame = (S) => {
  const rnd = mulberry32(5212)
  const W = 32 * S
  const img = new Img(W, W)
  const stone = hex('#2c2a33')
  const stoneD = hex('#201e26')
  const stoneL = hex('#403d49')
  const chisel = hex('#171620')

  // base fill with a faint cloudy value variation (kept low-contrast so it
  // tiles invisibly) + per-texel grain
  const h2 = (a, b) => mulberry32((5213 ^ ((a + 1) * 73856093) ^ ((b + 1) * 19349663)) | 0)()
  for (let y = 0; y < W; y++)
    for (let x = 0; x < W; x++) {
      const cx = Math.floor(x / (8 * S)), cy = Math.floor(y / (8 * S))
      const fx = (x / (8 * S)) % 1, fy = (y / (8 * S)) % 1
      const sm = (t) => t * t * (3 - 2 * t)
      const n00 = h2(cx, cy), n10 = h2((cx + 1) % 4, cy)
      const n01 = h2(cx, (cy + 1) % 4), n11 = h2((cx + 1) % 4, (cy + 1) % 4)
      const n = n00 + (n10 - n00) * sm(fx) + (n01 - n00) * sm(fy) + (n00 - n10 - n01 + n11) * sm(fx) * sm(fy)
      let c = mix(stoneD, stone, n)
      c = shade(c, 0.96 + rnd() * 0.08) // texel grain
      img.set(x, y, c)
    }

  // chiselled lattice: grooves on a grid, one cell per tile so it stays seamless
  const cell = 16 * S
  for (let i = 0; i < W; i++) {
    for (const g of [0, cell]) {
      img.setWrap(g, i, chisel)
      img.setWrap(i, g, chisel)
      // lit lip just inside each groove → the channel reads as recessed
      img.setWrap(g + 1, i, shade(stoneL, 0.92))
      img.setWrap(i, g + 1, shade(stoneL, 0.92))
    }
  }

  if (S >= 2) {
    // shallow bevel shading beside the grooves + a scatter of chisel dents
    for (let i = 0; i < W; i++)
      for (const g of [0, cell]) {
        img.setWrap(g - 1, i, shade(img.get(((g - 1 + W) % W), i), 0.8))
        img.setWrap(i, g - 1, shade(img.get(i, ((g - 1 + W) % W)), 0.8))
      }
    for (let k = 0; k < 26; k++) {
      const x = Math.floor(rnd() * W), y = Math.floor(rnd() * W)
      img.set(x, y, shade(img.get(x, y), rnd() < 0.5 ? 0.82 : 1.14))
    }
  }

  if (S >= 4) {
    // pitted micro-grain + faint diagonal tool marks
    for (let i = 0; i < 200 * S; i++) {
      const x = Math.floor(rnd() * W), y = Math.floor(rnd() * W)
      img.set(x, y, shade(img.get(x, y), rnd() < 0.5 ? 0.9 : 1.1))
    }
    for (let k = 0; k < 14; k++) {
      let x = rnd() * W, y = rnd() * W
      for (let t = 0; t < 5 * S; t++) {
        img.setWrap(x, y, shade(img.get(((Math.round(x) % W) + W) % W, ((Math.round(y) % W) + W) % W), 0.9))
        x += 0.7; y += 0.5
      }
    }
  }

  return img
}

export const textures = [
  { name: 'stone-rune-lit', wrap: false, draw: runeStone(5210, true), authored4x: true },
  { name: 'stone-rune-dim', wrap: false, draw: runeStone(5211, false), authored4x: true },
  { name: 'stone-board-frame', wrap: true, draw: drawBoardFrame, authored4x: true }
]
