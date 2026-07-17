/**
 * MAP-TOWN — the Dreamis town/overworld parchment map. Registered: every building
 * is drawn at its REAL world footprint (captured from `dreamisWorld` buildingRects)
 * through the shared `worldToPx` transform, so the overlay's player arrow lands on
 * the right roof. Labels are NOT baked in — the overlay renders them as crisp i18n
 * HTML over the registered landmark points (see maps.ts landmarks + MapOverlay).
 *
 * Ultra-HD parchment (authored4x), styled against the real Gothic 2
 * Map_NewWorld_City: Perlin-mottled vellum, hand-drawn gabled houses (no exact
 * squares), wavy roads, a towered wall ring with a south gate, harbour water
 * with a wobbly shoreline + a little ship, inked trees outside the walls, and
 * small profession glyphs (anvil, mug, flask…) beside the trade buildings so
 * you can recognize a profession straight from the art.
 */
import { Img, mulberry32, parchment, border, compass, footprint, glyph, tree, wavyPath, inkStroke, makePerlin, worldToPx, scaleX, scaleZ, PAL } from './_maplib.mjs'

const BOUNDS = { x0: -92, z0: -104, x1: 92, z1: 72 }

// registered building footprints (world x,z,w,d) + a draw kind + an optional
// profession glyph with a hand-placed offset (world units) so it sits in clear
// parchment next to its building instead of under the HTML label.
const BUILDINGS = [
  [24, 16, 12, 8, 'house', 'swords', 9.5, 0],      // barracks
  [24, 24, 8, 5, 'house', 'bars', 8, 0],           // prison
  [-24, 16, 10, 7, 'house', 'coin', -9, 0],        // trader
  [12, 13, 9, 8, 'house', 'mug', -8.5, 0],         // tavern
  [-22, 0, 11, 8, 'house', 'anvil', -9.5, 0],      // smithy
  [22, 0, 11, 8, 'house', 'shield', 9.5, 0],       // armoury
  [-22, -11, 10, 7, 'house', 'flask', -9, 0],      // alchemist
  [-13, -52, 10, 8, 'house', 'antlers', 0, 8],     // hunters' lodge
  [-24, -22, 12, 9, 'house', 'scales', -10, 0],    // courthouse
  [-15, -39, 13, 9, 'house', null, 0, 0],          // mayor's manor
  [24, -22, 11, 8, 'house', 'gem', 9.5, 0],        // fine goods
  [-30, -32, 9, 7, 'house', null, 0, 0],           // estate
  [22, -34, 9, 7, 'house', null, 0, 0],
  [-28, -57.5, 12.4, 12.4, 'round', 'spark', 0, -10.5], // mage tower
  [14, -48, 22, 20, 'keep', 'banner', -14.5, 0],   // adventurers' guild
  [29.5, -50.5, 9, 9, 'house', null, 0, 0],
  [29.5, -42.2, 8, 5, 'house', null, 0, 0],
  [14, -61, 10, 6, 'house', null, 0, 0],
  [72, -6, 10, 8, 'house', 'wheat', 0, -8.5]       // farmhouse
]

// the plaza + fountain and the main gate (south, toward spawn at z≈-10)
const FOUNTAIN = [0, -8]
// road spine: a vertical high-street through the plaza and a couple of cross streets
const ROADS = [
  [[0, 26], [0, -64]], // main high-street (N–S)
  [[-34, 0], [34, 0]], // market cross street
  [[-34, -22], [34, -22]], // upper cross street
  [[-30, -40], [30, -40]], // guild approach
  [[0, -8], [72, -6]] // the farm road east
]

// hand-inked trees, G2-style: clumped outside the wall, a couple inside
const TREES = [
  [-60, -86, 3.4], [-48, -92, 2.8], [4, -90, 3.2], [16, -86, 2.6], [52, -82, 3.2],
  [-68, -44, 3.4], [-62, -14, 3], [-74, 6, 3.2], [-58, 16, 2.6],
  [58, -62, 3], [64, -32, 3.4], [58, 8, 2.8], [82, -20, 3], [60, -14, 2.6],
  [-38, -46, 2.4], [36, -12, 2.4] // inside the walls
]

