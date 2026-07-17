/**
 * Shared helpers for the parchment MAP textures (`map-town`, `map-floor1..9`).
 * Underscore prefix → gen-textures skips it as a standalone generator.
 *
 * Every map is drawn into the SAME registered playfield rect (`FIELD`, matching
 * `src/game/data/maps.ts`) so a world→pixel transform lands the player arrow on
 * the right landmark. `worldToPx(bounds)` is that transform; use it for BOTH the
 * footprints and (in the overlay) the arrow so art and marker can't drift.
 *
 * STYLE CONTRACT (matched against the real Gothic 2 Map_NewWorld/_City art):
 * the map must read as a CARTOGRAPHER'S drawing, not a diagram. That means
 * Perlin-fBm mottled vellum (no smooth sine blotches), wobbly ink outlines,
 * gabled hand-drawn houses with hatching instead of exact squares, and small
 * ink profession glyphs (anvil, mug, flask…) so a trade can be recognized from
 * the art alone. All wobble derives from seeded noise — never Math.random —
 * and is sampled in S-normalized coordinates so every LOD shows the SAME
 * hand-drawn shapes, just resolved finer.
 */
import { Img, hex, mulberry32 } from './../lib/spritegen.mjs'

// registered playfield inside the parchment (border excluded) — mirror maps.ts FIELD
export const FIELD = { x: 0.085, y: 0.085, w: 0.83, h: 0.83 }

export const PAL = {
  vellum: hex('#d9c39a'), vellumL: hex('#e8d8b4'), vellumD: hex('#c3a877'),
  stain: hex('#b6975f'), stainD: hex('#9c7d48'),
  burn: hex('#7a5626'), burnD: hex('#553a17'),
  ink: hex('#4a3420'), inkL: hex('#6b4c2c'),
  roof: hex('#b06a34'), roofD: hex('#8a4f24'), roofL: hex('#c98a4e'),
  wall: hex('#8a7048'),
  road: hex('#cdb488'), roadE: hex('#b49a6a'),
  water: hex('#8fb2b8'), waterD: hex('#6f97a0'), waterE: hex('#5c828c'),
  wood: hex('#7c5a30'), stone: hex('#9a9086'),
  gold: hex('#b98f3e'),
  leaf: hex('#6d7a3a'), leafD: hex('#4e5c28')
}

/** world (wx,wz) → texture pixel, within FIELD of a W×H image. */
export const worldToPx = (bounds, W, H) => (wx, wz) => {
  const u = (wx - bounds.x0) / (bounds.x1 - bounds.x0)
  const v = (wz - bounds.z0) / (bounds.z1 - bounds.z0)
  return { px: (FIELD.x + u * FIELD.w) * W, py: (FIELD.y + v * FIELD.h) * H }
}
/** world length → texture pixels along x / z. */
export const scaleX = (bounds, W) => (len) => (len / (bounds.x1 - bounds.x0)) * FIELD.w * W
export const scaleZ = (bounds, H) => (len) => (len / (bounds.z1 - bounds.z0)) * FIELD.h * H

const mix = (a, b, t) => [Math.round(a[0] + (b[0] - a[0]) * t), Math.round(a[1] + (b[1] - a[1]) * t), Math.round(a[2] + (b[2] - a[2]) * t), 255]
const lerp = (a, b, t) => a + (b - a) * t
const clamp01 = (v) => Math.max(0, Math.min(1, v))

/** Seeded 2D gradient-Perlin with an fBm accumulator. Returns
 *  `fbm(x, y, octaves?) → ≈-1..1`. Sample it in S-NORMALIZED coordinates
 *  (`x / S`) so the pattern is identical across the LOD ladder. */
