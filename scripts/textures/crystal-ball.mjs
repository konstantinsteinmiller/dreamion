/**
 * CRYSTAL BALL textures — the arcane showpiece's two cloth-and-glass surfaces:
 *
 *  • `crystal-orb`   — the scrying sphere's glass: a deep violet-blue nebula
 *    swirl. It wraps a SPHERE, so the pattern is pole-friendly: wisps, glints
 *    and sparkles all live in the middle latitudes and fade to a calm,
 *    low-contrast base at the top/bottom tile edges (which compress into the
 *    poles) — no bright marks to smear into pinch artifacts.
 *  • `arcane-velvet` — the plinth's drape: midnight velvet with a gold-thread
 *    hem band along the BOTTOM of the tile (CylinderGeometry's v=0 edge, so the
 *    hem lands on the skirt's lower rim).
 *
 * Both are seamless (`wrap: true`) and `authored4x` with REAL gated detail:
 * structural sizes scale with S; fine detail (threads, sparkles) stays
 * texel-sized; extras behind `if (S >= 2)` / `if (S >= 4)`. Unique mulberry32
 * seeds in the 7360–7369 block (7311/7312 = plant-sprites, 7701+/7801+ =
 * rich-house/villa/castle — no collisions). Re-runs are byte-identical.
 */
import { Img, hex, shade, mix, mulberry32 } from '../lib/spritegen.mjs'

/** Stable per-cell hash in [0,1) — same value at every S, so the large-scale
 *  cloud/nap layout is IDENTICAL across the three LODs (only detail differs). */
const h2 = (seed, a, b) => mulberry32((seed ^ ((a + 1) * 73856093) ^ ((b + 1) * 19349663)) | 0)()

// ── 1. crystal-orb — deep glassy nebula swirl (sphere-wrapped) ──────────────
const drawOrb = (S) => {
  const rnd = mulberry32(7361)
  const W = 32 * S
  const img = new Img(W, W)
  const deep = hex('#131030') // abyss blue-violet
  const violet = hex('#241a52') // mid nebula tone
  const wisp = hex('#4a3a92') // lit wisp violet
  const magenta = hex('#7a4ab8') // hot wisp core
  const starlit = hex('#bfe4ff') // cold star white-blue
  // pole envelope: 1 at the tile's mid latitudes, →0 at the y edges, so the
  // rows that compress into the sphere's poles stay calm and seamless.
  const env = (y) => Math.sin((Math.PI * (y + 0.5)) / W) ** 2
  // base: soft value-noise clouds between deep and violet, damped at the poles
  for (let y = 0; y < W; y++) {
    const e = env(y)
    for (let x = 0; x < W; x++) {
      // 4-cell smooth cloud (same layout at every S — coords divided by S)
      const cx = Math.floor(x / (8 * S)), cy = Math.floor(y / (8 * S))
      const fx = (x / (8 * S)) % 1, fy = (y / (8 * S)) % 1
      const n00 = h2(7362, cx, cy), n10 = h2(7362, (cx + 1) % 4, cy)
      const n01 = h2(7362, cx, (cy + 1) % 4), n11 = h2(7362, (cx + 1) % 4, (cy + 1) % 4)
      const sm = (t) => t * t * (3 - 2 * t)
      const n = n00 + (n10 - n00) * sm(fx) + (n01 - n00) * sm(fy)
        + (n00 - n10 - n01 + n11) * sm(fx) * sm(fy)
      let c = mix(deep, violet, n * e * 0.9 + 0.05)
      c = shade(c, 1 + (rnd() - 0.5) * 0.05) // faint glass grain
      img.set(x, y, c)
    }
  }
  // nebula wisps: three sinuous bands swirling around the sphere. Integer wave
  // counts → the sine wraps seamlessly in x; centres pinned to mid latitudes.
  const bands = [
    { yc: 0.34, amp: 4.2, waves: 2, ph: 0.7, w: 1.6 },
    { yc: 0.52, amp: 5.0, waves: 3, ph: 2.9, w: 2.0 },
    { yc: 0.68, amp: 3.6, waves: 2, ph: 4.4, w: 1.4 }
  ]
  for (const b of bands) {
    for (let x = 0; x < W; x++) {
      const t = (x / W) * Math.PI * 2 * b.waves + b.ph
      const yc = b.yc * W + Math.sin(t) * b.amp * S
      const half = b.w * S
      for (let dy = -Math.ceil(half + S); dy <= Math.ceil(half + S); dy++) {
        const y = Math.round(yc) + dy
        if (y < 2 * S || y >= W - 2 * S) continue // never touch the pole rows
        const d = Math.abs(y - yc) / half
        if (d > 1.6) continue
        const e = env(y)
        const at = (xx, yy) => img.get(Math.round(xx), Math.round(yy))
        const under = at(x, y)
        if (d <= 0.45) img.set(x, y, mix(under, magenta, 0.5 * e)) // hot core
        else if (d <= 1) img.set(x, y, mix(under, wisp, 0.55 * (1 - d) * e + 0.18 * e))
        else img.set(x, y, mix(under, violet, 0.3 * (1.6 - d) * e)) // outer haze
      }
    }
  }
  if (S >= 2) { // inner star-glints: bright cores with tiny cross arms
    for (let i = 0; i < 11; i++) {
      const sx = Math.floor(h2(7363, i, 1) * W)
      const sy = Math.floor(W * 0.22 + h2(7363, i, 2) * W * 0.56) // mid band only
      const bright = 0.55 + h2(7363, i, 3) * 0.45
      img.setWrap(sx, sy, mix(img.get(sx, sy), starlit, bright))
      const arm = mix(violet, starlit, bright * 0.45)
      img.setWrap(sx - 1, sy, arm); img.setWrap(sx + 1, sy, arm)
      img.setWrap(sx, sy - 1, arm); img.setWrap(sx, sy + 1, arm)
      if (i % 3 === 0) { // a few larger stars get longer arms
        img.setWrap(sx - 2, sy, mix(violet, starlit, bright * 0.2))
        img.setWrap(sx + 2, sy, mix(violet, starlit, bright * 0.2))
      }
    }
  }
  if (S >= 4) { // fine refraction sparkles — single-texel light caught in glass
    const at = (x, y) => img.get(Math.round(x), Math.round(y))
    for (let i = 0; i < 130; i++) {
      const x = Math.floor(rnd() * W)
      const y = Math.floor(3 * S + rnd() * (W - 6 * S))
      const e = env(y)
      if (rnd() > e) continue // sparkles thin out toward the poles
      img.set(x, y, shade(at(x, y), 1.18 + rnd() * 0.3))
      if (rnd() < 0.25) img.setWrap(x + 1, y, shade(at(x + 1, y), 1.12))
    }
    for (let i = 0; i < 5; i++) { // short curved refraction filaments
      let x = rnd() * W, y = W * (0.3 + rnd() * 0.4), a = rnd() * Math.PI * 2
      for (let t = 0; t < 6; t++) {
        img.setWrap(x, y, mix(at(((Math.round(x) % W) + W) % W, Math.round(y)), starlit, 0.28))
        a += 0.35; x += Math.cos(a); y += Math.sin(a) * 0.6
      }
    }
  }
  return img
}

