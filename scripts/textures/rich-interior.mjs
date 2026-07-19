/**
 * RICH-HOUSE INTERIOR textures — the patrician houses' livable insides:
 * chevron oak parquet, raised-panel walnut wainscot, a crimson-and-gold
 * runner carpet, and the single door LEAF the openable double doors swing
 * (the old `door-noble` is the full closed double door painted onto a wall;
 * a swinging leaf needs one leaf's art on its own canvas).
 *
 * All tiles are seamless (`wrap: true`) except the leaf (cutout-style art,
 * `wrap: false`). Every texture is `authored4x` with REAL extra detail behind
 * `if (S >= 2)` / `if (S >= 4)`: structural sizes scale with S, fine detail
 * (joints, grain, weave) stays texel-sized. Unique mulberry32 seeds
 * (7730–7769 block — rich-house.mjs owns 7701–7722) — re-runs byte-identical.
 */
import { Img, hex, shade, mix, mulberry32 } from '../lib/spritegen.mjs'

/** Stable per-cell hash in [0,1) — same value at every S, so plank/panel tones
 *  are IDENTICAL across the three LODs (only detail differs). */
const h2 = (seed, a, b) => mulberry32((seed ^ ((a + 1) * 73856093) ^ ((b + 1) * 19349663)) | 0)()

// ── 1. parquet-noble — chevron oak parquet, waxed two-tone ──
const drawParquet = (S) => {
  const rnd = mulberry32(7730)
  const W = 32 * S
  const img = new Img(W, W)
  const oakA = hex('#8a6540')
  const oakB = hex('#9d7850')
  const joint = hex('#4a3620')
  const ROW = 8 * S // chevron band height (4 bands per tile)
  const P = 8 * S // diagonal plank pitch (W/P = 4 per diagonal → seamless)
  for (let y = 0; y < W; y++) {
    const row = Math.floor(y / ROW)
    for (let x = 0; x < W; x++) {
      // alternate rows mirror the diagonal → chevron (zigzag) parquet
      const diag = row % 2 === 0 ? x + y : x - y
      const dm = ((diag % P) + P) % P
      const plank = Math.floor(((diag % W) + W) % W / P)
      if (y % ROW === 0 || dm === 0) { // row seam + diagonal butt joints, texel-thin
        img.set(x, y, shade(joint, 0.9 + h2(7731, x, y) * 0.2))
        continue
      }
      const tone = 0.9 + h2(7732, row, plank + row * 17) * 0.22
      const base = h2(7733, row, plank) < 0.5 ? oakA : oakB
      let col = shade(base, tone * (1 + (rnd() - 0.5) * 0.05))
      if (dm === 1) col = shade(col, 1.1) // waxed arris catches light
      if (dm === P - 1) col = shade(col, 0.86) // AO into the joint
      if (y % ROW === ROW - 1) col = shade(col, 0.9)
      img.set(x, y, col)
    }
  }
  if (S >= 2) { // grain streaks running WITH each plank's diagonal
    for (let row = 0; row < 4; row++) {
      for (let k = 0; k < 10; k++) {
        const gx = Math.floor(h2(7734, row, k) * W)
        const gy = row * ROW + 1 + Math.floor(h2(7735, row, k) * (ROW - 2))
        const d = row % 2 === 0 ? 1 : -1
        const len = 3 * S
        for (let t = 0; t < len; t++) img.setWrap(gx + t, gy - d * t, shade(oakA, 0.82))
      }
    }
  }
  if (S >= 4) { // knots + wax-polish sparkle only resolvable at high detail
    for (let i = 0; i < 24; i++) {
      const x = Math.floor(rnd() * W), y = Math.floor(rnd() * W)
      img.setWrap(x, y, shade(oakA, 0.68))
      img.setWrap(x + 1, y, shade(oakA, 0.78))
      if (rnd() < 0.5) img.setWrap(x, y + 1, shade(oakB, 1.14))
    }
    for (let i = 0; i < 140; i++) {
      const x = Math.floor(rnd() * W), y = Math.floor(rnd() * W)
      const at = (xx, yy) => img.get(Math.round(xx), Math.round(yy))
      img.set(x, y, shade(at(x, y), 1.08))
    }
  }
  return img
}

