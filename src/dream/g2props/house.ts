import * as THREE from 'three'
import { type G2Prop, flat, tex, grp, box, cyl, cone, sphere } from './kit'
import { BOOK_TINTS, bookMat } from './household'
import { buildFire } from '../fireMesh'

/**
 * Gothic-2-inspired HOUSE / interior prop library — furniture and hearth
 * fittings for peasant huts, taverns and lordly halls. Each builder returns a
 * THREE.Group whose LOCAL ORIGIN sits on the floor (y = 0 = ground, +z = front,
 * centered on x). Reinterpreted from memory of G2 interiors — never the
 * original assets.
 */

// ── shared material factories (textures are cached in textures.ts) ──
const oak = (): THREE.Material => tex('furniture-wood')
const walnut = (): THREE.Material => tex('wood-dark')
const linen = (): THREE.Material => tex('linen')
const red = (): THREE.Material => tex('cloth-red')
const stone = (): THREE.Material => tex('wall-stone')
const brick = (): THREE.Material => tex('brick-firebox')
const iron = (): THREE.Material => tex('iron-forge')
const parchment = (): THREE.Material => tex('parchment')
const wax = (): THREE.Material => tex('candle-wax')
const ceramic = (): THREE.Material => tex('ceramic-jug')
const gold = (): THREE.Material => flat(0xcaa23a)

// ── small shared sub-builders ──

/** An animated volumetric flame; `s` is the fire scale (buildFire units). */
const flame = (g: THREE.Object3D, x: number, y: number, z: number, s = 0.1): void => {
  buildFire(g, x, z, s).position.y = y
}

/** A wax candle (upright cylinder) with a lit, animated flame on top. */
const candle = (
  g: THREE.Object3D, x: number, y: number, z: number, h = 0.16, r = 0.028, fs = 0.08
): void => {
  cyl(g, x, y + h / 2, z, r, r, h, 8, wax())
  flame(g, x, y + h + 0.01, z, fs)
}

// ═══════════════════════════════════════════════════════════════════════════
// 1. BED
// ═══════════════════════════════════════════════════════════════════════════
const buildBed = (): THREE.Group => {
  const g = grp()
  const L = 2.0 // length along z, head at -z (back)
  const W = 1.1 // width along x
  const frameY = 0.34
  const railT = 0.1
  // side + end rails
  box(g, -W / 2 + 0.05, frameY, 0, 0.1, 0.16, L, oak())
  box(g, W / 2 - 0.05, frameY, 0, 0.1, 0.16, L, oak())
  box(g, 0, frameY, L / 2 - 0.05, W, 0.16, 0.1, oak())
  box(g, 0, frameY, -L / 2 + 0.05, W, 0.16, 0.1, oak())
  // corner posts — taller at the head (-z)
  const post = (x: number, z: number, h: number): void => {
    box(g, x, h / 2, z, 0.12, h, 0.12, oak())
    box(g, x, h + 0.03, z, 0.14, 0.06, 0.14, oak()) // finial cap
  }
  post(-W / 2 + 0.06, -L / 2 + 0.06, 1.0)
  post(W / 2 - 0.06, -L / 2 + 0.06, 1.0)
  post(-W / 2 + 0.06, L / 2 - 0.06, 0.62)
  post(W / 2 - 0.06, L / 2 - 0.06, 0.62)
  // headboard panel between the tall head posts
  box(g, 0, 0.72, -L / 2 + 0.06, W - 0.14, 0.44, 0.06, oak())
  box(g, 0, 0.72, -L / 2 + 0.02, W - 0.34, 0.3, 0.03, walnut()) // inset detail
  // linen mattress
  box(g, 0, frameY + 0.14, 0.05, W - 0.14, 0.14, L - 0.2, linen())
  // red quilt over the foot two-thirds
  box(g, 0, frameY + 0.24, 0.42, W - 0.1, 0.08, L * 0.62, red())
  box(g, 0, frameY + 0.2, L / 2 - 0.12, W - 0.08, 0.12, 0.14, red()) // fold at the foot
  // pillow at the head
  box(g, 0, frameY + 0.24, -L / 2 + 0.34, W - 0.34, 0.1, 0.32, linen())
  return g
}

