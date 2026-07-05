/**
 * Dreamion pixel-art asset generator.
 *
 * Generates EVERY texture + billboard sprite of the "3D in 2D" prototype as
 * deterministic, seeded pixel art (style: src/assets/reference/*.png — the
 * Game.exe screenshots: chunky pixels, night palette, hard outlines).
 *
 * Zero dependencies: a minimal PNG encoder (zlib deflate + CRC32) writes
 * RGBA buffers straight to public/images/dream/.
 *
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
  ihdr[8] = 8 // bit depth
  ihdr[9] = 6 // color type RGBA
  const raw = Buffer.alloc((w * 4 + 1) * h)
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0 // filter: none
    rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4)
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0))
  ])
}

// ─── Seeded RNG (deterministic output across runs) ──────────────────────────
const mulberry32 = (seed) => () => {
  seed |= 0
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

// ─── Tiny image class ───────────────────────────────────────────────────────
const hex = (s) => {
  const v = s.replace('#', '')
  return [parseInt(v.slice(0, 2), 16), parseInt(v.slice(2, 4), 16), parseInt(v.slice(4, 6), 16), 255]
}
const shade = (c, f) => [Math.max(0, Math.min(255, Math.round(c[0] * f))), Math.max(0, Math.min(255, Math.round(c[1] * f))), Math.max(0, Math.min(255, Math.round(c[2] * f))), c[3] ?? 255]

class Img {
  constructor(w, h, fill = null) {
    this.w = w
    this.h = h
    this.data = Buffer.alloc(w * h * 4) // transparent by default
    if (fill) this.rect(0, 0, w, h, fill)
  }
  set(x, y, c) {
    x = Math.round(x); y = Math.round(y)
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return
    const i = (y * this.w + x) * 4
    this.data[i] = c[0]; this.data[i + 1] = c[1]; this.data[i + 2] = c[2]; this.data[i + 3] = c[3] ?? 255
  }
  setWrap(x, y, c) {
    this.set(((x % this.w) + this.w) % this.w, ((y % this.h) + this.h) % this.h, c)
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
        const dx = (x - cx) / rx, dy = (y - cy) / ry
        if (dx * dx + dy * dy <= 1) this.set(x, y, c)
      }
  }
  save(name) {
    const png = encodePng(this.w, this.h, this.data)
    writeFileSync(join(OUT_DIR, name), png)
    console.log(`  ${name}  ${this.w}x${this.h}  ${png.length} B`)
  }
}

// ═══ TEXTURES ═══════════════════════════════════════════════════════════════

/** Dark grey stone-block wall (reference: courtyard perimeter). */
const genWallStone = () => {
  const rnd = mulberry32(101)
  const img = new Img(64, 64)
  const mortar = hex('#141519')
  const bases = ['#3d4046', '#45484f', '#34373c', '#4a4d55'].map(hex)
  img.rect(0, 0, 64, 64, mortar)
  const BH = 16
  for (let row = 0; row < 4; row++) {
    const off = row % 2 ? 16 : 0
    for (let col = -1; col < 3; col++) {
      const bx = col * 32 + off
      const base = bases[Math.floor(rnd() * bases.length)]
      // brick body (leave 2px mortar right/bottom)
      for (let y = row * BH; y < row * BH + BH - 2; y++)
        for (let x = bx; x < bx + 30; x++) {
          let c = base
          const r = rnd()
          if (r < 0.10) c = shade(base, 0.82)
          else if (r < 0.16) c = shade(base, 1.16)
          img.setWrap(x, y, c)
        }
      // bevel: light top edge, dark bottom edge of the brick face
      for (let x = bx; x < bx + 30; x++) {
        img.setWrap(x, row * BH, shade(base, 1.28))
        img.setWrap(x, row * BH + BH - 3, shade(base, 0.66))
      }
      for (let y = row * BH; y < row * BH + BH - 2; y++) img.setWrap(bx, y, shade(base, 1.14))
      // a few chips/cracks
      if (rnd() < 0.5) {
        const cx = bx + 4 + Math.floor(rnd() * 22), cy = row * BH + 3 + Math.floor(rnd() * 9)
        img.setWrap(cx, cy, shade(base, 0.6))
        img.setWrap(cx + 1, cy, shade(base, 0.6))
        img.setWrap(cx, cy + 1, shade(base, 0.7))
      }
    }
  }
  img.save('wall-stone.png')
}

/** Maroon horizontal plank wall (reference: red house walls). */
const genWallPlanks = () => {
  const rnd = mulberry32(202)
  const img = new Img(64, 64)
  const seam = hex('#241014')
  const bases = ['#6e3038', '#763640', '#653036', '#7d3a43'].map(hex)
  const PH = 8
  for (let row = 0; row < 8; row++) {
    const base = bases[Math.floor(rnd() * bases.length)]
    for (let y = row * PH; y < row * PH + PH; y++)
      for (let x = 0; x < 64; x++) {
        let c = base
        const r = rnd()
        if (y === row * PH || y === row * PH + PH - 1) c = seam
        else if (y === row * PH + 1) c = shade(base, 1.18) // top light edge
        else if (y === row * PH + PH - 2) c = shade(base, 0.7) // bottom shadow
        else if (r < 0.09) c = shade(base, 0.84) // grain
        else if (r < 0.13) c = shade(base, 1.1)
        img.set(x, y, c)
      }
    // horizontal grain streaks
    for (let s = 0; s < 3; s++) {
      const gy = row * PH + 2 + Math.floor(rnd() * (PH - 4))
      const gx = Math.floor(rnd() * 64), gl = 6 + Math.floor(rnd() * 14)
      for (let x = gx; x < gx + gl; x++) img.setWrap(x, gy, shade(base, 0.8))
    }
    // one butt-joint per plank row
    const jx = Math.floor(rnd() * 64)
    for (let y = row * PH + 1; y < row * PH + PH - 1; y++) img.set(jx, y, seam)
    // knot
    if (rnd() < 0.4) {
      const kx = Math.floor(rnd() * 60) + 2, ky = row * PH + 3 + Math.floor(rnd() * 2)
      img.set(kx, ky, shade(base, 0.55))
      img.set(kx + 1, ky, shade(base, 0.65))
    }
  }
  img.save('wall-planks.png')
}

