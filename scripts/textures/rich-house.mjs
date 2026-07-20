/**
 * RICH-DISTRICT textures — patrician townhouses, noble fountain, marble & heraldry.
 * A NEW design language, clearly wealthier than the fachwerk town: dressed ashlar,
 * fine tinted plaster, carved dark timber, steep slate, leaded glass, gilded doors.
 *
 * All tiles are seamless (`wrap: true`, edge marks via setWrap); the door and the
 * banners are non-tiling art (`wrap: false`). Every texture is `authored4x` with
 * REAL extra detail behind `if (S >= 2)` / `if (S >= 4)`: structural sizes scale
 * with S, fine detail (joints, cracks, glints) stays texel-sized. Unique
 * mulberry32 seeds (77xx block) — re-runs are byte-identical.
 */
import { Img, hex, shade, mix, mulberry32 } from '../lib/spritegen.mjs'

/** Stable per-cell hash in [0,1) — same value at every S, so block tones and
 *  emblem positions are IDENTICAL across the three LODs (only detail differs). */
const h2 = (seed, a, b) => mulberry32((seed ^ ((a + 1) * 73856093) ^ ((b + 1) * 19349663)) | 0)()

// ── 1. stone-ashlar — pale dressed sandstone, tight joints (plinths, quoins) ──
const drawAshlar = (S) => {
  const rnd = mulberry32(7701)
  const W = 32 * S
  const img = new Img(W, W)
  const base = hex('#b4a88f')
  const joint = hex('#6b604d')
  const CH = 8 * S // course height ×4 courses
  const BW = 16 * S // block width ×2 per course, staggered half a block
  for (let y = 0; y < W; y++) {
    const c = Math.floor(y / CH)
    const off = (c % 2) * 8 * S
    for (let x = 0; x < W; x++) {
      const lx = (((x - off) % W) + W) % W
      const bi = Math.floor(lx / BW)
      if (lx % BW === 0 || y % CH === 0) { // 1px joint — texel-sized at every S
        img.set(x, y, shade(joint, 0.9 + h2(7711, x, y) * 0.2))
        continue
      }
      const tone = 0.9 + h2(7712, c, bi + c * 31) * 0.2 // per-block tone
      let col = shade(base, tone * (1 + (rnd() - 0.5) * 0.05))
      if (y % CH === 1) col = shade(col, 1.1) // dressed top edge catches light
      if (y % CH === CH - 1) col = shade(col, 0.86) // AO under the joint
      if (S >= 2 && lx % BW === 1) col = shade(col, 1.05) // left arris highlight
      img.set(x, y, col)
    }
  }
  if (S >= 2) {
    // diagonal chisel tooling — 6 short strokes per block face
    for (let c = 0; c < 4; c++) for (let b = 0; b < 2; b++) {
      for (let k = 0; k < 6; k++) {
        const bx = ((c % 2) * 8 + b * 16) * S + 2 * S + Math.floor(h2(7713, c * 16 + b * 8 + k, 1) * 11 * S)
        const by = c * CH + 2 * S + Math.floor(h2(7713, c * 16 + b * 8 + k, 2) * 5 * S)
        for (let t = 0; t < 3; t++) img.setWrap(bx + t, by + t, shade(base, 0.9))
      }
    }
  }
  if (S >= 4) {
    // weather pitting: dark pin-pricks with a lit lip below
    for (let i = 0; i < 220; i++) {
      const x = Math.floor(rnd() * W), y = Math.floor(rnd() * W)
      if (y % CH === 0) continue
      img.setWrap(x, y, shade(base, 0.72))
      if (rnd() < 0.6) img.setWrap(x, y + 1, shade(base, 1.12))
    }
  }
  return img
}