// ═══════════════════════════════════════════════════════════════════════════
// 2. CHAIR
// ═══════════════════════════════════════════════════════════════════════════
const buildChair = (): THREE.Group => {
  const g = grp()
  const s = 0.44 // seat size
  const seatY = 0.46
  const leg = (x: number, z: number, h: number): void => { cyl(g, x, h / 2, z, 0.028, 0.032, h, 8, oak()) }
  const hx = s / 2 - 0.04
  leg(-hx, -hx, seatY)
  leg(hx, -hx, seatY)
  leg(-hx, hx, seatY)
  leg(hx, hx, seatY)
  // seat
  box(g, 0, seatY, 0, s, 0.05, s, oak())
  // back uprights (rise from the rear legs, -z)
  const backH = 0.5
  box(g, -hx, seatY + backH / 2, -hx, 0.05, backH, 0.05, oak())
  box(g, hx, seatY + backH / 2, -hx, 0.05, backH, 0.05, oak())
  // slatted back
  for (let i = 0; i < 3; i++) {
    box(g, 0, seatY + 0.14 + i * 0.15, -hx, s - 0.06, 0.07, 0.03, oak())
  }
  return g
}

// ═══════════════════════════════════════════════════════════════════════════
// 3. THRONE
// ═══════════════════════════════════════════════════════════════════════════
const buildThrone = (): THREE.Group => {
  const g = grp()
  const w = 0.9
  const d = 0.8
  const seatY = 0.52
  // heavy plinth base
  box(g, 0, 0.08, 0, w + 0.16, 0.16, d + 0.16, walnut())
  // seat block
  box(g, 0, seatY, 0, w, 0.16, d, walnut())
  // side arms / uprights
  const side = (x: number): void => {
    box(g, x, seatY + 0.02, 0, 0.14, 0.9, d, walnut())
    box(g, x, seatY + 0.5, 0.1, 0.16, 0.14, d - 0.2, walnut()) // armrest cap
    cyl(g, x, seatY + 0.44, d / 2 - 0.08, 0.06, 0.06, 0.12, 10, gold()) // arm knob
  }
  side(-w / 2 - 0.02)
  side(w / 2 + 0.02)
  // tall carved back
  box(g, 0, seatY + 0.9, -d / 2 + 0.07, w, 1.4, 0.14, walnut())
  // gold trim on the back
  box(g, 0, seatY + 1.5, -d / 2 + 0.15, w - 0.1, 0.08, 0.04, gold())
  box(g, 0, seatY + 0.28, -d / 2 + 0.15, w - 0.1, 0.06, 0.04, gold())
  // carved crest (peaked top)
  cone(g, 0, seatY + 1.66, -d / 2 + 0.1, 0.34, 0.34, 4, walnut())
  sphere(g, 0, seatY + 1.9, -d / 2 + 0.1, 0.08, gold())
  // red seat + back cushions
  box(g, 0, seatY + 0.14, 0.02, w - 0.18, 0.12, d - 0.16, red())
  box(g, 0, seatY + 0.7, -d / 2 + 0.18, w - 0.2, 0.9, 0.1, red())
  return g
}

// ═══════════════════════════════════════════════════════════════════════════
// 4. PEASANT TABLE
// ═══════════════════════════════════════════════════════════════════════════
const buildTablePeasant = (): THREE.Group => {
  const g = grp()
  const w = 1.6
  const d = 0.9
  const topY = 0.78
  // rough plank top (three planks)
  for (let i = 0; i < 3; i++) {
    box(g, 0, topY, -d / 2 + 0.16 + i * 0.3, w, 0.07, 0.28, oak())
  }
  // trestle legs — angled slab legs at each end
  const trestle = (x: number): void => {
    box(g, x, topY - 0.06, 0, 0.1, 0.06, d - 0.1, oak()) // top cleat
    box(g, x, (topY - 0.12) / 2 + 0.06, d / 2 - 0.14, 0.09, topY - 0.16, 0.12, oak())
    box(g, x, (topY - 0.12) / 2 + 0.06, -d / 2 + 0.14, 0.09, topY - 0.16, 0.12, oak())
    box(g, x, 0.06, 0, 0.12, 0.08, d - 0.08, oak()) // floor foot
  }
  trestle(-w / 2 + 0.16)
  trestle(w / 2 - 0.16)
  // stretcher beam between trestles
  box(g, 0, 0.32, 0, w - 0.4, 0.09, 0.09, oak())
  return g
}

