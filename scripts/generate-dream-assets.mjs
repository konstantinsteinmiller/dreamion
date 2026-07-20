/**
 * Dreamion pixel-art asset generator — multi-detail edition.
 *
 * Every asset is DRAWN at two logical scales and shipped at three levels:
 *   `name.png`     — low    (S=1, the authentic chunky reference style)
 *   `name.2x.png`  — medium (S=2, REDRAWN with real extra detail: finer
 *                    grain, more shading bands, faces/folds/facets)
 *   `name.4x.png`  — high   (Scale2x of the authored S=2 art: the extra
 *                    detail plus smoothed staircase corners)
 *
 * S-parameterization rules: STRUCTURAL sizes scale with S (brick courses,
 * plank heights, silhouettes), FINE detail stays texel-sized (mortar lines,
 * grain, speckle — so higher levels genuinely resolve more detail), and
 * S≥2 adds authored extras gated behind `if (S >= 2)`.
 *
 * Zero dependencies (own PNG encoder). Deterministic (seeded RNG).
 * Run:  node scripts/generate-dream-assets.mjs
 */
import { deflateSync } from 'node:zlib'
import { writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const OUT_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'images', 'dream')
mkdirSync(OUT_DIR, { recursive: true })

// ─── PNG encoder ────────────────────────────────────────────────────────────
const CRC_TABLE = (() => {
  const t = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    t[n] = c >>> 0
  }
  return t
})()
const crc32 = (buf) => {
  let c = 0xffffffff
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}
const chunk = (type, data) => {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(body))
  return Buffer.concat([len, body, crc])
}
const encodePng = (w, h, rgba) => {
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(w, 0)
  ihdr.writeUInt32BE(h, 4)
  ihdr[8] = 8
  ihdr[9] = 6
  const raw = Buffer.alloc((w * 4 + 1) * h)
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0
    rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4)
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0))
  ])
}

// ─── Seeded RNG ─────────────────────────────────────────────────────────────
const mulberry32 = (seed) => () => {
  seed |= 0
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

// ─── Color + image helpers ──────────────────────────────────────────────────
const hex = (s) => {
  const v = s.replace('#', '')
  return [parseInt(v.slice(0, 2), 16), parseInt(v.slice(2, 4), 16), parseInt(v.slice(4, 6), 16), 255]
}
const shade = (c, f) => [
  Math.max(0, Math.min(255, Math.round(c[0] * f))),
  Math.max(0, Math.min(255, Math.round(c[1] * f))),
  Math.max(0, Math.min(255, Math.round(c[2] * f))),
  c[3] ?? 255
]
const mix = (a, b, t) => [
  Math.round(a[0] + (b[0] - a[0]) * t),
  Math.round(a[1] + (b[1] - a[1]) * t),
  Math.round(a[2] + (b[2] - a[2]) * t),
  255
]

class Img {
  constructor(w, h, fill = null) {
    this.w = w
    this.h = h
    this.data = Buffer.alloc(w * h * 4)
    if (fill) this.rect(0, 0, w, h, fill)
  }
  set(x, y, c) {
    x = Math.round(x)
    y = Math.round(y)
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return
    const i = (y * this.w + x) * 4
    this.data[i] = c[0]; this.data[i + 1] = c[1]; this.data[i + 2] = c[2]; this.data[i + 3] = c[3] ?? 255
  }
  setWrap(x, y, c) {
    this.set(((Math.round(x) % this.w) + this.w) % this.w, ((Math.round(y) % this.h) + this.h) % this.h, c)
  }
  get(x, y) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return [0, 0, 0, 0]
    const i = (y * this.w + x) * 4
    return [this.data[i], this.data[i + 1], this.data[i + 2], this.data[i + 3]]
  }
  rect(x, y, w, h, c) {
    for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) this.set(xx, yy, c)
  }
  ellipse(cx, cy, rx, ry, c) {
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++)
      for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
        const dx = (x - cx) / rx
        const dy = (y - cy) / ry
        if (dx * dx + dy * dy <= 1) this.set(x, y, c)
      }
  }
  /** 1px contour around all opaque pixels (transparent-bg sprites/icons). */
  outline(color = [18, 14, 12, 255]) {
    const copy = Buffer.from(this.data)
    const solid = (x, y) => x >= 0 && y >= 0 && x < this.w && y < this.h && copy[(y * this.w + x) * 4 + 3] > 0
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++) {
        if (solid(x, y)) continue
        if (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1)) this.set(x, y, color)
      }
  }
}

// ─── Scale2x (EPX) — used ONLY for the 4x step on top of authored 2x art ────
const scale2x = (src, wrap) => {
  const out = new Img(src.w * 2, src.h * 2)
  const at = (x, y) => {
    if (wrap) {
      x = ((x % src.w) + src.w) % src.w
      y = ((y % src.h) + src.h) % src.h
    } else {
      x = Math.max(0, Math.min(src.w - 1, x))
      y = Math.max(0, Math.min(src.h - 1, y))
    }
    return src.data.readUInt32LE((y * src.w + x) * 4)
  }
  const put = (x, y, v) => out.data.writeUInt32LE(v, (y * out.w + x) * 4)
  for (let y = 0; y < src.h; y++)
    for (let x = 0; x < src.w; x++) {
      const B = at(x, y - 1)
      const D = at(x - 1, y)
      const E = at(x, y)
      const F = at(x + 1, y)
      const H = at(x, y + 1)
      let e0 = E, e1 = E, e2 = E, e3 = E
      if (B !== H && D !== F) {
        e0 = D === B ? D : E
        e1 = B === F ? F : E
        e2 = D === H ? D : E
        e3 = H === F ? F : E
      }
      put(x * 2, y * 2, e0)
      put(x * 2 + 1, y * 2, e1)
      put(x * 2, y * 2 + 1, e2)
      put(x * 2 + 1, y * 2 + 1, e3)
    }
  return out
}

/**
 * Cross-texture consistency unifier (P2). A single, SUBTLE, TILE-SAFE finishing
 * pass so tiles authored by different draw passes share consistent depth &
 * contrast. Per-pixel ONLY (no position term) → stays perfectly seamless.
 *   • mild S-curve local contrast (push luma ~10% away from mid, smooth-clamped)
 *   • shadow deepen  (dark pixels ×~0.90 → tactile AO in crevices/mortar)
 *   • highlight lift  (bright pixels ×~1.05 → subtle sheen on raised bits)
 * Hue is preserved (RGB scaled together). Mutates & returns the image.
 */
const finishTile = (img) => {
  const CONTRAST = 0.2 // S-curve blend → ~+10% local contrast near mid-grey
  const SHADOW_LO = 0.35 // luma below this begins to deepen …
  const SHADOW_DEEP = 0.1 // … down to ×0.90 at pure black
  const HILITE_HI = 0.75 // luma above this begins to lift …
  const HILITE_LIFT = 0.05 // … up to ×1.05 at pure white
  const smoothstep = (t) => t * t * (3 - 2 * t) // S-curve, flat slopes at 0/1
  const clamp01 = (t) => (t < 0 ? 0 : t > 1 ? 1 : t)
  const clamp255 = (v) => (v < 0 ? 0 : v > 255 ? 255 : Math.round(v))
  const d = img.data
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] === 0) continue // never touch fully-transparent texels
    let r = d[i], g = d[i + 1], b = d[i + 2]
    const luma = 0.299 * r + 0.587 * g + 0.114 * b // 0..255
    const n = luma / 255 // 0..1
    // 1) local contrast: blend toward a smoothstep S-curve, then rescale RGB
    //    by the luma ratio so hue is untouched (no desaturation).
    if (luma > 1) {
      const target = (n * (1 - CONTRAST) + smoothstep(n) * CONTRAST) * 255
      const g1 = target / luma
      r *= g1; g *= g1; b *= g1
    }
    // 2) tonal depth: smooth ramps (no hard threshold → no banding on gradients)
    let mul = 1
    if (n < SHADOW_LO) mul *= 1 - SHADOW_DEEP * smoothstep(clamp01((SHADOW_LO - n) / SHADOW_LO))
    if (n > HILITE_HI) mul *= 1 + HILITE_LIFT * smoothstep(clamp01((n - HILITE_HI) / (1 - HILITE_HI)))
    if (mul !== 1) { r *= mul; g *= mul; b *= mul }
    d[i] = clamp255(r); d[i + 1] = clamp255(g); d[i + 2] = clamp255(b)
  }
  return img
}

/** Render at S=1 (low) and S=2 (medium, authored detail); high = Scale2x(S2). */
const saveLod = (name, wrap, draw) => {
  const base = name.replace(/\.png$/, '')
  const s1 = draw(1)
  const s2 = draw(2)
  // TILING textures get the unifier BEFORE s4 is upsampled from s2, so all
  // three LODs inherit identical finishing. Cutout sprites (wrap=false) are
  // left untouched — their authored alpha/edges must stay exact.
  if (wrap) {
    finishTile(s1)
    finishTile(s2)
  }
  const s4 = scale2x(s2, wrap)
  for (const [suffix, img] of [['', s1], ['.2x', s2], ['.4x', s4]]) {
    writeFileSync(join(OUT_DIR, `${base}${suffix}.png`), encodePng(img.w, img.h, img.data))
  }
  console.log(`  ${base}.png  ${s1.w}x${s1.h} → ${s2.w}x${s2.h} → ${s4.w}x${s4.h}`)
}

// ═══ TILEABLE TEXTURES ══════════════════════════════════════════════════════

const drawWallStone = (S) => {
  const rnd = mulberry32(101)
  const W = 64 * S
  const img = new Img(W, W)
  const mortar = hex('#141519')
  const bases = ['#3d4046', '#45484f', '#34373c', '#4a4d55'].map(hex)
  img.rect(0, 0, W, W, mortar)
  const BH = 16 * S
  const BW = 32 * S
  for (let row = 0; row < 4; row++) {
    const off = row % 2 ? BW / 2 : 0
    for (let col = -1; col < 3; col++) {
      const bx = col * BW + off
      const base = bases[Math.floor(rnd() * bases.length)]
      for (let y = row * BH; y < row * BH + BH - 2; y++)
        for (let x = bx; x < bx + BW - 2; x++) {
          let c = base
          const r = rnd()
          // per-texel speckle — S2 resolves finer stone grain automatically
          if (r < 0.1) c = shade(base, 0.82)
          else if (r < 0.16) c = shade(base, 1.16)
          if (S >= 2) {
            // soft per-stone vertical gradient (real added detail)
            const f = 1 + 0.08 - ((y - row * BH) / BH) * 0.14
            c = shade(c, f)
          }
          img.setWrap(x, y, c)
        }
      for (let x = bx; x < bx + BW - 2; x++) {
        img.setWrap(x, row * BH, shade(base, 1.28))
        img.setWrap(x, row * BH + BH - 3, shade(base, 0.66))
      }
      for (let y = row * BH; y < row * BH + BH - 2; y++) img.setWrap(bx, y, shade(base, 1.14))
      // chips / cracks — longer meandering cracks at S2
      const cracks = S >= 2 ? 2 : rnd() < 0.5 ? 1 : 0
      for (let ci = 0; ci < cracks; ci++) {
        let cx = bx + 4 * S + Math.floor(rnd() * (BW - 10 * S))
        let cy = row * BH + 3 * S + Math.floor(rnd() * (BH - 8 * S))
        const len = S >= 2 ? 6 + Math.floor(rnd() * 8) : 3 + Math.floor(rnd() * 3)
        for (let s = 0; s < len; s++) {
          img.setWrap(cx, cy, shade(base, 0.58))
          if (S >= 2 && rnd() < 0.4) img.setWrap(cx + 1, cy, shade(base, 0.75))
          cx += rnd() < 0.5 ? 1 : 0
          cy += rnd() < 0.7 ? 1 : 0
        }
      }
      // S2: occasional lichen fleck
      if (S >= 2 && rnd() < 0.3) {
        const lx = bx + Math.floor(rnd() * BW)
        const ly = row * BH + Math.floor(rnd() * BH)
        img.setWrap(lx, ly, hex('#3a4a34'))
        img.setWrap(lx + 1, ly, hex('#2e3c2a'))
      }
    }
  }
  return img
}

// ── dungeon surfaces: organic cave rock (no brick grid), rocky cave floor,
//    and a glowing crystal-vein variant for accent walls ──
const blobWrap = (img, cx, cy, r, c) => {
  for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    if (dx * dx + dy * dy > r * r) continue
    img.setWrap(cx + dx, cy + dy, c)
  }
}
const grain = (img, rnd, amt) => {
  const W = img.w
  for (let i = 0; i < W * W * amt; i++) {
    const x = Math.floor(rnd() * W), y = Math.floor(rnd() * W)
    img.setWrap(x, y, shade(img.get(x, y), rnd() < 0.5 ? 0.8 : 1.2))
  }
}
const cracks = (img, rnd, n, dark) => {
  const W = img.w
  for (let ci = 0; ci < n; ci++) {
    let cx = Math.floor(rnd() * W), cy = Math.floor(rnd() * W)
    const len = 8 + Math.floor(rnd() * 22)
    for (let s = 0; s < len; s++) {
      img.setWrap(cx, cy, dark)
      if (rnd() < 0.35) img.setWrap(cx + 1, cy, shade(dark, 1.3))
      cx += rnd() < 0.55 ? 1 : (rnd() < 0.5 ? 0 : -1)
      cy += rnd() < 0.68 ? 1 : 0
    }
  }
}
// an irregular rock patch = a few overlapping blobs, so it reads as craggy
// stone rather than a polka dot
const clump = (img, rnd, cx, cy, r, c) => {
  const n = 3 + Math.floor(rnd() * 3)
  for (let k = 0; k < n; k++) {
    const ox = Math.round((rnd() - 0.5) * r * 1.4)
    const oy = Math.round((rnd() - 0.5) * r * 1.4)
    blobWrap(img, cx + ox, cy + oy, Math.max(1, Math.round(r * (0.5 + rnd() * 0.6))), c)
  }
}
// ── high-fidelity rock relief kit (baked lighting: key light from top-LEFT) ──
// Since the engine is UNLIT, ALL form must be painted in. These helpers bake
// crevice shadow / ridge highlight / layered strata straight into the texel so
// flat rock reads as deep, craggy stone. Everything wraps → seamlessly tileable.

// A raised stone plate: a lumpy blob whose top-left facets catch light and whose
// bottom-right falls into shadow, with a darkened rim (ambient occlusion). Many
// overlapping plates build a genuinely craggy, three-dimensional rock face.
const stonePlate = (img, rnd, cx, cy, r, base, relief = 0.48) => {
  const lobes = 2 + Math.floor(rnd() * 3)
  for (let k = 0; k < lobes; k++) {
    const ox = Math.round((rnd() - 0.5) * r * 1.3)
    const oy = Math.round((rnd() - 0.5) * r * 1.3)
    const rr = Math.max(1, Math.round(r * (0.55 + rnd() * 0.6)))
    const inv = 1 / rr
    for (let dy = -rr; dy <= rr; dy++) for (let dx = -rr; dx <= rr; dx++) {
      const d2 = dx * dx + dy * dy
      if (d2 > rr * rr) continue
      const nx = dx * inv, ny = dy * inv
      const lit = (-nx - ny) * 0.7071 // dot(surface normal, top-left light)
      const edge = d2 * inv * inv // 0 centre → 1 rim
      let f = 1 + lit * relief - edge * 0.14 // lit lip + rim occlusion
      if (rnd() < 0.16) f *= rnd() < 0.5 ? 0.88 : 1.12 // micro grain
      img.setWrap(cx + ox + dx, cy + oy + dy, shade(base, f))
    }
  }
}
// Horizontal sedimentary strata that WRAP both axes (warp periodic in x; band
// period divides the tile in y). Multiplies existing pixels into wavy layered
// bands, sharpening each trough into a dark seam with a bright lip above it.
const strata = (img, rnd, bands, amp) => {
  const W = img.w
  const ph = rnd() * Math.PI * 2
  const warpF = 1 + Math.floor(rnd() * 2)
  const warpA = W * 0.02
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const warp = Math.sin((x / W) * Math.PI * 2 * warpF + ph) * warpA
    const v = Math.sin(((y + warp) / W) * Math.PI * 2 * bands + ph)
    let f = 1 + v * amp
    if (v < -0.88) f *= 0.84 // dark bedding seam
    else if (v > 0.55 && v < 0.78) f *= 1.06 // lit ridge above it
    img.setWrap(x, y, shade(img.get(x, y), f))
  }
}
// Angular crevice cracks: a dark fissure with a lit upper-left lip and a deep
// lower-right shadow, so the split reads as real relief. Colours are sampled
// from whatever rock lies beneath, so it works for any palette.
const reliefCracks = (img, rnd, n, dark) => {
  const W = img.w
  const gw = (x, y) => img.get(((x % W) + W) % W, ((y % W) + W) % W)
  for (let ci = 0; ci < n; ci++) {
    let cx = Math.floor(rnd() * W), cy = Math.floor(rnd() * W)
    const len = 10 + Math.floor(rnd() * 26)
    let dir = rnd() < 0.5 ? 1 : -1
    for (let s = 0; s < len; s++) {
      img.setWrap(cx - 1, cy, shade(gw(cx - 1, cy), 1.4)) // lit lip
      img.setWrap(cx, cy - 1, shade(gw(cx, cy - 1), 1.3))
      img.setWrap(cx, cy, dark) // crevice floor
      if (rnd() < 0.5) img.setWrap(cx + 1, cy, shade(dark, 1.2))
      img.setWrap(cx + 1, cy + 1, shade(gw(cx + 1, cy + 1), 0.68)) // cast shadow
      cx += rnd() < 0.5 ? dir : rnd() < 0.5 ? 0 : -dir
      cy += rnd() < 0.72 ? 1 : 0
      if (rnd() < 0.12) dir = -dir // angular jog
    }
  }
}
// Fine mineral speckle: quartz glint, dark iron pits, optional tinted flecks.
const mineralSpeckle = (img, rnd, density, glints) => {
  const W = img.w
  const n = Math.floor(W * W * density)
  for (let i = 0; i < n; i++) {
    const x = Math.floor(rnd() * W), y = Math.floor(rnd() * W)
    const r = rnd()
    if (r < 0.38) img.setWrap(x, y, shade(img.get(x, y), 1.5)) // quartz glint
    else if (r < 0.7) img.setWrap(x, y, shade(img.get(x, y), 0.6)) // dark pit
    else if (glints && glints.length && r < 0.86) img.setWrap(x, y, glints[Math.floor(rnd() * glints.length)])
    else img.setWrap(x, y, shade(img.get(x, y), rnd() < 0.5 ? 0.85 : 1.15))
  }
}
// The shared craggy-rock engine used by cave-rock, snow-rock and ore-vein.
const craggyRock = (S, o) => {
  const rnd = mulberry32(o.seed)
  const W = 64 * S
  const img = new Img(W, W)
  const bases = o.bases.map(hex)
  img.rect(0, 0, W, W, bases[(bases.length / 2) | 0])
  // 1) broad tonal blotches so a tiled field never looks uniform
  for (let i = 0; i < 6; i++)
    stonePlate(img, rnd, Math.floor(rnd() * W), Math.floor(rnd() * W), (9 + Math.floor(rnd() * 7)) * S, bases[Math.floor(rnd() * bases.length)], 0.16)
  // 2) the craggy rock face itself — dense overlapping lit plates
  for (let i = 0; i < 48 * S; i++)
    stonePlate(img, rnd, Math.floor(rnd() * W), Math.floor(rnd() * W), (3 + Math.floor(rnd() * 5)) * S, bases[Math.floor(rnd() * bases.length)], 0.52)
  // 3) layered strata, 4) deep angular cracks, 5) mineral speckle
  strata(img, rnd, o.bands ?? 3, o.strataAmp ?? 0.12)
  reliefCracks(img, rnd, (o.crackN ?? 6) * S, hex(o.crevice))
  mineralSpeckle(img, rnd, o.speckle ?? 0.05, (o.glints || []).map(hex))
  return img
}
// Hero cave rock: layered strata, deep angular crevices, lit ridges, minerals.
const drawCaveRock = (S) => craggyRock(S, {
  seed: 717,
  bases: ['#3f3a32', '#4a443a', '#332f28', '#524a3f', '#2c2822', '#463f36'],
  crevice: '#1a1712', bands: 3, strataAmp: 0.14, crackN: 7, speckle: 0.06,
  glints: ['#6c6452', '#7a7466', '#585040']
})
// Rocky/gravelly cave ground: embedded lit stones over packed dirt, damp seams.
const drawCaveFloor = (S) => {
  const rnd = mulberry32(818)
  const W = 64 * S
  const img = new Img(W, W)
  const gw = (x, y) => img.get(((x % W) + W) % W, ((y % W) + W) % W)
  const soils = ['#443d33', '#3c362c', '#4b4438', '#37312a', '#413a2f'].map(hex)
  img.rect(0, 0, W, W, soils[0])
  // packed-dirt substrate with gentle relief
  for (let i = 0; i < 42 * S; i++)
    stonePlate(img, rnd, Math.floor(rnd() * W), Math.floor(rnd() * W), (3 + Math.floor(rnd() * 4)) * S, soils[Math.floor(rnd() * soils.length)], 0.2)
  grain(img, rnd, 0.22)
  // damp darker patches (low, wet ground)
  for (let i = 0; i < 5; i++)
    stonePlate(img, rnd, Math.floor(rnd() * W), Math.floor(rnd() * W), (7 + Math.floor(rnd() * 6)) * S, hex('#2a251d'), 0.1)
  // embedded stones & gravel — rounded, top-lit, with a contact shadow beneath
  const pebble = ['#5b5346', '#655c4c', '#4a4339', '#6f6555', '#524a3e', '#726a58'].map(hex)
  for (let i = 0; i < 46 * S; i++) {
    const x = Math.floor(rnd() * W), y = Math.floor(rnd() * W), r = (1 + Math.floor(rnd() * 3)) * S
    const base = pebble[Math.floor(rnd() * pebble.length)]
    const inv = 1 / r
    for (let dx = -r; dx <= r; dx++) img.setWrap(x + dx, y + r + 1, shade(gw(x + dx, y + r + 1), 0.7)) // shadow
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      const d2 = dx * dx + dy * dy
      if (d2 > r * r) continue
      const lit = (-dx * inv - dy * inv) * 0.7071
      img.setWrap(x + dx, y + dy, shade(base, 1 + lit * 0.5 - d2 * inv * inv * 0.16))
    }
    if (rnd() < 0.6) img.setWrap(x - Math.ceil(r * 0.4), y - Math.ceil(r * 0.4), shade(base, 1.4)) // top glint
  }
  reliefCracks(img, rnd, 4 * S, hex('#201c15'))
  mineralSpeckle(img, rnd, 0.03, [hex('#6f6555')])
  return img
}
// ── VOLCANO (floor 7) textures ───────────────────────────────────────────────
// Molten lava: a glowing molten field threaded with white-hot rivers, dotted
// with dark cooled-crust islands each rimmed by bright incandescent lava. Bright
// by design (the engine is unlit) so it reads as self-luminous magma.
const drawLava = (S) => {
  const rnd = mulberry32(731)
  const W = 64 * S
  const img = new Img(W, W)
  const white = [255, 255, 255, 255]
  const hot = hex('#ffd457'), mid = hex('#f0791c'), cool = hex('#c14212'), deep = hex('#7d1e07')
  img.rect(0, 0, W, W, mid)
  // 1) broad convecting flow: soft blotches of hotter / cooler molten rock
  for (let i = 0; i < 12; i++)
    stonePlate(img, rnd, Math.floor(rnd() * W), Math.floor(rnd() * W), (7 + Math.floor(rnd() * 9)) * S, [hot, mid, cool, deep][Math.floor(rnd() * 4)], 0.12)
  // 2) white-hot molten rivers threading through, glowing brightest at the core
  for (let ci = 0; ci < 9 * S; ci++) {
    let cx = Math.floor(rnd() * W), cy = Math.floor(rnd() * W)
    const len = 14 + Math.floor(rnd() * 30)
    let dir = rnd() < 0.5 ? 1 : -1
    for (let s = 0; s < len; s++) {
      img.setWrap(cx, cy, mix(hot, white, 0.45)) // incandescent core
      img.setWrap(cx + 1, cy, hot)
      img.setWrap(cx - 1, cy, mix(mid, hot, 0.5))
      cx += rnd() < 0.5 ? dir : rnd() < 0.5 ? 0 : -dir
      cy += rnd() < 0.6 ? 1 : 0
      if (rnd() < 0.14) dir = -dir
    }
  }
  // 3) dark cooled-crust islands, each haloed by a ring of bright hot lava
  for (let i = 0; i < 7 * S; i++) {
    const x = Math.floor(rnd() * W), y = Math.floor(rnd() * W), r = (3 + Math.floor(rnd() * 4)) * S
    blobWrap(img, x, y, r + 1 * S, hot) // incandescent rim
    clump(img, rnd, x, y, r, hex('#1b1008')) // charred basalt crust
    if (rnd() < 0.7) img.setWrap(x + 1, y - 1, mix(mid, hot, 0.6)) // an ember crack on the crust
  }
  grain(img, rnd, 0.16)
  return img
}
// Dark volcanic basalt wall rock, its crevices aglow with trapped ember light.
const drawBasaltRock = (S) => craggyRock(S, {
  seed: 733,
  bases: ['#221d1b', '#2b2422', '#181312', '#332a26', '#141010', '#26201d'],
  crevice: '#0a0605', bands: 2, strataAmp: 0.1, crackN: 7, speckle: 0.05,
  glints: ['#d0521a', '#e07028', '#8a3010'] // ember flecks caught in the cracks
})
// The crater floor: a cooled basalt crust fractured by GLOWING magma seams.
const drawMagmaFloor = (S) => {
  const rnd = mulberry32(739)
  const W = 64 * S
  const img = new Img(W, W)
  const gw = (x, y) => img.get(((x % W) + W) % W, ((y % W) + W) % W)
  const soils = ['#2a2320', '#231d1a', '#332a25', '#1d1815', '#2e2621'].map(hex)
  img.rect(0, 0, W, W, soils[0])
  for (let i = 0; i < 40 * S; i++)
    stonePlate(img, rnd, Math.floor(rnd() * W), Math.floor(rnd() * W), (3 + Math.floor(rnd() * 4)) * S, soils[Math.floor(rnd() * soils.length)], 0.34)
  grain(img, rnd, 0.2)
  // glowing magma seams cracking through the cooled crust (bright core + halo)
  const hotCore = hex('#ffe07a'), hotEdge = hex('#ff9a34')
  for (let ci = 0; ci < 5 * S; ci++) {
    let cx = Math.floor(rnd() * W), cy = Math.floor(rnd() * W)
    const len = 16 + Math.floor(rnd() * 28)
    let dir = rnd() < 0.5 ? 1 : -1
    for (let s = 0; s < len; s++) {
      img.setWrap(cx - 1, cy, shade(gw(cx - 1, cy), 0.55)) // dark lip
      img.setWrap(cx, cy, hotCore)
      img.setWrap(cx + 1, cy, hotEdge)
      img.setWrap(cx + 2, cy, shade(gw(cx + 2, cy), 0.55))
      cx += rnd() < 0.5 ? dir : rnd() < 0.5 ? 0 : -dir
      cy += rnd() < 0.66 ? 1 : 0
      if (rnd() < 0.12) dir = -dir
    }
  }
  reliefCracks(img, rnd, 3 * S, hex('#120c09'))
  mineralSpeckle(img, rnd, 0.03, [hex('#c8501e')])
  return img
}
// ── GLACIER (floor 8) textures ───────────────────────────────────────────────
// Wind-packed glacial snow ground: bright drifts sculpted by top-left light, cool
// blue shadow in the hollows, the odd patch of bare blue ice showing through, and
// a fine dusting of sparkle. Reads as a trodden snow-field, not a flat white sheet.
const drawIceFloor = (S) => {
  const rnd = mulberry32(841)
  const W = 64 * S
  const img = new Img(W, W)
  const snows = ['#e9f1fb', '#dfeaf7', '#f2f7fe', '#d6e3f2', '#eaf2fc'].map(hex)
  img.rect(0, 0, W, W, snows[0])
  // broad wind-drift undulation so a tiled field never looks uniform
  for (let i = 0; i < 8; i++)
    stonePlate(img, rnd, Math.floor(rnd() * W), Math.floor(rnd() * W), (8 + Math.floor(rnd() * 8)) * S, snows[Math.floor(rnd() * snows.length)], 0.14)
  // sculpted sastrugi lumps — sharp lit crest, cool-blue lee shadow
  for (let i = 0; i < 34 * S; i++)
    stonePlate(img, rnd, Math.floor(rnd() * W), Math.floor(rnd() * W), (2 + Math.floor(rnd() * 4)) * S, snows[Math.floor(rnd() * snows.length)], 0.34)
  // bare glacier-ice showing through the snow — flat blue lenses
  for (let i = 0; i < 6 * S; i++)
    clump(img, rnd, Math.floor(rnd() * W), Math.floor(rnd() * W), (2 + Math.floor(rnd() * 3)) * S, hex(rnd() < 0.5 ? '#b7d2ec' : '#a6c6e6'))
  strata(img, rnd, 2, 0.07) // faint wind-ripple banding
  reliefCracks(img, rnd, 3 * S, hex('#9fbbdd')) // hairline crevasses (cool, not black)
  mineralSpeckle(img, rnd, 0.05, [hex('#ffffff'), hex('#dcedff'), hex('#cfe2fa')]) // frost sparkle
  grain(img, rnd, 0.1)
  return img
}
// A FROZEN SEA sheet: translucent blue ice fractured by a web of pale pressure
// cracks, with trapped air bubbles and a bright specular glint. Deliberately
// luminous-pale (the engine is unlit) so it reads as glassy ice, not deep water.
const drawFrozenSea = (S) => {
  const rnd = mulberry32(847)
  const W = 64 * S
  const img = new Img(W, W)
  const ices = ['#6fa6d8', '#7fb4e2', '#5f97cc', '#8ec1ea', '#68a0d2'].map(hex)
  img.rect(0, 0, W, W, ices[0])
  // broad tonal floes — sheets of slightly different thickness/clarity
  for (let i = 0; i < 10; i++)
    stonePlate(img, rnd, Math.floor(rnd() * W), Math.floor(rnd() * W), (7 + Math.floor(rnd() * 9)) * S, ices[Math.floor(rnd() * ices.length)], 0.12)
  // trapped-air bubble clusters (bright dots with a faint dark rim)
  for (let i = 0; i < 26 * S; i++) {
    const x = Math.floor(rnd() * W), y = Math.floor(rnd() * W)
    img.setWrap(x, y, hex('#dcecfb')); if (rnd() < 0.5) img.setWrap(x + 1, y + 1, shade(img.get(((x + 1) % W + W) % W, ((y + 1) % W + W) % W), 0.85))
  }
  // the pressure-crack web: pale fracture lines forking across the sheet
  const pale = hex('#cfe6fb'), core = hex('#eaf5ff')
  for (let ci = 0; ci < 7 * S; ci++) {
    let cx = Math.floor(rnd() * W), cy = Math.floor(rnd() * W)
    const len = 16 + Math.floor(rnd() * 30)
    let dir = rnd() < 0.5 ? 1 : -1
    for (let s = 0; s < len; s++) {
      img.setWrap(cx, cy, core) // bright fracture core
      img.setWrap(cx + 1, cy, pale)
      img.setWrap(cx, cy + 1, shade(img.get(((cx) % W + W) % W, ((cy + 1) % W + W) % W), 0.8)) // hairline shadow
      cx += rnd() < 0.5 ? dir : rnd() < 0.5 ? 0 : -dir
      cy += rnd() < 0.55 ? 1 : 0
      if (rnd() < 0.16) dir = -dir
      if (rnd() < 0.08) { blobWrap(img, cx, cy, 1 * S, pale) } // a small star-burst spall
    }
  }
  // a couple of bright specular sheens catching the sky
  for (let i = 0; i < 4 * S; i++) blobWrap(img, Math.floor(rnd() * W), Math.floor(rnd() * W), (2 + Math.floor(rnd() * 2)) * S, hex('#bfe0fb'))
  grain(img, rnd, 0.08)
  return img
}
// Ice-crusted crag rock: cold blue-grey stone glazed with rime, its crevices a
// deep glacial teal, lit facets frosted white — for icy boulders, bergs, ridges.
// Crystalline ICE facets: a wrap-seamless Voronoi shatter. Each cell is one
// glacier facet, shaded by a fake normal (facets angled to the top-left light
// go bright), its boundaries drawn as a deep-blue crevasse with a bright,
// light-catching fracture lip — so tiled ice reads as fractured crystal, not
// smeared sedimentary rock.
const iceShards = (img, rnd, count, palette, crackCol) => {
  const W = img.w
  const seeds = []
  for (let i = 0; i < count; i++)
    seeds.push({ x: rnd() * W, y: rnd() * W, c: palette[Math.floor(rnd() * palette.length)] })
  const LX = -0.7071, LY = -0.7071 // light from the top-left
  const lip = shade(crackCol, 2.6)
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    let best = 1e9, best2 = 1e9, bs = null, bdx = 0, bdy = 0
    for (const s of seeds) {
      let dx = x - s.x; dx -= Math.round(dx / W) * W
      let dy = y - s.y; dy -= Math.round(dy / W) * W
      const d = dx * dx + dy * dy
      if (d < best) { best2 = best; best = d; bs = s; bdx = dx; bdy = dy }
      else if (d < best2) best2 = d
    }
    const d1 = Math.sqrt(best), d2 = Math.sqrt(best2)
    const len = Math.hypot(bdx, bdy) || 1
    // facet lighting: the outward direction stands in for the facet's tilt
    const nlit = (bdx / len) * -LX + (bdy / len) * -LY
    const f = 1 + nlit * 0.16 * Math.min(1, len / (W * 0.13))
    let c = shade(bs.c, f)
    const edge = d2 - d1
    if (edge < 1.15) c = crackCol // crevasse floor
    else if (edge < 3.2) c = mix(c, lip, 0.6) // incandescent fracture lip
    img.set(x, y, c)
  }
}
// Fractured glacier ice: crystalline Voronoi facets, deep-blue crevasses, a
// dusting of rime frost on up-facing facets, and sharp specular glints.
const drawIceRock = (S) => {
  const rnd = mulberry32(853)
  const W = 64 * S
  const img = new Img(W, W)
  const pal = ['#a6c6e4', '#bcd8ee', '#93b6d6', '#c9e1f3', '#89accd', '#b2d2ec'].map(hex)
  img.rect(0, 0, W, W, pal[2])
  // 1) the crystalline facet structure (large primary shards + a few inner facets)
  iceShards(img, rnd, Math.round(7 * S), pal, hex('#2c5f88'))
  iceShards(img, rnd, Math.round(13 * S), pal.map((c) => shade(c, 1.04)), hex('#3a6e94'))
  // 2) broad translucent thickness variation (subtle, keeps facets readable)
  for (let i = 0; i < 4; i++)
    stonePlate(img, rnd, Math.floor(rnd() * W), Math.floor(rnd() * W), (9 + Math.floor(rnd() * 8)) * S, pal[Math.floor(rnd() * pal.length)], 0.08)
  // 3) deep angular fractures threading across facets
  reliefCracks(img, rnd, 5 * S, hex('#2a557a'))
  // 4) a light dusting of rime frost feathered onto up/left-facing facets —
  //    soft, sparse and irregular (not round blobs), so the crystal reads through
  const rime = hex('#e9f3ff'), rimeSh = hex('#cfe1f2')
  for (let i = 0; i < 8 * S; i++) {
    const x = Math.floor(rnd() * W), y = Math.floor(rnd() * W), r = (1 + Math.floor(rnd() * 3)) * S
    const inv = 1 / r
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      const d2 = dx * dx + dy * dy
      if (d2 > r * r) continue
      const lit = (-dx * inv - dy * inv) * 0.7071
      if (lit < 0.25) continue // only the up/left lip catches frost
      if (rnd() < 0.4) continue // feathered edge, not a solid cap
      img.setWrap(x + dx, y + dy, mix(img.get(((x + dx) % W + W) % W, ((y + dy) % W + W) % W), lit > 0.6 ? rime : rimeSh, 0.7))
    }
  }
  // 5) bright glints + a whisper of grain
  mineralSpeckle(img, rnd, 0.04, [hex('#ffffff'), hex('#d8ecff'), hex('#bcd6ef')])
  grain(img, rnd, 0.05)
  return img
}
// Dark rock shot through with metallic ore flecks and a cool crystalline seam.
const drawOreVein = (S) => {
  const img = craggyRock(S, {
    seed: 919,
    bases: ['#2b2823', '#322e27', '#232019', '#38342b', '#1d1a15', '#2f2b24'],
    crevice: '#100e0a', bands: 3, strataAmp: 0.17, crackN: 8, speckle: 0.045,
    glints: ['#4a463c', '#565040']
  })
  const rnd = mulberry32(9191)
  const W = img.w
  // cool crystalline quartz seam — branching, faceted, with a dark halo channel
  const seam = ['#e6f8ff', '#a7dcee', '#5fb8d6', '#2f7f9e']
  for (let v = 0; v < 2 * S; v++) {
    let cx = Math.floor(rnd() * W), cy = Math.floor(rnd() * W)
    const len = 26 + Math.floor(rnd() * 26)
    let dir = rnd() < 0.5 ? 1 : -1
    for (let s = 0; s < len; s++) {
      blobWrap(img, cx, cy, 2 * S, hex('#0c0a07')) // recessed dark channel
      img.setWrap(cx, cy - 1, hex(seam[0])) // lit facet
      img.setWrap(cx, cy, hex(seam[rnd() < 0.5 ? 1 : 0])) // bright core
      img.setWrap(cx - 1, cy, hex(seam[2]))
      img.setWrap(cx + 1, cy, hex(seam[3])) // shadow facet
      if (rnd() < 0.25) img.setWrap(cx + (rnd() < 0.5 ? 2 : -2), cy, hex(seam[2])) // side branch
      cx += rnd() < 0.5 ? dir : 0
      cy += rnd() < 0.6 ? 1 : rnd() < 0.5 ? 0 : -1
      if (rnd() < 0.12) dir = -dir
    }
  }
  // metallic gold/copper flecks scattered high-contrast through the dark rock
  const metal = ['#ffd24a', '#e8a63a', '#c8802a', '#b8621e', '#f6e08a', '#d98a2e']
  for (let i = 0; i < 95 * S; i++) {
    const x = Math.floor(rnd() * W), y = Math.floor(rnd() * W)
    const m = hex(metal[Math.floor(rnd() * metal.length)])
    img.setWrap(x, y, m)
    if (rnd() < 0.4) img.setWrap(x, y - 1, hex('#fff0b0')) // bright glint
    if (rnd() < 0.4) img.setWrap(x + 1, y + 1, shade(m, 0.45)) // shadow
  }
  // a few larger gold nuggets embedded in the stone (lit domes)
  for (let i = 0; i < 6 * S; i++) {
    const x = Math.floor(rnd() * W), y = Math.floor(rnd() * W), r = (1 + Math.floor(rnd() * 2)) * S
    const base = hex('#d8a636'), inv = 1 / r
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (dx * dx + dy * dy > r * r) continue
      img.setWrap(x + dx, y + dy, shade(base, 1 + (-dx * inv - dy * inv) * 0.7071 * 0.6))
    }
    img.setWrap(x - 1, y - 1, hex('#fff0b0'))
  }
  return img
}