// ── 2/3. plaster-noble — fine tinted stucco (ivory A / sage B) ──
const drawPlaster = (seed, baseCol) => (S) => {
  const rnd = mulberry32(seed)
  const W = 32 * S
  const img = new Img(W, W)
  const base = hex(baseCol)
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    img.set(x, y, shade(base, 1 + (rnd() - 0.5) * 0.045)) // fine float finish
  }
  // large soft weather mottles (positions from the S-stable hash → identical
  // placement at every LOD)
  for (let m = 0; m < 5; m++) {
    const mx = h2(seed, m, 3) * W, my = h2(seed, m, 4) * W, mr = (3 + h2(seed, m, 5) * 4) * S
    for (let dy = -mr; dy <= mr; dy++) for (let dx = -mr; dx <= mr; dx++) {
      const d = Math.hypot(dx, dy) / mr
      if (d > 1) continue
      const px = Math.round(mx + dx), py = Math.round(my + dy)
      const c = img.get(((px % W) + W) % W, ((py % W) + W) % W)
      img.setWrap(px, py, shade(c, 1 - 0.05 * (1 - d)))
    }
  }
  if (S >= 2) {
    // incised lozenge scribing — the faint stucco relief only rich houses get
    const P = 16 * S
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const a = (x + y) % P, b = (((x - y) % P) + P) % P
      if (a === 0 || b === 0) img.set(x, y, shade(img.get(x, y), 0.94))
      if (a === 1 || b === 1) img.set(x, y, shade(img.get(x, y), 1.05))
    }
  }
  if (S >= 4) {
    // hairline cracks — two seeded random walks, texel-thin
    for (let cIdx = 0; cIdx < 2; cIdx++) {
      let x = h2(seed, cIdx, 6) * W, y = h2(seed, cIdx, 7) * W
      let dir = h2(seed, cIdx, 8) * Math.PI * 2
      for (let t = 0; t < 18 * S; t++) {
        img.setWrap(x, y, shade(base, 0.82))
        dir += (rnd() - 0.5) * 0.7
        x += Math.cos(dir); y += Math.sin(dir)
      }
    }
    for (let i = 0; i < 260; i++) { // sand-grain sparkle
      const x = Math.floor(rnd() * W), y = Math.floor(rnd() * W)
      img.set(x, y, shade(img.get(x, y), rnd() < 0.5 ? 0.95 : 1.05))
    }
  }
  return img
}

// ── 4. timber-carved — dark walnut with a carved gilt-studded lozenge grid ──
const drawTimberCarved = (S) => {
  const rnd = mulberry32(7704)
  const W = 16 * S
  const img = new Img(W, W)
  const base = hex('#43301d')
  const gold = hex('#d2a63e')
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    // horizontal grain: per-row tone + streaks
    const row = 0.94 + h2(7714, y, 0) * 0.12
    img.set(x, y, shade(base, row * (1 + (rnd() - 0.5) * 0.06)))
  }
  // carved lozenge lattice: chip-carved grooves (shadow above-left, light below-right)
  const P = 8 * S
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const a = (x + y) % P, b = (((x - y) % P) + P) % P
    if (a === 0 || b === 0) img.set(x, y, shade(img.get(x, y), 0.72)) // groove
    if (a === 1 || b === 1) img.set(x, y, shade(img.get(x, y), 1.22)) // lit chip face
  }
  // gilded stud at every lattice crossing
  for (let v = 0; v < 4; v++) for (let u = 0; u < 4; u++) {
    const cx = ((u * 8 + (v % 2) * 0 + 4) % 16) * S, cy = (v * 4 + 2) * 2 * S
    if ((cx + cy) % P !== 0 && true) { /* keep studs on diamond centres below */ }
  }
  // diamond centres sit where a≈P/2 && b≈P/2 → solve: x+y ≡ P/2, x−y ≡ P/2 (mod P)
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const a = (x + y) % P, b = (((x - y) % P) + P) % P
    if (a === P / 2 && b === P / 2) {
      img.set(x, y, gold)
      if (S >= 2) {
        img.setWrap(x - 1, y, shade(gold, 0.7)); img.setWrap(x + 1, y, shade(gold, 0.7))
        img.setWrap(x, y - 1, hex('#f4dc8a')); img.setWrap(x, y + 1, shade(gold, 0.55))
      }
      if (S >= 4) { // faceted stud with a hot glint
        img.setWrap(x - 1, y - 1, shade(gold, 1.1)); img.setWrap(x + 1, y + 1, shade(gold, 0.5))
        img.setWrap(x, y - 2, hex('#fff2c0'))
      }
    }
  }
  if (S >= 4) { // fine long grain scratches
    for (let k = 0; k < 20; k++) {
      const y = Math.floor(rnd() * W), x0 = Math.floor(rnd() * W), len = 4 + Math.floor(rnd() * 8)
      for (let t = 0; t < len; t++) img.setWrap(x0 + t, y, shade(img.get(((x0 + t) % W + W) % W, y), 0.9))
    }
  }
  return img
}