/** Grey stone paving slabs (reference: plaza floor). */
const genFloorPaving = () => {
  const rnd = mulberry32(303)
  const img = new Img(64, 64)
  const grout = hex('#1f2125')
  const bases = ['#83868c', '#787b81', '#8b8e94', '#6f7278', '#7f8288'].map(hex)
  img.rect(0, 0, 64, 64, grout)
  for (let row = 0; row < 2; row++)
    for (let col = 0; col < 2; col++) {
      const base = bases[Math.floor(rnd() * bases.length)]
      const x0 = col * 32, y0 = row * 32
      for (let y = y0; y < y0 + 29; y++)
        for (let x = x0; x < x0 + 29; x++) {
          let c = base
          const r = rnd()
          if (r < 0.10) c = shade(base, 0.88)
          else if (r < 0.15) c = shade(base, 1.08)
          img.set(x, y, c)
        }
      // bevel
      for (let x = x0; x < x0 + 29; x++) { img.set(x, y0, shade(base, 1.18)); img.set(x, y0 + 28, shade(base, 0.62)) }
      for (let y = y0; y < y0 + 29; y++) { img.set(x0, y, shade(base, 1.12)); img.set(x0 + 28, y, shade(base, 0.68)) }
      // cracks
      if (rnd() < 0.7) {
        let cx = x0 + 4 + Math.floor(rnd() * 20), cy = y0 + 4 + Math.floor(rnd() * 20)
        for (let s = 0; s < 5; s++) {
          img.set(cx, cy, shade(base, 0.55))
          cx += rnd() < 0.5 ? 1 : 0
          cy += rnd() < 0.7 ? 1 : 0
        }
      }
    }
  img.save('floor-paving.png')
}

/** Night grass (reference: dark green with lighter blade clusters). */
const genFloorGrass = () => {
  const rnd = mulberry32(404)
  const img = new Img(64, 64)
  const base = hex('#1e4a1d')
  for (let y = 0; y < 64; y++)
    for (let x = 0; x < 64; x++) {
      let c = base
      const r = rnd()
      if (r < 0.22) c = shade(base, 0.8)
      else if (r < 0.36) c = shade(base, 1.16)
      else if (r < 0.40) c = hex('#2c6428')
      img.set(x, y, c)
    }
  // lighter blade clusters
  for (let i = 0; i < 42; i++) {
    const x = Math.floor(rnd() * 64), y = Math.floor(rnd() * 64)
    const c = rnd() < 0.5 ? hex('#3f8f2f') : hex('#347a2a')
    img.setWrap(x, y, c)
    if (rnd() < 0.7) img.setWrap(x + 1, y, c)
    if (rnd() < 0.5) img.setWrap(x, y - 1, shade(c, 1.1))
  }
  // dark patches
  for (let i = 0; i < 10; i++) {
    const x = Math.floor(rnd() * 64), y = Math.floor(rnd() * 64)
    img.setWrap(x, y, hex('#123312'))
    img.setWrap(x + 1, y, hex('#143814'))
  }
  img.save('floor-grass.png')
}

/** Dirt path/patch. */
const genFloorDirt = () => {
  const rnd = mulberry32(505)
  const img = new Img(64, 64)
  const base = hex('#4a3323')
  for (let y = 0; y < 64; y++)
    for (let x = 0; x < 64; x++) {
      let c = base
      const r = rnd()
      if (r < 0.2) c = shade(base, 0.82)
      else if (r < 0.34) c = shade(base, 1.14)
      else if (r < 0.38) c = hex('#5c4128')
      img.set(x, y, c)
    }
  for (let i = 0; i < 14; i++) { // pebbles
    const x = Math.floor(rnd() * 64), y = Math.floor(rnd() * 64)
    const c = hex('#6b5138')
    img.setWrap(x, y, c)
    img.setWrap(x + 1, y, shade(c, 0.85))
  }
  for (let i = 0; i < 12; i++) img.setWrap(Math.floor(rnd() * 64), Math.floor(rnd() * 64), hex('#2e1e12'))
  img.save('floor-dirt.png')
}

/** Dark interior wood-plank floor. */
const genFloorWood = () => {
  const rnd = mulberry32(606)
  const img = new Img(64, 64)
  const seam = hex('#150d0a')
  const bases = ['#3b2724', '#432c27', '#35231f'].map(hex)
  const PH = 8
  for (let row = 0; row < 8; row++) {
    const base = bases[Math.floor(rnd() * bases.length)]
    for (let y = row * PH; y < row * PH + PH; y++)
      for (let x = 0; x < 64; x++) {
        let c = base
        if (y === row * PH) c = seam
        else if (y === row * PH + 1) c = shade(base, 1.14)
        else if (rnd() < 0.10) c = shade(base, 0.84)
        else if (rnd() < 0.05) c = shade(base, 1.1)
        img.set(x, y, c)
      }
    const jx = Math.floor(rnd() * 64)
    for (let y = row * PH + 1; y < row * PH + PH; y++) img.set(jx, y, seam)
  }
  img.save('floor-wood.png')
}

/** Blue water with light speckle waves (UV-scrolled in engine). */
const genWater = () => {
  const rnd = mulberry32(707)
  const img = new Img(64, 64)
  const base = hex('#4а7fd4'.replace('а', 'a')) // guard vs lookalike char
  for (let y = 0; y < 64; y++)
    for (let x = 0; x < 64; x++) {
      let c = base
      const r = rnd()
      if (r < 0.16) c = hex('#3d6fc0')
      else if (r < 0.24) c = hex('#5a8ede')
      img.set(x, y, c)
    }
  // horizontal wave streaks
  for (let i = 0; i < 26; i++) {
    const x = Math.floor(rnd() * 64), y = Math.floor(rnd() * 64), l = 3 + Math.floor(rnd() * 6)
    const c = rnd() < 0.4 ? hex('#a9c9f2') : hex('#79a5e8')
    for (let xx = x; xx < x + l; xx++) img.setWrap(xx, y, c)
  }
  for (let i = 0; i < 8; i++) img.setWrap(Math.floor(rnd() * 64), Math.floor(rnd() * 64), hex('#d9e9fb'))
  img.save('water.png')
}

/** Cream tent canvas with seams. */
const genTentCanvas = () => {
  const rnd = mulberry32(808)
  const img = new Img(32, 32)
  const base = hex('#e8e2d0')
  for (let y = 0; y < 32; y++)
    for (let x = 0; x < 32; x++) {
      let c = base
      const r = rnd()
      if (r < 0.10) c = shade(base, 0.94)
      else if (r < 0.14) c = shade(base, 1.03)
      img.set(x, y, c)
    }
  // vertical seams every 16px + stitch dots
  for (const sx of [0, 16]) {
    for (let y = 0; y < 32; y++) img.set(sx, y, hex('#b9b09a'))
    for (let y = 2; y < 32; y += 4) img.set(sx + 1, y, hex('#cfc6b0'))
  }
  // faint stains
  for (let i = 0; i < 4; i++) {
    const x = Math.floor(rnd() * 32), y = Math.floor(rnd() * 32)
    img.setWrap(x, y, shade(base, 0.9))
    img.setWrap(x + 1, y, shade(base, 0.92))
    img.setWrap(x, y + 1, shade(base, 0.92))
  }
  img.save('tent-canvas.png')
}