// ═══════════════════════════════════════════════════════════════════════════
// 5. NOBLE TABLE
// ═══════════════════════════════════════════════════════════════════════════
const buildTableRich = (): THREE.Group => {
  const g = grp()
  const w = 1.7
  const d = 0.95
  const topY = 0.78
  // polished top + apron
  box(g, 0, topY, 0, w, 0.08, d, walnut())
  box(g, 0, topY - 0.1, 0, w - 0.12, 0.12, d - 0.12, walnut())
  // turned legs (stacked cylinders + bulge)
  const leg = (x: number, z: number): void => {
    cyl(g, x, 0.34, z, 0.05, 0.06, 0.68, 10, walnut())
    sphere(g, x, 0.5, z, 0.08, walnut())
    sphere(g, x, 0.22, z, 0.07, walnut())
    box(g, x, 0.03, z, 0.14, 0.06, 0.14, walnut()) // foot
  }
  const lx = w / 2 - 0.14
  const lz = d / 2 - 0.14
  leg(-lx, -lz); leg(lx, -lz); leg(-lx, lz); leg(lx, lz)
  // red runner cloth down the middle
  box(g, 0, topY + 0.05, 0, 0.44, 0.03, d + 0.14, red())
  box(g, 0, topY + 0.01, d / 2 + 0.03, 0.44, 0.14, 0.03, red()) // draped front edge
  box(g, 0, topY + 0.01, -d / 2 - 0.03, 0.44, 0.14, 0.03, red()) // draped back edge
  // candlestick on top (left)
  cyl(g, -0.5, topY + 0.1, 0, 0.09, 0.11, 0.04, 10, gold())
  cyl(g, -0.5, topY + 0.2, 0, 0.03, 0.03, 0.18, 8, gold())
  candle(g, -0.5, topY + 0.29, 0, 0.14)
  // goblet on top (right)
  cyl(g, 0.5, topY + 0.09, 0.1, 0.06, 0.03, 0.08, 10, gold())
  cyl(g, 0.5, topY + 0.15, 0.1, 0.02, 0.02, 0.05, 8, gold())
  cyl(g, 0.5, topY + 0.21, 0.1, 0.055, 0.03, 0.09, 10, gold())
  return g
}

// ═══════════════════════════════════════════════════════════════════════════
// 6. BENCH
// ═══════════════════════════════════════════════════════════════════════════
const buildBench = (): THREE.Group => {
  const g = grp()
  const L = 1.7 // length along x
  const d = 0.42
  const seatY = 0.46
  // plank seat
  box(g, 0, seatY, 0, L, 0.07, d, oak())
  // stout slab legs at the ends
  const legX = L / 2 - 0.16
  box(g, -legX, seatY / 2, 0, 0.12, seatY - 0.03, d - 0.06, oak())
  box(g, legX, seatY / 2, 0, 0.12, seatY - 0.03, d - 0.06, oak())
  // stretcher
  box(g, 0, 0.18, 0, L - 0.3, 0.08, 0.08, oak())
  // low back rail along the rear (-z)
  const backH = 0.34
  box(g, -legX, seatY + backH / 2, -d / 2 + 0.05, 0.06, backH, 0.06, oak())
  box(g, legX, seatY + backH / 2, -d / 2 + 0.05, 0.06, backH, 0.06, oak())
  box(g, 0, seatY + backH - 0.05, -d / 2 + 0.05, L - 0.24, 0.1, 0.05, oak())
  return g
}

