import * as THREE from 'three'
import { type G2Prop, flat, tex, texD, grp, box, cyl, cone, sphere, plane } from './kit'
import { buildFire } from '../fireMesh'

/**
 * Gothic-2-inspired HOUSEHOLD prop set — the furniture of a peasant hut, a
 * merchant's parlour and a nobleman's hall: tables of every station, seating,
 * shelving, storage, floor coverings, a wall tapestry, kitchen fittings and a
 * roast on the spit.
 *
 * Reinterpreted from memory, never copied. Every prop's local origin sits on
 * the floor (y = 0), the "front" faces +z, and each is roughly centred on x.
 * Bodies are built from real textured primitives; `flat(...)` is used ONLY for
 * tiny accents (ink, metal glints, candle flame). Cloth / carpet / hanging
 * planes use the double-sided `texD(...)` so they never read as see-through.
 */

// ── shared local builders ────────────────────────────────────────────────────

/** A single square post leg standing on the floor, its top at `y = h`. */
const leg = (
  g: THREE.Object3D, x: number, z: number, h: number, t: number, m: THREE.Material
): void => { box(g, x, h / 2, z, t, h, t, m) }

/** Four corner legs inset from a top of half-extents (hx,hz), reaching to y=h. */
const fourLegs = (
  g: THREE.Object3D, hx: number, hz: number, h: number, t: number, m: THREE.Material
): void => {
  for (const sx of [-hx, hx]) for (const sz of [-hz, hz]) leg(g, sx, sz, h, t, m)
}

/** A turned baluster leg (stacked discs) for finer furniture. */
const turnedLeg = (
  g: THREE.Object3D, x: number, z: number, h: number, r: number, m: THREE.Material
): void => {
  cyl(g, x, 0.03, z, r * 1.2, r * 1.3, 0.06, 10, m) // foot
  cyl(g, x, h * 0.52, z, r * 0.7, r, h - 0.12, 10, m) // shaft
  cyl(g, x, h * 0.34, z, r * 1.15, r * 0.7, 0.10, 10, m) // knob
  cyl(g, x, h - 0.05, z, r, r * 1.1, 0.08, 10, m) // top block
}

/** A little upright bottle (neck + body) for stocking shelves. */
const bottle = (g: THREE.Object3D, x: number, y: number, z: number, c: number): void => {
  const glass = flat(c)
  cyl(g, x, y + 0.11, z, 0.028, 0.045, 0.22, 8, glass) // body
  cyl(g, x, y + 0.25, z, 0.02, 0.025, 0.08, 6, glass) // neck
  cyl(g, x, y + 0.30, z, 0.026, 0.026, 0.02, 6, tex('wood-dark')) // cork
}

/** Binding tints, MULTIPLIED over the shared `book-spines` leather texture — so
 *  every volume reads as a different binding while keeping the texel detail.
 *  Kept near white on purpose: the texture already carries the leather colour. */
export const BOOK_TINTS = [0xd9b8a8, 0xa8bcd9, 0xaed9b0, 0xd9cf9a, 0xc9a8d0, 0xe0a898, 0xa8b0c8]

/** A leather book-spine material. Cloning the cached `book-spines` material
 *  (rather than building a new one) preserves the texture cache and its pixel
 *  filter settings — the same trick dungeonWorld.ts:850 uses to re-colour cave
 *  rock. `rx` slides how many spines land on the face, so a narrow volume shows
 *  one spine and a wide one shows a run of them. */
export const bookMat = (c: number, rx = 1): THREE.Material => {
  const m = (tex('book-spines', rx, 1) as THREE.MeshBasicMaterial).clone()
  m.color.setHex(c)
  return m
}

/** A short stack of books lying flat, `n` high. */
export const bookStack = (g: THREE.Object3D, x: number, y: number, z: number, n: number): void => {
  for (let i = 0; i < n; i++) {
    box(g, x, y + 0.028 + i * 0.05, z, 0.24, 0.05, 0.17, tex('leather'))
    // the +x face is the visible spine — real leather-spine texture, tinted
    const t = (i + Math.abs(Math.round(x * 3))) % BOOK_TINTS.length
    box(g, x + 0.115, y + 0.028 + i * 0.05, z, 0.02, 0.045, 0.16, bookMat(BOOK_TINTS[t]!, 0.25))
  }
}

/** A ceramic goblet / cup with a wine surface. */
const goblet = (g: THREE.Object3D, x: number, y: number, z: number, gold = false): void => {
  const m = gold ? tex('gold-plate') : tex('ceramic-jug')
  cyl(g, x, y + 0.02, z, 0.045, 0.03, 0.04, 10, m) // foot
  cyl(g, x, y + 0.06, z, 0.012, 0.012, 0.06, 8, m) // stem
  cyl(g, x, y + 0.12, z, 0.05, 0.035, 0.08, 12, m) // cup
  cyl(g, x, y + 0.155, z, 0.042, 0.042, 0.005, 12, flat(0x5a1220)) // wine
}

// ── 1. Peasant Plank Table ───────────────────────────────────────────────────
const buildPlankTable = (): THREE.Group => {
  const g = grp()
  const plank = tex('wood-plank', 2, 1)
  const dark = tex('wood-dark')
  const H = 0.74
  // rough gapped planks forming the top
  for (const pz of [-0.24, -0.08, 0.08, 0.24]) box(g, 0, H, pz, 1.3, 0.05, 0.14, plank)
  box(g, 0, H - 0.05, 0, 1.34, 0.03, 0.66, dark) // ledger under the planks
  fourLegs(g, 0.58, 0.26, H - 0.06, 0.1, dark)
  box(g, 0, 0.22, 0, 1.1, 0.06, 0.07, dark) // long stretcher
  return g
}