// ── cave detail sprites (alpha-cutout, scattered for atmosphere) ──
// Soft translucent outer glow for bioluminescent cutouts: paints a fading halo
// of `rgb` into the transparent texels just outside the sprite silhouette.
const addGlow = (img, rgb, reach = 3, peak = 95) => {
  const mask = Buffer.from(img.data)
  const solid = (x, y) => x >= 0 && y >= 0 && x < img.w && y < img.h && mask[(y * img.w + x) * 4 + 3] > 0
  for (let y = 0; y < img.h; y++) for (let x = 0; x < img.w; x++) {
    if (solid(x, y)) continue
    let d = reach + 1
    for (let ry = -reach; ry <= reach && d > 1; ry++) for (let rx = -reach; rx <= reach; rx++) {
      if (!solid(x + rx, y + ry)) continue
      const dd = Math.max(Math.abs(rx), Math.abs(ry))
      if (dd < d) d = dd
    }
    if (d <= reach) img.set(x, y, [rgb[0], rgb[1], rgb[2], Math.max(14, Math.round(peak * (1 - (d - 1) / reach)))])
  }
}
// A glowing crystal cluster: several faceted shards, each with a lit left facet,
// a shadowed right facet, a bright inner-glow ridge and a translucent tip.
const drawCrystal = (S) => {
  const img = new Img(18 * S, 22 * S)
  const put = (lx, ly, c) => img.rect(Math.round(lx) * S, Math.round(ly) * S, S, S, c)
  const shard = (bx, by, w, h, tilt, hue) => {
    for (let i = 0; i < h; i++) {
      const t = i / h // 0 base → 1 tip
      const hw = w * (1 - t * 0.82)
      const cx = bx + tilt * i
      for (let dx = -Math.ceil(hw); dx <= Math.ceil(hw); dx++) {
        const ad = Math.abs(dx) / (hw || 1)
        if (ad > 1) continue
        let c
        if (ad < 0.3) c = mix(hue.dark, hue.core, 0.4 + t * 0.6) // glowing centre ridge
        else if (dx < 0) c = mix(hue.dark, hue.lit, 0.45 + t * 0.4) // lit left facet
        else c = shade(hue.dark, 0.72 + t * 0.28) // shadowed right facet
        put(cx + dx, by - i, c)
      }
      if (i === h - 1) put(cx, by - i, mix(hue.core, [255, 255, 255, 255], 0.4)) // bright tip
    }
  }
  const blue = { core: hex('#e6fbff'), lit: hex('#8fe4f6'), dark: hex('#2c86ac') }
  const teal = { core: hex('#e8fff4'), lit: hex('#8ff0d4'), dark: hex('#2fa189') }
  shard(9, 20, 2.6, 17, 0.02, blue) // tall centre
  shard(5.5, 20, 1.7, 11, -0.07, teal)
  shard(12.6, 20, 1.9, 13, 0.06, blue)
  shard(7.5, 20, 1.2, 7, -0.03, teal) // small front shard
  shard(11, 20, 1.1, 6, 0.05, blue)
  // scatter a few near-white facet sparkles on the lit sides
  const rnd = mulberry32(4242)
  for (let i = 0; i < 10; i++) {
    const sx = 4 + Math.floor(rnd() * 10), sy = 4 + Math.floor(rnd() * 12)
    if (img.get(sx * S, sy * S)[3] > 0) put(sx, sy, hex('#f2ffff'))
  }
  img.outline([16, 46, 60, 255]) // crisp cool contour
  addGlow(img, [96, 214, 240], 3, 90) // cyan bioluminescent halo
  return img
}
// A clustered cave mushroom: domed bioluminescent caps with gills and shaded
// stems, a bright glowing crown and a soft outer glow.
const drawCaveMushroom = (S) => {
  const img = new Img(16 * S, 16 * S)
  const pset = (lx, ly, c) => img.rect(Math.round(lx) * S, Math.round(ly) * S, S, S, c)
  const shrooms = [
    { sx: 4.5, h: 9, rw: 3.9, cap: hex('#3f96bc'), lit: hex('#8fe6f6'), glow: hex('#d6ffff') },
    { sx: 9.5, h: 6, rw: 3.0, cap: hex('#4aa8cc'), lit: hex('#9ceefb'), glow: hex('#e2ffff') },
    { sx: 7.0, h: 4, rw: 2.3, cap: hex('#357fa4'), lit: hex('#7fd6ee'), glow: hex('#c2f4ff') }
  ]
  for (const m of shrooms) {
    const topY = 15 - m.h
    const cx = m.sx + 1.5
    // stem: tapered, lit on the left, shadowed on the right, flared foot
    for (let y = topY + 1; y < 15; y++) {
      const t = (y - topY) / m.h
      const hw = 0.6 + t * 0.7
      for (let dx = -Math.ceil(hw); dx <= Math.ceil(hw); dx++) {
        if (Math.abs(dx) > hw) continue
        const c = dx < 0 ? hex('#e0d6ba') : dx > hw - 1 ? hex('#8f846a') : hex('#c8bd9e')
        pset(cx + dx, y, c)
      }
    }
    // cap dome: top-lit, dark gill shadow under the front lip
    const rx = m.rw, ry = m.rw * 0.72
    for (let dy = -Math.ceil(ry); dy <= Math.ceil(ry * 0.45); dy++)
      for (let dx = -Math.ceil(rx); dx <= Math.ceil(rx); dx++) {
        const nd = (dx * dx) / (rx * rx) + (dy * dy) / (ry * ry)
        if (nd > 1) continue
        let c
        if (dy > ry * 0.12) c = hex('#1d333d') // shaded underside / gill band
        else {
          const lit = (-dx / rx - dy / ry) * 0.6
          c = shade(m.cap, 1 + lit * 0.42)
        }
        pset(cx + dx, topY + dy, c)
      }
    // radial gills under the front rim
    for (let g = -2; g <= 2; g++) pset(cx + g * (rx / 3), topY + ry * 0.35, hex(g % 2 === 0 ? '#356b7e' : '#22424e'))
    // glowing bioluminescent crown + rim highlight
    for (let dx = -1; dx <= 1; dx++) pset(cx + dx, topY - ry * 0.7, m.glow)
    pset(cx - rx * 0.55, topY - ry * 0.2, m.lit)
    pset(cx + rx * 0.5, topY, m.lit)
    // spore speck highlights
    pset(cx - 1, topY - 1, m.glow)
  }
  img.outline([18, 30, 36, 255])
  addGlow(img, [110, 220, 240], 3, 78) // teal-cyan spore glow
  return img
}
const drawCobweb = (S) => {
  const img = new Img(16 * S, 16 * S)
  const web = hex('#c8ccd2')
  for (let a = 0; a < 5; a++) { // radial strands from the top-left corner
    const ang = (a / 4) * (Math.PI / 2)
    for (let r = 0; r < 15; r++) img.set(Math.round(Math.cos(ang) * r) * S, Math.round(Math.sin(ang) * r) * S, web)
  }
  for (const rr of [4, 8, 12]) for (let a = 0; a <= 8; a++) { // arcs between strands
    const ang = (a / 8) * (Math.PI / 2)
    img.set(Math.round(Math.cos(ang) * rr) * S, Math.round(Math.sin(ang) * rr) * S, web)
  }
  return img
}
const drawBones = (S) => {
  const img = new Img(18 * S, 12 * S)
  const bone = hex('#d8d2bd'), boneD = hex('#a89f86')
  img.ellipse(5 * S, 7 * S, 3 * S, 2.6 * S, bone) // skull
  img.rect(3 * S, 6 * S, 1 * S, 1 * S, hex('#2a241c')); img.rect(6 * S, 6 * S, 1 * S, 1 * S, hex('#2a241c')) // eye sockets
  img.rect(4 * S, 9 * S, 3 * S, 1 * S, boneD) // jaw
  for (const [bx, by, bl] of [[9, 8, 7], [10, 10, 6]]) { // long bones
    img.rect(bx * S, by * S, bl * S, 1.2 * S, bone)
    img.ellipse(bx * S, (by + 0.5) * S, 1 * S, 1 * S, bone)
    img.ellipse((bx + bl) * S, (by + 0.5) * S, 1 * S, 1 * S, bone)
  }
  img.outline([40, 34, 26, 255])
  return img
}

// ── extra dungeon surfaces & props (floors 1-3 fidelity pass) ──
// Damp mossy cave rock: the cave-rock base smothered in heavy green moss —
// used for damp accent floor patches and grotto walls.
const drawMossRock = (S) => {
  const img = drawCaveRock(S) // wet cave-stone substrate
  const rnd = mulberry32(1717)
  const W = img.w
  const gw = (x, y) => img.get(((x % W) + W) % W, ((y % W) + W) % W)
  const isMoss = (x, y) => { const c = gw(x, y); return c[1] > c[0] + 6 && c[1] > c[2] + 6 }
  const mossDark = ['#25401a', '#2b481f', '#1f3616'].map(hex)
  const mossMid = ['#3a5f28', '#457032', '#335823', '#2f5220'].map(hex)
  const mossLit = ['#5c8c3a', '#6fa347', '#79b050'].map(hex)
  // 1) dark under-moss beds (shadow the stone before moss grows on top)
  for (let i = 0; i < 12 * S; i++)
    stonePlate(img, rnd, Math.floor(rnd() * W), Math.floor(rnd() * W), (4 + Math.floor(rnd() * 5)) * S, mossDark[Math.floor(rnd() * 3)], 0.14)
  // 2) layered mottled moss patches with relief (raised cushions)
  for (let i = 0; i < 28 * S; i++)
    stonePlate(img, rnd, Math.floor(rnd() * W), Math.floor(rnd() * W), (2 + Math.floor(rnd() * 4)) * S, mossMid[Math.floor(rnd() * mossMid.length)], 0.4)
  // 3) lit moss-cushion tops + damp sheen, only where moss already lies
  const n = Math.floor(W * W * 0.1)
  for (let i = 0; i < n; i++) {
    const x = Math.floor(rnd() * W), y = Math.floor(rnd() * W)
    if (!isMoss(x, y)) continue
    const r = rnd()
    img.setWrap(x, y, r < 0.5 ? mossLit[Math.floor(rnd() * 3)] : r < 0.68 ? hex('#8ab84a') : shade(gw(x, y), 0.72))
  }
  // 4) wet dark seeps trickling downward over the stone
  for (let i = 0; i < 5 * S; i++) {
    let x = Math.floor(rnd() * W), y = Math.floor(rnd() * W)
    const len = 8 + Math.floor(rnd() * 12)
    for (let s = 0; s < len; s++) {
      img.setWrap(x, y, hex('#17250f'))
      img.setWrap(x + 1, y, shade(gw(x + 1, y), 0.78))
      y += 1
      x += rnd() < 0.3 ? (rnd() < 0.5 ? 1 : -1) : 0
    }
  }
  // 5) a few bright wet-sheen glints on the highest moss
  for (let i = 0; i < 14 * S; i++) {
    const x = Math.floor(rnd() * W), y = Math.floor(rnd() * W)
    if (isMoss(x, y)) img.setWrap(x, y, hex('#bfe884'))
  }
  return img
}
// Cold grey mountain rock crusted with snow — the cap for high peaks / snowy
// path-side accents on floor 2.
const drawSnowRock = (S) => {
  const img = craggyRock(S, {
    seed: 2020,
    bases: ['#5e646c', '#6a7078', '#565c64', '#767c86', '#4e535b', '#6f757f'],
    crevice: '#33383f', bands: 3, strataAmp: 0.14, crackN: 6, speckle: 0.04,
    glints: ['#8890a0', '#9aa2b2']
  })
  const rnd = mulberry32(20202)
  const W = img.w
  // wind-packed snow settling on up-facing surfaces: bright snow, faint blue
  // shadow, and bare rock left showing on the steeper lower/right facets.
  const snowLit = hex('#ffffff'), snow = hex('#eef3fb'), snowSh = hex('#ccd8ec')
  for (let i = 0; i < 22 * S; i++) {
    const x = Math.floor(rnd() * W), y = Math.floor(rnd() * W), r = (3 + Math.floor(rnd() * 6)) * S
    const inv = 1 / r
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      const d2 = dx * dx + dy * dy
      if (d2 > r * r) continue
      const cling = -dy * inv * 0.7 + 0.32 - rnd() * 0.28 // snow clings to the upper face
      if (cling < 0.15) continue // rock shows through below
      const lit = (-dx * inv - dy * inv) * 0.7071
      img.setWrap(x + dx, y + dy, lit > 0.12 ? snowLit : lit < -0.22 ? snowSh : snow)
    }
  }
  // icy sparkle on the snow
  const sp = Math.floor(W * W * 0.02)
  for (let i = 0; i < sp; i++) {
    const x = Math.floor(rnd() * W), y = Math.floor(rnd() * W)
    if (img.get(x, y)[2] > 200) img.setWrap(x, y, rnd() < 0.5 ? hex('#ffffff') : hex('#e4f2ff'))
  }
  // faint blue shadow pockets nestled at snow edges
  const bp = Math.floor(W * W * 0.014)
  for (let i = 0; i < bp; i++) {
    const x = Math.floor(rnd() * W), y = Math.floor(rnd() * W)
    if (img.get(x, y)[2] > 190 && rnd() < 0.5) img.setWrap(x, y, hex('#c0cee8'))
  }
  return img
}
// A bare dead tree / snag (alpha-cutout) — a leafless trunk with a few crooked
// branches, for the mountain pass and the deep forest.
const drawDeadTree = (S) => {
  const rnd = mulberry32(1313)
  const W = 40 * S
  const H = 64 * S
  const img = new Img(W, H)
  const bark = hex('#5a4a3a'), barkD = hex('#3e3226'), barkL = hex('#6e5c48')
  const cx = W / 2
  for (let y = H - 1; y > 6 * S; y--) {
    const f = (H - y) / H
    const half = Math.max(1 * S, (3.6 - f * 2.3) * S)
    for (let x = cx - half; x <= cx + half; x++) {
      const edge = Math.abs(x - cx) > half - S
      let c = x < cx ? barkL : bark
      if (edge) c = barkD
      if (rnd() < 0.12) c = shade(c, 0.85)
      img.set(x, y, c)
    }
  }
  const branch = (x0, y0, ang, len) => {
    let x = x0, y = y0
    for (let s = 0; s < len; s++) {
      x += Math.cos(ang); y += Math.sin(ang)
      const w = Math.max(0, 1.6 * S * (1 - s / len))
      const px = -Math.sin(ang), py = Math.cos(ang)
      for (let t = -w; t <= w; t += 0.6) img.set(x + px * t, y + py * t, s > len * 0.7 ? barkD : bark)
    }
  }
  branch(cx, 24 * S, -0.55, 15 * S)
  branch(cx, 30 * S, Math.PI + 0.55, 14 * S)
  branch(cx, 16 * S, -0.35, 12 * S)
  branch(cx, 18 * S, Math.PI + 0.3, 11 * S)
  branch(cx, 10 * S, -1.35, 9 * S)
  img.outline([26, 20, 14, 255])
  return img
}
// A still, dark reflective puddle laid flat on the ground (alpha-cutout decal).
const drawPuddle = (S) => {
  const rnd = mulberry32(1414)
  const W = 40 * S, H = 28 * S
  const img = new Img(W, H)
  const cx = W / 2, cy = H / 2, rx = W / 2 - 2 * S, ry = H / 2 - 2 * S
  const deep = hex('#18242e'), water = hex('#233542'), rim = hex('#2e2418')
  // irregular per-angle radius so the edge isn't a perfect ellipse
  const wob = []
  for (let a = 0; a < 32; a++) wob.push(0.82 + rnd() * 0.18)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const dx = (x - cx) / rx, dy = (y - cy) / ry
    const ang = Math.atan2(dy, dx)
    const wi = ((Math.floor(((ang + Math.PI) / (Math.PI * 2)) * 32) % 32) + 32) % 32
    const d = (dx * dx + dy * dy) / (wob[wi] * wob[wi])
    if (d > 1) continue
    let c = d > 0.86 ? rim : d > 0.5 ? water : deep
    if (rnd() < 0.1) c = shade(c, rnd() < 0.5 ? 0.85 : 1.15)
    img.set(x, y, c)
  }
  for (let i = 0; i < 5 * S; i++) {
    const x = cx - rx * 0.4 + Math.floor(rnd() * rx * 0.8)
    const y = cy - ry * 0.3 + Math.floor(rnd() * ry * 0.5)
    const l = (3 + Math.floor(rnd() * 5)) * S
    for (let xx = x; xx < x + l; xx++) if (img.get(Math.round(xx), Math.round(y))[3] > 0) img.set(xx, y, hex('#4a6478'))
  }
  img.outline([20, 16, 12, 255])
  return img
}

const drawWallPlanks = (S) => {
  const rnd = mulberry32(202)
  const W = 64 * S
  const img = new Img(W, W)
  const seam = hex('#241014')
  const bases = ['#6e3038', '#763640', '#653036', '#7d3a43'].map(hex)
  const PH = 8 * S
  for (let row = 0; row < 8; row++) {
    const base = bases[Math.floor(rnd() * bases.length)]
    for (let y = row * PH; y < row * PH + PH; y++)
      for (let x = 0; x < W; x++) {
        let c = base
        const r = rnd()
        if (y === row * PH || y === row * PH + PH - 1) c = seam
        else if (y === row * PH + 1) c = shade(base, 1.18)
        else if (y === row * PH + PH - 2) c = shade(base, 0.7)
        else if (r < 0.09) c = shade(base, 0.84)
        else if (r < 0.13) c = shade(base, 1.1)
        img.set(x, y, c)
      }
    // horizontal grain streaks — more, longer, finer at S2
    const streaks = 3 * S
    for (let s = 0; s < streaks; s++) {
      const gy = row * PH + 2 + Math.floor(rnd() * (PH - 4))
      const gx = Math.floor(rnd() * W)
      const gl = (6 + Math.floor(rnd() * 14)) * S
      for (let x = gx; x < gx + gl; x++) {
        img.setWrap(x, gy + (S >= 2 && rnd() < 0.15 ? 1 : 0), shade(bases[0], 0.8))
      }
    }
    const jx = Math.floor(rnd() * W)
    for (let y = row * PH + 1; y < row * PH + PH - 1; y++) img.set(jx, y, seam)
    if (rnd() < 0.4) {
      const kx = Math.floor(rnd() * (W - 4)) + 2
      const ky = row * PH + 3 * S
      img.set(kx, ky, shade(bases[0], 0.55))
      img.set(kx + 1, ky, shade(bases[0], 0.65))
      if (S >= 2) { // knot ring
        img.set(kx - 1, ky, shade(bases[0], 0.75))
        img.set(kx, ky - 1, shade(bases[0], 0.72))
        img.set(kx, ky + 1, shade(bases[0], 0.72))
        img.set(kx + 2, ky, shade(bases[0], 0.78))
      }
    }
    if (S >= 2 && rnd() < 0.6) { // nail heads at plank joints
      img.set(jx + 2, row * PH + 2, hex('#2a2a30'))
      img.set(jx + 2, row * PH + PH - 3, hex('#2a2a30'))
    }
  }
  return img
}

const drawFloorPaving = (S) => {
  const rnd = mulberry32(303)
  const W = 64 * S
  const img = new Img(W, W)
  const grout = hex('#1f2125')
  const bases = ['#83868c', '#787b81', '#8b8e94', '#6f7278', '#7f8288'].map(hex)
  img.rect(0, 0, W, W, grout)
  const SL = 32 * S
  for (let row = 0; row < 2; row++)
    for (let col = 0; col < 2; col++) {
      const base = bases[Math.floor(rnd() * bases.length)]
      const x0 = col * SL
      const y0 = row * SL
      for (let y = y0; y < y0 + SL - 3; y++)
        for (let x = x0; x < x0 + SL - 3; x++) {
          let c = base
          const r = rnd()
          if (r < 0.1) c = shade(base, 0.88)
          else if (r < 0.15) c = shade(base, 1.08)
          if (S >= 2) c = shade(c, 1.05 - ((x - x0) + (y - y0)) / (SL * 2) * 0.1)
          img.set(x, y, c)
        }
      for (let x = x0; x < x0 + SL - 3; x++) {
        img.set(x, y0, shade(base, 1.18))
        img.set(x, y0 + SL - 4, shade(base, 0.62))
      }
      for (let y = y0; y < y0 + SL - 3; y++) {
        img.set(x0, y, shade(base, 1.12))
        img.set(x0 + SL - 4, y, shade(base, 0.68))
      }
      const cracks = S >= 2 ? 2 : rnd() < 0.7 ? 1 : 0
      for (let ci = 0; ci < cracks; ci++) {
        let cx = x0 + 4 * S + Math.floor(rnd() * 20 * S)
        let cy = y0 + 4 * S + Math.floor(rnd() * 20 * S)
        const len = 5 * S + Math.floor(rnd() * 4 * S)
        for (let s = 0; s < len; s++) {
          img.set(cx, cy, shade(base, 0.55))
          cx += rnd() < 0.5 ? 1 : 0
          cy += rnd() < 0.7 ? 1 : 0
        }
      }
      if (S >= 2) { // pock marks
        for (let p = 0; p < 5; p++) {
          const px = x0 + Math.floor(rnd() * (SL - 4))
          const py = y0 + Math.floor(rnd() * (SL - 4))
          img.set(px, py, shade(base, 0.8))
          img.set(px + 1, py, shade(base, 1.12))
        }
      }
    }
  return img
}

const drawFloorGrass = (S) => {
  const rnd = mulberry32(404)
  const W = 64 * S
  const img = new Img(W, W)
  const base = hex('#1e4a1d')
  for (let y = 0; y < W; y++)
    for (let x = 0; x < W; x++) {
      let c = base
      const r = rnd()
      if (r < 0.22) c = shade(base, 0.8)
      else if (r < 0.36) c = shade(base, 1.16)
      else if (r < 0.4) c = hex('#2c6428')
      img.set(x, y, c)
    }
  // blade clusters — at S2 draw 2-3-texel blades instead of dots
  for (let i = 0; i < 42 * S; i++) {
    const x = Math.floor(rnd() * W)
    const y = Math.floor(rnd() * W)
    const c = rnd() < 0.5 ? hex('#3f8f2f') : hex('#347a2a')
    if (S >= 2) {
      const lean = rnd() < 0.5 ? -1 : 1
      img.setWrap(x, y, shade(c, 0.9))
      img.setWrap(x + lean, y - 1, c)
      img.setWrap(x + lean, y - 2, shade(c, 1.15))
    } else {
      img.setWrap(x, y, c)
      if (rnd() < 0.7) img.setWrap(x + 1, y, c)
      if (rnd() < 0.5) img.setWrap(x, y - 1, shade(c, 1.1))
    }
  }
  for (let i = 0; i < 10 * S; i++) {
    const x = Math.floor(rnd() * W)
    const y = Math.floor(rnd() * W)
    img.setWrap(x, y, hex('#123312'))
    img.setWrap(x + 1, y, hex('#143814'))
  }
  if (S >= 2) { // tiny flowers
    for (let i = 0; i < 6; i++) {
      const x = Math.floor(rnd() * W)
      const y = Math.floor(rnd() * W)
      img.setWrap(x, y, rnd() < 0.5 ? hex('#c8c86a') : hex('#b8d8e8'))
    }
  }
  return img
}

// Rich packed earth: tonal soil variation, relief clods, embedded stones, root
// traces and organic specks — never a flat brown.
const drawFloorDirt = (S) => {
  const rnd = mulberry32(505)
  const W = 64 * S
  const img = new Img(W, W)
  const gw = (x, y) => img.get(((x % W) + W) % W, ((y % W) + W) % W)
  const soils = ['#4a3323', '#432e1f', '#523a28', '#3b2a1b', '#57402a', '#402d1e'].map(hex)
  img.rect(0, 0, W, W, soils[0])
  // broad tonal earth variation
  for (let i = 0; i < 8; i++)
    stonePlate(img, rnd, Math.floor(rnd() * W), Math.floor(rnd() * W), (8 + Math.floor(rnd() * 7)) * S, soils[Math.floor(rnd() * soils.length)], 0.14)
  // packed clods with relief
  for (let i = 0; i < 32 * S; i++)
    stonePlate(img, rnd, Math.floor(rnd() * W), Math.floor(rnd() * W), (2 + Math.floor(rnd() * 3)) * S, soils[Math.floor(rnd() * soils.length)], 0.42)
  grain(img, rnd, 0.24)
  // a couple of damp/dark organic patches
  for (let i = 0; i < 3; i++)
    stonePlate(img, rnd, Math.floor(rnd() * W), Math.floor(rnd() * W), (5 + Math.floor(rnd() * 5)) * S, hex('#291c11'), 0.09)
  // small embedded stones — top-lit with a contact shadow
  for (let i = 0; i < 16 * S; i++) {
    const x = Math.floor(rnd() * W), y = Math.floor(rnd() * W), r = (1 + Math.floor(rnd() * 2)) * S
    const base = hex(rnd() < 0.5 ? '#6b5b45' : '#5a4a36'), inv = 1 / r
    for (let dx = -r; dx <= r; dx++) img.setWrap(x + dx, y + r + 1, shade(gw(x + dx, y + r + 1), 0.72))
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (dx * dx + dy * dy > r * r) continue
      img.setWrap(x + dx, y + dy, shade(base, 1 + (-dx * inv - dy * inv) * 0.7071 * 0.5))
    }
  }
  // root traces — thin wandering dark lines with a faint lit lip
  for (let i = 0; i < 5 * S; i++) {
    let x = Math.floor(rnd() * W), y = Math.floor(rnd() * W)
    const len = 10 + Math.floor(rnd() * 16)
    let ang = rnd() * Math.PI * 2
    for (let s = 0; s < len; s++) {
      img.setWrap(x, y, hex('#2e2013'))
      img.setWrap(x, y - 1, shade(gw(x, y - 1), 1.18))
      x += Math.cos(ang)
      y += Math.sin(ang)
      ang += (rnd() - 0.5) * 0.6
    }
  }
  mineralSpeckle(img, rnd, 0.03, [hex('#6b5b45'), hex('#3a281a')])
  return img
}

const drawFloorWood = (S) => {
  const rnd = mulberry32(606)
  const W = 64 * S
  const img = new Img(W, W)
  const seam = hex('#150d0a')
  const bases = ['#3b2724', '#432c27', '#35231f'].map(hex)
  const PH = 8 * S
  for (let row = 0; row < 8; row++) {
    const base = bases[Math.floor(rnd() * bases.length)]
    for (let y = row * PH; y < row * PH + PH; y++)
      for (let x = 0; x < W; x++) {
        let c = base
        if (y === row * PH) c = seam
        else if (y === row * PH + 1) c = shade(base, 1.14)
        else if (rnd() < 0.1) c = shade(base, 0.84)
        else if (rnd() < 0.05) c = shade(base, 1.1)
        img.set(x, y, c)
      }
    if (S >= 2) { // continuous wavy grain lines
      for (let g = 0; g < 2; g++) {
        const gy0 = row * PH + 3 + Math.floor(rnd() * (PH - 5))
        for (let x = 0; x < W; x++) {
          const gy = gy0 + Math.round(Math.sin(x * 0.12 + g * 2) * 1.2)
          if (gy > row * PH + 1 && gy < row * PH + PH - 1) img.set(x, gy, shade(base, 0.82))
        }
      }
    }
    const jx = Math.floor(rnd() * W)
    for (let y = row * PH + 1; y < row * PH + PH; y++) img.set(jx, y, seam)
  }
  return img
}