export const makePerlin = (seed) => {
  const rnd = mulberry32(seed)
  const p = [...Array(256).keys()]
  for (let i = 255; i > 0; i--) { const j = (rnd() * (i + 1)) | 0; const t = p[i]; p[i] = p[j]; p[j] = t }
  const perm = new Uint8Array(512)
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255]
  const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10)
  // 8 gradient directions (axes + diagonals) — plenty for organic mottle
  const grad = (h, x, y) => {
    switch (h & 7) {
      case 0: return x + y; case 1: return x - y; case 2: return -x + y; case 3: return -x - y
      case 4: return x; case 5: return -x; case 6: return y; default: return -y
    }
  }
  const noise = (x, y) => {
    const X = Math.floor(x) & 255, Y = Math.floor(y) & 255
    const fx = x - Math.floor(x), fy = y - Math.floor(y)
    const u = fade(fx), v = fade(fy)
    const a = perm[X] + Y, b = perm[X + 1] + Y
    return lerp(
      lerp(grad(perm[a], fx, fy), grad(perm[b], fx - 1, fy), u),
      lerp(grad(perm[a + 1], fx, fy - 1), grad(perm[b + 1], fx - 1, fy - 1), u),
      v
    ) * 0.7071 // normalise toward -1..1
  }
  return (x, y, oct = 3) => {
    let sum = 0, amp = 1, f = 1, norm = 0
    for (let o = 0; o < oct; o++) { sum += noise(x * f, y * f) * amp; norm += amp; amp *= 0.5; f *= 2.03 }
    return sum / norm
  }
}

/** Aged vellum base: Perlin-fBm mottle, clumpy tan stains, fibre streaks and an
 *  UNEVEN sun-burnt edge — the leathery look of the G2 Map_NewWorld parchment. */
export const parchment = (img, S, seed) => {
  const W = img.w, H = img.h
  const rnd = mulberry32(seed)
  const per = makePerlin(seed)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const nx = x / S, ny = y / S
    // multi-octave mottle — the base "hide" clumping
    const m = per(nx * 0.045, ny * 0.045, 4)
    let c = mix(PAL.vellumD, PAL.vellumL, clamp01(0.5 + m * 1.0))
    // broad tan stain patches (lower frequency, thresholded so they clump)
    const st = per(nx * 0.014 + 41.7, ny * 0.014 + 13.3, 3)
    if (st > 0.1) c = mix(c, PAL.stain, clamp01((st - 0.1) * 3.2) * 0.6)
    else if (st < -0.26) c = mix(c, PAL.vellumL, 0.35)
    // very-low-frequency leathery shadow blotches (the G2 "hide" look)
    const bl = per(nx * 0.007 + 88.2, ny * 0.007 + 55.9, 2)
    if (bl > 0.12) c = mix(c, PAL.stainD, clamp01((bl - 0.12) * 3.4) * 0.5)
    else if (bl < -0.2) c = mix(c, PAL.vellumL, clamp01((-bl - 0.2) * 3) * 0.4)
    // faint horizontal fibre streaks (anisotropic sampling)
    const fib = per(nx * 0.6, ny * 0.09 + 90.5, 2)
    if (fib > 0.12) c = mix(c, PAL.stainD, (fib - 0.12) * 0.5)
    // uneven edge burn: the border eats inward by a noise amount
    const e = Math.min(x, y, W - 1 - x, H - 1 - y) / (Math.min(W, H) * 0.5)
      + per(nx * 0.09 + 7.7, ny * 0.09 + 7.7, 2) * 0.075
    if (e < 0.14) c = mix(PAL.burnD, c, clamp01(e / 0.14))
    else if (e < 0.3) c = mix(PAL.stain, c, (e - 0.14) / 0.16)
    img.set(x, y, c)
  }
  // fibre speckle + a few age stains
  for (let i = 0; i < W * H * 0.05; i++) {
    const x = (rnd() * W) | 0, y = (rnd() * H) | 0
    const u = img.get(x, y)
    img.set(x, y, mix(u, rnd() < 0.5 ? PAL.stainD : PAL.vellumL, 0.28))
  }
  for (let s = 0; s < 10 * S; s++) {
    // NB integer radius + integer offsets: img.get does NOT round its args, so a
    // fractional coordinate returns undefined channels → mix→NaN → a BLACK blot.
    const cx = (rnd() * W) | 0, cy = (rnd() * H) | 0, r = Math.round((2 + rnd() * 5) * S)
    for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
      const d2 = x * x + y * y
      if (d2 > r * r) continue
      const gx = cx + x, gy = cy + y
      if (gx < 0 || gy < 0 || gx >= W || gy >= H) continue
      img.set(gx, gy, mix(img.get(gx, gy), PAL.stain, 0.16 * (1 - d2 / (r * r))))
    }
  }
}

