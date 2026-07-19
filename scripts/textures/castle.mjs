/**
 * CASTLE textures — curtain wall, keep, gatehouse ironwork and royal heraldry.
 * A heavier, rougher masonry language than the rich district's ashlar: weathered
 * granite blocks, iron-studded gates, a portcullis cutout, purple-and-gold banners.
 *
 * Tiles are seamless (`wrap: true`); the gate, portcullis, banner and pennant are
 * non-tiling cutout/panel art (`wrap: false`). Every texture is `authored4x` with
 * real extra detail behind `if (S >= 2)` / `if (S >= 4)`. Unique mulberry32 seeds
 * (78xx block) — re-runs byte-identical.
 */
import { Img, hex, shade, mix, mulberry32 } from '../lib/spritegen.mjs'

/** Stable per-cell hash in [0,1) — same value at every S (see rich-house.mjs). */
const h2 = (seed, a, b) => mulberry32((seed ^ ((a + 1) * 73856093) ^ ((b + 1) * 19349663)) | 0)()

// ── 1/2. castle-stone — big weathered granite blocks (light / dark keep) ──
const drawCastleStone = (seed, baseCol, mossy) => (S) => {
  const rnd = mulberry32(seed)
  const W = 32 * S
  const img = new Img(W, W)
  const base = hex(baseCol)
  const joint = shade(base, 0.42)
  const CH = 8 * S, BW = 16 * S
  for (let y = 0; y < W; y++) {
    const c = Math.floor(y / CH)
    const off = (c % 2) * 8 * S
    for (let x = 0; x < W; x++) {
      const lx = (((x - off) % W) + W) % W
      const bi = Math.floor(lx / BW)
      // jagged joints: the vertical joint wobbles ±1px with y (rough-hewn, not sawn)
      const wob = S >= 2 ? Math.round(h2(seed + 1, Math.floor(y / S), bi) * 2 - 1) : 0
      const isJv = ((lx - wob) % BW + BW) % BW === 0
      const isJh = y % CH === 0
      if (isJv || isJh) { img.set(x, y, shade(joint, 0.85 + h2(seed + 2, x, y) * 0.3)); continue }
      const tone = 0.82 + h2(seed + 3, c, bi + c * 31) * 0.32 // strong per-block variance
      let col = shade(base, tone * (1 + (rnd() - 0.5) * 0.11)) // coarse granite grain
      if (y % CH === 1) col = shade(col, 1.12)
      if (y % CH === CH - 1) col = shade(col, 0.8)
      img.set(x, y, col)
    }
  }
  if (S >= 2) {
    // spall chips on block corners + tooling scars
    for (let i = 0; i < 14; i++) {
      const x = Math.floor(h2(seed + 4, i, 1) * W), y = Math.floor(h2(seed + 4, i, 2) * W)
      img.setWrap(x, y, shade(base, 0.6)); img.setWrap(x + 1, y, shade(base, 0.68))
      img.setWrap(x, y + 1, shade(base, 1.15))
    }
  }
  if (S >= 4) {
    // deep pitting + (curtain wall only) moss creeping out of the joints
    for (let i = 0; i < 240; i++) {
      const x = Math.floor(rnd() * W), y = Math.floor(rnd() * W)
      img.set(x, y, shade(img.get(x, y), rnd() < 0.5 ? 0.78 : 1.14))
    }
    if (mossy) for (let i = 0; i < 40; i++) {
      const jy = (1 + Math.floor(rnd() * 4)) * CH % W
      const x = Math.floor(rnd() * W)
      const g = mix(hex('#5c6b3e'), hex('#778550'), rnd())
      img.setWrap(x, jy + (rnd() < 0.5 ? 1 : -1), g)
      if (rnd() < 0.4) img.setWrap(x, jy + 2, shade(g, 0.85))
    }
  }
  return img
}

