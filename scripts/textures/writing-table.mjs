/**
 * WRITING TABLE (scriptorium desk) — textures for the `writingTable` prop and
 * the scroll-writing loop. Contract ids:
 *   `writing-oak`       — seamless quarter-sawn dark-oak panel (the desk body)
 *   `writing-parchment` — CUTOUT: an unrolled manuscript page, half written
 *   `writing-quill`     — CUTOUT: a white goose-feather quill (thin plane)
 *   `item-scroll-blank` — CUTOUT: the `scrollBlank` item's inventory icon
 *
 * The oak tile wraps (`wrap = true`, edge marks via `setWrap`); the three
 * cutouts keep their authored alpha exactly (`wrap = false`) and end with
 * `img.outline()` where they must read in the inventory grid / against wood.
 * All four are `authored4x` — the S>=2 / S>=4 branches carry real extra detail.
 */
import { Img, hex, shade, mix, mulberry32 } from '../lib/spritegen.mjs'

const p = {
  oak: hex('#553a21'), oakD: hex('#3a2713'), oakDD: hex('#2a1b0c'), oakL: hex('#6d4c2a'),
  ray: hex('#7d5e36'), // oak medullary ray fleck — the quarter-sawn signature
  parch: hex('#e2cf9e'), parchD: hex('#c4ac78'), parchDD: hex('#9a8259'), parchL: hex('#f0e2ba'),
  ink: hex('#2a2018'), inkFade: hex('#4a3a2c'), rubric: hex('#8a2418'),
  cord: hex('#8a3a26'), cordD: hex('#5e2418'),
  vane: hex('#efeae0'), vaneD: hex('#cfc8ba'), vaneDD: hex('#a8a094'), shaftC: hex('#d8c9a0')
}

// ─── writing-oak — seamless quarter-sawn dark oak (desk body panel) ──────────
// STRUCTURE scales with S (same grain lines, more texels each); the pore/fleck
// detail stays texel-sized so higher LODs resolve real wood figure.
const drawWritingOak = (S) => {
  const rnd = mulberry32(9410)
  const W = 32 * S, H = 32 * S
  const img = new Img(W, H)
  // base: warm dark oak with a slow per-column tone drift (cathedral figure)
  const drift = []
  for (let x = 0; x < W; x++) drift.push(Math.sin((x / W) * Math.PI * 4) * 0.05 + Math.sin((x / W) * Math.PI * 10 + 1.7) * 0.03)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const f = 1 + drift[x] + (rnd() - 0.5) * 0.05
    img.set(x, y, shade(p.oak, f))
  }
  // grain: 9 wavy vertical lines, integer sine cycles so the tile stays seamless
  for (let i = 0; i < 9; i++) {
    const gx = Math.floor((i * W) / 9) + Math.floor(rnd() * 2 * S)
    const amp = (0.6 + rnd() * 0.9) * S
    const cyc = 1 + Math.floor(rnd() * 2) // whole waves per tile height → wraps
    const ph = rnd() * Math.PI * 2
    const dk = rnd() < 0.35 ? p.oakDD : p.oakD
    for (let y = 0; y < H; y++) {
      const x = gx + Math.sin((y / H) * Math.PI * 2 * cyc + ph) * amp
      img.setWrap(x, y, dk)
      if (S >= 2 && rnd() < 0.5) img.setWrap(x + 1, y, shade(p.oak, 0.86)) // grain shoulder
    }
  }
  // S>=2: medullary ray flecks — short lighter dashes ACROSS the grain — and
  // scattered open pores (dark 1px pits), the oak tell
  if (S >= 2) {
    for (let i = 0; i < 26; i++) {
      const fx = Math.floor(rnd() * W), fy = Math.floor(rnd() * H)
      const len = S + Math.floor(rnd() * 2 * S)
      for (let k = 0; k < len; k++) img.setWrap(fx + k, fy, mix(p.ray, p.oakL, rnd() * 0.5))
    }
    for (let i = 0; i < 40 * S; i++) img.setWrap(Math.floor(rnd() * W), Math.floor(rnd() * H), p.oakDD)
  }
  // S>=4: micro-pores between the grain + a waxed sheen catching along the figure
  if (S >= 4) {
    for (let i = 0; i < 260; i++) {
      const x = Math.floor(rnd() * W), y = Math.floor(rnd() * H)
      img.setWrap(x, y, shade(img.get(x, y), rnd() < 0.5 ? 0.92 : 1.08))
    }
    for (let i = 0; i < 30; i++) {
      const sx = Math.floor(rnd() * W), sy = Math.floor(rnd() * H)
      for (let k = 0; k < 3 * S; k++) {
        const at = img.get(((sx) % W + W) % W, ((sy + k) % H + H) % H)
        img.setWrap(sx, sy + k, shade(at, 1.12)) // vertical sheen streak
      }
    }
  }
  return img
}