/** Canopy: canvas panels in a beam grid (market-stand roof). */
const genCanopy = () => {
  const rnd = mulberry32(909)
  const img = new Img(32, 32)
  const base = hex('#e5dfc9')
  const beam = hex('#9c7a52')
  for (let y = 0; y < 32; y++)
    for (let x = 0; x < 32; x++) {
      let c = base
      const r = rnd()
      if (r < 0.08) c = shade(base, 0.95)
      img.set(x, y, c)
    }
  for (let i = 0; i < 32; i++) {
    img.set(i, 0, beam); img.set(i, 1, shade(beam, 0.8))
    img.set(0, i, beam); img.set(1, i, shade(beam, 0.8))
  }
  img.save('canopy.png')
}

/** Crates: a = horizontal slats, b = vertical panel. */
const genCrates = () => {
  for (const [name, seed, horizontal] of [['crate-a.png', 111, true], ['crate-b.png', 222, false]]) {
    const rnd = mulberry32(seed)
    const img = new Img(32, 32)
    const frame = hex('#a06b38')
    const dark = hex('#2e1c0e')
    const slat = hex('#7a4e26')
    // inner slats
    for (let y = 0; y < 32; y++)
      for (let x = 0; x < 32; x++) {
        const band = horizontal ? y : x
        let c = slat
        if (band % 7 === 0) c = dark
        else if (band % 7 === 1) c = shade(slat, 1.15)
        else if (rnd() < 0.08) c = shade(slat, 0.85)
        img.set(x, y, c)
      }
    // frame
    for (let i = 0; i < 32; i++) {
      for (const t of [0, 1, 2]) {
        img.set(i, t, shade(frame, t === 2 ? 0.85 : 1))
        img.set(i, 31 - t, shade(frame, t === 2 ? 1.1 : 0.9))
        img.set(t, i, shade(frame, t === 2 ? 0.9 : 1.05))
        img.set(31 - t, i, shade(frame, t === 2 ? 0.95 : 0.88))
      }
      img.set(i, 3, dark); img.set(i, 28, dark); img.set(3, i, dark); img.set(28, i, dark)
    }
    // corner nails
    for (const [nx, ny] of [[1, 1], [30, 1], [1, 30], [30, 30]]) img.set(nx, ny, hex('#d8b070'))
    img.save(name)
  }
}

/** Door with a small blank sign (reference: CLOSED door in the alley). */
const genDoor = () => {
  const rnd = mulberry32(333)
  const img = new Img(24, 40)
  const frame = hex('#8a6a42')
  const door = hex('#4a3018')
  img.rect(0, 0, 24, 40, frame)
  img.rect(2, 2, 20, 38, door)
  for (let y = 2; y < 40; y++)
    for (let x = 2; x < 22; x++) {
      if ((x - 2) % 5 === 0) img.set(x, y, shade(door, 0.7))
      else if (rnd() < 0.07) img.set(x, y, shade(door, 0.85))
    }
  // cross bar
  img.rect(2, 18, 20, 3, shade(door, 1.25))
  img.rect(2, 21, 20, 1, shade(door, 0.6))
  // handle
  img.rect(17, 22, 2, 2, hex('#c8a050'))
  // white sign
  img.rect(7, 5, 10, 6, hex('#e8e8e0'))
  img.rect(8, 7, 8, 1, hex('#303030')) // unreadable "text" line
  img.save('door.png')
}

/** Brown plank fence (alpha cutout quad). */
const genFenceWood = () => {
  const rnd = mulberry32(444)
  const img = new Img(32, 24) // transparent bg
  const bases = ['#a05a30', '#94522b', '#aa6136'].map(hex)
  const dark = hex('#3c220f')
  for (let p = 0; p < 5; p++) {
    const x0 = p * 6 + (p >= 3 ? 2 : 1) // 1-2px gaps
    const base = bases[Math.floor(rnd() * bases.length)]
    const top = 1 + Math.floor(rnd() * 3) // height jitter
    for (let y = top; y < 24; y++)
      for (let x = x0; x < x0 + 5; x++) {
        let c = base
        if (x === x0 || y === top) c = shade(base, 1.18)
        else if (x === x0 + 4 || y === 23) c = shade(base, 0.62)
        else if (rnd() < 0.1) c = shade(base, 0.85)
        img.set(x, y, c)
      }
    // outline top
    for (let x = x0; x < x0 + 5; x++) img.set(x, top - 1, dark)
  }
  img.save('fence-wood.png')
}

/** Blue-violet metal fence (alpha cutout, reference: pool fencing). */
const genFenceMetal = () => {
  const rnd = mulberry32(555)
  const img = new Img(32, 32)
  const metal = hex('#5a5f93')
  const lite = hex('#8b90c0')
  const dark = hex('#282a4a')
  // top + bottom rails
  for (let x = 0; x < 32; x++) {
    for (const y of [2, 3, 4]) img.set(x, y, y === 2 ? lite : y === 4 ? dark : metal)
    for (const y of [26, 27, 28]) img.set(x, y, y === 26 ? lite : y === 28 ? dark : metal)
  }
  // posts (thick, at tile edges → continuous when tiled)
  for (const px of [0, 30]) {
    for (let y = 0; y < 32; y++) {
      img.set(px, y, metal); img.set(px + 1, y, dark)
    }
    img.set(px, 0, lite)
  }
  // bars
  for (const bx of [7, 13, 19, 25]) {
    for (let y = 4; y < 27; y++) {
      img.set(bx, y, rnd() < 0.12 ? lite : metal)
      img.set(bx + 1, y, dark)
    }
    // spear tip
    img.set(bx, 3, lite)
  }
  img.save('fence-metal.png')
}

// ═══ BILLBOARD SPRITES ══════════════════════════════════════════════════════

/** Pine tree — the signature sprite of the reference. Layered jagged tiers. */
const genPine = () => {
  const rnd = mulberry32(666)
  const W = 48, H = 64
  const img = new Img(W, H)
  const trunk = hex('#4a3020')
  const trunkL = hex('#5f3f2a')
  // trunk
  for (let y = 46; y < H; y++) {
    const w = y > 58 ? 6 : 4
    for (let x = W / 2 - w / 2; x < W / 2 + w / 2; x++) {
      img.set(x, y, x < W / 2 ? trunkL : trunk)
    }
  }
  // canopy tiers: bottom = widest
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
    for (let y = t.top; y <= t.bot; y++) {
      const f = (y - t.top) / (t.bot - t.top)
      let half = t.wTop + (t.wBot - t.wTop) * f
      half += Math.floor(rnd() * 3) - 1 // jagged edge
      for (let x = Math.round(W / 2 - half); x <= Math.round(W / 2 + half); x++) {
        const edge = Math.abs(x - W / 2) > half - 2
        const isBottom = y > t.bot - 2
        let c = mid
        const r = rnd()
        if (isBottom) c = dark
        else if (edge) c = r < 0.55 ? fringe : lite
        else if (r < 0.22) c = dark
        else if (r < 0.42) c = lite
        img.set(x, y, c)
      }
    }
  }
  img.save('pine.png')
}