const drawWater = (S) => {
  const rnd = mulberry32(707)
  const W = 64 * S
  const img = new Img(W, W)
  const base = hex('#4a7fd4')
  for (let y = 0; y < W; y++)
    for (let x = 0; x < W; x++) {
      let c = base
      const r = rnd()
      if (r < 0.16) c = hex('#3d6fc0')
      else if (r < 0.24) c = hex('#5a8ede')
      if (S >= 2) { // soft wave bands
        const band = Math.sin((y + Math.sin(x * 0.1) * 3) * 0.25)
        if (band > 0.7) c = shade(c, 1.08)
        else if (band < -0.7) c = shade(c, 0.92)
      }
      img.set(x, y, c)
    }
  for (let i = 0; i < 26 * S; i++) {
    const x = Math.floor(rnd() * W)
    const y = Math.floor(rnd() * W)
    const l = (3 + Math.floor(rnd() * 6)) * S
    const c = rnd() < 0.4 ? hex('#a9c9f2') : hex('#79a5e8')
    for (let xx = x; xx < x + l; xx++) img.setWrap(xx, y, c)
    if (S >= 2) img.setWrap(x + 1, y + 1, hex('#3d6fc0')) // streak shadow
  }
  for (let i = 0; i < 8 * S; i++) img.setWrap(Math.floor(rnd() * W), Math.floor(rnd() * W), hex('#d9e9fb'))
  return img
}

const drawTentCanvas = (S) => {
  const rnd = mulberry32(808)
  const W = 32 * S
  const img = new Img(W, W)
  const base = hex('#e8e2d0')
  for (let y = 0; y < W; y++)
    for (let x = 0; x < W; x++) {
      let c = base
      const r = rnd()
      if (r < 0.1) c = shade(base, 0.94)
      else if (r < 0.14) c = shade(base, 1.03)
      if (S >= 2 && (x + y) % 2 === 0 && rnd() < 0.2) c = shade(c, 0.97) // weave
      img.set(x, y, c)
    }
  for (const sx of [0, W / 2]) {
    for (let y = 0; y < W; y++) img.set(sx, y, hex('#b9b09a'))
    for (let y = 2; y < W; y += 4) img.set(sx + 1, y, hex('#cfc6b0'))
    if (S >= 2) for (let y = 0; y < W; y += 4) img.set(sx - 1 < 0 ? W - 1 : sx - 1, y + 2, hex('#d8d0ba'))
  }
  for (let i = 0; i < 4 * S; i++) {
    const x = Math.floor(rnd() * W)
    const y = Math.floor(rnd() * W)
    img.setWrap(x, y, shade(base, 0.9))
    img.setWrap(x + 1, y, shade(base, 0.92))
    img.setWrap(x, y + 1, shade(base, 0.92))
  }
  return img
}

const drawCanopy = (S) => {
  const rnd = mulberry32(909)
  const W = 32 * S
  const img = new Img(W, W)
  const base = hex('#e5dfc9')
  const beam = hex('#9c7a52')
  for (let y = 0; y < W; y++)
    for (let x = 0; x < W; x++) {
      let c = base
      if (rnd() < 0.08) c = shade(base, 0.95)
      img.set(x, y, c)
    }
  for (let i = 0; i < W; i++) {
    img.set(i, 0, beam)
    img.set(i, 1, shade(beam, 0.8))
    img.set(0, i, beam)
    img.set(1, i, shade(beam, 0.8))
    if (S >= 2) {
      img.set(i, 2, shade(beam, 0.6))
      img.set(2, i, shade(beam, 0.6))
    }
  }
  return img
}

// Khorinis-style FACHWERK (half-timber) wall: warm plaster panels framed by a
// dark timber lattice (sill, top plate, mid rail, edge + centre studs). Tiles
// seamlessly — studs sit on the tile edges so the frame continues across walls.
const drawFachwerk = (S) => {
  const rnd = mulberry32(414)
  const W = 64 * S
  const img = new Img(W, W)
  const plaster = hex('#cdbd97'), beam = hex('#42301d'), beamL = hex('#5a4128'), beamD = hex('#2c2013')
  img.rect(0, 0, W, W, plaster)
  // plaster grain: stains + hairline cracks
  for (let i = 0; i < W * W * 0.16; i++) { const x = Math.floor(rnd() * W), y = Math.floor(rnd() * W); img.setWrap(x, y, shade(img.get(x, y), rnd() < 0.5 ? 0.9 : 1.08)) }
  for (let c = 0; c < 5 * S; c++) { let cx = Math.floor(rnd() * W), cy = Math.floor(rnd() * W); const len = 5 + Math.floor(rnd() * 12); for (let s = 0; s < len; s++) { img.setWrap(cx, cy, shade(plaster, 0.8)); cx += rnd() < 0.5 ? 1 : 0; cy += rnd() < 0.7 ? 1 : 0 } }
  const beamBand = (x, y, w, h, horiz) => {
    for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) {
      const t = horiz ? (yy - y) / h : (xx - x) / w
      img.setWrap(xx, yy, t < 0.18 ? beamL : t > 0.82 ? beamD : beam)
      if (rnd() < 0.08) img.setWrap(xx, yy, shade(beam, 0.8)) // wood grain fleck
    }
  }
  const bw = Math.max(2, Math.round(3.5 * S))
  beamBand(0, 0, W, bw, true) // top plate (wraps to bottom of tile above)
  beamBand(0, Math.round(W / 2 - bw / 2), W, bw, true) // mid rail
  beamBand(0, W - bw, W, bw, true) // sill
  beamBand(0, 0, bw, W, false) // left-edge stud (wraps)
  beamBand(Math.round(W / 2 - bw / 2), 0, bw, W, false) // centre stud
  return img
}
// reddish wooden shingle roof — offset rows of scalloped tiles, shaded per tile
const drawRoofShingle = (S) => {
  const rnd = mulberry32(515)
  const W = 64 * S
  const img = new Img(W, W)
  const cols = ['#7a3324', '#8a3c28', '#6e2e20', '#813a2c', '#5f271b'].map(hex)
  img.rect(0, 0, W, W, hex('#3a1a12')) // dark gaps show between shingles
  const rowH = Math.round(11 * S), tileW = Math.round(13 * S)
  for (let row = 0, ry = 0; ry < W + rowH; row++, ry += rowH) {
    const off = row % 2 ? Math.round(tileW / 2) : 0
    for (let col = -1; col * tileW < W + tileW; col++) {
      const tx = col * tileW + off
      const base = cols[Math.floor(rnd() * cols.length)]
      for (let yy = 0; yy < rowH - 1; yy++) for (let xx = 1; xx < tileW - 1; xx++) {
        const t = yy / rowH // top → bottom of the shingle
        // scalloped rounded bottom corners
        const edge = Math.min(xx, tileW - 1 - xx)
        if (t > 0.82 && edge < 2 * S) continue
        let c = shade(base, 0.82 + t * 0.4) // darker at the overlapped top, lighter at the lip
        if (rnd() < 0.12) c = shade(c, rnd() < 0.5 ? 0.85 : 1.12)
        img.setWrap(tx + xx, ry + yy, c)
      }
      for (let xx = 1; xx < tileW - 1; xx++) img.setWrap(tx + xx, ry + rowH - 2, shade(base, 1.3)) // bright bottom lip
    }
  }
  return img
}

// rounded cobblestone street (Khorinis Pflasterstein): packed irregular stones
// with dark mortar and top-lit shading
const drawCobble = (S) => {
  const rnd = mulberry32(616)
  const W = 64 * S
  const img = new Img(W, W)
  const mortar = hex('#2b2b2d')
  const cols = ['#6c6c72', '#5c5c62', '#767680', '#66666e', '#585860', '#707078'].map(hex)
  img.rect(0, 0, W, W, mortar)
  const cell = Math.round(9 * S)
  for (let gy = 0; gy < W + cell; gy += cell) for (let gx = 0; gx < W + cell; gx += cell) {
    const jx = gx + Math.round((rnd() - 0.5) * cell * 0.3)
    const jy = gy + Math.round((rnd() - 0.5) * cell * 0.3)
    const rx = cell * 0.6 * (1.0 + rnd() * 0.3), ry = cell * 0.6 * (1.0 + rnd() * 0.3)
    const base = cols[Math.floor(rnd() * cols.length)]
    for (let dy = -Math.ceil(ry); dy <= ry; dy++) for (let dx = -Math.ceil(rx); dx <= rx; dx++) {
      if ((dx * dx) / (rx * rx) + (dy * dy) / (ry * ry) > 1) continue
      const t = dy / ry // top-lit
      let c = shade(base, 1.08 - (t + 1) * 0.22)
      if (rnd() < 0.12) c = shade(c, rnd() < 0.5 ? 0.86 : 1.12)
      img.setWrap(jx + dx, jy + dy, c)
    }
  }
  return img
}

// a striped market-awning canvas (tintable — the stall tints it blue/red);
// two-tone vertical stripes with a subtle horizontal weave
const drawAwning = (S) => {
  const W = 32 * S
  const img = new Img(W, W)
  const light = hex('#f2eee2'), mid = hex('#b4ab98')
  const stripe = 8 * S
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    let c = Math.floor(x / stripe) % 2 === 0 ? light : mid
    if (y % (3 * S) === 0) c = shade(c, 0.9) // weave line
    else if ((x + y) % (11 * S) === 0) c = shade(c, 1.06) // slub fleck
    img.set(x, y, c)
  }
  return img
}

const drawCrate = (variant) => (S) => {
  const rnd = mulberry32(variant === 'a' ? 111 : 222)
  const W = 32 * S
  const img = new Img(W, W)
  const frame = hex('#a06b38')
  const dark = hex('#2e1c0e')
  const slat = hex('#7a4e26')
  const horizontal = variant === 'a'
  for (let y = 0; y < W; y++)
    for (let x = 0; x < W; x++) {
      const band = (horizontal ? y : x)
      const bandMod = band % (7 * S)
      let c = slat
      if (bandMod < S) c = dark
      else if (bandMod < 2 * S) c = shade(slat, 1.15)
      else if (rnd() < 0.08) c = shade(slat, 0.85)
      if (S >= 2 && rnd() < 0.06) c = shade(c, 1.12) // wood fleck
      img.set(x, y, c)
    }
  const T = 3 * S
  for (let i = 0; i < W; i++) {
    for (let t = 0; t < T; t++) {
      img.set(i, t, shade(frame, t === T - 1 ? 0.85 : 1))
      img.set(i, W - 1 - t, shade(frame, t === T - 1 ? 1.1 : 0.9))
      img.set(t, i, shade(frame, t === T - 1 ? 0.9 : 1.05))
      img.set(W - 1 - t, i, shade(frame, t === T - 1 ? 0.95 : 0.88))
    }
    img.set(i, T, dark)
    img.set(i, W - 1 - T, dark)
    img.set(T, i, dark)
    img.set(W - 1 - T, i, dark)
  }
  for (const [nx, ny] of [[1, 1], [W - 2, 1], [1, W - 2], [W - 2, W - 2]]) {
    img.set(nx * 1, ny * 1, hex('#d8b070'))
    if (S >= 2) img.set(nx + (nx < W / 2 ? 1 : -1), ny, hex('#8a6a3a')) // nail shadow
  }
  return img
}

const drawDoor = (S) => {
  const rnd = mulberry32(333)
  const W = 24 * S
  const H = 40 * S
  const img = new Img(W, H)
  const frame = hex('#8a6a42')
  const door = hex('#4a3018')
  img.rect(0, 0, W, H, frame)
  img.rect(2 * S, 2 * S, W - 4 * S, H - 2 * S, door)
  for (let y = 2 * S; y < H; y++)
    for (let x = 2 * S; x < W - 2 * S; x++) {
      if ((x - 2 * S) % (5 * S) === 0) img.set(x, y, shade(door, 0.7))
      else if (rnd() < 0.07) img.set(x, y, shade(door, 0.85))
    }
  img.rect(2 * S, 18 * S, W - 4 * S, 3 * S, shade(door, 1.25))
  img.rect(2 * S, 21 * S, W - 4 * S, S, shade(door, 0.6))
  img.rect(17 * S, 22 * S, 2 * S, 2 * S, hex('#c8a050'))
  if (S >= 2) { // hinges + handle plate
    img.rect(3 * S, 6 * S, 2 * S, S, hex('#3a3d46'))
    img.rect(3 * S, 30 * S, 2 * S, S, hex('#3a3d46'))
    img.rect(16 * S, 21 * S, 4 * S, S, hex('#6a4a20'))
  }
  img.rect(7 * S, 5 * S, 10 * S, 6 * S, hex('#e8e8e0'))
  img.rect(8 * S, 7 * S, 8 * S, S, hex('#303030'))
  if (S >= 2) img.rect(8 * S, 9 * S, 6 * S, 1, hex('#606060')) // second sign line
  return img
}

const drawFenceWood = (S) => {
  const rnd = mulberry32(444)
  const W = 32 * S
  const H = 24 * S
  const img = new Img(W, H)
  const bases = ['#a05a30', '#94522b', '#aa6136'].map(hex)
  const dark = hex('#3c220f')
  for (let p = 0; p < 5; p++) {
    const x0 = (p * 6 + (p >= 3 ? 2 : 1)) * S
    const base = bases[Math.floor(rnd() * bases.length)]
    const top = (1 + Math.floor(rnd() * 3)) * S
    for (let y = top; y < H; y++)
      for (let x = x0; x < x0 + 5 * S; x++) {
        let c = base
        if (x === x0 || y === top) c = shade(base, 1.18)
        else if (x === x0 + 5 * S - 1 || y === H - 1) c = shade(base, 0.62)
        else if (rnd() < 0.1) c = shade(base, 0.85)
        img.set(x, y, c)
      }
    for (let x = x0; x < x0 + 5 * S; x++) img.set(x, top - 1, dark)
    if (S >= 2) { // vertical grain + nail
      for (let y = top + 2; y < H - 2; y += 3) img.set(x0 + 2 * S, y, shade(base, 0.88))
      img.set(x0 + 2 * S, top + 3, hex('#2a2a30'))
    }
  }
  return img
}

const drawFenceMetal = (S) => {
  const rnd = mulberry32(555)
  const W = 32 * S
  const img = new Img(W, W)
  const metal = hex('#5a5f93')
  const lite = hex('#8b90c0')
  const dark = hex('#282a4a')
  for (let x = 0; x < W; x++) {
    for (let t = 0; t < 3 * S; t++) {
      const y1 = 2 * S + t
      const y2 = 26 * S + t
      img.set(x, y1, t < S ? lite : t >= 2 * S ? dark : metal)
      img.set(x, y2, t < S ? lite : t >= 2 * S ? dark : metal)
    }
  }
  for (const px of [0, 30 * S]) {
    for (let y = 0; y < W; y++) {
      for (let t = 0; t < S; t++) img.set(px + t, y, metal)
      img.set(px + S, y, dark)
    }
    img.set(px, 0, lite)
  }
  for (const bx of [7, 13, 19, 25]) {
    for (let y = 4 * S; y < 27 * S; y++) {
      for (let t = 0; t < S; t++) img.set(bx * S + t, y, rnd() < 0.12 ? lite : metal)
      img.set(bx * S + S, y, dark)
    }
    img.set(bx * S, 3 * S, lite)
    if (S >= 2) { // spear-tip detail + rivet
      img.set(bx * S, 3 * S - 1, hex('#a8adda'))
      img.set(bx * S, 5 * S, hex('#383a60'))
    }
  }
  return img
}

// ═══ VEGETATION / WORLD SPRITES ═════════════════════════════════════════════

const drawPine = (S) => {
  const rnd = mulberry32(666)
  const W = 48 * S
  const H = 64 * S
  const img = new Img(W, H)
  const trunk = hex('#4a3020')
  const trunkL = hex('#5f3f2a')
  for (let y = 46 * S; y < H; y++) {
    const w = y > 58 * S ? 6 * S : 4 * S
    for (let x = W / 2 - w / 2; x < W / 2 + w / 2; x++) {
      let c = x < W / 2 ? trunkL : trunk
      if (S >= 2 && Math.floor(x) % 3 === 0) c = shade(c, 0.85) // bark grooves
      img.set(x, y, c)
    }
  }
  const dark = hex('#0f3d16')
  const mid = hex('#1d6b28')
  const lite = hex('#2f9038')
  const fringe = hex('#49b34c')
  const tiers = [
    { top: 0, bot: 10, wTop: 1, wBot: 8 },
    { top: 7, bot: 19, wTop: 3, wBot: 13 },
    { top: 15, bot: 28, wTop: 5, wBot: 17 },
    { top: 24, bot: 38, wTop: 7, wBot: 21 },
    { top: 33, bot: 48, wTop: 9, wBot: 23 }
  ]
  for (const t of tiers) {
    const top = t.top * S
    const bot = t.bot * S
    for (let y = top; y <= bot; y++) {
      const f = (y - top) / (bot - top)
      let half = (t.wTop + (t.wBot - t.wTop) * f) * S
      half += Math.floor(rnd() * 3 * S) - S // jagged edge, finer at S2
      for (let x = Math.round(W / 2 - half); x <= Math.round(W / 2 + half); x++) {
        const edge = Math.abs(x - W / 2) > half - 2 * S
        const isBottom = y > bot - 2 * S
        let c = mid
        const r = rnd()
        if (isBottom) c = dark
        else if (edge) c = r < 0.55 ? fringe : lite
        else if (r < 0.22) c = dark
        else if (r < 0.42) c = lite
        if (S >= 2) {
          // directional light: upper-left of each tier lighter
          const lightF = 1 + 0.12 * (1 - f) - (x > W / 2 ? 0.08 : 0)
          c = shade(c, lightF)
          // needle strokes
          if (r > 0.94) c = mix(c, fringe, 0.6)
        }
        img.set(x, y, c)
      }
    }
  }
  return img
}

const drawTreeOak = (S) => {
  const rnd = mulberry32(777)
  const W = 56 * S
  const H = 64 * S
  const img = new Img(W, H)
  const trunk = hex('#5b3c28')
  const trunkD = hex('#432c1c')
  for (let y = 30 * S; y < H; y++) {
    const w = y > 56 * S ? 8 * S : 6 * S
    for (let x = W / 2 - w / 2; x < W / 2 + w / 2; x++) {
      let c = x < W / 2 ? trunk : trunkD
      if (S >= 2 && Math.floor(x + y) % 4 === 0) c = shade(c, 0.88)
      img.set(x, y, c)
    }
  }
  for (let i = 0; i < 3; i++) {
    const bx = W / 2 + (i - 1) * 8 * S
    for (let s = 0; s < 6 * S; s++) img.set(bx + (i - 1) * s * 0.6, 30 * S - s, trunkD)
  }
  const dark = hex('#154a1a')
  const mid = hex('#237a29')
  const lite = hex('#37a03a')
  const blobs = [
    [W / 2, 14 * S, 16 * S, 12 * S],
    [W / 2 - 12 * S, 20 * S, 10 * S, 8 * S],
    [W / 2 + 12 * S, 20 * S, 10 * S, 8 * S],
    [W / 2, 24 * S, 14 * S, 8 * S]
  ]
  for (const [cx, cy, rx, ry] of blobs) {
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++)
      for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
        const dx = (x - cx) / rx
        const dy = (y - cy) / ry
        const d = dx * dx + dy * dy
        if (d > 1) continue
        let c = mid
        const r = rnd()
        if (dy > 0.4) c = r < 0.7 ? dark : mid
        else if (d > 0.68) c = r < 0.5 ? lite : mid
        else if (r < 0.16) c = dark
        else if (r < 0.3) c = lite
        if (S >= 2) {
          // leaf-clump texture: cluster boundaries
          if ((Math.floor(x / 3) + Math.floor(y / 3)) % 4 === 0 && r < 0.5) c = shade(c, 0.86)
          if (dy < -0.3 && r > 0.85) c = hex('#4cbf4e')
        }
        img.set(x, y, c)
      }
  }
  for (let i = 0; i < 20 * S; i++) {
    const x = W / 2 - 14 * S + Math.floor(rnd() * 28 * S)
    const y = 4 * S + Math.floor(rnd() * 10 * S)
    if (img.get(Math.round(x), Math.round(y))[3] > 0) img.set(x, y, hex('#4cbf4e'))
  }
  return img
}

const drawAgave = (S) => {
  const rnd = mulberry32(888)
  const W = 30 * S
  const H = 24 * S
  const img = new Img(W, H)
  const dark = hex('#3f7226')
  const mid = hex('#6aa73c')
  const lite = hex('#98cc60')
  const cx = W / 2
  const cy = H - 2 * S
  const leaves = [
    { ang: -2.75, len: 11 }, { ang: -2.35, len: 13 }, { ang: -1.95, len: 15 },
    { ang: -1.57, len: 16 }, { ang: -1.2, len: 15 }, { ang: -0.8, len: 13 }, { ang: -0.4, len: 11 }
  ]
  for (const leaf of leaves) {
    const nx = -Math.sin(leaf.ang)
    const ny = Math.cos(leaf.ang)
    const len = leaf.len * S
    for (let s = 0; s < len; s++) {
      const f = s / len
      const x = cx + Math.cos(leaf.ang) * s
      const y = cy + Math.sin(leaf.ang) * s * 0.9
      const half = (f < 0.25 ? 2 : f < 0.6 ? 1.5 : f < 0.85 ? 1 : 0.5) * S
      for (let t = -half; t <= half; t += 0.5) {
        const edge = Math.abs(t) > half - 0.6 * S
        let c = Math.abs(t) < 0.5 * S ? dark : mid
        if (edge) c = lite
        if (s > len - 3 * S) c = lite
        if (s < 2 * S) c = dark
        if (S >= 2 && edge && rnd() < 0.3) c = hex('#c8e890') // spine highlights
        img.set(x + nx * t, y + ny * t, rnd() < 0.08 ? shade(c, 0.85) : c)
      }
    }
  }
  img.rect(cx - 4 * S, cy - S, 9 * S, 3 * S, dark)
  img.rect(cx - 2 * S, cy - S, 5 * S, S, mid)
  return img
}

const drawFern = (S) => {
  const rnd = mulberry32(999)
  const W = 30 * S
  const H = 24 * S
  const img = new Img(W, H)
  const dark = hex('#2a6622')
  const mid = hex('#3f8f2f')
  const lite = hex('#63b448')
  const cx = W / 2
  const cy = H - 1 * S
  const fronds = [-2.75, -2.35, -2.0, -1.7, -1.45, -1.15, -0.8, -0.4]
  for (const ang of fronds) {
    const len = (12 + Math.floor(rnd() * 6)) * S
    for (let s = 2 * S; s < len; s++) {
      const f = s / len
      const x = cx + Math.cos(ang) * s
      const y = cy + Math.sin(ang) * s * 0.9 + (s * s * 0.02) / S
      const c = s > len - 3 * S ? lite : rnd() < 0.5 ? mid : dark
      img.set(x, y, c)
      if (s > 3 * S && s % (S) === 0) {
        const ll = (f < 0.7 ? 2 : 1) * S
        for (let e = 1; e <= ll; e++) {
          img.set(x + Math.cos(ang + 1.25) * e, y + Math.sin(ang + 1.25) * e, rnd() < 0.45 ? mid : lite)
          img.set(x + Math.cos(ang - 1.25) * e, y + Math.sin(ang - 1.25) * e, rnd() < 0.45 ? mid : dark)
        }
      }
    }
  }
  img.rect(cx - 2 * S, cy - 2 * S, 5 * S, 2 * S, dark)
  return img
}

const drawBush = (S) => {
  const rnd = mulberry32(121)
  const W = 26 * S
  const H = 18 * S
  const img = new Img(W, H)
  const dark = hex('#17471a')
  const mid = hex('#256d28')
  const lite = hex('#3d9440')
  for (const [cx, cy, rx, ry] of [[9, 11, 8, 6], [17, 11, 8, 6], [13, 7, 7, 5]]) {
    for (let y = Math.floor((cy - ry) * S); y <= (cy + ry) * S; y++)
      for (let x = Math.floor((cx - rx) * S); x <= (cx + rx) * S; x++) {
        const dx = (x - cx * S) / (rx * S)
        const dy = (y - cy * S) / (ry * S)
        const d = dx * dx + dy * dy
        if (d > 1) continue
        let c = mid
        const r = rnd()
        if (dy > 0.4) c = dark
        else if (d > 0.7 && dy < 0) c = r < 0.6 ? lite : mid
        else if (r < 0.18) c = dark
        else if (r < 0.32) c = lite
        if (S >= 2 && r > 0.92) c = hex('#54b858') // individual leaves catch light
        img.set(x, y, c)
      }
  }
  if (S >= 2) { // a few berries
    for (let i = 0; i < 4; i++) {
      const x = 6 * S + Math.floor(rnd() * 14 * S)
      const y = 8 * S + Math.floor(rnd() * 6 * S)
      if (img.get(x, y)[3] > 0) img.set(x, y, hex('#b03040'))
    }
  }
  return img
}

const drawGrassTuft = (S) => {
  const rnd = mulberry32(131)
  const img = new Img(12 * S, 10 * S)
  const cols = [hex('#2f7a28'), hex('#3f9432'), hex('#57ad42')]
  const blades = [[2, -1], [4, 0], [6, 1], [8, 0], [10, 1], [5, -1], [7, 0]]
  for (const [bx, lean] of blades) {
    const h = (4 + Math.floor(rnd() * 5)) * S
    const c = cols[Math.floor(rnd() * cols.length)]
    for (let s = 0; s < h; s++) {
      img.set(bx * S + Math.round((s / h) * lean * S), 10 * S - 1 - s, s === h - 1 ? shade(c, 1.2) : c)
      if (S >= 2 && s < h - 1) img.set(bx * S + Math.round((s / h) * lean * S) + 1, 10 * S - 1 - s, shade(c, 0.8))
    }
  }
  return img
}

// ── parametric villager: composed from interchangeable parts so the town is
//    populated by individuals — 5 skin tones, 5 hair colours, 5 hairstyles per
//    gender, 5 clothing sets (+ optional beards for men). ──
const V_SKINS = [
  ['#eab98c', '#d19a6b'], ['#d99a6a', '#b87a4e'], ['#b87848', '#96602f'],
  ['#8a5a34', '#6e4526'], ['#f2cda4', '#dcac81']
]
const V_HAIRS = [
  ['#3a2814', '#5b3a1e'], ['#171310', '#352518'], ['#9a7a40', '#c2a25e'],
  ['#7a3216', '#a2502a'], ['#9a9a9e', '#c6c6ca']
]
const V_CLOTHS = [
  ['#e0d6bd', '#c2b79c', '#8a5a30', '#6e4523'],
  ['#c6d0e2', '#a6b0c8', '#39507e', '#26375c'],
  ['#cadfc0', '#a8c69e', '#3d6a3c', '#28502a'],
  ['#e2c2c0', '#c69e9c', '#7c2c2c', '#571b1b'],
  ['#dadade', '#b8b8bc', '#4a4a54', '#31313a']
]

/** Draw one villager. `o` = {skinIdx, hairIdx, hairStyle, clothIdx, gender,
 *  beard}; `pose` ∈ 'idle' | 'walk' | 'back'. hairStyle 0-4:
 *  0 short · 1 long · 2 topknot/bun · 3 bald/short-crop · 4 ponytail. */
const drawVillager = (S, o, pose) => {
  const img = new Img(24 * S, 36 * S)
  const [skin, skinD] = V_SKINS[o.skinIdx].map(hex)
  const [hairC, hairL] = V_HAIRS[o.hairIdx].map(hex)
  const hairD = shade(hairC, 0.72)
  const [shirt, shirtD, coat, coatD] = V_CLOTHS[o.clothIdx].map(hex)
  const boot = hex('#3a2312')
  const R = (x, y, w, h, c) => img.rect(x * S, y * S, w * S, h * S, c)
  const P = (x, y, c) => img.rect(x * S, y * S, S, S, c)
  const back = pose === 'back'
  const walk = pose === 'walk'
  const female = o.gender === 1

  // legs + boots
  R(8, 19, 8, 9, coat); R(8, 19, 8, 1, coatD)
  if (walk) {
    R(7, 23, 4, 5, coat); R(13, 23, 4, 5, coatD)
    R(6, 28, 4, 4, boot); R(14, 28, 3, 4, boot)
    R(5, 31, 5, 2, shade(boot, 0.8)); R(14, 31, 4, 2, shade(boot, 0.8))
  } else {
    R(11, 22, 2, 6, coatD)
    R(8, 28, 3, 4, boot); R(13, 28, 3, 4, boot)
    R(7, 31, 4, 2, shade(boot, 0.8)); R(13, 31, 4, 2, shade(boot, 0.8))
  }
  if (S >= 2 && !walk) { img.rect(9 * S, 20 * S, 1, 6 * S, coatD); img.rect(14 * S, 20 * S, 1, 6 * S, coatD) }

  // torso: shirt + a vest/coat over it
  R(7, 12, 10, 7, shirt); R(7, 12, 1, 7, shirtD); R(16, 12, 1, 7, shirtD)
  R(9, 13, 6, 6, coat); P(9, 13, coatD); P(14, 13, coatD)
  R(8, 12, 2, 3, coat); R(14, 12, 2, 3, coat)
  if (!back) { P(11, 15, hex('#c8a050')); P(12, 17, hex('#c8a050')) }
  else { for (let i = 0; i < 6; i++) { P(9 + i, 13 + i, coat); P(14 - i, 13 + i, coatD) } }
  // arms
  if (walk) {
    R(4, 13, 2, 6, shirt); R(18, 14, 2, 6, shirt); R(4, 19, 2, 3, skin); R(18, 20, 2, 3, skin)
  } else {
    R(5, 13, 2, 6, shirt); R(17, 13, 2, 6, shirt); R(5, 19, 2, 3, skin); R(17, 19, 2, 3, skin)
  }

  // ── militia gambeson: a padded quilted coat with reddish cloth patches and
  //    steel studs — a recognizable town-guard armour, tougher than cloth ──
  if (o.militia) {
    const gam = hex('#b7a982'), gamD = hex('#8f8259'), quilt = hex('#7d7049')
    const patch = hex('#8a2f24'), patchL = hex('#a8402e')
    const stud = hex('#cfd2d6'), studD = hex('#7f858e')
    // padded sleeves over the shirt
    if (walk) { R(4, 13, 2, 6, gam); R(18, 14, 2, 6, gam) }
    else { R(5, 13, 2, 6, gam); R(17, 13, 2, 6, gam) }
    // padded chest
    R(7, 12, 10, 8, gam); R(7, 12, 1, 8, gamD); R(16, 12, 1, 8, gamD)
    if (!back) {
      // vertical quilting seams
      for (let y = 12; y < 20; y++) { P(9, y, quilt); P(12, y, quilt); P(15, y, quilt) }
      // reddish cloth patches: shoulders + a chest band
      R(7, 12, 2, 2, patch); R(15, 12, 2, 2, patch); R(10, 13, 4, 2, patch); P(10, 13, patchL); P(13, 13, patchL)
      // steel studs/bolts
      for (const [bx, by] of [[8, 13], [8, 18], [16, 13], [16, 18], [11, 16], [13, 16], [12, 18]]) {
        P(bx, by, stud); if (S >= 2) img.set(bx * S, by * S, [235, 238, 242, 255]); else void studD
      }
    } else {
      for (let y = 12; y < 20; y++) { P(9, y, quilt); P(12, y, quilt); P(15, y, quilt) }
      R(7, 12, 2, 2, patch); R(15, 12, 2, 2, patch)
      for (const [bx, by] of [[8, 13], [16, 13], [12, 17]]) { P(bx, by, stud); if (S >= 2) img.set(bx * S, by * S, [235, 238, 242, 255]) }
    }
  }

  // head
  if (back) {
    R(8, 1, 8, 4, hairC); R(7, 2, 10, 3, hairC); R(7, 5, 10, 5, hairC)
    if (o.hairStyle === 1 || female) R(7, 10, 10, 3, hairC)
    if (o.hairStyle === 4) R(10, 11, 4, 5, hairC)
    if (o.hairStyle === 2) R(10, 0, 4, 2, hairC)
    R(8, 4, 6, 2, hairL)
    if (S >= 2) for (let i = 0; i < 6; i++) img.set((8 + i * 1.5) * S, (5 + (i % 3)) * S, hairD)
  } else {
    R(9, 5, 6, 6, skin); R(8, 6, 1, 4, skin); R(15, 6, 1, 4, skin)
    P(10, 7, hex('#2a2a38')); P(13, 7, hex('#2a2a38'))
    if (S >= 2) {
      img.set(10 * S, 7 * S, [240, 240, 245, 255]); img.set(13 * S, 7 * S, [240, 240, 245, 255])
      img.rect(10 * S, 6 * S + 1, 2, 1, hairD); img.rect(13 * S, 6 * S + 1, 2, 1, hairD)
      img.set(9 * S, 9 * S, shade(skin, 1.08))
    }
    P(11, 9, skinD); P(12, 9, skinD)
    R(10, 10, 4, 1, hex('#a85a4a'))
    if (o.beard && !female) { R(9, 9, 6, 3, hairD); R(9, 8, 1, 2, hairD); R(14, 8, 1, 2, hairD); R(10, 10, 4, 1, hex('#a85a4a')) }
    // hair (front) by style
    R(8, 1, 8, 4, hairC); R(7, 2, 10, 3, hairC)
    if (o.hairStyle !== 3) { R(7, 5, 2, 3, hairC); R(15, 5, 2, 3, hairC) }
    if (o.hairStyle === 0) R(8, 4, 8, 1, hairC)
    if (o.hairStyle === 1 || female) { R(6, 5, 2, 6, hairC); R(16, 5, 2, 6, hairC) }
    if (o.hairStyle === 2) R(10, 0, 4, 2, hairC)
    if (o.hairStyle === 4) R(15, 5, 2, 6, hairC)
    P(9, 1, hairL); P(10, 1, hairL); P(8, 2, hairL)
  }
  img.outline([20, 16, 10, 255])
  return img
}