/** A double-ruled decorative border just inside the burnt edge. */
export const border = (img, S) => {
  const W = img.w, H = img.h
  const m1 = Math.round(6 * S), m2 = Math.round(9 * S)
  const ruled = (m, t) => {
    for (let x = m; x < W - m; x++) for (let k = 0; k < t; k++) { img.set(x, m + k, PAL.ink); img.set(x, H - 1 - m - k, PAL.ink) }
    for (let y = m; y < H - m; y++) for (let k = 0; k < t; k++) { img.set(m + k, y, PAL.ink); img.set(W - 1 - m - k, y, PAL.ink) }
  }
  ruled(m1, Math.max(1, Math.round(1.4 * S)))
  ruled(m2, Math.max(1, Math.round(0.8 * S)))
}

/** A small compass rose (N points UP = world -z) at texture pixel (cx,cy). */
export const compass = (img, S, cx, cy) => {
  const r = 9 * S
  // spokes
  for (const [dx, dy, long] of [[0, -1, 1], [0, 1, 1], [1, 0, 1], [-1, 0, 1], [0.7, -0.7, 0], [0.7, 0.7, 0], [-0.7, 0.7, 0], [-0.7, -0.7, 0]]) {
    const rr = long ? r : r * 0.6
    img.line(cx, cy, Math.round(cx + dx * rr), Math.round(cy + dy * rr), PAL.ink, Math.max(1, Math.round(1 * S)))
  }
  // north fleur (a filled dark triangle) + centre stud
  img.tri(cx, cy - r - 3 * S, cx - 2.4 * S, cy - r + 2 * S, cx + 2.4 * S, cy - r + 2 * S, PAL.burnD)
  img.ellipse(cx, cy, 2 * S, 2 * S, PAL.gold)
  img.ellipse(cx, cy, 1 * S, 1 * S, PAL.ink)
}

/** Sketchy ink stroke: subdivided line whose interior points drift by a seeded
 *  wobble (S-scaled, so all LODs share the same hand). Endpoints stay EXACT —
 *  registration-critical callers rely on that. */
export const inkStroke = (img, S, x0, y0, x1, y1, col, thick, seed, wob = 0.9) => {
  const rnd = mulberry32(seed)
  const segs = Math.max(2, Math.round(Math.hypot(x1 - x0, y1 - y0) / (7 * S)))
  const dx = x1 - x0, dy = y1 - y0
  const len = Math.hypot(dx, dy) || 1
  const npx = -dy / len, npy = dx / len // unit normal
  let ax = x0, ay = y0
  for (let i = 1; i <= segs; i++) {
    const t = i / segs
    const off = i === segs ? 0 : (rnd() - 0.5) * 2 * wob * S
    const bx = x0 + dx * t + npx * off, by = y0 + dy * t + npy * off
    img.line(Math.round(ax), Math.round(ay), Math.round(bx), Math.round(by), col, thick)
    ax = bx; ay = by
  }
}

/** A hand-drawn wavy path (roads, shores): polyline through noise-displaced
 *  points, drawn edge-colour first then a lighter core. */
export const wavyPath = (img, S, ax, ay, bx, by, coreW, seed, core = PAL.road, edge = PAL.roadE, amp = 2.2) => {
  const per = makePerlin(seed)
  const dx = bx - ax, dy = by - ay
  const len = Math.hypot(dx, dy) || 1
  const npx = -dy / len, npy = dx / len
  const segs = Math.max(3, Math.round(len / (6 * S)))
  const pts = []
  for (let i = 0; i <= segs; i++) {
    const t = i / segs
    const sway = (i === 0 || i === segs) ? 0 : per(t * 5.1, 0.37, 2) * amp * S
    pts.push([ax + dx * t + npx * sway, ay + dy * t + npy * sway])
  }
  for (const [w, col] of [[coreW + Math.round(1.6 * S), edge], [coreW, core]]) {
    for (let i = 1; i < pts.length; i++) {
      img.line(Math.round(pts[i - 1][0]), Math.round(pts[i - 1][1]), Math.round(pts[i][0]), Math.round(pts[i][1]), col, w)
    }
  }
}

