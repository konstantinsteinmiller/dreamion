/**
 * MINIGAME-2048 — a seamless dark-slate BOARD BACKING tile for the standalone
 * "Monster Merge" 2048 overlay (`src/components/game/minigames/Monster2048.vue`).
 * It is NOT a world/3D surface — the Vue overlay loads the PNG straight into a
 * DOM background with `image-rendering: pixelated`, so it never passes through
 * `loadPixelTexture` and the filter/mipmap rules do not apply here. It is still
 * authored through the normal `gen-textures` LOD ladder so it ships at three
 * fidelities like every other asset.
 *
 * SEAMLESS: `wrap: true`. The whole field is periodic value-noise plus a
 * grid drawn every 8 texels (a divisor of the 32-texel tile), so the tile abuts
 * itself with no seam at any repeat. Edge-adjacent grid pixels use `setWrap`.
 *
 * S-CONTRACT: the 8-texel grid pitch is STRUCTURAL (scales with S). The mottled
 * slate grain (single-texel speckle) and the faint diagonal chisel scratches are
 * FINE detail gated behind `if (S >= 2)` / `if (S >= 4)`, so higher LODs resolve
 * real grain rather than a magnified blur. Deterministic mulberry32 seeds.
 */
import { Img, hex, shade, mix, mulberry32 } from '../lib/spritegen.mjs'

const T = 32 // tile size in texels at S=1

const slate = hex('#2a2440') // arcane blue-slate base
const slateD = hex('#1c1830')
const slateL = hex('#3b3358')
const grid = hex('#4a4270') // faint rune-grid line
const gridHi = hex('#6a5fa0')

// Periodic value-noise: lattice wraps modulo `period`; `period` divides the tile
// → identical at x=0 and x=T (and y). Summed over octaves → slate mottle.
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

const drawBoard = (S) => {
  const W = T * S, H = T * S
  const img = new Img(W, H)
  const n1 = periodicNoise(9101, 4, W)
  const n2 = periodicNoise(9102, 8, W)
  const n3 = periodicNoise(9103, 16, W)
  const rnd = mulberry32(9104)

  // ── base slate: broad tonal undulation ──
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const f = n1(x, y) * 0.55 + n2(x, y) * 0.3 + n3(x, y) * 0.15 // 0..1
    const c = f < 0.4 ? mix(slateD, slate, f / 0.4) : mix(slate, slateL, (f - 0.4) / 0.6)
    img.set(x, y, c)
  }

  // ── structural rune-grid every 8 texels (scales with S) ──
  const pitch = 8 * S
  for (let g = 0; g < W; g += pitch) {
    for (let y = 0; y < H; y++) { img.setWrap(g, y, grid); img.setWrap(g, y, mix(img.get((g) % W, y), gridHi, 0.35)) }
    for (let x = 0; x < W; x++) { img.setWrap(x, g, grid); img.setWrap(x, g, mix(img.get(x, (g) % H), gridHi, 0.35)) }
  }
  // grid node dots at the intersections — a touch brighter
  for (let gy = 0; gy < H; gy += pitch) for (let gx = 0; gx < W; gx += pitch) {
    img.setWrap(gx, gy, gridHi)
  }

  // ── FINE: single-texel slate speckle (S>=2) ──
  if (S >= 2) {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (rnd() < 0.06) img.set(x, y, shade(img.get(x, y), 0.82))
      else if (rnd() < 0.03) img.set(x, y, shade(img.get(x, y), 1.14))
    }
  }

  // ── FINE: faint diagonal chisel scratches (S>=4) ──
  if (S >= 4) {
    const scr = mulberry32(9105)
    for (let k = 0; k < 40; k++) {
      const sx = Math.floor(scr() * W), sy = Math.floor(scr() * H)
      const len = 3 + Math.floor(scr() * 6)
      for (let i = 0; i < len; i++) img.setWrap(sx + i, sy + i, shade(img.get((sx + i) % W, (sy + i) % H), 1.1))
    }
  }

  return img
}

export const textures = [
  { name: 'minigame-2048-board', wrap: true, authored4x: true, draw: drawBoard }
]