/** Broad-leaf tree (reference image 6: round canopy + straight trunk). */
const genTreeOak = () => {
  const rnd = mulberry32(777)
  const W = 56, H = 64
  const img = new Img(W, H)
  const trunk = hex('#5b3c28')
  const trunkD = hex('#432c1c')
  for (let y = 30; y < H; y++) {
    const w = y > 56 ? 8 : 6
    for (let x = W / 2 - w / 2; x < W / 2 + w / 2; x++) img.set(x, y, x < W / 2 ? trunk : trunkD)
  }
  // branches
  for (let i = 0; i < 3; i++) {
    const bx = W / 2 + (i - 1) * 8
    for (let s = 0; s < 6; s++) img.set(bx + (i - 1) * s * 0.6, 30 - s, trunkD)
  }
  const dark = hex('#154a1a')
  const mid = hex('#237a29')
  const lite = hex('#37a03a')
  const blobs = [
    [W / 2, 14, 16, 12], [W / 2 - 12, 20, 10, 8], [W / 2 + 12, 20, 10, 8], [W / 2, 24, 14, 8]
  ]
  for (const [cx, cy, rx, ry] of blobs) {
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++)
      for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
        const dx = (x - cx) / rx, dy = (y - cy) / ry
        const d = dx * dx + dy * dy
        if (d > 1) continue
        let c = mid
        const r = rnd()
        if (dy > 0.4) c = r < 0.7 ? dark : mid
        else if (d > 0.68) c = r < 0.5 ? lite : mid
        else if (r < 0.16) c = dark
        else if (r < 0.3) c = lite
        img.set(x, y, c)
      }
  }
  // leaf speckles on top
  for (let i = 0; i < 20; i++) {
    const x = W / 2 - 14 + Math.floor(rnd() * 28), y = 4 + Math.floor(rnd() * 10)
    if (img.get(x, y)[3] > 0) img.set(x, y, hex('#4cbf4e'))
  }
  img.save('tree-oak.png')
}

/** Agave / spiky rosette plant (reference image 1: bold fleshy leaves). */
const genAgave = () => {
  const rnd = mulberry32(888)
  const W = 30, H = 24
  const img = new Img(W, H)
  const dark = hex('#3f7226')
  const mid = hex('#6aa73c')
  const lite = hex('#98cc60')
  const cx = W / 2, cy = H - 2
  // filled triangular leaves: wide (3-4px) at the base, tapering to a 1px tip
  const leaves = [
    { ang: -2.75, len: 11 }, { ang: -2.35, len: 13 }, { ang: -1.95, len: 15 },
    { ang: -1.57, len: 16 }, { ang: -1.2, len: 15 }, { ang: -0.8, len: 13 }, { ang: -0.4, len: 11 }
  ]
  for (const leaf of leaves) {
    const nx = -Math.sin(leaf.ang) // leaf-width direction (perpendicular)
    const ny = Math.cos(leaf.ang)
    for (let s = 0; s < leaf.len; s++) {
      const f = s / leaf.len
      const x = cx + Math.cos(leaf.ang) * s
      const y = cy + Math.sin(leaf.ang) * s * 0.9
      const half = f < 0.25 ? 2 : f < 0.6 ? 1.5 : f < 0.85 ? 1 : 0.5
      for (let t = -half; t <= half; t += 0.5) {
        // center ridge dark, flanks mid, edges/tip light
        const edge = Math.abs(t) > half - 0.6
        let c = Math.abs(t) < 0.5 ? dark : mid
        if (edge) c = lite
        if (s > leaf.len - 3) c = lite
        if (s < 2) c = dark
        img.set(x + nx * t, y + ny * t, rnd() < 0.08 ? shade(c, 0.85) : c)
      }
    }
  }
  // base clump
  img.rect(cx - 4, cy - 1, 9, 3, dark)
  img.rect(cx - 2, cy - 1, 5, 1, mid)
  img.save('plant-agave.png')
}

/** Leafy fern/tropical plant (reference image 1: big leafy plant). */
const genFern = () => {
  const rnd = mulberry32(999)
  const W = 30, H = 24
  const img = new Img(W, H)
  const dark = hex('#2a6622')
  const mid = hex('#3f8f2f')
  const lite = hex('#63b448')
  const cx = W / 2, cy = H - 1
  const fronds = [-2.75, -2.35, -2.0, -1.7, -1.45, -1.15, -0.8, -0.4]
  for (const ang of fronds) {
    const len = 12 + Math.floor(rnd() * 6)
    for (let s = 2; s < len; s++) {
      const f = s / len
      const x = cx + Math.cos(ang) * s
      const y = cy + Math.sin(ang) * s * 0.9 + s * s * 0.02 // droop toward the tip
      const c = s > len - 3 ? lite : rnd() < 0.5 ? mid : dark
      img.set(x, y, c)
      // paired leaflets along the stem — longer mid-frond, shorter at the tip
      if (s > 3) {
        const ll = f < 0.7 ? 2 : 1
        for (let e = 1; e <= ll; e++) {
          img.set(x + Math.cos(ang + 1.25) * e, y + Math.sin(ang + 1.25) * e, rnd() < 0.45 ? mid : lite)
          img.set(x + Math.cos(ang - 1.25) * e, y + Math.sin(ang - 1.25) * e, rnd() < 0.45 ? mid : dark)
        }
      }
    }
  }
  img.rect(cx - 2, cy - 2, 5, 2, dark)
  img.save('plant-fern.png')
}

/** Round bush. */
const genBush = () => {
  const rnd = mulberry32(121)
  const W = 26, H = 18
  const img = new Img(W, H)
  const dark = hex('#17471a')
  const mid = hex('#256d28')
  const lite = hex('#3d9440')
  for (const [cx, cy, rx, ry] of [[9, 11, 8, 6], [17, 11, 8, 6], [13, 7, 7, 5]]) {
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++)
      for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
        const dx = (x - cx) / rx, dy = (y - cy) / ry
        const d = dx * dx + dy * dy
        if (d > 1) continue
        let c = mid
        const r = rnd()
        if (dy > 0.4) c = dark
        else if (d > 0.7 && dy < 0) c = r < 0.6 ? lite : mid
        else if (r < 0.18) c = dark
        else if (r < 0.32) c = lite
        img.set(x, y, c)
      }
  }
  img.save('bush.png')
}

/** Small grass tuft billboard. */
const genGrassTuft = () => {
  const rnd = mulberry32(131)
  const img = new Img(12, 10)
  const cols = [hex('#2f7a28'), hex('#3f9432'), hex('#57ad42')]
  const blades = [[2, -1], [4, 0], [6, 1], [8, 0], [10, 1], [5, -1], [7, 0]]
  for (const [bx, lean] of blades) {
    const h = 4 + Math.floor(rnd() * 5)
    const c = cols[Math.floor(rnd() * cols.length)]
    for (let s = 0; s < h; s++) {
      img.set(bx + Math.round((s / h) * lean), 9 - s, s === h - 1 ? shade(c, 1.2) : c)
    }
  }
  img.save('grass-tuft.png')
}