// ── 2. Heavy Long Banquet Table ──────────────────────────────────────────────
const buildBanquetTable = (): THREE.Group => {
  const g = grp()
  const oak = tex('furniture-wood', 3, 1)
  const dark = tex('wood-dark')
  const H = 0.80
  box(g, 0, H, 0, 2.6, 0.14, 0.95, oak) // thick slab top
  box(g, 0, H - 0.10, 0, 2.5, 0.05, 0.9, dark) // apron
  // two solid trestle ends (plank slabs on splayed feet)
  for (const sx of [-1.05, 1.05]) {
    box(g, sx, (H - 0.16) / 2, 0, 0.16, H - 0.16, 0.7, oak) // slab support
    box(g, sx, 0.06, 0, 0.28, 0.12, 0.9, dark) // foot
    box(g, sx, H - 0.20, 0, 0.28, 0.12, 0.82, dark) // shoulder
  }
  box(g, 0, 0.34, 0, 2.0, 0.12, 0.14, oak) // central stretcher beam
  for (const px of [-0.7, 0, 0.7]) box(g, px, 0.34, 0, 0.1, 0.24, 0.14, dark) // pegs
  return g
}

// ── 3. Round Table ───────────────────────────────────────────────────────────
const buildRoundTable = (): THREE.Group => {
  const g = grp()
  const oak = tex('furniture-wood', 2, 2)
  const dark = tex('wood-dark')
  const H = 0.75
  cyl(g, 0, H, 0, 0.62, 0.62, 0.07, 28, oak) // round top
  cyl(g, 0, H - 0.04, 0, 0.58, 0.58, 0.02, 28, dark) // rim underside
  cyl(g, 0, H / 2, 0, 0.09, 0.13, H - 0.07, 14, dark) // central pedestal
  cyl(g, 0, 0.30, 0, 0.16, 0.16, 0.14, 12, oak) // collar
  // three splayed feet
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2
    const f = box(g, Math.cos(a) * 0.24, 0.06, Math.sin(a) * 0.24, 0.4, 0.1, 0.14, dark)
    f.rotation.y = a
  }
  return g
}

// ── 4. Nobleman's Fine Table (runner + goblet) ───────────────────────────────
const buildNobleTable = (): THREE.Group => {
  const g = grp()
  const oak = tex('furniture-wood', 2, 1)
  const H = 0.78
  box(g, 0, H, 0, 1.7, 0.07, 0.9, oak) // top
  box(g, 0, H - 0.06, 0, 1.6, 0.05, 0.8, tex('wood-dark')) // moulded apron
  for (const sx of [-0.72, 0.72]) for (const sz of [-0.34, 0.34]) turnedLeg(g, sx, sz, H - 0.07, 0.06, oak)
  box(g, 0, 0.24, -0.34, 1.4, 0.05, 0.06, oak) // stretcher
  box(g, 0, 0.24, 0.34, 1.4, 0.05, 0.06, oak)
  // draped cloth runner ALONG the table's long (X) axis, hanging off the two
  // short ends — table top is 1.7 (x) × 0.9 (z), so the runner must run in X
  const runner = texD('cloth-red', 4, 1)
  const top = plane(g, 0, H + 0.036, 0, 1.62, 0.42, runner)
  top.rotation.x = -Math.PI / 2 // lay it flat on the tabletop
  for (const ex of [-0.82, 0.82]) { // hanging ends at the two short (X) ends
    plane(g, ex + (ex > 0 ? 0.001 : -0.001), H - 0.13, 0, 0.42, 0.3, runner, Math.PI / 2)
  }
  goblet(g, -0.4, H + 0.04, 0.1, true) // gold goblet
  goblet(g, 0.35, H + 0.04, -0.15, true)
  cyl(g, 0.05, H + 0.06, 0.2, 0.09, 0.11, 0.12, 16, tex('gold-plate')) // gold plate/bowl
  return g
}

// ── 5. Writing Desk (slanted top + inkwell + quill) ──────────────────────────
const buildWritingDesk = (): THREE.Group => {
  const g = grp()
  const oak = tex('furniture-wood', 1, 1)
  const dark = tex('wood-dark')
  const H = 0.76
  // pedestal body with a drawer, plus front legs
  box(g, -0.34, 0.42, 0, 0.34, 0.72, 0.5, oak) // left cabinet
  box(g, -0.34, 0.58, 0.26, 0.3, 0.18, 0.02, dark) // drawer front
  sphere(g, -0.34, 0.58, 0.28, 0.02, tex('gold-plate')) // drawer knob
  for (const sz of [-0.22, 0.22]) leg(g, 0.36, sz, H - 0.02, 0.07, oak) // right legs
  box(g, 0, H - 0.02, 0, 1.0, 0.04, 0.56, oak) // flat under-shelf top
  // slanted writing surface hinged along the back
  const slope = box(g, 0.02, H + 0.10, -0.02, 0.94, 0.04, 0.5, oak)
  slope.rotation.x = -0.32
  box(g, 0.02, H + 0.02, 0.24, 0.94, 0.05, 0.04, dark) // pen-ledge lip
  // parchment sheet lying on the slope
  const sheet = plane(g, 0.02, H + 0.135, 0.0, 0.34, 0.42, texD('parchment'))
  sheet.rotation.x = -Math.PI / 2 + 0.32
  // inkwell + quill on the right of the ledge
  cyl(g, 0.34, H + 0.06, 0.16, 0.035, 0.04, 0.06, 10, tex('ceramic-jug'))
  cyl(g, 0.34, H + 0.095, 0.16, 0.028, 0.028, 0.01, 10, flat(0x0b0b16)) // ink
  const quill = cyl(g, 0.34, H + 0.19, 0.16, 0.004, 0.006, 0.28, 6, flat(0xf2ead2))
  quill.rotation.z = 0.5
  quill.rotation.x = 0.3
  return g
}

// ── 6. Small Stool ───────────────────────────────────────────────────────────
const buildStool = (): THREE.Group => {
  const g = grp()
  const wood = tex('furniture-wood')
  const H = 0.46
  cyl(g, 0, H, 0, 0.2, 0.22, 0.06, 16, wood) // round seat
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.4
    const lx = Math.cos(a) * 0.15, lz = Math.sin(a) * 0.15
    const l = cyl(g, lx, H / 2, lz, 0.022, 0.03, H, 8, tex('wood-dark'))
    l.rotation.z = -Math.cos(a) * 0.16
    l.rotation.x = Math.sin(a) * 0.16
  }
  return g
}