/** How many pre-rendered villager variants exist (npc-v0 … npc-v{N-1}). */
const VILLAGER_VARIANTS = 16
const villagerLook = (v) => {
  const rng = mulberry32(1013 + v * 97)
  const gender = v % 2
  return {
    gender,
    skinIdx: Math.floor(rng() * V_SKINS.length),
    hairIdx: Math.floor(rng() * V_HAIRS.length),
    hairStyle: Math.floor(rng() * 5),
    clothIdx: Math.floor(rng() * V_CLOTHS.length),
    beard: gender === 0 && rng() < 0.45
  }
}
const DEFAULT_LOOK = villagerLook(0)
const drawNpc = (S) => drawVillager(S, DEFAULT_LOOK, 'idle')

const drawShard = (S) => {
  const img = new Img(16 * S, 24 * S)
  const core = hex('#eafcff')
  const lite = hex('#9df2ff')
  const mid = hex('#4fd2ee')
  const dark = hex('#2496c4')
  const deep = hex('#186a94')
  const rows = [
    [0, 8, 8], [1, 7, 9], [2, 7, 10], [3, 6, 10],
    [4, 5, 11], [6, 4, 12], [9, 4, 12], [12, 4, 12], [15, 5, 11],
    [17, 5, 11], [19, 6, 10], [21, 7, 9], [22, 7, 9], [23, 8, 8]
  ]
  const extent = (y) => {
    let prev = rows[0]
    let next = rows[rows.length - 1]
    for (const r of rows) {
      if (r[0] * S <= y) prev = r
      if (r[0] * S >= y) { next = r; break }
    }
    if (prev[0] === next[0]) return [prev[1] * S, prev[2] * S]
    const f = (y - prev[0] * S) / ((next[0] - prev[0]) * S)
    return [Math.round((prev[1] + (next[1] - prev[1]) * f) * S), Math.round((prev[2] + (next[2] - prev[2]) * f) * S)]
  }
  for (let y = 0; y < 24 * S; y++) {
    const [x0, x1] = extent(y)
    for (let x = x0; x <= x1; x++) {
      let c = mid
      if (x === x0 || x === x1) c = deep
      else if (x < 7 * S) c = lite
      else if (x < 9 * S) c = y < 12 * S ? core : lite
      else if (x > 10 * S) c = dark
      if (S >= 2) { // internal facet lines
        if ((x + y) % (6 * S) === 0) c = shade(c, 1.15)
        if ((x - y) % (7 * S) === 0) c = shade(c, 0.88)
      }
      img.set(x, y, c)
    }
  }
  img.set(6 * S, 5 * S, core)
  img.set(5 * S, 6 * S, core)
  img.set(10 * S, 16 * S, lite)
  return img
}

const drawTentFront = (S) => {
  const rnd = mulberry32(161)
  const W = 52 * S
  const H = 28 * S
  const img = new Img(W, H)
  const canvas = hex('#e8e2d0')
  const trim = hex('#8a6248')
  const piping = hex('#e6e3d8')
  const cx = 26 * S
  const halfAt = (y) => (y / (H - 1)) * 26 * S
  const doorHalfAt = (y) => (y < 8 * S ? -1 : ((y - 8 * S) / (H - 1 - 8 * S)) * 9 * S)
  for (let y = 0; y < H; y++) {
    const half = halfAt(y)
    const dHalf = doorHalfAt(y)
    for (let x = 0; x < W; x++) {
      const dx = Math.abs(x - cx)
      if (dx > half) continue
      const edgeDist = half - dx
      const bottomDist = H - 1 - y
      if (dHalf >= 0 && dx <= dHalf + 2.4 * S && bottomDist > 0) {
        if (dx <= dHalf) continue
        img.set(x, y, dx <= dHalf + 1.2 * S ? piping : trim)
        continue
      }
      let c
      if (edgeDist < 1.6 * S || bottomDist === 0) c = trim
      else if (edgeDist < 2.8 * S) c = piping
      else {
        c = canvas
        const r = rnd()
        if (r < 0.08) c = shade(canvas, 0.94)
        else if (r < 0.12) c = shade(canvas, 1.03)
        if (S >= 2) { // canvas weave + seam stitches
          if ((x + y) % 2 === 0 && r < 0.25) c = shade(c, 0.975)
          if (dx % (9 * S) === 0) c = shade(c, 0.9)
        }
      }
      img.set(x, y, c)
    }
  }
  for (let y = 0; y < 4 * S; y++) {
    const half = halfAt(y) + 0.5 * S
    for (let x = Math.ceil(cx - half); x <= Math.floor(cx + half); x++) img.set(x, y, hex('#7d3841'))
  }
  return img
}

const drawMountains = (S) => {
  const rnd = mulberry32(151)
  const W = 1024 * S
  const H = 160 * S
  const img = new Img(W, H)
  const mtn = hex('#0d1620')
  const mtnL = hex('#131e2b')
  let ridge = 70 * S
  const ridgeYs = []
  for (let x = 0; x < W; x++) {
    ridge += (rnd() - 0.5) * 4 * S
    ridge = Math.max(30 * S, Math.min(95 * S, ridge))
    ridgeYs.push(ridge)
  }
  for (let x = W - 64 * S; x < W; x++) {
    const f = (x - (W - 64 * S)) / (64 * S)
    ridgeYs[x] = ridgeYs[x] * (1 - f) + ridgeYs[0] * f
  }
  for (let x = 0; x < W; x++) {
    for (let y = Math.round(ridgeYs[x]); y < H; y++) {
      let c = y < ridgeYs[x] + 3 * S ? mtnL : mtn
      if (S >= 2 && y < ridgeYs[x] + 10 * S && rnd() < 0.1) c = hex('#18242f') // ridge texture
      img.set(x, y, c)
    }
  }
  const tree = hex('#071009')
  const treeL = hex('#0c1a0e')
  let x = 0
  while (x < W) {
    const tw = (10 + Math.floor(rnd() * 8)) * S
    const th = (34 + Math.floor(rnd() * 30)) * S
    const baseY = H - 1
    const tipY = baseY - th
    for (let y = tipY; y <= baseY; y++) {
      const f = (y - tipY) / th
      const half = Math.max(1, Math.round((tw / 2) * f + (rnd() * 2 - 1) * S))
      for (let xx = x - half; xx <= x + half; xx++) {
        img.set(((xx % W) + W) % W, y, rnd() < 0.1 ? treeL : tree)
      }
    }
    x += Math.floor(tw * 0.9)
  }
  return img
}

// ═══ GAUNTLET PROPS ═════════════════════════════════════════════════════════

const DIGITS = {
  0: ['111', '101', '101', '101', '111'],
  1: ['010', '110', '010', '010', '111'],
  2: ['111', '001', '111', '100', '111'],
  3: ['111', '001', '111', '001', '111'],
  4: ['101', '101', '111', '001', '001'],
  5: ['111', '100', '111', '001', '111'],
  6: ['111', '100', '111', '101', '111'],
  7: ['111', '001', '010', '010', '010'],
  8: ['111', '101', '111', '101', '111'],
  9: ['111', '101', '111', '001', '111']
}
const stampNumber = (img, num, cx, top, color, scale = 2) => {
  const digits = String(num).split('')
  const w = digits.length * (3 * scale + scale) - scale
  let x0 = Math.round(cx - w / 2)
  for (const d of digits) {
    const rows = DIGITS[d]
    for (let ry = 0; ry < 5; ry++)
      for (let rx = 0; rx < 3; rx++) {
        if (rows[ry][rx] !== '1') continue
        for (let sy = 0; sy < scale; sy++)
          for (let sx = 0; sx < scale; sx++) img.set(x0 + rx * scale + sx, top + ry * scale + sy, color)
      }
    x0 += 3 * scale + scale
  }
}

const drawSign = (n) => (S) => {
  const rnd = mulberry32(700 + n)
  const img = new Img(22 * S, 32 * S)
  const board = hex('#8a5a30')
  const boardL = hex('#a06b38')
  const dark = hex('#3c220f')
  const post = hex('#6e4523')
  for (let y = 12 * S; y < 32 * S; y++) {
    img.rect(10 * S, y, S, 1, post)
    img.rect(11 * S, y, S, 1, shade(post, 1.12))
    img.rect(12 * S, y, S, 1, shade(post, 0.8))
  }
  img.rect(1 * S, 1 * S, 20 * S, 12 * S, dark)
  img.rect(2 * S, 2 * S, 18 * S, 10 * S, board)
  for (let y = 2 * S; y < 12 * S; y++)
    for (let x = 2 * S; x < 20 * S; x++) {
      if (rnd() < 0.08) img.set(x, y, shade(board, 0.88))
      else if (S >= 2 && y % (3 * S) === 0 && rnd() < 0.3) img.set(x, y, shade(board, 0.93)) // grain
    }
  img.rect(2 * S, 2 * S, 18 * S, S, boardL)
  img.set(2 * S, 2 * S, hex('#d8b070'))
  img.set(19 * S, 2 * S, hex('#d8b070'))
  if (S >= 2) {
    img.set(2 * S, 11 * S, hex('#d8b070'))
    img.set(19 * S, 11 * S, hex('#d8b070'))
  }
  stampNumber(img, n, 11 * S, 3 * S, hex('#efe9d8'), 2 * S)
  return img
}

/** Villager BACK view — head all hair (no face), overall straps crossing the
 *  back, back of legs/boots. Paired with the front for directional 2.5D. */
const drawNpcBack = (S) => drawVillager(S, DEFAULT_LOOK, "back")

/** Villager walk frame — legs mid-stride (scene swaps between npc and this). */
const drawNpcWalk = (S) => drawVillager(S, DEFAULT_LOOK, "walk")

/** Wolf — side-profile grey quadruped (idle + a walk variant). */
const drawWolf = (walk) => (S) => {
  const rnd = mulberry32(walk ? 262 : 261)
  const W = 40 * S
  const H = 26 * S
  const img = new Img(W, H)
  const fur = hex('#6a6e78')
  const furD = hex('#4a4e58')
  const furL = hex('#868b96')
  const belly = hex('#3c4048')
  // body (elongated ellipse)
  img.ellipse(20 * S, 13 * S, 12 * S, 5 * S, fur)
  img.ellipse(20 * S, 15 * S, 10 * S, 3 * S, belly)
  for (let y = 8 * S; y <= 16 * S; y++)
    for (let x = 9 * S; x <= 31 * S; x++)
      if (img.get(x, y)[3] > 0 && rnd() < 0.12) img.set(x, y, furD)
  img.ellipse(20 * S, 9 * S, 11 * S, 2 * S, furL) // back highlight
  // head (front-left)
  img.ellipse(8 * S, 11 * S, 4 * S, 3.5 * S, fur)
  img.rect(2 * S, 11 * S, 3 * S, 2 * S, fur) // snout
  img.set(3 * S, 11 * S, furD)
  img.set(6 * S, 9 * S, [20, 20, 26, 255]) // eye
  // ears
  img.rect(7 * S, 6 * S, 2 * S, 2 * S, furD)
  img.rect(10 * S, 6 * S, 2 * S, 2 * S, furD)
  // tail
  for (let i = 0; i < 6 * S; i++) img.set(32 * S + i * 0.6, 10 * S - i * 0.5, i % 2 ? fur : furD)
  // legs — walk shifts them
  const legY = 16 * S
  const front = walk ? 1 : 0
  img.rect(11 * S, legY, 2 * S, 8 * S, furD) // front-left
  img.rect((15 + front) * S, legY, 2 * S, 8 * S, fur) // front-right
  img.rect((25 - front) * S, legY, 2 * S, 8 * S, furD) // back-left
  img.rect(28 * S, legY, 2 * S, 8 * S, fur) // back-right
  if (S >= 2) {
    img.set(5 * S, 10 * S, [220, 220, 200, 255]) // fang glint
    img.ellipse(20 * S, 9 * S, 6 * S, 1 * S, furL)
  }
  img.outline([18, 16, 20, 255])
  return img
}

/** Scavenger bird — small dark ground fowl (ambient monster). */
const drawBird = (S) => {
  const img = new Img(20 * S, 18 * S)
  const body = hex('#3a3f4a')
  const bodyL = hex('#565c68')
  const beak = hex('#c8a040')
  img.ellipse(11 * S, 9 * S, 6 * S, 4 * S, body) // body
  img.ellipse(11 * S, 7 * S, 5 * S, 2 * S, bodyL) // back
  img.ellipse(5 * S, 6 * S, 2.6 * S, 2.4 * S, body) // head
  img.rect(1 * S, 6 * S, 3 * S, 1 * S, beak) // beak
  img.set(4 * S, 5 * S, [20, 20, 26, 255]) // eye
  // wing marking
  img.ellipse(13 * S, 9 * S, 3 * S, 2 * S, hex('#2a2e36'))
  // tail
  for (let i = 0; i < 5 * S; i++) img.set(16 * S + i, 8 * S + i * 0.4, i % 2 ? body : bodyL)
  // legs
  img.rect(8 * S, 13 * S, S, 4 * S, beak)
  img.rect(12 * S, 13 * S, S, 4 * S, beak)
  if (S >= 2) img.set(4 * S, 5 * S, [200, 180, 60, 255]) // eye ring
  img.outline([16, 16, 20, 255])
  return img
}

/** Territorial beast — a hulking dark quadruped (shadowbeast-like). */
const drawBeast = (S) => {
  const rnd = mulberry32(271)
  const W = 48 * S
  const H = 34 * S
  const img = new Img(W, H)
  const hide = hex('#2e3540')
  const hideD = hex('#1e242c')
  const hideL = hex('#454d5a')
  img.ellipse(24 * S, 16 * S, 15 * S, 8 * S, hide) // bulk body
  img.ellipse(24 * S, 11 * S, 13 * S, 3 * S, hideL) // spine highlight
  for (let y = 8 * S; y <= 22 * S; y++)
    for (let x = 9 * S; x <= 39 * S; x++)
      if (img.get(x, y)[3] > 0 && rnd() < 0.14) img.set(x, y, hideD)
  // spikes along the back
  for (let i = 0; i < 5; i++) {
    const sx = (14 + i * 5) * S
    img.rect(sx, 6 * S, S, 3 * S, hideL)
  }
  // head (low, front-left)
  img.ellipse(9 * S, 18 * S, 6 * S, 4 * S, hide)
  img.rect(2 * S, 18 * S, 4 * S, 3 * S, hide) // muzzle
  img.set(6 * S, 16 * S, [200, 60, 40, 255]) // glowing eye
  img.set(7 * S, 16 * S, [255, 120, 80, 255])
  // legs — thick
  img.rect(13 * S, 22 * S, 4 * S, 11 * S, hideD)
  img.rect(20 * S, 22 * S, 4 * S, 11 * S, hide)
  img.rect(30 * S, 22 * S, 4 * S, 11 * S, hideD)
  img.rect(37 * S, 22 * S, 4 * S, 11 * S, hide)
  if (S >= 2) {
    img.set(5 * S, 17 * S, [220, 220, 200, 255]) // tusk
    img.set(4 * S, 19 * S, [220, 220, 200, 255])
  }
  img.outline([14, 12, 16, 255])
  return img
}

/** Treasure chest — Gothic 2 style: domed wooden lid, plank body, dark iron
 *  corner/lid bands + rivets, blue-steel lock plate with an arched keyhole.
 *  `kind` 'gold' swaps the iron for brass banding + a gem (valuable chest). */
const drawChest = (kind) => (S) => {
  const gold = kind === 'gold'
  const img = new Img(44 * S, 34 * S)
  const wood = hex(gold ? '#9a6838' : '#8a5a2c')
  const woodL = hex(gold ? '#bd8850' : '#a86e34')
  const woodD = hex(gold ? '#6e4a24' : '#684220')
  const plank = hex(gold ? '#5a3a18' : '#553416')
  const band = hex(gold ? '#c8a03a' : '#2c2824')
  const bandL = hex(gold ? '#f0d068' : '#4a443c')
  const bandD = hex(gold ? '#8a6a24' : '#171410')
  const rivet = hex(gold ? '#fff2a8' : '#7a7268')
  const steel = hex(gold ? '#b98828' : '#39485a')
  const steelL = hex(gold ? '#e8c860' : '#5f7688')
  const R = (x, y, w, h, c) => img.rect(x * S, y * S, w * S, h * S, c)
  const P = (x, y, c) => img.rect(x * S, y * S, S, S, c)

  // ── body (lower box) ──
  R(3, 15, 38, 17, wood)
  for (let px = 6; px < 41; px += 6) R(px, 16, 1, 16, plank) // vertical planks
  R(3, 15, 38, 1, woodL)
  R(3, 30, 38, 2, woodD)

  // ── domed lid ──
  img.ellipse(22 * S, 16 * S, 19 * S, 13 * S, wood)
  // curved highlight following the dome
  for (let x = 4; x < 40; x++) {
    const tx = (x - 22) / 19
    if (Math.abs(tx) > 1) continue
    const y = Math.round(16 - 13 * Math.sqrt(1 - tx * tx))
    if (y >= 2) P(x, y, woodL)
    if (y >= 1) P(x, y + 1, woodL)
  }
  // lid plank seams (two curved-ish horizontal breaks)
  for (let x = 5; x < 39; x++) { P(x, 8, plank); P(x, 12, plank) }

  // ── iron / brass bands ──
  R(3, 13, 38, 2, band); R(3, 13, 38, 1, bandL) // lid rim band
  R(3, 15, 3, 17, band); R(38, 15, 3, 17, band) // corner verticals
  R(3, 15, 1, 17, bandL); R(38, 15, 1, 17, bandL)
  R(11, 2, 3, 12, band); R(30, 2, 3, 12, band) // lid straps
  R(11, 2, 1, 12, bandL); R(30, 2, 1, 12, bandL)
  for (const [rx, ry] of [[4, 17], [4, 28], [39, 17], [39, 28], [12, 4], [31, 4], [12, 11], [31, 11]]) P(rx, ry, rivet)

  // ── lock plate ──
  R(18, 16, 8, 10, steel); R(18, 16, 8, 1, steelL); R(18, 16, 1, 10, steelL)
  R(21, 19, 2, 3, bandD) // keyhole slot
  P(21, 18, bandD); P(22, 18, bandD)
  for (const [rx, ry] of [[19, 17], [24, 17], [19, 24], [24, 24]]) P(rx, ry, rivet)
  if (gold) { // gem on the valuable chest
    img.ellipse(22 * S, 14 * S, 2 * S, 2 * S, hex('#ff5a6a'))
    P(21, 13, hex('#ffd6dc'))
  }

  if (S >= 2) { // wood grain speckle + band sheen
    const rnd = mulberry32(gold ? 811 : 810)
    for (let y = 16 * S; y < 30 * S; y++)
      for (let x = 5 * S; x < 40 * S; x++)
        if (img.get(x, y)[3] > 0 && rnd() < 0.06) img.set(x, y, woodD)
  }
  img.outline([16, 12, 8, 255])
  return img
}

/** Training dummy — wooden post + crossbar + straw torso with target rings. */
const drawDummy = (S) => {
  const rnd = mulberry32(171)
  const img = new Img(24 * S, 36 * S)
  const post = hex('#6e4523')
  const postD = hex('#4a2e16')
  const straw = hex('#c8a858')
  const strawD = hex('#a08038')
  // post
  for (let y = 8 * S; y < 36 * S; y++) {
    img.rect(11 * S, y, S, 1, post)
    img.rect(12 * S, y, S, 1, postD)
    if (S >= 2 && y % (4 * S) === 0) img.set(11 * S, y, shade(post, 0.8))
  }
  // crossbar (arms)
  img.rect(4 * S, 12 * S, 16 * S, S, post)
  img.rect(4 * S, 13 * S, 16 * S, Math.max(1, S - 1), postD)
  // straw torso
  img.ellipse(12 * S, 16 * S, 5 * S, 6 * S, straw)
  for (let y = 10 * S; y <= 22 * S; y++)
    for (let x = 7 * S; x <= 17 * S; x++) {
      if (img.get(x, y)[3] > 0 && rnd() < 0.25) img.set(x, y, strawD)
    }
  // straw head
  img.ellipse(12 * S, 7 * S, 2.6 * S, 2.6 * S, straw)
  if (S >= 2) img.ellipse(12 * S, 6.4 * S, 1.4 * S, 1 * S, shade(straw, 1.15))
  // target rings on the torso
  img.ellipse(12 * S, 16 * S, 2.6 * S, 2.6 * S, hex('#c03030'))
  img.ellipse(12 * S, 16 * S, 1.6 * S, 1.6 * S, hex('#e8e2d0'))
  img.ellipse(12 * S, 16 * S, 0.7 * S, 0.7 * S, hex('#c03030'))
  // rope wraps
  img.rect(8 * S, 20 * S, 8 * S, S >= 2 ? 1 : 1, hex('#8a6a42'))
  if (S >= 2) img.rect(8 * S, 11 * S, 8 * S, 1, hex('#8a6a42'))
  img.outline([20, 16, 10, 255])
  return img
}

const drawLantern = (S) => {
  const img = new Img(14 * S, 20 * S)
  const metal = hex('#3a3d46')
  const metalL = hex('#565a66')
  const glowC = hex('#ffdf8a')
  const glowM = hex('#e8a844')
  const glowD = hex('#9a6a24')
  img.rect(6 * S, 0, 2 * S, 2 * S, metalL)
  img.rect(4 * S, 2 * S, 6 * S, 2 * S, metal)
  img.rect(3 * S, 4 * S, 8 * S, 12 * S, metal)
  img.rect(4 * S, 5 * S, 6 * S, 10 * S, glowD)
  img.rect(5 * S, 6 * S, 4 * S, 8 * S, glowM)
  img.rect(6 * S, 7 * S, 2 * S, 6 * S, glowC)
  img.set(6 * S, 8 * S, hex('#fff4c8'))
  for (let y = 4 * S; y < 16 * S; y++) {
    img.set(3 * S, y, shade(metal, 1.2))
    img.set(10 * S + S - 1, y, shade(metal, 0.75))
  }
  if (S >= 2) { // cross bars over the glass + flame shape
    img.rect(4 * S, 9 * S, 6 * S, 1, metal)
    img.rect(6 * S + 1, 9 * S, S, 4, hex('#fff4c8')) // wick glow through
    img.set(7 * S, 7 * S - 1, hex('#ffedb0'))
  }
  img.rect(4 * S, 16 * S, 6 * S, 2 * S, metal)
  img.rect(5 * S, 18 * S, 4 * S, S, shade(metal, 0.7))
  return img
}

// ═══ ITEM ICONS ═════════════════════════════════════════════════════════════
// Drawn on a logical 16-grid ×S. Every icon gets a dark contour (outline())
// for silhouette separation; S=2 versions add real detail (hilts, facets,
// fletching, stitches) so items are easy to tell apart.

const iconPal = {
  steel: hex('#c8ccd4'),
  steelD: hex('#868c9a'),
  steelDD: hex('#4a4f5c'),
  gold: hex('#e8b23a'),
  goldD: hex('#a87818'),
  wood: hex('#8a5a30'),
  woodD: hex('#5a3a1c'),
  leather: hex('#7a4e26'),
  cream: hex('#e8e2d0'),
  creamD: hex('#b9b09a')
}

/** Diagonal blade weapon (dagger/short/war sword). */
const drawBladeIcon = (len, bladeC, bladeD, opts = {}) => (S) => {
  const img = new Img(16 * S, 16 * S)
  const p = iconPal
  for (let i = 0; i < len * S; i++) {
    const x = 4 * S + i
    const y = 11 * S - i
    for (let t = 0; t < S; t++) {
      img.set(x + t, y, bladeC)
      img.set(x + S + t, y, bladeD)
    }
    if (S >= 2) img.set(x - 1, y, shade(bladeC, 1.25)) // edge highlight
    if (i === len * S - 1) img.set(x + S, y - 1, bladeC)
  }
  if (S >= 2) {
    // fuller (blood groove) line
    for (let i = 2 * S; i < len * S - 2; i += 2) img.set(4 * S + i + 1, 11 * S - i, shade(bladeD, 0.85))
  }
  // cross guard
  const g = opts.guard ?? p.gold
  img.rect(4 * S - S, 9 * S, S, S, g)
  img.rect(5 * S, 10 * S, S, S, g)
  img.rect(3 * S, 10 * S, S, S, g)
  img.rect(4 * S, 11 * S, S, S, g)
  if (S >= 2) img.set(5 * S + 1, 9 * S + 1, shade(g, 1.3))
  // grip + pommel
  img.rect(3 * S, 12 * S, S, S, p.woodD)
  img.rect(2 * S, 13 * S, S, S, p.woodD)
  if (S >= 2) {
    img.set(3 * S, 12 * S + 1, shade(p.woodD, 1.3)) // grip wrap
    img.set(2 * S + 1, 13 * S, shade(p.woodD, 1.3))
  }
  img.rect(1 * S, 14 * S, S, S, opts.pommel ?? p.goldD)
  img.outline()
  return img
}