// ═══════════════════════════════════════════════════════════════════════════
// 7. LECTERN
// ═══════════════════════════════════════════════════════════════════════════
const buildLectern = (): THREE.Group => {
  const g = grp()
  // splayed foot
  box(g, 0, 0.05, 0, 0.5, 0.1, 0.5, oak())
  cone(g, 0, 0.16, 0, 0.28, 0.16, 4, oak())
  // central post
  cyl(g, 0, 0.6, 0, 0.06, 0.07, 0.8, 10, oak())
  sphere(g, 0, 0.4, 0, 0.09, oak()) // turned bulge
  // Slanted podium: the reading surface faces the reader on the +z (front) side,
  // its near edge low and its far edge high. rotation.x = +0.5 tilts the top's
  // normal toward +z (downhill toward the reader); a NEGATIVE angle here tilted
  // it toward −z — the whole reading face pointed away from the front, so every
  // lectern read backwards (and tp()-placed tower lecterns faced into the void).
  const top = 1.06
  const podium = box(g, 0, top, 0, 0.62, 0.05, 0.44, oak())
  podium.rotation.x = 0.5
  // lip to stop the book sliding off the low (front, +z) edge
  const lip = box(g, 0, top - 0.1, 0.19, 0.62, 0.05, 0.04, oak())
  lip.rotation.x = 0.5
  // open book resting on the slope (two parchment leaves + a spine)
  const pageL = box(g, -0.16, top + 0.05, 0.0, 0.28, 0.02, 0.4, parchment())
  pageL.rotation.x = 0.5
  const pageR = box(g, 0.16, top + 0.05, 0.0, 0.28, 0.02, 0.4, parchment())
  pageR.rotation.x = 0.5
  const spine = box(g, 0, top + 0.06, 0.0, 0.04, 0.03, 0.42, flat(0x5a2a1a))
  spine.rotation.x = 0.5
  return g
}

// ═══════════════════════════════════════════════════════════════════════════
// 8. BOOKSHELF
// ═══════════════════════════════════════════════════════════════════════════
const buildBookshelf = (): THREE.Group => {
  const g = grp()
  const w = 1.2
  const d = 0.36
  const h = 2.0
  // plinth
  box(g, 0, 0.06, 0, w, 0.12, d, walnut())
  // sides + back + top
  box(g, -w / 2 + 0.04, h / 2, 0, 0.08, h, d, walnut())
  box(g, w / 2 - 0.04, h / 2, 0, 0.08, h, d, walnut())
  box(g, 0, h / 2, -d / 2 + 0.03, w, h, 0.06, walnut())
  // cornice
  box(g, 0, h + 0.05, 0, w + 0.1, 0.1, d + 0.08, walnut())
  // shelves + books — real tinted leather spines, never bare colour boxes
  const shelfYs = [0.16, 0.62, 1.08, 1.54]
  for (let s = 0; s < shelfYs.length; s++) {
    const sy = shelfYs[s]!
    box(g, 0, sy, 0, w - 0.14, 0.05, d - 0.08, walnut()) // shelf board
    // row of upright books
    let x = -w / 2 + 0.14
    let i = 0
    while (x < w / 2 - 0.16) {
      const bw = 0.05 + (i % 3) * 0.02
      const bh = 0.3 + ((i * 7) % 5) * 0.02
      const lean = i % 5 === 4 ? 0.16 : 0
      // rx scales with the volume's width, so each spine keeps one texel density
      const bk = box(g, x + bw / 2, sy + 0.04 + bh / 2, 0.02, bw, bh, d - 0.14,
        bookMat(BOOK_TINTS[(i + s) % BOOK_TINTS.length]!, 0.18 + (i % 3) * 0.06))
      bk.rotation.z = lean
      x += bw + 0.008
      i++
    }
    // a small stack of lying books on some shelves
    if (s % 2 === 0) {
      box(g, w / 2 - 0.26, sy + 0.07, 0.02, 0.22, 0.05, d - 0.16, bookMat(BOOK_TINTS[(s + 2) % BOOK_TINTS.length]!, 0.3))
      box(g, w / 2 - 0.26, sy + 0.13, 0.02, 0.2, 0.05, d - 0.16, bookMat(BOOK_TINTS[(s + 4) % BOOK_TINTS.length]!, 0.3))
    }
  }
  return g
}

