/**
 * VILLA / MANOR textures — the buyable grand manor's own material language, one
 * step richer than the rich-district townhouses (rich-house.mjs). Grand rusticated
 * ashlar with drafted margins, a polished two-tone marble hall floor laid in a
 * checkerboard, a warm claret damask for the panelled interior walls, and weathered
 * standing-seam copper for the round-tower cones.
 *
 * All four are seamless tiles (`wrap: true`) and `authored4x` with REAL extra
 * detail behind `if (S >= 2)` / `if (S >= 4)`: structural sizes (courses, blocks,
 * tiles, seams) scale with S, fine detail (joints, grout, pits, sparkle) stays
 * texel-sized. Unique mulberry32 seeds (78xx block, distinct from rich-house 77xx)
 * so re-runs are byte-identical.
 */
import { Img, hex, shade, mix, mulberry32 } from '../lib/spritegen.mjs'

/** Stable per-cell hash in [0,1) — identical at every S so block tones and
 *  patina placement match across the three LODs (only detail differs). */
const h2 = (seed, a, b) => mulberry32((seed ^ ((a + 1) * 73856093) ^ ((b + 1) * 19349663)) | 0)()

// ── 1. villa-ashlar — grand rusticated limestone, deep channel joints + drafted
//       margins. Bigger, bolder blocks than rich-house `stone-ashlar`. ──
const drawVillaAshlar = (S) => {
  const rnd = mulberry32(7801)
  const W = 32 * S
  const img = new Img(W, W)
  const base = hex('#cabfa4') // warm pale limestone
  const joint = hex('#544a3a')
  const CH = 16 * S // 2 tall courses
  const BW = 16 * S // 2 blocks per course, staggered half a block
  const JW = Math.max(1, 2 * S) // deep rusticated channel (structural → scales)
  const M = 2 * S // drafted-margin bevel width
  for (let y = 0; y < W; y++) {
    const c = Math.floor(y / CH)
    const off = (c % 2) * (BW / 2)
    for (let x = 0; x < W; x++) {
      const lx = (((x - off) % W) + W) % W
      const mx = lx % BW, my = y % CH
      if (mx < JW || my < JW) { // channel joint — deep shadow
        img.set(x, y, shade(joint, 0.82 + h2(7811, x, y) * 0.28))
        continue
      }
      const bi = Math.floor(lx / BW)
      const tone = 0.9 + h2(7812, c, bi + c * 31) * 0.16 // per-block colour
      let col = shade(base, tone * (1 + (rnd() - 0.5) * 0.05))
      // drafted margin: lit top/left arris, shadowed bottom/right — reads as a
      // proud dressed block rather than a flat painted grid
      if (my < JW + M) col = shade(col, 1.14)
      else if (my > CH - 1 - M) col = shade(col, 0.8)
      if (mx < JW + M) col = shade(col, 1.08)
      else if (mx > BW - 1 - M) col = shade(col, 0.85)
      img.set(x, y, col)
    }
  }
  if (S >= 2) {
    // bush-hammered tooling pits on each block face (lit lip below each pit)
    for (let c = 0; c < 2; c++) for (let b = 0; b < 2; b++) {
      const bx0 = (((c % 2) * (BW / 2) + b * BW) % W)
      for (let k = 0; k < 12; k++) {
        const px = bx0 + JW + M + Math.floor(h2(7813, c * 24 + b * 12 + k, 1) * (BW - JW - 2 * M))
        const py = c * CH + JW + M + Math.floor(h2(7813, c * 24 + b * 12 + k, 2) * (CH - JW - 2 * M))
        img.setWrap(px, py, shade(base, 0.8))
        img.setWrap(px, py + 1, shade(base, 1.12))
      }
    }
  }
  if (S >= 4) {
    // vermiculation worm-grooves + moss creeping in the joints
    for (let i = 0; i < 70; i++) {
      let x = rnd() * W, y = rnd() * W, dir = rnd() * Math.PI * 2
      for (let t = 0; t < 6; t++) { img.setWrap(x, y, shade(base, 0.74)); dir += (rnd() - 0.5) * 1.2; x += Math.cos(dir); y += Math.sin(dir) }
    }
    for (let i = 0; i < 60; i++) {
      const x = Math.floor(rnd() * W), y = Math.floor(rnd() * W)
      const c = img.get(x, y)
      if (c[0] < 110) img.set(x, y, mix(c, hex('#6f7a4e'), 0.5)) // moss in the shadows
    }
  }
  return img
}