// ── 3. door-castle — iron-studded oak gate leaves ──
const drawDoorCastle = (S) => {
  const rnd = mulberry32(7803)
  const W = 28 * S, H = 32 * S
  const img = new Img(W, H)
  const oak = hex('#4b3823')
  const iron = hex('#2a2d33')
  const ironL = hex('#4d545e')
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const plank = Math.floor(x / (4 * S))
    const tone = 0.88 + h2(7813, plank, 0) * 0.2
    let col = shade(oak, tone * (1 + (rnd() - 0.5) * 0.07))
    if (x % (4 * S) === 0) col = shade(oak, 0.55) // plank joint
    img.set(x, y, col)
  }
  for (let y = 0; y < H; y++) { img.set(W / 2 - 1, y, shade(oak, 0.45)); img.set(W / 2, y, shade(oak, 1.05)) } // meeting stile
  // three iron bands across each leaf
  for (const by of [4 * S, 15 * S, 26 * S]) {
    for (let y = by; y < by + 2 * S; y++) for (let x = 0; x < W; x++) {
      img.set(x, y, y === by ? ironL : shade(iron, 0.9 + h2(7814, x, y) * 0.25))
    }
    if (S >= 2) for (let x = 2 * S; x < W; x += 4 * S) { // dome-head studs on the bands
      img.set(x, by + S, ironL); img.set(x - 1, by + S, shade(ironL, 1.3))
      img.set(x, by + S + 1, shade(iron, 0.6))
    }
  }
  if (S >= 2) { // field studs between the bands + ring pulls
    for (let gy = 9 * S; gy <= 21 * S; gy += 12 * S) for (let x = 4 * S; x < W; x += 6 * S) {
      img.set(x, gy, ironL); img.set(x, gy + 1, shade(iron, 0.7))
    }
    for (const hx of [W / 2 - 4 * S, W / 2 + 4 * S]) {
      const hy = 20 * S, r = Math.max(1, 1.6 * S)
      for (let a = 0; a < 22; a++) {
        const th = (a / 22) * Math.PI * 2
        img.set(hx + Math.cos(th) * r, hy + Math.sin(th) * r, a < 11 ? ironL : shade(iron, 0.75))
      }
    }
  }
  if (S >= 4) { // rust weep below every band + axe scars near the sill
    for (const by of [4 * S, 15 * S, 26 * S]) for (let i = 0; i < 22; i++) {
      const x = Math.floor(rnd() * W), len = 1 + Math.floor(rnd() * 3 * S)
      for (let t = 0; t < len; t++) {
        const c = img.get(x, by + 2 * S + t)
        if (c[3] > 0) img.set(x, by + 2 * S + t, mix(c, hex('#6b4526'), 0.35 * (1 - t / len)))
      }
    }
    for (let i = 0; i < 10; i++) {
      const x = Math.floor(rnd() * W), y = H - 1 - Math.floor(rnd() * 5 * S)
      img.set(x, y, shade(oak, 1.3)); img.set(x + 1, y, shade(oak, 0.6))
    }
  }
  return img
}

// ── 4. portcullis — iron lattice CUTOUT (transparent gaps), spiked feet ──
const drawPortcullis = (S) => {
  const rnd = mulberry32(7804)
  const W = 24 * S, H = 24 * S
  const img = new Img(W, H)
  const iron = hex('#33373d')
  const ironL = hex('#5a616b')
  const bar = 2 * S, P = 8 * S
  // vertical bars (with pointed bottom tips) + horizontal bars
  for (let x = S; x < W; x += P) {
    for (let y = 0; y < H - 3 * S; y++) for (let b = 0; b < bar; b++) {
      img.set(x + b, y, b === 0 ? ironL : shade(iron, 0.9 + h2(7814, x + b, y) * 0.2))
    }
    img.tri(x, H - 3 * S, x + bar, H - 3 * S, x + bar / 2, H - 1, iron) // spike tip
    img.set(x + bar / 2, H - 2, ironL)
  }
  for (let y = S; y < H - 4 * S; y += P) {
    for (let x = 0; x < W; x++) for (let b = 0; b < bar; b++) {
      const cur = img.get(x, y + b)
      img.set(x, y + b, b === 0 ? ironL : cur[3] > 0 ? shade(iron, 0.7) : shade(iron, 0.9 + h2(7815, x, y + b) * 0.2))
    }
  }
  if (S >= 2) { // forged rivets at every crossing
    for (let x = S; x < W; x += P) for (let y = S; y < H - 4 * S; y += P) {
      img.set(x + bar / 2, y + bar / 2, hex('#7c848e'))
      img.set(x + bar / 2 + 1, y + bar / 2 + 1, shade(iron, 0.5))
    }
  }
  if (S >= 4) { // rust bloom running down the verticals
    for (let i = 0; i < 46; i++) {
      const gx = S + Math.floor(rnd() * 3) * P + Math.floor(rnd() * bar)
      const gy = Math.floor(rnd() * (H - 3 * S))
      const c = img.get(gx, gy)
      if (c[3] > 0) img.set(gx, gy, mix(c, hex('#7a4e28'), 0.4))
    }
  }
  img.outline([12, 12, 14, 255])
  return img
}