// ═══════════════════════════════════════════════════════════════════════════
// 9. WARDROBE
// ═══════════════════════════════════════════════════════════════════════════
const buildWardrobe = (): THREE.Group => {
  const g = grp()
  const w = 1.2
  const d = 0.6
  const h = 2.1
  // plinth + feet
  box(g, 0, 0.1, 0, w, 0.2, d, oak())
  const foot = (x: number, z: number): void => { box(g, x, 0.03, z, 0.14, 0.06, 0.14, walnut()) }
  foot(-w / 2 + 0.1, d / 2 - 0.1); foot(w / 2 - 0.1, d / 2 - 0.1)
  foot(-w / 2 + 0.1, -d / 2 + 0.1); foot(w / 2 - 0.1, -d / 2 + 0.1)
  // carcass (sides, back, top)
  const bodyY0 = 0.2
  const bodyH = h - 0.4
  box(g, -w / 2 + 0.04, bodyY0 + bodyH / 2, 0, 0.08, bodyH, d, oak())
  box(g, w / 2 - 0.04, bodyY0 + bodyH / 2, 0, 0.08, bodyH, d, oak())
  box(g, 0, bodyY0 + bodyH / 2, -d / 2 + 0.03, w, bodyH, 0.06, oak())
  box(g, 0, bodyY0 + bodyH - 0.05, 0, w, 0.1, d, oak()) // top
  // cornice
  box(g, 0, h - 0.05, 0, w + 0.1, 0.1, d + 0.08, oak())
  // central stile
  box(g, 0, bodyY0 + bodyH / 2, d / 2 - 0.03, 0.08, bodyH, 0.06, oak())
  // TWO recessed panel doors on the FRONT (+z)
  const doorFace = d / 2 - 0.02
  const doorW = w / 2 - 0.1
  const door = (cx: number): void => {
    box(g, cx, bodyY0 + bodyH / 2, doorFace, doorW, bodyH - 0.08, 0.04, oak())
    // recessed inner panel (walnut inset, pushed slightly back)
    box(g, cx, bodyY0 + bodyH / 2, doorFace - 0.02, doorW - 0.12, bodyH - 0.28, 0.03, walnut())
    box(g, cx, bodyY0 + bodyH / 2, doorFace - 0.005, doorW - 0.06, bodyH - 0.18, 0.02, oak()) // moulding frame
  }
  door(-w / 4 + 0.02)
  door(w / 4 - 0.02)
  // iron handles either side of the central stile
  cyl(g, -0.1, bodyY0 + bodyH / 2, doorFace + 0.03, 0.02, 0.02, 0.16, 8, iron())
  cyl(g, 0.1, bodyY0 + bodyH / 2, doorFace + 0.03, 0.02, 0.02, 0.16, 8, iron())
  return g
}

// ═══════════════════════════════════════════════════════════════════════════
// 10. CHEST
// ═══════════════════════════════════════════════════════════════════════════
const buildChest = (): THREE.Group => {
  const g = grp()
  const w = 0.9
  const d = 0.55
  const boxH = 0.44
  // wooden body
  box(g, 0, boxH / 2, 0, w, boxH, d, oak())
  // iron banding (vertical straps front + corners)
  const strap = (x: number): void => {
    box(g, x, boxH / 2, d / 2 + 0.005, 0.06, boxH, 0.02, iron())
    box(g, x, boxH / 2, -d / 2 - 0.005, 0.06, boxH, 0.02, iron())
  }
  strap(-w / 2 + 0.08); strap(0); strap(w / 2 - 0.08)
  // horizontal band
  box(g, 0, boxH - 0.06, 0, w + 0.01, 0.05, d + 0.01, iron())
  // domed (half-cylinder) lid
  const lid = cyl(g, 0, boxH + 0.005, 0, d / 2, d / 2, w, 16, oak())
  lid.rotation.z = Math.PI / 2 // axis along x → dome faces up, flat underside
  // iron bands over the dome
  const band = (x: number): void => {
    const b = cyl(g, x, boxH + 0.005, 0, d / 2 + 0.01, d / 2 + 0.01, 0.05, 16, iron())
    b.rotation.z = Math.PI / 2
  }
  band(-w / 2 + 0.1); band(w / 2 - 0.1)
  // front lock plate
  box(g, 0, boxH - 0.02, d / 2 + 0.015, 0.14, 0.16, 0.02, iron())
  box(g, 0, boxH - 0.06, d / 2 + 0.03, 0.05, 0.05, 0.02, gold()) // keyhole escutcheon
  return g
}

