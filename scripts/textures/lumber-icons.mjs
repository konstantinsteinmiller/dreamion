/**
 * LUMBER ITEM ICONS — 16*S cutout icons for the woodcutting loop.
 * Contract ids: `item-lumber-axe`, `item-wood-stem`.
 *
 * CUTOUTS: `wrap = false`, so `saveLod` runs no `finishTile` and the Scale2x
 * clamps instead of wrapping — authored alpha/edges survive exactly. Each ends
 * with `img.outline()`, the dark contour that makes an icon read in the grid.
 *
 * LAYOUT NOTE (the rule mining-icons.mjs learned the hard way): every mark stays
 * inside x/y ∈ [1*S, 14*S] of the 16*S canvas. `outline()` needs a free texel on
 * all four sides — art touching the border comes out clipped.
 *
 * The axe shares `item-pickaxe`'s wood/steel palette on purpose: they are tools
 * from the same rack, sold by the same two shops, and sit next to each other in
 * the inventory. That makes SILHOUETTE the only thing telling them apart, so the
 * two heads are built to be opposites — the pickaxe is a thin bar crossing its
 * haft with a spike at each end, this is one solid wedge on one side flaring to a
 * wide arced edge.
 */
import { Img, hex, shade, mulberry32 } from '../lib/spritegen.mjs'

const p = {
  steel: hex('#c8d0dc'), steelD: hex('#8a94a4'), steelDD: hex('#5a6474'),
  wood: hex('#8a5a30'), woodD: hex('#5a3a1c'), woodL: hex('#a5713a'),
  bark: hex('#6b4a2c'), barkD: hex('#432c18'), barkL: hex('#8a6238'),
  grain: hex('#c2a878'), grainD: hex('#a88a5c'), grainL: hex('#e0cba0'),
  rust: hex('#8a4a24')
}

/** A filled disc — the shapes here are round, and `rect` stamping reads blocky
 *  at 16px. Coordinates are pre-scaled (texel space). */
const disc = (img, cx, cy, r, c) => {
  for (let dy = -Math.ceil(r); dy <= Math.ceil(r); dy++) {
    for (let dx = -Math.ceil(r); dx <= Math.ceil(r); dx++) {
      if (dx * dx + dy * dy <= r * r) img.set(cx + dx, cy + dy, c)
    }
  }
}
/** Walk discs along a line — a thick round-capped stroke. */
const stroke = (img, x0, y0, x1, y1, r, c) => {
  const dx = x1 - x0, dy = y1 - y0
  const n = Math.max(1, Math.round(Math.max(Math.abs(dx), Math.abs(dy))) * 2)
  for (let i = 0; i <= n; i++) {
    const t = i / n
    disc(img, Math.round(x0 + dx * t), Math.round(y0 + dy * t), r, c)
  }
}
/** `Img.get` does NOT round its args (unlike `set`) — a fractional index yields
 *  `undefined` and every alpha guard silently fails closed. Always read via this. */
const at = (img, x, y) => img.get(Math.round(x), Math.round(y))

