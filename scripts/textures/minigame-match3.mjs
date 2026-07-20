/**
 * GEM MATCH minigame gems — 16*S bright, candy-style faceted gems for the
 * standalone Match3 overlay (`src/components/game/minigames/Match3Game.vue`).
 *
 * COLOUR-BLIND READABLE BY DESIGN: every gem pairs a distinct HUE with a
 * distinct SILHOUETTE, so the six tokens stay mutually distinguishable even
 * with no colour at all — red HEART, blue DROP, green CLOVER, yellow STAR,
 * purple DIAMOND, orange HEXAGON. Plus one seamless board TILE.
 *
 * The gems are CUTOUTS (`wrap: false`): `saveLod` runs no `finishTile` and the
 * 4x Scale2x clamps rather than wraps, so authored alpha/edges survive exactly.
 * Each ends with `img.outline()` — the dark contour that makes a gem read as a
 * crisp token on the board. The board tile is a SEAMLESS TILE (`wrap: true`).
 *
 * S-parameterization (per the repo contract):
 *   • silhouette + core shading scale with S (structural);
 *   • facet lines / rim light / grain stay texel-sized;
 *   • the twinkle cross lands at S>=2, micro-sparkle + inner facets at S>=4.
 */
import { Img, hex, shade, mix, mulberry32 } from '../lib/spritegen.mjs'

const WHITE = [255, 255, 255, 255]

// ─── Shape masks — normalized (nx, ny) in roughly [-1, 1], ny grows DOWN ─────
const masks = {
  // classic heart implicit, recentred so the two lobes sit at the top
  heart: (nx, ny) => {
    const a = nx * 1.2
    const b = -ny * 1.2 + 0.15
    const v = a * a + b * b - 1
    return v * v * v - a * a * b * b * b <= 0
  },
  // teardrop: pointed top tapering into a round bottom
  drop: (nx, ny) => (ny >= 0 ? nx * nx + ny * ny <= 0.85 * 0.85 : Math.abs(nx) <= 0.85 * (1 + ny)),
  // four-leaf clover: four round leaves + a filled centre
  clover: (nx, ny) => {
    if (nx * nx + ny * ny <= 0.32 * 0.32) return true
    for (const [lx, ly] of [[0, -0.45], [0, 0.45], [-0.45, 0], [0.45, 0]]) {
      const dx = nx - lx, dy = ny - ly
      if (dx * dx + dy * dy <= 0.53 * 0.53) return true
    }
    return false
  },
  // five-point star, one spike pointing up
  star: (nx, ny) => {
    const points = 5
    const outer = 0.98, inner = 0.44
    const seg = Math.PI / points
    const phi = Math.atan2(ny, nx) + Math.PI / 2
    const t = Math.abs((((phi % (2 * seg)) + 2 * seg) % (2 * seg)) - seg) / seg
    const rad = inner + (outer - inner) * t
    return nx * nx + ny * ny <= rad * rad
  },
  // rhombus gem
  diamond: (nx, ny) => Math.abs(nx) + Math.abs(ny) <= 0.95,
  // pointy-top regular hexagon (points up/down)
  hex: (nx, ny) => Math.abs(nx) <= 0.82 && Math.abs(ny) + Math.abs(nx) / 1.732 <= 0.95
}

/**
 * A faceted gem. `mask(nx,ny)` decides the silhouette; `base/light/dark` carry
 * the hue. Top-left key light + a round catch-light give it a jelly-candy read;
 * S-gated passes add a twinkle cross and micro-sparkle at the higher LODs.
 */