// ─── writing-parchment — an unrolled page, half written (slanted-top overlay) ─
// 32×24 aspect fits the slant board. Curled roll ridges top + bottom, deckled
// side edges, manuscript lines that trail off mid-page (work in progress).
const drawWritingParchment = (S) => {
  const rnd = mulberry32(9411)
  const W = 32 * S, H = 24 * S
  const img = new Img(W, H)
  const x0 = 1 * S, x1 = W - 1 * S // 1*S headroom keeps the deckle off the border
  // deckled (ragged) left/right edges: a per-row inset that drifts by ±1 texel
  let insL = 0, insR = 0
  for (let y = 1 * S; y < H - 1 * S; y++) {
    if (rnd() < 0.3) insL = Math.max(0, Math.min(1.4 * S, insL + (rnd() < 0.5 ? -1 : 1)))
    if (rnd() < 0.3) insR = Math.max(0, Math.min(1.4 * S, insR + (rnd() < 0.5 ? -1 : 1)))
    for (let x = x0 + insL; x <= x1 - insR; x++) {
      const mottle = 1 + (rnd() - 0.5) * 0.06
      img.set(x, y, shade(p.parch, mottle))
    }
  }
  // rolled curl ridges: a darker turn-over band at the top and bottom edges,
  // with a 1px shadow under each so the roll reads as a cylinder
  for (let x = 0; x < W; x++) {
    for (let k = 0; k < 1.6 * S; k++) {
      if (img.get(Math.round(x), Math.round(1 * S + k))[3] > 0) img.set(x, 1 * S + k, k < 0.8 * S ? p.parchD : p.parchL)
      if (img.get(Math.round(x), Math.round(H - 2 * S + k))[3] > 0) img.set(x, H - 2 * S + k, k < 0.8 * S ? p.parchL : p.parchD)
    }
    if (img.get(Math.round(x), Math.round(2.8 * S))[3] > 0) img.set(x, 2.8 * S, shade(p.parch, 0.88)) // curl shadow
  }
  // manuscript: rows of broken ink dashes; the page is HALF written — full rows
  // at the top, a trailing half row, then blank vellum below (being written)
  const rows = 6
  const at = (x, y) => img.get(Math.round(x), Math.round(y))
  for (let r = 0; r < rows; r++) {
    const ly = (5 + r * 2.6) * S
    const full = r < 3
    const endX = full ? x1 - 2 * S : x0 + (0.35 + 0.15 * (rows - r)) * (x1 - x0) // trailing off
    if (r > 3) break
    for (let x = x0 + 2.6 * S; x < endX; x++) {
      if (rnd() < 0.22) continue // word gaps
      if (at(x, ly)[3] === 0) continue
      img.set(x, ly, r === 3 && x > endX - 4 * S ? p.inkFade : p.ink) // last strokes still wet/faint
      if (S >= 2 && rnd() < 0.3 && at(x, ly - 1)[3] > 0) img.set(x, ly - 1, p.inkFade) // ascenders
      if (S >= 2 && rnd() < 0.2 && at(x, ly + 1)[3] > 0) img.set(x, ly + 1, p.inkFade) // descenders
    }
  }
  // rubricated initial: the scribe's red drop-capital opening the text
  img.rect(Math.round(x0 + 0.8 * S), Math.round(4.4 * S), Math.round(1.6 * S), Math.round(3.4 * S), p.rubric)
  if (S >= 2) img.rect(Math.round(x0 + 1.2 * S), Math.round(5 * S), Math.round(0.6 * S), Math.round(1.2 * S), shade(p.rubric, 1.3))
  // S>=2: foxing spots (age freckles) on the blank lower half
  if (S >= 2) {
    for (let i = 0; i < 12 * S; i++) {
      const x = Math.floor(rnd() * W), y = Math.floor((0.6 + rnd() * 0.35) * H)
      if (at(x, y)[3] > 0) img.set(x, y, mix(p.parchD, p.parchDD, rnd() * 0.6))
    }
  }
  // S>=4: fibre grain + one small ink blot by the working line
  if (S >= 4) {
    for (let i = 0; i < 300; i++) {
      const x = Math.floor(rnd() * W), y = Math.floor(rnd() * H)
      const u = at(x, y)
      if (u[3] === 0 || u[0] < 150) continue // only on bare vellum
      img.set(x, y, shade(u, rnd() < 0.5 ? 0.95 : 1.04))
    }
    img.ellipse(x0 + 10 * S, 13.2 * S, 0.7 * S, 0.5 * S, p.ink)
    img.set(x0 + 10.9 * S, 13.8 * S, p.inkFade) // the blot's splash tail
  }
  return img
}