// ─── LUMBER AXE — the woodcutter's tool (a TOOL, not a weapon) ───────────────
const drawLumberAxe = (S) => {
  const rnd = mulberry32(6411)
  const img = new Img(16 * S, 16 * S)

  // haft: bottom-left (4,14) up to the eye at (9,2.5) — the pickaxe's lean
  const haftX = (y) => 4 + (14 - y) * 0.435
  const th = Math.max(1, Math.round(1.3 * S))
  for (let yy = Math.round(2.5 * S); yy <= 14 * S; yy++) {
    const y = yy / S
    const x = Math.round(haftX(y) * S)
    for (let k = 0; k < th; k++) img.set(x + k, yy, k === 0 ? p.wood : p.woodD)
    if (S >= 2) img.set(x - 1, yy, p.woodL) // lit edge
    if (S >= 2 && yy % (4 * S) === 0) img.set(x + 1, yy, shade(p.wood, 0.82)) // grain band
  }

  // ── the head: ONE wedge on the haft's right — a FAN. Deep against the haft at
  //    the eye's centre line, tapering to a horn top and bottom, and closed by a
  //    convex arced cutting edge. The fan is what makes it an axe: a head of even
  //    depth (the first cut of this icon) just reads as a mallet at 16px, and the
  //    pickaxe next to it in the grid is a thin bar crossing the haft.
  const CY = 5.2 // the eye's centre line
  const edgeX = (y) => 13.2 - 0.1 * (y - CY) * (y - CY) // convex bit arc
  /** How far out from the haft the head STARTS at this y — 0 at the centre line,
   *  pushed toward the edge as it nears the horns. */
  const innerX = (y) => {
    const t = Math.min(1, Math.max(0, (Math.abs(y - CY) - 1.2) / 2.4))
    return haftX(y) + 0.5 + t * 4.2
  }
  for (let yy = Math.round(1.8 * S); yy <= Math.round(8.8 * S); yy++) {
    const y = yy / S
    const x0 = Math.round(innerX(y) * S)
    const x1 = Math.round(edgeX(y) * S)
    if (x0 > x1) continue // past the horn — the fan has closed
    for (let x = x0; x <= x1; x++) {
      // top-lit: the cheek brightens toward the top horn, darkens below the eye
      const up = (CY - y) / 3
      img.set(x, yy, shade(p.steelD, 1 + up * 0.16))
    }
    img.set(x1, yy, p.steel) // the ground edge catches the light
    if (S >= 2 && x1 - 1 >= x0) img.set(x1 - 1, yy, shade(p.steel, 1.18)) // bevel behind the edge
  }
  // the poll: a stubby blunt hammer-back, BUTTED AGAINST the haft's left flank.
  // (Floated free of the haft in the first cut — the contact sheet showed a grey
  //  block hanging in space beside the tool.)
  const pollX = haftX(4.6) - 2.3
  img.rect(
    Math.round(pollX * S), Math.round(3.4 * S),
    Math.max(1, Math.round(2.9 * S)), Math.max(1, Math.round(2.4 * S)), p.steelDD
  )
  img.rect(
    Math.round(pollX * S), Math.round(3.4 * S),
    Math.max(1, Math.round(2.9 * S)), Math.max(1, Math.round(0.7 * S)), p.steelD
  )
  // eye / collar where the head is wedged onto the haft
  img.rect(
    Math.round(haftX(4) * S - S * 0.5), Math.round(3 * S),
    Math.max(1, Math.round(2.2 * S)), Math.max(1, Math.round(3 * S)), p.steelDD
  )

  // S>=2: leather grip wrap at the bottom of the haft + a bright edge horn
  if (S >= 2) {
    for (let yy = Math.round(11 * S); yy <= 14 * S; yy++) {
      const x = Math.round(haftX(yy / S) * S)
      img.set(x, yy, hex('#5a3a20'))
      if (yy % (2 * S) === 0) img.set(x + 1, yy, hex('#7a5230'))
    }
    img.set(Math.round(edgeX(CY) * S), Math.round(CY * S), shade(p.steel, 1.4)) // hot point at the bit's waist
  }

  // S>=4: rust freckles, forge dimples and a specular streak down the bevel
  if (S >= 4) {
    for (let i = 0; i < 26 * S; i++) {
      const x = Math.floor(rnd() * 16 * S), y = Math.floor(rnd() * 16 * S)
      const u = at(img, x, y)
      if (u[3] === 0) continue
      if (u[0] > 130 && u[2] > 130 && rnd() < 0.45) img.set(x, y, p.rust) // rust only on steel
      else img.set(x, y, shade(u, rnd() < 0.5 ? 0.92 : 1.08)) // forge dimples
    }
    // ALPHA-GUARDED specular down the bevel — it must follow the edge's arc and
    // never paint into the empty space beside it.
    for (let yy = Math.round(3.4 * S); yy <= Math.round(7.0 * S); yy++) {
      const x = Math.round(edgeX(yy / S) * S) - 2
      if (at(img, x, yy)[3] > 0) img.set(x, yy, shade(p.steel, 1.3))
    }
  }
  img.outline()
  return img
}