/** NPC — villager sprite (reference image 2: brown hair, cream shirt, overalls). */
const genNpc = () => {
  const img = new Img(24, 36)
  const hair = hex('#5b3a1e')
  const hairL = hex('#7a5128')
  const skin = hex('#eab98c')
  const skinD = hex('#d19a6b')
  const shirt = hex('#e0d6bd')
  const shirtD = hex('#c2b79c')
  const ovr = hex('#8a5a30')
  const ovrD = hex('#6e4523')
  const boot = hex('#3a2312')
  const outline = [20, 14, 10, 255]
  // ── head (y 1..11) ──
  img.rect(8, 1, 8, 4, hair) // top of hair
  img.rect(7, 2, 10, 3, hair)
  img.set(9, 1, hairL); img.set(10, 1, hairL); img.set(8, 2, hairL) // shine
  img.rect(7, 5, 2, 3, hair) // sideburns
  img.rect(15, 5, 2, 3, hair)
  img.rect(9, 5, 6, 6, skin) // face
  img.rect(8, 6, 1, 4, skin)
  img.rect(15, 6, 1, 4, skin)
  img.set(10, 7, [30, 30, 40, 255]); img.set(13, 7, [30, 30, 40, 255]) // eyes
  img.set(11, 9, skinD); img.set(12, 9, skinD) // nose/shadow
  img.rect(10, 10, 4, 1, [150, 90, 70, 255]) // mouth
  img.rect(9, 11, 6, 1, skinD) // jaw shadow
  // ── torso (y 12..23) ──
  img.rect(7, 12, 10, 7, shirt)
  img.rect(7, 12, 1, 7, shirtD)
  img.rect(16, 12, 1, 7, shirtD)
  // arms
  img.rect(5, 13, 2, 6, shirt); img.set(5, 13, shirtD)
  img.rect(17, 13, 2, 6, shirt); img.set(18, 13, shirtD)
  img.rect(5, 19, 2, 3, skin) // hands
  img.rect(17, 19, 2, 3, skin)
  // overall bib + straps
  img.rect(9, 14, 6, 5, ovr)
  img.set(9, 14, ovrD); img.set(14, 14, ovrD)
  img.rect(8, 12, 2, 3, ovr) // left strap
  img.rect(14, 12, 2, 3, ovr) // right strap
  img.set(10, 16, hex('#c8a050')) // button
  img.set(13, 16, hex('#c8a050'))
  // ── legs (y 19..32) ──
  img.rect(8, 19, 8, 9, ovr)
  img.rect(8, 19, 8, 1, ovrD)
  img.rect(11, 22, 2, 6, ovrD) // leg split shadow
  img.rect(8, 27, 3, 1, ovrD)
  img.rect(13, 27, 3, 1, ovrD)
  // ── boots (y 28..32) ──
  img.rect(8, 28, 3, 4, boot)
  img.rect(13, 28, 3, 4, boot)
  img.rect(7, 31, 4, 2, shade(boot, 0.8))
  img.rect(13, 31, 4, 2, shade(boot, 0.8))
  // soft 1px outline (dark, not black — reference sprites have one)
  const copy = Buffer.from(img.data)
  const solid = (x, y) => x >= 0 && y >= 0 && x < 24 && y < 36 && copy[(y * 24 + x) * 4 + 3] > 0
  for (let y = 0; y < 36; y++)
    for (let x = 0; x < 24; x++) {
      if (solid(x, y)) continue
      if (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1)) img.set(x, y, outline)
    }
  img.save('npc.png')
}

/** Dream shard — glowing cyan crystal (the collectible). */
const genShard = () => {
  const img = new Img(16, 24)
  const core = hex('#eafcff')
  const lite = hex('#9df2ff')
  const mid = hex('#4fd2ee')
  const dark = hex('#2496c4')
  const deep = hex('#186a94')
  // crystal silhouette: elongated hexagon (tip y0..3, body, tail y20..23)
  const rows = [
    [0, 8, 8], [1, 7, 9], [2, 7, 10], [3, 6, 10],
    [4, 5, 11], [6, 4, 12], [9, 4, 12], [12, 4, 12], [15, 5, 11],
    [17, 5, 11], [19, 6, 10], [21, 7, 9], [22, 7, 9], [23, 8, 8]
  ]
  // fill via interpolation of row extents
  const extent = (y) => {
    let prev = rows[0], next = rows[rows.length - 1]
    for (const r of rows) { if (r[0] <= y) prev = r; if (r[0] >= y) { next = r; break } }
    if (prev[0] === next[0]) return [prev[1], prev[2]]
    const f = (y - prev[0]) / (next[0] - prev[0])
    return [Math.round(prev[1] + (next[1] - prev[1]) * f), Math.round(prev[2] + (next[2] - prev[2]) * f)]
  }
  for (let y = 0; y < 24; y++) {
    const [x0, x1] = extent(y)
    for (let x = x0; x <= x1; x++) {
      // facets: left face light, mid face core-bright band, right face dark
      let c = mid
      if (x === x0 || x === x1) c = deep
      else if (x < 7) c = lite
      else if (x === 7 || x === 8) c = y < 12 ? core : lite
      else if (x > 10) c = dark
      img.set(x, y, c)
    }
  }
  // sparkle
  img.set(6, 5, core); img.set(5, 6, core)
  img.set(10, 16, lite)
  img.save('shard.png')
}

// ═══ GAUNTLET / GOTHIC-LAYER PROPS ══════════════════════════════════════════

/** 3×5 pixel digit font used to stamp numbers into textures. */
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
          for (let sx = 0; sx < scale; sx++) {
            img.set(x0 + rx * scale + sx, top + ry * scale + sy, color)
          }
      }
    x0 += 3 * scale + scale
  }
}

/** Numbered station signposts for the Feature Gauntlet (sign-0 … sign-13). */
const genSigns = (count) => {
  for (let n = 0; n < count; n++) {
    const rnd = mulberry32(700 + n)
    const img = new Img(22, 32)
    const board = hex('#8a5a30')
    const boardL = hex('#a06b38')
    const dark = hex('#3c220f')
    const post = hex('#6e4523')
    // post
    for (let y = 12; y < 32; y++) {
      img.set(10, y, post)
      img.set(11, y, shade(post, 1.12))
      img.set(12, y, shade(post, 0.8))
    }
    // board with outline
    img.rect(1, 1, 20, 12, dark)
    img.rect(2, 2, 18, 10, board)
    for (let y = 2; y < 12; y++)
      for (let x = 2; x < 20; x++) {
        if (rnd() < 0.08) img.set(x, y, shade(board, 0.88))
      }
    img.rect(2, 2, 18, 1, boardL) // top light edge
    // nails
    img.set(2, 2, hex('#d8b070'))
    img.set(19, 2, hex('#d8b070'))
    stampNumber(img, n, 11, 3, hex('#efe9d8'), 2)
    img.save(`sign-${n}.png`)
  }
}