// ── 7. Bench ─────────────────────────────────────────────────────────────────
const buildBench = (): THREE.Group => {
  const g = grp()
  const plank = tex('wood-plank', 3, 1)
  const dark = tex('wood-dark')
  const H = 0.47
  box(g, 0, H, 0, 1.5, 0.06, 0.34, plank) // seat plank
  // solid plank end-supports with a cut-out arch feel
  for (const sx of [-0.62, 0.62]) {
    box(g, sx, (H - 0.06) / 2, 0, 0.1, H - 0.06, 0.3, dark)
    box(g, sx, 0.04, 0, 0.22, 0.08, 0.34, dark) // foot
  }
  box(g, 0, 0.16, 0, 1.2, 0.06, 0.06, dark) // stretcher
  return g
}

// ── 8. Simple Chair ──────────────────────────────────────────────────────────
const buildChair = (): THREE.Group => {
  const g = grp()
  const wood = tex('furniture-wood')
  const dark = tex('wood-dark')
  const S = 0.48 // seat height
  box(g, 0, S, 0, 0.42, 0.05, 0.4, wood) // seat
  fourLegs(g, 0.17, 0.16, S - 0.025, 0.05, dark)
  // back: two posts + two slats
  for (const sx of [-0.17, 0.17]) box(g, sx, S + 0.24, -0.18, 0.05, 0.5, 0.05, dark)
  for (const by of [S + 0.16, S + 0.34]) box(g, 0, by, -0.18, 0.34, 0.06, 0.03, wood)
  return g
}

// ── 9. Carved Armchair ───────────────────────────────────────────────────────
const buildArmchair = (): THREE.Group => {
  const g = grp()
  const oak = tex('furniture-wood')
  const dark = tex('wood-dark')
  const S = 0.46
  box(g, 0, S, 0, 0.56, 0.08, 0.5, oak) // seat frame
  box(g, 0, S + 0.03, 0, 0.5, 0.05, 0.44, texD('cloth-red')) // cushion
  for (const sx of [-0.24, 0.24]) for (const sz of [-0.22, 0.22]) turnedLeg(g, sx, sz, S - 0.04, 0.05, dark)
  // tall padded back
  for (const sx of [-0.26, 0.26]) box(g, sx, S + 0.36, -0.24, 0.06, 0.72, 0.06, dark) // back posts
  box(g, 0, S + 0.7, -0.24, 0.58, 0.1, 0.06, oak) // carved crest rail
  plane(g, 0, S + 0.4, -0.2, 0.46, 0.6, texD('cloth-red')) // back panel
  // armrests
  for (const sx of [-0.28, 0.28]) {
    box(g, sx, S + 0.24, 0.02, 0.06, 0.36, 0.06, dark) // front arm post
    box(g, sx, S + 0.26, -0.1, 0.07, 0.05, 0.42, oak) // arm rail
    sphere(g, sx, S + 0.29, 0.2, 0.045, oak) // scroll cap
  }
  return g
}

// ── 10. Small Shelf ──────────────────────────────────────────────────────────
const buildShelfSmall = (): THREE.Group => {
  const g = grp()
  const wood = tex('wood-plank', 1, 2)
  const dark = tex('wood-dark')
  const W = 0.7, H = 0.7, D = 0.28
  for (const sx of [-W / 2 + 0.03, W / 2 - 0.03]) box(g, sx, H / 2, 0, 0.05, H, D, wood) // sides
  box(g, 0, H, 0, W, 0.04, D, wood) // top
  for (const sy of [0.02, 0.36, H]) box(g, 0, sy, 0, W - 0.06, 0.04, D - 0.02, dark) // shelves
  plane(g, 0, H / 2, -D / 2 + 0.01, W - 0.06, H - 0.04, dark) // back
  bottle(g, -0.18, 0.06, 0.02, 0x33512f)
  bottle(g, -0.05, 0.06, 0.02, 0x6b3b1c)
  box(g, 0.16, 0.11, 0.02, 0.14, 0.14, 0.14, tex('ceramic-jug')) // pot
  bookStack(g, -0.08, 0.4, 0, 2)
  return g
}

// ── 11. Medium Shelf ─────────────────────────────────────────────────────────
const buildShelfMedium = (): THREE.Group => {
  const g = grp()
  const wood = tex('wood-plank', 1, 3)
  const dark = tex('wood-dark')
  const W = 0.9, H = 1.2, D = 0.32
  for (const sx of [-W / 2 + 0.03, W / 2 - 0.03]) box(g, sx, H / 2, 0, 0.05, H, D, wood)
  box(g, 0, H, 0, W, 0.04, D, wood) // top
  const levels = [0.02, 0.32, 0.62, 0.92]
  for (const sy of levels) box(g, 0, sy, 0, W - 0.06, 0.04, D - 0.02, dark)
  plane(g, 0, H / 2, -D / 2 + 0.01, W - 0.06, H - 0.04, dark)
  // stock a couple of levels
  bottle(g, -0.24, 0.06, 0.02, 0x2f4a2f); bottle(g, -0.1, 0.06, 0.02, 0x6b3b1c)
  box(g, 0.2, 0.13, 0.02, 0.16, 0.18, 0.18, tex('ceramic-jug'))
  bookStack(g, -0.1, 0.36, 0, 3)
  cyl(g, 0.22, 0.42, 0.02, 0.08, 0.09, 0.16, 12, tex('ceramic-jug')) // jug
  bottle(g, 0.0, 0.66, 0.02, 0x5a1e60)
  return g
}