// ── 2. wainscot-noble — raised-panel walnut wainscot with a gilt bead ──
const drawWainscot = (S) => {
  const rnd = mulberry32(7740)
  const W = 32 * S
  const img = new Img(W, W)
  const wood = hex('#4e3823')
  const gold = hex('#b8923a')
  const PW = 16 * S // one panel: 16×16 → 2×2 panels per tile
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    // stile/rail field: horizontal grain, per-row streaks
    const row = 0.93 + h2(7741, y, 0) * 0.12
    img.set(x, y, shade(wood, row * (1 + (rnd() - 0.5) * 0.05)))
  }
  for (let pv = 0; pv < 2; pv++) for (let pu = 0; pu < 2; pu++) {
    const x0 = pu * PW, y0 = pv * PW
    const m = 3 * S // stile width around each panel
    const tone = 0.95 + h2(7742, pu, pv) * 0.12
    // recessed bevel ring (shadow top/left, lit bottom/right — light from above)
    for (let y = y0 + m; y < y0 + PW - m; y++) for (let x = x0 + m; x < x0 + PW - m; x++) {
      const lx = x - x0 - m, ly = y - y0 - m, w = PW - 2 * m
      let c = shade(wood, tone * (1.02 + h2(7743, x >> 1, y >> 1) * 0.06))
      const edge = Math.min(lx, ly, w - 1 - lx, w - 1 - ly)
      if (edge === 0) c = shade(wood, lx === 0 || ly === 0 ? 0.6 : 1.28) // fielded bevel
      else if (edge < S) c = shade(c, 0.85) // bevel slope
      else c = shade(c, 1.06) // raised field proud of the frame
      img.set(x, y, c)
    }
    if (S >= 2) { // gilt bead line tracing the panel + vertical field grain
      for (let t = m - 1; t < PW - m + 1; t++) {
        if (t % (2 * S) < S) continue // beaded (dashed), not a solid gold ring
        img.setWrap(x0 + t, y0 + m - 1, shade(gold, 0.9))
        img.setWrap(x0 + t, y0 + PW - m, shade(gold, 0.7))
        img.setWrap(x0 + m - 1, y0 + t, shade(gold, 0.8))
        img.setWrap(x0 + PW - m, y0 + t, shade(gold, 0.8))
      }
      for (let k = 0; k < 4; k++) {
        const gx = x0 + m + S + Math.floor(h2(7744, pu * 2 + pv, k) * (PW - 2 * m - 2 * S))
        for (let y = y0 + m + S; y < y0 + PW - m - S; y += 1) {
          if ((y + k) % 3 === 0) img.set(gx, y, shade(wood, 0.9))
        }
      }
    }
    if (S >= 4) { // carved corner nailheads + a polish glint on the field
      for (const [cx, cy] of [[x0 + m, y0 + m], [x0 + PW - m - 1, y0 + m], [x0 + m, y0 + PW - m - 1], [x0 + PW - m - 1, y0 + PW - m - 1]]) {
        img.set(cx, cy, hex('#e8cc7a'))
      }
      img.set(x0 + PW / 2 - S, y0 + m + 2 * S, shade(wood, 1.35))
    }
  }
  if (S >= 4) { // fine long scratches across the stiles
    for (let k = 0; k < 14; k++) {
      const y = Math.floor(rnd() * W), x0 = Math.floor(rnd() * W), len = 3 + Math.floor(rnd() * 6)
      for (let t = 0; t < len; t++) {
        const at = (xx, yy) => img.get(((Math.round(xx) % W) + W) % W, ((Math.round(yy) % W) + W) % W)
        img.setWrap(x0 + t, y, shade(at(x0 + t, y), 0.92))
      }
    }
  }
  return img
}

// ── 3. carpet-noble — crimson runner, gold diamond trellis, navy accents ──
const drawCarpet = (S) => {
  const rnd = mulberry32(7750)
  const W = 32 * S
  const img = new Img(W, W)
  const field = hex('#77202c')
  const gold = hex('#c49a3c')
  const navy = hex('#2a3350')
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    // woven field: subtle alternate-row weft + noise
    const weft = y % 2 === 0 ? 1.0 : 0.93
    img.set(x, y, shade(field, weft * (1 + (rnd() - 0.5) * 0.06)))
  }
  const P = 16 * S // trellis pitch (2 diamonds per tile → seamless)
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const a = (x + y) % P, b = (((x - y) % P) + P) % P
    if (a === 0 || b === 0) img.set(x, y, shade(gold, 0.85 + h2(7751, x, y) * 0.25)) // trellis lines
    if (a === P / 2 && b === P / 2) { // quatrefoil knot at each diamond centre
      img.set(x, y, gold)
      img.setWrap(x - S, y, navy); img.setWrap(x + S, y, navy)
      img.setWrap(x, y - S, navy); img.setWrap(x, y + S, navy)
    }
  }
  if (S >= 2) { // gold lines get a lit thread + the diamonds tiny gold buds
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const a = (x + y) % P, b = (((x - y) % P) + P) % P
      if (a === 1 && b !== 0) img.set(x, y, shade(field, 0.8)) // shadow under the ridge
      if ((a === P / 2 + 2 * S && b === P / 2) || (a === P / 2 && b === P / 2 + 2 * S)) {
        img.set(x, y, shade(gold, 1.1))
      }
    }
  }
  if (S >= 4) { // pile flecks + worn patches where feet pass
    for (let i = 0; i < 300; i++) {
      const x = Math.floor(rnd() * W), y = Math.floor(rnd() * W)
      const at = (xx, yy) => img.get(Math.round(xx), Math.round(yy))
      img.set(x, y, shade(at(x, y), 0.94 + rnd() * 0.12))
    }
    for (let m = 0; m < 3; m++) {
      const mx = h2(7752, m, 1) * W, my = h2(7752, m, 2) * W, mr = 2.5 * S
      for (let dy = -mr; dy <= mr; dy++) for (let dx = -mr; dx <= mr; dx++) {
        if (Math.hypot(dx, dy) > mr) continue
        const at = (xx, yy) => img.get(((Math.round(xx) % W) + W) % W, ((Math.round(yy) % W) + W) % W)
        img.setWrap(mx + dx, my + dy, shade(at(mx + dx, my + dy), 1.05))
      }
    }
  }
  return img
}