const drawItemIcons = () => {
  const p = iconPal
  saveLod('item-dagger.png', false, drawBladeIcon(7, p.steel, p.steelD, { guard: p.steelD, pommel: p.steelDD }))
  saveLod('item-sword-short.png', false, drawBladeIcon(9, p.steel, p.steelD))
  saveLod('item-sword-war.png', false, drawBladeIcon(11, hex('#c4d0e8'), hex('#8092b8'), { pommel: hex('#7d3841') }))

  saveLod('item-axe-battle.png', false, (S) => {
    const img = new Img(16 * S, 16 * S)
    for (let y = 2 * S; y <= 14 * S; y++) {
      img.rect(7 * S, y, S, 1, p.wood)
      img.rect(8 * S, y, S, 1, p.woodD)
      if (S >= 2 && y % 3 === 0) img.set(7 * S, y, shade(p.wood, 0.85)) // haft wrap
    }
    for (const mirror of [false, true]) {
      for (let y = 2 * S; y <= 7 * S; y++) {
        const f = (y - 2 * S) / (5 * S)
        const w = (2 + Math.sin(f * Math.PI) * 2.4) * S
        for (let i = 0; i < w; i++) {
          const x = mirror ? 9 * S + i : 7 * S - 1 - i
          const edge = i >= w - S
          img.set(x, y, edge ? shade(p.steel, 1.2) : i < S ? p.steelD : p.steel)
        }
      }
    }
    img.rect(7 * S, 2 * S, 2 * S, S, p.goldD)
    if (S >= 2) img.rect(7 * S, 8 * S, 2 * S, 1, p.goldD) // lower collar
    img.outline()
    return img
  })

  // a blunt WAR HAMMER: a straight haft topped by a heavy rectangular steel
  // head — the silhouette reads deliberately blocky next to the blade icons
  saveLod('item-hammer-war.png', false, (S) => {
    const img = new Img(16 * S, 16 * S)
    for (let y = 4 * S; y <= 14 * S; y++) {
      img.rect(7 * S, y, S, 1, p.wood)
      img.rect(8 * S, y, S, 1, p.woodD)
      if (S >= 2 && y % 3 === 0) img.set(7 * S, y, shade(p.wood, 0.85)) // haft wrap
    }
    // the heavy head — a squared steel block straddling the haft
    img.rect(4 * S, 2 * S, 9 * S, 4 * S, p.steel)
    img.rect(4 * S, 2 * S, 9 * S, S, shade(p.steel, 1.25)) // top face highlight
    img.rect(4 * S, 5 * S, 9 * S, S, p.steelD) // underside shadow
    img.rect(4 * S, 2 * S, S, 4 * S, p.steelDD) // left cap
    img.rect(12 * S, 2 * S, S, 4 * S, p.steelDD) // right cap
    if (S >= 2) { img.set(5 * S, 3 * S, shade(p.steel, 1.35)); img.set(11 * S, 3 * S, p.steelD) }
    img.rect(6 * S, 6 * S, 5 * S, S, p.goldD) // haft collar under the head
    img.outline()
    return img
  })

  saveLod('item-bow-short.png', false, (S) => {
    const img = new Img(16 * S, 16 * S)
    const arcX = [6, 5, 4, 4, 3, 3, 3, 4, 4, 5, 6]
    for (let i = 0; i < arcX.length; i++) {
      for (let sy = 0; sy < S; sy++) {
        img.rect(arcX[i] * S, (2 + i) * S + sy, S, 1, p.wood)
        img.rect(arcX[i] * S + S, (2 + i) * S + sy, S, 1, p.woodD)
      }
    }
    for (let y = 2 * S; y <= 12 * S + S - 1; y++) img.set(11 * S, y, p.creamD)
    img.set(11 * S, 2 * S, p.woodD)
    img.set(11 * S, 12 * S + S - 1, p.woodD)
    img.rect(4 * S, 7 * S, S, S, p.leather)
    if (S >= 2) { // limb tips + grip wrap lines
      img.set(6 * S + 1, 2 * S, hex('#d8b070'))
      img.set(6 * S + 1, 12 * S + 1, hex('#d8b070'))
      img.set(4 * S, 6 * S + 1, shade(p.leather, 1.3))
      img.set(4 * S, 8 * S - 1, shade(p.leather, 0.8))
    }
    img.outline()
    return img
  })

  saveLod('item-crossbow-light.png', false, (S) => {
    const img = new Img(16 * S, 16 * S)
    for (let x = 2 * S; x <= 13 * S + S - 1; x++) {
      const f = Math.abs(x - 8 * S) / (6 * S)
      const y = 4 * S + Math.round(f * f * 2 * S) // curved bow arms
      img.set(x, y, x < 4 * S || x > 12 * S ? p.woodD : p.wood)
      if (S >= 2) img.set(x, y + 1, shade(p.wood, 0.8))
    }
    for (let x = 3 * S; x <= 12 * S; x++) img.set(x, 5 * S + (S >= 2 ? 1 : 0), p.steelDD)
    for (let y = 3 * S; y <= 13 * S; y++) {
      img.rect(7 * S, y, S, 1, p.woodD)
      img.rect(8 * S, y, S, 1, p.wood)
    }
    img.rect(9 * S, 10 * S, S, S, p.steel) // trigger
    if (S >= 2) {
      img.rect(6 * S + 1, 3 * S, 3 * S - 2, 1, p.steelD) // rail
      img.rect(7 * S, 13 * S + 1, 2 * S, 1, shade(p.woodD, 0.7)) // stock butt
    }
    img.outline()
    return img
  })

  // fills the str-10 → str-40 gap between sword-short and sword-war
  saveLod('item-sword-long.png', false, drawBladeIcon(10, hex('#b8c2d6'), hex('#7a86a0')))

  // a lighter one-handed hand-axe — same double-headed silhouette as
  // axe-battle but shorter haft + smaller blade amplitude, so it reads
  // clearly SMALLER next to it
  saveLod('item-axe-hand.png', false, (S) => {
    const img = new Img(16 * S, 16 * S)
    for (let y = 6 * S; y <= 14 * S; y++) {
      img.rect(7 * S, y, S, 1, p.wood)
      img.rect(8 * S, y, S, 1, p.woodD)
      if (S >= 2 && y % 3 === 0) img.set(7 * S, y, shade(p.wood, 0.85)) // haft wrap
    }
    for (const mirror of [false, true]) {
      for (let y = 6 * S; y <= 9 * S; y++) {
        const f = (y - 6 * S) / (3 * S)
        const w = (1.5 + Math.sin(f * Math.PI) * 1.6) * S
        for (let i = 0; i < w; i++) {
          const x = mirror ? 9 * S + i : 7 * S - 1 - i
          const edge = i >= w - S
          img.set(x, y, edge ? shade(p.steel, 1.2) : i < S ? p.steelD : p.steel)
        }
      }
    }
    img.rect(7 * S, 6 * S, 2 * S, S, p.goldD)
    img.outline()
    return img
  })

  // a bigger two-handed war axe above axe-battle — longer haft reaching more
  // of the canvas, wider blade sine amplitude, so it reads clearly BIGGER
  saveLod('item-axe-war.png', false, (S) => {
    const img = new Img(16 * S, 16 * S)
    for (let y = 1 * S; y <= 14 * S; y++) {
      img.rect(7 * S, y, S, 1, p.wood)
      img.rect(8 * S, y, S, 1, p.woodD)
      if (S >= 2 && y % 3 === 0) img.set(7 * S, y, shade(p.wood, 0.85)) // haft wrap
    }
    for (const mirror of [false, true]) {
      for (let y = 1 * S; y <= 8 * S; y++) {
        const f = (y - 1 * S) / (7 * S)
        const w = (2.5 + Math.sin(f * Math.PI) * 3) * S
        for (let i = 0; i < w; i++) {
          const x = mirror ? 9 * S + i : 7 * S - 1 - i
          const edge = i >= w - S
          img.set(x, y, edge ? shade(p.steel, 1.2) : i < S ? p.steelD : p.steel)
        }
      }
    }
    img.rect(7 * S, 1 * S, 2 * S, S, p.goldD)
    if (S >= 2) img.rect(7 * S, 9 * S, 2 * S, 1, p.goldD) // lower collar
    img.outline()
    return img
  })

  // the cheapest starter blunt weapon — a crude knotted wooden club with NO
  // steel head, an irregular width profile (grip thin, head swollen) instead
  // of a uniform rectangle
  saveLod('item-club-wood.png', false, (S) => {
    const img = new Img(16 * S, 16 * S)
    const widths = [1, 1, 1.3, 1.2, 1.6, 1.5, 1.9, 1.7, 2.1, 1.9]
    for (let i = 0; i < widths.length * S; i++) {
      const x = 2 * S + i
      const y = 13 * S - i
      const bi = Math.min(widths.length - 1, Math.floor(i / S))
      const w = Math.max(1, Math.round(widths[bi] * S))
      for (let t = 0; t < w; t++) {
        img.set(x + t, y, t === 0 ? shade(p.wood, 1.15) : t === w - 1 ? p.woodD : p.wood)
      }
    }
    if (S >= 2) {
      // knot speckles — dark texel-sized flecks in the swollen head
      img.set(10 * S, 4 * S, shade(p.woodD, 0.8))
      img.set(11 * S, 6 * S, shade(p.woodD, 0.75))
      img.set(9 * S, 3 * S, shade(p.woodD, 0.8))
    }
    img.outline()
    return img
  })

  // one-handed flanged steel mace: a round steel head with 6 planar finned
  // flanges jutting radially — distinct from morning-star's all-round spikes
  saveLod('item-mace.png', false, (S) => {
    const img = new Img(16 * S, 16 * S)
    for (let y = 7 * S; y <= 14 * S; y++) {
      img.rect(7 * S, y, S, 1, p.wood)
      img.rect(8 * S, y, S, 1, p.woodD)
      if (S >= 2 && y % 3 === 0) img.set(7 * S, y, shade(p.wood, 0.85)) // haft wrap
    }
    const cx = 7.5 * S
    const cy = 4.5 * S
    const r = 3 * S
    img.ellipse(cx, cy, r, r, p.steel)
    img.ellipse(cx, cy + r * 0.35, r, r * 0.7, p.steelD) // lower shadow band
    const finAngles = [-90, -30, 30, 90, 150, 210]
    for (const deg of finAngles) {
      const rad = (deg * Math.PI) / 180
      const bx = cx + Math.cos(rad) * (r - 1)
      const by = cy + Math.sin(rad) * (r - 1)
      const tx = cx + Math.cos(rad) * (r + 0.6 * S)
      const ty = cy + Math.sin(rad) * (r + 0.6 * S)
      img.set(Math.round(bx), Math.round(by), p.steelD)
      img.set(Math.round(tx), Math.round(ty), p.steel)
      if (S >= 2) {
        const mx = cx + Math.cos(rad) * (r + 0.3 * S)
        const my = cy + Math.sin(rad) * (r + 0.3 * S)
        img.set(Math.round(mx), Math.round(my), shade(p.steel, 1.15))
      }
    }
    img.rect(6 * S, 7 * S, 3 * S, S, p.goldD) // collar under the head
    img.outline()
    return img
  })

  // a rigid spiked mace head (a "morgenstern" club, NOT a swinging
  // chain-flail) — a round ball studded with small spike texels on ALL
  // visible sides, reading "spiky" next to mace's "finned" silhouette
  saveLod('item-morning-star.png', false, (S) => {
    const img = new Img(16 * S, 16 * S)
    for (let y = 7 * S; y <= 14 * S; y++) {
      img.rect(7 * S, y, S, 1, p.wood)
      img.rect(8 * S, y, S, 1, p.woodD)
      if (S >= 2 && y % 3 === 0) img.set(7 * S, y, shade(p.wood, 0.85)) // haft wrap
    }
    const cx = 7.5 * S
    const cy = 4.5 * S
    const r = 2.6 * S
    img.ellipse(cx, cy, r, r, p.steelD)
    img.ellipse(cx, cy, r * 0.8, r * 0.8, p.steel) // lighter core
    const spikeCount = 10
    for (let k = 0; k < spikeCount; k++) {
      const rad = (k / spikeCount) * Math.PI * 2
      const bx = cx + Math.cos(rad) * (r * 0.9)
      const by = cy + Math.sin(rad) * (r * 0.9)
      const tx = cx + Math.cos(rad) * (r + 1.2 * S)
      const ty = cy + Math.sin(rad) * (r + 1.2 * S)
      img.set(Math.round(bx), Math.round(by), p.steelDD)
      img.set(Math.round(tx), Math.round(ty), p.steelD)
    }
    if (S >= 2) img.set(Math.round(cx - r * 0.3), Math.round(cy - r * 0.3), shade(p.steel, 1.3)) // catch-light
    img.rect(6 * S, 7 * S, 3 * S, S, p.goldD)
    img.outline()
    return img
  })

  /** Long-shafted pierce weapon (lance): a thin diagonal haft running most of
   *  the canvas topped by a small pointed/cruciform head — the inverse ratio
   *  of drawBladeIcon (mostly shaft, not mostly blade). */
  const drawLanceIcon = (opts = {}) => (S) => {
    const img = new Img(16 * S, 16 * S)
    const len = 12
    const startX = 2 * S
    const startY = 13 * S
    const haftC = opts.haftC ?? p.wood
    const haftD = opts.haftD ?? p.woodD
    const headC = opts.headC ?? p.steel
    const headD = opts.headD ?? p.steelD
    const headSteps = opts.headSteps ?? 3
    for (let i = 0; i < len * S; i++) {
      const x = startX + i
      const y = startY - i
      const inHead = i >= (len - headSteps) * S
      img.set(x, y, inHead ? headC : haftC)
      if (S >= 2) img.set(x + 1, y, inHead ? headD : haftD)
      if (opts.gilt && !inHead && S >= 2 && i % (2 * S) === 0) img.set(x - 1, y, opts.gilt) // gold trim fleck
    }
    // small cruciform crossbar where the head begins
    const barX = startX + (len - headSteps) * S
    const barY = startY - (len - headSteps) * S
    const barR = Math.round((opts.barRMult ?? 1) * S)
    for (let t = -barR; t <= barR; t++) img.set(barX + t, barY - t, headD)
    if (opts.gem) img.set(barX - barR - 1, barY + barR + 1, opts.gem) // ruby accent at the head's base
    // leather grip wrap at the butt end
    img.rect(1 * S, startY, S, S, p.leather)
    if (S >= 2) img.set(1 * S, startY + S, shade(p.leather, 1.2))
    img.outline()
    return img
  }
  saveLod('item-lance-iron.png', false, drawLanceIcon({}))
  // THE LEGENDARY WEAPON — wider ornate cruciform head, gold filigree binding
  // down the haft, a ruby gem at the head's base; warm gold-heavy palette so
  // it visibly reads as unique next to the plain lance-iron
  saveLod('item-lance-dragonslayer.png', false, drawLanceIcon({
    headC: hex('#e8d090'),
    headD: hex('#b89040'),
    headSteps: 4,
    barRMult: 1.6,
    gilt: p.gold,
    gem: hex('#c81830')
  }))

  // a taller, more powerful bow above bow-short — same arcX curved-arc
  // construction, taller span + more pronounced curve amplitude
  saveLod('item-bow-long.png', false, (S) => {
    const img = new Img(16 * S, 16 * S)
    const arcX = [7, 6, 5, 4, 3, 3, 2, 2, 3, 3, 4, 5, 6, 7]
    const topRow = 1 * S
    const botRow = topRow + (arcX.length - 1) * S + S - 1 // last row drawn (leaves margin both ends)
    for (let i = 0; i < arcX.length; i++) {
      for (let sy = 0; sy < S; sy++) {
        img.rect(arcX[i] * S, topRow + i * S + sy, S, 1, p.wood)
        img.rect(arcX[i] * S + S, topRow + i * S + sy, S, 1, p.woodD)
      }
    }
    for (let y = topRow; y <= botRow; y++) img.set(11 * S, y, p.creamD)
    img.set(11 * S, topRow, p.woodD)
    img.set(11 * S, botRow, p.woodD)
    img.rect(4 * S, 7 * S, S, 2 * S, p.leather) // taller grip wrap than bow-short
    if (S >= 2) { // limb tips + grip wrap lines
      img.set(7 * S + 1, topRow, hex('#d8b070'))
      img.set(7 * S + 1, botRow, hex('#d8b070'))
      img.set(4 * S, 7 * S + 1, shade(p.leather, 1.3))
      img.set(4 * S, 8 * S + S - 1, shade(p.leather, 0.8))
    }
    img.outline()
    return img
  })

  // a heavier tier above crossbow-light — same construction but visibly
  // thicker stock and bow-arms + a deeper curve
  saveLod('item-crossbow-heavy.png', false, (S) => {
    const img = new Img(16 * S, 16 * S)
    for (let x = 1 * S; x <= 14 * S + S - 1; x++) {
      const f = Math.abs(x - 8 * S) / (7 * S)
      const y = 3 * S + Math.round(f * f * 3 * S) // deeper curve than crossbow-light
      for (let t = 0; t < 2 * S; t++) { // thicker bow-arms
        img.set(x, y + t, x < 4 * S || x > 12 * S ? p.woodD : p.wood)
      }
      if (S >= 2) img.set(x, y + 2 * S, shade(p.wood, 0.8))
    }
    for (let x = 2 * S; x <= 13 * S; x++) img.set(x, 5 * S + (S >= 2 ? 1 : 0), p.steelDD)
    for (let y = 3 * S; y <= 14 * S; y++) {
      img.rect(6 * S, y, 2 * S, 1, p.woodD) // thicker stock
      img.rect(8 * S, y, 2 * S, 1, p.wood)
    }
    img.rect(9 * S, 11 * S, S, S, p.steel) // trigger
    if (S >= 2) {
      img.rect(6 * S + 1, 3 * S, 4 * S - 2, 1, p.steelD) // rail
      img.rect(7 * S, 14 * S + 1, 3 * S, 1, shade(p.woodD, 0.7)) // stock butt
    }
    img.outline()
    return img
  })

  saveLod('item-arrow.png', false, (S) => {
    const img = new Img(16 * S, 16 * S)
    for (let i = 0; i < 10 * S; i++) img.set(3 * S + i, 12 * S - i, p.wood)
    img.rect(13 * S, 2 * S, S, S, p.steel)
    img.rect(12 * S, 3 * S, S, S, p.steel)
    if (S >= 2) img.set(13 * S + 1, 2 * S + 1, shade(p.steel, 0.7)) // head facet
    const red = hex('#c03030')
    const redD = hex('#902020')
    img.rect(3 * S, 13 * S, S, S, red)
    img.rect(2 * S, 13 * S, S, S, redD)
    img.rect(3 * S, 14 * S, S, S, redD)
    if (S >= 2) { // three fletching vanes
      img.set(2 * S, 12 * S + 1, red)
      img.set(4 * S, 14 * S - 1, red)
    }
    img.outline()
    return img
  })

  saveLod('item-bolt.png', false, (S) => {
    const img = new Img(16 * S, 16 * S)
    for (let i = 0; i < 7 * S; i++) {
      img.set(4 * S + i, 11 * S - i, p.woodD)
      img.set(5 * S + i, 11 * S - i, p.wood)
    }
    img.rect(12 * S, 4 * S, S, S, p.steel)
    img.rect(11 * S, 5 * S, S, S, p.steelD)
    img.rect(4 * S, 12 * S, S, S, p.creamD)
    img.rect(3 * S, 12 * S, S, S, p.creamD)
    if (S >= 2) img.set(12 * S + 1, 4 * S, shade(p.steel, 1.3)) // tip glint
    img.outline()
    return img
  })

  const torsoIcon = (base, baseD, band, rivets) => (S) => {
    const img = new Img(16 * S, 16 * S)
    img.rect(3 * S, 3 * S, 10 * S, 2 * S, base)
    img.rect(2 * S, 4 * S, 2 * S, 3 * S, baseD)
    img.rect(12 * S, 4 * S, 2 * S, 3 * S, baseD)
    img.rect(4 * S, 5 * S, 8 * S, 8 * S, base)
    img.rect(4 * S, 12 * S, 8 * S, S, baseD)
    img.rect(6 * S, 3 * S, 4 * S, S, [12, 10, 14, 255])
    if (band) img.rect(4 * S, 7 * S, 8 * S, 2 * S, band)
    for (let y = 5 * S; y <= 12 * S; y += 2 * S) img.set(4 * S, y, baseD)
    if (S >= 2) {
      // center seam + shading
      img.rect(8 * S, 5 * S, 1, 8 * S, baseD)
      for (let y = 5 * S; y < 13 * S; y++) img.set(11 * S + S - 1, y, shade(base, 0.82))
      if (rivets) {
        for (const [rx, ry] of [[5, 6], [10, 6], [5, 11], [10, 11]]) img.set(rx * S, ry * S, hex('#d8dce4'))
      } else {
        for (let x = 5 * S; x < 11 * S; x += 2) img.set(x, 10 * S, shade(base, 0.8)) // stitch row
      }
    }
    img.outline()
    return img
  }
  saveLod('item-armor-leather.png', false, torsoIcon(p.leather, hex('#5a3a1c'), null, false))
  saveLod('item-armor-guard.png', false, torsoIcon(hex('#9aa0ac'), hex('#666c7a'), hex('#7d3841'), true))

  const runeIcon = (glow, glowHi, halo) => (S) => {
    const img = new Img(16 * S, 16 * S)
    const stone = hex('#5a5e68')
    img.rect(2 * S, 2 * S, 12 * S, 12 * S, stone)
    img.rect(2 * S, 2 * S, 12 * S, S, shade(stone, 1.25))
    img.rect(2 * S, 13 * S, 12 * S, S, shade(stone, 0.7))
    if (S >= 2) {
      img.rect(2 * S, 2 * S, 1, 12 * S, shade(stone, 1.15))
      img.rect(13 * S + S - 1, 2 * S, 1, 12 * S, shade(stone, 0.75))
    }
    for (let y = 4 * S; y <= 11 * S; y++) img.rect(6 * S, y, S, 1, glow)
    img.rect(7 * S, 5 * S, S, S, glow)
    img.rect(8 * S, 6 * S, S, S, glow)
    img.rect(7 * S, 8 * S, S, S, glow)
    img.rect(8 * S, 9 * S, S, S, glow)
    img.set(6 * S, 4 * S, glowHi)
    if (S >= 2) { // glow halo
      for (let y = 4 * S; y <= 11 * S; y += 2) img.set(5 * S, y, halo)
      img.set(9 * S + 1, 6 * S, halo)
    }
    img.outline()
    return img
  }
  saveLod('item-rune-fire.png', false, runeIcon(hex('#ff9a3c'), hex('#ffd28a'), hex('#9a5c28')))
  saveLod('item-rune-ice.png', false, runeIcon(hex('#6ac8ff'), hex('#c8ecff'), hex('#2c5a80')))
  saveLod('item-rune-storm.png', false, runeIcon(hex('#ffb03a'), hex('#ffe6a0'), hex('#a05010')))

  const scrollIcon = (seal, sealD, mark) => (S) => {
    const img = new Img(16 * S, 16 * S)
    img.rect(4 * S, 2 * S, 8 * S, 12 * S, p.cream)
    img.rect(4 * S, 2 * S, 8 * S, S, p.creamD)
    img.rect(4 * S, 13 * S, 8 * S, S, p.creamD)
    img.rect(3 * S, 2 * S, S, 12 * S, p.creamD)
    img.rect(12 * S, 2 * S, S, 12 * S, p.creamD)
    for (let y = 5 * S; y <= 10 * S; y += 2 * S) img.rect(6 * S, y, 4 * S, S >= 2 ? 1 : S, hex('#8a8070'))
    if (S >= 2) { // rolled-end ellipses + spell mark
      img.rect(3 * S, 2 * S, 10 * S, 1, hex('#a89f88'))
      img.rect(3 * S, 14 * S - 1, 10 * S, 1, hex('#a89f88'))
      img.rect(4 * S, 8 * S, 8 * S, 1, seal)
      if (mark) { img.set(7 * S, 4 * S, mark); img.set(8 * S, 4 * S, mark) }
    }
    img.rect(10 * S, 11 * S, S, S, seal)
    img.rect(11 * S, 11 * S, S, S, sealD)
    img.rect(10 * S, 12 * S, S, S, sealD)
    img.outline()
    return img
  }
  saveLod('item-scroll-fire.png', false, scrollIcon(hex('#c03030'), hex('#902020'), hex('#ff9a3c')))
  saveLod('item-scroll-fireball.png', false, scrollIcon(hex('#e86a20'), hex('#a03c10'), hex('#ffd28a')))
  saveLod('item-scroll-return.png', false, scrollIcon(hex('#3a7ad0'), hex('#265090'), hex('#bfe0ff')))

  const ringIcon = (gemD, gemL) => (S) => {
    const img = new Img(16 * S, 16 * S)
    img.ellipse(8 * S, 10 * S, 4 * S, 4 * S, p.goldD)
    img.ellipse(8 * S, 10 * S, 3 * S, 3 * S, p.gold)
    img.ellipse(8 * S, 10 * S, 1.6 * S, 1.6 * S, [0, 0, 0, 0])
    if (S >= 2) { // band shading (light top-left, dark bottom-right)
      for (let a = 0; a < 24; a++) {
        const ang = (a / 24) * Math.PI * 2
        const x = 8 * S + Math.round(Math.cos(ang) * 2.4 * S)
        const y = 10 * S + Math.round(Math.sin(ang) * 2.4 * S)
        img.set(x, y, ang > Math.PI * 0.75 && ang < Math.PI * 1.75 ? shade(p.gold, 1.25) : shade(p.gold, 0.85))
      }
    }
    // faceted gem
    img.rect(7 * S, 3 * S, 3 * S, 3 * S, gemD)
    img.set(7 * S, 3 * S, gemL)
    img.set(8 * S, 4 * S, mix(gemD, gemL, 0.5))
    if (S >= 2) {
      img.set(7 * S + 1, 3 * S, gemL)
      img.set(7 * S, 3 * S + 1, mix(gemD, gemL, 0.7))
      img.set(9 * S + S - 1, 5 * S + S - 1, shade(gemD, 0.6))
      img.set(6 * S + 1, 2 * S + 1, [255, 255, 255, 255]) // sparkle
      img.rect(7 * S, 6 * S, 3 * S, 1, p.goldD) // gem setting
    }
    img.outline()
    return img
  }
  saveLod('item-ring-str.png', false, ringIcon(hex('#902020'), hex('#ff5a5a')))
  saveLod('item-ring-dex.png', false, ringIcon(hex('#1e7a2a'), hex('#5ad46a')))

  saveLod('item-amulet-mana.png', false, (S) => {
    const img = new Img(16 * S, 16 * S)
    // chain: individual links at S2
    for (let i = 0; i <= 6; i++) {
      const y = (6 - i * 0.7) * S
      if (S >= 2) {
        img.set((2 + i) * S, y, p.steelD)
        img.set((2 + i) * S + 1, y + 1, shade(p.steelD, 1.3))
        img.set((13 - i) * S, y, p.steelD)
        img.set((13 - i) * S - 1, y + 1, shade(p.steelD, 1.3))
      } else {
        img.set((2 + i) * S, y, p.steelD)
        img.set((13 - i) * S, y, p.steelD)
      }
    }
    img.rect(7 * S, 7 * S, S, S, p.gold)
    img.rect(8 * S, 7 * S, S, S, p.goldD)
    const blue = hex('#4a7fd4')
    const blueL = hex('#9dc2ff')
    for (let dy = 0; dy <= 3 * S; dy++) {
      const half = dy <= S ? dy : Math.max(0, 3 * S - dy)
      for (let dx = -half; dx <= half; dx++) {
        img.set(7.5 * S + dx, 8 * S + dy, dx < 0 ? blueL : blue)
      }
    }
    img.set(7 * S, 12 * S, hex('#2f5aa8'))
    if (S >= 2) {
      img.set(7 * S, 9 * S, [255, 255, 255, 255]) // gem glint
      img.set(8 * S + 1, 11 * S, hex('#2f5aa8')) // facet shadow
    }
    img.outline()
    return img
  })

  const flaskIcon = (liquid, liquidD, tall, marker) => (S) => {
    const img = new Img(16 * S, 16 * S)
    const topY = (tall ? 1 : 2) * S
    img.rect(7 * S, topY, 2 * S, 2 * S, p.creamD)
    if (S >= 2) img.rect(7 * S, topY, 2 * S, 1, shade(p.creamD, 1.2)) // cork top
    img.rect(6 * S, topY + 2 * S, 4 * S, 2 * S, hex('#aab4c4'))
    const cy = 10 * S
    const r = (tall ? 4.4 : 4) * S
    img.ellipse(8 * S, cy, r, r, hex('#aab4c4'))
    img.ellipse(8 * S, cy + 0.5 * S, r - S, r - 1.2 * S, liquid)
    img.ellipse(8 * S, cy + 1.4 * S, r - 2 * S, r - 2.2 * S, liquidD)
    img.set(6 * S, cy - 2 * S, hex('#e8f0ff'))
    if (S >= 2) {
      img.set(6 * S + 1, cy - 2 * S + 1, hex('#e8f0ff')) // bigger glass highlight
      for (let x = 6 * S; x <= 10 * S; x++) img.set(x, cy - r + 2.2 * S, shade(liquid, 1.25)) // meniscus
      if (marker) { // liquid swirl / label
        img.set(8 * S, cy + S, shade(liquid, 1.4))
        img.set(9 * S, cy, shade(liquid, 1.3))
      }
    }
    img.outline()
    return img
  }
  saveLod('item-potion-hp.png', false, flaskIcon(hex('#c03030'), hex('#8a1a1a'), false, false))
  saveLod('item-potion-mana.png', false, flaskIcon(hex('#3050c8'), hex('#1e3488'), false, false))
  saveLod('item-elixir-str.png', false, flaskIcon(hex('#8a3ac0'), hex('#5a2088'), true, true))

  saveLod('item-apple.png', false, (S) => {
    const img = new Img(16 * S, 16 * S)
    img.ellipse(8 * S, 9 * S, 4.4 * S, 4.2 * S, hex('#c03030'))
    img.ellipse(6.6 * S, 8 * S, 2 * S, 2.4 * S, hex('#e05a4a'))
    for (let y = 6 * S; y <= 12 * S; y++) img.set(11 * S, y, hex('#8a1a1a'))
    img.rect(8 * S, 3 * S, S, 2 * S, p.woodD)
    img.set(10 * S, 3 * S, hex('#3f8f2f'))
    img.set(11 * S, 4 * S, hex('#2c6428'))
    if (S >= 2) {
      img.set(6 * S, 7 * S, [255, 235, 235, 255]) // specular dot
      img.ellipse(10 * S + 1, 3 * S, 1.4 * S, 0.8 * S, hex('#3f8f2f')) // fuller leaf
      img.set(10 * S, 3 * S + 1, hex('#2c6428')) // leaf vein
      img.ellipse(8 * S, 13 * S + 1, 3 * S, 0.6 * S, hex('#701818')) // bottom shadow
    }
    img.outline()
    return img
  })

  saveLod('item-bread.png', false, (S) => {
    const img = new Img(16 * S, 16 * S)
    img.ellipse(8 * S, 9 * S, 5.6 * S, 3.4 * S, hex('#c89858'))
    img.ellipse(7 * S, 8 * S, 3.4 * S, 2 * S, hex('#e0b878'))
    for (const [sx, sy] of [[5, 8], [8, 7], [11, 8]]) {
      img.set(sx * S, sy * S, hex('#8a6030'))
      img.set(sx * S + S, sy * S + S, hex('#8a6030'))
      if (S >= 2) img.set(sx * S + 1, sy * S, hex('#a87848')) // scoring depth
    }
    img.ellipse(8 * S, 11.6 * S, 5 * S, 1 * S, hex('#8a6030'))
    if (S >= 2) { // flour dust + crust edge
      img.set(6 * S, 7 * S, hex('#f0e0c8'))
      img.set(9 * S, 6 * S + 1, hex('#f0e0c8'))
      for (let x = 3 * S; x <= 13 * S; x++) {
        const y = 9 * S + Math.round(Math.sqrt(Math.max(0, 1 - ((x - 8 * S) / (5.6 * S)) ** 2)) * 3.4 * S)
        img.set(x, y - 1, hex('#a87840'))
      }
    }
    img.outline()
    return img
  })

  saveLod('item-meat.png', false, (S) => {
    const img = new Img(16 * S, 16 * S)
    img.ellipse(6 * S, 9 * S, 3.8 * S, 3.2 * S, hex('#8a4e26'))
    img.ellipse(5.4 * S, 8.4 * S, 2 * S, 1.6 * S, hex('#b06a36'))
    for (let i = 0; i < 4 * S; i++) {
      img.set(10 * S + i, 8 * S - i * 0.5, p.cream)
      img.set(10 * S + i, 9 * S - i * 0.5, p.creamD)
    }
    img.ellipse(14 * S, 5.5 * S, 1.2 * S, 1 * S, p.cream) // bone knob
    if (S >= 2) {
      img.set(14 * S - 1, 5 * S, [255, 255, 255, 255])
      img.set(5 * S, 10 * S + 1, hex('#6a3a1a')) // grill marks
      img.set(6 * S + 1, 10 * S + 1, hex('#6a3a1a'))
      img.set(4 * S, 8 * S, hex('#d08a4a')) // glaze highlight
    }
    img.outline()
    return img
  })

  // ── hunting trophies ──
  saveLod('item-leather.png', false, (S) => {
    const img = new Img(16 * S, 16 * S)
    const tan = hex('#a9793f'), tanD = hex('#7e5628'), tanL = hex('#c79a5a')
    img.rect(2 * S, 3 * S, 12 * S, 10 * S, tan)
    img.rect(2 * S, 3 * S, 12 * S, 2 * S, tanL)
    img.rect(2 * S, 11 * S, 12 * S, 2 * S, tanD)
    for (let i = 0; i < 4; i++) { img.rect((4 + i * 3) * S, 5 * S, S, S, tanD); img.rect((4 + i * 3) * S, 10 * S, S, S, tanD) }
    img.outline()
    return img
  })
  saveLod('item-fell.png', false, (S) => {
    const img = new Img(16 * S, 16 * S)
    const fur = hex('#6a5a4a'), furD = hex('#463a30'), furL = hex('#8a7a68')
    img.ellipse(8 * S, 8 * S, 6 * S, 5 * S, fur)
    for (let i = 0; i < 6; i++) img.rect((3 + i * 2) * S, (5 + (i % 2) * 4) * S, S, 3 * S, i % 2 ? furL : furD)
    img.ellipse(6 * S, 6 * S, 1.6 * S, 1.6 * S, furL)
    img.outline()
    return img
  })
  saveLod('item-monster-horn.png', false, (S) => {
    const img = new Img(16 * S, 16 * S)
    const bone = hex('#d8cba0'), boneD = hex('#a89768'), boneL = hex('#efe6c4')
    const path = [[5, 14, 3], [6, 11, 2.7], [7, 9, 2.3], [8.5, 7, 1.9], [10, 5, 1.5], [11.5, 3, 1]]
    for (const [x, y, r] of path) img.ellipse(x * S, y * S, r * S, r * S, bone)
    for (const [x, y, r] of path) img.ellipse((x - 0.5) * S, y * S, r * 0.5 * S, r * 0.6 * S, boneL)
    for (const [x, y, r] of path) img.rect((x - r) * S, y * S, 2 * r * S, S, boneD)
    img.outline()
    return img
  })

  saveLod('item-map.png', false, (S) => {
    const img = new Img(16 * S, 16 * S)
    img.rect(2 * S, 3 * S, 12 * S, 10 * S, p.cream)
    img.rect(2 * S, 3 * S, 12 * S, S, p.creamD)
    img.rect(2 * S, 12 * S, 12 * S, S, p.creamD)
    img.rect(6 * S, 3 * S, S >= 2 ? 1 : S, 10 * S, p.creamD)
    img.rect(10 * S, 3 * S, S >= 2 ? 1 : S, 10 * S, p.creamD)
    img.set(4 * S, 6 * S, hex('#4a7fd4'))
    img.set(5 * S, 7 * S, hex('#4a7fd4'))
    const red = hex('#c03030')
    img.set(12 * S, 5 * S, red)
    img.set(11 * S, 6 * S, red)
    img.set(12 * S, 6 * S, red)
    img.set(11 * S, 5 * S, red)
    if (S >= 2) { // coastline, mountains, dashed route
      for (let x = 3 * S; x < 9 * S; x++) img.set(x, 9 * S + Math.round(Math.sin(x * 0.5)), hex('#8a9a6a'))
      img.set(7 * S, 5 * S, hex('#6a6a72')); img.set(7 * S + 1, 5 * S - 1, hex('#6a6a72')) // mountain
      for (let i = 0; i < 4; i++) img.set((5 + i * 2) * S, (10 - i) * S, hex('#a05a30')) // route dots
    }
    img.outline()
    return img
  })

  saveLod('item-tablet-dex.png', false, (S) => {
    const img = new Img(16 * S, 16 * S)
    const stone = hex('#5c6068')
    img.rect(3 * S, 2 * S, 10 * S, 13 * S, stone)
    img.rect(4 * S, 1 * S, 8 * S, S, stone)
    img.rect(3 * S, 2 * S, 10 * S, S, shade(stone, 1.25))
    img.rect(3 * S, 14 * S, 10 * S, S, shade(stone, 0.65))
    for (let y = 4 * S; y <= 12 * S; y += 2 * S)
      for (let x = 5 * S; x <= 10 * S; x += 2 * S) img.set(x, y, hex('#2c2e33'))
    img.set(3 * S, 12 * S, hex('#3f8f2f'))
    if (S >= 2) { // chiseled glyph strokes + crack + moss
      for (let y = 4 * S; y <= 12 * S; y += 2 * S) {
        img.set(6 * S + 1, y, hex('#3a3d44'))
        img.set(9 * S, y + 1, hex('#3a3d44'))
      }
      let cx = 11 * S
      for (let cyy = 3 * S; cyy < 8 * S; cyy++) { img.set(cx, cyy, shade(stone, 0.6)); if (cyy % 2) cx -= 1 }
      img.set(4 * S, 13 * S, hex('#2c6428'))
      img.set(3 * S + 1, 12 * S + 1, hex('#4fa838'))
    }
    img.outline()
    return img
  })

  saveLod('item-key-rusty.png', false, (S) => {
    const img = new Img(16 * S, 16 * S)
    const rust = hex('#a06030')
    const rustD = hex('#6e4020')
    img.ellipse(5 * S, 5 * S, 3 * S, 3 * S, rust)
    img.ellipse(5 * S, 5 * S, 1.4 * S, 1.4 * S, [0, 0, 0, 0])
    for (let i = 0; i < 7 * S; i++) img.set(7 * S + i, 7 * S + i * 0.7, i % 2 ? rust : rustD)
    // bit with two teeth
    img.rect(12 * S, 11 * S, 2 * S, S, rust)
    img.rect(12 * S, 12 * S, S, S, rustD)
    img.rect(13.4 * S, 12 * S, S, S, rustD)
    if (S >= 2) { // rust patches + bow highlight
      img.set(4 * S, 3 * S, shade(rust, 1.3))
      img.set(6 * S + 1, 6 * S, hex('#7a3a14'))
      img.set(9 * S, 8 * S + 1, hex('#7a3a14'))
    }
    img.outline()
    return img
  })

  saveLod('item-lockpick.png', false, (S) => {
    const img = new Img(16 * S, 16 * S)
    for (let i = 0; i < 8 * S; i++) img.set(4 * S + i, 11 * S - i, p.steel)
    img.set(12 * S, 3 * S, p.steelD)
    img.set(13 * S, 4 * S, p.steelD)
    if (S >= 2) img.set(12 * S + 1, 3 * S - 1, p.steel) // hook tip
    img.rect(2 * S, 12 * S, 3 * S, 2 * S, p.woodD)
    if (S >= 2) { // tension wrench beside it
      for (let i = 0; i < 6 * S; i++) img.set(3 * S + i, 14 * S - Math.floor(i / 3), p.steelD)
      img.rect(2 * S, 12 * S, 3 * S, 1, shade(p.woodD, 1.3))
    }
    img.outline()
    return img
  })

  saveLod('item-torch.png', false, (S) => {
    const img = new Img(16 * S, 16 * S)
    for (let i = 0; i < 8 * S; i++) {
      img.set(6 * S + i * 0.4, 14 * S - i, p.wood)
      img.set(7 * S + i * 0.4, 14 * S - i, p.woodD)
    }
    img.rect(7 * S, 7 * S, 3 * S, S, p.leather)
    if (S >= 2) img.rect(7 * S, 8 * S, 3 * S, 1, shade(p.leather, 0.7)) // wrap x2
    const fl = [[8, 2], [7, 3], [9, 3], [8, 3], [8, 4], [7, 4], [9, 4], [8, 5]]
    for (const [fx, fy] of fl) img.rect(fx * S, fy * S, S, S, hex('#ff9a3c'))
    img.rect(8 * S, 3 * S, S, S, hex('#ffd28a'))
    img.rect(8 * S, 2 * S, S, S, hex('#fff0c0'))
    if (S >= 2) { // flame licks + embers
      img.set(7 * S - 1, 2 * S + 1, hex('#e86a20'))
      img.set(9 * S + S, 3 * S - 1, hex('#e86a20'))
      img.set(8 * S + 1, 1 * S, hex('#ffd28a'))
    }
    img.outline()
    return img
  })

  // ── crafting materials (P11) ──
  saveLod('item-raw-steel.png', false, (S) => {
    const img = new Img(16 * S, 16 * S)
    const ore = hex('#6a6e78'); const oreD = hex('#454a54'); const oreL = hex('#868c98')
    img.ellipse(8 * S, 9 * S, 5 * S, 4 * S, ore)
    for (let y = 5 * S; y <= 13 * S; y++) for (let x = 3 * S; x <= 13 * S; x++) {
      if (img.get(x, y)[3] > 0 && ((x + y) % 3 === 0)) img.set(x, y, oreD)
    }
    img.set(6 * S, 7 * S, oreL); img.set(9 * S, 8 * S, oreL)
    if (S >= 2) { img.set(5 * S, 6 * S, hex('#a0a6b0')); img.rect(6 * S, 11 * S, 4 * S, 1, oreD) }
    img.outline()
    return img
  })
  saveLod('item-heated-steel.png', false, (S) => {
    const img = new Img(16 * S, 16 * S)
    const hot = hex('#c85a2a'); const hotL = hex('#ffb060'); const hotD = hex('#8a3818')
    img.ellipse(8 * S, 9 * S, 5 * S, 4 * S, hot)
    img.ellipse(8 * S, 9 * S, 3 * S, 2.4 * S, hotL)
    img.ellipse(8 * S, 9 * S, 1.4 * S, 1 * S, hex('#fff0c0'))
    for (let y = 6 * S; y <= 12 * S; y++) for (let x = 4 * S; x <= 12 * S; x++) {
      if (img.get(x, y)[3] > 0 && (x + y) % 4 === 0) img.set(x, y, hotD)
    }
    if (S >= 2) { img.set(6 * S, 6 * S, [255, 240, 200, 255]); img.set(10 * S, 12 * S, hotD) }
    img.outline()
    return img
  })
  saveLod('item-rough-blade.png', false, (S) => {
    const img = new Img(16 * S, 16 * S)
    const dull = hex('#8a8e98'); const dullD = hex('#5a5e68')
    for (let i = 0; i < 10 * S; i++) { img.set(4 * S + i, 12 * S - i, dull); img.set(4 * S + i + 1, 12 * S - i, dullD) }
    img.rect(3 * S, 12 * S, 3 * S, 2 * S, hex('#5a3a1c')) // stub tang
    if (S >= 2) for (let i = 2 * S; i < 9 * S; i += 2) img.set(5 * S + i, 11 * S - i, dullD) // uneven edge
    img.outline()
    return img
  })
  saveLod('item-herb.png', false, (S) => {
    const img = new Img(16 * S, 16 * S)
    const stem = hex('#3f7a2a'); const leaf = hex('#57ad42'); const leafD = hex('#2f7a28')
    for (let y = 6 * S; y <= 14 * S; y++) img.set(8 * S, y, stem)
    for (const [lx, ly, up] of [[6, 8, -1], [10, 9, -1], [7, 11, 1], [9, 6, -1]]) {
      img.ellipse(lx * S, ly * S, 2 * S, 1.2 * S, leaf)
      img.set(lx * S, ly * S, leafD)
    }
    if (S >= 2) img.set(8 * S, 6 * S, hex('#c8c86a')) // tiny flower
    img.outline()
    return img
  })
  saveLod('item-flask.png', false, (S) => {
    const img = new Img(16 * S, 16 * S)
    const glass = hex('#aab4c4'); const glassL = hex('#e8f0ff')
    img.rect(7 * S, 2 * S, 2 * S, 3 * S, glass) // neck
    img.ellipse(8 * S, 10 * S, 4.4 * S, 4.2 * S, glass)
    img.ellipse(8 * S, 10.5 * S, 3 * S, 3 * S, hex('#c8d4e4')) // empty interior
    img.set(6 * S, 8 * S, glassL)
    if (S >= 2) { img.set(6 * S + 1, 8 * S, glassL); img.rect(7 * S, 2 * S, 2 * S, 1, hex('#8a94a4')) }
    img.outline()
    return img
  })
  saveLod('item-stew.png', false, (S) => {
    const img = new Img(16 * S, 16 * S)
    const bowl = hex('#8a5a30'); const bowlD = hex('#5a3a1c'); const stew = hex('#a86838')
    img.ellipse(8 * S, 11 * S, 6 * S, 3 * S, bowl)
    img.ellipse(8 * S, 10 * S, 5 * S, 2.4 * S, stew)
    img.ellipse(8 * S, 9.6 * S, 4 * S, 1.6 * S, hex('#c88848'))
    for (const [cx, cy] of [[6, 9], [9, 10], [10, 9]]) img.set(cx * S, cy * S, hex('#6a4a28')) // chunks
    img.ellipse(8 * S, 12.5 * S, 6 * S, 1 * S, bowlD)
    if (S >= 2) { // steam wisps
      img.set(6 * S, 6 * S, [220, 220, 220, 255]); img.set(10 * S, 5 * S, [220, 220, 220, 255])
    }
    img.outline()
    return img
  })

  saveLod('item-gold.png', false, (S) => {
    const img = new Img(16 * S, 16 * S)
    for (const [cx, cy] of [[5, 11], [10, 11], [7.5, 12.5]]) {
      img.ellipse(cx * S, cy * S, 3 * S, 1.8 * S, p.goldD)
      img.ellipse(cx * S, (cy - 0.6) * S, 2.6 * S, 1.3 * S, p.gold)
    }
    img.ellipse(7.5 * S, 8.5 * S, 3 * S, 1.8 * S, p.goldD)
    img.ellipse(7.5 * S, 8 * S, 2.6 * S, 1.4 * S, p.gold)
    img.set(6 * S, 7 * S, hex('#ffe9a0'))
    if (S >= 2) { // coin rims + face stamp
      img.ellipse(7.5 * S, 8 * S, 1.2 * S, 0.6 * S, shade(p.gold, 0.85))
      img.set(7.5 * S, 8 * S, p.goldD)
      img.set(5 * S, 10 * S, hex('#ffe9a0'))
      img.set(10 * S, 10 * S + 1, hex('#ffe9a0'))
    }
    img.outline()
    return img
  })
}