// ── 12. Big Stocked Shelf ────────────────────────────────────────────────────
const buildShelfBig = (): THREE.Group => {
  const g = grp()
  const wood = tex('wood-plank', 1, 4)
  const dark = tex('wood-dark')
  const W = 1.3, H = 1.9, D = 0.36
  for (const sx of [-W / 2 + 0.04, W / 2 - 0.04]) box(g, sx, H / 2, 0, 0.06, H, D, wood)
  box(g, 0, H, 0, W, 0.05, D, wood) // top
  box(g, 0, 0.03, 0, W, 0.06, D, wood) // base plinth
  box(g, 0, H / 2, 0, 0.05, H, D - 0.03, dark) // central divider
  plane(g, 0, H / 2, -D / 2 + 0.01, W - 0.08, H, dark) // back panel
  const levels = [0.08, 0.46, 0.84, 1.22, 1.6]
  for (const sy of levels) box(g, 0, sy, 0, W - 0.08, 0.04, D - 0.03, dark)
  // stock every shelf across both bays
  for (let li = 0; li < levels.length - 1; li++) {
    const y = levels[li]! + 0.02
    for (const bay of [-0.32, 0.32]) {
      const seed = (li + (bay > 0 ? 3 : 0))
      if (seed % 3 === 0) {
        bottle(g, bay - 0.14, y, 0.03, 0x33512f); bottle(g, bay - 0.02, y, 0.03, 0x6b3b1c)
        box(g, bay + 0.16, y + 0.09, 0.03, 0.16, 0.18, 0.18, tex('ceramic-jug'))
      } else if (seed % 3 === 1) {
        bookStack(g, bay, y, 0.02, 3)
        cyl(g, bay + 0.2, y + 0.09, 0.03, 0.07, 0.09, 0.18, 12, tex('ceramic-jug'))
      } else {
        cyl(g, bay - 0.12, y + 0.1, 0.03, 0.08, 0.1, 0.2, 12, tex('ceramic-jug')) // jug
        box(g, bay + 0.12, y + 0.08, 0.03, 0.18, 0.16, 0.16, tex('ceramic-jug')) // pot
        bottle(g, bay + 0.02, y, 0.03, 0x5a1e60)
      }
    }
  }
  return g
}

// ── 13. Chest of Drawers / Dresser ───────────────────────────────────────────
const buildDresser = (): THREE.Group => {
  const g = grp()
  const oak = tex('furniture-wood', 2, 2)
  const dark = tex('wood-dark')
  const W = 1.0, H = 1.05, D = 0.5
  box(g, 0, H / 2, 0, W, H, D, oak) // carcass
  box(g, 0, H + 0.03, 0, W + 0.06, 0.06, D + 0.06, oak) // overhanging top
  for (const sx of [-W / 2, W / 2]) box(g, sx, 0.06, D / 2 - 0.05, 0.1, 0.12, 0.1, dark) // bracket feet
  // three drawer fronts with brass pulls
  const rows = [0.24, 0.54, 0.84]
  for (const ry of rows) {
    box(g, 0, ry, D / 2 + 0.005, W - 0.1, 0.24, 0.02, dark) // front panel
    box(g, 0, ry, D / 2 + 0.02, W - 0.16, 0.2, 0.01, oak) // inset
    for (const hx of [-0.2, 0.2]) sphere(g, hx, ry, D / 2 + 0.04, 0.03, tex('gold-plate')) // pulls
  }
  // a jug + candle sitting on top
  cyl(g, -0.28, H + 0.15, 0, 0.09, 0.11, 0.2, 12, tex('ceramic-jug'))
  cyl(g, 0.2, H + 0.14, 0, 0.03, 0.035, 0.16, 10, tex('candle-wax'))
  cone(g, 0.2, H + 0.25, 0, 0.02, 0.05, 6, flat(0xffb347)) // flame
  return g
}

// ── 14. Round Carpet ─────────────────────────────────────────────────────────
const buildRoundCarpet = (): THREE.Group => {
  const g = grp()
  const disc = cyl(g, 0, 0.008, 0, 0.9, 0.9, 0.016, 40, texD('carpet-red', 1, 1))
  void disc
  cyl(g, 0, 0.017, 0, 0.72, 0.72, 0.004, 40, texD('cloth-red', 3, 3)) // inner medallion band
  return g
}

// ── 15. Rectangular Rug ──────────────────────────────────────────────────────
const buildRug = (): THREE.Group => {
  const g = grp()
  const rug = plane(g, 0, 0.008, 0, 1.6, 1.0, texD('carpet-red', 3, 2))
  rug.rotation.x = -Math.PI / 2
  const border = plane(g, 0, 0.012, 0, 1.36, 0.78, texD('tapestry', 2, 1)) // woven border inlay
  border.rotation.x = -Math.PI / 2
  // fringed ends
  for (const ez of [-0.5, 0.5]) box(g, 0, 0.006, ez, 1.6, 0.004, 0.05, texD('linen', 4, 1))
  return g
}

// ── 16. Wall Tapestry ────────────────────────────────────────────────────────
const buildTapestry = (): THREE.Group => {
  const g = grp()
  const iron = tex('iron-forge')
  const rodY = 2.15
  const rod = cyl(g, 0, rodY, 0, 0.035, 0.035, 1.5, 10, iron) // hanging rod
  rod.rotation.z = Math.PI / 2
  for (const sx of [-0.72, 0.72]) sphere(g, sx, rodY, 0, 0.05, tex('gold-plate')) // finials
  // two support brackets down to the "wall" plane at back
  for (const sx of [-0.6, 0.6]) box(g, sx, rodY, -0.06, 0.04, 0.04, 0.12, iron)
  // the hanging cloth
  plane(g, 0, rodY - 0.7 - 0.03, -0.05, 1.3, 1.5, texD('tapestry', 1, 1))
  // weighted, slightly flared bottom hem
  box(g, 0, rodY - 1.44, -0.05, 1.34, 0.05, 0.02, texD('cloth-red', 4, 1))
  for (const tx of [-0.5, 0, 0.5]) cone(g, tx, rodY - 1.5, -0.05, 0.04, 0.1, 6, tex('gold-plate')) // tassels
  return g
}

