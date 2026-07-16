/**
 * Shared pixel-art toolkit — the primitives used by `generate-dream-assets.mjs`,
 * `gen-monsters.mjs`, `gen-flags.mjs` and `gen-textures.mjs`, factored out so each
 * asset can live in its own standalone file (no merge conflicts when several are
 * authored in parallel). Zero dependencies, deterministic.
 *
 * Two writers, because the two asset kinds have incompatible finishing rules:
 *   • `saveSprite(name, draw)` — CUTOUT art (monsters, item icons, flags). The
 *     authored alpha/edges must survive untouched, so no finishing pass runs.
 *   • `saveLod(name, wrap, draw, opts)` — world textures. `wrap = true` means a
 *     seamless tile: it gets the `finishTile` unifier and a WRAPPING Scale2x.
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
  /** Toroidal `set` — the ONLY way to draw near the edge of a seamless tile. */
  setWrap(x, y, c) {
    this.set(((Math.round(x) % this.w) + this.w) % this.w, ((Math.round(y) % this.h) + this.h) % this.h, c)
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
/**
 * `wrap` decides how the kernel samples off the edge, and it is NOT cosmetic:
 * CLAMPING duplicates the edge column/row, which breaks the periodicity a
 * seamless tile depends on and leaves a visible seam line where the tile meets
 * its neighbour. Tiling textures MUST pass `wrap = true`; cutout sprites must
 * NOT (wrapping would bleed the far edge into the silhouette).
 */
const scale2x = (src, wrap = false) => {
  const out = new Img(src.w * 2, src.h * 2)
  const at = (x, y) => {
    if (wrap) { x = ((x % src.w) + src.w) % src.w; y = ((y % src.h) + src.h) % src.h }
    else { x = Math.max(0, Math.min(src.w - 1, x)); y = Math.max(0, Math.min(src.h - 1, y)) }
    return src.data.readUInt32LE((y * src.w + x) * 4)
  }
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

/**
 * Cross-texture consistency unifier (P2). A single, SUBTLE, TILE-SAFE finishing
 * pass so tiles authored by different draw passes share consistent depth &
 * contrast. Per-pixel ONLY (no position term) → stays perfectly seamless.
 *   • mild S-curve local contrast (push luma ~10% away from mid, smooth-clamped)
 *   • shadow deepen  (dark pixels ×~0.90 → tactile AO in crevices/mortar)
 *   • highlight lift  (bright pixels ×~1.05 → subtle sheen on raised bits)
 * Hue is preserved (RGB scaled together). Mutates & returns the image.
 */
export const finishTile = (img) => {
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

/**
 * Write a world texture at all three LODs.
 *   `name.png`    — low    (S=1, the authentic chunky reference style)
 *   `name.2x.png` — medium (S=2, REDRAWN with real extra detail)
 *   `name.4x.png` — high   (see below)
 *
 * `wrap = true` marks a SEAMLESS TILE: it gets the `finishTile` unifier (applied
 * before the 4x is derived, so all three LODs inherit identical finishing) and a
 * wrapping Scale2x. Cutout art must pass `wrap = false`.
 *
 * The 4x LOD has two modes:
 *   • DEFAULT — `scale2x(draw(2))`. An EPX upscale of the authored 2x: it
 *     smooths staircase corners but resolves no detail that isn't already in the
 *     2x art. This is what all the legacy textures use.
 *   • `opts.authored4x` — `draw(4)`. A genuinely authored pass: the draw fn is
 *     re-run at S=4 so `if (S >= 4)` branches fire and fine texel-sized detail
 *     lands at 4× the density instead of being interpolated. OPT-IN, because
 *     flipping it globally would silently change the output of every existing
 *     texture. A draw fn should only opt in once it has been checked at S=4.
 */
export const saveLod = (name, wrap, draw, opts = {}) => {
  const base = name.replace(/\.png$/, '')
  const s1 = draw(1)
  const s2 = draw(2)
  if (wrap) { finishTile(s1); finishTile(s2) }
  let s4
  if (opts.authored4x) {
    s4 = draw(4)
    if (wrap) finishTile(s4)
  } else {
    s4 = scale2x(s2, wrap)
  }
  for (const [suffix, img] of [['', s1], ['.2x', s2], ['.4x', s4]])
    writeFileSync(join(OUT_DIR, `${base}${suffix}.png`), encodePng(img.w, img.h, img.data))
  console.log(`  ${base}.png  ${s1.w}x${s1.h} → ${s2.w}x${s2.h} → ${s4.w}x${s4.h}${opts.authored4x ? '  (authored 4x)' : ''}`)
}