// ── 2. arcane-velvet — midnight velvet, gold-thread hem at the tile bottom ──
const drawVelvet = (S) => {
  const rnd = mulberry32(7365)
  const W = 32 * S
  const img = new Img(W, W)
  const velvet = hex('#221640') // midnight violet velvet
  const napLit = hex('#38246a') // sheen where the nap catches light
  const gold = hex('#c49a3c')
  const goldLit = hex('#f0d488')
  // velvet field: vertical nap folds — broad soft columns of sheen (structural,
  // scales with S) over a fine per-texel pile noise (stays texel-sized)
  const FOLD = 8 * S // fold pitch → 4 folds per tile, seamless
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const ph = ((x % FOLD) / FOLD) * Math.PI * 2
    const sheen = 0.5 + 0.5 * Math.sin(ph) // wraps in x
    let c = mix(velvet, napLit, sheen * (0.5 + h2(7366, Math.floor(x / FOLD), 0) * 0.3))
    c = shade(c, 0.96 + h2(7367, x, y) * 0.1) // pile noise
    c = shade(c, 1 + (rnd() - 0.5) * 0.04)
    img.set(x, y, c)
  }
  // gold-thread hem band along the BOTTOM edge (v=0 rim of a cylinder skirt):
  // twin couched lines with a running lozenge stitch between them
  const hemTop = W - 6 * S
  for (let x = 0; x < W; x++) {
    for (const yy of [hemTop, W - 2 * S]) { // the two couched gold lines
      img.set(x, yy, shade(gold, 0.85 + h2(7366, x, yy) * 0.3))
      img.set(x, yy + 1, shade(gold, 0.6)) // shadow thread under each line
    }
    // lozenge stitch: zigzag thread bouncing between the two lines (wraps: W is
    // a multiple of the 4S period)
    const p = x % (4 * S)
    const rise = p < 2 * S ? p : 4 * S - p // 0..2S..0 triangle wave
    img.set(x, W - 2 * S - 1 - Math.round(rise * 1.4), shade(gold, 0.9))
  }
  if (S >= 2) { // weave detail: crosshatch on the hem + crush marks in the field
    for (let y = hemTop + 2; y < W - 2 * S - 1; y++) for (let x = 0; x < W; x++) {
      if ((x + y) % (2 * S) === 0) img.set(x, y, shade(img.get(x, y), 0.88)) // weft shadow
    }
    for (let k = 0; k < 6; k++) { // diagonal crush marks where the pile folds
      const cx = Math.floor(h2(7367, k, 99) * W)
      const cy = Math.floor(h2(7367, k, 77) * hemTop * 0.9)
      for (let t = 0; t < 5 * S; t++) {
        const y = cy + t
        if (y >= hemTop - 1) break
        img.setWrap(cx + Math.round(t * 0.5), y, shade(velvet, 0.78))
      }
    }
  }
  if (S >= 4) { // thread glints: single texels of hot gold + pile sparkle
    const at = (x, y) => img.get(Math.round(x), Math.round(y))
    for (let x = 0; x < W; x += 1) { // glints riding the couched lines
      if (rnd() < 0.16) img.set(x, hemTop, goldLit)
      if (rnd() < 0.16) img.set(x, W - 2 * S, goldLit)
    }
    for (let i = 0; i < 90; i++) { // stray lit pile fibres in the field
      const x = Math.floor(rnd() * W), y = Math.floor(rnd() * (hemTop - 2))
      img.set(x, y, shade(at(x, y), 1.15 + rnd() * 0.2))
    }
  }
  return img
}

export const textures = [
  { name: 'crystal-orb', wrap: true, draw: drawOrb, authored4x: true },
  { name: 'arcane-velvet', wrap: true, draw: drawVelvet, authored4x: true }
]