/** Old lantern — station-0 pickup test prop (warm glow in the night). */
const genLantern = () => {
  const img = new Img(14, 20)
  const metal = hex('#3a3d46')
  const metalL = hex('#565a66')
  const glowC = hex('#ffdf8a')
  const glowM = hex('#e8a844')
  const glowD = hex('#9a6a24')
  // hook + cap
  img.rect(6, 0, 2, 2, metalL)
  img.rect(4, 2, 6, 2, metal)
  // body frame
  img.rect(3, 4, 8, 12, metal)
  img.rect(4, 5, 6, 10, glowD)
  img.rect(5, 6, 4, 8, glowM)
  img.rect(6, 7, 2, 6, glowC)
  img.set(6, 8, hex('#fff4c8'))
  // vertical frame bars
  for (let y = 4; y < 16; y++) {
    img.set(3, y, shade(metal, 1.2))
    img.set(10, y, shade(metal, 0.75))
  }
  // base
  img.rect(4, 16, 6, 2, metal)
  img.rect(5, 18, 4, 1, shade(metal, 0.7))
  img.save('lantern.png')
}

// ═══ ITEM ICONS (P1 inventory — 16×16, drawn per icon) ═════════════════════
// Visual language: 1px dark contour, 2-3 value shades per material, single
// top-left highlight. Reinterpreted from the G2 item meshes/textures in the
// modkit (reference only — nothing copied).