// ── 17. Leather-Drying Stand ─────────────────────────────────────────────────
const buildLeatherStand = (): THREE.Group => {
  const g = grp()
  const wood = tex('wood-dark')
  const hide = texD('leather', 1, 1)
  // upright rectangular frame on two feet
  for (const sx of [-0.7, 0.7]) {
    box(g, sx, 0.9, 0, 0.08, 1.8, 0.08, wood) // posts
    box(g, sx, 0.04, 0, 0.16, 0.08, 0.5, wood) // foot
  }
  box(g, 0, 1.78, 0, 1.48, 0.08, 0.08, wood) // top crossbar
  box(g, 0, 0.9, 0, 1.48, 0.06, 0.06, wood) // mid bar
  // stretched hide hanging in the frame (irregular via two panels)
  plane(g, 0, 1.28, 0.02, 1.15, 0.92, hide)
  plane(g, -0.02, 0.55, 0.02, 0.9, 0.72, hide) // lower hide
  // lacing pegs along the top
  for (let i = -3; i <= 3; i++) {
    const peg = cyl(g, i * 0.2, 1.78, 0.05, 0.012, 0.012, 0.1, 5, wood)
    peg.rotation.x = Math.PI / 2
  }
  return g
}

// ── 18. Kitchen Counter ──────────────────────────────────────────────────────
const buildKitchenCounter = (): THREE.Group => {
  const g = grp()
  const oak = tex('furniture-wood', 3, 1)
  const dark = tex('wood-dark')
  const iron = tex('iron-forge')
  const H = 0.86, W = 1.6, D = 0.6
  box(g, 0, H, 0, W, 0.08, D, oak) // worktop
  box(g, 0, (H - 0.08) / 2, -0.02, W - 0.1, H - 0.08, D - 0.12, dark) // cabinet body
  for (const sx of [-W / 2 + 0.06, W / 2 - 0.06]) for (const sz of [-D / 2 + 0.06, D / 2 - 0.06]) leg(g, sx, sz, 0.12, 0.08, dark)
  box(g, 0, 0.5, D / 2 - 0.06, 0.5, 0.4, 0.02, oak) // cupboard door
  sphere(g, 0.18, 0.5, D / 2 - 0.04, 0.025, tex('gold-plate')) // door knob
  // pots & pans on the worktop
  cyl(g, -0.5, H + 0.1, -0.05, 0.14, 0.12, 0.2, 16, iron) // big pot
  cyl(g, -0.5, H + 0.2, -0.05, 0.15, 0.14, 0.02, 16, iron) // lid
  cyl(g, -0.16, H + 0.05, 0.12, 0.13, 0.13, 0.05, 18, iron) // frying pan
  const panHandle = cyl(g, 0.06, H + 0.05, 0.22, 0.015, 0.015, 0.22, 6, iron)
  panHandle.rotation.x = Math.PI / 2
  cyl(g, 0.3, H + 0.09, -0.1, 0.09, 0.11, 0.18, 12, tex('ceramic-jug')) // jug
  // a cutting board with knives
  box(g, 0.55, H + 0.05, 0.1, 0.3, 0.03, 0.22, tex('wood-plank'))
  for (const kx of [0.48, 0.6]) {
    box(g, kx, H + 0.075, 0.05, 0.03, 0.01, 0.16, flat(0xd9dde3)) // blade
    box(g, kx, H + 0.075, 0.16, 0.02, 0.02, 0.06, dark) // handle
  }
  // hanging utensil rail along the back
  box(g, 0, H + 0.32, -D / 2 + 0.04, W - 0.2, 0.03, 0.03, iron)
  for (const ux of [-0.5, -0.2, 0.1, 0.4]) box(g, ux, H + 0.2, -D / 2 + 0.05, 0.06, 0.22, 0.02, iron) // ladles
  return g
}

// ── 19. Roast on the Spit (over fire) ────────────────────────────────────────
const buildSpitRoast = (): THREE.Group => {
  const g = grp()
  const iron = tex('iron-forge')
  const wood = tex('wood-dark')
  const meat = tex('roast-meat', 2, 1)
  // ring of stones + ember bed
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2
    sphere(g, Math.cos(a) * 0.42, 0.06, Math.sin(a) * 0.42, 0.1, tex('wall-stone'), 8, 6)
  }
  cyl(g, 0, 0.03, 0, 0.4, 0.4, 0.04, 20, flat(0xff5a1e)) // ember bed
  // two Y-shaped uprights holding the spit rod
  for (const sx of [-0.6, 0.6]) {
    box(g, sx, 0.35, 0, 0.06, 0.7, 0.06, wood) // post
    const y1 = box(g, sx, 0.68, 0.06, 0.05, 0.22, 0.05, wood); y1.rotation.x = 0.5
    const y2 = box(g, sx, 0.68, -0.06, 0.05, 0.22, 0.05, wood); y2.rotation.x = -0.5
  }
  // spit rod through the roast
  const rod = cyl(g, 0, 0.72, 0, 0.02, 0.02, 1.5, 8, iron)
  rod.rotation.z = Math.PI / 2
  box(g, 0.74, 0.72, 0, 0.14, 0.03, 0.03, iron) // crank
  const grip = cyl(g, 0.82, 0.72, 0.06, 0.02, 0.02, 0.12, 6, wood); grip.rotation.x = Math.PI / 2
  // the roast: barrel body + drumstick ends
  const body = cyl(g, 0, 0.72, 0, 0.17, 0.17, 0.5, 16, meat); body.rotation.z = Math.PI / 2
  sphere(g, -0.28, 0.72, 0, 0.14, meat, 12, 10)
  sphere(g, 0.28, 0.72, 0, 0.14, meat, 12, 10)
  // animated cook-fire under the roast
  buildFire(g, 0, 0, 0.42).position.y = 0.04
  return g
}