// ═══ FURNITURE / SMITH / ALCHEMY TILEABLE TEXTURES ══════════════════════════
// Warm oak (and darker walnut) furniture timber: fine VERTICAL grain, a couple
// of plank seams, subtle knots. Factory so the dark-stained variant shares the
// body (like drawCrate). Base is uniform so interior seams tile freely; grain
// uses setWrap so edges wrap seamlessly.
const woodTimber = (base, seam, seed) => (S) => {
  const rnd = mulberry32(seed)
  const W = 64 * S
  const img = new Img(W, W)
  // fill: low-freq cross-plank tone + per-texel fleck
  for (let x = 0; x < W; x++) {
    const band = Math.sin(x * 0.20) * 0.05 + Math.sin(x * 0.07 + 1.3) * 0.04
    for (let y = 0; y < W; y++) {
      let c = shade(base, 1 + band)
      const r = rnd()
      if (r < 0.08) c = shade(c, 0.86)
      else if (r < 0.13) c = shade(c, 1.12)
      img.set(x, y, c)
    }
  }
  // fine vertical grain streaks — more/finer at S2
  for (let s = 0; s < 14 * S; s++) {
    const gx = Math.floor(rnd() * W)
    const gy = Math.floor(rnd() * W)
    const gl = (8 + Math.floor(rnd() * 20)) * S
    const dk = shade(base, rnd() < 0.5 ? 0.8 : 1.15)
    for (let y = gy; y < gy + gl; y++) img.setWrap(gx + (S >= 2 && rnd() < 0.15 ? 1 : 0), y, dk)
  }
  // a couple of vertical plank seams with a lit lip + shadow
  for (const sx of [Math.round(W * 0.36), Math.round(W * 0.72)]) {
    for (let y = 0; y < W; y++) {
      img.setWrap(sx - 1, y, shade(base, 1.18))
      img.setWrap(sx, y, seam)
      img.setWrap(sx + 1, y, shade(base, 0.72))
    }
  }
  // subtle knots
  const knots = 2 + Math.floor(rnd() * 2)
  for (let k = 0; k < knots; k++) {
    const kx = Math.floor(rnd() * W)
    const ky = Math.floor(rnd() * W)
    blobWrap(img, kx, ky, 2 * S, shade(base, 0.62))
    blobWrap(img, kx, ky, 1 * S, shade(base, 0.5))
    if (S >= 2) for (let a = 0; a < 12; a++) { // knot ring
      const ang = (a / 12) * Math.PI * 2
      img.setWrap(kx + Math.round(Math.cos(ang) * 3), ky + Math.round(Math.sin(ang) * 2.4), shade(base, 0.72))
    }
  }
  return img
}
const drawFurnitureWood = woodTimber(hex('#8a5a2c'), hex('#3a2410'), 3101)
const drawWoodDark = woodTimber(hex('#4a3018'), hex('#211408'), 3202)
// natural weathered timber planks (ladders, carts, fences) — a realistic warm
// brown, NOT the reddish brick-looking wall-planks
const drawWoodPlank = woodTimber(hex('#7a5836'), hex('#33230f'), 3303)

// Soft cream quilted bed linen: gentle horizontal weave + faint diamond
// quilting. Diamond pitch divides W so the diagonals tile.
const drawLinen = (S) => {
  const rnd = mulberry32(3303)
  const W = 64 * S
  const img = new Img(W, W)
  const base = hex('#e8e0cc')
  for (let y = 0; y < W; y++)
    for (let x = 0; x < W; x++) {
      let c = base
      const r = rnd()
      if (r < 0.1) c = shade(base, 0.96)
      else if (r < 0.16) c = shade(base, 1.02)
      if (y % 2 === 0) c = shade(c, 0.985) // horizontal weave rows
      if (S >= 2 && x % 2 === 0 && rnd() < 0.3) c = shade(c, 0.99) // warp threads
      img.set(x, y, c)
    }
  const Q = 16 * S // diamond pitch (divides W → tiles)
  const seamLo = shade(base, 0.9), seamHi = shade(base, 1.05)
  const diag = (dir) => {
    for (let k = -W; k < 2 * W; k += Q)
      for (let x = 0; x < W; x++) {
        const y = dir > 0 ? x - k : k - x
        img.setWrap(x, y, seamLo)
        img.setWrap(x, y + 1, seamHi)
      }
  }
  diag(1); diag(-1)
  return img
}

// Dark forged / sooty wrought iron: rivet dots, hammered dents, metallic
// highlights on near-black steel.
const drawIronForge = (S) => {
  const rnd = mulberry32(3404)
  const W = 64 * S
  const img = new Img(W, W)
  const base = hex('#2a2c30')
  for (let y = 0; y < W; y++)
    for (let x = 0; x < W; x++) {
      let c = base
      const r = rnd()
      if (r < 0.12) c = shade(base, 0.8) // soot
      else if (r < 0.18) c = shade(base, 1.25) // glint
      img.set(x, y, c)
    }
  // hammered dents: lit dome + lower-right shadow + top-left glint
  for (let i = 0; i < 10 * S; i++) {
    const x = Math.floor(rnd() * W), y = Math.floor(rnd() * W), r = (2 + Math.floor(rnd() * 2)) * S
    blobWrap(img, x, y, r, shade(base, 1.12))
    blobWrap(img, x + 1, y + 1, Math.max(1, r - S), shade(base, 0.82))
    img.setWrap(x - 1, y - 1, shade(base, 1.4))
  }
  grain(img, rnd, 0.1)
  // rivet dots
  for (let i = 0; i < 6 * S; i++) {
    const x = Math.floor(rnd() * W), y = Math.floor(rnd() * W)
    blobWrap(img, x, y, S, shade(base, 0.6))
    img.setWrap(x, y, shade(base, 1.5))
    if (S >= 2) img.setWrap(x + 1, y + 1, shade(base, 0.55))
  }
  return img
}

// Rich deep-red woven cloth / tapestry: twill weave + faint slub threads and a
// thin gold pinstripe grid (32*S pitch → tiles).
const drawClothRed = (S) => {
  const rnd = mulberry32(3505)
  const W = 64 * S
  const img = new Img(W, W)
  const base = hex('#7a2420')
  for (let y = 0; y < W; y++)
    for (let x = 0; x < W; x++) {
      let c = base
      const r = rnd()
      if (r < 0.14) c = shade(base, 0.82)
      else if (r < 0.22) c = shade(base, 1.14)
      if ((x + y) % 4 < 2) c = shade(c, 0.94) // diagonal twill
      if ((x - y + W) % 4 < 2) c = shade(c, 1.03)
      img.set(x, y, c)
    }
  for (let i = 0; i < 18 * S; i++) { // slub threads
    const x = Math.floor(rnd() * W), y = Math.floor(rnd() * W), l = (4 + Math.floor(rnd() * 8)) * S
    const c = shade(base, rnd() < 0.5 ? 0.78 : 1.18)
    for (let xx = x; xx < x + l; xx++) img.setWrap(xx, y, c)
  }
  const gold = hex('#b89138'), goldD = hex('#7a5e1e'), P = 32 * S
  for (let g = 0; g <= W; g += P)
    for (let i = 0; i < W; i++) {
      img.setWrap(g, i, gold); img.setWrap(g + 1, i, goldD)
      img.setWrap(i, g, gold); img.setWrap(i, g + 1, goldD)
    }
  return img
}

// Sooty orange firebrick: staggered small bricks, scorched darker toward the
// gaps, with occasional hot embers. BW·BH divide W → tiles like wall-stone.
const drawBrickFirebox = (S) => {
  const rnd = mulberry32(3606)
  const W = 64 * S
  const img = new Img(W, W)
  const mortar = hex('#1c1512')
  const bases = ['#8a4a30', '#7e4228', '#94512f', '#753c26'].map(hex)
  img.rect(0, 0, W, W, mortar)
  const BH = 8 * S, BW = 16 * S
  for (let row = 0; row < 8; row++) {
    const off = row % 2 ? BW / 2 : 0
    for (let col = -1; col < 5; col++) {
      const bx = col * BW + off
      const base = bases[Math.floor(rnd() * bases.length)]
      for (let y = row * BH; y < row * BH + BH - 1; y++)
        for (let x = bx; x < bx + BW - 1; x++) {
          let c = base
          const r = rnd()
          if (r < 0.12) c = shade(base, 0.82)
          else if (r < 0.18) c = shade(base, 1.14)
          const edge = Math.min(x - bx, bx + BW - 2 - x, y - row * BH, row * BH + BH - 2 - y)
          if (edge <= 0) c = shade(c, 0.6) // scorched toward the gaps
          else if (edge <= S) c = shade(c, 0.78)
          img.setWrap(x, y, c)
        }
      if (rnd() < 0.35) { // hot ember fleck
        const gx = bx + Math.floor(BW * 0.3) + Math.floor(rnd() * BW * 0.4)
        const gy = row * BH + 2 * S + Math.floor(rnd() * (BH - 4 * S))
        img.setWrap(gx, gy, hex('#c8702e'))
        if (S >= 2) img.setWrap(gx + 1, gy, hex('#b8621f'))
      }
    }
  }
  return img
}

// ── Gothic-2 prop-library tiling textures (statues, graves, sacks, baskets,
//    straw, wax, ore, ceramic, parchment) — all seamless via setWrap ──

// Pale weathered marble/granite for statues: light grey with faint mottling
// and a few soft vein streaks meandering across the tile.
const drawStoneStatue = (S) => {
  const rnd = mulberry32(3101)
  const W = 64 * S
  const img = new Img(W, W)
  const base = hex('#b8b4ac')
  img.rect(0, 0, W, W, base)
  // faint mottling clumps (very low contrast)
  for (let i = 0; i < 22 * S; i++) clump(img, rnd, Math.floor(rnd() * W), Math.floor(rnd() * W), (3 + Math.floor(rnd() * 4)) * S, shade(base, rnd() < 0.5 ? 0.94 : 1.05))
  grain(img, rnd, 0.14)
  // subtle vein streaks — pale desaturated grey-blue lines
  const vein = hex('#a6a29a')
  for (let v = 0; v < 3 * S; v++) {
    let cx = Math.floor(rnd() * W), cy = Math.floor(rnd() * W)
    const len = 18 + Math.floor(rnd() * 24)
    const dir = rnd() < 0.5 ? 1 : -1
    for (let s = 0; s < len; s++) {
      img.setWrap(cx, cy, vein)
      if (S >= 2 && rnd() < 0.3) img.setWrap(cx, cy + 1, shade(vein, 1.04))
      cx += rnd() < 0.7 ? dir : 0
      cy += rnd() < 0.4 ? 1 : 0
    }
  }
  return img
}

// Darker weathered gravestone: grey-tan stone with green moss flecks and fine
// dark cracks.
const drawStoneGrave = (S) => {
  const rnd = mulberry32(3202)
  const W = 64 * S
  const img = new Img(W, W)
  const base = hex('#8a8880')
  img.rect(0, 0, W, W, base)
  for (let i = 0; i < 24 * S; i++) clump(img, rnd, Math.floor(rnd() * W), Math.floor(rnd() * W), (3 + Math.floor(rnd() * 4)) * S, shade(base, rnd() < 0.5 ? 0.86 : 1.08))
  grain(img, rnd, 0.2)
  cracks(img, rnd, 6 * S, hex('#4a4842'))
  // moss flecks gathered in a few damp patches
  const moss = ['#5a6a48', '#4a5a3a', '#647454'].map(hex)
  for (let m = 0; m < 6 * S; m++) clump(img, rnd, Math.floor(rnd() * W), Math.floor(rnd() * W), (2 + Math.floor(rnd() * 3)) * S, moss[Math.floor(rnd() * moss.length)])
  for (let i = 0; i < W * W * 0.03; i++) img.setWrap(Math.floor(rnd() * W), Math.floor(rnd() * W), hex('#5a6a48'))
  return img
}

// Coarse tan burlap/hessian: a horizontal + vertical thread grid with slightly
// lumpy, uneven threads.
const drawSackBurlap = (S) => {
  const rnd = mulberry32(3303)
  const W = 64 * S
  const img = new Img(W, W)
  const base = hex('#b09258')
  img.rect(0, 0, W, W, base)
  const th = Math.max(1, 2 * S) // thread pitch
  for (let y = 0; y < W; y++)
    for (let x = 0; x < W; x++) {
      const overH = Math.floor(y / th) % 2 === 0 // horizontal thread on top
      const inH = y % th < th / 2
      const inV = x % th < th / 2
      let c = base
      // weave shading: raised threads brighter, valleys darker
      if (overH) c = inH ? shade(base, 1.12) : shade(base, 0.86)
      else c = inV ? shade(base, 1.08) : shade(base, 0.82)
      if (rnd() < 0.14) c = shade(c, rnd() < 0.5 ? 0.9 : 1.08) // lumpy fibre fleck
      img.set(x, y, c)
    }
  // a few loose darker fibres for coarseness
  for (let i = 0; i < 10 * S; i++) {
    const y = Math.floor(rnd() * W), x = Math.floor(rnd() * W), l = (3 + Math.floor(rnd() * 5)) * S
    for (let xx = x; xx < x + l; xx++) img.setWrap(xx, y, shade(base, 0.72))
  }
  return img
}

// Woven wicker basket: warm tan diagonal over/under weave of round strands.
const drawBasketWicker = (S) => {
  const rnd = mulberry32(3404)
  const W = 64 * S
  const img = new Img(W, W)
  const base = hex('#a5763a')
  img.rect(0, 0, W, W, shade(base, 0.5)) // dark gaps between strands
  const cell = 8 * S
  for (let y = 0; y < W; y++)
    for (let x = 0; x < W; x++) {
      const cx = ((x % cell) + cell) % cell
      const cy = ((y % cell) + cell) % cell
      // which strand is on top alternates per cell like a checkerboard
      const overVert = (Math.floor(x / cell) + Math.floor(y / cell)) % 2 === 0
      let c = null
      if (overVert) {
        if (cx > 1 * S && cx < 7 * S) { // vertical strand rounded across x
          const t = Math.abs(cx - 4 * S) / (3 * S)
          c = shade(base, 1.15 - t * 0.5)
        }
      } else {
        if (cy > 1 * S && cy < 7 * S) { // horizontal strand rounded across y
          const t = Math.abs(cy - 4 * S) / (3 * S)
          c = shade(base, 1.15 - t * 0.5)
        }
      }
      if (c) {
        if (rnd() < 0.1) c = shade(c, rnd() < 0.5 ? 0.9 : 1.08)
        img.set(x, y, c)
      }
    }
  return img
}

// Dry straw/hay: many thin overlapping yellow-gold strands, a few darker ones.
const drawStrawHay = (S) => {
  const rnd = mulberry32(3505)
  const W = 64 * S
  const img = new Img(W, W)
  const base = hex('#c8a848')
  img.rect(0, 0, W, W, shade(base, 0.72))
  const cols = ['#c8a848', '#d8bc60', '#b89438', '#e0cc78', '#a07c2c'].map(hex)
  for (let i = 0; i < 150 * S; i++) {
    const c = cols[Math.floor(rnd() * cols.length)]
    let x = Math.floor(rnd() * W), y = Math.floor(rnd() * W)
    const len = (6 + Math.floor(rnd() * 12)) * S
    const slope = (rnd() - 0.5) * 0.5 // near-horizontal, mild lean
    const dark = rnd() < 0.18
    for (let s = 0; s < len; s++) {
      img.setWrap(x, y, dark ? shade(c, 0.6) : c)
      if (S >= 2 && rnd() < 0.4) img.setWrap(x, y + 1, shade(c, 0.85)) // strand shadow
      x += 1
      y += Math.abs(slope * s) % 1 < Math.abs(slope) ? Math.sign(slope) : 0
    }
  }
  return img
}

// Cream candle wax: warm off-white with soft vertical drip streaks.
const drawCandleWax = (S) => {
  const rnd = mulberry32(3606)
  const W = 64 * S
  const img = new Img(W, W)
  const base = hex('#e8dcc0')
  for (let y = 0; y < W; y++)
    for (let x = 0; x < W; x++) {
      let c = base
      if (rnd() < 0.1) c = shade(base, 0.97)
      else if (rnd() < 0.16) c = shade(base, 1.02)
      img.set(x, y, c)
    }
  // vertical drip streaks — soft columns brighter on one edge, shadow on other
  for (let i = 0; i < 12 * S; i++) {
    const x = Math.floor(rnd() * W)
    const wdt = (1 + Math.floor(rnd() * 2)) * S
    const bright = rnd() < 0.5
    for (let y = 0; y < W; y++) {
      for (let d = 0; d < wdt; d++) img.setWrap(x + d, y, shade(base, bright ? 1.06 : 0.92))
      img.setWrap(x - 1, y, shade(base, bright ? 0.9 : 1.04)) // opposite-edge accent
    }
  }
  // a few rounded drip blobs near random heights
  for (let i = 0; i < 6 * S; i++) {
    const x = Math.floor(rnd() * W), y = Math.floor(rnd() * W)
    blobWrap(img, x, y, 1 * S, shade(base, 1.08))
    if (S >= 2) blobWrap(img, x, y + 1, 1 * S, shade(base, 0.9))
  }
  return img
}

// Ore heap: dark rock with scattered metallic brass/copper glints and a few
// pale quartz bits.
const drawOreHeap = (S) => {
  const rnd = mulberry32(3707)
  const W = 64 * S
  const img = new Img(W, W)
  const bases = ['#3a3630', '#332f2a', '#423d36', '#2c2924'].map(hex)
  img.rect(0, 0, W, W, bases[0])
  for (let i = 0; i < 30 * S; i++) clump(img, rnd, Math.floor(rnd() * W), Math.floor(rnd() * W), (3 + Math.floor(rnd() * 4)) * S, bases[Math.floor(rnd() * bases.length)])
  grain(img, rnd, 0.24)
  cracks(img, rnd, 5 * S, hex('#1e1b17'))
  // brass/copper ore specks with a bright glint pixel
  const brass = hex('#b08a3a'), copper = hex('#a06636')
  for (let i = 0; i < 34 * S; i++) {
    const x = Math.floor(rnd() * W), y = Math.floor(rnd() * W)
    const c = rnd() < 0.5 ? brass : copper
    img.setWrap(x, y, c)
    if (rnd() < 0.5) img.setWrap(x + 1, y, shade(c, 0.8))
    if (S >= 2 && rnd() < 0.5) img.setWrap(x, y - 1, shade(c, 1.35)) // glint
  }
  // pale quartz bits
  for (let i = 0; i < 8 * S; i++) {
    const x = Math.floor(rnd() * W), y = Math.floor(rnd() * W)
    img.setWrap(x, y, hex('#cfc8bc'))
    if (rnd() < 0.6) img.setWrap(x + 1, y, hex('#b0a89c'))
  }
  return img
}

// Glazed reddish-brown ceramic/terracotta: warm base with a horizontal sheen
// highlight band and a darker ring toward the bottom.
const drawCeramicJug = (S) => {
  const rnd = mulberry32(3808)
  const W = 64 * S
  const img = new Img(W, W)
  const base = hex('#a05a3a')
  for (let y = 0; y < W; y++)
    for (let x = 0; x < W; x++) {
      // vertical glaze gradient: darker top and bottom, warmer mid
      const t = y / W
      let f = 0.92 + Math.sin(t * Math.PI) * 0.16
      let c = shade(base, f)
      if (rnd() < 0.08) c = shade(c, rnd() < 0.5 ? 0.9 : 1.08) // glaze mottle
      img.set(x, y, c)
    }
  // sheen band — a soft bright horizontal highlight (glazed reflection)
  const sy = Math.floor(W * 0.32)
  for (let x = 0; x < W; x++)
    for (let d = -2 * S; d <= 2 * S; d++) {
      const f = 1 + (1 - Math.abs(d) / (2 * S)) * 0.22
      img.setWrap(x, sy + d, shade(img.get(((x % W) + W) % W, ((sy + d) % W + W) % W), f))
    }
  // darker base ring toward the bottom
  const by = Math.floor(W * 0.82)
  for (let x = 0; x < W; x++)
    for (let d = -1 * S; d <= 1 * S; d++) img.setWrap(x, by + d, shade(base, 0.72))
  return img
}

// Aged cream parchment/paper: warm off-cream with faint ruled horizontal lines
// and a couple of brown foxing spots.
const drawParchment = (S) => {
  const rnd = mulberry32(3909)
  const W = 64 * S
  const img = new Img(W, W)
  const base = hex('#ddd0a8')
  for (let y = 0; y < W; y++)
    for (let x = 0; x < W; x++) {
      let c = base
      if (rnd() < 0.08) c = shade(base, 0.96)
      else if (rnd() < 0.14) c = shade(base, 1.03)
      img.set(x, y, c)
    }
  // soft aged mottling clumps
  for (let i = 0; i < 14 * S; i++) clump(img, rnd, Math.floor(rnd() * W), Math.floor(rnd() * W), (3 + Math.floor(rnd() * 4)) * S, shade(base, rnd() < 0.5 ? 0.93 : 1.04))
  // faint horizontal ruled lines
  const lineGap = 8 * S
  for (let y = Math.floor(lineGap / 2); y < W; y += lineGap)
    for (let x = 0; x < W; x++) {
      if (rnd() < 0.85) img.setWrap(x, y, shade(base, 0.9)) // broken, faint
    }
  // foxing spots (brown age stains)
  const fox = hex('#b89860')
  for (let i = 0; i < 2 + Math.floor(rnd() * 2); i++) {
    const x = Math.floor(rnd() * W), y = Math.floor(rnd() * W), r = (2 + Math.floor(rnd() * 2)) * S
    blobWrap(img, x, y, r, shade(fox, 1.05))
    blobWrap(img, x, y, Math.max(1, r - S), fox)
    img.setWrap(x, y, shade(fox, 0.8))
  }
  return img
}

// ─── Run all ────────────────────────────────────────────────────────────────
console.log('Generating Dreamion assets (3 detail levels) → public/images/dream/')
saveLod('wall-stone.png', true, drawWallStone)
saveLod('furniture-wood.png', true, drawFurnitureWood)
saveLod('wood-dark.png', true, drawWoodDark)
saveLod('wood-plank.png', true, drawWoodPlank)
saveLod('linen.png', true, drawLinen)
saveLod('iron-forge.png', true, drawIronForge)
saveLod('cloth-red.png', true, drawClothRed)
saveLod('brick-firebox.png', true, drawBrickFirebox)
saveLod('cave-rock.png', true, drawCaveRock)
saveLod('cave-floor.png', true, drawCaveFloor)
saveLod('ore-vein.png', true, drawOreVein)
saveLod('moss-rock.png', true, drawMossRock)
saveLod('snow-rock.png', true, drawSnowRock)
saveLod('lava.png', true, drawLava)
saveLod('basalt-rock.png', true, drawBasaltRock)
saveLod('magma-floor.png', true, drawMagmaFloor)
saveLod('ice-floor.png', true, drawIceFloor)
saveLod('frozen-sea.png', true, drawFrozenSea)
saveLod('ice-rock.png', true, drawIceRock)
saveLod('stone-statue.png', true, drawStoneStatue)
saveLod('stone-grave.png', true, drawStoneGrave)
saveLod('sack-burlap.png', true, drawSackBurlap)
saveLod('basket-wicker.png', true, drawBasketWicker)
saveLod('straw-hay.png', true, drawStrawHay)
saveLod('candle-wax.png', true, drawCandleWax)
saveLod('ore-heap.png', true, drawOreHeap)
saveLod('ceramic-jug.png', true, drawCeramicJug)
saveLod('parchment.png', true, drawParchment)
saveLod('dead-tree.png', false, drawDeadTree)
saveLod('puddle.png', false, drawPuddle)
saveLod('crystal.png', false, drawCrystal)
saveLod('cave-mushroom.png', false, drawCaveMushroom)
saveLod('cobweb.png', false, drawCobweb)
saveLod('bones.png', false, drawBones)
saveLod('wall-planks.png', true, drawWallPlanks)
saveLod('floor-paving.png', true, drawFloorPaving)
saveLod('floor-grass.png', true, drawFloorGrass)
saveLod('floor-dirt.png', true, drawFloorDirt)
saveLod('floor-wood.png', true, drawFloorWood)
saveLod('water.png', true, drawWater)
saveLod('tent-canvas.png', true, drawTentCanvas)
saveLod('canopy.png', true, drawCanopy)
saveLod('awning.png', true, drawAwning)
saveLod('fachwerk.png', true, drawFachwerk)
saveLod('roof-shingle.png', true, drawRoofShingle)
saveLod('cobble.png', true, drawCobble)
saveLod('crate-a.png', true, drawCrate('a'))
saveLod('crate-b.png', true, drawCrate('b'))
saveLod('door.png', false, drawDoor)
saveLod('fence-wood.png', true, drawFenceWood)
saveLod('fence-metal.png', true, drawFenceMetal)
saveLod('pine.png', false, drawPine)
saveLod('tree-oak.png', false, drawTreeOak)
saveLod('plant-agave.png', false, drawAgave)
saveLod('plant-fern.png', false, drawFern)
saveLod('bush.png', false, drawBush)
saveLod('grass-tuft.png', false, drawGrassTuft)
saveLod('npc.png', false, drawNpc)
// the pool of individual villager variants (idle / walk / back each)
for (let v = 0; v < VILLAGER_VARIANTS; v++) {
  const look = villagerLook(v)
  saveLod(`npc-v${v}.png`, false, (S) => drawVillager(S, look, 'idle'))
  saveLod(`npc-v${v}-walk.png`, false, (S) => drawVillager(S, look, 'walk'))
  saveLod(`npc-v${v}-back.png`, false, (S) => drawVillager(S, look, 'back'))
}
// the town militia look — a padded gambeson with studs + red patches
const MILITIA_LOOK = { ...villagerLook(0), militia: true, beard: true, clothIdx: 4 }
saveLod('npc-militia.png', false, (S) => drawVillager(S, MILITIA_LOOK, 'idle'))
saveLod('npc-militia-walk.png', false, (S) => drawVillager(S, MILITIA_LOOK, 'walk'))
saveLod('npc-militia-back.png', false, (S) => drawVillager(S, MILITIA_LOOK, 'back'))
// a flame tongue for the interwoven-plane campfire (alpha-cutout, no bg)
const drawFire = (S) => {
  const W = 18, H = 26
  const img = new Img(W * S, H * S)
  const P = (x, y, c) => { if (x >= 0 && x < W && y >= 0 && y < H) img.rect(Math.round(x) * S, Math.round(y) * S, S, S, hex(c)) }
  const tongue = (bx, by, height, halfW, jit) => {
    for (let i = 0; i < height; i++) {
      const t = i / (height - 1) // 0 base → 1 tip
      const hw = halfW * (1 - t * 0.85)
      const cx = bx + Math.sin(i * 0.8 + jit) * (0.5 + t * 1.6)
      const y = by - i
      for (let dx = -Math.ceil(hw); dx <= Math.ceil(hw); dx++) {
        const ad = Math.abs(dx)
        if (ad > hw + 0.01) continue
        let c
        if (ad < hw * 0.32 && t < 0.62) c = t < 0.28 ? '#fff4c4' : '#ffe07a' // white-hot / yellow core
        else if (ad < hw * 0.62) c = t < 0.5 ? '#ffbf34' : '#ff991f' // yellow-orange body
        else c = t < 0.72 ? '#ef6f1c' : '#cf4c17' // orange edge, dimmer at the tip
        P(cx + dx, y, c)
      }
    }
  }
  tongue(9, 24, 23, 4.6, 0.0) // tall centre tongue
  tongue(6, 24, 14, 2.7, 1.4) // left tongue
  tongue(12.5, 24, 16, 2.9, 2.3) // right tongue
  // charred logs + embers at the base
  for (let x = 3; x <= 15; x++) { P(x, 25, (x % 3 ? '#3a1e10' : '#7a2c12')); if (x % 4 === 1) P(x, 24, '#c8541c') }
  return img
}