const genItemIcons = () => {
  const save = (img, name) => img.save(`item-${name}.png`)
  const steel = hex('#c8ccd4')
  const steelD = hex('#868c9a')
  const steelDD = hex('#4a4f5c')
  const gold = hex('#e8b23a')
  const goldD = hex('#a87818')
  const wood = hex('#8a5a30')
  const woodD = hex('#5a3a1c')
  const leather = hex('#7a4e26')
  const cream = hex('#e8e2d0')
  const creamD = hex('#b9b09a')

  // — blade weapons: diagonal blade builder —
  const blade = (img, len, tint, tintD) => {
    for (let i = 0; i < len; i++) {
      const x = 4 + i
      const y = 11 - i
      img.set(x, y, tint)
      img.set(x + 1, y, tintD)
      if (i === len - 1) img.set(x + 1, y - 1, tint) // tip
    }
    // guard + grip + pommel
    img.set(4, 9, gold); img.set(5, 10, gold); img.set(3, 10, gold); img.set(4, 11, gold)
    img.set(3, 12, woodD); img.set(2, 13, woodD)
    img.set(1, 14, goldD)
  }
  { const img = new Img(16, 16); blade(img, 7, steel, steelD); save(img, 'dagger') }
  { const img = new Img(16, 16); blade(img, 9, steel, steelD); save(img, 'sword-short') }
  { const img = new Img(16, 16); blade(img, 11, hex('#c4d0e8'), hex('#8092b8')); save(img, 'sword-war') }

  { // battle axe (2H): center haft, double heads
    const img = new Img(16, 16)
    for (let y = 2; y <= 14; y++) { img.set(7, y, wood); img.set(8, y, woodD) }
    for (const [x0, mirror] of [[2, false], [9, true]]) {
      for (let y = 2; y <= 7; y++) {
        const w = y <= 3 || y >= 6 ? 3 : 4
        for (let i = 0; i < w; i++) {
          const x = mirror ? x0 + i : x0 + (4 - w) + i
          img.set(x, y, i === (mirror ? w - 1 : 0) ? steel : steelD)
        }
      }
    }
    img.set(7, 2, goldD); img.set(8, 2, goldD)
    save(img, 'axe-battle')
  }

  { // short bow: left arc + string
    const img = new Img(16, 16)
    const arcX = [6, 5, 4, 4, 3, 3, 3, 4, 4, 5, 6]
    for (let i = 0; i < arcX.length; i++) {
      img.set(arcX[i], 2 + i, wood)
      img.set(arcX[i] + 1, 2 + i, woodD)
    }
    for (let y = 2; y <= 12; y++) img.set(11, y, creamD) // string
    img.set(11, 2, woodD); img.set(11, 12, woodD) // nocks tie to limbs
    img.set(4, 7, leather) // grip wrap
    save(img, 'bow-short')
  }

  { // light crossbow: T shape
    const img = new Img(16, 16)
    for (let x = 2; x <= 13; x++) img.set(x, 4, x < 4 || x > 11 ? woodD : wood) // bow
    for (let x = 3; x <= 12; x++) img.set(x, 5, steelDD) // string
    for (let y = 3; y <= 13; y++) { img.set(7, y, woodD); img.set(8, y, wood) } // stock
    img.set(9, 10, steel) // trigger
    save(img, 'crossbow-light')
  }

  { // arrow
    const img = new Img(16, 16)
    for (let i = 0; i < 10; i++) img.set(3 + i, 12 - i, wood)
    img.set(13, 2, steel); img.set(12, 3, steel); img.set(13, 3, steelD)
    img.set(3, 13, hex('#c03030')); img.set(2, 13, hex('#902020')); img.set(3, 14, hex('#902020'))
    save(img, 'arrow')
  }
  { // bolt: shorter, thicker
    const img = new Img(16, 16)
    for (let i = 0; i < 7; i++) { img.set(4 + i, 11 - i, woodD); img.set(5 + i, 11 - i, wood) }
    img.set(12, 4, steel); img.set(11, 5, steelD)
    img.set(4, 12, creamD); img.set(3, 12, creamD)
    save(img, 'bolt')
  }

  // — armors: torso silhouette builder —
  const torso = (img, base, baseD, bandColor) => {
    img.rect(3, 3, 10, 2, base) // shoulders
    img.rect(2, 4, 2, 3, baseD)
    img.rect(12, 4, 2, 3, baseD)
    img.rect(4, 5, 8, 8, base)
    img.rect(4, 12, 8, 1, baseD)
    img.rect(6, 3, 4, 1, [12, 10, 14, 255]) // neck hole
    if (bandColor) img.rect(4, 7, 8, 2, bandColor)
    for (let y = 5; y <= 12; y += 2) img.set(4, y, baseD) // stitch hints
  }
  { const img = new Img(16, 16); torso(img, leather, hex('#5a3a1c'), null); save(img, 'armor-leather') }
  { const img = new Img(16, 16); torso(img, hex('#9aa0ac'), hex('#666c7a'), hex('#7d3841')); save(img, 'armor-guard') }

  { // fire rune: stone tile + glowing glyph
    const img = new Img(16, 16)
    img.rect(2, 2, 12, 12, hex('#4a4d55'))
    img.rect(2, 2, 12, 1, hex('#5c6068'))
    img.rect(2, 13, 12, 1, hex('#34373c'))
    const glow = hex('#ff9a3c')
    for (let y = 4; y <= 11; y++) img.set(6, y, glow)
    img.set(7, 5, glow); img.set(8, 6, glow)
    img.set(7, 8, glow); img.set(8, 9, glow)
    img.set(6, 4, hex('#ffd28a'))
    save(img, 'rune-fire')
  }
  { // fire scroll: rolled parchment + wax seal
    const img = new Img(16, 16)
    img.rect(4, 2, 8, 12, cream)
    img.rect(4, 2, 8, 1, creamD)
    img.rect(4, 13, 8, 1, creamD)
    img.rect(3, 2, 1, 12, creamD) // roll edge
    img.rect(12, 2, 1, 12, creamD)
    for (let y = 5; y <= 10; y += 2) img.rect(6, y, 4, 1, hex('#8a8070')) // script lines
    img.set(10, 11, hex('#c03030')); img.set(11, 11, hex('#902020')); img.set(10, 12, hex('#902020'))
    save(img, 'scroll-fire')
  }

  // — rings —
  { // ring of strength (red gem)
    const img = new Img(16, 16)
    img.ellipse(8, 10, 4, 4, goldD)
    img.ellipse(8, 10, 3, 3, gold)
    img.ellipse(8, 10, 1.6, 1.6, [0, 0, 0, 0])
    img.rect(7, 3, 3, 3, hex('#902020'))
    img.set(7, 3, hex('#ff5a5a')); img.set(8, 4, hex('#c03030'))
    save(img, 'ring-str')
  }
  { // ring of dexterity (green gem)
    const img = new Img(16, 16)
    img.ellipse(8, 10, 4, 4, goldD)
    img.ellipse(8, 10, 3, 3, gold)
    img.ellipse(8, 10, 1.6, 1.6, [0, 0, 0, 0])
    img.rect(7, 3, 3, 3, hex('#1e7a2a'))
    img.set(7, 3, hex('#5ad46a')); img.set(8, 4, hex('#2f9038'))
    save(img, 'ring-dex')
  }
  { // mana amulet: chain + blue diamond pendant
    const img = new Img(16, 16)
    for (let i = 0; i <= 6; i++) {
      img.set(2 + i, 6 - i * 0.7, steelD)
      img.set(13 - i, 6 - i * 0.7, steelD)
    }
    img.set(7, 7, gold); img.set(8, 7, goldD)
    const blue = hex('#4a7fd4'); const blueL = hex('#9dc2ff')
    for (let dy = 0; dy <= 3; dy++) {
      for (let dx = -dy; dx <= dy; dx++) if (dy <= 1 || Math.abs(dx) <= 3 - dy) img.set(7.5 + dx, 8 + dy, dx < 0 ? blueL : blue)
    }
    img.set(7, 12, hex('#2f5aa8'))
    save(img, 'amulet-mana')
  }

  // — flasks —
  const flask = (name, liquid, liquidD, tall = false) => {
    const img = new Img(16, 16)
    const topY = tall ? 1 : 2
    img.rect(7, topY, 2, 2, creamD) // cork
    img.rect(6, topY + 2, 4, 2, hex('#aab4c4')) // neck glass
    const cy = tall ? 10 : 10
    const r = tall ? 4.4 : 4
    img.ellipse(8, cy, r, r, hex('#aab4c4'))
    img.ellipse(8, cy + 0.5, r - 1, r - 1.2, liquid)
    img.ellipse(8, cy + 1.4, r - 2, r - 2.2, liquidD)
    img.set(6, cy - 2, hex('#e8f0ff')) // glass highlight
    save(img, name)
  }
  flask('potion-hp', hex('#c03030'), hex('#8a1a1a'))
  flask('potion-mana', hex('#3050c8'), hex('#1e3488'))
  flask('elixir-str', hex('#8a3ac0'), hex('#5a2088'), true)

  { // apple
    const img = new Img(16, 16)
    img.ellipse(8, 9, 4.4, 4.2, hex('#c03030'))
    img.ellipse(6.6, 8, 2, 2.4, hex('#e05a4a'))
    for (let y = 6; y <= 12; y++) img.set(11, y, hex('#8a1a1a'))
    img.set(8, 4, woodD); img.set(8, 3, woodD)
    img.set(10, 3, hex('#3f8f2f')); img.set(11, 4, hex('#2c6428'))
    save(img, 'apple')
  }
  { // bread loaf
    const img = new Img(16, 16)
    img.ellipse(8, 9, 5.6, 3.4, hex('#c89858'))
    img.ellipse(7, 8, 3.4, 2, hex('#e0b878'))
    for (const [sx, sy] of [[5, 8], [8, 7], [11, 8]]) { img.set(sx, sy, hex('#8a6030')); img.set(sx + 1, sy + 1, hex('#8a6030')) }
    img.ellipse(8, 11.6, 5, 1, hex('#8a6030'))
    save(img, 'bread')
  }
  { // fried meat (drumstick)
    const img = new Img(16, 16)
    img.ellipse(6, 9, 3.8, 3.2, hex('#8a4e26'))
    img.ellipse(5.4, 8.4, 2, 1.6, hex('#b06a36'))
    for (let i = 0; i < 4; i++) { img.set(10 + i, 8 - i * 0.5, cream); img.set(10 + i, 9 - i * 0.5, creamD) }
    img.set(14, 5, cream); img.set(14, 7, cream)
    save(img, 'meat')
  }

  { // map
    const img = new Img(16, 16)
    img.rect(2, 3, 12, 10, cream)
    img.rect(2, 3, 12, 1, creamD)
    img.rect(2, 12, 12, 1, creamD)
    img.rect(6, 3, 1, 10, creamD) // fold
    img.rect(10, 3, 1, 10, creamD)
    img.set(4, 6, hex('#4a7fd4')); img.set(5, 7, hex('#4a7fd4')) // river
    img.set(12, 5, hex('#c03030')); img.set(11, 6, hex('#c03030')) // X marks
    img.set(12, 6, hex('#c03030')); img.set(11, 5, hex('#c03030'))
    save(img, 'map')
  }
  { // ancient stone tablet
    const img = new Img(16, 16)
    img.rect(3, 2, 10, 13, hex('#5c6068'))
    img.rect(4, 1, 8, 1, hex('#5c6068')) // rounded top
    img.rect(3, 2, 10, 1, hex('#767c88'))
    img.rect(3, 14, 10, 1, hex('#3a3d46'))
    for (let y = 4; y <= 12; y += 2) {
      for (let x = 5; x <= 10; x += 2) img.set(x, y, hex('#2c2e33'))
    }
    img.set(3, 12, hex('#3f8f2f')) // moss
    save(img, 'tablet-dex')
  }

  { // rusty key
    const img = new Img(16, 16)
    const rust = hex('#a06030'); const rustD = hex('#6e4020')
    img.ellipse(5, 5, 3, 3, rust)
    img.ellipse(5, 5, 1.4, 1.4, [0, 0, 0, 0])
    for (let i = 0; i < 7; i++) img.set(7 + i, 7 + i * 0.7, i % 2 ? rust : rustD)
    img.set(13, 12, rust); img.set(13, 13, rustD); img.set(11, 12, rustD)
    save(img, 'key-rusty')
  }
  { // lockpick
    const img = new Img(16, 16)
    for (let i = 0; i < 8; i++) img.set(4 + i, 11 - i, steel)
    img.set(12, 3, steelD); img.set(13, 4, steelD) // hook bend
    img.rect(2, 12, 3, 2, woodD) // handle
    save(img, 'lockpick')
  }
  { // torch
    const img = new Img(16, 16)
    for (let i = 0; i < 8; i++) { img.set(6 + i * 0.4, 14 - i, wood); img.set(7 + i * 0.4, 14 - i, woodD) }
    img.rect(7, 7, 3, 1, leather) // wrap
    const fl = [[8, 2], [7, 3], [9, 3], [8, 3], [8, 4], [7, 4], [9, 4], [8, 5]]
    for (const [fx, fy] of fl) img.set(fx, fy, hex('#ff9a3c'))
    img.set(8, 3, hex('#ffd28a')); img.set(8, 2, hex('#fff0c0'))
    save(img, 'torch')
  }
  { // gold coin pile
    const img = new Img(16, 16)
    for (const [cx, cy] of [[5, 11], [10, 11], [7.5, 12.5]]) {
      img.ellipse(cx, cy, 3, 1.8, goldD)
      img.ellipse(cx, cy - 0.6, 2.6, 1.3, gold)
    }
    img.ellipse(7.5, 8.5, 3, 1.8, goldD)
    img.ellipse(7.5, 8, 2.6, 1.4, gold)
    img.set(6, 7, hex('#ffe9a0'))
    save(img, 'gold')
  }
}

