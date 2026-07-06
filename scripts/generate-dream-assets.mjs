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

/** Render at S=1 (low) and S=2 (medium, authored detail); high = Scale2x(S2). */
const saveLod = (name, wrap, draw) => {
  const base = name.replace(/\.png$/, '')
  const s1 = draw(1)
  const s2 = draw(2)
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

const drawFloorDirt = (S) => {
  const rnd = mulberry32(505)
  const W = 64 * S
  const img = new Img(W, W)
  const base = hex('#4a3323')
  for (let y = 0; y < W; y++)
    for (let x = 0; x < W; x++) {
      let c = base
      const r = rnd()
      if (r < 0.2) c = shade(base, 0.82)
      else if (r < 0.34) c = shade(base, 1.14)
      else if (r < 0.38) c = hex('#5c4128')
      img.set(x, y, c)
    }
  for (let i = 0; i < 14 * S; i++) {
    const x = Math.floor(rnd() * W)
    const y = Math.floor(rnd() * W)
    const c = hex('#6b5138')
    img.setWrap(x, y, c)
    img.setWrap(x + 1, y, shade(c, 0.85))
    if (S >= 2) { // pebbles get a highlight + shadow
      img.setWrap(x, y - 1, shade(c, 1.2))
      img.setWrap(x + 1, y + 1, hex('#33231a'))
    }
  }
  for (let i = 0; i < 12 * S; i++) img.setWrap(Math.floor(rnd() * W), Math.floor(rnd() * W), hex('#2e1e12'))
  if (S >= 2) { // small root/twig lines
    for (let i = 0; i < 4; i++) {
      let x = Math.floor(rnd() * W)
      let y = Math.floor(rnd() * W)
      for (let s = 0; s < 8; s++) {
        img.setWrap(x, y, hex('#3a281a'))
        x += 1
        y += rnd() < 0.4 ? 1 : 0
      }
    }
  }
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

// ─── Run all ────────────────────────────────────────────────────────────────
console.log('Generating Dreamion assets (3 detail levels) → public/images/dream/')
saveLod('wall-stone.png', true, drawWallStone)
saveLod('wall-planks.png', true, drawWallPlanks)
saveLod('floor-paving.png', true, drawFloorPaving)
saveLod('floor-grass.png', true, drawFloorGrass)
saveLod('floor-dirt.png', true, drawFloorDirt)
saveLod('floor-wood.png', true, drawFloorWood)
saveLod('water.png', true, drawWater)
saveLod('tent-canvas.png', true, drawTentCanvas)
saveLod('canopy.png', true, drawCanopy)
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
drawItemIcons()
console.log('Done.')