const drawTown = (S) => {
  const W = 300 * S, H = 300 * S
  const img = new Img(W, H)
  parchment(img, S, 91237)
  const toPx = worldToPx(BOUNDS, W, H)
  const sx = scaleX(BOUNDS, W), sz = scaleZ(BOUNDS, H)
  const per = makePerlin(4471)

  // ── open-country stipple: sparse grass ticks outside the walls, so the land
  //    around town doesn't read as blank paper (G2 fills it with terrain ink) ──
  {
    const rnd = mulberry32(5521)
    const wallA = toPx(-46, 30), wallB = toPx(46, -72)
    const waterTop = toPx(0, 40).py
    for (let i = 0; i < 260; i++) {
      const x = (16 + rnd() * 268) * S, y = (16 + rnd() * 268) * S
      const insideWall = x > wallA.px - 4 * S && x < wallB.px + 4 * S && y < wallA.py + 4 * S && y > wallB.py - 4 * S
      if (insideWall || y > waterTop - 3 * S) continue
      const l = (1.2 + rnd() * 1.6) * S
      const bend = (rnd() - 0.5) * 1.4 * S
      img.line(Math.round(x), Math.round(y), Math.round(x + bend), Math.round(y - l), PAL.stainD, 1)
      if (rnd() < 0.4) img.line(Math.round(x + 1.4 * S), Math.round(y), Math.round(x + 1.4 * S + bend * 0.6), Math.round(y - l * 0.7), PAL.stainD, 1)
    }
  }

  // ── HARBOUR water along the south: wobbly shoreline, depth wash, wave ticks ──
  {
    const shoreBase = toPx(0, 40).py
    const marg = Math.round(11 * S) // keep the ruled border + burnt edge dry
    for (let x = marg; x < W - marg; x++) {
      const shore = shoreBase + per(x / S * 0.03, 3.7, 3) * 7 * S
      for (let y = Math.round(shore); y < H - marg; y++) {
        const d = (y - shore) / (H - shore || 1)
        const u = img.get(x, y)
        const wat = d < 0.25 ? PAL.water : d < 0.6 ? PAL.waterD : PAL.waterE
        const t = Math.min(1, 0.55 + d * 0.5)
        img.set(x, y, [Math.round(u[0] * (1 - t) + wat[0] * t), Math.round(u[1] * (1 - t) + wat[1] * t), Math.round(u[2] * (1 - t) + wat[2] * t), 255])
      }
      // inked shoreline stroke
      img.set(x, Math.round(shore), PAL.ink)
      if (S >= 2) img.set(x, Math.round(shore) + 1, PAL.inkL)
    }
    // wave dashes, staggered rows
    const rnd = mulberry32(7717)
    for (let i = 0; i < 46; i++) {
      const x = (24 + rnd() * 250) * S
      const y = shoreBase + (6 + rnd() * 26) * S
      if (y >= H - 14 * S) continue
      const l = (3 + rnd() * 4) * S
      img.line(Math.round(x), Math.round(y), Math.round(x + l), Math.round(y), PAL.waterE, 1)
      if (S >= 2) img.line(Math.round(x + l * 0.2), Math.round(y - 1), Math.round(x + l * 0.7), Math.round(y - 1), PAL.water, 1)
    }
    // a little two-masted trader at anchor (pure ink vignette, G2-style)
    const b = toPx(52, 52)
    const bx = b.px, by = b.py
    img.tri(bx - 8 * S, by, bx + 8 * S, by, bx + 5 * S, by + 3.4 * S, PAL.burnD) // hull
    img.tri(bx - 8 * S, by, bx - 5 * S, by + 3.4 * S, bx + 5 * S, by + 3.4 * S, PAL.burnD)
    img.line(Math.round(bx - 2 * S), Math.round(by), Math.round(bx - 2 * S), Math.round(by - 8 * S), PAL.ink, Math.max(1, Math.round(0.9 * S)))
    img.line(Math.round(bx + 4 * S), Math.round(by), Math.round(bx + 4 * S), Math.round(by - 5.5 * S), PAL.ink, Math.max(1, Math.round(0.9 * S)))
    img.tri(bx - 2 * S, by - 7.6 * S, bx - 2 * S, by - 2 * S, bx - 6.6 * S, by - 3 * S, PAL.vellumL) // sails
    img.tri(bx + 4 * S, by - 5.2 * S, bx + 4 * S, by - 1.4 * S, bx + 0.6 * S, by - 2.2 * S, PAL.vellumL)
    if (S >= 2) img.line(Math.round(bx - 2 * S), Math.round(by - 8 * S), Math.round(bx - 0.8 * S), Math.round(by - 7.4 * S), PAL.roofD, 1) // pennant
  }

  // ── ROADS (under the buildings) — hand-drawn wavy paths, not rulered lines ──
  const roadW = Math.max(3, Math.round(sx(4)))
  let roadSeed = 3301
  for (const [[ax, az], [bx, bz]] of ROADS) {
    const a = toPx(ax, az), b = toPx(bx, bz)
    wavyPath(img, S, a.px, a.py, b.px, b.py, roadW, roadSeed++, PAL.road, PAL.roadE, 1.8)
  }

  // ── town WALL ring: jittered ink double-line with towers + a south gate ──
  {
    const a = toPx(-46, 30), b = toPx(46, -72)
    const x0 = a.px, y1 = a.py, x1 = b.px, y0 = b.py // y0 = north (top), y1 = south
    const th = Math.max(2, Math.round(2 * S))
    const gate = toPx(0, 30).px // the high-street leaves through the south wall
    const gapW = sx(7)
    // four hand-inked wall runs (south split around the gate)
    inkStroke(img, S, x0, y0, x1, y0, PAL.wall, th, 811, 0.7)
    inkStroke(img, S, x0, y1, gate - gapW / 2, y1, PAL.wall, th, 813, 0.7)
    inkStroke(img, S, gate + gapW / 2, y1, x1, y1, PAL.wall, th, 814, 0.7)
    inkStroke(img, S, x0, y0, x0, y1, PAL.wall, th, 815, 0.7)
    inkStroke(img, S, x1, y0, x1, y1, PAL.wall, th, 816, 0.7)
    // thin ink shadow just inside
    const ith = Math.max(1, Math.round(0.7 * S))
    inkStroke(img, S, x0 + 2 * S, y0 + 2 * S, x1 - 2 * S, y0 + 2 * S, PAL.ink, ith, 821, 0.5)
    inkStroke(img, S, x0 + 2 * S, y0 + 2 * S, x0 + 2 * S, y1 - 2 * S, PAL.ink, ith, 822, 0.5)
    inkStroke(img, S, x1 - 2 * S, y0 + 2 * S, x1 - 2 * S, y1 - 2 * S, PAL.ink, ith, 823, 0.5)
    // wall towers: corners, wall midpoints and the two gate cheeks
    const towers = [
      [x0, y0], [x1, y0], [x0, y1], [x1, y1],
      [(x0 + x1) / 2, y0], [x0, (y0 + y1) / 2], [x1, (y0 + y1) / 2],
      [gate - gapW / 2, y1], [gate + gapW / 2, y1]
    ]
    for (const [tx, ty] of towers) {
      const r = 2.6 * S
      img.ellipse(tx, ty, r, r, PAL.roof) // shingled tower cap, like the houses
      img.ellipse(tx + r * 0.3, ty + r * 0.3, r * 0.6, r * 0.6, PAL.roofD)
      img.ellipse(tx - r * 0.3, ty - r * 0.3, r * 0.32, r * 0.32, PAL.roofL)
      for (let k = 0; k < 16; k++) { const t = (k / 16) * Math.PI * 2; img.set(Math.round(tx + Math.cos(t) * r), Math.round(ty + Math.sin(t) * r), PAL.ink) }
    }
  }

  // ── the PLAZA + FOUNTAIN ──
  {
    const f = toPx(FOUNTAIN[0], FOUNTAIN[1])
    img.ellipse(f.px, f.py, sx(9), sz(9), PAL.road) // paved plaza
    img.ellipse(f.px, f.py, sx(3.4), sz(3.4), PAL.waterD)
    img.ellipse(f.px, f.py, sx(2.4), sz(2.4), PAL.water)
    for (let a = 0; a < 40; a++) { const t = a / 40 * Math.PI * 2; img.set(Math.round(f.px + Math.cos(t) * sx(3.4)), Math.round(f.py + Math.sin(t) * sz(3.4)), PAL.ink) }
    if (S >= 2) { // flagstone ticks around the basin
      const rnd = mulberry32(6612)
      for (let i = 0; i < 14; i++) {
        const t = rnd() * Math.PI * 2, d = sx(4.6 + rnd() * 3.4)
        img.line(Math.round(f.px + Math.cos(t) * d), Math.round(f.py + Math.sin(t) * d * 0.9), Math.round(f.px + Math.cos(t) * d + 1.6 * S), Math.round(f.py + Math.sin(t) * d * 0.9), PAL.roadE, 1)
      }
    }
  }

  // ── BUILDINGS (registered footprints, hand-drawn) + profession glyphs ──
  for (const [bx, bz, bw, bd, kind, g, gx, gz] of BUILDINGS) {
    const c = toPx(bx, bz)
    footprint(img, S, c.px, c.py, Math.max(4, sx(bw)), Math.max(4, sz(bd)), kind)
    if (g) {
      const p = toPx(bx + gx, bz + gz)
      glyph(img, S, p.px, p.py, g)
    }
  }

  // ── TREES (after buildings so canopies may overlap a wall corner naturally) ──
  let tSeed = 9101
  for (const [tx, tz, r] of TREES) {
    const p = toPx(tx, tz)
    tree(img, S, p.px, p.py, sx(r), tSeed++)
  }

  compass(img, S, W - Math.round(30 * S), Math.round(34 * S))
  border(img, S)
  return img
}

export const textures = [{ name: 'map-town', wrap: false, authored4x: true, draw: drawTown }]