// grilled meat — a browned steak with dark grill marks (stove output)
const drawGrilledMeat = (S) => {
  const img = new Img(16 * S, 16 * S)
  img.ellipse(8 * S, 9 * S, 5 * S, 3.6 * S, hex('#7a3f1e')) // seared slab
  img.ellipse(8 * S, 8.4 * S, 4.2 * S, 2.8 * S, hex('#9a5426'))
  img.ellipse(7.4 * S, 8 * S, 2.2 * S, 1.4 * S, hex('#b56a34')) // juicy centre
  for (const gx of [-3, 0, 3]) for (let i = -2; i <= 2; i++) img.set((8 + gx + i) * S, (9 - i) * S, hex('#3a1c0e')) // diagonal grill marks
  img.outline()
  return img
}
saveLod('fire.png', false, drawFire)
saveLod('item-meat-grilled.png', false, drawGrilledMeat)
// a held sword (blade up), used for the weapon viewmodel + the avatar's hand
const drawSword = (S) => {
  const img = new Img(16 * S, 40 * S)
  const steel = hex('#c8ccd6'), steelL = hex('#eef0f6'), steelD = hex('#8a8e9a')
  const gold = hex('#c8a050'), goldD = hex('#98702a')
  const grip = hex('#5a3a1e'), gripD = hex('#3a2412')
  const R = (x, y, w, h, c) => img.rect(x * S, y * S, w * S, h * S, c)
  R(7, 1, 2, 1, steelL) // tip
  R(6, 2, 4, 24, steel) // blade
  R(6, 2, 1, 24, steelL); R(9, 2, 1, 24, steelD) // edges
  R(7, 2, 1, 23, steelL) // fuller shine
  R(4, 26, 8, 2, gold); R(4, 27, 8, 1, goldD) // crossguard
  R(7, 28, 2, 8, grip); R(7, 28, 1, 8, gripD) // grip
  for (let y = 29; y < 36; y += 2) R(7, y, 2, 1, gripD)
  R(6, 36, 4, 3, gold); R(7, 38, 2, 1, goldD) // pommel
  img.outline([20, 18, 14, 255])
  return img
}
saveLod('weapon-sword.png', false, drawSword)
// first-person viewmodel: the player's right forearm + fist gripping a sword,
// blade angled up-left across the view (animated with a slash in the scene)
const drawFpArmSword = (S) => {
  const img = new Img(48 * S, 48 * S)
  const sleeve = hex('#8a2f2f'), sleeveD = hex('#5f2020'), sleeveL = hex('#a84545')
  const skin = hex('#c88f6a'), skinD = hex('#9c6a4c')
  const steel = hex('#cfd3dd'), steelL = hex('#f0f2f8'), steelD = hex('#868a96')
  const gold = hex('#c8a050'), goldD = hex('#8f6a28')
  const stamp = (x0, y0, x1, y1, r, c) => {
    const dx = x1 - x0, dy = y1 - y0
    const n = Math.max(1, Math.round(Math.max(Math.abs(dx), Math.abs(dy))))
    for (let i = 0; i <= n; i++) {
      const t = i / n, cx = x0 + dx * t, cy = y0 + dy * t
      img.rect(Math.round((cx - r) * S), Math.round((cy - r) * S), Math.max(1, Math.round(2 * r * S)), Math.max(1, Math.round(2 * r * S)), c)
    }
  }
  stamp(48, 49, 31, 35, 6, sleeveD) // forearm sleeve (shadow)
  stamp(47, 48, 31, 34, 4.6, sleeve)
  stamp(46, 46, 32, 34, 1.8, sleeveL) // sleeve highlight
  stamp(33, 37, 30, 33, 3.2, sleeveL) // cuff
  stamp(33, 36, 29, 32, 3.1, skinD) // fist
  stamp(32, 35, 29, 32, 2.1, skin)
  stamp(25, 30, 34, 37, 1.5, goldD) // crossguard
  stamp(25, 29, 33, 36, 1.1, gold)
  stamp(33, 38, 34, 39, 1.6, gold) // pommel
  stamp(30, 33, 12, 10, 2.6, steelD) // blade
  stamp(29, 32, 12, 10, 1.7, steel)
  stamp(28, 31, 13, 11, 0.7, steelL) // shine
  stamp(12, 10, 10, 8, 1.2, steelL) // tip
  img.outline([16, 12, 10, 255])
  return img
}
saveLod('fp-arm-sword.png', false, drawFpArmSword)
saveLod('shard.png', false, drawShard)
saveLod('tent-front.png', false, drawTentFront)
saveLod('mountains.png', true, drawMountains)

// ═══ HANGING-SHOP-SIGN EMBLEMS ══════════════════════════════════════════════
// Painted, carved plaques that fill a shop's hanging sign board. Each is a
// square TILING tile: a weathered painted-plaster/wood ground (radial corner
// vignette, trowel streaks, hairline cracks) inside a beveled carved-wood frame
// with a gold/cream inner border line and corner studs, and a bold,
// high-contrast, richly shaded emblem of the trade filling the centre. Maps
// once onto a board face, so the frame reads as a real carved sign.
const signPlaque = (seed, pal, emblem) => (S) => {
  const rnd = mulberry32(seed)
  const W = 64 * S
  const img = new Img(W, W)
  const cx = 32 * S, cy = 32 * S
  const { ground, groundLo, frame, frameHi, frameLo, accent } = pal
  // ground — weathered painted plaster, darkening into the corners
  for (let y = 0; y < W; y++)
    for (let x = 0; x < W; x++) {
      const dx = (x - cx) / (30 * S), dy = (y - cy) / (30 * S)
      let c = mix(ground, groundLo, Math.min(1, (dx * dx + dy * dy) * 0.5))
      const r = rnd()
      if (r < 0.1) c = shade(c, 0.9)
      else if (r < 0.18) c = shade(c, 1.09)
      img.set(x, y, c)
    }
  // trowel streaks + weathering stains
  for (let i = 0; i < 30 * S; i++) {
    const x = Math.floor(rnd() * W), y = Math.floor(rnd() * W)
    const l = (3 + Math.floor(rnd() * 8)) * S
    const c = shade(ground, rnd() < 0.5 ? 0.85 : 1.12)
    for (let xx = x; xx < x + l; xx++) img.setWrap(xx, y, c)
  }
  // hairline cracks in the plaster
  for (let ci = 0; ci < 5 * S; ci++) {
    let ccx = Math.floor(rnd() * W), ccy = Math.floor(rnd() * W)
    const len = 6 + Math.floor(rnd() * 14)
    for (let s = 0; s < len; s++) {
      img.set(ccx, ccy, shade(ground, 0.72))
      ccx += rnd() < 0.5 ? 1 : 0
      ccy += rnd() < 0.7 ? 1 : 0
    }
  }
  // carved beveled frame — concentric rings, lit from the top-left
  const ring = (inset, thick, top, bot) => {
    for (let t = 0; t < thick; t++) {
      const o = inset + t
      for (let x = o; x < W - o; x++) { img.set(x, o, top); img.set(x, W - 1 - o, bot) }
      for (let y = o; y < W - o; y++) { img.set(o, y, top); img.set(W - 1 - o, y, bot) }
    }
  }
  ring(0, 2 * S, shade(frame, 0.55), shade(frame, 0.45)) // outer dark rim
  ring(2 * S, 3 * S, frameHi, frameLo) // beveled wood frame
  ring(5 * S, S, shade(frame, 0.5), shade(frame, 0.5)) // inset groove (shadow)
  ring(7 * S, S, shade(accent, 1.15), shade(accent, 0.7)) // gold painted border line
  for (const [sx, sy] of [[7, 7], [56, 7], [7, 56], [56, 56]]) img.set(sx * S, sy * S, shade(accent, 1.3)) // corner studs
  // the trade emblem
  emblem(img, S, rnd, cx, cy)
  return img
}

// 1) TRADER — a balance scale over a heap of shiny stamped gold coins.
const emblemTrader = (img, S, rnd, cx, cy) => {
  const gold = hex('#e8b23a'), goldD = hex('#a87818'), goldHi = hex('#ffe9a0'), rim = hex('#7a5410'), stamp = hex('#8a5e12')
  // balance scale (drawn first so coins sit in front / in the pans)
  const by = cy - 13 * S
  img.rect(cx - 11 * S, by, 22 * S, Math.max(1, 1.4 * S), goldD) // beam
  img.set(cx - 11 * S, by, goldHi)
  img.set(cx + 11 * S - S, by, goldHi)
  for (let t = 0; t < 3 * S; t++) img.rect(cx - t, by - 3 * S + t, 2 * t + S, S, gold) // pivot triangle
  img.rect(cx - S, by - 4 * S, 2 * S, S, goldD) // top knob
  for (const s of [-1, 1]) {
    const px = cx + s * 10 * S
    for (let i = 1; i <= 4 * S; i++) img.set(px, by + i, i % 2 ? goldHi : goldD) // chain
    img.ellipse(px, by + 6 * S, 3.6 * S, 1.5 * S, goldD) // pan bowl
    img.ellipse(px, by + 5.4 * S, 3 * S, 1.1 * S, gold)
    img.set(px - S, by + 5 * S, goldHi)
  }
  // a shiny stamped coin
  const coin = (x, y, r, stampFn) => {
    img.ellipse(x, y, r, r, rim)
    img.ellipse(x, y, r - S, r - S, goldD)
    img.ellipse(x, y, r - 1.6 * S, r - 1.6 * S, gold)
    img.ellipse(x - r * 0.32, y - r * 0.34, r * 0.34, r * 0.3, goldHi) // top-left sheen
    for (let a = 0; a < 16; a++) { // milled rim ticks
      const ang = (a / 16) * Math.PI * 2
      img.set(x + Math.cos(ang) * (r - 0.5 * S), y + Math.sin(ang) * (r - 0.5 * S), a % 2 ? goldHi : rim)
    }
    if (stampFn) stampFn(x, y, r)
  }
  const crown = (x, y, r) => { // stamped crown on the hero coin face
    const w = r * 1.15
    const y0 = y + r * 0.4
    img.rect(x - w / 2, y0, w, Math.max(1, 1.4 * S), stamp) // base band
    for (const dx of [-w / 2, -w / 6, w / 6 - S, w / 2 - S]) for (let t = 0; t < 3 * S; t++) img.rect(x + dx, y0 - t - S, S, S, stamp)
    img.set(x, y0 - 3 * S, goldHi) // centre jewel glint
    img.set(x - w / 2 + S, y0 - 3 * S, goldHi)
  }
  coin(cx - 11 * S, cy + 9 * S, 7 * S) // back stack
  coin(cx + 11 * S, cy + 9 * S, 7 * S)
  coin(cx - 6 * S, cy + 14 * S, 6 * S)
  coin(cx + 6 * S, cy + 14 * S, 6 * S)
  coin(cx, cy + 6 * S, 11 * S, crown) // hero coin
  for (let i = 0; i < 3 * S; i++) img.set(cx - 9 * S + Math.floor(rnd() * 18 * S), cy + 3 * S + Math.floor(rnd() * 14 * S), goldHi) // scattered glints
}

// 2) TAVERN — a foaming pewter ale tankard with a handle, drip and bubbles.
const emblemTavern = (img, S, rnd, cx, cy) => {
  const pew = hex('#b9bec8'), pewD = hex('#7f8593'), pewHi = hex('#e6eaf0'), pewDD = hex('#565c6c')
  const foam = hex('#fbf7ee'), foamSh = hex('#d7d1bf')
  const ale = hex('#d68a24'), aleHi = hex('#f0b048')
  const bx = cx - 9 * S, bw = 18 * S, top = cy - 5 * S, bot = cy + 15 * S
  // mug body — vertical cylindrical shading
  for (let y = top; y < bot; y++)
    for (let x = bx; x < bx + bw; x++) {
      const t = (x - bx) / bw
      let c = pew
      if (t < 0.12) c = pewHi
      else if (t < 0.3) c = pew
      else if (t > 0.82) c = pewDD
      else if (t > 0.62) c = pewD
      img.set(x, y, c)
    }
  img.ellipse(cx - S, bot - S, bw / 2, 3 * S, pewD) // rounded base
  img.ellipse(cx - S, bot - S, bw / 2 - 2 * S, 2 * S, pewDD)
  for (const yb of [top + 4 * S, cy + 5 * S, bot - 3 * S]) { // riveted metal bands
    img.rect(bx, yb, bw, Math.max(1, 1.4 * S), pewDD)
    img.rect(bx, yb - S, bw, S, pewHi)
    if (S >= 2) for (let x = bx + S; x < bx + bw; x += 4 * S) img.set(x, yb, [30, 32, 38, 255]) // rivets
  }
  // handle — C-loop on the right
  const hx = bx + bw - S
  img.rect(hx, cy - S, 4 * S, 2 * S, pewD)
  img.rect(hx, cy + 8 * S, 4 * S, 2 * S, pewDD)
  img.rect(hx + 4 * S, cy - S, 2 * S, 11 * S, pew)
  img.set(hx + 4 * S, cy - S, pewHi)
  // ale line just under the foam
  img.rect(bx + S, top, bw - 2 * S, 2 * S, ale)
  img.rect(bx + S, top, 3 * S, 2 * S, aleHi)
  // foam head — overflowing frothy dome
  img.ellipse(cx - S, top - S, 10 * S, 4 * S, foam)
  for (const [ox, oy, r] of [[-8, -1, 3], [-3, -3, 4], [3, -3, 4], [8, -2, 3], [0, -5, 3]]) {
    img.ellipse(cx + ox * S, top + oy * S, r * S, r * 0.85 * S, foam)
    img.ellipse(cx + ox * S, top + (oy + 0.6) * S, r * 0.6 * S, r * 0.4 * S, foamSh) // underside shade
  }
  img.ellipse(cx - 5 * S, top - 3 * S, 2 * S, 1.4 * S, [255, 255, 255, 255]) // foam sheen
  // a foam drip running down the side
  for (let i = 0; i < 5 * S; i++) img.set(bx + 2 * S, top + 4 * S + i, i > 3 * S ? foamSh : foam)
  img.ellipse(bx + 2 * S, top + 9 * S, 1.4 * S, 1.6 * S, foam)
  // rising bubbles above the head
  for (let i = 0; i < 6; i++) img.ellipse(cx + (rnd() - 0.5) * 18 * S, top - (5 + rnd() * 5) * S, S, S, foam)
}

// 3) SMITHY — a glowing anvil with a crossed hammer and flying sparks.
const emblemSmithy = (img, S, rnd, cx, cy) => {
  const iron = hex('#3c4048'), ironD = hex('#24272d'), ironHi = hex('#5a5f69')
  const hot1 = hex('#ffe27a'), hot2 = hex('#ff9a2e'), hot3 = hex('#ff5a1a')
  const wood = hex('#7a4e26'), woodD = hex('#4a2e14')
  const steel = hex('#c8ccd4'), steelD = hex('#868c9a'), steelHi = hex('#eef1f6')
  const ay = cy + 3 * S
  // anvil
  img.rect(cx - 11 * S, ay, 22 * S, 4 * S, iron) // top plate
  for (let i = 0; i < 6 * S; i++) img.rect(cx - 11 * S - i, ay + i * 0.4, S, Math.max(S, (4 - i * 0.5) * S), iron) // horn
  img.rect(cx - 11 * S, ay, 22 * S, S, ironHi) // top-lit edge
  img.rect(cx - 8 * S, ay + 4 * S, 15 * S, 2 * S, ironD) // step
  img.rect(cx - 4 * S, ay + 6 * S, 8 * S, 6 * S, iron) // waist
  img.rect(cx - 4 * S, ay + 6 * S, S, 6 * S, ironHi)
  img.rect(cx - 9 * S, ay + 12 * S, 18 * S, 4 * S, iron) // base
  img.rect(cx - 9 * S, ay + 15 * S, 18 * S, S, ironD)
  img.rect(cx - 9 * S, ay + 12 * S, 18 * S, S, ironHi)
  // glowing hot billet on the face
  img.rect(cx - 6 * S, ay - 2 * S, 11 * S, 2 * S, hot3)
  img.rect(cx - 5 * S, ay - 3 * S, 9 * S, S, hot2)
  img.rect(cx - 4 * S, ay - 4 * S, 6 * S, S, hot1)
  img.set(cx - S, ay - 4 * S, [255, 255, 240, 255])
  // crossed hammer
  const hhx = cx + 7 * S, hhy = cy - 9 * S
  for (let i = 0; i < 15 * S; i++) { // wooden handle down-left
    const x = hhx - i * 0.7, y = hhy + 3 * S + i * 0.7
    img.rect(x - S, y, 2 * S, 2 * S, i > 11 * S ? woodD : wood)
    if (i % 3 === 0) img.set(x, y, shade(wood, 1.2))
  }
  img.rect(hhx - 5 * S, hhy - 3 * S, 10 * S, 6 * S, steelD) // head
  img.rect(hhx - 5 * S, hhy - 3 * S, 10 * S, 2 * S, steel) // top light
  img.rect(hhx - 5 * S, hhy - 3 * S, 2 * S, 6 * S, steelHi) // striking-face shine
  img.rect(hhx + 3 * S, hhy - 3 * S, 2 * S, 6 * S, ironD) // far face shadow
  // sparks flying up off the hot billet
  for (let i = 0; i < 20 * S; i++) {
    const ang = -Math.PI / 2 + (rnd() - 0.5) * 2.2
    const d = (2 + rnd() * 11) * S
    img.set(cx - S + Math.cos(ang) * d, ay - 2 * S + Math.sin(ang) * d, rnd() < 0.5 ? hot1 : hot2)
  }
}

// 4) ARMOURY — a knight's great helm resting on a riveted heraldic shield.
const emblemArmoury = (img, S, rnd, cx, cy) => {
  const steel = hex('#aeb6c4'), steelD = hex('#767e8e'), steelHi = hex('#dde3ec'), steelDD = hex('#4c5364')
  const blue = hex('#3f6f9e'), blueL = hex('#5f8fbe'), blueD = hex('#2b4d70')
  const gold = hex('#e8b23a'), goldD = hex('#a87818')
  const sy = cy - 2 * S, halfTop = 13 * S, H = 26 * S
  // heater shield
  const halfAt = (dy) => {
    const ty = dy / H
    return ty < 0.5 ? halfTop : Math.max(0, halfTop * (1 - (ty - 0.5) / 0.5))
  }
  for (let dy = 0; dy < H; dy++) {
    const half = halfAt(dy)
    const y = sy + dy
    for (let x = cx - half; x <= cx + half; x++) {
      const t = (x - (cx - half)) / (2 * half + 1)
      let c = blue
      if (t < 0.14) c = blueL
      else if (t < 0.3) c = shade(blue, 1.08)
      else if (t > 0.84) c = blueD
      else if (t > 0.66) c = shade(blue, 0.9)
      img.set(x, y, c)
    }
  }
  // heraldic cross device
  img.rect(cx - 2 * S, sy + S, 4 * S, 20 * S, gold)
  img.rect(cx - 2 * S, sy + S, 2 * S, 20 * S, shade(gold, 1.15))
  for (let dy = 0; dy < H; dy++) { // horizontal arm, clipped to the shield taper
    if (dy < 7 * S || dy > 11 * S) continue
    const half = halfAt(dy) - S
    for (let x = cx - half; x <= cx + half; x++) img.set(x, sy + dy, x < cx ? shade(gold, 1.12) : gold)
  }
  // rivet studs marching around the rim
  for (let dy = 1; dy < H - S; dy += 3 * S) {
    const half = halfAt(dy)
    if (half < 2 * S) continue
    img.set(cx - half + S, sy + dy, steelHi)
    img.set(cx - half + S, sy + dy + 1, steelDD)
    img.set(cx + half - S, sy + dy, steelHi)
    img.set(cx + half - S, sy + dy + 1, steelDD)
  }
  // great helm resting on the shield top
  const hy = cy - 13 * S
  img.rect(cx - 7 * S, hy + S, 14 * S, 11 * S, steelD) // body
  img.ellipse(cx, hy + 2 * S, 7 * S, 3 * S, steel) // rounded crown
  img.rect(cx - 7 * S, hy + S, 14 * S, S, steelHi)
  img.rect(cx - 5 * S, hy + 2 * S, 2 * S, 9 * S, steelHi) // vertical highlight
  img.rect(cx + 5 * S, hy + 2 * S, 2 * S, 9 * S, steelDD) // right shadow
  img.rect(cx - 6 * S, hy + 5 * S, 12 * S, 2 * S, [12, 12, 16, 255]) // eye slit
  img.rect(cx - S, hy + S, 2 * S, 10 * S, steelDD) // centre reinforcement rib
  for (let dx = -4; dx <= 4; dx += 2) img.set(cx + dx * S, hy + 9 * S, [20, 20, 26, 255]) // breath holes
  img.set(cx - 4 * S, hy + 3 * S, [255, 255, 255, 255]) // helm glint
}

// 5) ALCHEMIST — a glowing round-bottom potion flask with a cork and bubbles.
const emblemAlchemist = (img, S, rnd, cx, cy) => {
  const glass = hex('#cfe6ea'), glassD = hex('#8fb2b9')
  const liq1 = hex('#3fe0a0'), liq2 = hex('#1fa8c8'), liqHi = hex('#c6ffe6'), liqGlow = hex('#5affc0')
  const cork = hex('#b07838'), corkD = hex('#7a4e20')
  const by = cy + 5 * S, br = 11 * S
  // soft green glow halo bleeding onto the plaster
  for (let yy = by - br - 8 * S; yy <= by + br + 8 * S; yy++)
    for (let xx = cx - br - 8 * S; xx <= cx + br + 8 * S; xx++) {
      const d = Math.hypot(xx - cx, yy - by) / S
      if (d > br / S + 7 || d < br / S - 1) continue
      const f = Math.max(0, 1 - (d - (br / S - 1)) / 8) * 0.5
      const cur = img.get(xx, yy)
      if (f <= 0 || cur[3] === 0) continue
      img.set(xx, yy, mix(cur, liqGlow, f))
    }
  // round bulb
  img.ellipse(cx, by, br, br, glassD)
  img.ellipse(cx, by, br - S, br - S, glass)
  // glowing liquid fill (lower part of the bulb)
  const liqTop = by - br * 0.35
  for (let dy = -br; dy <= br; dy++)
    for (let dx = -br; dx <= br; dx++) {
      if (dx * dx + dy * dy > (br - 1.5 * S) * (br - 1.5 * S)) continue
      const y = by + dy
      if (y < liqTop) continue
      const t = (y - liqTop) / (by + br - liqTop)
      img.set(cx + dx, y, mix(liq1, liq2, Math.min(1, t)))
    }
  for (let x = cx - br + 2 * S; x <= cx + br - 2 * S; x++) if ((x - cx) ** 2 < (br - 1.5 * S) ** 2) img.set(x, liqTop, liqHi) // meniscus
  // bubbles rising through the liquid
  for (let i = 0; i < 7; i++) {
    const bxx = cx + (rnd() - 0.5) * br * 1.2
    const byy = liqTop + rnd() * (br + 3 * S)
    img.ellipse(bxx, byy, (0.6 + rnd()) * S, (0.6 + rnd()) * S, liqHi)
  }
  // glass highlights
  img.ellipse(cx - br * 0.45, by - br * 0.35, 1.6 * S, 3 * S, [240, 255, 255, 255])
  img.set(cx + br * 0.4, by + br * 0.3, liqHi)
  // neck + cork
  const nTop = by - br - 8 * S
  img.rect(cx - 2.5 * S, nTop, 5 * S, 9 * S, glass)
  img.rect(cx - 2.5 * S, nTop, S, 9 * S, [240, 255, 255, 255])
  img.rect(cx + 1.5 * S, nTop, S, 9 * S, glassD)
  img.rect(cx - 3 * S, nTop - 3 * S, 6 * S, 3 * S, cork) // cork
  img.rect(cx - 3 * S, nTop - 3 * S, 6 * S, S, shade(cork, 1.25))
  img.rect(cx - 3 * S, nTop, 6 * S, S, corkD)
  // a couple of bubbles escaping the neck
  for (let i = 0; i < 3; i++) img.ellipse(cx + (rnd() - 0.5) * 4 * S, nTop - (4 + i * 3) * S, S, S, liqGlow)
}

// 6) FINE GOODS — a faceted violet gemstone in a gold setting on a gold ring.
const emblemFinegoods = (img, S, rnd, cx, cy) => {
  const gem = hex('#b048d8'), gemD = hex('#7a2ca0'), gemHi = hex('#e6a8ff'), gemDD = hex('#4e1870'), gemBright = hex('#f6e0ff')
  const gold = hex('#e8b23a'), goldD = hex('#a87818'), goldHi = hex('#ffe9a0')
  // gold ring band (annulus, top-lit)
  const ry = cy + 9 * S, ro = 11 * S, rio = 7 * S
  for (let yy = ry - 9 * S; yy <= ry + 9 * S; yy++)
    for (let xx = cx - ro; xx <= cx + ro; xx++) {
      const ox = (xx - cx) / ro, oy = (yy - ry) / (9 * S)
      const ix = (xx - cx) / rio, iy = (yy - ry) / (5 * S)
      if (ox * ox + oy * oy > 1 || ix * ix + iy * iy < 1) continue
      let c = gold
      if (oy < -0.35) c = goldHi
      else if (oy > 0.45) c = goldD
      else if (ox > 0.5) c = shade(gold, 0.9)
      img.set(xx, yy, c)
    }
  // setting collar under the gem
  img.ellipse(cx, cy + 3 * S, 8 * S, 4 * S, goldD)
  img.ellipse(cx, cy + 2 * S, 6 * S, 3 * S, gold)
  for (const dx of [-6, -2, 2, 6]) img.rect(cx + dx * S, cy - 2 * S, S, 4 * S, goldHi) // prongs
  // faceted brilliant-cut gem
  const gy = cy - 4 * S, gw = 9 * S
  for (let dy = -8 * S; dy <= 9 * S; dy++) {
    const half = dy < 0 ? gw * (1 + dy / (8 * S)) : gw * (1 - dy / (9 * S))
    for (let x = -half; x <= half; x++) {
      const fx = half > 0 ? x / half : 0
      let c
      if (dy < -5 * S) c = x < 0 ? gemBright : gemHi // table / top crown facets
      else if (dy < 0) c = fx < -0.2 ? gemHi : fx > 0.3 ? gemD : gem // crown
      else c = Math.abs(fx) < 0.35 ? gemD : gemDD // pavilion (darker toward the point)
      img.set(cx + x, gy + dy, c)
    }
  }
  // facet edge lines from the girdle to the table corners
  for (let i = 0; i < 8 * S; i++) {
    img.set(cx - i * 0.5, gy - 5 * S + i * 0.6, gemBright)
    img.set(cx + i * 0.5, gy - 5 * S + i * 0.6, shade(gemHi, 0.9))
    img.set(cx - gw * 0.4 + i * (gw * 0.4 / (8 * S)), gy - i * 0.1, gemDD) // girdle line
  }
  img.rect(cx - 3 * S, gy - 8 * S, 6 * S, 2 * S, gemBright) // flat table top
  img.set(cx, gy + 8 * S, gemHi) // culet glint
  // sparkles
  for (const [px, py] of [[-5, -6], [4, -5], [0, -2], [-3, 2]]) img.set(cx + px * S, gy + py * S, [255, 255, 255, 255])
}

saveLod('sign-trader.png', true, signPlaque(6001, { ground: hex('#7a1f22'), groundLo: hex('#40100f'), frame: hex('#4a2f18'), frameHi: hex('#7a5230'), frameLo: hex('#34200e'), accent: hex('#e8b23a') }, emblemTrader))
saveLod('sign-tavern.png', true, signPlaque(6002, { ground: hex('#a6641f'), groundLo: hex('#5e3510'), frame: hex('#4a2f18'), frameHi: hex('#7a5230'), frameLo: hex('#34200e'), accent: hex('#f0dca0') }, emblemTavern))
saveLod('sign-smithy.png', true, signPlaque(6003, { ground: hex('#3d4048'), groundLo: hex('#202227'), frame: hex('#2e2f34'), frameHi: hex('#52545c'), frameLo: hex('#1c1d21'), accent: hex('#c8ccd4') }, emblemSmithy))
saveLod('sign-armoury.png', true, signPlaque(6004, { ground: hex('#2f4a63'), groundLo: hex('#182838'), frame: hex('#2a3644'), frameHi: hex('#4a5f76'), frameLo: hex('#18222c'), accent: hex('#c0cad8') }, emblemArmoury))
saveLod('sign-alchemist.png', true, signPlaque(6005, { ground: hex('#2a2456'), groundLo: hex('#14102e'), frame: hex('#2a2340'), frameHi: hex('#47406a'), frameLo: hex('#16112a'), accent: hex('#7ce8b8') }, emblemAlchemist))
saveLod('sign-finegoods.png', true, signPlaque(6006, { ground: hex('#4a2470'), groundLo: hex('#281044'), frame: hex('#3a2450'), frameHi: hex('#5e3a80'), frameLo: hex('#201038'), accent: hex('#e8b23a') }, emblemFinegoods))

for (let n = 0; n < 14; n++) saveLod(`sign-${n}.png`, false, drawSign(n))
saveLod('lantern.png', false, drawLantern)
saveLod('dummy.png', false, drawDummy)
saveLod('npc-walk.png', false, drawNpcWalk)
saveLod('npc-back.png', false, drawNpcBack)
saveLod('chest.png', false, drawChest('wood'))
saveLod('chest-gold.png', false, drawChest('gold'))
saveLod('wolf.png', false, drawWolf(false))
saveLod('wolf-walk.png', false, drawWolf(true))
saveLod('bird.png', false, drawBird)
saveLod('beast.png', false, drawBeast)
// ── foraging plants (Gothic-2 reinterpret: edible mushrooms, red toadstools,
//    healing herb) — alpha-cutout sprites + one inventory icon ──

// A small cluster of 2-3 edible brown/tan mushrooms of varied height:
// domed caps with a pale highlight and a darker underside rim, cream stalks,
// on a hint of ground.
const drawMushroomBrown = (S) => {
  const img = new Img(16 * S, 18 * S)
  const R = (x, y, w, h, c) => img.rect(x * S, y * S, w * S, h * S, hex(c))
  const E = (cx, cy, rx, ry, c) => img.ellipse(cx * S, cy * S, rx * S, ry * S, hex(c))
  E(8, 16.6, 6, 1.4, '#3a2c1c') // ground shadow
  E(8, 16.2, 4.4, 1, '#4a3a28')
  const shroom = (sx, baseY, h, rx) => {
    R(sx, baseY - h, 1.6, h, '#d8cdb0') // cream stalk
    R(sx, baseY - h, 0.6, h, '#bcb094') // stalk shade side
    const capY = baseY - h
    E(sx + 0.8, capY + 0.2, rx, 1, '#6a4426') // darker underside rim
    E(sx + 0.8, capY - 0.4, rx, rx * 0.82, '#8a5a34') // domed cap
    E(sx + 0.1, capY - 0.9, rx * 0.5, rx * 0.5, '#a8763f') // highlight
  }
  shroom(3.4, 16.4, 4, 2)    // short left (back)
  shroom(10, 16.4, 5.5, 2.5) // medium right (back)
  shroom(6, 16, 8.5, 3.2)    // tall centre (front)
  img.outline([28, 20, 12, 255])
  return img
}

// A red toadstool cluster: bright red caps with a darker edge and white spots,
// cream stalks — one tall, one short.
const drawMushroomRed = (S) => {
  const img = new Img(16 * S, 18 * S)
  const R = (x, y, w, h, c) => img.rect(x * S, y * S, w * S, h * S, hex(c))
  const E = (cx, cy, rx, ry, c) => img.ellipse(cx * S, cy * S, rx * S, ry * S, hex(c))
  E(8, 16.6, 5.4, 1.3, '#3a2c1c') // ground shadow
  E(8, 16.2, 3.8, 0.9, '#4a3a28')
  const shroom = (sx, baseY, h, rx, spots) => {
    R(sx, baseY - h, 1.6, h, '#e0d8c0') // cream stalk
    R(sx, baseY - h, 0.6, h, '#c6bda0') // stalk shade side
    const capY = baseY - h
    E(sx + 0.8, capY + 0.3, rx, 1.1, '#7a1c18') // darker edge / underside
    E(sx + 0.8, capY - 0.4, rx, rx * 0.82, '#b02a24') // bright red cap
    E(sx + 0.1, capY - 0.9, rx * 0.45, rx * 0.45, '#c8433a') // highlight
    for (const [dx, dy] of spots) img.rect((sx + 0.8 + dx) * S, (capY - 0.5 + dy) * S, 1 * S, 1 * S, hex('#f0ece0')) // white spots
  }
  shroom(9.6, 16.4, 5, 2.4, [[0, -0.4], [1.5, 0.4], [-1.4, 0.5]]) // short right
  shroom(5.4, 16, 9, 3.2, [[0, -1.1], [1.9, 0], [-1.9, 0.2], [0.7, 1.1]]) // tall left
  img.outline([30, 14, 10, 255])
  return img
}