// ─── writing-quill — a white goose feather (thin double-sided plane) ─────────
// Drawn diagonally: bare shaft at bottom-left rising to the vane tip top-right.
const drawWritingQuill = (S) => {
  const rnd = mulberry32(9412)
  const img = new Img(16 * S, 16 * S)
  // shaft: a gentle arc from (2.5,13.5) to (13,2.5) — the spine of the feather
  const spine = (t) => [2.5 * S + t * 10.5 * S, 13.5 * S - t * 11 * S + Math.sin(t * Math.PI) * 1.4 * S]
  // vane: barbs sweep back-left off the spine, longest mid-feather. The vane
  // only exists on the upper ~70% — the lower shaft is bare calamus for the grip
  for (let i = 0; i <= 40 * S; i++) {
    const t = i / (40 * S)
    const [sx, sy] = spine(t)
    if (t > 0.3) {
      const reach = Math.sin((t - 0.3) / 0.7 * Math.PI * 0.86) * 3.4 * S
      for (let k = 1; k <= reach; k++) {
        const c = k > reach - 1 ? p.vaneDD : rnd() < 0.18 ? p.vaneD : p.vane
        img.set(sx - k * 0.9, sy - k * 0.35, c) // barbs swept back off the spine
      }
      for (let k = 1; k <= reach * 0.55; k++) img.set(sx + k * 0.5, sy + k * 0.5, rnd() < 0.2 ? p.vaneD : p.vane) // short leading-edge barbs
    }
  }
  // the spine itself over the vane, and the bare translucent calamus + nib
  for (let i = 0; i <= 40 * S; i++) {
    const t = i / (40 * S)
    const [sx, sy] = spine(t)
    img.set(sx, sy, t < 0.3 ? p.shaftC : p.vaneD)
    if (S >= 2 && t < 0.3) img.set(sx + 1, sy, shade(p.shaftC, 0.8))
  }
  // cut nib dipped in ink
  img.set(2.5 * S, 13.5 * S, p.ink)
  img.set(3 * S, 13 * S, p.ink)
  if (S >= 2) img.set(2 * S, 14 * S, p.ink)
  // S>=2: split barb notches — a used quill's vane is never perfect
  if (S >= 2) {
    for (const t of [0.48, 0.66, 0.82]) {
      const [sx, sy] = spine(t)
      for (let k = 1; k < 3 * S; k++) img.set(sx - k * 0.9, sy - k * 0.35, [0, 0, 0, 0]) // a split
    }
  }
  // S>=4: barb micro-striation along the vane
  if (S >= 4) {
    for (let i = 0; i < 120; i++) {
      const x = Math.floor(rnd() * 16 * S), y = Math.floor(rnd() * 16 * S)
      const u = img.get(x, y)
      if (u[3] === 0 || u[0] < 180) continue
      img.set(x, y, rnd() < 0.5 ? p.vaneD : shade(p.vane, 1.04))
    }
  }
  img.outline([60, 52, 40, 255]) // softer contour — it sits on pale parchment/wood
  return img
}