// ── 5. banner-castle — royal purple, gold border, triple-point crown ──
const drawBannerCastle = (S) => {
  const rnd = mulberry32(7805)
  const W = 20 * S, H = 36 * S
  const img = new Img(W, H)
  const field = hex('#4a2a66')
  const gold = hex('#d2a63e')
  const x0 = 2 * S, x1 = 18 * S, yEnd = 33 * S
  for (let y = 0; y < yEnd; y++) for (let x = x0; x < x1; x++) {
    const fold = 1 + 0.09 * Math.sin(((x - x0) / (x1 - x0)) * Math.PI * 3)
    img.set(x, y, shade(field, fold * (1 - (y / yEnd) * 0.12)))
  }
  // gold border along the silhouette + hanging sleeve
  const solid = (x, y) => x >= 0 && y >= 0 && x < W && y < H && img.get(x, y)[3] > 0
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!solid(x, y)) continue
    if (!solid(x - 1, y) || !solid(x + 1, y) || !solid(x, y - 1) || !solid(x, y + 1))
      img.set(x, y, shade(gold, 0.9 + h2(7815, x, y) * 0.2))
  }
  for (let x = x0; x < x1; x++) img.set(x, 1, shade(field, 0.7))
  // crown: band + three points + cross-pattée hint
  const cy = 14 * S, cx = 10 * S
  for (let y = cy; y < cy + 2.4 * S; y++) for (let x = cx - 4 * S; x <= cx + 4 * S; x++) img.set(x, y, shade(gold, 1 - (y - cy) / (6 * S)))
  for (const px of [-4, 0, 4]) {
    img.tri(cx + px * S - 1.4 * S, cy, cx + px * S + 1.4 * S, cy, cx + px * S, cy - 3.2 * S, gold)
  }
  if (S >= 2) { // pearls on the points + ruby in the band
    for (const px of [-4, 0, 4]) img.set(cx + px * S, cy - 3.2 * S, hex('#f8ecc2'))
    img.set(cx, cy + S, hex('#b02434')); img.set(cx - 1, cy + S, hex('#e05a68'))
    img.set(cx - 2.5 * S, cy + S, hex('#3a6ab0')) // sapphire
    img.set(cx + 2.5 * S, cy + S, hex('#3a6ab0'))
  }
  if (S >= 4) { // damask fleur pattern in the field + thread noise
    for (let gy = 4 * S; gy < yEnd - 3 * S; gy += 6 * S) for (let gx = x0 + 3 * S; gx < x1 - 2 * S; gx += 6 * S) {
      if (Math.abs(gx - cx) < 5 * S && Math.abs(gy - cy) < 5 * S) continue // keep the crown clear
      img.set(gx, gy, shade(field, 1.35)); img.set(gx, gy - 1, shade(field, 1.2)); img.set(gx - 1, gy, shade(field, 1.2)); img.set(gx + 1, gy, shade(field, 1.2))
    }
    for (let i = 0; i < 300; i++) {
      const x = Math.floor(rnd() * W), y = Math.floor(rnd() * H)
      const c = img.get(x, y)
      if (c[3] > 0) img.set(x, y, shade(c, 0.95 + rnd() * 0.1))
    }
  }
  img.outline([20, 12, 26, 255])
  return img
}

// ── 6. pennant-castle — swallow pennon for the tower tops ──
const drawPennant = (S) => {
  const rnd = mulberry32(7806)
  const W = 18 * S, H = 10 * S
  const img = new Img(W, H)
  const purple = hex('#4a2a66')
  const gold = hex('#d2a63e')
  // triangle: hoist at x=0 (full height) tapering to a point at x=W-1
  for (let x = 0; x < W - 1; x++) {
    const half = (H / 2) * (1 - x / (W - 1))
    for (let y = Math.ceil(H / 2 - half); y < H / 2 + half; y++) {
      const wave = 1 + 0.1 * Math.sin((x / W) * Math.PI * 2.5)
      img.set(x, y, shade(y < H / 2 ? gold : purple, wave))
    }
  }
  if (S >= 2) { // stitched centre seam + hoist rings
    for (let x = 0; x < W - 2; x += 2) img.set(x, H / 2, shade(gold, 0.65))
    img.set(0, 1, hex('#7c848e')); img.set(0, H - 2, hex('#7c848e'))
  }
  if (S >= 4) { // frayed fly edge
    for (let i = 0; i < 6; i++) {
      const x = W - 2 - Math.floor(rnd() * 3 * S)
      const half = (H / 2) * (1 - x / (W - 1))
      img.set(x, Math.round(H / 2 - half), [0, 0, 0, 0])
    }
  }
  img.outline([20, 14, 8, 255])
  return img
}