// ═══════════════════════════════════════════════════════════════════════════
// 11. CHANDELIER
// ═══════════════════════════════════════════════════════════════════════════
export const buildChandelier = (): THREE.Group => {
  const g = grp()
  const ringY = 2.4
  const R = 0.4
  // chain from the ring up to the ceiling mount
  for (let i = 0; i < 6; i++) {
    const link = cyl(g, 0, ringY + 0.12 + i * 0.13, 0, 0.02, 0.02, 0.1, 6, iron())
    link.rotation.z = i % 2 === 0 ? 0.4 : -0.4
  }
  sphere(g, 0, 3.24, 0, 0.06, iron()) // ceiling boss
  // iron ring built from box segments
  const n = 12
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2
    const a1 = ((i + 1) / n) * Math.PI * 2
    const x0 = Math.cos(a0) * R, z0 = Math.sin(a0) * R
    const x1 = Math.cos(a1) * R, z1 = Math.sin(a1) * R
    const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2
    const segLen = Math.hypot(x1 - x0, z1 - z0) + 0.01
    const seg = box(g, mx, ringY, mz, segLen, 0.05, 0.05, iron())
    seg.rotation.y = -Math.atan2(z1 - z0, x1 - x0)
  }
  // three suspension arms from the ring up to the chain
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2
    const arm = cyl(g, Math.cos(a) * R * 0.5, ringY + 0.1, Math.sin(a) * R * 0.5, 0.012, 0.012, 0.34, 6, iron())
    arm.rotation.z = Math.cos(a) * 0.9
    arm.rotation.x = -Math.sin(a) * 0.9
  }
  // candles standing around the ring
  const cn = 6
  for (let i = 0; i < cn; i++) {
    const a = (i / cn) * Math.PI * 2
    const x = Math.cos(a) * R, z = Math.sin(a) * R
    cyl(g, x, ringY + 0.04, z, 0.04, 0.05, 0.06, 8, iron()) // socket
    candle(g, x, ringY + 0.07, z, 0.14)
  }
  return g
}

// ═══════════════════════════════════════════════════════════════════════════
// 12. CANDLESTICK
// ═══════════════════════════════════════════════════════════════════════════
const buildCandleHolder = (): THREE.Group => {
  const g = grp()
  // gold/iron stand
  cyl(g, 0, 0.03, 0, 0.12, 0.14, 0.06, 12, gold()) // foot
  cyl(g, 0, 0.2, 0, 0.03, 0.035, 0.3, 10, gold()) // stem
  sphere(g, 0, 0.22, 0, 0.05, gold()) // knop
  cyl(g, 0, 0.36, 0, 0.07, 0.05, 0.05, 12, gold()) // bobeche cup
  // wax candle + animated flame
  candle(g, 0, 0.38, 0, 0.22, 0.032, 0.1)
  return g
}

// ═══════════════════════════════════════════════════════════════════════════
// 13. FIREPLACE
// ═══════════════════════════════════════════════════════════════════════════
const buildFireplace = (): THREE.Group => {
  const g = grp()
  const w = 1.8
  const h = 1.9
  const d = 0.6
  // hearth slab on the floor
  box(g, 0, 0.05, 0.1, w + 0.2, 0.1, d + 0.3, stone())
  // stone surround — two piers + a lintel (leaves an opening in the middle)
  const pierW = 0.42
  box(g, -w / 2 + pierW / 2, h / 2, 0, pierW, h, d, stone())
  box(g, w / 2 - pierW / 2, h / 2, 0, pierW, h, d, stone())
  box(g, 0, h - 0.2, 0, w, 0.4, d, stone()) // upper breast / lintel
  // firebrick lining of the opening (recessed)
  const openW = w - pierW * 2
  box(g, 0, 0.55, -d / 2 + 0.1, openW, 1.1, 0.06, brick()) // back wall
  box(g, -openW / 2 + 0.03, 0.6, 0, 0.06, 1.2, d - 0.16, brick()) // left cheek
  box(g, openW / 2 - 0.03, 0.6, 0, 0.06, 1.2, d - 0.16, brick()) // right cheek
  // wooden mantelpiece (beam over the opening, projecting forward)
  box(g, 0, h - 0.44, d / 2 + 0.04, w - 0.1, 0.16, 0.16, oak())
  // log fire inside
  const logY = 0.16
  const log = (x: number, ry: number): void => {
    const l = cyl(g, x, logY, 0.02, 0.05, 0.05, 0.5, 8, oak())
    l.rotation.z = Math.PI / 2
    l.rotation.y = ry
  }
  log(-0.1, 0.2); log(0.12, -0.2); log(0.0, 0.0)
  // animated volumetric log fire, at the hearth floor pushed to the front face
  buildFire(g, 0, 0.08, 0.45).position.y = logY - 0.04
  return g
}