// ── 5. roof-slate — steep blue-grey slate courses, staggered, lichen at 4x ──
const drawSlate = (S) => {
  const rnd = mulberry32(7705)
  const W = 32 * S
  const img = new Img(W, W)
  const under = hex('#2c3138')
  const slate = hex('#5b6572')
  img.rect(0, 0, W, W, under)
  const CH = 8 * S, SW = 8 * S
  for (let c = 0; c < 4; c++) {
    const off = (c % 2) * 4 * S
    for (let k = -1; k <= 4; k++) {
      const x0 = k * SW + off
      const tone = 0.85 + h2(7715, c, k + c * 17) * 0.3
      const hueT = h2(7716, c, k) // some slates drift green/purple — real slate does
      const col = hueT < 0.2 ? mix(slate, hex('#5d6b5e'), 0.5) : hueT > 0.85 ? mix(slate, hex('#655d70'), 0.5) : slate
      for (let y = c * CH; y < (c + 1) * CH - 1; y++) {
        const yy = y - c * CH
        for (let x = x0; x < x0 + SW - 1; x++) {
          // clipped lower corners → each slate reads as a shaped tile
          const lx = x - x0
          if (yy >= CH - 2 && (lx < (CH - yy) || lx >= SW - 1 - (CH - yy))) continue
          let px = shade(col, tone * (1 - yy / CH * 0.18))
          if (yy === 0) px = shade(px, 1.18) // lit top edge
          img.setWrap(x, y, px)
        }
      }
      if (S >= 2) { // chipped edge + vertical riven grain per slate
        const chips = 2 + Math.floor(h2(7717, c, k) * 3)
        for (let i = 0; i < chips; i++) {
          const cxp = x0 + 1 + Math.floor(h2(7718, c * 8 + k, i) * (SW - 3))
          img.setWrap(cxp, (c + 1) * CH - 2, under)
        }
        for (let i = 0; i < 3; i++) {
          const gx = x0 + 1 + Math.floor(h2(7719, c * 8 + k, i) * (SW - 3))
          for (let y = c * CH + 1; y < (c + 1) * CH - 2; y++) img.setWrap(gx, y, shade(col, tone * 0.9))
        }
      }
    }
  }
  if (S >= 4) {
    // lichen colonies + mica sparkle — only resolvable at high detail
    for (let i = 0; i < 26; i++) {
      const x = Math.floor(rnd() * W), y = Math.floor(rnd() * W)
      const lich = mix(hex('#7d8a52'), hex('#93a06a'), rnd())
      img.setWrap(x, y, lich); if (rnd() < 0.7) img.setWrap(x + 1, y, shade(lich, 0.85))
      if (rnd() < 0.5) img.setWrap(x, y + 1, shade(lich, 0.9))
    }
    for (let i = 0; i < 60; i++) {
      const x = Math.floor(rnd() * W), y = Math.floor(rnd() * W)
      img.set(x, y, shade(img.get(x, y), 1.15))
    }
  }
  return img
}

// ── 6. glass-leaded — diamond-quarried panes, candlelit from inside ──
const drawLeadedGlass = (S) => {
  const rnd = mulberry32(7706)
  const W = 16 * S
  const img = new Img(W, W)
  const lead = hex('#2b2620')
  const P = 8 * S
  const K = 64 * P
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const a = (x + y) % P, b = (x - y + K) % P
    if (a === 0 || b === 0) { img.set(x, y, lead); continue } // lead cames, texel-thin
    const u = Math.floor((x + y) / P), v = Math.floor((x - y + K) / P)
    // per-quarry tint: mostly DIM umber glass, a few candle-lit panes — a window,
    // not gold plate
    const t = h2(7720, u, v)
    let warm = mix(hex('#5e4420'), hex('#a67a2e'), t)
    if (t > 0.78) warm = mix(warm, hex('#e2b45c'), 0.7) // the lit pane
    // interior candle glow: brightest at tile centre
    const d = Math.hypot(x - W / 2, y - W / 2) / (W / 2)
    let col = shade(warm, 1.0 - d * 0.28)
    if (S >= 2 && a < P * 0.34 && b < P * 0.34) col = mix(col, hex('#cdd6e4'), 0.4) // cool sky reflection per pane
    if (S >= 2 && a === P - 1) col = shade(col, 0.8) // came shadow
    img.set(x, y, col)
  }
  if (S >= 4) {
    for (let i = 0; i < 40; i++) { // hand-blown seed bubbles + solder blobs
      const x = Math.floor(rnd() * W), y = Math.floor(rnd() * W)
      const c = img.get(x, y)
      if (c[3] > 0 && !(c[0] === lead[0] && c[1] === lead[1])) img.set(x, y, shade(c, 1.2))
    }
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const a = (x + y) % P, b = (x - y + K) % P
      if ((a === 0 && b === 0)) { img.set(x, y, shade(lead, 1.5)) } // solder joints glint
    }
  }
  return img
}

