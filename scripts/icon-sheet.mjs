/** Dev tool: ×6-upscaled sheet of just the item-*.png icons for QA. */
import { execFileSync } from 'node:child_process'
// reuse contact-sheet by temporarily filtering — simplest: inline variant
import { readFileSync, writeFileSync, readdirSync } from 'node:fs'
import { inflateSync, deflateSync } from 'node:zlib'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'images', 'dream')
const OUT = process.argv[2]
const LOD = process.argv[3] || '' // '' | '2x' | '4x'
const SCALE = LOD === '4x' ? 2 : LOD === '2x' ? 4 : 6

const decodePng = (buf) => {
  let pos = 8
  let w = 0, h = 0
  const idat = []
  while (pos < buf.length) {
    const len = buf.readUInt32BE(pos)
    const type = buf.toString('ascii', pos + 4, pos + 8)
    const data = buf.subarray(pos + 8, pos + 8 + len)
    if (type === 'IHDR') { w = data.readUInt32BE(0); h = data.readUInt32BE(4) }
    if (type === 'IDAT') idat.push(data)
    pos += 12 + len
  }
  const raw = inflateSync(Buffer.concat(idat))
  const stride = w * 4
  const out = Buffer.alloc(w * h * 4)
  const paeth = (a, b, c) => {
    const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c)
    return pa <= pb && pa <= pc ? a : pb <= pc ? b : c
  }
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)]
    const row = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1))
    for (let x = 0; x < stride; x++) {
      const left = x >= 4 ? out[y * stride + x - 4] : 0
      const up = y > 0 ? out[(y - 1) * stride + x] : 0
      const ul = x >= 4 && y > 0 ? out[(y - 1) * stride + x - 4] : 0
      let v = row[x]
      if (f === 1) v += left
      else if (f === 2) v += up
      else if (f === 3) v += (left + up) >> 1
      else if (f === 4) v += paeth(left, up, ul)
      out[y * stride + x] = v & 0xff
    }
  }
  return { w, h, data: out }
}
const CRC_TABLE = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0 } return t })()
const crc32 = (b) => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = CRC_TABLE[(c ^ b[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0 }
const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const body = Buffer.concat([Buffer.from(type), data]); const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body)); return Buffer.concat([len, body, crc]) }
const encodePng = (w, h, rgba) => {
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6
  const raw = Buffer.alloc((w * 4 + 1) * h)
  for (let y = 0; y < h; y++) rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4)
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))])
}

const files = readdirSync(DIR).filter((f) =>
  f.startsWith('item-') && (LOD
    ? f.endsWith(`.${LOD}.png`)
    : f.endsWith('.png') && !f.includes('.2x.') && !f.includes('.4x.'))
).sort()
const imgs = files.map((f) => ({ name: f, ...decodePng(readFileSync(join(DIR, f))) }))
const ICON = LOD === '4x' ? 64 : LOD === '2x' ? 32 : 16
const COLS = 7
const CELL = ICON * SCALE + 8
const rows = Math.ceil(imgs.length / COLS)
const W = COLS * CELL + 8
const H = rows * CELL + 8
const sheet = Buffer.alloc(W * H * 4)
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4; const d = ((x >> 3) + (y >> 3)) % 2 === 0; sheet[i] = d ? 34 : 44; sheet[i + 1] = d ? 38 : 50; sheet[i + 2] = d ? 46 : 60; sheet[i + 3] = 255 }
imgs.forEach((im, idx) => {
  const ox = 8 + (idx % COLS) * CELL
  const oy = 8 + Math.floor(idx / COLS) * CELL
  for (let y = 0; y < im.h * SCALE; y++) for (let x = 0; x < im.w * SCALE; x++) {
    const si = (Math.floor(y / SCALE) * im.w + Math.floor(x / SCALE)) * 4
    if (im.data[si + 3] === 0) continue
    const di = ((oy + y) * W + ox + x) * 4
    sheet[di] = im.data[si]; sheet[di + 1] = im.data[si + 1]; sheet[di + 2] = im.data[si + 2]; sheet[di + 3] = 255
  }
})
writeFileSync(OUT, encodePng(W, H, sheet))
console.log('order:', files.join(', '))