// ── 2. villa-marble — polished hall floor, two-tone marble checkerboard with
//       fine grout, per-tile veining and a diagonal polish sheen. ──
const drawVillaMarble = (S) => {
  const rnd = mulberry32(7802)
  const W = 32 * S
  const img = new Img(W, W)
  const cream = hex('#e7e1d1')
  const dark = hex('#2d3a33') // serpentine green-black
  const grout = hex('#1b1914')
  const TS = 16 * S // 2×2 checker
  const G = Math.max(1, 1 * S)
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    if (x % TS < G || y % TS < G) { img.set(x, y, grout); continue }
    const isDark = (Math.floor(x / TS) + Math.floor(y / TS)) % 2 === 1
    img.set(x, y, shade(isDark ? dark : cream, 1 + (rnd() - 0.5) * 0.04))
  }
  const vein = (steps, drift, tint) => {
    let x = rnd() * W, y = rnd() * W, dir = rnd() * Math.PI * 2
    for (let t = 0; t < steps; t++) {
      if ((x % TS) > G && (y % TS) > G) img.setWrap(x, y, tint)
      dir += (rnd() - 0.5) * drift; x += Math.cos(dir); y += Math.sin(dir)
    }
  }
  for (let v = 0; v < 3; v++) vein(36 * S, 0.5, hex('#b7b19d')) // cream marble veins
  for (let v = 0; v < 3; v++) vein(30 * S, 0.6, hex('#49594f')) // dark marble veins
  if (S >= 2) {
    // diagonal polish sheen streak across each tile
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      if (x % TS < G || y % TS < G) continue
      const u = (x % TS) / TS, v = (y % TS) / TS
      if (Math.abs(u - v) < 0.06) img.set(x, y, shade(img.get(x, y), 1.13))
    }
  }
  if (S >= 4) {
    for (let i = 0; i < 150; i++) { // crystalline sparkle
      const x = Math.floor(rnd() * W), y = Math.floor(rnd() * W)
      if (x % TS < G || y % TS < G) continue
      img.set(x, y, shade(img.get(x, y), 1.1))
    }
  }
  return img
}

// ── 3. villa-damask — claret silk wall damask: a repeating quatrefoil brocade
//       over a striae ground, faint gold accents. The panelled interior walls. ──
const drawVillaDamask = (S) => {
  const rnd = mulberry32(7803)
  const W = 16 * S
  const img = new Img(W, W)
  const ground = hex('#5c2a2b')
  const figure = hex('#743d3a')
  const figHi = hex('#8a4b45')
  const gold = hex('#b9903f')
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) img.set(x, y, shade(ground, 1 + (rnd() - 0.5) * 0.05))
  // vertical silk striae
  for (let x = 0; x < W; x++) { const t = 0.96 + h2(7833, x, 0) * 0.08; for (let y = 0; y < W; y++) img.set(x, y, shade(img.get(x, y), t)) }
  const wrapDisc = (cx, cy, r, col) => {
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (dx * dx + dy * dy <= r * r) img.setWrap(cx + dx, cy + dy, col)
  }
  // ogee lattice linking the motifs (subtle diamond scribing)
  const P = W
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const a = (x + y) % P, b = (((x - y) % P) + P) % P
    if (a < 1 || b < 1) img.set(x, y, shade(img.get(x, y), 1.1))
  }
  // quatrefoil motif centred in the tile (and at the corners so it tiles)
  const lobe = 3 * S, lr = Math.round(2.6 * S)
  const quat = (ccx, ccy, col) => { for (const [ox, oy] of [[0, -lobe], [0, lobe], [-lobe, 0], [lobe, 0]]) wrapDisc(ccx + ox, ccy + oy, lr, col) }
  for (const [cx, cy] of [[W / 2, W / 2], [0, 0], [W, 0], [0, W], [W, W]]) {
    quat(cx, cy, figure)
  }
  if (S >= 2) {
    // figure highlight rim + a gold pip at each motif centre
    for (const [cx, cy] of [[W / 2, W / 2], [0, 0], [W, 0], [0, W], [W, W]]) {
      for (const [ox, oy] of [[0, -lobe], [0, lobe], [-lobe, 0], [lobe, 0]]) img.setWrap(cx + ox, cy + oy - lr, figHi)
      img.setWrap(cx, cy, gold)
    }
  }
  if (S >= 4) {
    // woven thread noise + fine gold tips
    for (let i = 0; i < 220; i++) { const x = Math.floor(rnd() * W), y = Math.floor(rnd() * W); img.set(x, y, shade(img.get(x, y), 0.95 + rnd() * 0.1)) }
    for (const [cx, cy] of [[W / 2, W / 2], [0, 0], [W, 0], [0, W], [W, W]]) for (const [ox, oy] of [[0, -lobe - lr], [0, lobe + lr], [-lobe - lr, 0], [lobe + lr, 0]]) img.setWrap(cx + ox, cy + oy, shade(gold, 0.8))
  }
  return img
}