/** A small hand-inked tree: leafy blob (two lobes) + trunk tick + ground shadow. */
export const tree = (img, S, cx, cy, r, seed) => {
  const rnd = mulberry32(seed)
  const rr = r * (0.85 + rnd() * 0.3)
  img.ellipse(cx + rr * 0.5, cy + rr * 0.9, rr * 0.8, rr * 0.28, mix(PAL.stainD, PAL.burnD, 0.4)) // shadow
  img.line(Math.round(cx), Math.round(cy + rr * 0.4), Math.round(cx), Math.round(cy + rr * 1.0), PAL.burnD, Math.max(1, Math.round(0.9 * S)))
  img.ellipse(cx - rr * 0.28, cy - rr * 0.1, rr * 0.62, rr * 0.55, PAL.leaf)
  img.ellipse(cx + rr * 0.3, cy - rr * 0.34, rr * 0.55, rr * 0.5, PAL.leaf)
  img.ellipse(cx + rr * 0.34, cy + rr * 0.08, rr * 0.42, rr * 0.36, PAL.leafD) // under-shade lobe
  if (S >= 2) { // highlight + a few leaf ticks only the higher LODs resolve
    img.ellipse(cx - rr * 0.34, cy - rr * 0.38, rr * 0.22, rr * 0.18, mix(PAL.leaf, PAL.vellumL, 0.45))
    for (let i = 0; i < 4; i++) {
      const a = rnd() * Math.PI * 2, d = rr * (0.2 + rnd() * 0.4)
      img.set(Math.round(cx + Math.cos(a) * d), Math.round(cy - rr * 0.15 + Math.sin(a) * d * 0.7), PAL.leafD)
    }
  }
}

/**
 * A registered building footprint, drawn like a cartographer's vignette rather
 * than an exact square: wobbly ink outline, gabled roof shading with hatch
 * strokes, an occasional chimney. `kind`: 'house' | 'round' | 'keep'.
 * The CENTRE stays exactly at (cx,cy) — that is what the arrow registers to;
 * only the linework wobbles (≤ ~1.2 map-px).
 */