// ─── item-scroll-blank — the scrollBlank inventory icon ──────────────────────
// A rolled BLANK scroll: pale vellum cylinder, both end-curls showing the
// spiral, tied with a red cord. Deliberately clean/pale next to `item-recipe`
// (a written scroll) — blank must read blank at 16px.
const drawScrollBlank = (S) => {
  const rnd = mulberry32(9413)
  const img = new Img(16 * S, 16 * S)
  // the roll lies diagonally (bottom-left → top-right) so it fills the tile
  const cx = 8 * S, cy = 8 * S
  const axis = [0.86, -0.5] // unit direction of the roll
  const half = 5.6 * S, rad = 2.6 * S
  for (let y = 0; y < 16 * S; y++) for (let x = 0; x < 16 * S; x++) {
    const dx = x - cx, dy = y - cy
    const along = dx * axis[0] + dy * axis[1]
    const across = -dx * axis[1] + dy * axis[0]
    if (Math.abs(along) > half || Math.abs(across) > rad) continue
    // cylinder shading: lit on the upper flank, core shadow low
    const n = across / rad // -1..1
    let c = mix(p.parchL, p.parch, Math.abs(n))
    if (n > 0.55) c = p.parchD
    if (n < -0.75) c = p.parchD // top edge turns away too
    img.set(x, y, c)
  }
  // end curls: a darker spiral face at both ends of the roll
  for (const e of [-1, 1]) {
    const ex = cx + axis[0] * half * e, ey = cy + axis[1] * half * e
    img.ellipse(ex, ey, 1.6 * S, 2.2 * S, p.parchD)
    img.ellipse(ex, ey, 0.9 * S, 1.3 * S, p.parchDD) // the spiral's dark heart
    if (S >= 2) img.ellipse(ex - 0.4 * S, ey - 0.5 * S, 0.4 * S, 0.5 * S, p.parchL) // curl lip catching light
  }
  // red cord tied round the middle, knot below
  const at = (x, y) => img.get(Math.round(x), Math.round(y))
  for (let k = -rad; k <= rad; k++) {
    const x = cx - axis[1] * k, y = cy + axis[0] * k
    if (at(x, y)[3] > 0) {
      img.set(x, y, p.cord)
      if (S >= 2 && at(x + 1, y)[3] > 0) img.set(x + 1, y, k % 2 ? p.cordD : p.cord) // 2px braid
    }
  }
  img.ellipse(cx + 0.4 * S, cy + rad * 0.9, 0.7 * S, 0.6 * S, p.cordD) // the knot
  if (S >= 2) {
    img.set(cx - 0.4 * S, cy + rad * 0.9 + 0.8 * S, p.cord) // dangling cord end
    img.set(cx - 0.6 * S, cy + rad * 0.9 + 1.4 * S, p.cordD)
  }
  // S>=4: vellum fibre + a faint sheen line along the lit flank
  if (S >= 4) {
    for (let i = 0; i < 160; i++) {
      const x = Math.floor(rnd() * 16 * S), y = Math.floor(rnd() * 16 * S)
      const u = at(x, y)
      if (u[3] === 0 || u[0] < 170) continue
      img.set(x, y, shade(u, rnd() < 0.5 ? 0.96 : 1.05))
    }
    for (let k = -half * 0.7; k <= half * 0.7; k++) {
      const x = cx + axis[0] * k - axis[1] * (-rad * 0.35), y = cy + axis[1] * k + axis[0] * (-rad * 0.35)
      if (at(x, y)[3] > 0 && rnd() < 0.7) img.set(x, y, p.parchL)
    }
  }
  img.outline()
  return img
}

export const textures = [
  { name: 'writing-oak', wrap: true, draw: drawWritingOak, authored4x: true },
  { name: 'writing-parchment', wrap: false, draw: drawWritingParchment, authored4x: true },
  { name: 'writing-quill', wrap: false, draw: drawWritingQuill, authored4x: true },
  { name: 'item-scroll-blank', wrap: false, draw: drawScrollBlank, authored4x: true }
]
