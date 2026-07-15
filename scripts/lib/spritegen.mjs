/**
 * Shared pixel-art sprite toolkit — the same primitives used by the main
 * `generate-dream-assets.mjs`, factored out so each monster can live in its own
 * standalone file under `scripts/monsters/` (no merge conflicts when several are
 * authored in parallel). Zero dependencies, deterministic.
 *
 * A character sprite is a CUTOUT (transparent background). Each monster exports
 * an idle frame, a walk frame (usually the idle with the legs shifted), and
 * optionally a dedicated back frame — see `scripts/monsters/_TEMPLATE.mjs`.
 * The renderer (`agentSprites.ts`) builds a 2.5D extruded slab from them.
 */
import { deflateSync } from 'node:zlib'
import { writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const OUT_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'public', 'images', 'dream')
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
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length)
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data])
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body))
  return Buffer.concat([len, body, crc])
}
const encodePng = (w, h, rgba) => {
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6
  const raw = Buffer.alloc((w * 4 + 1) * h)
  for (let y = 0; y < h; y++) { raw[y * (w * 4 + 1)] = 0; rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4) }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))
  ])
}

// ─── Seeded RNG ─────────────────────────────────────────────────────────────
export const mulberry32 = (seed) => () => {
  seed |= 0
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

// ─── Colour helpers ─────────────────────────────────────────────────────────
export const hex = (s) => {
  const v = s.replace('#', '')
  return [parseInt(v.slice(0, 2), 16), parseInt(v.slice(2, 4), 16), parseInt(v.slice(4, 6), 16), 255]
}
export const shade = (c, f) => [
  Math.max(0, Math.min(255, Math.round(c[0] * f))),
  Math.max(0, Math.min(255, Math.round(c[1] * f))),
  Math.max(0, Math.min(255, Math.round(c[2] * f))),
  c[3] ?? 255
]
export const mix = (a, b, t) => [
  Math.round(a[0] + (b[0] - a[0]) * t),
  Math.round(a[1] + (b[1] - a[1]) * t),
  Math.round(a[2] + (b[2] - a[2]) * t),
  255
]

// ─── Image ──────────────────────────────────────────────────────────────────
export class Img {
  constructor(w, h, fill = null) {
    this.w = w; this.h = h; this.data = Buffer.alloc(w * h * 4)
    if (fill) this.rect(0, 0, w, h, fill)
  }
  set(x, y, c) {
    x = Math.round(x); y = Math.round(y)
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return
    const i = (y * this.w + x) * 4
    this.data[i] = c[0]; this.data[i + 1] = c[1]; this.data[i + 2] = c[2]; this.data[i + 3] = c[3] ?? 255
  }
  get(x, y) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return [0, 0, 0, 0]
    const i = (y * this.w + x) * 4
    return [this.data[i], this.data[i + 1], this.data[i + 2], this.data[i + 3]]
  }
  rect(x, y, w, h, c) { for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) this.set(xx, yy, c) }
  ellipse(cx, cy, rx, ry, c) {
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++)
      for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
        const dx = (x - cx) / rx, dy = (y - cy) / ry
        if (dx * dx + dy * dy <= 1) this.set(x, y, c)
      }
  }
  /** Filled triangle (handy for ears, spikes, wings, snouts). */
  tri(ax, ay, bx, by, cx, cy, col) {
    const minX = Math.floor(Math.min(ax, bx, cx)), maxX = Math.ceil(Math.max(ax, bx, cx))
    const minY = Math.floor(Math.min(ay, by, cy)), maxY = Math.ceil(Math.max(ay, by, cy))
    const area = (x1, y1, x2, y2, x3, y3) => (x2 - x1) * (y3 - y1) - (x3 - x1) * (y2 - y1)
    for (let y = minY; y <= maxY; y++) for (let x = minX; x <= maxX; x++) {
      const w0 = area(bx, by, cx, cy, x + 0.5, y + 0.5)
      const w1 = area(cx, cy, ax, ay, x + 0.5, y + 0.5)
      const w2 = area(ax, ay, bx, by, x + 0.5, y + 0.5)
      if ((w0 >= 0 && w1 >= 0 && w2 >= 0) || (w0 <= 0 && w1 <= 0 && w2 <= 0)) this.set(x, y, col)
    }
  }
  /** Thick line (limbs, tails, antennae). */
  line(x0, y0, x1, y1, col, thick = 1) {
    const dx = x1 - x0, dy = y1 - y0, n = Math.max(Math.abs(dx), Math.abs(dy)) || 1
    for (let i = 0; i <= n; i++) {
      const x = x0 + (dx * i) / n, y = y0 + (dy * i) / n
      if (thick <= 1) this.set(x, y, col)
      else for (let oy = -((thick / 2) | 0); oy <= (thick / 2) | 0; oy++) for (let ox = -((thick / 2) | 0); ox <= (thick / 2) | 0; ox++) this.set(x + ox, y + oy, col)
    }
  }
  /** 1px contour around all opaque pixels — the signature dark cutout outline. */
  outline(color = [18, 14, 12, 255]) {
    const copy = Buffer.from(this.data)
    const solid = (x, y) => x >= 0 && y >= 0 && x < this.w && y < this.h && copy[(y * this.w + x) * 4 + 3] > 0
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      if (solid(x, y)) continue
      if (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1)) this.set(x, y, color)
    }
  }
  /** Random speckle of `col` over existing opaque pixels (fur/scale texture). */
  speckle(rnd, col, density, x0 = 0, y0 = 0, x1 = this.w, y1 = this.h) {
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++)
      if (this.get(x, y)[3] > 0 && rnd() < density) this.set(x, y, col)
  }
}

// ─── Scale2x (EPX) — the 4x LOD from authored 2x art ────────────────────────
const scale2x = (src) => {
  const out = new Img(src.w * 2, src.h * 2)
  const at = (x, y) => { x = Math.max(0, Math.min(src.w - 1, x)); y = Math.max(0, Math.min(src.h - 1, y)); return src.data.readUInt32LE((y * src.w + x) * 4) }
  const put = (x, y, v) => out.data.writeUInt32LE(v, (y * out.w + x) * 4)
  for (let y = 0; y < src.h; y++) for (let x = 0; x < src.w; x++) {
    const B = at(x, y - 1), D = at(x - 1, y), E = at(x, y), F = at(x + 1, y), H = at(x, y + 1)
    let e0 = E, e1 = E, e2 = E, e3 = E
    if (B !== H && D !== F) { e0 = D === B ? D : E; e1 = B === F ? F : E; e2 = D === H ? D : E; e3 = H === F ? F : E }
    put(x * 2, y * 2, e0); put(x * 2 + 1, y * 2, e1); put(x * 2, y * 2 + 1, e2); put(x * 2 + 1, y * 2 + 1, e3)
  }
  return out
}

/**
 * Write a cutout sprite at all three LODs: `name.png` (S=1), `name.2x.png`
 * (S=2, redraw with more detail), `name.4x.png` (Scale2x of the 2x art).
 * `draw(S)` returns an `Img`. Cutout alpha is preserved exactly (no unifier).
 */
export const saveSprite = (name, draw) => {
  const base = name.replace(/\.png$/, '')
  const s1 = draw(1), s2 = draw(2), s4 = scale2x(s2)
  for (const [suffix, img] of [['', s1], ['.2x', s2], ['.4x', s4]])
    writeFileSync(join(OUT_DIR, `${base}${suffix}.png`), encodePng(img.w, img.h, img.data))
  console.log(`  ${base}.png  ${s1.w}x${s1.h} → ${s2.w}x${s2.h} → ${s4.w}x${s4.h}`)
}
