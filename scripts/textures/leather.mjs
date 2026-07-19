/**
 * LEATHER — a seamless tanned-hide TILE (`leather`), the texture `tex('leather')`
 * / `texD('leather')` loads onto the tanning-rack hide, weapon grips, scabbards,
 * book backings and the smithy apron. Until now no `leather.png` existed, so
 * every one of those surfaces rendered BLACK (a 404 map). This is that texture.
 *
 * SEAMLESS: `wrap: true`, so `saveLod` runs `finishTile` on S=1/S=2 and a WRAPPING
 * Scale2x — every mark that could cross an edge is placed with `setWrap` or with
 * a periodic function whose period divides the tile, so the tile abuts itself
 * cleanly at any repeat (the grip wraps it 1×3, the rack hide 1×1).
 *
 * S-CONTRACT: the 32-texel grain field is STRUCTURAL (scales with S); the pebble
 * pores and hairline scratches are texel-sized FINE detail gated behind
 * `if (S >= 2)` / `if (S >= 4)`, so higher LODs resolve real grain rather than a
 * magnified blur. Deterministic mulberry32 seeds → byte-identical re-runs.
 */
import { Img, hex, shade, mix, mulberry32 } from '../lib/spritegen.mjs'

const T = 32 // tile size in texels at S=1

// warm vegetable-tanned leather ramp — the family the grips/scabbards want
const base = hex('#9a663a')
const baseD = hex('#6d4526')
const baseL = hex('#c08a55')
const crease = hex('#5c3a1f')

/**
 * Periodic value-noise: a `period×period` random lattice sampled with wraparound
 * indices and smoothstep interpolation. Because the lattice wraps modulo
 * `period` and `period` divides the tile, the field is identical at x=0 and x=T
 * (and y) — seamless by construction. Summed over octaves → leathery fbm.
 */
const periodicNoise = (seed, period, tile) => {
  const rnd = mulberry32(seed)
  const g = new Float64Array(period * period)
  for (let i = 0; i < g.length; i++) g[i] = rnd()
  const at = (gx, gy) => g[(((gy % period) + period) % period) * period + (((gx % period) + period) % period)]
  const smooth = (t) => t * t * (3 - 2 * t)
  return (x, y) => {
    const fx = (x / tile) * period, fy = (y / tile) * period
    const x0 = Math.floor(fx), y0 = Math.floor(fy)
    const tx = smooth(fx - x0), ty = smooth(fy - y0)
    const a = at(x0, y0) * (1 - tx) + at(x0 + 1, y0) * tx
    const b = at(x0, y0 + 1) * (1 - tx) + at(x0 + 1, y0 + 1) * tx
    return a * (1 - ty) + b * ty // 0..1
  }
}

const drawLeatherTile = (S) => {
  const W = T * S, H = T * S
  const img = new Img(W, H)
  // fbm mottle: three periodic octaves (periods divide the tile → seamless)
  const n1 = periodicNoise(6201, 4, W)
  const n2 = periodicNoise(6202, 8, W)
  const n3 = periodicNoise(6203, 16, W)
  const rnd = mulberry32(6204)

  // ── base grain: broad tonal clumping, the tanned-hide undulation ──
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const f = n1(x, y) * 0.55 + n2(x, y) * 0.3 + n3(x, y) * 0.15 // 0..1 fbm
    // centre the field on 0 and gently expand → soft light/dark patches
    img.set(x, y, shade(base, 0.8 + f * 0.42))
  }

  // ── creases/wrinkles: full-period sine folds so they wrap on both axes ──
  // horizontal folds (k whole periods across the width → seamless in x; the
  // row set with setWrap handles the y wrap of the fold band)
  const foldsH = [[0.30, 2, 1.3], [0.62, 3, 1.0], [0.85, 2, 1.1]] // [cyFrac, periods, amp*S]
  for (const [cyf, k, ampS] of foldsH) {
    const cy = cyf * H, amp = ampS * S
    for (let x = 0; x < W; x++) {
      const y = cy + Math.sin((x / W) * Math.PI * 2 * k) * amp
      for (let t = -1; t <= 1; t++) {
        const col = t === 0 ? crease : baseD
        img.setWrap(x, Math.round(y) + t * S, mix(img.get(((x % W) + W) % W, ((Math.round(y) + t * S) % H + H) % H), col, t === 0 ? 0.5 : 0.28))
      }
    }
  }
  // a couple of vertical folds for cross-hatch character
  const foldsV = [[0.44, 2, 1.0], [0.72, 3, 0.9]]
  for (const [cxf, k, ampS] of foldsV) {
    const cx = cxf * W, amp = ampS * S
    for (let y = 0; y < H; y++) {
      const x = cx + Math.sin((y / H) * Math.PI * 2 * k) * amp
      const gx = ((Math.round(x) % W) + W) % W, gy = ((y % H) + H) % H
      img.setWrap(Math.round(x), y, mix(img.get(gx, gy), baseD, 0.32))
    }
  }

  // ── S>=2: pebbled pores + a few worn hairline scratches ──
  if (S >= 2) {
    for (let i = 0; i < W * H * 0.16; i++) {
      const x = (rnd() * W) | 0, y = (rnd() * H) | 0
      img.setWrap(x, y, shade(img.get(x, y), rnd() < 0.5 ? 0.9 : 1.1))
    }
    // scratches: short diagonal scuffs, seamless via setWrap
    for (let i = 0; i < 6 * S; i++) {
      let x = rnd() * W, y = rnd() * H
      const dx = (rnd() - 0.5) * 1.4, dy = (rnd() - 0.5) * 1.4
      const len = (3 + rnd() * 5) * S
      for (let s = 0; s < len; s++) {
        const gx = ((Math.round(x) % W) + W) % W, gy = ((Math.round(y) % H) + H) % H
        img.setWrap(Math.round(x), Math.round(y), mix(img.get(gx, gy), rnd() < 0.5 ? baseL : baseD, 0.4))
        x += dx; y += dy
      }
    }
  }

  // ── S>=4: fine pore stipple + soft sheen mottle for depth ──
  if (S >= 4) {
    for (let i = 0; i < W * H * 0.10; i++) {
      const x = (rnd() * W) | 0, y = (rnd() * H) | 0
      const u = img.get(x, y)
      img.setWrap(x, y, shade(u, rnd() < 0.5 ? 0.94 : 1.06))
    }
    // a broad low-frequency sheen so large surfaces (the rack hide) aren't flat
    const sheen = periodicNoise(6205, 2, W)
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const s = sheen(x, y)
      if (s > 0.62) img.set(x, y, mix(img.get(x, y), baseL, (s - 0.62) * 0.5))
    }
  }

  return img
}

export const textures = [
  { name: 'leather', wrap: true, authored4x: true, draw: drawLeatherTile }
]