// A green leafy healing herb: a low rosette of pointed green leaves with a
// small red berry cluster near the top centre.
const drawHerbPlant = (S) => {
  const img = new Img(16 * S, 18 * S)
  const cx = 8, base = 15
  const leaf = (tx, ty, c) => {
    const steps = 12
    for (let i = 0; i <= steps; i++) {
      const t = i / steps
      const x = cx + (tx - cx) * t
      const y = base + (ty - base) * t
      const w = 1.5 * (1 - t) + 0.3 // wide at the base, pointed tip
      img.ellipse(x * S, y * S, w * S, w * S, hex(c))
    }
  }
  img.ellipse(8 * S, 16.4 * S, 4.4 * S, 1 * S, hex('#3a2c1c')) // ground shadow
  // back leaves (darker), then front leaves (lighter) over them
  leaf(2, 10, '#3d7a3c'); leaf(14, 10, '#3d7a3c')
  leaf(4, 5, '#3d7a3c'); leaf(12, 5, '#3d7a3c')
  leaf(3, 8, '#4f9a4a'); leaf(13, 8, '#4f9a4a')
  leaf(6, 4, '#4f9a4a'); leaf(10, 4, '#4f9a4a')
  // red berry / flower cluster near the top centre
  for (const [bx, by] of [[8, 4], [6.8, 4.8], [9.2, 4.8], [8, 6]]) img.ellipse(bx * S, by * S, 1.2 * S, 1.2 * S, hex('#c83a3a'))
  img.set(7.4 * S, 3.6 * S, hex('#e0655c')) // berry highlight
  img.outline([18, 30, 16, 255])
  return img
}

// Single inventory-icon mushroom: brown domed cap + cream stalk, centred.
const drawItemMushroom = (S) => {
  const img = new Img(16 * S, 16 * S)
  const cap = hex('#8a5a34'), capL = hex('#a8763f'), capD = hex('#6a4426')
  img.rect(6.5 * S, 8 * S, 3 * S, 6 * S, iconPal.cream) // stalk
  img.rect(6.5 * S, 8 * S, 1 * S, 6 * S, iconPal.creamD) // stalk shade side
  img.ellipse(8 * S, 8 * S, 5 * S, 1.7 * S, capD) // underside rim
  img.ellipse(8 * S, 7 * S, 5 * S, 3.4 * S, cap) // domed cap
  img.ellipse(6.4 * S, 5.6 * S, 2 * S, 1.6 * S, capL) // highlight
  if (S >= 2) {
    img.set(10 * S, 6 * S, capL) // speckle
    img.set(9 * S, 11 * S, iconPal.creamD) // stalk grain
  }
  img.outline()
  return img
}

saveLod('mushroom-brown.png', false, drawMushroomBrown)
saveLod('mushroom-red.png', false, drawMushroomRed)
saveLod('herb-plant.png', false, drawHerbPlant)
saveLod('item-mushroom.png', false, drawItemMushroom)

// ═══ MAGICAL PORTAL ASSETS ══════════════════════════════════════════════════

// portal-veil — a transparent SPRITE: a swirling vortex gateway painted in a
// white→cyan→mid-blue luminance ramp so it TINTS cleanly at runtime. A brilliant
// white core, logarithmic spiral energy arms (brightness = f(sin(k·θ + c·log r))),
// faint concentric ripple rings, scattered bright filaments, a soft round alpha
// vignette so the plane reads as a disc of energy, and a brighter "event-horizon"
// alpha rim ring partway out. Radially centred → rotates cleanly about its centre.
const drawPortalVeil = (S) => {
  const B = 96 // large base so the swirl resolves
  const W = B * S
  const img = new Img(W, W)
  const rnd = mulberry32(4242)
  const cx = (W - 1) / 2, cy = (W - 1) / 2
  const maxRR = B / 2
  const cl = (v, a, b) => (v < a ? a : v > b ? b : v)
  const arms = 3, twist = 3.3, coreR = 6, rimPos = 0.8
  // luminance → white/cyan/blue ramp (tints well; brightest = near-white core)
  const ramp = (t) => {
    t = cl(t, 0, 1)
    if (t < 0.5) return mix(hex('#24508c'), hex('#4ac6e6'), t / 0.5)
    if (t < 0.82) return mix(hex('#4ac6e6'), hex('#c2f4fc'), (t - 0.5) / 0.32)
    return mix(hex('#c2f4fc'), hex('#f6ffff'), (t - 0.82) / 0.18)
  }
  for (let y = 0; y < W; y++) {
    for (let x = 0; x < W; x++) {
      const dxs = (x - cx) / S, dys = (y - cy) / S // base-space so it's scale-invariant
      const rr = Math.sqrt(dxs * dxs + dys * dys)
      const rn = rr / maxRR
      if (rn > 1.0) continue
      const theta = Math.atan2(dys, dxs)
      let s01 = Math.sin(arms * theta + twist * Math.log(rr + 1)) * 0.5 + 0.5 // log-spiral field
      s01 = Math.pow(s01, 1.7) // sharpen the arms
      const ring = Math.sin(rr * 0.9) * 0.5 + 0.5 // faint concentric ripples
      const coreGlow = Math.exp(-(rr * rr) / (coreR * coreR))
      const rimBand = Math.exp(-(((rn - rimPos) / 0.05) ** 2)) // event-horizon band
      const radialFall = cl(1 - rn, 0, 1)
      const armBright = s01 * (0.45 + 0.55 * Math.sin(cl(rn, 0, 1) * Math.PI)) // arms peak mid-radius
      let lum = armBright * 0.72 * radialFall + ring * 0.12 * radialFall + coreGlow * 1.35 + rimBand * 0.5 * radialFall
      lum = cl(lum, 0, 1)
      let a = cl(1 - Math.pow(rn, 2.3), 0, 1) // soft round vignette
      a *= 0.32 + 0.68 * lum // gaps between arms read as more transparent energy
      a = Math.max(a, coreGlow) // solid core
      a = Math.max(a, rimBand * 0.7 * cl(1 - Math.pow(rn, 4), 0, 1)) // brighter alpha rim
      a = cl(a, 0, 1)
      if (a <= 0.003) continue
      const col = ramp(lum)
      img.set(x, y, [col[0], col[1], col[2], Math.round(a * 255)])
    }
  }
  // bright filaments / sparks scattered along the arms
  for (let i = 0; i < 260 * S * S; i++) {
    const x = Math.floor(rnd() * W), y = Math.floor(rnd() * W)
    const dxs = (x - cx) / S, dys = (y - cy) / S
    const rr = Math.sqrt(dxs * dxs + dys * dys), rn = rr / maxRR
    if (rn > 0.95 || rr < 4) continue
    const theta = Math.atan2(dys, dxs)
    const s01 = Math.sin(arms * theta + twist * Math.log(rr + 1)) * 0.5 + 0.5
    if (s01 < 0.9 || rnd() < 0.55) continue
    const cur = img.get(x, y)
    if (cur[3] === 0) continue
    img.set(x, y, [238, 255, 255, Math.min(255, cur[3] + 90)])
  }
  return img
}

// portal-arch — a TILING texture: cool dark dressed-stone gate frame (like
// wall-stone but cooler/darker, ~#2c3038), weathered, with carved GLOWING CYAN
// runes etched into the blocks (soft bloom halo + dark carved groove + bright
// glyph core). A few runes per tile; seamless via setWrap.
const drawPortalArch = (S) => {
  const rnd = mulberry32(4343)
  const W = 64 * S
  const img = new Img(W, W)
  const mortar = hex('#0d0f13')
  const bases = ['#2c3038', '#333944', '#262a31', '#31363f'].map(hex)
  img.rect(0, 0, W, W, mortar)
  const BH = 16 * S, BW = 32 * S
  for (let row = 0; row < 4; row++) {
    const off = row % 2 ? BW / 2 : 0
    for (let col = -1; col < 3; col++) {
      const bx = col * BW + off
      const base = bases[Math.floor(rnd() * bases.length)]
      for (let y = row * BH; y < row * BH + BH - 2; y++)
        for (let x = bx; x < bx + BW - 2; x++) {
          let c = base
          const r = rnd()
          if (r < 0.1) c = shade(base, 0.8)
          else if (r < 0.16) c = shade(base, 1.18)
          if (S >= 2) { const f = 1 + 0.08 - ((y - row * BH) / BH) * 0.14; c = shade(c, f) }
          img.setWrap(x, y, c)
        }
      for (let x = bx; x < bx + BW - 2; x++) {
        img.setWrap(x, row * BH, shade(base, 1.32)) // top-lit bevel
        img.setWrap(x, row * BH + BH - 3, shade(base, 0.6)) // shadowed sill
      }
      for (let y = row * BH; y < row * BH + BH - 2; y++) img.setWrap(bx, y, shade(base, 1.16))
      const nCr = S >= 2 ? 2 : rnd() < 0.5 ? 1 : 0 // weathering cracks
      for (let ci = 0; ci < nCr; ci++) {
        let ccx = bx + 4 * S + Math.floor(rnd() * (BW - 10 * S))
        let ccy = row * BH + 3 * S + Math.floor(rnd() * (BH - 8 * S))
        const len = S >= 2 ? 6 + Math.floor(rnd() * 8) : 3 + Math.floor(rnd() * 3)
        for (let s = 0; s < len; s++) {
          img.setWrap(ccx, ccy, shade(base, 0.55))
          ccx += rnd() < 0.5 ? 1 : 0
          ccy += rnd() < 0.7 ? 1 : 0
        }
      }
    }
  }
  grain(img, rnd, 0.1)
  // ── carved glowing cyan runes ──
  const cyan = hex('#4ad0e0'), cyanHi = hex('#cbf6ff'), bloom = hex('#2a86a0'), groove = hex('#0a2028')
  const GLYPHS = [
    [[3, 0, 3, 6], [3, 0, 5, 2], [3, 6, 1, 4]],
    [[1, 0, 1, 6], [1, 0, 4, 0], [1, 3, 4, 3], [4, 0, 4, 3]],
    [[3, 0, 1, 3], [1, 3, 3, 6], [3, 6, 5, 3], [5, 3, 3, 0]],
    [[1, 1, 5, 5], [5, 1, 1, 5], [3, 0, 3, 6]],
    [[2, 0, 2, 6], [2, 0, 5, 3], [2, 3, 5, 0]],
    [[1, 0, 1, 6], [1, 6, 4, 6], [1, 2, 3, 4]]
  ]
  const halo = (px, py, rad, col, frac) => { // seamless soft stamp (wraps)
    const r2 = rad * rad
    for (let dy = -rad; dy <= rad; dy++)
      for (let dx = -rad; dx <= rad; dx++) {
        if (dx * dx + dy * dy > r2) continue
        const X = ((Math.round(px + dx) % W) + W) % W
        const Y = ((Math.round(py + dy) % W) + W) % W
        img.set(X, Y, mix(img.get(X, Y), col, frac))
      }
  }
  const drawRune = (ox, oy, glyph) => {
    const pts = []
    for (const [ax, ay, bx, by] of glyph) {
      const steps = Math.max(Math.abs(bx - ax), Math.abs(by - ay)) * 4 * S + 1
      for (let i = 0; i <= steps; i++) {
        const t = i / steps
        pts.push([ox + (ax + (bx - ax) * t) * S, oy + (ay + (by - ay) * t) * S])
      }
    }
    for (const [px, py] of pts) halo(px, py, Math.round(3.4 * S), bloom, 0.08) // soft bloom
    for (const [px, py] of pts) halo(px, py, Math.max(2, Math.round(1.8 * S)), groove, 0.3) // carved recess
    for (const [px, py] of pts) halo(px, py, Math.max(1, Math.round(1.2 * S)), cyan, 0.6) // inner glow
    for (const [px, py] of pts) { img.setWrap(px, py, cyanHi); if (S >= 2) img.setWrap(px + 1, py, cyan) } // crisp core
  }
  for (let i = 0; i < 4; i++) drawRune(Math.floor(rnd() * W), Math.floor(rnd() * W), GLYPHS[Math.floor(rnd() * GLYPHS.length)])
  return img
}

// portal-rune — a transparent SPRITE (~32×32): one angular glowing cyan glyph
// with a soft transparent glow halo, for keystone / post accents.
const drawPortalRune = (S) => {
  const W = 32 * S
  const img = new Img(W, W)
  const cx = W / 2, cy = W / 2
  const cyan = hex('#4ad0e0'), cyanHi = hex('#d2f8ff'), deep = hex('#2f9fbf')
  const glyph = [[3, 0, 3, 6], [3, 0, 5, 2], [3, 0, 1, 2], [3, 6, 5, 4], [3, 6, 1, 4], [1, 3, 5, 3]]
  const sc = (W * 0.32) / 3
  const segs = glyph.map(([ax, ay, bx, by]) => [cx + (ax - 3) * sc, cy + (ay - 3) * sc, cx + (bx - 3) * sc, cy + (by - 3) * sc])
  const segDist = (px, py, ax, ay, bx, by) => {
    const vx = bx - ax, vy = by - ay, wx = px - ax, wy = py - ay
    const c1 = vx * wx + vy * wy
    if (c1 <= 0) return Math.hypot(px - ax, py - ay)
    const c2 = vx * vx + vy * vy
    if (c2 <= c1) return Math.hypot(px - bx, py - by)
    const t = c1 / c2
    return Math.hypot(px - (ax + t * vx), py - (ay + t * vy))
  }
  const core = 1.1 * S
  for (let y = 0; y < W; y++)
    for (let x = 0; x < W; x++) {
      let d = 1e9
      for (const s of segs) { const dd = segDist(x, y, s[0], s[1], s[2], s[3]); if (dd < d) d = dd }
      if (d <= core) {
        img.set(x, y, [cyanHi[0], cyanHi[1], cyanHi[2], 255])
      } else {
        const g = Math.exp(-(((d - core) / (2.7 * S)) ** 2))
        if (g > 0.02) {
          const t = Math.min(1, (d - core) / (2 * S))
          const col = mix(cyan, deep, t)
          img.set(x, y, [col[0], col[1], col[2], Math.round(g * 235)])
        }
      }
    }
  return img
}

// ═══ EXTRA TILEABLE TEXTURES (batch 2) ══════════════════════════════════════

// Heavy cream sail/canvas cloth: subtle diagonal weave + faint stitched seams.
const drawCanvasTentCloth = (S) => {
  const rnd = mulberry32(4001)
  const W = 64 * S
  const img = new Img(W, W)
  const base = hex('#d8cdb0')
  for (let y = 0; y < W; y++)
    for (let x = 0; x < W; x++) {
      let c = base
      const r = rnd()
      if (r < 0.1) c = shade(base, 0.95)
      else if (r < 0.16) c = shade(base, 1.03)
      if ((x + y) % 3 === 0) c = shade(c, 0.97) // diagonal weave
      if ((x - y + W) % 4 < 1) c = shade(c, 1.02)
      img.set(x, y, c)
    }
  // faint stitched seams (dashed) at 1/3 and 2/3
  const seamLo = shade(base, 0.84), seamHi = shade(base, 1.06)
  for (const sx of [Math.round(W / 3), Math.round((2 * W) / 3)]) {
    for (let y = 0; y < W; y++) {
      if (y % (4 * S) < 2 * S) {
        img.setWrap(sx, y, seamLo)
        img.setWrap(sx + 1, y, seamHi)
      }
    }
  }
  return img
}

// Rich woven wall tapestry: deep blue/burgundy ground + repeating gold diamond
// / fleur motif, with warp-thread fringe feel. Motif pitch divides W → tiles.
const drawTapestry = (S) => {
  const rnd = mulberry32(4002)
  const W = 64 * S
  const img = new Img(W, W)
  const ground = hex('#3a2a54'), burg = hex('#5a2438')
  for (let y = 0; y < W; y++)
    for (let x = 0; x < W; x++) {
      let c = (x + y) % 6 < 3 ? mix(ground, burg, 0.5) : ground
      const r = rnd()
      if (r < 0.12) c = shade(c, 0.84)
      else if (r < 0.2) c = shade(c, 1.16)
      img.set(x, y, c)
    }
  // faint vertical warp threads (fringe feel)
  for (let x = 0; x < W; x += 3 * S)
    for (let y = 0; y < W; y++) if (rnd() < 0.5) img.setWrap(x, y, shade(img.get(x, y), 1.08))
  const gold = hex('#c8a83a'), goldL = hex('#e6cc66'), goldD = hex('#8a6e20')
  const P = 32 * S
  for (let cy = P / 2; cy < W + P; cy += P)
    for (let cx = P / 2; cx < W + P; cx += P) {
      const R = 9 * S
      for (let d = -R; d <= R; d++) { // diamond outline
        const w = R - Math.abs(d)
        img.setWrap(cx + w, cy + d, gold); img.setWrap(cx - w, cy + d, gold)
        img.setWrap(cx + w - 1, cy + d, goldD); img.setWrap(cx - w + 1, cy + d, goldD)
      }
      // fleur centre: little cross + dot
      for (let a = -3 * S; a <= 3 * S; a++) { img.setWrap(cx + a, cy, gold); img.setWrap(cx, cy + a, gold) }
      blobWrap(img, cx, cy, S, goldD)
      img.setWrap(cx, cy, goldL)
    }
  return img
}

// Polished gold / brass plate: soft vertical sheen band + fine scratches.
const drawGoldPlate = (S) => {
  const rnd = mulberry32(4003)
  const W = 64 * S
  const img = new Img(W, W)
  const base = hex('#c8a03a')
  for (let y = 0; y < W; y++)
    for (let x = 0; x < W; x++) {
      const sheen = Math.sin((x / W) * Math.PI * 2) * 0.12 // period W → tiles
      let c = shade(base, 1 + sheen)
      const r = rnd()
      if (r < 0.08) c = shade(c, 0.9)
      else if (r < 0.14) c = shade(c, 1.1)
      img.set(x, y, c)
    }
  // bright vertical sheen highlight band
  const bandX = Math.round(W * 0.3)
  for (let dx = -3 * S; dx <= 3 * S; dx++) {
    const f = 1 + (1 - Math.abs(dx) / (3 * S)) * 0.24
    for (let y = 0; y < W; y++) img.setWrap(bandX + dx, y, shade(base, f))
  }
  // fine scratches
  for (let i = 0; i < 30 * S; i++) {
    const x = Math.floor(rnd() * W), y = Math.floor(rnd() * W), l = (3 + Math.floor(rnd() * 8)) * S
    const c = shade(base, rnd() < 0.5 ? 0.82 : 1.22)
    const horiz = rnd() < 0.7
    for (let s = 0; s < l; s++) img.setWrap(horiz ? x + s : x, horiz ? y : y + s, c)
  }
  return img
}

// Weathered pale bone / ivory: hairline cracks + grey mottling.
const drawBoneWhite = (S) => {
  const rnd = mulberry32(4004)
  const W = 64 * S
  const img = new Img(W, W)
  const base = hex('#ddd2b8')
  for (let y = 0; y < W; y++)
    for (let x = 0; x < W; x++) {
      let c = base
      const r = rnd()
      if (r < 0.1) c = shade(base, 0.96)
      else if (r < 0.16) c = shade(base, 1.03)
      img.set(x, y, c)
    }
  const grey = hex('#8a8578')
  for (let i = 0; i < 16 * S; i++) clump(img, rnd, Math.floor(rnd() * W), Math.floor(rnd() * W), (2 + Math.floor(rnd() * 3)) * S, mix(base, grey, 0.35))
  cracks(img, rnd, 6 * S, shade(base, 0.64))
  return img
}

// Rough dark bark: deep vertical furrows + lit ridges + fine cross checks.
const drawTreeBark = (S) => {
  const rnd = mulberry32(4005)
  const W = 64 * S
  const img = new Img(W, W)
  const base = hex('#5a4028')
  for (let y = 0; y < W; y++)
    for (let x = 0; x < W; x++) {
      const f = Math.sin(x * 0.5) * 0.5 + Math.sin(x * 0.21 + 1.0) * 0.5
      let c = shade(base, 1 + f * 0.22)
      const r = rnd()
      if (r < 0.12) c = shade(c, 0.82)
      else if (r < 0.18) c = shade(c, 1.12)
      img.set(x, y, c)
    }
  // straight vertical furrows (dark) with a lit ridge on one side — tiles cleanly
  for (let i = 0; i < 10 * S; i++) {
    const x = Math.floor(rnd() * W)
    const w = 1 + Math.floor(rnd() * 2) * S
    for (let y = 0; y < W; y++) {
      for (let k = 0; k < w; k++) img.setWrap(x + k, y, shade(base, 0.5))
      img.setWrap(x - 1, y, shade(base, 1.18))
      if (S >= 2 && rnd() < 0.05) img.setWrap(x + Math.floor(rnd() * 3) - 1, y, shade(base, 0.72)) // cross check
    }
  }
  return img
}

// Dense deep-green foliage for canopies + bushes: overlapping leaf clumps.
const drawLeafy = (S) => {
  const rnd = mulberry32(4006)
  const W = 64 * S
  const img = new Img(W, W)
  const dark = hex('#2f5a2c'), lite = hex('#3d7a3c'), deep = hex('#1e401e'), hi = hex('#5a9a4a')
  img.rect(0, 0, W, W, deep)
  const cols = [dark, lite, deep, hi, hex('#357034')]
  for (let i = 0; i < 60 * S; i++) clump(img, rnd, Math.floor(rnd() * W), Math.floor(rnd() * W), (2 + Math.floor(rnd() * 3)) * S, cols[Math.floor(rnd() * cols.length)])
  // leaf highlights with a shadow underneath
  for (let i = 0; i < 40 * S; i++) {
    const x = Math.floor(rnd() * W), y = Math.floor(rnd() * W)
    img.setWrap(x, y, hi)
    img.setWrap(x, y + 1, deep)
  }
  grain(img, rnd, 0.15)
  return img
}

// Golden straw thatch roof: many overlapping downward strands in rows.
const drawThatch = (S) => {
  const rnd = mulberry32(4007)
  const W = 64 * S
  const img = new Img(W, W)
  const base = hex('#b8933a')
  img.rect(0, 0, W, W, shade(base, 0.62))
  const cols = ['#b8933a', '#c8a54a', '#a07c2c', '#d8bc60', '#8a6a24'].map(hex)
  const rowH = 8 * S // divides W → rows tile
  for (let row = -1; row * rowH < W; row++) {
    const ry = row * rowH
    for (let i = 0; i < 40 * S; i++) {
      const c = cols[Math.floor(rnd() * cols.length)]
      const x = Math.floor(rnd() * W)
      const len = rowH + Math.floor(rnd() * rowH)
      const lean = (rnd() - 0.5) * 0.3
      const drk = rnd() < 0.2
      for (let s = 0; s < len; s++) img.setWrap(x + Math.round(lean * s), ry + s, drk ? shade(c, 0.6) : c)
    }
    for (let x = 0; x < W; x++) if (rnd() < 0.6) img.setWrap(x, ry + rowH - 1, shade(base, 0.48)) // overlap shadow
  }
  return img
}

// Ornate red rug: gold border pattern + central diamond motif.
const drawCarpetRed = (S) => {
  const rnd = mulberry32(4008)
  const W = 64 * S
  const img = new Img(W, W)
  const base = hex('#8a2a24')
  for (let y = 0; y < W; y++)
    for (let x = 0; x < W; x++) {
      let c = base
      const r = rnd()
      if (r < 0.12) c = shade(base, 0.86)
      else if (r < 0.2) c = shade(base, 1.12)
      if ((x + y) % 4 < 2) c = shade(c, 0.96) // pile weave
      img.set(x, y, c)
    }
  const gold = hex('#c8a83a'), goldD = hex('#8a6e20'), cream = hex('#e8d8a0')
  const frame = (m, col) => {
    for (let i = 0; i < W; i++) {
      img.setWrap(i, m, col); img.setWrap(i, W - 1 - m, col)
      img.setWrap(m, i, col); img.setWrap(W - 1 - m, i, col)
    }
  }
  const inset = 6 * S
  frame(inset, goldD); frame(inset + 1, gold); frame(inset + 2, gold); frame(inset + 3, goldD)
  for (let i = 0; i < W; i += 6 * S) { // dotted motif along the border
    img.setWrap(i, inset + 1, cream); img.setWrap(i, W - 2 - inset, cream)
    img.setWrap(inset + 1, i, cream); img.setWrap(W - 2 - inset, i, cream)
  }
  const cx = W / 2, cy = W / 2, R = 12 * S
  for (let d = -R; d <= R; d++) { // outer gold diamond outline
    const w = R - Math.abs(d)
    img.setWrap(cx + w, cy + d, gold); img.setWrap(cx - w, cy + d, gold)
    img.setWrap(cx + w - 1, cy + d, goldD); img.setWrap(cx - w + 1, cy + d, goldD)
  }
  const R2 = 5 * S
  for (let d = -R2; d <= R2; d++) { // inner cream diamond
    const w = R2 - Math.abs(d)
    for (let xx = -w; xx <= w; xx++) img.setWrap(cx + xx, cy + d, xx === -w || xx === w ? goldD : cream)
  }
  blobWrap(img, cx, cy, 2 * S, base)
  return img
}

// Glistening roasted meat: darker seared blotches, fat streaks + sheen specks.
const drawRoastMeat = (S) => {
  const rnd = mulberry32(4009)
  const W = 64 * S
  const img = new Img(W, W)
  const base = hex('#8a4a2a'), sear = hex('#4a2412'), hi = hex('#c07a4a')
  for (let y = 0; y < W; y++)
    for (let x = 0; x < W; x++) {
      let c = base
      const r = rnd()
      if (r < 0.14) c = shade(base, 0.82)
      else if (r < 0.22) c = shade(base, 1.14)
      img.set(x, y, c)
    }
  for (let i = 0; i < 22 * S; i++) clump(img, rnd, Math.floor(rnd() * W), Math.floor(rnd() * W), (2 + Math.floor(rnd() * 3)) * S, shade(sear, 1 + (rnd() - 0.5) * 0.3)) // seared blotches
  for (let i = 0; i < 14 * S; i++) { // fat streaks
    const x = Math.floor(rnd() * W), y = Math.floor(rnd() * W), l = (4 + Math.floor(rnd() * 8)) * S
    for (let s = 0; s < l; s++) img.setWrap(x + s, y + (rnd() < 0.3 ? 1 : 0), shade(hi, 0.95))
  }
  for (let i = 0; i < 30 * S; i++) { // glistening sheen
    const x = Math.floor(rnd() * W), y = Math.floor(rnd() * W)
    img.setWrap(x, y, hi)
    if (S >= 2) img.setWrap(x, y + 1, shade(base, 0.7))
  }
  return img
}

// Interlocking dark iron chain links on a dark ground (tiles vertically).
const drawChainIron = (S) => {
  const rnd = mulberry32(4010)
  const W = 64 * S
  const img = new Img(W, W)
  img.rect(0, 0, W, W, hex('#1a1c20'))
  const metal = hex('#3a3d42'), lite = hex('#6a6e76'), dark = hex('#202226')
  const link = (cx, cy, rx, ry) => {
    for (let dy = -ry; dy <= ry; dy++)
      for (let dx = -rx; dx <= rx; dx++) {
        const nr = Math.sqrt((dx / rx) ** 2 + (dy / ry) ** 2)
        if (nr > 1 || nr < 0.5) continue // annulus = ring
        const m = Math.max(rx, ry)
        let c = metal
        if (dx + dy < -m * 0.25) c = lite
        else if (dx + dy > m * 0.25) c = dark
        img.setWrap(cx + dx, cy + dy, c)
      }
  }
  const pitch = 16 * S // 4 links per column → tiles vertically
  for (const colX of [W * 0.25, W * 0.5, W * 0.75]) {
    const phase = colX === W * 0.5 ? pitch / 2 : 0
    for (let cy = 0; cy < W; cy += pitch) {
      const vert = (cy / pitch) % 2 === 0
      link(Math.round(colX), cy + phase, vert ? 5 * S : 10 * S, vert ? 10 * S : 5 * S)
    }
  }
  grain(img, rnd, 0.05)
  return img
}

// Speckled grey granite boulder stone: mineral flecks, rougher than wall-stone.
const drawGraniteGrey = (S) => {
  const rnd = mulberry32(4011)
  const W = 64 * S
  const img = new Img(W, W)
  const base = hex('#7a7870')
  const cols = ['#7a7870', '#6c6a62', '#88857c', '#726f68', '#807d74'].map(hex)
  img.rect(0, 0, W, W, base)
  for (let i = 0; i < 40 * S; i++) clump(img, rnd, Math.floor(rnd() * W), Math.floor(rnd() * W), (2 + Math.floor(rnd() * 4)) * S, cols[Math.floor(rnd() * cols.length)])
  grain(img, rnd, 0.4) // rough
  for (let i = 0; i < 70 * S; i++) { // mineral flecks: light quartz + dark biotite
    const x = Math.floor(rnd() * W), y = Math.floor(rnd() * W), light = rnd() < 0.5
    img.setWrap(x, y, light ? hex('#c8c6bc') : hex('#2e2c28'))
    if (S >= 2 && rnd() < 0.4) img.setWrap(x + 1, y, light ? hex('#a8a69c') : hex('#403e38'))
  }
  return img
}

// Aged parchment map: mottled sheet with faint brown drawn coastlines + grid.
const drawPaperMap = (S) => {
  const rnd = mulberry32(4012)
  const W = 64 * S
  const img = new Img(W, W)
  const base = hex('#d8c69a')
  for (let y = 0; y < W; y++)
    for (let x = 0; x < W; x++) {
      let c = base
      if (rnd() < 0.08) c = shade(base, 0.95)
      else if (rnd() < 0.14) c = shade(base, 1.03)
      img.set(x, y, c)
    }
  for (let i = 0; i < 12 * S; i++) clump(img, rnd, Math.floor(rnd() * W), Math.floor(rnd() * W), (3 + Math.floor(rnd() * 4)) * S, shade(base, rnd() < 0.5 ? 0.93 : 1.04))
  const ink = hex('#7a5a34'), inkL = hex('#9a7a4a')
  // faint drawn coastlines: wandering ink curves that wrap
  for (let i = 0; i < 3; i++) {
    let x = Math.floor(rnd() * W), y = Math.floor(rnd() * W)
    let ang = rnd() * Math.PI * 2
    const steps = 40 + Math.floor(rnd() * 50)
    for (let s = 0; s < steps; s++) {
      img.setWrap(x, y, ink)
      if (rnd() < 0.3) img.setWrap(x, y + 1, inkL)
      ang += (rnd() - 0.5) * 0.9
      x += Math.round(Math.cos(ang)); y += Math.round(Math.sin(ang))
    }
  }
  // faint dashed lat/long grid (16*S pitch divides W)
  const gridC = shade(base, 0.9)
  for (let g = 0; g < W; g += 16 * S)
    for (let t = 0; t < W; t++) {
      if (t % (3 * S) < S) { img.setWrap(g, t, gridC); img.setWrap(t, g, gridC) }
    }
  return img
}

saveLod('canvas-tent.png', true, drawCanvasTentCloth)
saveLod('tapestry.png', true, drawTapestry)
saveLod('gold-plate.png', true, drawGoldPlate)
saveLod('bone-white.png', true, drawBoneWhite)
saveLod('tree-bark.png', true, drawTreeBark)
saveLod('leafy.png', true, drawLeafy)
saveLod('thatch.png', true, drawThatch)
saveLod('carpet-red.png', true, drawCarpetRed)
saveLod('roast-meat.png', true, drawRoastMeat)
saveLod('chain-iron.png', true, drawChainIron)
saveLod('granite-grey.png', true, drawGraniteGrey)
saveLod('paper-map.png', true, drawPaperMap)

saveLod('portal-veil.png', false, drawPortalVeil)
saveLod('portal-arch.png', true, drawPortalArch)
saveLod('portal-rune.png', false, drawPortalRune)

// ─── Ground decals (top-down, alpha-cutout, soft radial falloff) ─────────────
const clamp01 = (t) => (t < 0 ? 0 : t > 1 ? 1 : t)
const smoothstep = (t) => { t = clamp01(t); return t * t * (3 - 2 * t) }
// soft contact shadow: near-black, alpha peaks ~0.85 at centre, gaussian-ish
// fade to 0 by the rim. Slightly oval so it reads as a grounded blob.
const drawShadowBlob = (S) => {
  const W = 64 * S
  const img = new Img(W, W)
  const cx = (W - 1) / 2, cy = (W - 1) / 2
  const rx = W * 0.48, ry = W * 0.42 // slight oval, inset from the edge
  const PEAK = 0.85
  for (let y = 0; y < W; y++)
    for (let x = 0; x < W; x++) {
      const dx = (x - cx) / rx, dy = (y - cy) / ry
      const r = Math.sqrt(dx * dx + dy * dy) // 0 centre → 1 at the oval rim
      if (r >= 1) continue // fully transparent outside → clean corners
      // smoothstep(1-r) gives a rounded gaussian-like dome, zero-slope at rim
      const a = PEAK * smoothstep(1 - r)
      img.set(x, y, [0, 0, 0, Math.round(a * 255)])
    }
  return img
}
// warm firelight pool (ADDITIVE at runtime): bright warm centre #ffd9a0 fading
// through #ff9a40 outward, alpha peaks ~0.9 at centre → 0 at the round rim.
const drawLightPool = (S) => {
  const W = 64 * S
  const img = new Img(W, W)
  const cx = (W - 1) / 2, cy = (W - 1) / 2
  const rad = W * 0.48 // round, inset from the edge for a soft rim
  const inner = hex('#ffd9a0'), outer = hex('#ff9a40')
  const PEAK = 0.9
  for (let y = 0; y < W; y++)
    for (let x = 0; x < W; x++) {
      const dx = (x - cx) / rad, dy = (y - cy) / rad
      const r = Math.sqrt(dx * dx + dy * dy)
      if (r >= 1) continue
      const c = mix(inner, outer, smoothstep(r)) // warm at core → cooler amber
      const a = PEAK * smoothstep(1 - r) // smooth dome to 0 at the rim
      img.set(x, y, [c[0], c[1], c[2], Math.round(a * 255)])
    }
  return img
}
saveLod('shadow-blob.png', false, drawShadowBlob)
saveLod('light-pool.png', false, drawLightPool)

drawItemIcons()
console.log('Done.')