// ── 20. Food-Laden Dining Table ──────────────────────────────────────────────
const buildFeastTable = (): THREE.Group => {
  const g = grp()
  const oak = tex('furniture-wood', 2, 1)
  const dark = tex('wood-dark')
  const H = 0.78
  box(g, 0, H, 0, 1.8, 0.08, 0.95, oak) // top
  box(g, 0, H - 0.06, 0, 1.7, 0.05, 0.85, dark)
  fourLegs(g, 0.78, 0.36, H - 0.08, 0.1, dark)
  box(g, 0, 0.24, 0, 1.5, 0.06, 0.08, dark) // stretcher
  const y = H + 0.04
  // a linen cloth strip
  const cloth = plane(g, 0, H + 0.05, 0, 0.6, 0.9, texD('linen', 2, 2)); cloth.rotation.x = -Math.PI / 2
  // roast platter (gold plate + roast-meat joint)
  cyl(g, 0, y + 0.02, 0, 0.22, 0.24, 0.03, 20, tex('gold-plate'))
  sphere(g, 0, y + 0.1, 0, 0.14, tex('roast-meat', 1, 1), 12, 10).scale.set(1.3, 0.8, 1.0)
  // a whole roast bird on the left
  cyl(g, -0.55, y + 0.04, 0.1, 0.12, 0.11, 0.16, 14, tex('roast-meat')).rotation.z = Math.PI / 2
  // bread loaves
  for (const bx of [0.5, 0.62]) sphere(g, bx, y + 0.04, -0.2, 0.09, tex('roast-meat', 1, 1), 10, 8).scale.set(1.4, 0.7, 0.9)
  // jug + goblets
  cyl(g, 0.55, y + 0.12, 0.2, 0.1, 0.12, 0.24, 12, tex('ceramic-jug'))
  goblet(g, -0.6, y, -0.25, true)
  goblet(g, 0.3, y, 0.28, false)
  goblet(g, -0.2, y, 0.3, false)
  // a bowl of fruit
  cyl(g, -0.4, y + 0.04, -0.28, 0.12, 0.08, 0.08, 14, tex('ceramic-jug'))
  for (const [fx, fz] of [[-0.44, -0.28], [-0.36, -0.3], [-0.4, -0.24]] as const)
    sphere(g, fx, y + 0.11, fz, 0.04, flat(0x8a2a2a))
  return g
}

// ── 21. Coat / Armor Rack ────────────────────────────────────────────────────
const buildArmorRack = (): THREE.Group => {
  const g = grp()
  const wood = tex('wood-dark')
  const iron = tex('iron-forge')
  const gold = tex('gold-plate')
  // splayed base + central post
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4
    const f = box(g, Math.cos(a) * 0.22, 0.05, Math.sin(a) * 0.22, 0.4, 0.08, 0.1, wood)
    f.rotation.y = a
  }
  cyl(g, 0, 1.0, 0, 0.05, 0.06, 2.0, 12, wood) // post
  box(g, 0, 1.55, 0, 0.9, 0.06, 0.06, wood) // shoulder crossbar
  for (const sx of [-0.45, 0.45]) sphere(g, sx, 1.55, 0, 0.05, wood) // peg caps
  // a breastplate hung on the crossbar
  const chest = sphere(g, 0, 1.28, 0.14, 0.28, gold, 14, 10)
  chest.scale.set(1.0, 1.1, 0.55)
  box(g, 0, 1.5, 0.12, 0.5, 0.14, 0.16, gold) // pauldron band
  // a hanging cloak (linen) behind
  plane(g, 0, 1.05, -0.16, 0.7, 0.95, texD('linen', 1, 1))
  // a helmet crowning the post
  sphere(g, 0, 1.98, 0, 0.13, iron, 14, 10)
  box(g, 0, 1.9, 0.1, 0.06, 0.16, 0.06, iron) // nasal guard
  // a sheathed sword leaning against it
  const scabbard = cyl(g, 0.36, 0.7, 0.2, 0.03, 0.035, 1.2, 8, tex('leather'))
  scabbard.rotation.x = 0.15; scabbard.rotation.z = 0.2
  box(g, 0.32, 1.28, 0.14, 0.2, 0.04, 0.05, gold) // crossguard
  return g
}

// ── 22. Wash Basin + Jug ─────────────────────────────────────────────────────
const buildWashBasin = (): THREE.Group => {
  const g = grp()
  const wood = tex('wood-dark')
  const ceramic = tex('ceramic-jug')
  const H = 0.82
  // three-legged wooden washstand
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2
    const l = cyl(g, Math.cos(a) * 0.24, H / 2, Math.sin(a) * 0.24, 0.03, 0.04, H, 8, wood)
    l.rotation.z = -Math.cos(a) * 0.14; l.rotation.x = Math.sin(a) * 0.14
  }
  for (let i = 0; i < 3; i++) { // apron ring
    const a = (i / 3) * Math.PI * 2 + Math.PI / 3
    const r = box(g, Math.cos(a) * 0.22, H - 0.06, Math.sin(a) * 0.22, 0.34, 0.05, 0.04, wood)
    r.rotation.y = a + Math.PI / 2
  }
  cyl(g, 0, H, 0, 0.34, 0.32, 0.04, 24, wood) // stand top ring
  // the ceramic basin
  cyl(g, 0, H + 0.1, 0, 0.32, 0.2, 0.14, 24, ceramic) // bowl
  cyl(g, 0, H + 0.17, 0, 0.32, 0.3, 0.03, 24, ceramic) // rim
  cyl(g, 0, H + 0.12, 0, 0.26, 0.26, 0.005, 24, flat(0x2a4a52)) // water
  // the ewer / jug standing in the basin
  sphere(g, 0.1, H + 0.22, 0, 0.1, ceramic, 12, 10) // belly
  cyl(g, 0.1, H + 0.34, 0, 0.05, 0.07, 0.14, 12, ceramic) // neck
  cyl(g, 0.1, H + 0.42, 0.04, 0.05, 0.05, 0.03, 12, ceramic) // spout lip
  const handle = cyl(g, 0.02, H + 0.33, 0, 0.012, 0.012, 0.16, 6, ceramic)
  handle.rotation.z = -0.5
  // a folded linen towel over the rim
  const towel = plane(g, -0.28, H + 0.05, 0.1, 0.2, 0.34, texD('linen', 1, 1))
  towel.rotation.z = 0.2
  return g
}