// ── 7. velvet-royal — crushed crimson velvet for the throne's upholstery ──
const drawVelvet = (S) => {
  const rnd = mulberry32(7807)
  const W = 16 * S
  const img = new Img(W, W)
  const base = hex('#8e1f30')
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    // nap sheen: two soft wrapped waves (integer cycle counts → seamless)
    const sheen = 1 + 0.14 * Math.sin((y / W) * Math.PI * 4) + 0.08 * Math.sin(((x + y * 0.5) / W) * Math.PI * 6)
    img.set(x, y, shade(base, sheen * (1 + (rnd() - 0.5) * 0.05)))
  }
  if (S >= 2) { // crush marks — darker pressed patches where the pile lies flat
    for (let m = 0; m < 6; m++) {
      const mx = h2(7817, m, 1) * W, my = h2(7817, m, 2) * W, mr = (1.5 + h2(7817, m, 3) * 2) * S
      for (let dy = -mr; dy <= mr; dy++) for (let dx = -mr; dx <= mr; dx++) {
        if (Math.hypot(dx, dy) > mr) continue
        const at = (xx, yy) => img.get(((Math.round(xx) % W) + W) % W, ((Math.round(yy) % W) + W) % W)
        img.setWrap(mx + dx, my + dy, shade(at(mx + dx, my + dy), 0.86))
      }
    }
  }
  if (S >= 4) { // pile catch-lights + fine thread noise
    for (let i = 0; i < 260; i++) {
      const x = Math.floor(rnd() * W), y = Math.floor(rnd() * W)
      const at = (xx, yy) => img.get(Math.round(xx), Math.round(yy))
      img.set(x, y, shade(at(x, y), rnd() < 0.3 ? 1.22 : 0.95 + rnd() * 0.1))
    }
  }
  return img
}

// ── 8. carpet-throne — the crimson runner to the dais: gold side borders along
//     the x edges, a crowned-diamond motif column down the middle. Tiles along
//     its RUN (y); lay it with repeat (1, N). ──
const drawCarpetThrone = (S) => {
  const rnd = mulberry32(7808)
  const W = 20 * S, H = 24 * S
  const img = new Img(W, H)
  const field = hex('#71182a')
  const gold = hex('#c9a03a')
  const edge = hex('#3a1016')
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const weave = 0.94 + h2(7818, x, y) * 0.12 // coarse wool weave
    let col = shade(field, weave)
    if (x < S || x >= W - S) col = shade(edge, 0.9 + h2(7818, x + 7, y) * 0.2) // bound edges
    else if ((x >= 2 * S && x < 3 * S) || (x >= W - 3 * S && x < W - 2 * S)) col = shade(gold, 0.85 + h2(7819, x, y) * 0.25) // gold border bands
    img.set(x, y, col)
  }
  // motif column: a gold diamond every half-tile, seam-safe (centres at 1/4, 3/4)
  for (const my of [H / 4, (3 * H) / 4]) {
    const cx = W / 2, r = 2.5 * S
    for (let d = -r; d <= r; d++) {
      img.setWrap(cx + d, my - (r - Math.abs(d)), shade(gold, 1.0))
      img.setWrap(cx + d, my + (r - Math.abs(d)), shade(gold, 0.78))
    }
    if (S >= 2) { // crown chevrons inside each diamond + border pinstripes
      for (const px of [-1.2 * S, 0, 1.2 * S]) img.setWrap(cx + px, my, shade(gold, 1.2))
      img.setWrap(cx, my - S, hex('#e8d48a'))
    }
  }
  if (S >= 2) for (let y = 0; y < H; y++) { // pinstripe inside each gold band
    img.set(3.5 * S, y, shade(field, 1.25)); img.set(W - 3.5 * S - 1, y, shade(field, 1.25))
  }
  if (S >= 4) { // worn pile down the walking line + fringe shadow at the edges
    for (let i = 0; i < 220; i++) {
      const x = Math.floor(W / 2 + (rnd() - 0.5) * 8 * S), y = Math.floor(rnd() * H)
      const at = (xx, yy) => img.get(Math.round(xx), Math.round(yy))
      const c = at(x, y)
      if (c[3] > 0) img.set(x, y, shade(c, 1.06))
    }
    for (let y = 0; y < H; y++) if (h2(7820, 3, y) < 0.3) { img.set(S, y, shade(edge, 1.3)); img.set(W - S - 1, y, shade(edge, 1.3)) }
  }
  return img
}

export const textures = [
  { name: 'castle-stone', wrap: true, draw: drawCastleStone(7801, '#8a847a', true), authored4x: true },
  { name: 'castle-stone-dark', wrap: true, draw: drawCastleStone(7802, '#6b6862', false), authored4x: true },
  { name: 'door-castle', wrap: false, draw: drawDoorCastle, authored4x: true },
  { name: 'portcullis', wrap: false, draw: drawPortcullis, authored4x: true },
  { name: 'banner-castle', wrap: false, draw: drawBannerCastle, authored4x: true },
  { name: 'pennant-castle', wrap: false, draw: drawPennant, authored4x: true },
  { name: 'velvet-royal', wrap: true, draw: drawVelvet, authored4x: true },
  { name: 'carpet-throne', wrap: true, draw: drawCarpetThrone, authored4x: true }
]