// ── 7. door-noble — carved walnut double door, gilded fittings ──
const drawDoorNoble = (S) => {
  const rnd = mulberry32(7707)
  const W = 24 * S, H = 32 * S
  const img = new Img(W, H)
  const wood = hex('#412c17')
  const gold = hex('#d2a63e')
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const colTone = 0.92 + h2(7721, Math.floor(x / (2 * S)), 0) * 0.14 // vertical grain boards
    img.set(x, y, shade(wood, colTone * (1 + (rnd() - 0.5) * 0.05)))
  }
  // centre meeting stile
  for (let y = 0; y < H; y++) { img.set(W / 2 - 1, y, shade(wood, 0.6)); img.set(W / 2, y, shade(wood, 1.08)) }
  // recessed carved panels — two per leaf
  const panel = (x0, y0, w, h) => {
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
      let c = shade(wood, 0.88 + h2(7722, x >> 1, y >> 1) * 0.08)
      if (x === x0 || y === y0) c = shade(wood, 0.55) // recessed: shadow top/left
      if (x === x0 + w - 1 || y === y0 + h - 1) c = shade(wood, 1.25) // lit bottom/right
      img.set(x, y, c)
    }
    // carved gold-leaf diamond at panel centre
    const cx = x0 + Math.floor(w / 2), cy = y0 + Math.floor(h / 2), r = 2 * S
    for (let d = -r; d <= r; d++) {
      img.set(cx + d, cy - (r - Math.abs(d)), shade(gold, 0.9))
      img.set(cx + d, cy + (r - Math.abs(d)), shade(gold, 0.7))
    }
    if (S >= 2) { img.set(cx, cy, hex('#f4dc8a')); img.set(cx + 1, cy, shade(gold, 0.6)) }
    if (S >= 4) { // engraved petals around the diamond
      for (const [dx, dy] of [[-r - 1, 0], [r + 1, 0], [0, -r - 1], [0, r + 1]])
        img.set(cx + dx, cy + dy, shade(wood, 1.3))
    }
  }
  for (const lx of [2 * S, 14 * S]) { panel(lx, 3 * S, 8 * S, 11 * S); panel(lx, 18 * S, 8 * S, 11 * S) }
  // gilded ring handles beside the meeting stile
  for (const hx of [W / 2 - 3 * S, W / 2 + 3 * S]) {
    const hy = 16 * S, r = Math.max(1, 1.5 * S)
    for (let a = 0; a < 20; a++) {
      const th = (a / 20) * Math.PI * 2
      img.set(hx + Math.cos(th) * r, hy + Math.sin(th) * r, a < 10 ? hex('#f4dc8a') : shade(gold, 0.8))
    }
    img.set(hx, hy - r - 1, shade(gold, 0.65)) // mounting boss
  }
  if (S >= 2) { // wrought strap hinges with gilt rivets
    for (const hy of [5 * S, 27 * S]) for (const [x0, dir] of [[0, 1], [W - 1, -1]]) {
      for (let t = 0; t < 9 * S; t++) {
        img.set(x0 + dir * t, hy, hex('#24201a'))
        img.set(x0 + dir * t, hy + 1, hex('#39332a'))
      }
      for (let rv = 2; rv < 9 * S; rv += 3 * S) img.set(x0 + dir * rv, hy, shade(gold, 0.9))
    }
  }
  if (S >= 4) { // wear polish around the handles + fine grain streaks
    for (let i = 0; i < 90; i++) {
      const x = Math.floor(rnd() * W), y = Math.floor(rnd() * H)
      img.set(x, y, shade(img.get(x, y), 0.93 + rnd() * 0.14))
    }
    for (const hx of [W / 2 - 3 * S, W / 2 + 3 * S]) {
      for (let i = 0; i < 14; i++) {
        const a = rnd() * Math.PI * 2, rr = 2 * S + rnd() * 2 * S
        const px = Math.round(hx + Math.cos(a) * rr), py = Math.round(16 * S + Math.sin(a) * rr)
        if (px >= 0 && px < W && py >= 0 && py < H) img.set(px, py, shade(img.get(px, py), 1.12))
      }
    }
  }
  return img
}