// ─── WOOD STEM — a cut length of trunk ───────────────────────────────────────
// Deliberately NOT another lumpy blob: the three ore chunks already own that
// silhouette, and this must be tellable from them at a glance in the same grid.
// A stem is a cylinder — straight bark flanks, and a pale end-grain disc turned
// toward the viewer, which is the whole read.
const drawWoodStem = (S) => {
  const rnd = mulberry32(6412)
  const img = new Img(16 * S, 16 * S)

  // the billet lies diagonally: butt end (near, lower-right) → far end (upper-left)
  const bx = 11 * S, by = 10.4 * S // butt (end grain faces us)
  const fx = 4.6 * S, fy = 5.2 * S // far end
  const R = 3.1 * S

  // bark barrel
  stroke(img, fx, fy, bx, by, R, p.bark)
  // top-lit flank + shadowed underside, following the barrel's long axis
  for (let y = 0; y < 16 * S; y++) {
    for (let x = 0; x < 16 * S; x++) {
      if (img.get(x, y)[3] === 0) continue
      // distance from the barrel's centre line, signed across it
      const t = ((x - fx) * (bx - fx) + (y - fy) * (by - fy)) / ((bx - fx) ** 2 + (by - fy) ** 2)
      const px = fx + (bx - fx) * t, py = fy + (by - fy) * t
      const off = ((x - px) * (by - fy) - (y - py) * (bx - fx)) / Math.hypot(bx - fx, by - fy)
      const n = off / R // −1 (top flank) .. +1 (underside)
      img.set(x, y, shade(p.bark, 1 - n * 0.34))
    }
  }
  // bark grain: ridges running ALONG the trunk (the direction is the cue)
  for (let i = 0; i < 5 * S; i++) {
    const o = (rnd() - 0.5) * 2 * R * 0.8
    const nx = -(by - fy) / Math.hypot(bx - fx, by - fy), ny = (bx - fx) / Math.hypot(bx - fx, by - fy)
    const s = 0.16 + rnd() * 0.6, e = s + 0.2 + rnd() * 0.4
    const x0 = fx + (bx - fx) * s + nx * o, y0 = fy + (by - fy) * s + ny * o
    const x1 = fx + (bx - fx) * Math.min(0.94, e) + nx * o, y1 = fy + (by - fy) * Math.min(0.94, e) + ny * o
    const c = rnd() < 0.5 ? p.barkD : p.barkL
    const n2 = Math.round(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)))
    for (let k = 0; k <= n2; k++) {
      const tt = n2 === 0 ? 0 : k / n2
      const gx = Math.round(x0 + (x1 - x0) * tt), gy = Math.round(y0 + (y1 - y0) * tt)
      if (at(img, gx, gy)[3] > 0) img.set(gx, gy, c)
    }
  }

  // ── the sawn butt: end grain facing the viewer. Squashed to an ellipse (a
  //    circle would read as a ball, not a cut cylinder) ──
  const ER = 2.5 * S
  for (let dy = -Math.ceil(ER); dy <= Math.ceil(ER); dy++) {
    for (let dx = -Math.ceil(ER); dx <= Math.ceil(ER); dx++) {
      // the cut face's normal points down-right along the barrel axis
      const ex = dx * 0.86 + dy * 0.5, ey = -dx * 0.5 + dy * 0.86
      if ((ex / ER) ** 2 + (ey / (ER * 0.66)) ** 2 > 1) continue
      img.set(bx + dx, by + dy, p.grain)
    }
  }
  // heartwood: concentric rings on the cut face
  if (S >= 2) {
    for (const [rr, c] of [[1.7, p.grainD], [1.0, p.grain], [0.45, p.grainD]]) {
      const RR = rr * S
      for (let a = 0; a < 64; a++) {
        const th2 = (a / 64) * Math.PI * 2
        const ex = Math.cos(th2) * RR, ey = Math.sin(th2) * RR * 0.66
        const gx = Math.round(bx + ex * 0.86 - ey * 0.5), gy = Math.round(by + ex * 0.5 + ey * 0.86)
        if (at(img, gx, gy)[3] > 0) img.set(gx, gy, c)
      }
    }
    // saw kerf: a bright lip where the blade left the face
    for (let a = 0; a < 48; a++) {
      const th2 = (a / 48) * Math.PI * 2
      const ex = Math.cos(th2) * ER * 0.94, ey = Math.sin(th2) * ER * 0.62
      const gx = Math.round(bx + ex * 0.86 - ey * 0.5), gy = Math.round(by + ex * 0.5 + ey * 0.86)
      if (at(img, gx, gy)[3] > 0) img.set(gx, gy, p.grainL)
    }
  }

  // S>=4: radial ray-fleck on the end grain + bark speckle
  if (S >= 4) {
    for (let i = 0; i < 26 * S; i++) {
      const a = rnd() * Math.PI * 2, rr = rnd() * ER * 0.9
      const ex = Math.cos(a) * rr, ey = Math.sin(a) * rr * 0.66
      const gx = Math.round(bx + ex * 0.86 - ey * 0.5), gy = Math.round(by + ex * 0.5 + ey * 0.86)
      const u = at(img, gx, gy)
      if (u[3] === 0) continue
      img.set(gx, gy, shade(u, rnd() < 0.5 ? 0.9 : 1.12))
    }
    for (let i = 0; i < 70 * S; i++) {
      const x = Math.floor(rnd() * 16 * S), y = Math.floor(rnd() * 16 * S)
      const u = at(img, x, y)
      if (u[3] === 0) continue
      if (u[0] > 150 && u[1] > 130) continue // leave the pale end grain alone
      img.set(x, y, shade(u, rnd() < 0.5 ? 0.88 : 1.12))
    }
  }
  img.outline()
  return img
}