export const footprint = (img, S, cx, cy, w, h, kind = 'house') => {
  const seed = (Math.round(cx * 7.3) * 31 + Math.round(cy * 3.1)) >>> 0
  const rnd = mulberry32(seed)
  const th = Math.max(1, Math.round(0.9 * S))

  if (kind === 'round') { // tower: wobbly circle, cone shading, a little flag
    const r = w / 2
    img.ellipse(cx, cy, r, h / 2, PAL.roof)
    // shaded SE crescent + lit NW sliver → reads as a cone roof
    img.ellipse(cx + r * 0.22, cy + r * 0.22, r * 0.72, h / 2 * 0.72, PAL.roofD)
    img.ellipse(cx - r * 0.3, cy - r * 0.3, r * 0.34, h / 2 * 0.3, PAL.roofL)
    // hand-inked rim: radius wobbles as it goes around
    let prev = null
    const n = Math.max(26, Math.round(14 * S))
    const ph = rnd() * Math.PI * 2
    for (let a = 0; a <= n; a++) {
      const t = (a / n) * Math.PI * 2
      const wob = 1 + Math.sin(t * 3 + ph) * 0.05 + Math.sin(t * 7 + ph * 2) * 0.03
      const x = cx + Math.cos(t) * r * wob, y = cy + Math.sin(t) * (h / 2) * wob
      if (prev) img.line(Math.round(prev[0]), Math.round(prev[1]), Math.round(x), Math.round(y), PAL.ink, th)
      prev = [x, y]
    }
    if (S >= 2) { // ridge seams down the cone
      for (const t of [0.9, 2.2, 4.1, 5.3]) {
        img.line(Math.round(cx), Math.round(cy), Math.round(cx + Math.cos(t) * r * 0.9), Math.round(cy + Math.sin(t) * (h / 2) * 0.9), PAL.roofD, 1)
      }
    }
    // finial flag
    img.line(Math.round(cx), Math.round(cy), Math.round(cx), Math.round(cy - h * 0.34), PAL.ink, th)
    img.tri(cx, cy - h * 0.34, cx, cy - h * 0.2, cx + w * 0.2, cy - h * 0.28, PAL.burnD)
    return
  }

  // jittered corners — the "not an exact square" of it (kept subtle so the
  // registered centre still reads true)
  const j = () => (rnd() - 0.5) * 1.7 * S
  const x0 = cx - w / 2, y0 = cy - h / 2, x1 = cx + w / 2, y1 = cy + h / 2
  const c0 = [x0 + j(), y0 + j()], c1 = [x1 + j(), y0 + j()]
  const c2 = [x1 + j(), y1 + j()], c3 = [x0 + j(), y1 + j()]
  // roof fill (two triangles over the wobbled quad), then gable shading
  img.tri(c0[0], c0[1], c1[0], c1[1], c2[0], c2[1], PAL.roof)
  img.tri(c0[0], c0[1], c2[0], c2[1], c3[0], c3[1], PAL.roof)
  const horiz = w >= h
  // shaded half (SE of the ridge) + lit strip on the other side
  if (horiz) {
    const my = (c3[1] + c2[1]) / 2
    img.tri(c3[0], c3[1], c2[0], c2[1], (c3[0] + c2[0]) / 2, my - h * 0.42, PAL.roofD)
    img.line(Math.round(c0[0] + w * 0.12), Math.round(c0[1] + h * 0.18), Math.round(c1[0] - w * 0.12), Math.round(c1[1] + h * 0.18), PAL.roofL, Math.max(1, Math.round(0.8 * S)))
  } else {
    const mx = (c1[0] + c2[0]) / 2
    img.tri(c1[0], c1[1], c2[0], c2[1], mx - w * 0.42, (c1[1] + c2[1]) / 2, PAL.roofD)
    img.line(Math.round(c0[0] + w * 0.18), Math.round(c0[1] + h * 0.12), Math.round(c3[0] + w * 0.18), Math.round(c3[1] - h * 0.12), PAL.roofL, Math.max(1, Math.round(0.8 * S)))
  }
  // ridge along the long axis, slightly off-true like a quill stroke
  const ridgeSeed = seed ^ 0x9e37
  if (horiz) inkStroke(img, S, (c0[0] + c3[0]) / 2 + w * 0.08, cy + j() * 0.3, (c1[0] + c2[0]) / 2 - w * 0.08, cy + j() * 0.3, PAL.roofD, Math.max(1, Math.round(0.9 * S)), ridgeSeed, 0.5)
  else inkStroke(img, S, cx + j() * 0.3, (c0[1] + c1[1]) / 2 + h * 0.08, cx + j() * 0.3, (c3[1] + c2[1]) / 2 - h * 0.08, PAL.roofD, Math.max(1, Math.round(0.9 * S)), ridgeSeed, 0.5)
  // hatch strokes on the shaded half — the hand-drawn tell (resolved from 2x up)
  if (S >= 2) {
    const nHatch = Math.max(3, Math.round((horiz ? w : h) / (4 * S)))
    for (let i = 1; i < nHatch; i++) {
      const t = i / nHatch
      if (horiz) {
        const hx = lerp(c3[0], c2[0], t) + (rnd() - 0.5) * S
        img.line(Math.round(hx), Math.round(cy + h * 0.1), Math.round(hx - 1.2 * S), Math.round(y1 - 1.2 * S), PAL.roofD, 1)
      } else {
        const hy = lerp(c1[1], c2[1], t) + (rnd() - 0.5) * S
        img.line(Math.round(cx + w * 0.1), Math.round(hy), Math.round(x1 - 1.2 * S), Math.round(hy - 1.2 * S), PAL.roofD, 1)
      }
    }
  }
  // sketchy ink outline: every edge is a jittered stroke, corners meet exactly
  inkStroke(img, S, c0[0], c0[1], c1[0], c1[1], PAL.ink, th, seed + 1)
  inkStroke(img, S, c1[0], c1[1], c2[0], c2[1], PAL.ink, th, seed + 2)
  inkStroke(img, S, c2[0], c2[1], c3[0], c3[1], PAL.ink, th, seed + 3)
  inkStroke(img, S, c3[0], c3[1], c0[0], c0[1], PAL.ink, th, seed + 4)
  // some houses get a chimney block on the ridge
  if (rnd() < 0.55) {
    const chx = horiz ? cx + (rnd() - 0.5) * w * 0.5 : cx + w * 0.18
    const chy = horiz ? cy - h * 0.08 : cy + (rnd() - 0.5) * h * 0.5
    img.rect(Math.round(chx), Math.round(chy), Math.max(2, Math.round(1.6 * S)), Math.max(2, Math.round(1.6 * S)), PAL.burnD)
  }
  if (kind === 'keep') { // fortified hall: battlement ticks + corner turrets + banner
    const step = Math.max(3, Math.round(3.2 * S))
    for (let x = Math.round(x0 + 2 * S); x < x1 - 2 * S; x += step) {
      img.rect(x, Math.round(y0 - 0.6 * S), Math.max(1, Math.round(1.2 * S)), Math.max(2, Math.round(1.6 * S)), PAL.ink)
      img.rect(x, Math.round(y1 - 1.2 * S), Math.max(1, Math.round(1.2 * S)), Math.max(2, Math.round(1.6 * S)), PAL.ink)
    }
    for (const [tx, ty] of [[x0, y0], [x1, y0], [x0, y1], [x1, y1]]) {
      img.ellipse(tx, ty, 2.1 * S, 2.1 * S, PAL.stone)
      for (let a = 0; a < 14; a++) { const t = (a / 14) * Math.PI * 2; img.set(Math.round(tx + Math.cos(t) * 2.1 * S), Math.round(ty + Math.sin(t) * 2.1 * S), PAL.ink) }
    }
    img.line(Math.round(cx), Math.round(cy), Math.round(cx), Math.round(cy - h * 0.55), PAL.ink, th)
    img.tri(cx, cy - h * 0.55, cx, cy - h * 0.38, cx + w * 0.14, cy - h * 0.47, PAL.roofD)
  }
}