// ── 4. door-noble-leaf — ONE leaf of the carved walnut double door ──
// (10:32 ≈ the 0.72 × 2.3 m leaf). Hinge edge LEFT, meeting-stile edge RIGHT:
// the gilded ring handle hangs by the right edge, strap hinges reach in from
// the left. The right leaf of a pair is the same box rotated π (its back face
// shows the same art), which mirrors the handle onto the stile side — correct.
const drawDoorLeaf = (S) => {
  const rnd = mulberry32(7760)
  const W = 10 * S, H = 32 * S
  const img = new Img(W, H)
  const wood = hex('#412c17')
  const gold = hex('#d2a63e')
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const board = 0.92 + h2(7761, Math.floor(x / (2 * S)), 0) * 0.14 // vertical boards
    img.set(x, y, shade(wood, board * (1 + (rnd() - 0.5) * 0.05)))
  }
  // edge stiles: lit hinge edge, shadowed meeting edge
  for (let y = 0; y < H; y++) {
    img.set(0, y, shade(wood, 1.12)); img.set(W - 1, y, shade(wood, 0.55))
    img.set(W - 2, y, shade(wood, 0.8))
  }
  // two recessed carved panels with a gilt diamond (as on door-noble)
  const panel = (y0, h) => {
    const x0 = 2 * S, w = 6 * S
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
      let c = shade(wood, 0.88 + h2(7762, x >> 1, y >> 1) * 0.08)
      if (x === x0 || y === y0) c = shade(wood, 0.55)
      if (x === x0 + w - 1 || y === y0 + h - 1) c = shade(wood, 1.25)
      img.set(x, y, c)
    }
    const cx = x0 + Math.floor(w / 2), cy = y0 + Math.floor(h / 2), r = 1.5 * S
    for (let d = -r; d <= r; d++) {
      img.set(cx + d, cy - (r - Math.abs(d)), shade(gold, 0.9))
      img.set(cx + d, cy + (r - Math.abs(d)), shade(gold, 0.7))
    }
    if (S >= 2) { img.set(cx, cy, hex('#f4dc8a')); img.set(cx + S, cy, shade(gold, 0.6)) }
    if (S >= 4) {
      for (const [dx, dy] of [[-r - 1, 0], [r + 1, 0], [0, -r - 1], [0, r + 1]]) {
        img.set(cx + dx, cy + dy, shade(wood, 1.3)) // engraved petals
      }
    }
  }
  panel(3 * S, 11 * S)
  panel(18 * S, 11 * S)
  // gilded ring handle by the meeting stile
  {
    const hx = W - 3 * S, hy = 16 * S, r = Math.max(1, 1.4 * S)
    for (let a = 0; a < 18; a++) {
      const th = (a / 18) * Math.PI * 2
      img.set(hx + Math.cos(th) * r, hy + Math.sin(th) * r, a < 9 ? hex('#f4dc8a') : shade(gold, 0.8))
    }
    img.set(hx, hy - r - 1, shade(gold, 0.65)) // mounting boss
  }
  if (S >= 2) { // strap hinges reaching in from the hinge edge, gilt rivets
    for (const hy of [5 * S, 27 * S]) {
      for (let t = 0; t < 5 * S; t++) {
        img.set(t, hy, hex('#24201a'))
        img.set(t, hy + 1, hex('#39332a'))
      }
      for (let rv = S; rv < 5 * S; rv += 2 * S) img.set(rv, hy, shade(gold, 0.9))
    }
  }
  if (S >= 4) { // wear polish around the handle + grain flecks
    const at = (xx, yy) => img.get(Math.round(xx), Math.round(yy))
    for (let i = 0; i < 40; i++) {
      const x = Math.floor(rnd() * W), y = Math.floor(rnd() * H)
      img.set(x, y, shade(at(x, y), 0.94 + rnd() * 0.12))
    }
    for (let i = 0; i < 10; i++) {
      const a = rnd() * Math.PI * 2, rr = 1.6 * S + rnd() * 1.5 * S
      const px = Math.round(W - 3 * S + Math.cos(a) * rr), py = Math.round(16 * S + Math.sin(a) * rr)
      if (px >= 0 && px < W && py >= 0 && py < H) img.set(px, py, shade(at(px, py), 1.12))
    }
  }
  return img
}

export const textures = [
  { name: 'parquet-noble', wrap: true, draw: drawParquet, authored4x: true },
  { name: 'wainscot-noble', wrap: true, draw: drawWainscot, authored4x: true },
  { name: 'carpet-noble', wrap: true, draw: drawCarpet, authored4x: true },
  { name: 'door-noble-leaf', wrap: false, draw: drawDoorLeaf, authored4x: true }
]