// ─── WOOD STICKS — a tied bundle of split staves ─────────────────────────────
// The stem's OUTPUT: one trunk splits into a faggot of thin sticks. Must read as
// a BUNDLE (many thin parallel rods + a binding cord), the opposite silhouette
// of the single fat stem billet so the two never blur together in the grid.
const drawWoodStick = (S) => {
  const rnd = mulberry32(6413)
  const img = new Img(16 * S, 16 * S)

  // four thin staves fanning diagonally, lower-left → upper-right, each offset
  // across the bundle's short axis so the pile has depth.
  const ax = 13 * S, ay = 3.5 * S // upper (far) ends
  const bx = 3 * S, by = 12.5 * S // lower (near) ends
  const ux = (bx - ax), uy = (by - ay)
  const ulen = Math.hypot(ux, uy)
  const nx = -uy / ulen, ny = ux / ulen // unit normal across the bundle
  const offs = [-2.3, -0.6, 1.0, 2.6]
  const rad = 1.05 * S
  // paint back-to-front so nearer staves overlap the farther ones
  offs.forEach((o, i) => {
    const sx = ax + nx * o * S, sy = ay + ny * o * S
    const ex = bx + nx * o * S, ey = by + ny * o * S
    const tone = i % 2 === 0 ? p.bark : p.barkL
    stroke(img, sx, sy, ex, ey, rad, tone)
    // top-lit flank down each rod (light from upper-left)
    const n = Math.round(ulen)
    for (let k = 0; k <= n; k++) {
      const t = k / n
      const cxp = sx + (ex - sx) * t, cyp = sy + (ey - sy) * t
      const lx = Math.round(cxp + nx * rad * 0.5), ly = Math.round(cyp + ny * rad * 0.5)
      if (at(img, lx, ly)[3] > 0) img.set(lx, ly, p.barkL)
      const dx2 = Math.round(cxp - nx * rad * 0.5), dy2 = Math.round(cyp - ny * rad * 0.5)
      if (at(img, dx2, dy2)[3] > 0) img.set(dx2, dy2, p.barkD)
    }
    // pale end-grain dot at the far (cut) tip
    if (S >= 2) disc(img, Math.round(sx), Math.round(sy), 0.7 * S, p.grain)
  })

  // binding cord cinching the bundle at its middle
  const mx = (ax + bx) / 2, my = (ay + by) / 2
  for (const cw of [-0.9, 0, 0.9]) {
    const c0x = mx + ux / ulen * cw * S - nx * 3.2 * S
    const c0y = my + uy / ulen * cw * S - ny * 3.2 * S
    const c1x = mx + ux / ulen * cw * S + nx * 3.2 * S
    const c1y = my + uy / ulen * cw * S + ny * 3.2 * S
    stroke(img, c0x, c0y, c1x, c1y, 0.55 * S, p.woodD)
  }

  if (S >= 4) {
    // faint length grain flecks on the staves
    for (let i = 0; i < 40 * S; i++) {
      const x = Math.floor(rnd() * 16 * S), y = Math.floor(rnd() * 16 * S)
      const u = at(img, x, y)
      if (u[3] === 0) continue
      img.set(x, y, shade(u, rnd() < 0.5 ? 0.86 : 1.14))
    }
  }
  img.outline()
  return img
}

export const textures = [
  { name: 'item-lumber-axe', wrap: false, draw: drawLumberAxe, authored4x: true },
  { name: 'item-wood-stem', wrap: false, draw: drawWoodStem, authored4x: true },
  { name: 'item-wood-stick', wrap: false, draw: drawWoodStick, authored4x: true }
]