/**
 * Small ink profession glyphs, drawn beside a building so the trade can be
 * recognised straight from the art (the user-facing labels stay HTML).
 * All strokes in PAL.ink with sparing gold accents; base shape must read at
 * S=1, refinements gate behind S>=2.
 */
export const glyph = (img, S, cx, cy, kind) => {
  const I = PAL.ink, th = Math.max(1, Math.round(0.8 * S))
  const L = (x0, y0, x1, y1, t = th, c = I) => img.line(Math.round(cx + x0 * S), Math.round(cy + y0 * S), Math.round(cx + x1 * S), Math.round(cy + y1 * S), c, t)
  const R = (x, y, w, h, c = I) => img.rect(Math.round(cx + x * S), Math.round(cy + y * S), Math.max(1, Math.round(w * S)), Math.max(1, Math.round(h * S)), c)
  const E = (x, y, rx, ry, c = I) => img.ellipse(cx + x * S, cy + y * S, rx * S, ry * S, c)
  switch (kind) {
    case 'anvil': // smithy
      R(-4, -3, 8, 2.2)               // face
      L(4, -2, 5.5, -2, th, I)        // horn
      R(-1.4, -1, 2.8, 3)             // waist
      R(-3, 2, 6, 1.6)                // base
      break
    case 'mug': // tavern — outlined tankard with a handle and a foam cap
      R(-3, -2.5, 4.6, 6)
      R(-2.2, -1.7, 3, 4.4, PAL.vellum)
      L(-2.2, 0.4, 0.8, 0.4, 1) // stave band
      for (let a = 0; a < 10; a++) { const t = -Math.PI / 2 + (a / 9) * Math.PI; img.set(Math.round(cx + (2 + Math.cos(t) * 2.2) * S), Math.round(cy + (0.4 + Math.sin(t) * 2.2) * S), I) }
      L(-3, -3.2, 1.4, -3.2, th, PAL.vellumL) // foam
      if (S >= 2) { L(-2.4, -4, 0.8, -4, 1, PAL.vellumL); img.set(Math.round(cx + 1.8 * S), Math.round(cy - 3.6 * S), PAL.vellumL) }
      break
    case 'flask': // alchemist
      img.tri(cx, cy - 1.4 * S, cx - 3.2 * S, cy + 3.4 * S, cx + 3.2 * S, cy + 3.4 * S, I)
      img.tri(cx, cy - 0.4 * S, cx - 1.9 * S, cy + 2.6 * S, cx + 1.9 * S, cy + 2.6 * S, PAL.vellum)
      R(-0.9, -4, 1.8, 3)
      if (S >= 2) { L(-1.6, 1.6, 1.6, 1.6, 1, PAL.waterD); L(-1.1, 2.4, 1.1, 2.4, 1, PAL.waterD) } // brew line
      break
    case 'scales': // courthouse
      L(0, -4, 0, 3); L(-4, -3.4, 4, -3.4)
      L(-4, -3.4, -4, -0.6, 1); L(4, -3.4, 4, -0.6, 1)
      E(-4, 0, 1.7, 0.9); E(4, 0, 1.7, 0.9)
      R(-1.6, 3, 3.2, 1)
      break
    case 'coin': // trader
      E(0, 0, 3.4, 3.4, PAL.gold)
      for (let a = 0; a < 20; a++) { const t = (a / 20) * Math.PI * 2; img.set(Math.round(cx + Math.cos(t) * 3.4 * S), Math.round(cy + Math.sin(t) * 3.4 * S), I) }
      if (S >= 2) { E(0, 0, 1.9, 1.9, PAL.roofD); E(0, 0, 1, 1, PAL.gold) }
      break
    case 'shield': // armoury
      R(-3, -3.6, 6, 4.6)
      img.tri(cx - 3 * S, cy + 1 * S, cx + 3 * S, cy + 1 * S, cx, cy + 4.4 * S, I)
      img.tri(cx - 2 * S, cy + 0.6 * S, cx + 2 * S, cy + 0.6 * S, cx, cy + 3.2 * S, PAL.vellum)
      R(-2.2, -2.8, 4.4, 3, PAL.vellum)
      if (S >= 2) L(0, -2.8, 0, 2.6, 1)
      break
    case 'swords': // barracks — crossed blades
      L(-3.4, -3.4, 3.4, 3.4); L(3.4, -3.4, -3.4, 3.4)
      L(-2.4, 1.4, -1, 2.6, th, I); L(2.4, 1.4, 1, 2.6, th, I) // guards
      if (S >= 2) { img.set(Math.round(cx - 3.8 * S), Math.round(cy + 3.8 * S), PAL.gold); img.set(Math.round(cx + 3.8 * S), Math.round(cy + 3.8 * S), PAL.gold) }
      break
    case 'bars': // prison window
      R(-3.4, -3.4, 6.8, 6.8, I); R(-2.6, -2.6, 5.2, 5.2, PAL.vellum)
      L(-1.2, -2.6, -1.2, 2.6, 1); L(1.2, -2.6, 1.2, 2.6, 1)
      break
    case 'antlers': // hunters' lodge
      L(0, 3.4, -1.4, -1); L(0, 3.4, 1.4, -1) // skull-plate stems
      L(-1.4, -1, -3.4, -3.6); L(1.4, -1, 3.4, -3.6)
      L(-2.4, -2.2, -3.6, -1.4, 1); L(2.4, -2.2, 3.6, -1.4, 1) // tines
      if (S >= 2) { L(-3, -3, -3.8, -3.4, 1); L(3, -3, 3.8, -3.4, 1) }
      break
    case 'spark': // mage tower
      L(0, -4.4, 0, 4.4); L(-4.4, 0, 4.4, 0)
      L(-2.2, -2.2, 2.2, 2.2, 1); L(2.2, -2.2, -2.2, 2.2, 1)
      E(0, 0, 1.2, 1.2, PAL.gold)
      break
    case 'banner': // adventurers' guild
      L(-2, -4.4, -2, 4.4)
      img.tri(cx - 2 * S, cy - 4.2 * S, cx - 2 * S, cy - 0.6 * S, cx + 4 * S, cy - 2.4 * S, PAL.roofD)
      if (S >= 2) { L(-1.4, -3.6, 1.6, -2.8, 1, PAL.gold) }
      break
    case 'wheat': // farm
      L(0, 4, 0, -3.4); L(-2.6, 4, -1.6, -2.2); L(2.6, 4, 1.6, -2.2)
      for (const [gx, gy] of [[0, -3.4], [-1.6, -2.2], [1.6, -2.2]]) E(gx, gy - 0.6, 0.9, 1.4, PAL.gold)
      if (S >= 2) for (const [gx, gy] of [[0, -4.6], [-1.9, -3.4], [1.9, -3.4]]) img.set(Math.round(cx + gx * S), Math.round(cy + gy * S), I)
      break
    case 'gem': // fine goods
      img.tri(cx - 3.2 * S, cy - 0.8 * S, cx + 3.2 * S, cy - 0.8 * S, cx, cy + 3.6 * S, I)
      img.tri(cx - 3.2 * S, cy - 0.8 * S, cx + 3.2 * S, cy - 0.8 * S, cx, cy - 3 * S, I)
      img.tri(cx - 2.2 * S, cy - 0.8 * S, cx + 2.2 * S, cy - 0.8 * S, cx, cy + 2.4 * S, PAL.waterD)
      if (S >= 2) { L(-2.2, -0.8, 2.2, -0.8, 1, PAL.water); L(0, -2.4, 0, 2, 1, PAL.water) }
      break
  }
}

export { Img, mulberry32 }