const gem = (seed, maskFn, base, light, dark) => (S) => {
  const rnd = mulberry32(seed)
  const N = 16 * S
  const img = new Img(N, N)
  const cx = 8 * N / 16, cy = 8 * N / 16 // centre of the canvas
  const R = 6.7 * S

  // fill with directional + radial shading
  const at = (x, y) => img.get(Math.round(x), Math.round(y))
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const nx = (x + 0.5 - cx) / R
      const ny = (y + 0.5 - cy) / R
      if (!maskFn(nx, ny)) continue
      const rr = nx * nx + ny * ny
      // top-left key light; darken toward the rim for a rounded jelly look
      const d = -nx * 0.5 - ny * 0.6
      let f = 0.9 + d * 0.42 - rr * 0.16
      let col = shade(base, Math.max(0.55, Math.min(1.35, f)))
      // deepen the very bottom edge into the darker tone for weight
      if (ny > 0.45) col = mix(col, dark, Math.min(0.5, (ny - 0.45) * 0.9))
      img.set(x, y, col)
    }
  }

  // rim light: 1px lighter contour along the top-left of the silhouette
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      if (at(x, y)[3] === 0) continue
      const emptyUp = at(x, y - 1)[3] === 0
      const emptyLeft = at(x - 1, y)[3] === 0
      if (emptyUp || emptyLeft) img.set(x, y, mix(base, light, 0.7))
    }
  }

  // catch-light: a soft bright blob toward the top-left, clipped to the gem
  const gx = cx - 2.1 * S, gy = cy - 2.4 * S, gr = 1.7 * S
  for (let y = Math.floor(gy - gr); y <= gy + gr; y++) {
    for (let x = Math.floor(gx - gr); x <= gx + gr; x++) {
      const dx = (x - gx) / gr, dy = (y - gy) / gr
      const dd = dx * dx + dy * dy
      if (dd > 1 || at(x, y)[3] === 0) continue
      img.set(x, y, mix(light, WHITE, 1 - dd))
    }
  }

  // S>=2: a bright twinkle cross on the catch-light + a lower facet band
  if (S >= 2) {
    const tx = Math.round(gx), ty = Math.round(gy)
    for (let i = -2 * S; i <= 2 * S; i++) {
      const fall = 1 - Math.abs(i) / (2.2 * S)
      if (at(tx + i, ty)[3] > 0) img.set(tx + i, ty, mix(light, WHITE, fall))
      if (at(tx, ty + i)[3] > 0) img.set(tx, ty + i, mix(light, WHITE, fall))
    }
    // faint inner facet seam across the middle → cut-gem read
    for (let x = 0; x < N; x++) {
      const y = Math.round(cy + 0.6 * S)
      if (at(x, y)[3] > 0 && at(x, y - 1)[3] > 0) img.set(x, y, shade(at(x, y), 0.86))
    }
  }

  // S>=4: micro-sparkle grains (top-lit) + a second, dimmer catch-light
  if (S >= 4) {
    for (let i = 0; i < 60; i++) {
      const x = Math.floor(rnd() * N), y = Math.floor(rnd() * N)
      const u = at(x, y)
      if (u[3] === 0) continue
      img.set(x, y, shade(u, rnd() < 0.5 ? 0.92 : 1.1))
    }
    const sx = cx + 2.2 * S, sy = cy + 1.6 * S, sr = 1.1 * S
    for (let y = Math.floor(sy - sr); y <= sy + sr; y++) {
      for (let x = Math.floor(sx - sr); x <= sx + sr; x++) {
        const dx = (x - sx) / sr, dy = (y - sy) / sr
        const dd = dx * dx + dy * dy
        if (dd > 1 || at(x, y)[3] === 0) continue
        img.set(x, y, mix(at(x, y), light, (1 - dd) * 0.6))
      }
    }
  }

  img.outline()
  return img
}

// ─── Board tile — a subtle seamless cell so the gems always pop on top ───────
const drawTile = (S) => {
  const rnd = mulberry32(9271)
  const N = 16 * S
  const img = new Img(N, N)
  const baseC = hex('#2a2450')
  const cellC = hex('#38316a')
  const edgeC = hex('#211c40')
  // dark gap all round → tiles into a grid of inset cells
  img.rect(0, 0, N, N, edgeC)
  const m = Math.max(1, Math.round(S)) // gutter width
  img.rect(m, m, N - 2 * m, N - 2 * m, baseC)
  // gently lit centre so cells read as slightly domed
  const cx = N / 2, cy = N / 2, rad = N * 0.42
  for (let y = m; y < N - m; y++) {
    for (let x = m; x < N - m; x++) {
      const dx = (x + 0.5 - cx) / rad, dy = (y + 0.5 - cy) / rad
      const dd = dx * dx + dy * dy
      if (dd > 1) continue
      img.set(x, y, mix(cellC, baseC, Math.min(1, dd)))
    }
  }
  // faint speckle for texture (kept inside the gutter so it stays seamless)
  for (let i = 0; i < 40 * S; i++) {
    const x = m + Math.floor(rnd() * (N - 2 * m))
    const y = m + Math.floor(rnd() * (N - 2 * m))
    img.set(x, y, shade(img.get(x, y), rnd() < 0.5 ? 0.94 : 1.07))
  }
  // S>=2: a 1px inner highlight along the top/left of each cell
  if (S >= 2) {
    for (let x = m; x < N - m; x++) img.set(x, m, shade(img.get(x, m), 1.18))
    for (let y = m; y < N - m; y++) img.set(m, y, shade(img.get(m, y), 1.14))
  }
  return img
}

export const textures = [
  { name: 'mg3-gem-heart', wrap: false, authored4x: true, draw: gem(7101, masks.heart, hex('#ff3b5c'), hex('#ff9fb2'), hex('#b01c3c')) },
  { name: 'mg3-gem-drop', wrap: false, authored4x: true, draw: gem(7102, masks.drop, hex('#2f7bff'), hex('#9dc2ff'), hex('#173f9e')) },
  { name: 'mg3-gem-clover', wrap: false, authored4x: true, draw: gem(7103, masks.clover, hex('#33c24a'), hex('#9be8a6'), hex('#157a28')) },
  { name: 'mg3-gem-star', wrap: false, authored4x: true, draw: gem(7104, masks.star, hex('#ffc42b'), hex('#fff0a0'), hex('#c07f00')) },
  { name: 'mg3-gem-diamond', wrap: false, authored4x: true, draw: gem(7105, masks.diamond, hex('#a24bff'), hex('#d7a8ff'), hex('#661fb0')) },
  { name: 'mg3-gem-hex', wrap: false, authored4x: true, draw: gem(7106, masks.hex, hex('#ff8a1e'), hex('#ffc686'), hex('#b25200')) },
  { name: 'mg3-tile', wrap: true, authored4x: true, draw: drawTile }
]