// ── 4. roof-copper — weathered standing-seam copper for the tower cones:
//       raised vertical seams, verdigris patina blotches + downward drips. ──
const drawRoofCopper = (S) => {
  const rnd = mulberry32(7804)
  const W = 32 * S
  const img = new Img(W, W)
  const copper = hex('#6f4a2c')
  const patina = hex('#4a9c7f')
  const patDark = hex('#356b58')
  const SW = 8 * S // standing-seam pitch
  const RIB = Math.max(1, 1 * S)
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const s = x % SW
    let col
    if (s < RIB) col = shade(copper, 1.28) // raised rib — lit left face
    else if (s >= SW - RIB) col = shade(copper, 0.68) // rib shadow right
    else {
      const g = h2(7841, Math.floor(x / SW), Math.floor(y / (4 * S))) // per-cell patina amount
      col = shade(mix(copper, patina, Math.min(1, g * 1.3)), 1 + (rnd() - 0.5) * 0.06)
    }
    img.set(x, y, col)
  }
  // horizontal batten/solder courses
  for (let y = 0; y < W; y += 16 * S) for (let x = 0; x < W; x++) {
    img.set(x, y, shade(img.get(x, y), 0.78))
    img.setWrap(x, y + 1, shade(img.get(x, (y + 1) % W), 1.12))
  }
  if (S >= 2) {
    // verdigris drips running downhill from the courses
    for (let i = 0; i < W / 2; i++) {
      const x = Math.floor(rnd() * W), y0 = Math.floor(rnd() * W), len = 4 + Math.floor(rnd() * 10 * S)
      for (let t = 0; t < len; t++) { const yy = (y0 + t) % W; img.setWrap(x, yy, mix(img.get(x, yy), patDark, 0.4)) }
    }
  }
  if (S >= 4) {
    for (let i = 0; i < 120; i++) { const x = Math.floor(rnd() * W), y = Math.floor(rnd() * W); img.set(x, y, shade(img.get(x, y), rnd() < 0.5 ? 0.85 : 1.15)) }
    for (let i = 0; i < 44; i++) { const x = Math.floor(rnd() * W), y = Math.floor(rnd() * W); img.set(x, y, mix(img.get(x, y), patina, 0.6)) } // bright verdigris flecks
  }
  return img
}

export const textures = [
  { name: 'villa-ashlar', wrap: true, draw: drawVillaAshlar, authored4x: true },
  { name: 'villa-marble', wrap: true, draw: drawVillaMarble, authored4x: true },
  { name: 'villa-damask', wrap: true, draw: drawVillaDamask, authored4x: true },
  { name: 'roof-copper', wrap: true, draw: drawRoofCopper, authored4x: true }
]