// ═══════════════════════════════════════════════════════════════════════════
// 14. WINE RACK
// ═══════════════════════════════════════════════════════════════════════════
const buildWineRack = (): THREE.Group => {
  const g = grp()
  const w = 1.0
  const h = 1.0
  const d = 0.44
  // outer frame
  box(g, -w / 2 + 0.04, h / 2, 0, 0.08, h, d, oak())
  box(g, w / 2 - 0.04, h / 2, 0, 0.08, h, d, oak())
  box(g, 0, 0.04, 0, w, 0.08, d, oak())
  box(g, 0, h - 0.04, 0, w, 0.08, d, oak())
  box(g, 0, h / 2, -d / 2 + 0.03, w, h, 0.04, oak()) // back
  // diagonal lattice (X of slats) forming cradles
  const diag = (ry: number): void => {
    const len = Math.hypot(w, h) - 0.1
    const s = box(g, 0, h / 2, 0.04, len, 0.06, 0.05, oak())
    s.rotation.z = ry
  }
  diag(Math.atan2(h, w))
  diag(-Math.atan2(h, w))
  box(g, 0, h / 2, 0.04, 0.06, h - 0.1, 0.05, oak()) // central vertical divider
  // bottles resting in the four cradles (lying along z, necks toward +z)
  const green = flat(0x1f3a24)
  const bottle = (x: number, y: number, col: THREE.Material): void => {
    const body = cyl(g, x, y, 0.0, 0.06, 0.06, 0.3, 12, col)
    body.rotation.x = Math.PI / 2
    const neck = cyl(g, x, y, 0.2, 0.022, 0.03, 0.14, 10, col)
    neck.rotation.x = Math.PI / 2
    cyl(g, x, y, 0.28, 0.024, 0.024, 0.03, 8, flat(0x2a1a12)) // cork
  }
  bottle(-w / 4, h * 0.72, green)
  bottle(w / 4, h * 0.72, flat(0x3a1420))
  bottle(-w / 4, h * 0.28, flat(0x3a1420))
  bottle(w / 4, h * 0.28, green)
  return g
}

// ═══════════════════════════════════════════════════════════════════════════
export const HOUSE_PROPS: G2Prop[] = [
  { id: 'bed', name: 'Bed', usage: 'Rest until a chosen hour.', kind: 'mob', category: 'beds', footprint: 1.2, build: buildBed },
  { id: 'chair', name: 'Chair', usage: 'A simple wooden chair.', kind: 'decor', category: 'seating', footprint: 0.4, build: buildChair },
  { id: 'throne', name: 'Throne', usage: "A lord's carved throne.", kind: 'decor', category: 'seating', footprint: 0.75, build: buildThrone },
  { id: 'tablePeasant', name: 'Peasant Table', usage: 'A plain trestle table.', kind: 'decor', category: 'tables', footprint: 1.0, build: buildTablePeasant },
  { id: 'tableRich', name: 'Noble Table', usage: 'A fine banquet table.', kind: 'decor', category: 'tables', footprint: 1.05, build: buildTableRich },
  { id: 'bench', name: 'Bench', usage: 'A long wooden bench.', kind: 'decor', category: 'seating', footprint: 1.0, build: buildBench },
  { id: 'lectern', name: 'Lectern', usage: 'A reading stand for an open tome.', kind: 'mob', category: 'tables', footprint: 0.5, build: buildLectern },
  { id: 'bookshelf', name: 'Bookshelf', usage: 'Shelves crammed with tomes.', kind: 'decor', category: 'shelving', footprint: 0.85, build: buildBookshelf },
  { id: 'wardrobe', name: 'Wardrobe', usage: 'A cupboard for clothes.', kind: 'decor', category: 'storage', footprint: 0.8, build: buildWardrobe },
  { id: 'chest', name: 'Chest', usage: 'A lockable storage chest.', kind: 'mob', category: 'storage', footprint: 0.6, build: buildChest },
  { id: 'chandelier', name: 'Chandelier', usage: 'A hanging ring of candles.', kind: 'decor', category: 'lighting', footprint: 0.6, build: buildChandelier },
  { id: 'candleHolder', name: 'Candlestick', usage: 'A candle for light.', kind: 'decor', category: 'lighting', footprint: 0.2, build: buildCandleHolder },
  { id: 'fireplace', name: 'Fireplace', usage: 'A hearth to warm the hall.', kind: 'mob', category: 'lighting', footprint: 1.0, build: buildFireplace },
  { id: 'wineRack', name: 'Wine Rack', usage: 'Bottles of aged wine.', kind: 'decor', category: 'shelving', footprint: 0.6, build: buildWineRack }
]