// ── 8/9. heraldic banners — swallowtail, gold border; sun (A) / moon+star (B) ──
const drawBanner = (seed, fieldCol, borderCol, emblem) => (S) => {
  const rnd = mulberry32(seed)
  const W = 20 * S, H = 36 * S
  const img = new Img(W, H)
  const field = hex(fieldCol)
  const border = hex(borderCol)
  const x0 = 2 * S, x1 = 18 * S, yEnd = 32 * S, notch = 26 * S
  for (let y = 0; y < yEnd; y++) for (let x = x0; x < x1; x++) {
    if (y > notch) { // swallowtail cut
      const t = (y - notch) / (yEnd - notch)
      if (Math.abs(x - W / 2) < t * 6 * S) continue
    }
    // cloth fold shading — three soft vertical waves + bottom weight
    const fold = 1 + 0.09 * Math.sin(((x - x0) / (x1 - x0)) * Math.PI * 3)
    let col = shade(field, fold * (1 - (y / yEnd) * 0.12))
    img.set(x, y, col)
  }
  // gold border: trace the silhouette edge
  const solid = (x, y) => x >= 0 && y >= 0 && x < W && y < H && img.get(x, y)[3] > 0
  const edge = []
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!solid(x, y)) continue
    if (!solid(x - 1, y) || !solid(x + 1, y) || !solid(x, y - 1) || !solid(x, y + 1)) edge.push([x, y])
  }
  for (const [x, y] of edge) img.set(x, y, shade(border, 0.9 + h2(seed, x, y) * 0.2))
  // hanging sleeve along the top
  for (let x = x0; x < x1; x++) { img.set(x, 0, shade(border, 1.1)); img.set(x, 1, shade(field, 0.7)) }
  emblem(img, S, rnd)
  if (S >= 2) { // border inner pinstripe + fringe knots on the tails
    for (const [x, y] of edge) {
      if (y > 2 && img.get(x, y - 1)[3] > 0 && y % (2 * S) === 0) img.set(x, y, hex('#f4dc8a'))
    }
  }
  if (S >= 4) { // woven thread noise over the field
    for (let i = 0; i < 320; i++) {
      const x = Math.floor(rnd() * W), y = Math.floor(rnd() * H)
      const c = img.get(x, y)
      if (c[3] > 0) img.set(x, y, shade(c, 0.95 + rnd() * 0.1))
    }
  }
  img.outline([24, 16, 10, 255])
  return img
}

/** Sun-in-splendour — gold disc + rays (house A, crimson field). */
const emblemSun = (img, S, rnd) => {
  const gold = hex('#e0b53f')
  const cx = 10 * S, cy = 13 * S, r = 3.5 * S
  for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    if (dx * dx + dy * dy > r * r) continue
    const lit = 1 + (-dx - dy) / (r * 2.6)
    img.set(cx + dx, cy + dy, shade(gold, lit))
  }
  for (let k = 0; k < 8; k++) { // 8 rays
    const a = (k / 8) * Math.PI * 2
    for (let t = r + 1; t <= r + 2.6 * S; t++) {
      img.set(cx + Math.cos(a) * t, cy + Math.sin(a) * t, shade(gold, 1 - (t - r) / (4 * S)))
    }
  }
  if (S >= 2) { // the heraldic FACE — eyes + mouth only resolve at 2x
    img.set(cx - S, cy - S * 0.8, hex('#5a3a10')); img.set(cx + S, cy - S * 0.8, hex('#5a3a10'))
    for (let d = -S; d <= S; d++) img.set(cx + d, cy + S, hex('#7a5216'))
  }
  if (S >= 4) { // wavy alternate rays + a specular crown point
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2 + Math.PI / 8
      for (let t = r + 1; t <= r + 1.8 * S; t++) {
        const wob = Math.sin(t * 1.7) * 0.8
        img.set(cx + Math.cos(a) * t - Math.sin(a) * wob, cy + Math.sin(a) * t + Math.cos(a) * wob, shade(gold, 0.85))
      }
    }
    img.set(cx - S, cy - 2 * S, hex('#fff4c8'))
  }
}