// ═══ SKY ════════════════════════════════════════════════════════════════════
// The sky itself is procedural in-engine (vertex-colored gradient dome +
// crisp star Points) — an equirect texture on a sphere pinched into radial
// streaks at the zenith. Only the mountain silhouette ring ships as a bitmap.

/** Tent FRONT gable (ref image 8): cream canvas triangle, brown trim with
 *  white piping along the slopes, and a trimmed triangular doorway cut out
 *  (alpha hole) so the real 3D interior shows through. */
const genTentFront = () => {
  const rnd = mulberry32(161)
  const W = 52, H = 28
  const img = new Img(W, H)
  const canvas = hex('#e8e2d0')
  const trim = hex('#8a6248')
  const piping = hex('#e6e3d8')
  const apexY = 0
  const cx = 26
  const halfAt = (y) => ((y - apexY) / (H - 1 - apexY)) * 26
  const doorHalfAt = (y) => (y < 8 ? -1 : ((y - 8) / (H - 1 - 8)) * 9)
  for (let y = 0; y < H; y++) {
    const half = halfAt(y)
    const dHalf = doorHalfAt(y)
    for (let x = 0; x < W; x++) {
      const dx = Math.abs(x - cx)
      if (dx > half) continue // outside gable → transparent
      const edgeDist = half - dx // 0 at slope edge
      const bottomDist = H - 1 - y
      // doorway hole + its trim
      if (dHalf >= 0 && dx <= dHalf + 2.4 && bottomDist > 0) {
        if (dx <= dHalf) continue // the opening itself → alpha hole
        img.set(x, y, dx <= dHalf + 1.2 ? piping : trim)
        continue
      }
      // outer slope trim: brown edge with white piping inside it
      let c
      if (edgeDist < 1.6 || bottomDist === 0) c = trim
      else if (edgeDist < 2.8) c = piping
      else {
        c = canvas
        const r = rnd()
        if (r < 0.08) c = shade(canvas, 0.94)
        else if (r < 0.12) c = shade(canvas, 1.03)
      }
      img.set(x, y, c)
    }
  }
  // maroon apex cap (ref: small dark triangle at the very tip)
  for (let y = 0; y < 4; y++) {
    const half = halfAt(y) + 0.5
    for (let x = Math.ceil(cx - half); x <= Math.floor(cx + half); x++) {
      img.set(x, y, hex('#7d3841'))
    }
  }
  img.save('tent-front.png')
}

/** Mountain + pine-treeline silhouette strip (alpha, ring around the world). */
const genMountains = () => {
  const rnd = mulberry32(151)
  const W = 1024, H = 160
  const img = new Img(W, H)
  const mtn = hex('#0d1620')
  const mtnL = hex('#131e2b')
  // mountain ridge: layered random walk
  let ridge = 70
  const ridgeYs = []
  for (let x = 0; x < W; x++) {
    ridge += (rnd() - 0.5) * 4
    // gentle pull to keep in band + wrap-friendly (blend ends)
    ridge = Math.max(30, Math.min(95, ridge))
    ridgeYs.push(ridge)
  }
  // blend last 64px toward the first value for seamless wrap
  for (let x = W - 64; x < W; x++) {
    const f = (x - (W - 64)) / 64
    ridgeYs[x] = ridgeYs[x] * (1 - f) + ridgeYs[0] * f
  }
  for (let x = 0; x < W; x++) {
    for (let y = Math.round(ridgeYs[x]); y < H; y++) {
      img.set(x, y, y < ridgeYs[x] + 3 ? mtnL : mtn)
    }
  }
  // pine treeline along the bottom (darker, in front)
  const tree = hex('#071009')
  const treeL = hex('#0c1a0e')
  let x = 0
  while (x < W) {
    const tw = 10 + Math.floor(rnd() * 8) // tree half-width base
    const th = 34 + Math.floor(rnd() * 30)
    const baseY = H - 1
    const tipY = baseY - th
    for (let y = tipY; y <= baseY; y++) {
      const f = (y - tipY) / th
      const half = Math.max(1, Math.round((tw / 2) * f + (rnd() * 2 - 1)))
      for (let xx = x - half; xx <= x + half; xx++) {
        img.set(((xx % W) + W) % W, y, rnd() < 0.1 ? treeL : tree)
      }
    }
    x += Math.floor(tw * 0.9)
  }
  img.save('mountains.png')
}

// ─── Run all ────────────────────────────────────────────────────────────────
console.log('Generating Dreamion assets → public/images/dream/')
genWallStone()
genWallPlanks()
genFloorPaving()
genFloorGrass()
genFloorDirt()
genFloorWood()
genWater()
genTentCanvas()
genCanopy()
genCrates()
genDoor()
genFenceWood()
genFenceMetal()
genPine()
genTreeOak()
genAgave()
genFern()
genBush()
genGrassTuft()
genNpc()
genShard()
genTentFront()
genMountains()
genSigns(14)
genLantern()
genItemIcons()
console.log('Done.')