// ── 23. Bar / Reception Counter (guild + tavern) ─────────────────────────────
const buildBarCounter = (): THREE.Group => {
  const g = grp()
  const oak = tex('furniture-wood', 3, 1)
  const dark = tex('wood-dark')
  const plank = tex('wood-plank', 4, 1)
  const brass = tex('gold-plate')
  const ceramic = tex('ceramic-jug')
  const W = 3.2, D = 0.72, H = 1.12
  box(g, 0, (H - 0.12) / 2, -0.03, W - 0.06, H - 0.12, D - 0.16, dark) // carcass
  box(g, 0, (H - 0.14) / 2, D / 2 - 0.02, W, H - 0.14, 0.06, plank) // planked front face
  for (const px of [-W / 2 + 0.35, -W / 6, W / 6, W / 2 - 0.35]) box(g, px, (H - 0.14) / 2, D / 2 + 0.01, 0.07, H - 0.24, 0.03, dark) // panel stiles
  box(g, 0, H, 0, W + 0.18, 0.1, D + 0.16, oak) // worn oak top (overhangs)
  box(g, 0, H - 0.07, D / 2 + 0.06, W + 0.18, 0.06, 0.05, dark) // front-lip shadow line
  box(g, 0, 0.06, D / 2 - 0.01, W - 0.1, 0.12, 0.05, dark) // kick plate
  const rail = cyl(g, 0, 0.16, D / 2 + 0.07, 0.035, 0.035, W - 0.2, 12, brass) // brass foot rail
  rail.rotation.z = Math.PI / 2
  for (const bx of [-W / 2 + 0.3, 0, W / 2 - 0.3]) cyl(g, bx, 0.09, D / 2 + 0.07, 0.028, 0.028, 0.18, 8, brass) // rail feet
  // on the bar: a guild ledger, a service bell, tankards
  box(g, -W / 2 + 0.6, H + 0.06, 0.04, 0.36, 0.05, 0.28, oak); plane(g, -W / 2 + 0.6, H + 0.09, 0.04, 0.3, 0.22, texD('parchment')).rotation.x = -Math.PI / 2
  cyl(g, -W / 2 + 1.2, H + 0.03, 0, 0.09, 0.1, 0.03, 14, dark); sphere(g, -W / 2 + 1.2, H + 0.11, 0, 0.075, brass).scale.set(1, 0.85, 1) // bell
  for (const mx of [W / 2 - 0.5, W / 2 - 0.95]) { cyl(g, mx, H + 0.1, 0.06, 0.07, 0.06, 0.18, 12, ceramic); const h = cyl(g, mx + 0.1, H + 0.1, 0.06, 0.012, 0.012, 0.13, 6, ceramic); h.rotation.x = Math.PI / 2 } // tankards + handles
  return g
}

// ── 24. Quest / Notice Board ─────────────────────────────────────────────────
const buildNoticeBoard = (): THREE.Group => {
  const g = grp()
  const dark = tex('wood-dark')
  const oak = tex('furniture-wood')
  const W = 2.2
  for (const sx of [-1, 1]) box(g, sx * (W / 2 - 0.12), 1.05, 0, 0.16, 2.1, 0.16, dark) // posts
  box(g, 0, 1.72, 0, W, 1.5, 0.13, oak) // frame
  box(g, 0, 1.72, 0.075, W - 0.26, 1.28, 0.03, tex('leather')) // cork/leather backing
  // pinned parchment notices (varied, slightly rotated) with red wax pins
  const notes: Array<[number, number, number, number, number]> = [[-0.6, 2.0, 0.5, 0.62, 0.08], [0.55, 2.06, 0.46, 0.58, -0.1], [-0.1, 1.72, 0.52, 0.6, 0.04], [0.6, 1.56, 0.48, 0.56, 0.12], [-0.55, 1.42, 0.5, 0.62, -0.07], [0.06, 1.34, 0.44, 0.5, 0.05]]
  for (const [nx, ny, nw, nh, rz] of notes) {
    plane(g, nx, ny, 0.1, nw, nh, texD('parchment')).rotation.z = rz
    sphere(g, nx, ny + nh / 2 - 0.05, 0.12, 0.022, flat(0x8a2a2a)) // wax pin
  }
  box(g, 0, 2.52, 0, W + 0.34, 0.16, 0.36, dark) // little shingled cap
  box(g, 0, 2.62, 0, W + 0.1, 0.08, 0.42, tex('wood-dark')) // ridge
  return g
}

// ── 24. Hunting Trophy (wall-mounted stag skull + antlers on an oak shield) ───
const buildHuntTrophy = (): THREE.Group => {
  const g = grp()
  const oak = tex('wood-dark')
  const bone = tex('bone-white')
  const brass = tex('gold-plate')
  const my = 2.3 // mounted high on the wall
  // heater-shaped oak shield plaque: main body + a 45°-turned lower point
  box(g, 0, my, -0.06, 1.06, 1.15, 0.09, oak)
  const point = box(g, 0, my - 0.72, -0.06, 0.62, 0.62, 0.09, oak); point.rotation.z = Math.PI / 4
  box(g, 0, my + 0.02, 0.0, 0.9, 1.0, 0.03, brass) // gilt border, slightly proud
  box(g, 0, my + 0.02, 0.02, 0.78, 0.88, 0.03, oak) // recessed inner field
  for (const ex of [-1, 1]) for (const ey of [-1, 1]) sphere(g, ex * 0.46, my + ey * 0.5, 0.04, 0.045, brass) // rivets
  // stag skull: cranium + snout + eye sockets + nose
  sphere(g, 0, my + 0.12, 0.18, 0.19, bone)
  box(g, 0, my - 0.16, 0.22, 0.22, 0.36, 0.2, bone)
  for (const ex of [-1, 1]) sphere(g, ex * 0.085, my + 0.11, 0.3, 0.05, flat(0x140d08)) // eye sockets
  box(g, 0, my - 0.36, 0.27, 0.11, 0.13, 0.13, flat(0x1c120a)) // nose
  // a pair of branching antlers, built on the right then mirrored to the left
  const ra = grp()
  const beam = (x: number, y: number, len: number, tilt: number, r0 = 0.03, r1 = 0.05): void => {
    const c = cyl(ra, x, y, 0.2, r0, r1, len, 6, bone); c.rotation.z = -tilt
  }
  beam(0.22, my + 0.42, 0.62, 0.7)   // main beam, sweeping up-out
  beam(0.48, my + 0.86, 0.5, 0.35)   // upper continuation
  beam(0.32, my + 0.66, 0.34, 1.15)  // brow tine
  beam(0.5, my + 0.62, 0.36, 1.4)    // bez tine
  beam(0.66, my + 1.02, 0.3, 0.55)   // top fork
  g.add(ra)
  const la = ra.clone(); la.scale.x = -1; g.add(la)
  return g
}