/** Crescent + mullet — silver on deep blue (house B). */
const emblemMoon = (img, S, rnd) => {
  const silver = hex('#ccd4de')
  const cx = 10 * S, cy = 14 * S, r = 4 * S
  for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    if (dx * dx + dy * dy > r * r) continue
    if ((dx - 2.2 * S) * (dx - 2.2 * S) + dy * dy <= (r * 0.78) * (r * 0.78)) continue // bite → bold crescent
    img.set(cx + dx, cy + dy, shade(silver, 1.05 + (-dx - dy) / (r * 3)))
  }
  // five-point mullet above
  const sy = 8 * S, sr = 2.2 * S
  img.tri(cx, sy - sr, cx - sr, sy + sr * 0.8, cx + sr, sy + sr * 0.8, silver)
  img.tri(cx, sy + sr * 1.4, cx - sr, sy - sr * 0.3, cx + sr, sy - sr * 0.3, silver)
  if (S >= 2) {
    img.set(cx - 2 * S, cy - S, hex('#f0f4fa')) // moonshine glint
    img.set(cx, sy, hex('#f0f4fa'))
  }
  if (S >= 4) { // engraved shading inside the crescent horn
    for (let t = 0; t < 6; t++) img.set(cx - 2.4 * S + t * 0.4 * S, cy + 2 * S - t * 0.7 * S, shade(silver, 0.75))
  }
}

// House C: a gold eight-point star (two crossed mullets) on green
const emblemStar = (img, S, rnd) => {
  const gold = hex('#e0b53f')
  const cx = 10 * S, cy = 13 * S, r = 4.2 * S
  // upright four-point (a slim vertical + horizontal lozenge)
  img.tri(cx, cy - r, cx - 1.1 * S, cy, cx + 1.1 * S, cy, gold)
  img.tri(cx, cy + r, cx - 1.1 * S, cy, cx + 1.1 * S, cy, gold)
  img.tri(cx - r, cy, cx, cy - 1.1 * S, cx, cy + 1.1 * S, gold)
  img.tri(cx + r, cy, cx, cy - 1.1 * S, cx, cy + 1.1 * S, gold)
  // diagonal four-point, shorter — the eight-point silhouette
  const d = r * 0.62
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    img.tri(cx + sx * d, cy + sy * d, cx - sy * 0.9 * S, cy + sx * 0.9 * S, cx + sy * 0.9 * S, cy - sx * 0.9 * S, shade(gold, 0.88))
  }
  if (S >= 2) { // centre boss + top-left point catch-light
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (Math.abs(dx) + Math.abs(dy) <= 1) img.set(cx + dx, cy + dy, hex('#fff0b8'))
    }
    img.set(cx, cy - r + S, hex('#fff4c8'))
  }
  if (S >= 4) { // engraved shading down the lower rays
    for (let t = 1; t < r - 1; t++) {
      img.set(cx - 0.5 * S, cy + t, shade(gold, 0.78))
      img.set(cx - t, cy + 0.5 * S, shade(gold, 0.82))
    }
  }
}

// House D: a silver fleur-de-lis on plum
const emblemLily = (img, S, rnd) => {
  const silver = hex('#ccd4de')
  const cx = 10 * S, cy = 13 * S
  // centre petal — a tall lens (two triangles tip-to-tip)
  img.tri(cx, cy - 5 * S, cx - 1.4 * S, cy + 0.6 * S, cx + 1.4 * S, cy + 0.6 * S, silver)
  // side petals curling outward
  for (const s of [-1, 1]) {
    img.tri(cx + s * 4 * S, cy - 3.2 * S, cx + s * 1.2 * S, cy + 0.6 * S, cx + s * 3.6 * S, cy + 0.8 * S, shade(silver, 0.92))
  }
  // the band (fesse) across the waist
  for (let y = 0; y < 1.2 * S; y++) for (let x = -2.6 * S; x <= 2.6 * S; x++) {
    img.set(cx + x, cy + 1 * S + y, shade(silver, 1.05))
  }
  // three tails below the band
  img.tri(cx, cy + 5 * S, cx - 1.1 * S, cy + 2.2 * S, cx + 1.1 * S, cy + 2.2 * S, silver)
  for (const s of [-1, 1]) {
    img.tri(cx + s * 3.2 * S, cy + 4.4 * S, cx + s * 0.9 * S, cy + 2.2 * S, cx + s * 2.8 * S, cy + 2.2 * S, shade(silver, 0.9))
  }
  if (S >= 2) { // petal midrib + band glint
    for (let t = -4 * S; t < 0; t++) img.set(cx, cy + t, shade(silver, 0.82))
    img.set(cx - 2 * S, cy + 1.4 * S, hex('#f0f4fa'))
  }
  if (S >= 4) { // bright petal tip + engraved curl on the side petals
    img.set(cx, cy - 4.4 * S, hex('#f0f4fa'))
    for (const s of [-1, 1]) for (let t = 0; t < 3; t++) {
      img.set(cx + s * (2.6 + t * 0.5) * S, cy - (2 + t * 0.5) * S, shade(silver, 0.78))
    }
  }
}

// House E: a gold-and-blush rose on wine red
const emblemRose = (img, S, rnd) => {
  const gold = hex('#e0b53f')
  const blush = hex('#e8b8c0')
  const cx = 10 * S, cy = 13 * S, r = 4 * S
  // five outer petals — triangles fanned around the heart
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2 - Math.PI / 2
    const px = cx + Math.cos(a) * r * 0.8, py = cy + Math.sin(a) * r * 0.8
    const b1 = a + Math.PI * 0.55, b2 = a - Math.PI * 0.55
    img.tri(px, py, cx + Math.cos(b1) * r * 0.35, cy + Math.sin(b1) * r * 0.35, cx + Math.cos(b2) * r * 0.35, cy + Math.sin(b2) * r * 0.35, shade(gold, 0.95 + (k % 2) * 0.1))
  }
  // the blush heart — a filled circle with a darker whorl
  for (let dy = -r * 0.45; dy <= r * 0.45; dy++) for (let dx = -r * 0.45; dx <= r * 0.45; dx++) {
    if (dx * dx + dy * dy > r * r * 0.2) continue
    img.set(cx + dx, cy + dy, shade(blush, 1 + (-dx - dy) / (r * 2.5)))
  }
  if (S >= 2) { // whorl spiral + sepal points below
    for (let t = 0; t < 8; t++) {
      const a = t * 0.9, rr = 0.5 * S + t * 0.22 * S
      img.set(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, shade(blush, 0.72))
    }
    img.tri(cx, cy + r * 1.35, cx - 0.9 * S, cy + r * 0.6, cx + 0.9 * S, cy + r * 0.6, shade(gold, 0.8))
  }
  if (S >= 4) { // dew glint + petal edge lights
    img.set(cx - S, cy - S, hex('#fff4d8'))
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2 - Math.PI / 2
      img.set(cx + Math.cos(a) * r * 0.95, cy + Math.sin(a) * r * 0.95, hex('#f6d878'))
    }
  }
}

// House F: a silver griffin head (beak, ear, eye) on steel blue
const emblemGriffin = (img, S, rnd) => {
  const silver = hex('#ccd4de')
  const cx = 10 * S, cy = 13 * S
  // neck + skull mass — a leftward-facing head
  for (let dy = -2.6 * S; dy <= 3.4 * S; dy++) for (let dx = -1.8 * S; dx <= 2.2 * S; dx++) {
    const d = (dx * dx) / (2.0 * S * 2.0 * S) + (dy * dy) / (3.0 * S * 3.0 * S)
    if (d > 1) continue
    img.set(cx + dx, cy + dy, shade(silver, 1 + (-dx - dy) / (6 * S)))
  }
  // the hooked BEAK — two triangles making the curve, pointing left-down
  img.tri(cx - 4.6 * S, cy - 0.2 * S, cx - 1.4 * S, cy - 1.6 * S, cx - 1.4 * S, cy + 0.6 * S, shade(silver, 1.08))
  img.tri(cx - 4.6 * S, cy - 0.2 * S, cx - 3.0 * S, cy + 1.2 * S, cx - 1.6 * S, cy + 0.4 * S, shade(silver, 0.85))
  // the tufted EAR
  img.tri(cx + 1.2 * S, cy - 4.6 * S, cx + 0.2 * S, cy - 2.0 * S, cx + 2.2 * S, cy - 2.2 * S, silver)
  if (S >= 2) { // the EYE + beak nostril line
    img.set(cx - 0.6 * S, cy - 1.2 * S, hex('#1f2a38'))
    img.set(cx - 0.6 * S + 1, cy - 1.2 * S, hex('#1f2a38'))
    for (let t = 0; t < 3; t++) img.set(cx - (2.2 + t * 0.5) * S, cy - 0.6 * S + t, shade(silver, 0.7))
  }
  if (S >= 4) { // feathered neck hatching + eye glint
    for (let t = 0; t < 6; t++) {
      img.set(cx + 0.4 * S + (t % 3) * 0.6 * S, cy + 1.2 * S + t * 0.35 * S, shade(silver, 0.78))
    }
    img.set(cx - 0.6 * S, cy - 1.4 * S, hex('#f0f4fa'))
  }
}