// ── registry ─────────────────────────────────────────────────────────────────
export const HOUSEHOLD_PROPS: G2Prop[] = [
  { id: 'huntTrophy', name: 'Hunting Trophy', usage: 'A mounted stag trophy on an oak shield.', kind: 'decor', category: 'decor', footprint: 0.7, build: buildHuntTrophy },
  { id: 'plankTable', name: 'Plank Table', usage: 'A rough peasant table of gapped planks.', kind: 'decor', category: 'tables', footprint: 0.75, build: buildPlankTable },
  { id: 'banquetTable', name: 'Banquet Table', usage: 'A heavy long table for the great hall.', kind: 'decor', category: 'tables', footprint: 1.4, build: buildBanquetTable },
  { id: 'roundTable', name: 'Round Table', usage: 'A pedestal table for a cosy corner.', kind: 'decor', category: 'tables', footprint: 0.65, build: buildRoundTable },
  { id: 'nobleTable', name: 'Noble Table', usage: 'A fine table dressed with a cloth runner and goblets.', kind: 'decor', category: 'tables', footprint: 0.95, build: buildNobleTable },
  { id: 'writingDesk', name: 'Writing Desk', usage: 'Pen letters at the slanted desk.', kind: 'mob', category: 'tables', footprint: 0.6, build: buildWritingDesk },
  { id: 'stool', name: 'Stool', usage: 'A small three-legged stool.', kind: 'decor', category: 'seating', footprint: 0.25, build: buildStool },
  { id: 'benchLong', name: 'Bench', usage: 'A long plank bench for many to sit.', kind: 'decor', category: 'seating', footprint: 0.8, build: buildBench },
  { id: 'chairSimple', name: 'Chair', usage: 'A plain slat-backed wooden chair.', kind: 'decor', category: 'seating', footprint: 0.3, build: buildChair },
  { id: 'armchair', name: 'Carved Armchair', usage: 'A cushioned, carved armchair of note.', kind: 'decor', category: 'seating', footprint: 0.4, build: buildArmchair },
  { id: 'shelfSmall', name: 'Small Shelf', usage: 'A short shelf for a few oddments.', kind: 'decor', category: 'shelving', footprint: 0.4, build: buildShelfSmall },
  { id: 'shelfMedium', name: 'Medium Shelf', usage: 'A standing shelf of pots and books.', kind: 'decor', category: 'shelving', footprint: 0.5, build: buildShelfMedium },
  { id: 'shelfBig', name: 'Big Shelf', usage: 'A tall shelf stocked with pots, bottles and books.', kind: 'decor', category: 'shelving', footprint: 0.7, build: buildShelfBig },
  { id: 'dresser', name: 'Chest of Drawers', usage: 'Stow clothes and oddments in the drawers.', kind: 'mob', category: 'storage', footprint: 0.6, build: buildDresser },
  { id: 'roundCarpet', name: 'Round Carpet', usage: 'A woven round carpet for the floor.', kind: 'decor', category: 'decor', footprint: 0.9, build: buildRoundCarpet },
  { id: 'rug', name: 'Rug', usage: 'A rectangular woven rug.', kind: 'decor', category: 'decor', footprint: 0.9, build: buildRug },
  { id: 'tapestry', name: 'Wall Tapestry', usage: 'A hanging tapestry to warm a stone wall.', kind: 'decor', category: 'decor', footprint: 0.8, build: buildTapestry },
  { id: 'leatherStand', name: 'Leather-Drying Stand', usage: 'A frame for curing hides into leather.', kind: 'decor', category: 'crafting', footprint: 0.8, build: buildLeatherStand },
  { id: 'kitchenCounter', name: 'Kitchen Counter', usage: 'Prepare food among pots, pans and knives.', kind: 'mob', category: 'kitchen', footprint: 0.9, build: buildKitchenCounter },
  { id: 'spitRoast', name: 'Spit Roast', usage: 'Turn a roast over the cook-fire.', kind: 'mob', category: 'kitchen', footprint: 0.8, build: buildSpitRoast },
  { id: 'feastTable', name: 'Feast Table', usage: 'A dining table laden with a feast.', kind: 'decor', category: 'tables', footprint: 1.0, build: buildFeastTable },
  { id: 'armorRack', name: 'Armor Rack', usage: 'A stand hung with armour and a cloak.', kind: 'decor', category: 'arms', footprint: 0.5, build: buildArmorRack },
  { id: 'washBasin', name: 'Wash Basin', usage: 'A washstand with a ceramic basin and ewer.', kind: 'decor', category: 'decor', footprint: 0.45, build: buildWashBasin },
  { id: 'barCounter', name: 'Bar Counter', usage: 'A long bar counter with a brass foot rail — the guild reception.', kind: 'decor', category: 'kitchen', footprint: 1.6, build: buildBarCounter },
  { id: 'noticeBoard', name: 'Quest Board', usage: 'A notice board pinned with quest parchments.', kind: 'decor', category: 'decor', footprint: 1.0, build: buildNoticeBoard }
]