// ── 10. marble-white — veined polished marble (fountain, balustrades) ──
const drawMarble = (S) => {
  const rnd = mulberry32(7710)
  const W = 32 * S
  const img = new Img(W, W)
  const base = hex('#e7e5df')
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    img.set(x, y, shade(base, 1 + (rnd() - 0.5) * 0.035))
  }
  const vein = (steps, col, drift) => {
    let x = rnd() * W, y = rnd() * W, dir = rnd() * Math.PI * 2
    for (let t = 0; t < steps; t++) {
      img.setWrap(x, y, col)
      if (rnd() < 0.4) img.setWrap(x + 1, y, mix(img.get(((Math.round(x) + 1) % W + W) % W, ((Math.round(y)) % W + W) % W), col, 0.45))
      dir += (rnd() - 0.5) * drift
      x += Math.cos(dir); y += Math.sin(dir)
    }
  }
  for (let v = 0; v < 3; v++) vein(40 * S, shade(hex('#a8adb9'), 0.95 + rnd() * 0.1), 0.55)
  if (S >= 2) for (let v = 0; v < 3; v++) vein(28 * S, hex('#c9cdd6'), 0.8) // feathered secondary veins
  if (S >= 4) {
    for (let v = 0; v < 2; v++) vein(20 * S, hex('#8e94a2'), 0.9) // dark tributary threads
    for (let i = 0; i < 120; i++) { // polished crystal sparkle
      const x = Math.floor(rnd() * W), y = Math.floor(rnd() * W)
      img.set(x, y, shade(img.get(x, y), 1.09))
    }
  }
  return img
}

export const textures = [
  { name: 'stone-ashlar', wrap: true, draw: drawAshlar, authored4x: true },
  { name: 'plaster-noble', wrap: true, draw: drawPlaster(7702, '#e6dcc2'), authored4x: true },
  { name: 'plaster-noble-b', wrap: true, draw: drawPlaster(7703, '#c6cdb4'), authored4x: true },
  { name: 'plaster-noble-c', wrap: true, draw: drawPlaster(7716, '#d9c3ae'), authored4x: true },
  { name: 'plaster-noble-d', wrap: true, draw: drawPlaster(7717, '#c3cbd8'), authored4x: true },
  { name: 'plaster-noble-e', wrap: true, draw: drawPlaster(7720, '#e2cba6'), authored4x: true },
  { name: 'timber-carved', wrap: true, draw: drawTimberCarved, authored4x: true },
  { name: 'roof-slate', wrap: true, draw: drawSlate, authored4x: true },
  { name: 'glass-leaded', wrap: true, draw: drawLeadedGlass, authored4x: true },
  { name: 'door-noble', wrap: false, draw: drawDoorNoble, authored4x: true },
  { name: 'banner-noble-a', wrap: false, draw: drawBanner(7708, '#8e2430', '#caa23a', emblemSun), authored4x: true },
  { name: 'banner-noble-b', wrap: false, draw: drawBanner(7709, '#243a6e', '#b8c0cc', emblemMoon), authored4x: true },
  { name: 'banner-noble-c', wrap: false, draw: drawBanner(7718, '#2e5638', '#caa23a', emblemStar), authored4x: true },
  { name: 'banner-noble-d', wrap: false, draw: drawBanner(7719, '#592a52', '#c9ccd6', emblemLily), authored4x: true },
  { name: 'banner-noble-e', wrap: false, draw: drawBanner(7721, '#7a2440', '#caa23a', emblemRose), authored4x: true },
  { name: 'banner-noble-f', wrap: false, draw: drawBanner(7722, '#1f2a38', '#b8c0cc', emblemGriffin), authored4x: true },
  { name: 'marble-white', wrap: true, draw: drawMarble, authored4x: true }
]
