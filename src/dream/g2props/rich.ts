import * as THREE from 'three'
import { type G2Prop, type PropDoorSpec, flat, tex, texD, texFor, cut, grp, box, cyl, cone, sphere, plane } from './kit'
import { lightPool } from '../decals'
import { rotSurface } from './housing'
import type { Aabb, WalkSurface } from '../worldKit'

/**
 * RICH DISTRICT + CASTLE — patrician landmark props. A design language a clear
 * step above the fachwerk town: dressed ashlar ground floors, fine tinted
 * plaster, carved gilt timber bands, steep slate roofs, leaded glass, heraldic
 * banners and gilded finials. All bodies are SOLID stacked volumes (never
 * hollow-looking from any angle); every band/trim sits PROUD of its wall with
 * its back sunk in (overlapping volumes never z-fight — touching faces do).
 * Origin on the ground, front faces +z.
 */

// small paranoid epsilon — keeps proud trim off exact wall planes
const SK = 0.012

const gold = (): THREE.MeshBasicMaterial => flat(0xd2a63e)
const glow = (c: number, o = 1): THREE.MeshBasicMaterial => {
  const m = new THREE.MeshBasicMaterial({ color: c, fog: false })
  if (o < 1) { m.transparent = true; m.opacity = o; m.depthWrite = false }
  return m
}

// ── shared sub-builders ──────────────────────────────────────────────────────

/** A leaded-glass window with a dark timber frame + stone sill. Group origin at
 *  the window centre, glass facing +z; back sits AT z=0 (put that on the wall
 *  face plus SK). `flowers` adds a planted window box under the sill. */
const mkWindow = (w = 0.85, h = 1.15, flowers = false): THREE.Group => {
  const g = grp()
  const frame = tex('wood-dark', 1, 1)
  const glass = texD('glass-leaded', Math.max(1, Math.round(w / 0.45)), Math.max(1, Math.round(h / 0.45)))
  plane(g, 0, 0, 0.015, w, h, glass)
  const ft = 0.09
  box(g, 0, h / 2 + ft / 2 - 0.01, 0.03, w + 2 * ft, ft, 0.06, frame) // header
  box(g, 0, -h / 2 - ft / 2 + 0.01, 0.03, w + 2 * ft, ft, 0.06, frame) // footer
  for (const sx of [-1, 1]) box(g, sx * (w / 2 + ft / 2 - 0.01), 0, 0.035, ft, h + 0.02, 0.055, frame) // jambs
  box(g, 0, 0, 0.028, 0.05, h + 0.02, 0.05, frame) // mullion
  box(g, 0, -h / 2 - ft - 0.02, 0.07, w + 0.3, 0.07, 0.16, tex('stone-ashlar', 1, 1)) // sill
  if (flowers) {
    box(g, 0, -h / 2 - ft - 0.14, 0.14, w, 0.16, 0.18, tex('timber-carved', 3, 1))
    const leaf = flat(0x4e7a34)
    for (let i = 0; i < 4; i++) {
      const fx = -w / 2 + 0.14 + (i * (w - 0.28)) / 3
      sphere(g, fx, -h / 2 - ft - 0.02, 0.16, 0.07, leaf, 6, 5)
      sphere(g, fx, -h / 2 - ft + 0.04, 0.18, 0.035, flat(i % 2 ? 0xc03a4a : 0xd8b03c), 5, 4)
    }
  }
  return g
}
const putWindow = (g: THREE.Object3D, x: number, y: number, z: number, ry: number, w = 0.85, h = 1.15, flowers = false): void => {
  const win = mkWindow(w, h, flowers)
  win.position.set(x, y, z)
  win.rotation.y = ry
  g.add(win)
}

/** A hanging heraldic banner (cutout) on a small iron rod, flat against a wall.
 *  Origin at the banner's TOP-centre, cloth falling −y, facing +z. */
const putBanner = (g: THREE.Object3D, texName: string, x: number, y: number, z: number, ry: number, w = 0.62): void => {
  const b = grp()
  const h = w * 1.8
  const rod = cyl(b, 0, 0.02, -0.03, 0.022, 0.022, w + 0.22, 8, tex('iron-forge', 3, 1))
  rod.rotation.z = Math.PI / 2
  plane(b, 0, -h / 2, 0, w, h, cut(texName))
  sphere(b, -(w + 0.22) / 2, 0.02, -0.03, 0.04, gold(), 6, 5)
  sphere(b, (w + 0.22) / 2, 0.02, -0.03, 0.04, gold(), 6, 5)
  b.position.set(x, y, z)
  b.rotation.y = ry
  g.add(b)
}

/** A pyramid/hip roof over a w×d rectangle. The 45° turn is BAKED into the
 *  geometry before the anisotropic scale: a mesh applies scale FIRST (M=T·R·S),
 *  so `rotation.y = π/4` + scale.set(...) yields a rotated DIAMOND whose points
 *  poke ±(w+d)/2 along BOTH axes — the old oriel roof stabbed ~1 m through the
 *  upstairs wall, and hip eaves never met their fascia. Baking first keeps the
 *  four faces axis-aligned with corners exactly at (±w/2, ±d/2). */
const hipRoof = (g: THREE.Object3D, cx: number, yBase: number, cz: number, w: number, d: number, h: number, mat: THREE.Material): THREE.Mesh => {
  const geo = new THREE.ConeGeometry(1, h, 4)
  geo.rotateY(Math.PI / 4) // edge-midpoints now face the axes
  const c = new THREE.Mesh(geo, mat)
  c.position.set(cx, yBase + h / 2, cz)
  c.scale.set((w / 2) / Math.SQRT1_2, 1, (d / 2) / Math.SQRT1_2)
  g.add(c)
  return c
}

/** A battlement row: merlons along a line from (x0,z0) to (x1,z1) at yBase. */
const merlonRow = (g: THREE.Object3D, mat: THREE.Material, x0: number, z0: number, x1: number, z1: number, yBase: number, mh = 0.72, mw = 0.5, md = 0.34): void => {
  const len = Math.hypot(x1 - x0, z1 - z0)
  const n = Math.max(2, Math.round(len / 1.15))
  for (let i = 0; i <= n; i++) {
    const t = i / n
    box(g, x0 + (x1 - x0) * t, yBase + mh / 2, z0 + (z1 - z0) * t, Math.abs(x1 - x0) > Math.abs(z1 - z0) ? mw : md, mh, Math.abs(x1 - x0) > Math.abs(z1 - z0) ? md : mw, mat)
  }
}

/** A dark recessed arrow slit, proud of the wall face by SK. Vertical, with a
 *  slight ashlar surround so it reads at distance. */
const arrowSlit = (g: THREE.Object3D, x: number, y: number, z: number, ry: number): void => {
  const s = grp()
  box(s, 0, 0, 0.01, 0.3, 1.1, 0.03, tex('stone-ashlar', 1, 2))
  box(s, 0, 0, 0.032, 0.09, 0.92, 0.02, flat(0x0c0c10))
  box(s, 0, 0, 0.036, 0.26, 0.1, 0.015, flat(0x0c0c10)) // cross slot
  s.position.set(x, y, z)
  s.rotation.y = ry
  g.add(s)
}

// ── placement-frame helpers (same math as structures.ts / housing.ts) ────────
/** Rotate a local (x,z) by the placement yaw and offset to world. */
const rp2 = (lx: number, lz: number, ox: number, oz: number, rot: number): [number, number] => {
  const c = Math.cos(rot), s = Math.sin(rot)
  return [ox + lx * c + lz * s, oz - lx * s + lz * c]
}
/** Local axis-aligned rect → world AABB of its rotated corners (exact on the
 *  cardinal rotations the houses are meant for). */
const rBox = (lx0: number, lz0: number, lx1: number, lz1: number, ox: number, oz: number, rot: number, y0?: number, y1?: number): Aabb => {
  const pts = ([[lx0, lz0], [lx1, lz0], [lx1, lz1], [lx0, lz1]] as [number, number][]).map(([x, z]) => rp2(x, z, ox, oz, rot))
  const xs = pts.map((p) => p[0]), zs = pts.map((p) => p[1])
  return { x0: Math.min(...xs), z0: Math.min(...zs), x1: Math.max(...xs), z1: Math.max(...zs), y0, y1 }
}

// ── shared INTERIOR sub-builders (both rich houses) ──────────────────────────

/** Wainscot band + cap rail + plaster above, layered on one interior wall face.
 *  `axis`+`sign` give the face normal (into the room); every layer's back is
 *  SUNK into the wall so nothing shares the wall's plane. `y0`..`y1` is the
 *  storey; walls with openings pass segments via c0/c1 (span across the face). */
const innerFace = (
  g: THREE.Object3D, axis: 'x' | 'z', face: number, sign: number,
  c0: number, c1: number, y0: number, y1: number,
  wain: THREE.Material, plas: THREE.Material, cap: THREE.Material, withWainscot = true
): void => {
  const mid = (c0 + c1) / 2, span = c1 - c0
  const at = (off: number, th: number, y: number, h: number, m: THREE.Material): void => {
    const p = face + sign * off
    if (axis === 'z') box(g, mid, y, p, span, h, th, m)
    else box(g, p, y, mid, th, h, span, m)
  }
  if (withWainscot) {
    at(-0.02, 0.1, y0 + 0.58, 1.16, wain) // wainscot: proud 0.03, back sunk 0.07
    at(0.0, 0.13, y0 + 1.21, 0.09, cap) // cap rail lips over the wainscot
    at(-0.025, 0.08, (y0 + 1.25 + y1) / 2, y1 - y0 - 1.25, plas)
  } else {
    at(-0.025, 0.08, (y0 + 0.15 + y1) / 2, y1 - y0 - 0.15, plas)
    at(0.0, 0.12, y0 + 0.1, 0.15, cap) // skirting board
  }
}

/** A wrought-iron candle sconce with a warm flame — interior wall light. */
const sconce = (g: THREE.Object3D, x: number, y: number, z: number, ry: number): void => {
  const s = grp()
  box(s, 0, -0.1, 0.03, 0.05, 0.26, 0.05, tex('iron-forge', 1, 2)) // back plate
  box(s, 0, -0.02, 0.09, 0.04, 0.04, 0.16, tex('iron-forge', 1, 1)) // arm
  cyl(s, 0, 0.05, 0.16, 0.026, 0.032, 0.14, 6, tex('candle-wax', 1, 1))
  sphere(s, 0, 0.16, 0.16, 0.045, glow(0xffd27a, 0.9), 6, 5) // flame
  sphere(s, 0, 0.16, 0.16, 0.11, glow(0xff9a3c, 0.22), 8, 6) // halo
  s.position.set(x, y, z)
  s.rotation.y = ry
  g.add(s)
}

/** A small gilded candle chandelier hung from the storey ceiling. */
const chandelier = (g: THREE.Object3D, x: number, ceilY: number, z: number): void => {
  const c = grp()
  cyl(c, 0, -0.25, 0, 0.014, 0.014, 0.5, 6, tex('iron-forge', 1, 3)) // chain
  const ringY = -0.55
  cyl(c, 0, ringY, 0, 0.34, 0.34, 0.05, 10, gold()) // gilt ring
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2
    const cx = Math.cos(a) * 0.3, cz = Math.sin(a) * 0.3
    cyl(c, cx, ringY + 0.09, cz, 0.02, 0.026, 0.12, 6, tex('candle-wax', 1, 1))
    sphere(c, cx, ringY + 0.19, cz, 0.04, glow(0xffd27a, 0.9), 6, 5)
  }
  sphere(c, 0, ringY + 0.06, 0, 0.13, glow(0xffb35c, 0.08), 8, 6) // faint halo (kept subtle — a big one reads as a flat blob)
  c.position.set(x, ceilY, z)
  g.add(c)
}

/** The stone fireplace both houses share: chimney breast, brick firebox with a
 *  live fire, marble hearth, carved mantel. Faces `dir` (+1 = +x, −1 = −x) from
 *  a wall whose interior plane is at `wallX`. */
const fireplace = (g: THREE.Object3D, wallX: number, cz: number, dir: number, ashlar: (w: number, h: number) => THREE.Material, carve: THREE.Material): void => {
  const bx = wallX + dir * 0.25 // breast centre (sunk 0.03 into the wall)
  box(g, bx - dir * 0.03, 1.35, cz, 0.56, 2.6, 1.7, ashlar(1.7, 2.6)) // chimney breast
  const face = wallX + dir * 0.5 // breast face
  box(g, face + dir * 0.02, 0.8, cz, 0.12, 1.5, 1.24, tex('brick-firebox', 2, 2)) // brick surround, proud
  box(g, face + dir * 0.07, 0.72, cz, 0.1, 1.22, 0.94, flat(0x0a0806)) // dark firebox mouth
  plane(g, face + dir * 0.14, 0.5, cz, 0.78, 0.68, cut('fire'), Math.PI / 2) // the fire
  for (const lz of [-0.12, 0.12]) {
    const log = cyl(g, face + dir * 0.13, 0.14, cz + lz, 0.045, 0.045, 0.5, 6, tex('wood-dark', 1, 1))
    log.rotation.x = Math.PI / 2
  }
  sphere(g, face + dir * 0.14, 0.34, cz, 0.13, glow(0xff9a3c, 0.5), 8, 6) // embers
  sphere(g, face + dir * 0.16, 0.4, cz, 0.28, glow(0xff8a2a, 0.14), 8, 6) // halo
  box(g, face + dir * 0.34, 0.075, cz, 0.74, 0.08, 1.6, tex('marble-white', 2, 1)) // hearth slab
  box(g, face + dir * 0.04, 2.06, cz, 0.26, 0.1, 1.5, carve) // mantel shelf
  for (const mz of [-0.6, 0.6]) box(g, face + dir * 0.02, 1.92, cz + mz, 0.16, 0.2, 0.12, carve) // corbels
  const pool = lightPool(g, wallX + dir * 1.1, cz, 2.0, 0xffa14a, 0.28)
  pool.position.y = 0.08
}

/** A carved staircase: solid oak risers (the closed body doubles as the
 *  under-stair spandrel), plank treads, a carpet runner, marble balusters and a
 *  sloped carved handrail. Runs along z from `zBot` (floor `yBot`) up to `zTop`
 *  (floor `yTop`), spanning x0..x1; the balustrade stands on the `railSide`. */
const grandStair = (
  g: THREE.Object3D, x0: number, x1: number, zBot: number, zTop: number,
  yBot: number, yTop: number, railSide: -1 | 1, carve: THREE.Material
): void => {
  const N = 11
  const rise = (yTop - yBot) / N
  const depth = (zBot - zTop) / N
  const cx = (x0 + x1) / 2, w = x1 - x0
  const railX = railSide < 0 ? x0 : x1
  const body = tex('wood-dark', 2, 1)
  const tread = tex('wood-plank', 2, 1)
  const runner = texFor('carpet-noble', 0.6, 0.36, 0.6)
  const marble = tex('marble-white', 1, 1)
  for (let i = 0; i < N; i++) {
    const top = yBot + rise * (i + 1)
    const zc = zBot - depth * (i + 0.5)
    box(g, cx, (yBot + top - 0.06) / 2, zc, w, top - 0.06 - yBot, depth + 0.02, body) // solid riser stack
    box(g, cx, top - 0.025, zc - 0.01, w + 0.04, 0.05, depth + 0.05, tread) // tread with a nosing lip
    box(g, cx, top + 0.001, zc - 0.005, 0.62, 0.014, depth + 0.03, runner) // carpet runner
    if (i % 2 === 0) cyl(g, railX, top + 0.42, zc, 0.028, 0.038, 0.8, 6, marble) // baluster
  }
  // sloped handrail + newel posts with gilded finials
  const run = zBot - zTop, riseT = yTop - yBot
  const rail = box(g, railX, (yBot + yTop) / 2 + 0.84, (zBot + zTop) / 2, 0.09, 0.1, Math.hypot(run, riseT) + 0.3, carve)
  rail.rotation.x = Math.atan2(riseT, run)
  for (const [nz, ny] of [[zBot + 0.12, yBot], [zTop - 0.1, yTop]] as const) {
    box(g, railX, ny + 0.62, nz, 0.16, 1.28, 0.16, carve)
    sphere(g, railX, ny + 1.34, nz, 0.07, gold(), 6, 5)
  }
}

/** Gallery railing along a line (marble balusters under a carved rail). */
const galleryRail = (g: THREE.Object3D, axis: 'x' | 'z', at: number, c0: number, c1: number, floorY: number, carve: THREE.Material): void => {
  const marble = tex('marble-white', 1, 1)
  const mid = (c0 + c1) / 2, span = c1 - c0
  if (axis === 'z') { // rail runs along z at x = at
    box(g, at, floorY + 1.02, mid, 0.1, 0.09, span, carve)
    box(g, at, floorY + 0.13, mid, 0.09, 0.07, span, tex('wood-dark', 2, 1))
    for (let z = c0 + 0.3; z < c1 - 0.15; z += 0.52) cyl(g, at, floorY + 0.56, z, 0.028, 0.038, 0.86, 6, marble)
  } else {
    box(g, mid, floorY + 1.02, at, span, 0.09, 0.1, carve)
    box(g, mid, floorY + 0.13, at, span, 0.07, 0.09, tex('wood-dark', 2, 1))
    for (let x = c0 + 0.3; x < c1 - 0.15; x += 0.52) cyl(g, x, floorY + 0.56, at, 0.028, 0.038, 0.86, 6, marble)
  }
}

/** Openable double-door leaves: two pivots named for `PropDoorSpec.hinges`
 *  (userData.doorHinge 'leafL'/'leafR'). The RIGHT leaf is the same art turned
 *  π so its ring handle lands by the meeting stile too. */
const doubleDoor = (g: THREE.Object3D, cx: number, cz: number, openW: number, h: number): void => {
  const leafW = openW / 2 - 0.03
  const leafTex = tex('door-noble-leaf', 1, 1)
  for (const s of [-1, 1] as const) {
    const hinge = grp()
    hinge.position.set(cx + s * openW / 2, 0, cz)
    hinge.userData.doorHinge = s < 0 ? 'leafL' : 'leafR'
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(leafW, h - 0.07, 0.09), leafTex)
    leaf.position.set(-s * leafW / 2, (h - 0.07) / 2 + 0.05, 0)
    if (s > 0) leaf.rotation.y = Math.PI // mirror the art → handle at the stile
    hinge.add(leaf)
    g.add(hinge)
  }
}

// ═══ 1. RICH HOUSE A — symmetric patrician house, central oriel, stepped gables ═══
//
// A REAL building now: hollow walls around a wainscoted parlour with a
// fireplace, a carved staircase rising to a galleried second floor, and
// openable double doors. `richHouseAParts` reads the SAME constants, so the
// walls you see are exactly the walls that block (and the floors you see are
// the floors you stand on).
const AH = {
  W: 7, D: 6, G: 2.9, TOP: 7.3, // exterior; ground-storey top; wall top
  F2: 3.3, CEIL: 6.86, FLOOR: 0.05, // storey heights
  doorHW: 0.75, doorH: 2.35, // door opening half-width / height
  stX0: 2.03, stX1: 3.18, stZTop: -1.75, stZBot: 1.9 // staircase run (east wall)
} as const

/** Horizontal textured patch (interior floors, rugs, aprons). `up` false flips
 *  it into a ceiling (facing down). */
const flatPatch = (g: THREE.Object3D, x: number, y: number, z: number, w: number, d: number, m: THREE.Material, up = true): THREE.Mesh => {
  const p = new THREE.Mesh(new THREE.PlaneGeometry(w, d), m)
  p.rotation.x = up ? -Math.PI / 2 : Math.PI / 2
  p.position.set(x, y, z)
  g.add(p)
  return p
}

const buildRichHouseA = (): THREE.Group => {
  const g = grp()
  const { W, D, G, TOP, F2, CEIL, FLOOR, doorHW, doorH, stX0, stX1, stZTop, stZBot } = AH
  const ashlar = (w: number, h: number): THREE.Material => texFor('stone-ashlar', w, h, 2.4)
  const plas = texFor('plaster-noble', 7.3, 4.5, 3.2)
  const plasIn = texFor('plaster-noble', 6.3, 3.4, 3.2)
  const carve = tex('timber-carved', 8, 1)
  const slate = texFor('roof-slate', 7.5, 5, 2.6) // cones + box slabs
  const slateM = tex('roof-slate', 0.385, 0.385) // extrude geometry (metric UVs)
  const dark = tex('wood-dark', 1, 1)
  const wain = texFor('wainscot-noble', 6.3, 1.16, 1.16)

  // ── HOLLOW ground storey (ashlar) — door opening in the front wall. Side
  //    walls tuck 2 cm inside the front/back ends so no faces share a plane. ──
  box(g, 0, G / 2, -2.84, 7.04, G, 0.32, ashlar(7, 2.9)) // back
  box(g, -3.34, G / 2, 0, 0.32, G, 5.96, ashlar(6, 2.9)) // west
  box(g, 3.34, G / 2, 0, 0.32, G, 5.96, ashlar(6, 2.9)) // east
  box(g, -2.135, G / 2, 2.84, 2.77, G, 0.32, ashlar(2.8, 2.9)) // front pier W
  box(g, 2.135, G / 2, 2.84, 2.77, G, 0.32, ashlar(2.8, 2.9)) // front pier E
  box(g, 0, (doorH + G) / 2, 2.84, 2 * doorHW, G - doorH, 0.32, ashlar(1.5, 0.6)) // over the door
  // ── jettied plaster upper storey (one tall noble chamber inside) ──
  box(g, 0, G + 2.2, 2.9, 7.28, 4.4, 0.44, plas) // front
  box(g, 0, G + 2.2, -2.9, 7.28, 4.4, 0.44, plas) // back
  box(g, -3.395, G + 2.2, 0, 0.43, 4.4, 5.96, plas) // west
  box(g, 3.395, G + 2.2, 0, 0.43, 4.4, 5.96, plas) // east
  for (const ex of [-1, 1]) for (const ez of [-1, 1]) {
    box(g, ex * 3.6, G + 2.2, ez * 3.02, 0.24, 4.4, 0.24, dark) // corner posts hide the joints
  }
  // ── plinth frame (proud dressed base) + door threshold ──
  box(g, 0, 0.26, -2.9, 7.22, 0.52, 0.42, ashlar(7.2, 0.6))
  box(g, -2.195, 0.26, 2.9, 2.83, 0.52, 0.42, ashlar(2.8, 0.6))
  box(g, 2.195, 0.26, 2.9, 2.83, 0.52, 0.42, ashlar(2.8, 0.6))
  for (const sx of [-1, 1]) box(g, sx * 3.4, 0.26, 0, 0.42, 0.52, 6.0, ashlar(6, 0.6))
  box(g, 0, 0.045, 2.9, 1.9, 0.09, 0.58, ashlar(1.9, 0.2)) // threshold slab
  // ── carved gilt bands as PERIMETER FRAMES (the house is hollow now): jetty
  //    sill, storey band (parted around the oriel), cornice ──
  for (const sz of [-1, 1]) box(g, 0, G + 0.02, sz * 3.02, 7.5, 0.26, 0.32, carve)
  for (const sx of [-1, 1]) box(g, sx * 3.45, G + 0.02, 0, 0.4, 0.26, 6.3, carve)
  box(g, -2.5, 5.14, 3.145, 2.36, 0.18, 0.25, carve) // storey band, west of the oriel
  box(g, 2.5, 5.14, 3.145, 2.36, 0.18, 0.25, carve) // east of the oriel
  box(g, 0, 5.14, -3.145, 7.36, 0.18, 0.25, carve)
  for (const sx of [-1, 1]) box(g, sx * 3.47, 5.14, 0, 0.34, 0.18, 6.2, carve)
  for (const sz of [-1, 1]) box(g, 0, TOP - 0.08, sz * 3.17, 7.44, 0.24, 0.3, carve) // cornice
  for (const sx of [-1, 1]) box(g, sx * 3.55, TOP - 0.08, 0, 0.34, 0.24, 6.3, carve)

  const zF = D / 2 + 0.12 // upper front face (jettied)
  // ── central ORIEL on the first storey ──
  const oW = 2.0, oD = 0.72, oz = zF + oD / 2 - 0.02
  box(g, 0, 4.0, oz, oW, 2.16, oD, plas)
  box(g, 0, 2.98, oz - 0.06, oW - 0.3, 0.24, oD - 0.1, carve) // corbel step 1
  box(g, 0, 2.78, oz - 0.16, oW - 0.7, 0.2, oD - 0.28, carve) // corbel step 2
  box(g, 0, 2.62, oz - 0.26, oW - 1.2, 0.16, oD - 0.44, dark) // corbel step 3
  hipRoof(g, 0, 5.09, oz, oW + 0.36, oD + 0.36, 0.72, slate)
  sphere(g, 0, 5.9, oz, 0.07, gold(), 6, 5)
  putWindow(g, 0, 4.1, oz + oD / 2 + SK, 0, 1.15, 1.25)
  putWindow(g, oW / 2 + SK, 4.1, oz, Math.PI / 2, 0.5, 1.25)
  putWindow(g, -oW / 2 - SK, 4.1, oz, -Math.PI / 2, 0.5, 1.25)

  // ── windows: symmetric grid (front storey1 flanking the oriel, storey2 ×3) ──
  const wallF = 3.61 // upper side-wall face
  for (const sx of [-2.35, 2.35]) putWindow(g, sx, 4.05, zF + SK, 0, 0.85, 1.15, true)
  for (const sx of [-2.35, 0, 2.35]) putWindow(g, sx, 6.25, zF + SK, 0, 0.85, 1.15)
  for (const sz of [-1.6, 1.6]) {
    putWindow(g, wallF + SK, 4.05, sz, Math.PI / 2)
    putWindow(g, wallF + SK, 6.25, sz, Math.PI / 2)
    putWindow(g, -wallF - SK, 4.05, sz, -Math.PI / 2)
    putWindow(g, -wallF - SK, 6.25, sz, -Math.PI / 2)
  }
  for (const sx of [-2.35, 2.35]) putWindow(g, sx, 1.95, D / 2 + SK, 0, 0.8, 0.95, true) // ground windows
  for (const sx of [-1.8, 1.8]) putWindow(g, sx, 6.25, -3.12 - SK, Math.PI, 0.75, 1.05) // rear chamber windows
  for (const sx of [-2.2, 2.2]) putWindow(g, sx, 1.95, -D / 2 - SK, Math.PI, 0.7, 0.9) // rear ground windows
  for (const sz of [-1.6, 1.6]) { // ground-floor side windows — no bare ashlar flanks
    putWindow(g, W / 2 + SK, 1.95, sz, Math.PI / 2, 0.7, 0.9)
    putWindow(g, -W / 2 - SK, 1.95, sz, -Math.PI / 2, 0.7, 0.9)
  }

  // ── porch: marble columns, entablature, slate hood over OPENABLE doors ──
  const dzF = D / 2 // ground front face (3.0)
  for (const sx of [-0.95, 0.95]) {
    cyl(g, sx, 1.3, 3.55, 0.15, 0.17, 2.3, 10, tex('marble-white', 1, 2)) // marble column
    cyl(g, sx, 2.38, 3.55, 0.19, 0.16, 0.09, 10, gold()) // gilded necking
    box(g, sx, 2.5, 3.55, 0.38, 0.14, 0.38, carve) // capital
    box(g, sx, 0.2, 3.55, 0.42, 0.4, 0.42, tex('marble-white', 1, 1)) // base
  }
  box(g, 0, 2.66, 3.42, 2.4, 0.24, 1.0, carve) // entablature
  const hoodL = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.08, 1.02), slate)
  hoodL.position.set(0, 3.075, 3.595); hoodL.rotation.x = 0.459; g.add(hoodL) // shed hood, low edge out
  box(g, 0, 3.32, 3.16, 2.72, 0.1, 0.14, dark) // hood ridge against the wall
  for (const sx of [-1, 1]) box(g, sx * 0.86, 1.2, dzF, 0.16, 2.4, 0.2, dark) // door jambs
  box(g, 0, 2.45, dzF, 1.94, 0.2, 0.2, carve) // carved door head
  doubleDoor(g, 0, dzF - 0.15, 2 * doorHW, doorH) // the openable double door
  flatPatch(g, 0, 0.042, 3.95, 3.2, 1.5, texFor('floor-paving', 3.2, 1.5, 1.5)) // paved apron

  // ── twin heraldic sun banners flanking the oriel ──
  putBanner(g, 'banner-noble-a', -1.55, 5.0, zF + 0.05, 0)
  putBanner(g, 'banner-noble-a', 1.55, 5.0, zF + 0.05, 0)

  // ── roof: ONE steep slate prism (ridge along x) whose end caps are hidden by
  //    the STEPPED ashlar gables. The prism cannot "stand on its head": its
  //    section IS the triangle eave→ridge→eave. ──
  const eaveY = TOP - 0.02, roofH = 3.62, run = D / 2 + 0.12 + 0.35 // real eave overhang
  const shp = new THREE.Shape()
  shp.moveTo(-run, 0); shp.lineTo(run, 0); shp.lineTo(0, roofH); shp.closePath()
  const rgeo = new THREE.ExtrudeGeometry(shp, { depth: W - 0.1, bevelEnabled: false })
  rgeo.translate(0, 0, -(W - 0.1) / 2)
  rgeo.rotateY(Math.PI / 2)
  const roof = new THREE.Mesh(rgeo, slateM)
  roof.position.set(0, eaveY, 0)
  g.add(roof)
  box(g, 0, eaveY + roofH + 0.04, 0, W - 0.06, 0.16, 0.24, carve) // ridge crest
  for (const s of [-1, 1]) box(g, 0, eaveY + 0.03, s * run, W - 0.04, 0.2, 0.14, dark) // eave fascia
  // stepped gables (crow steps) at both x ends — each step just proud of the slope
  for (const sx of [-1, 1]) {
    const gx = sx * (W / 2 - 0.02)
    for (let i = 0; i < 5; i++) {
      const half = run * (1 - (0.72 * (i + 1)) / roofH) + 0.15
      box(g, gx, eaveY + 0.72 * i + 0.355, 0, 0.52, 0.8, half * 2, ashlar(0.6, 0.8))
    }
    box(g, gx, eaveY + 3.42, 0, 0.6, 0.55, 0.8, ashlar(0.6, 0.5)) // chimney-like cap
    sphere(g, gx, eaveY + 3.85, 0, 0.13, gold(), 8, 6) // gilded finial ball
    cone(g, gx, eaveY + 4.1, 0, 0.07, 0.34, 6, gold())
  }
  // two dormers SEATED IN the front slope (base buried, face proud of the plane)
  for (const sx of [-1.7, 1.7]) {
    const dGrp = grp()
    box(dGrp, 0, 0.48, 0, 0.9, 0.96, 0.9, plas)
    putWindow(dGrp, 0, 0.55, 0.45 + SK, 0, 0.5, 0.62)
    const rl = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.07, 0.8), slate)
    rl.position.set(-0.3, 1.06, -0.04); rl.rotation.z = 0.75; dGrp.add(rl)
    const rr = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.07, 0.8), slate)
    rr.position.set(0.3, 1.06, -0.04); rr.rotation.z = -0.75; dGrp.add(rr)
    dGrp.position.set(sx, 7.9, 2.35)
    g.add(dGrp)
  }
  // chimney breaking the rear slope
  box(g, 1.9, 10.3, -1.1, 0.62, 2.6, 0.62, ashlar(0.6, 2.6))
  box(g, 1.9, 11.62, -1.1, 0.8, 0.16, 0.8, ashlar(0.8, 0.2))
  box(g, 1.9, 11.82, -1.1, 0.3, 0.3, 0.3, tex('wall-stone', 1, 1))

  // ═══ INTERIOR — entrance hall + parlour, grand stair, galleried chamber ═══
  flatPatch(g, 0, FLOOR, 0, 6.34, 5.34, texFor('parquet-noble', 6.34, 5.34, 1.6)) // parquet
  // second-floor slab (parted over the stairwell) + parquet on top
  box(g, -0.665, F2 - 0.08, 0, 5.23, 0.16, 5.56, dark) // main slab (edges sunk into walls)
  box(g, 2.615, F2 - 0.08, -2.265, 1.35, 0.16, 1.03, dark) // stair-head landing
  flatPatch(g, -0.615, F2 + 0.007, 0, 5.11, 5.34, texFor('parquet-noble', 5.1, 5.3, 1.6))
  flatPatch(g, 2.565, F2 + 0.007, -2.215, 1.21, 0.91, texFor('parquet-noble', 1.2, 0.9, 1.6))
  for (const bz of [-1.8, 0, 1.8]) box(g, -0.665, F2 - 0.21, bz, 5.1, 0.12, 0.16, dark) // ceiling beams
  flatPatch(g, 0, CEIL, 0, 6.34, 5.34, texFor('plaster-noble', 6.3, 5.3, 3.2), false) // upper ceiling
  // wainscot + cap rail + plaster, both storeys (front face parted at the door)
  innerFace(g, 'z', -2.68, 1, -3.1, 3.1, FLOOR, F2 - 0.16, wain, plasIn, carve)
  innerFace(g, 'z', 2.68, -1, -3.1, -0.82, FLOOR, F2 - 0.16, wain, plasIn, carve)
  innerFace(g, 'z', 2.68, -1, 0.82, 3.1, FLOOR, F2 - 0.16, wain, plasIn, carve)
  innerFace(g, 'x', -3.18, 1, -2.6, 2.6, FLOOR, F2 - 0.16, wain, plasIn, carve)
  innerFace(g, 'x', 3.18, -1, -2.6, 2.6, FLOOR, F2 - 0.16, wain, plasIn, carve)
  box(g, 0, (doorH + 0.05 + F2 - 0.16) / 2, 2.65, 1.66, F2 - 0.21 - doorH, 0.07, plasIn) // over the door
  innerFace(g, 'z', -2.68, 1, -3.1, 3.1, F2, CEIL, wain, plasIn, dark, false)
  innerFace(g, 'z', 2.68, -1, -3.1, 3.1, F2, CEIL, wain, plasIn, dark, false)
  innerFace(g, 'x', -3.18, 1, -2.6, 2.6, F2, CEIL, wain, plasIn, dark, false)
  innerFace(g, 'x', 3.18, -1, -2.6, 2.6, F2, CEIL, wain, plasIn, dark, false)
  // the grand staircase up the east wall + the gallery railing around the well
  grandStair(g, stX0, stX1, stZBot, stZTop, FLOOR, F2, -1, carve)
  galleryRail(g, 'z', 1.91, stZTop, 2.62, F2, carve)
  // fireplace on the west wall, chimney breast continuing through the chamber
  fireplace(g, -3.18, 0, 1, ashlar, carve)
  box(g, -2.98, (F2 + CEIL) / 2, 0, 0.44, CEIL - F2, 1.24, ashlar(1.2, 3.5)) // upstairs breast
  box(g, -2.73, F2 + 1.2, 0, 0.1, 1.1, 0.9, tex('brick-firebox', 2, 2)) // blind flue arch
  // rugs, sconces, chandeliers — the warm liveable dressing
  flatPatch(g, -0.9, FLOOR + 0.012, 0.4, 2.6, 1.9, texFor('carpet-red', 2.6, 1.9, 1.4))
  flatPatch(g, -0.6, F2 + 0.019, 0.3, 2.8, 2.1, texFor('carpet-noble', 2.8, 2.1, 1.4))
  sconce(g, -1.6, 1.85, -2.58, 0)
  sconce(g, 1.6, 1.85, -2.58, 0)
  sconce(g, -3.08, 1.85, 1.5, Math.PI / 2)
  sconce(g, -1.6, F2 + 1.35, -2.58, 0)
  sconce(g, 1.6, F2 + 1.35, -2.58, 0)
  chandelier(g, -0.5, F2 - 0.16, 0.6)
  chandelier(g, -0.6, CEIL, 0)
  const poolG = lightPool(g, -0.5, 0.6, 1.7, 0xffc878, 0.2)
  poolG.position.y = 0.07
  const poolU = lightPool(g, -0.6, 0, 1.8, 0xffc878, 0.2)
  poolU.position.y = F2 + 0.03
  // the windows read from INSIDE too (mirrored on the interior faces)
  for (const sx of [-2.35, 2.35]) putWindow(g, sx, 1.95, 2.6, Math.PI, 0.8, 0.95)
  for (const sz of [-1.6, 1.6]) putWindow(g, -3.1, 1.95, sz, Math.PI / 2, 0.7, 0.9)
  putWindow(g, 0, 4.1, 2.6, Math.PI, 1.15, 1.25) // the oriel bay
  for (const sx of [-2.35, 2.35]) { putWindow(g, sx, 4.05, 2.6, Math.PI); putWindow(g, sx, 6.25, 2.6, Math.PI) }
  putWindow(g, 0, 6.25, 2.6, Math.PI)
  for (const sz of [-1.6, 1.6]) { putWindow(g, -3.1, 4.05, sz, Math.PI / 2); putWindow(g, 3.1, 4.05, sz, -Math.PI / 2) }
  return g
}

/** The placement layout of Rich House A — colliders, walk surfaces and the
 *  openable front door, in world space. Reads the SAME `AH` constants the mesh
 *  is built from. */
const richHouseAParts = (ox: number, oz: number, rot: number): { surfaces: WalkSurface[]; colliders: Aabb[]; door?: PropDoorSpec } => {
  const { F2, FLOOR, doorH, stX0, stX1, stZTop, stZBot } = AH
  const B = (x0: number, z0: number, x1: number, z1: number, y0?: number, y1?: number): Aabb => rBox(x0, z0, x1, z1, ox, oz, rot, y0, y1)
  const colliders: Aabb[] = [
    B(-3.64, -3.12, 3.64, -2.68), // back wall
    B(-3.62, -3.1, -3.18, 3.1), // west wall
    B(3.18, -3.1, 3.62, 3.1), // east wall
    B(-3.64, 2.68, -0.75, 3.12), // front pier W
    B(0.75, 2.68, 3.64, 3.12), // front pier E
    B(-0.75, 2.68, 0.75, 3.12, doorH, 7.3), // over-door header
    B(-1.17, 3.33, -0.73, 3.78, 0, 2.8), // porch column W
    B(0.73, 3.33, 1.17, 3.78, 0, 2.8), // porch column E
    B(-3.24, -0.9, -2.55, 0.9, 0, 2.65), // fireplace breast
    B(-3.2, -0.64, -2.75, 0.64, F2, 6.86), // chimney breast upstairs
    B(1.9, stZTop, 2.04, 1.95, 0, 4.4), // stair balustrade (seals the well, ground → rail top)
    B(1.9, 1.95, 2.04, 2.68, F2, 4.4), // gallery rail over the stair approach
    B(2.04, stZTop, stX1, -0.15, 0, 1.6) // under-stair spandrel (tall half of the run)
  ]
  const local: WalkSurface[] = [
    { x0: -3.18, z0: -2.68, x1: 3.18, z1: 2.68, yAt0: FLOOR, yAt1: FLOOR, axis: 'x' }, // ground floor
    { x0: stX0, z0: stZTop, x1: stX1, z1: stZBot, yAt0: F2, yAt1: FLOOR, axis: 'z' }, // the stair ramp
    { x0: -3.18, z0: -2.68, x1: 1.95, z1: 2.68, yAt0: F2, yAt1: F2, axis: 'x' }, // second floor
    { x0: 1.95, z0: -2.68, x1: stX1, z1: stZTop, yAt0: F2, yAt1: F2, axis: 'x' } // stair-head landing
  ]
  const [dx, dz] = rp2(0, 2.95, ox, oz, rot)
  return {
    colliders,
    surfaces: local.map((s) => rotSurface(s, ox, oz, rot)),
    door: {
      x: dx, z: dz,
      aabb: B(-0.82, 2.6, 0.82, 3.1, 0, doorH + 0.05),
      hinges: [{ name: 'leafL', openRot: 1.8 }, { name: 'leafR', openRot: -1.8 }],
      label: 'Rich House (Sun)', lockable: true
    }
  }
}

// ═══ 2. RICH HOUSE B — asymmetric villa: corner tower, balcony, side wing ═══
//
// Hollow like House A: parquet parlour with an east-wall fireplace, the grand
// stair up the WEST wall (the corner tower owns the east), gallery above.
// `richHouseBParts` reads the same `BH` constants.
const BH = {
  MW: 5.2, MD: 5.4, MX: -0.8, G: 2.9, TOP: 7.27, // main block; ground top; wall top
  F2: 3.3, CEIL: 6.8, FLOOR: 0.05, // storey heights
  DX: -1.7, doorHW: 0.65, doorH: 2.3, // door centre + opening
  stX0: -3.08, stX1: -1.96, stZTop: -1.45, stZBot: 1.55 // staircase run (west wall)
} as const

const buildRichHouseB = (): THREE.Group => {
  const g = grp()
  const { MW, MD, MX, G, F2, CEIL, FLOOR, DX, doorHW, doorH, stX0, stX1, stZTop, stZBot } = BH
  const ashlar = (w: number, h: number): THREE.Material => texFor('stone-ashlar', w, h, 2.4)
  const plas = texFor('plaster-noble-b', 6, 4.3, 3.2)
  const plasIn = texFor('plaster-noble-b', 4.6, 3.4, 3.2)
  const carve = tex('timber-carved', 7, 1)
  const slate = texFor('roof-slate', 6, 4, 2.6)
  const dark = tex('wood-dark', 1, 1)
  const marble = tex('marble-white', 2, 1)
  const wain = texFor('wainscot-noble', 4.6, 1.16, 1.16)

  // ── HOLLOW main block (shifted −x; the +x front corner belongs to the tower).
  //    Ground storey (ashlar), door opening front-left. ──
  box(g, MX, G / 2, -2.54, 5.24, G, 0.32, ashlar(5.2, 2.9)) // back
  box(g, -3.24, G / 2, 0, 0.32, G, 5.1, ashlar(5, 2.9)) // west (ends tucked into front/back)
  box(g, 1.64, G / 2, 0, 0.32, G, 5.1, ashlar(5, 2.9)) // east
  box(g, -2.885, G / 2, 2.54, 1.07, G, 0.32, ashlar(1.1, 2.9)) // front, west of the door
  box(g, 0.385, G / 2, 2.54, 2.87, G, 0.32, ashlar(2.9, 2.9)) // front, east of the door
  box(g, DX, (doorH + G) / 2, 2.54, 2 * doorHW, G - doorH, 0.32, ashlar(1.3, 0.6)) // over the door
  // jettied plaster upper storey
  box(g, MX, G + 2.185, 2.595, 5.46, 4.37, 0.43, plas) // front
  box(g, MX, G + 2.185, -2.595, 5.46, 4.37, 0.43, plas) // back
  box(g, -3.295, G + 2.185, 0, 0.43, 4.37, 5.1, plas) // west
  box(g, 1.695, G + 2.185, 0, 0.43, 4.37, 5.1, plas) // east
  for (const ex of [-1, 1]) for (const ez of [-1, 1]) {
    box(g, MX + ex * 2.67, G + 2.185, ez * 2.72, 0.22, 4.37, 0.22, dark) // corner posts hide joints
  }
  // plinth frame + threshold
  box(g, MX, 0.26, -2.6, 5.42, 0.52, 0.42, ashlar(5.4, 0.6))
  box(g, -2.93, 0.26, 2.6, 1.16, 0.52, 0.42, ashlar(1.2, 0.6))
  box(g, 0.43, 0.26, 2.6, 2.96, 0.52, 0.42, ashlar(3, 0.6))
  for (const sx of [-1, 1]) box(g, MX + sx * 2.7, 0.26, 0, 0.42, 0.52, 4.6, ashlar(4.6, 0.6))
  box(g, DX, 0.045, 2.6, 1.7, 0.09, 0.55, ashlar(1.7, 0.2)) // threshold slab
  // carved bands as PERIMETER FRAMES (storey band parted around the balcony)
  for (const sz of [-1, 1]) box(g, MX, G + 0.02, sz * 2.71, 5.7, 0.24, 0.3, carve) // jetty
  for (const sx of [-1, 1]) box(g, MX + sx * 2.77, G + 0.02, 0, 0.34, 0.24, 5.2, carve)
  box(g, -3.25, 5.12, 2.72, 0.6, 0.16, 0.28, carve) // storey band, west of the balcony
  box(g, 0.75, 5.12, 2.72, 2.4, 0.16, 0.28, carve) // east of the balcony
  box(g, MX, 5.12, -2.72, 5.6, 0.16, 0.28, carve)
  for (const sx of [-1, 1]) box(g, MX + sx * 2.78, 5.12, 0, 0.32, 0.16, 5.2, carve)
  for (const sz of [-1, 1]) box(g, MX, 7.16, sz * 2.77, 5.8, 0.22, 0.34, carve) // cornice
  for (const sx of [-1, 1]) box(g, MX + sx * 2.84, 7.16, 0, 0.34, 0.22, 5.3, carve)
  // ── steep hipped roof with REAL eaves: base rim BELOW the cornice top and
  //    overhanging it, so the pyramid clears the carved fascia on every side ──
  hipRoof(g, MX, 7.22, 0, MW + 1.3, MD + 1.2, 3.1, slate)
  sphere(g, MX, 10.42, 0, 0.12, gold(), 8, 6)
  // chimney breaking the hip
  box(g, MX - 1.3, 8.9, -1.2, 0.56, 2.6, 0.56, ashlar(0.6, 2.6))
  box(g, MX - 1.3, 10.22, -1.2, 0.72, 0.14, 0.72, ashlar(0.8, 0.2))

  const zF = MD / 2
  // ── CORNER TOWER (front-right), rising past the roof, conical slate cap ──
  const TX = 2.35, TZ = 1.6
  cyl(g, TX, 0.6, TZ, 1.28, 1.42, 1.2, 12, ashlar(4, 1.2)) // battered foot
  cyl(g, TX, G / 2 + 0.3, TZ, 1.16, 1.22, G + 0.6, 12, ashlar(4, 3))
  cyl(g, TX, G + 0.1, TZ, 1.34, 1.28, 0.3, 12, marble) // corbel ring
  cyl(g, TX, (G + 8.5) / 2 + 0.1, TZ, 1.24, 1.24, 8.5 - G + 0.2, 12, texFor('plaster-noble-b', 4, 5.6, 3.2))
  cyl(g, TX, 5.85, TZ, 1.32, 1.32, 0.16, 12, carve) // string ring
  cyl(g, TX, 8.42, TZ, 1.42, 1.3, 0.3, 12, carve) // eaves corbel
  cone(g, TX, 8.55 + 1.45, TZ, 1.52, 2.9, 12, slate) // conical roof
  sphere(g, TX, 10.12, TZ, 0.11, gold(), 8, 6)
  cyl(g, TX, 10.55, TZ, 0.024, 0.024, 0.85, 6, tex('iron-forge', 1, 2))
  plane(g, TX + 0.44, 10.75, TZ, 0.82, 0.45, cut('pennant-castle')) // fluttering pennon
  // tower windows on three exposures, two levels
  for (const [dx, dz, ry] of [[0, 1.25, 0], [1.25, 0, Math.PI / 2], [0.92, 0.92, Math.PI / 4]] as const) {
    putWindow(g, TX + dx, 4.4, TZ + dz, ry, 0.55, 1.0)
    putWindow(g, TX + dx, 6.9, TZ + dz, ry, 0.55, 1.0)
  }
  // moon banner on the tower — hangs from a hoop PROUD of the marble corbel ring
  // (r 1.34), which otherwise pokes through the cloth
  putBanner(g, 'banner-noble-b', TX, 3.55, TZ + 1.44, 0, 0.56)

  // ── OPENABLE double door (front-left) + BALCONY with marble balustrade ──
  const dz = zF + SK
  for (const sx of [-1, 1]) box(g, DX + sx * 0.72, 1.2, zF, 0.14, 2.4, 0.18, dark) // jambs
  box(g, DX, 2.42, zF, 1.74, 0.2, 0.18, carve) // carved door head
  box(g, DX - 0.85, 1.2, dz + 0.06, 0.24, 2.4, 0.1, ashlar(0.3, 2.4)) // pilasters
  box(g, DX + 0.85, 1.2, dz + 0.06, 0.24, 2.4, 0.1, ashlar(0.3, 2.4))
  doubleDoor(g, DX, zF - 0.15, 2 * doorHW, doorH)
  flatPatch(g, DX, 0.042, 3.3, 2.6, 1.3, texFor('floor-paving', 2.6, 1.3, 1.5)) // paved apron
  // balcony slab + balustrade + tall french window behind
  const BY = 5.12, BW2 = 2.3, BD = 0.85
  box(g, DX, BY, zF + BD / 2 + 0.08, BW2, 0.16, BD, marble)
  box(g, DX, BY - 0.18, zF + BD / 2 + 0.02, BW2 - 0.5, 0.14, BD - 0.3, carve) // corbel
  const bz = zF + BD + 0.03
  for (let i = 0; i < 6; i++) {
    const bx = DX - BW2 / 2 + 0.18 + (i * (BW2 - 0.36)) / 5
    cyl(g, bx, BY + 0.36, bz, 0.05, 0.065, 0.5, 8, marble)
  }
  for (const sx of [-1, 1]) for (let i = 0; i < 2; i++) {
    cyl(g, DX + sx * (BW2 / 2 - 0.04), BY + 0.36, zF + 0.2 + i * (BD - 0.24), 0.05, 0.065, 0.5, 8, marble)
  }
  box(g, DX, BY + 0.68, bz, BW2 + 0.1, 0.09, 0.14, marble) // rail front
  for (const sx of [-1, 1]) box(g, DX + sx * BW2 / 2, BY + 0.68, zF + BD / 2 + 0.06, 0.09, 0.09, BD, marble) // rail sides
  // french door onto the balcony — sized to sit BETWEEN balustrade top (~5.8)
  // visually and the cornice underside (~7.05); the old 2.1 m leaf ran into the
  // roof zone and left the balcony fronting bare wall
  box(g, DX, 6.02, zF + 0.11 + 0.04, 1.15, 1.78, 0.08, tex('door-noble', 1, 1))
  box(g, DX, 6.98, zF + 0.11 + 0.03, 1.35, 0.14, 0.07, marble) // door lintel
  putWindow(g, DX - 1.6, 6.3, zF + 0.11 + SK, 0, 0.6, 1.0)

  // scattered windows (asymmetric rhythm)
  putWindow(g, MX + 1.35, 4.1, zF + 0.11 + SK, 0, 0.85, 1.15, true)
  putWindow(g, MX - 1.7, 4.1, zF + 0.11 + SK, 0, 0.7, 1.15)
  putWindow(g, MX + 0.6, 1.95, zF + SK, 0, 0.8, 0.95, true)
  for (const sz of [-1.5, 1.1]) {
    putWindow(g, MX - MW / 2 - 0.11 - SK, 4.1, sz, -Math.PI / 2)
    putWindow(g, MX - MW / 2 - 0.11 - SK, 6.3, sz, -Math.PI / 2, 0.65, 0.95)
  }
  putWindow(g, MX + MW / 2 + 0.11 + SK, 6.3, -1.4, Math.PI / 2, 0.75, 1.1)
  putWindow(g, MX, 4.1, -MD / 2 - 0.11 - SK, Math.PI, 0.85, 1.15)
  putWindow(g, MX + 1.6, 6.3, -MD / 2 - 0.11 - SK, Math.PI, 0.75, 1.05)

  // ── low SIDE WING on the left with its own hipped roof. The carve eave band
  //    SITS ON the masonry (wall top 2.8 — band overlaps it 2 cm, no air gap;
  //    the old band floated 0.39 above the wall and the roof hovered with it)
  //    and the hip's base rim tucks inside the band so the eaves kiss it. ──
  const WX = MX - MW / 2 - 0.7
  box(g, WX, 0.22, 0.4, 1.9, 0.44, 4.4, ashlar(2, 0.5))
  box(g, WX, 1.4, 0.4, 1.7, 2.8, 4.2, ashlar(1.7, 2.8))
  box(g, WX, 2.87, 0.4, 1.86, 0.18, 4.36, carve) // eave band 2.78..2.96
  hipRoof(g, WX, 2.92, 0.4, 2.2, 4.7, 1.35, slate)
  putWindow(g, WX - 0.1, 1.9, 0.4 + 2.1 + SK, 0, 0.65, 0.9, true)
  putWindow(g, WX - 0.85 - SK, 1.9, 1.2, -Math.PI / 2, 0.65, 0.9)

  // ═══ INTERIOR — hall + parlour, west-wall grand stair, galleried chamber ═══
  flatPatch(g, MX, FLOOR, 0, 4.54, 4.74, texFor('parquet-noble', 4.5, 4.7, 1.6)) // parquet
  box(g, -0.19, F2 - 0.08, 0, 3.54, 0.16, 4.96, dark) // second-floor slab (east of the well)
  box(g, -2.57, F2 - 0.08, -1.97, 1.26, 0.16, 1.06, dark) // stair-head landing
  flatPatch(g, -0.24, F2 + 0.007, 0, 3.44, 4.74, texFor('parquet-noble', 3.4, 4.7, 1.6))
  flatPatch(g, -2.52, F2 + 0.007, -1.92, 1.12, 0.94, texFor('parquet-noble', 1.1, 0.9, 1.6))
  for (const bz of [-1.55, 0, 1.55]) box(g, -0.24, F2 - 0.21, bz, 3.4, 0.12, 0.16, dark) // beams
  flatPatch(g, MX, CEIL, 0, 4.54, 4.74, texFor('plaster-noble-b', 4.5, 4.7, 3.2), false) // ceiling
  // wainscot + plaster, both storeys (front parted at the door)
  innerFace(g, 'z', -2.38, 1, -3.0, 1.4, FLOOR, F2 - 0.16, wain, plasIn, carve)
  innerFace(g, 'z', 2.38, -1, -3.0, -2.42, FLOOR, F2 - 0.16, wain, plasIn, carve)
  innerFace(g, 'z', 2.38, -1, -0.98, 1.4, FLOOR, F2 - 0.16, wain, plasIn, carve)
  innerFace(g, 'x', -3.08, 1, -2.3, 2.3, FLOOR, F2 - 0.16, wain, plasIn, carve)
  innerFace(g, 'x', 1.48, -1, -2.3, 2.3, FLOOR, F2 - 0.16, wain, plasIn, carve)
  box(g, DX, (doorH + 0.05 + F2 - 0.16) / 2, 2.35, 1.46, F2 - 0.21 - doorH, 0.07, plasIn) // over the door
  innerFace(g, 'z', -2.38, 1, -3.0, 1.4, F2, CEIL, wain, plasIn, dark, false)
  innerFace(g, 'z', 2.38, -1, -3.0, 1.4, F2, CEIL, wain, plasIn, dark, false)
  innerFace(g, 'x', -3.08, 1, -2.3, 2.3, F2, CEIL, wain, plasIn, dark, false)
  innerFace(g, 'x', 1.48, -1, -2.3, 2.3, F2, CEIL, wain, plasIn, dark, false)
  // grand stair up the west wall + gallery railing along the well
  grandStair(g, stX0, stX1, stZBot, stZTop, FLOOR, F2, 1, carve)
  galleryRail(g, 'z', -1.9, stZTop, 2.32, F2, carve)
  // fireplace on the east wall (clear of the tower nook), breast continuing up
  fireplace(g, 1.48, -0.6, -1, ashlar, carve)
  box(g, 1.28, (F2 + CEIL) / 2, -0.6, 0.44, CEIL - F2, 1.1, ashlar(1.1, 3.5))
  box(g, 1.03, F2 + 1.2, -0.6, 0.1, 1.1, 0.85, tex('brick-firebox', 2, 2)) // blind flue arch
  // rugs, sconces, chandeliers
  flatPatch(g, -0.6, FLOOR + 0.012, -0.3, 2.2, 1.7, texFor('carpet-noble', 2.2, 1.7, 1.4))
  flatPatch(g, -0.3, F2 + 0.019, 0.4, 2.4, 1.8, texFor('carpet-red', 2.4, 1.8, 1.4))
  sconce(g, -1.0, 1.85, -2.28, 0)
  sconce(g, 0.6, 1.85, -2.28, 0)
  sconce(g, -2.98, 1.85, 2.0, Math.PI / 2)
  sconce(g, -1.0, F2 + 1.35, -2.28, 0)
  sconce(g, 0.6, F2 + 1.35, -2.28, 0)
  chandelier(g, -0.5, F2 - 0.16, 0.9)
  chandelier(g, -0.3, CEIL, 0)
  const poolG = lightPool(g, -0.5, 0.6, 1.6, 0xffc878, 0.2)
  poolG.position.y = 0.07
  const poolU = lightPool(g, -0.3, 0.2, 1.7, 0xffc878, 0.2)
  poolU.position.y = F2 + 0.03
  // the windows read from inside too
  putWindow(g, -0.2, 1.95, 2.315, Math.PI, 0.8, 0.95)
  putWindow(g, 0.55, 4.1, 2.315, Math.PI, 0.85, 1.15)
  putWindow(g, -2.5, 4.1, 2.315, Math.PI, 0.7, 1.15)
  putWindow(g, DX, 5.9, 2.315, Math.PI, 1.0, 1.5) // the french door, read from inside
  for (const sz of [-1.5, 1.1]) putWindow(g, -3.015, 4.1, sz, Math.PI / 2)
  putWindow(g, 1.415, 6.2, -1.4, -Math.PI / 2, 0.75, 1.0)
  putWindow(g, -0.8, 4.1, -2.315, 0, 0.85, 1.15)
  putWindow(g, 0.8, 6.2, -2.315, 0, 0.75, 1.05)
  return g
}

/** The placement layout of Rich House B — colliders, walk surfaces and the
 *  openable front door, in world space (same `BH` constants as the mesh). */
const richHouseBParts = (ox: number, oz: number, rot: number): { surfaces: WalkSurface[]; colliders: Aabb[]; door?: PropDoorSpec } => {
  const { F2, FLOOR, doorH, DX, stX0, stX1, stZTop, stZBot } = BH
  const B = (x0: number, z0: number, x1: number, z1: number, y0?: number, y1?: number): Aabb => rBox(x0, z0, x1, z1, ox, oz, rot, y0, y1)
  const colliders: Aabb[] = [
    B(-3.53, -2.81, 1.93, -2.38), // back wall
    B(-3.51, -2.7, -3.08, 2.7), // west wall
    B(1.48, -2.7, 1.91, 2.7), // east wall
    B(-3.53, 2.38, -2.35, 2.81), // front, west of the door
    B(-1.05, 2.38, 1.93, 2.81), // front, east of the door
    B(-2.35, 2.38, -1.05, 2.81, doorH, 7.27), // over-door header
    B(0.95, -1.5, 1.56, 0.32, 0, 2.65), // fireplace breast
    B(1.02, -1.2, 1.56, 0.05, F2, 6.8), // chimney breast upstairs
    B(-2.02, stZTop, -1.88, 1.6, 0, 4.4), // stair balustrade (seals the well)
    B(-2.02, 1.6, -1.88, 2.38, F2, 4.4), // gallery rail over the stair approach
    B(stX0, stZTop, stX1, 0.0, 0, 1.6), // under-stair spandrel
    B(1.0, 0.25, 3.7, 2.95), // corner tower (bulges into the SE nook)
    B(-5.05, -1.8, -3.15, 2.6, 0, 4.35) // side wing (roof apex now 4.27)
  ]
  const local: WalkSurface[] = [
    { x0: -3.08, z0: -2.38, x1: 1.48, z1: 2.38, yAt0: FLOOR, yAt1: FLOOR, axis: 'x' }, // ground floor
    { x0: stX0, z0: stZTop, x1: stX1, z1: stZBot, yAt0: F2, yAt1: FLOOR, axis: 'z' }, // stair ramp
    { x0: stX1, z0: -2.38, x1: 1.48, z1: 2.38, yAt0: F2, yAt1: F2, axis: 'x' }, // second floor
    { x0: stX0, z0: -2.38, x1: stX1, z1: stZTop, yAt0: F2, yAt1: F2, axis: 'x' } // stair-head landing
  ]
  const [dwx, dwz] = rp2(DX, 2.8, ox, oz, rot)
  return {
    colliders,
    surfaces: local.map((s) => rotSurface(s, ox, oz, rot)),
    door: {
      x: dwx, z: dwz,
      aabb: B(DX - 0.72, 2.3, DX + 0.72, 2.78, 0, doorH + 0.05),
      hinges: [{ name: 'leafL', openRot: 1.8 }, { name: 'leafR', openRot: -1.8 }],
      label: 'Rich House (Moon)', lockable: true
    }
  }
}

// ═══ 3. FOUNTAIN NOBLE — octagonal tiered marble fountain, gilded finial ═══
const buildFountainNoble = (): THREE.Group => {
  const g = grp()
  const marble = tex('marble-white', 3, 1)
  const marbleV = tex('marble-white', 2, 2)
  const water = texD('water', 3, 3)
  const R = Math.PI / 8 // face the octagon flat-side to +z
  // stepped octagonal plinth + basin wall + moulded lip
  const step = cyl(g, 0, 0.09, 0, 2.62, 2.72, 0.18, 8, marble); step.rotation.y = R
  const wall = cyl(g, 0, 0.44, 0, 2.28, 2.38, 0.7, 8, marble); wall.rotation.y = R
  const lip = cyl(g, 0, 0.84, 0, 2.42, 2.34, 0.14, 8, marble); lip.rotation.y = R
  const inner = cyl(g, 0, 0.5, 0, 2.1, 2.1, 0.62, 8, marbleV); inner.rotation.y = R
  // basin water
  cyl(g, 0, 0.72, 0, 2.08, 2.08, 0.035, 16, water)
  // 8 small marble pilasters on the basin corners + 4 gilded orbs
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + R + Math.PI / 8
    const px = Math.cos(a) * 2.36, pz = Math.sin(a) * 2.36
    box(g, px, 0.5, pz, 0.24, 0.98, 0.24, marbleV).rotation.y = -a
    if (i % 2 === 0) sphere(g, px, 1.1, pz, 0.09, gold(), 8, 6)
  }
  // sculpted centre column
  const ped = cyl(g, 0, 0.36, 0, 0.56, 0.66, 0.5, 8, marbleV); ped.rotation.y = R
  cyl(g, 0, 0.68, 0, 0.4, 0.52, 0.2, 12, marble)
  cyl(g, 0, 1.3, 0, 0.28, 0.34, 1.1, 12, marbleV) // shaft
  cyl(g, 0, 1.68, 0, 0.4, 0.3, 0.16, 12, marble) // astragal
  // middle bowl + its water
  cyl(g, 0, 1.98, 0, 1.18, 0.3, 0.42, 12, marble)
  cyl(g, 0, 2.13, 0, 1.12, 1.12, 0.03, 14, water)
  cyl(g, 0, 2.24, 0, 1.22, 1.16, 0.08, 12, marble) // bowl lip
  // upper shaft + small bowl
  cyl(g, 0, 2.62, 0, 0.16, 0.22, 0.7, 10, marbleV)
  cyl(g, 0, 3.06, 0, 0.62, 0.16, 0.3, 12, marble)
  cyl(g, 0, 3.17, 0, 0.56, 0.56, 0.025, 12, water)
  cyl(g, 0, 3.25, 0, 0.66, 0.6, 0.06, 12, marble)
  // gilded crown finial
  sphere(g, 0, 3.42, 0, 0.12, gold(), 8, 6)
  cone(g, 0, 3.66, 0, 0.09, 0.36, 8, gold())
  sphere(g, 0, 3.88, 0, 0.05, gold(), 6, 5)
  // falling water: slim TRANSLUCENT sheets from top bowl → middle bowl → basin
  // (opaque strips read as painted ribbons; a touch of transparency reads as water)
  const stream = (rx: number, ry: number): THREE.Material => {
    const m = texD('water', rx, ry) as THREE.MeshBasicMaterial
    m.transparent = true; m.opacity = 0.72; m.depthWrite = false
    return m
  }
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4
    const p1 = plane(g, Math.cos(a) * 0.58, 2.66, Math.sin(a) * 0.58, 0.09, 0.95, stream(1, 2), -a + Math.PI / 2)
    p1.rotation.z = 0.06
    const p2 = plane(g, Math.cos(a) * 1.16, 1.45, Math.sin(a) * 1.16, 0.13, 1.45, stream(1, 3), -a + Math.PI / 2)
    p2.rotation.z = 0.05
  }
  // faint spray glow at the impact rings
  const mist = glow(0xbfe0e8, 0.16)
  cyl(g, 0, 0.76, 0, 1.3, 1.3, 0.05, 14, mist)
  return g
}

// ═══ 4. LANTERN NOBLE — gilded rich-district street lantern ═══
const buildLanternNoble = (): THREE.Group => {
  const g = grp()
  const iron = tex('iron-forge', 1, 8)
  const marble = tex('marble-white', 1, 1)
  const cage = flat(0x1a1611)
  const gld = gold()
  // octagonal marble plinth + gilded base collar
  const pl = cyl(g, 0, 0.19, 0, 0.26, 0.32, 0.38, 8, marble); pl.rotation.y = Math.PI / 8
  cyl(g, 0, 0.42, 0, 0.13, 0.17, 0.1, 8, gld)
  // fluted post with gilded collars
  cyl(g, 0, 1.85, 0, 0.06, 0.09, 2.8, 8, iron)
  for (const cy of [1.0, 2.2]) cyl(g, 0, cy, 0, 0.085, 0.095, 0.07, 8, gld)
  cyl(g, 0, 3.18, 0, 0.11, 0.08, 0.09, 8, gld) // capital under the head
  // two scroll arms with gilded drops
  for (const sx of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.024, 6, 12, Math.PI * 1.1), cage)
    arm.position.set(sx * 0.17, 3.05, 0); arm.rotation.z = sx > 0 ? -0.4 : Math.PI + 0.4
    g.add(arm)
    sphere(g, sx * 0.33, 2.92, 0, 0.035, gld, 6, 5)
  }
  // lantern head: glazed leaded box in a dark cage with a gilded crown
  const hy = 3.62
  box(g, 0, hy - 0.26, 0, 0.46, 0.07, 0.46, cage) // floor
  for (const cx2 of [-0.2, 0.2]) for (const cz2 of [-0.2, 0.2]) box(g, cx2, hy, cz2, 0.045, 0.6, 0.045, cage)
  const gl = texD('glass-leaded', 1, 1)
  for (const [px, pz, ry] of [[0, 0.21, 0], [0, -0.21, Math.PI], [0.21, 0, Math.PI / 2], [-0.21, 0, -Math.PI / 2]] as const) {
    plane(g, px, hy, pz, 0.37, 0.5, gl, ry)
  }
  box(g, 0, hy + 0.31, 0, 0.5, 0.07, 0.5, cage) // cap plate
  cone(g, 0, hy + 0.48, 0, 0.34, 0.3, 8, gld) // gilded crown roof
  sphere(g, 0, hy + 0.69, 0, 0.055, gld, 6, 5)
  cone(g, 0, hy + 0.82, 0, 0.03, 0.2, 6, gld)
  // warm flame + halo + pool on the paving
  const pane = glow(0xffd27a, 0.85); pane.side = THREE.DoubleSide
  plane(g, 0, hy, 0, 0.3, 0.42, pane, 0)
  plane(g, 0, hy, 0, 0.3, 0.42, pane, Math.PI / 2)
  sphere(g, 0, hy, 0, 0.12, glow(0xff9a3c, 0.4), 8, 6)
  lightPool(g, 0, 0, 2.4, 0xffc878, 0.34)
  return g
}

// ═══ 5. CASTLE — curtain wall, corner towers, gatehouse, keep. The crown jewel. ═══
const buildCastle = (): THREE.Group => {
  const g = grp()
  const HW = 11, HD = 9 // curtain half-extents
  const WH = 6 // curtain wall height
  const stone = (w: number, h: number): THREE.Material => texFor('castle-stone', w, h, 3)
  const stoneD = (w: number, h: number): THREE.Material => texFor('castle-stone-dark', w, h, 3)
  const ash = (w: number, h: number): THREE.Material => texFor('stone-ashlar', w, h, 2.4)
  const slate = texFor('roof-slate', 6, 5, 2.6)
  const merl = tex('castle-stone', 1, 1)

  // ── curtain walls (front wall split around the gatehouse) ──
  const wallT = 1.4
  const mkWall = (cx: number, cz: number, sx: number, sz: number): void => {
    box(g, cx, 0.44, cz, sx + 0.5, 0.88, sz + 0.5, ash(sx, 1)) // battered plinth
    box(g, cx, WH / 2, cz, sx, WH, sz, stone(Math.max(sx, sz), WH))
    box(g, cx, 3.24, cz, sx + 0.3, 0.18, sz + 0.3, ash(Math.max(sx, sz), 0.3)) // string course
    box(g, cx, WH + 0.26, cz, sx + 0.24, 0.52, sz + 0.24, stone(Math.max(sx, sz), 0.6)) // parapet band
  }
  mkWall(-7.1, HD, 7.8, wallT) // front west
  mkWall(7.1, HD, 7.8, wallT) // front east
  mkWall(0, -HD, 2 * HW - 3, wallT) // back
  mkWall(-HW, 0, wallT, 2 * HD - 3) // west
  mkWall(HW, 0, wallT, 2 * HD - 3) // east
  merlonRow(g, merl, -10.6, HD, -3.6, HD, WH + 0.52)
  merlonRow(g, merl, 3.6, HD, 10.6, HD, WH + 0.52)
  merlonRow(g, merl, -10.2, -HD, 10.2, -HD, WH + 0.52)
  merlonRow(g, merl, -HW, -7.2, -HW, 7.2, WH + 0.52)
  merlonRow(g, merl, HW, -7.2, HW, 7.2, WH + 0.52)
  // buttresses + arrow slits along the exterior faces
  // dressed-ashlar buttresses — deliberately a DIFFERENT masonry than the rubble
  // curtain, so the piers read as structure instead of melting into the wall
  for (const bx of [-8.9, -5.3, 5.3, 8.9]) {
    box(g, bx, 2.4, HD + wallT / 2 + 0.28, 0.72, 4.8, 0.6, ash(0.7, 4.8))
    const cap = cone(g, bx, 5.05, HD + wallT / 2 + 0.28, 0.5, 0.5, 4, ash(0.6, 0.6)); cap.rotation.y = Math.PI / 4
    arrowSlit(g, bx + 1.8, 4.5, HD + wallT / 2 + SK, 0)
  }
  for (const bz of [-5.4, -1.8, 1.8, 5.4]) for (const sx of [-1, 1]) {
    box(g, sx * (HW + wallT / 2 + 0.28), 2.4, bz, 0.6, 4.8, 0.72, ash(0.7, 4.8))
    const cap = cone(g, sx * (HW + wallT / 2 + 0.28), 5.05, bz, 0.5, 0.5, 4, ash(0.6, 0.6)); cap.rotation.y = Math.PI / 4
    arrowSlit(g, sx * (HW + wallT / 2 + SK), 4.5, bz + 1.6, sx > 0 ? Math.PI / 2 : -Math.PI / 2)
  }
  for (const bx of [-7.5, -3.7, 3.7, 7.5]) arrowSlit(g, bx, 4.5, -HD - wallT / 2 - SK, Math.PI)

  // ── corner towers with conical roofs + pennants ──
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const tx = sx * HW, tz = sz * HD
    cyl(g, tx, 0.7, tz, 2.5, 2.85, 1.4, 12, ash(8, 1.4)) // battered foot
    cyl(g, tx, 4.8, tz, 2.3, 2.5, 8.4, 12, stone(9, 8.6))
    cyl(g, tx, 3.24, tz, 2.44, 2.44, 0.18, 12, ash(9, 0.3)) // string ring
    cyl(g, tx, 6.44, tz, 2.44, 2.44, 0.18, 12, ash(9, 0.3))
    cyl(g, tx, 9.28, tz, 2.62, 2.36, 0.62, 12, stone(9, 0.7)) // corbelled crown
    // machicolation dentils under the crown — dark WARM stone, not pure black:
    // pitch-black cubes silhouette as floating blobs against the pale drum/sky
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2
      box(g, tx + Math.cos(a) * 2.42, 8.86, tz + Math.sin(a) * 2.42, 0.24, 0.28, 0.24, flat(0x3c3831))
    }
    cone(g, tx, 9.6 + 1.75, tz, 2.58, 3.5, 12, slate) // conical slate roof
    sphere(g, tx, 11.5, tz, 0.13, gold(), 8, 6)
    cyl(g, tx, 12.05, tz, 0.028, 0.028, 1.1, 6, tex('iron-forge', 1, 2))
    plane(g, tx + 0.55, 12.35, tz, 1.05, 0.58, cut('pennant-castle'))
    arrowSlit(g, tx + (sz > 0 ? 0 : 0), 4.9, tz + sz * (2.4 + SK), sz > 0 ? 0 : Math.PI)
    arrowSlit(g, tx + sx * (2.4 + SK), 6.6, tz, sx > 0 ? Math.PI / 2 : -Math.PI / 2)
  }

  // ── GATEHOUSE: twin square towers + machicolated bridge + gate + portcullis ──
  const GT = 10 // gate tower height
  for (const sx of [-1, 1]) {
    const gx = sx * 3.05
    box(g, gx, 0.5, HD, 3.0, 1.0, 3.6, ash(3, 1)) // plinth
    box(g, gx, GT / 2, HD, 2.6, GT, 3.2, stone(3, GT))
    box(g, gx, 3.24, HD, 2.84, 0.18, 3.44, ash(3, 0.3))
    box(g, gx, 7.3, HD, 2.84, 0.18, 3.44, ash(3, 0.3))
    box(g, gx, GT + 0.22, HD, 2.84, 0.46, 3.44, stone(3, 0.5)) // parapet
    merlonRow(g, merl, gx - 1.2, HD + 1.62, gx + 1.2, HD + 1.62, GT + 0.44, 0.66, 0.44, 0.3)
    merlonRow(g, merl, gx - 1.2, HD - 1.62, gx + 1.2, HD - 1.62, GT + 0.44, 0.66, 0.44, 0.3)
    merlonRow(g, merl, gx + sx * 1.42, HD - 1.1, gx + sx * 1.42, HD + 1.1, GT + 0.44, 0.66, 0.3, 0.44)
    const cap = cone(g, gx, GT + 0.6 + 0.9, HD, 1.7, 1.8, 4, slate); cap.rotation.y = Math.PI / 4 // slate pyramid
    sphere(g, gx, GT + 2.6, HD, 0.1, gold(), 8, 6)
    cyl(g, gx, GT + 3.05, HD, 0.024, 0.024, 0.8, 6, tex('iron-forge', 1, 2))
    plane(g, gx + 0.44, GT + 3.25, HD, 0.82, 0.46, cut('pennant-castle'))
    arrowSlit(g, gx, 8.4, HD + 1.6 + SK, 0)
    // tower banners hang BETWEEN the two proud string courses (3.24 / 7.3), so
    // neither band impales the cloth
    plane(g, gx, 5.5, HD + 1.6 + 0.04, 0.9, 1.62, cut('banner-castle'))
  }
  // machicolated bridge over the gate
  box(g, 0, 7.5, HD, 3.6, 2.4, 2.9, stone(3.6, 2.4))
  // front lip — hangs 4cm BELOW the bridge underside (6.3): its bottom face must
  // not share the bridge's bottom plane (zfight.test's coplanar-horizontal check)
  box(g, 0, 6.38, HD + 1.5, 3.5, 0.24, 0.34, ash(3.5, 0.3))
  for (let i = 0; i < 6; i++) box(g, -1.45 + i * 0.58, 6.2, HD + 1.42, 0.26, 0.3, 0.26, flat(0x3c3831)) // machicolations — dark stone, not black
  merlonRow(g, merl, -1.4, HD + 1.32, 1.4, HD + 1.32, 8.7, 0.6, 0.42, 0.3)
  arrowSlit(g, 0, 7.7, HD + 1.45 + SK, 0)
  // central royal banner sits UNDER the machicolation lip (lip bottom 6.3), proud
  // of the bridge face (10.45) but behind the lip front (10.67)
  plane(g, 0, 5.28, HD + 1.48, 1.05, 1.9, cut('banner-castle'))
  // gate passage: a REAL open tunnel through the gatehouse (the old solid
  // "passage core" sealed it shut). Front arch dressing + a paved floor, WORKING
  // double doors recessed at z 8.3 on named pivots (`castleGates` wires them as
  // an openable town-style gate), and the portcullis WINCHED UP into the bridge
  // — the castle is not under siege; only its teeth peek below the arch lintel.
  for (const sx of [-1, 1]) box(g, sx * 1.66, 2.3, HD + 0.42, 0.5, 4.6, 0.5, ash(0.5, 4.6)) // jambs
  box(g, 0, 4.02, HD + 0.42, 3.9, 0.5, 0.5, ash(3.9, 0.5)) // lintel
  box(g, 0, 4.5, HD + 0.38, 3.0, 0.46, 0.42, ash(3, 0.5)) // corbel step
  box(g, 0, 4.9, HD + 0.34, 2.0, 0.4, 0.38, ash(2, 0.4)) // corbel step 2
  const pc = cut('portcullis') as THREE.MeshBasicMaterial
  plane(g, 0, 5.05, HD + 0.56, 3.0, 3.0, pc) // raised portcullis: bottom 3.55, under the lintel base 3.77; top vanishes into the bridge
  // paved tunnel floor (its own height — off the forecourt apron's 0.045)
  const tunnelFloor = new THREE.Mesh(new THREE.PlaneGeometry(3.1, 4.0), tex('floor-paving', 3, 4))
  tunnelFloor.rotation.x = -Math.PI / 2
  tunnelFloor.position.set(0, 0.06, HD)
  g.add(tunnelFloor)
  // recessed door frame inside the tunnel + the two hinged leaves. Each leaf is
  // one half of the door-castle sheet (cloned map, half repeat) so the pair
  // reassembles the full studded double door.
  const GATE_DOOR_Z = HD - 0.7 // 8.3 — recessed so the shut-gate collider clears the RICH node
  for (const sx of [-1, 1]) box(g, sx * 1.72, 2.05, GATE_DOOR_Z, 0.44, 4.1, 0.5, ash(0.5, 4.1)) // rear jambs
  box(g, 0, 4.05, GATE_DOOR_Z, 3.9, 0.54, 0.5, ash(3.9, 0.5)) // rear header (ends sink into the towers)
  const doorHalf = (right: boolean): THREE.Material => {
    const m = (tex('door-castle', 1, 1) as THREE.MeshBasicMaterial).clone()
    if (m.map) {
      m.map = m.map.clone()
      m.map.repeat.set(0.5, 1)
      m.map.offset.set(right ? 0.5 : 0, 0)
      m.map.needsUpdate = true
    }
    return m
  }
  for (const s of [-1, 1]) {
    const pivot = new THREE.Group()
    pivot.name = s < 0 ? 'castleGateL' : 'castleGateR'
    pivot.position.set(s * 1.48, 0, GATE_DOOR_Z)
    box(pivot, -s * 0.73, 1.92, 0, 1.46, 3.68, 0.14, doorHalf(s > 0))
    sphere(pivot, -s * 1.32, 1.9, 0.11, 0.05, gold(), 6, 5) // ring pull by the meeting stile
    g.add(pivot)
  }
  // stepped entrance
  for (let i = 0; i < 3; i++) box(g, 0, 0.3 - i * 0.12, HD + 1.6 + i * 0.42, 4.6 + i * 0.4, 0.14, 0.7, ash(4.6, 0.3))
  // wrought fire-cressets flanking the gate — a small warm glow accent at night
  for (const sx of [-1, 1]) {
    const cx = sx * 2.15, cz2 = HD + 1.72
    cyl(g, cx, 1.5, cz2, 0.035, 0.05, 1.7, 8, tex('iron-forge', 1, 4))
    cyl(g, cx, 2.42, cz2, 0.16, 0.1, 0.2, 8, tex('iron-forge', 2, 1)) // basket
    sphere(g, cx, 2.56, cz2, 0.11, glow(0xffa63c, 0.85), 8, 6) // ember glow
    sphere(g, cx, 2.6, cz2, 0.2, glow(0xff8a2a, 0.22), 8, 6) // halo
  }

  // ── KEEP — the tall dark heart of the castle. Its ground floor is a REAL
  //    room now: the THRONE HALL (hollow walls + a working doorway), with the
  //    solid upper storeys stacked above. The y-4.5 string course hides the
  //    stack seam; the corner quoins seal the front-corner slivers. ──
  const KW = 8, KD = 7, KH = 13, KZ = -1.8
  const KT = 0.7 // ground-floor wall thickness
  const KIH = 4.4 // throne-hall ceiling height (just under the 4.5 string course)
  const KDW = 2.0, KDH = 3.4 // keep doorway
  const KFZ = KZ + KD / 2, KBZ = KZ - KD / 2 // front / back wall planes
  // battered plinth — a perimeter RING (the hall floor lives inside), parting
  // at the doorway. Side runs sit 2 cm lower + inset so no face lands on the
  // front/back runs' planes; inner faces hide inside the wall thickness.
  for (const s of [-1, 1]) box(g, s * 2.75, 0.6, KFZ - 0.175, 3.1, 1.2, 0.95, ash(3.1, 1.2)) // front cheeks (doorway gap x ±1.2) — proud to z 2.0, inner face hidden in the wall
  box(g, 0, 0.6, KBZ + 0.175, KW + 0.6, 1.2, 0.95, ash(8.6, 1.2)) // back run — z −5.6..−4.65
  for (const s of [-1, 1]) box(g, s * 3.8, 0.59, KZ, 0.96, 1.18, KD + 0.5, ash(1, 1.2)) // side runs
  // ground-floor walls (the throne hall's shell)
  box(g, 0, KIH / 2, KBZ + KT / 2, KW, KIH, KT, stoneD(8, KIH)) // back wall
  for (const s of [-1, 1]) box(g, s * (KW / 2 - KT / 2), KIH / 2, KZ, KT, KIH, KD - 0.06, stoneD(7, KIH)) // side walls (ends off the front/back planes)
  for (const s of [-1, 1]) box(g, s * 2.485, KIH / 2, KFZ - KT / 2, 2.97, KIH, KT, stoneD(3, KIH)) // front wall, parted at the doorway
  box(g, 0, (KDH + KIH) / 2, KFZ - 0.35, KDW + 0.4, KIH - KDH, KT - 0.08, stoneD(2.4, 1)) // masonry above the door (faces sunk off the wall planes)
  box(g, 0, (KIH + KH) / 2, KZ, KW, KH - KIH, KD, stoneD(8, 8.6)) // solid upper storeys
  // door joinery, proud of the exterior face
  for (const s of [-1, 1]) box(g, s * 1.14, 1.73, KFZ + 0.02, 0.3, 3.56, 0.36, ash(0.3, 3.5)) // dressed jambs
  box(g, 0, KDH + 0.22, KFZ + 0.02, 2.9, 0.34, 0.36, ash(2.9, 0.4)) // lintel
  box(g, 0, KDH + 0.48, KFZ + 0.02, 3.2, 0.2, 0.3, ash(3.2, 0.2)) // cornice drip (faces off the lintel's)
  // door sill spans the WALL thickness (z 0.65..2.65) so no lawn strip shows
  // through the doorway between the hall floor and the outer step
  box(g, 0, 0.06, KFZ - 0.05, 2.7, 0.12, 2.0, ash(2.7, 0.3)) // threshold sill
  box(g, 0, 0.045, KFZ + 1.1, 3.3, 0.09, 1.1, ash(3.3, 0.2)) // lower step
  // the working double doors (named pivots — castleGates wires them openable)
  for (const s of [-1, 1]) {
    const pivot = new THREE.Group()
    pivot.name = s < 0 ? 'castleKeepL' : 'castleKeepR'
    pivot.position.set(s * 0.98, 0, KFZ - KT / 2)
    box(pivot, -s * 0.485, 1.72, 0, 0.97, 3.28, 0.1, doorHalf(s > 0))
    sphere(pivot, -s * 0.88, 1.6, 0.08, 0.045, gold(), 6, 5) // ring pull
    g.add(pivot)
  }

  // ── THRONE HALL interior — long axial hall: marble floor, columned side
  //    aisles, a crimson runner to the raised dais and the hyper-fancy throne.
  //    (ONLY the keep's ground floor is dressed — the rest of the castle
  //    interior stays bare by design.) ──
  const marble = (w: number, h: number): THREE.Material => texFor('marble-white', w, h, 1.6)
  const IX = KW / 2 - KT // 3.3 — interior half-width
  const hallFloor = new THREE.Mesh(new THREE.PlaneGeometry(2 * IX, KD - 2 * KT), texFor('marble-white', 6.6, 5.6, 1.3))
  hallFloor.rotation.x = -Math.PI / 2
  hallFloor.position.set(0, 0.065, KZ)
  g.add(hallFloor)
  const hallCeil = new THREE.Mesh(new THREE.PlaneGeometry(2 * IX, KD - 2 * KT), tex('wood-dark', 6, 5))
  hallCeil.rotation.x = Math.PI / 2
  hallCeil.position.set(0, KIH - 0.09, KZ)
  g.add(hallCeil)
  for (const bz of [-3.3, -1.6, 0.1]) box(g, 0, KIH - 0.185, bz, 2 * IX + 0.12, 0.2, 0.26, tex('wood-dark', 6, 1)) // tie-beams, ends sunk into the walls
  // columned side aisles — three marble columns per side
  for (const s of [-1, 1]) for (const czl of [-2.8, -1.0, 0.8]) {
    const px = s * 2.2
    box(g, px, 0.15, czl, 0.6, 0.3, 0.6, marble(0.6, 0.3)) // plinth base
    box(g, px, 0.36, czl, 0.48, 0.14, 0.48, marble(0.5, 0.15)) // torus
    cyl(g, px, 2.35, czl, 0.22, 0.26, 3.9, 10, marble(1.5, 4)) // shaft 0.40..4.30
    box(g, px, 4.22, czl, 0.56, 0.24, 0.56, marble(0.6, 0.2)) // capital (pokes past the ceiling plane)
    box(g, px, 4.02, czl, 0.5, 0.08, 0.5, gold()) // gilt necking band
  }
  // the crimson runner: door → dais (its far end tucks under the dais step)
  const runner = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 4.35), tex('carpet-throne', 1, 3))
  runner.rotation.x = -Math.PI / 2
  runner.position.set(0, 0.085, -1.175)
  g.add(runner)
  // marble dais at the FAR end: step + platform (climbable — the placement adds
  // matching WalkSurfaces via castleWalkSurfaces)
  box(g, 0, 0.11, -3.5, 5.12, 0.22, 0.46, marble(5.2, 0.4)) // step, z −3.73..−3.27
  box(g, 0, 0.22, -4.16, 5.2, 0.44, 0.92, marble(5.2, 0.9)) // platform, z −4.62..−3.70
  const stepRunner = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.5), tex('carpet-throne', 1, 0.34))
  stepRunner.rotation.x = -Math.PI / 2
  stepRunner.position.set(0, 0.235, -3.5)
  g.add(stepRunner)
  const daisRunner = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.8), tex('carpet-throne', 1, 0.55))
  daisRunner.rotation.x = -Math.PI / 2
  daisRunner.position.set(0, 0.455, -4.1)
  g.add(daisRunner)
  // ── the THRONE — the king's stool: carved walnut back with a crown finial,
  //    gilded armrests + claw feet, crimson velvet, on a marble footpace ──
  const velvetFor = (w: number, h: number): THREE.Material => texFor('velvet-royal', w, h, 0.9)
  box(g, 0, 0.51, -4.16, 1.5, 0.14, 0.84, marble(1.5, 0.8)) // footpace
  box(g, 0, 0.76, -4.28, 0.98, 0.36, 0.56, tex('timber-carved', 2, 1)) // seat base
  for (const fx of [-0.42, 0.42]) for (const fz of [-4.5, -4.06]) box(g, fx, 0.63, fz, 0.14, 0.12, 0.14, gold()) // claw feet
  box(g, 0, 1.02, -4.27, 0.9, 0.18, 0.5, velvetFor(0.9, 0.5)) // velvet cushion
  box(g, 0, 0.95, -4.02, 0.94, 0.1, 0.08, gold()) // gilt seat rail
  box(g, 0, 2.06, -4.5, 1.06, 2.5, 0.16, tex('timber-carved', 2, 3)) // towering carved back
  plane(g, 0, 2.35, -4.405, 0.74, 1.7, velvetFor(0.74, 1.7)) // velvet back panel
  for (const s of [-1, 1]) box(g, s * 0.42, 2.35, -4.43, 0.07, 1.78, 0.06, gold()) // gilt frame stiles
  box(g, 0, 3.26, -4.43, 0.9, 0.07, 0.06, gold()) // gilt frame head
  box(g, 0, 1.44, -4.43, 0.9, 0.07, 0.06, gold()) // gilt frame foot
  box(g, 0, 3.4, -4.49, 1.18, 0.12, 0.2, gold()) // crest cornice
  cyl(g, 0, 3.56, -4.49, 0.16, 0.18, 0.18, 8, gold()) // crown band
  for (const dxc of [-0.1, 0, 0.1]) cone(g, dxc, 3.72, -4.49, 0.04, 0.16, 5, gold()) // crown points
  sphere(g, 0, 3.86, -4.49, 0.045, gold(), 6, 5) // orb
  for (const s of [-1, 1]) sphere(g, s * 0.5, 3.38, -4.49, 0.07, gold(), 6, 5) // corner pommels
  for (const s of [-1, 1]) {
    box(g, s * 0.53, 1.12, -4.08, 0.1, 0.4, 0.1, tex('timber-carved', 1, 1)) // armrest post
    box(g, s * 0.53, 1.36, -4.28, 0.12, 0.09, 0.56, gold()) // gilded armrest
    sphere(g, s * 0.53, 1.4, -4.02, 0.055, gold(), 6, 5) // scroll knob
  }
  // flanking candelabra on the dais + braziers at the step ends
  for (const s of [-1, 1]) {
    const cxl = s * 1.7, czl = -4.05
    box(g, cxl, 0.51, czl, 0.36, 0.14, 0.36, marble(0.4, 0.15)) // foot
    cyl(g, cxl, 1.38, czl, 0.035, 0.05, 1.66, 8, tex('iron-forge', 1, 4)) // stem
    box(g, cxl, 2.16, czl, 0.78, 0.05, 0.06, gold()) // arm bar
    for (const a of [-0.32, 0, 0.32]) {
      cyl(g, cxl + a, 2.26, czl, 0.05, 0.06, 0.14, 6, gold()) // candle sockets
      sphere(g, cxl + a, 2.42, czl, 0.055, glow(0xffd27a, 0.92), 6, 5) // flames
    }
    sphere(g, cxl, 2.45, czl, 0.26, glow(0xffa63c, 0.16), 8, 6) // warm halo
    const daisPool = lightPool(g, cxl, czl, 1.6, 0xffc878, 0.28)
    daisPool.position.y = 0.465 // lifted onto the dais top (above its runner)
  }
  for (const s of [-1, 1]) {
    const bx2 = s * 2.15, bz2 = -3.5
    cyl(g, bx2, 0.9, bz2, 0.04, 0.06, 1.4, 8, tex('iron-forge', 1, 4)) // brazier stem
    cyl(g, bx2, 1.68, bz2, 0.17, 0.11, 0.2, 8, tex('iron-forge', 2, 1)) // basket
    sphere(g, bx2, 1.82, bz2, 0.11, glow(0xffa63c, 0.85), 8, 6) // embers
    sphere(g, bx2, 1.86, bz2, 0.2, glow(0xff8a2a, 0.22), 8, 6) // halo
  }
  const hallPool = lightPool(g, 0, -2.9, 2.6, 0xffc878, 0.3)
  hallPool.position.y = 0.095 // above the marble + runner planes
  // heraldic banners: two flanking the throne on the rear wall + two per aisle
  for (const s of [-1, 1]) plane(g, s * 1.75, 2.7, KBZ + KT + 0.015, 1.0, 1.8, cut('banner-castle'))
  for (const s of [-1, 1]) for (const bz of [-2.7, -0.3]) {
    plane(g, s * (IX - 0.015), 2.55, bz, 1.0, 1.75, cut('banner-castle'), s > 0 ? -Math.PI / 2 : Math.PI / 2)
  }
  for (const cy of [4.5, 9]) box(g, 0, cy, KZ, KW + 0.28, 0.22, KD + 0.28, ash(8.3, 0.3)) // string courses
  for (const ex of [-1, 1]) for (const ez of [-1, 1]) {
    box(g, ex * (KW / 2 - 0.02), KH / 2 + 0.55, KZ + ez * (KD / 2 - 0.02), 0.56, KH - 1.1, 0.56, ash(0.6, 12)) // quoins
  }
  box(g, 0, KH + 0.26, KZ, KW + 0.34, 0.52, KD + 0.34, stoneD(8.3, 0.6)) // parapet band
  for (let i = 0; i < 12; i++) { // dentil row under the parapet — dark stone, not black
    box(g, -KW / 2 + 0.6 + i * ((KW - 1.2) / 11), KH - 0.34, KZ + KD / 2 + 0.12, 0.26, 0.3, 0.24, flat(0x322f34))
  }
  merlonRow(g, tex('castle-stone-dark', 1, 1), -KW / 2 + 0.3, KZ + KD / 2 + 0.06, KW / 2 - 0.3, KZ + KD / 2 + 0.06, KH + 0.52)
  merlonRow(g, tex('castle-stone-dark', 1, 1), -KW / 2 + 0.3, KZ - KD / 2 - 0.06, KW / 2 - 0.3, KZ - KD / 2 - 0.06, KH + 0.52)
  merlonRow(g, tex('castle-stone-dark', 1, 1), -KW / 2 - 0.06, KZ - KD / 2 + 0.3, -KW / 2 - 0.06, KZ + KD / 2 - 0.3, KH + 0.52)
  merlonRow(g, tex('castle-stone-dark', 1, 1), KW / 2 + 0.06, KZ - KD / 2 + 0.3, KW / 2 + 0.06, KZ + KD / 2 - 0.3, KH + 0.52)
  // corner bartizans
  for (const ex of [-1, 1]) for (const ez of [-1, 1]) {
    const bx = ex * (KW / 2 + 0.1), bz = KZ + ez * (KD / 2 + 0.1)
    cyl(g, bx, KH - 0.9, bz, 0.34, 0.22, 0.8, 8, ash(1.4, 0.8)) // corbel drop
    cyl(g, bx, KH + 0.45, bz, 0.6, 0.6, 1.9, 10, stoneD(2.4, 1.9))
    cone(g, bx, KH + 1.95, bz, 0.72, 1.1, 10, slate)
    sphere(g, bx, KH + 2.56, bz, 0.06, gold(), 6, 5)
  }
  // keep windows: leaded upper floors, slits below
  for (const wx of [-2.2, 0, 2.2]) putWindow(g, wx, 11.2, KZ + KD / 2 + 0.18 + SK, 0, 0.7, 1.25)
  for (const wx of [-1.6, 1.6]) putWindow(g, wx, 7.0, KZ + KD / 2 + 0.18 + SK, 0, 0.6, 1.05)
  for (const wz of [-1.6, 1.6]) for (const sxx of [-1, 1]) {
    putWindow(g, sxx * (KW / 2 + 0.18 + SK), 11.2, KZ + wz, sxx > 0 ? Math.PI / 2 : -Math.PI / 2, 0.6, 1.05)
  }
  for (const wx of [-1.8, 1.8]) putWindow(g, wx, 11.2, KZ - KD / 2 - 0.18 - SK, Math.PI, 0.6, 1.05)
  arrowSlit(g, -1.4, 4.0, KZ + KD / 2 + 0.18 + SK, 0)
  arrowSlit(g, 1.4, 4.0, KZ + KD / 2 + 0.18 + SK, 0)
  // grand keep banner between the two string courses (4.5 / 9), flat on the wall
  plane(g, 0, 6.85, KZ + KD / 2 + 0.08, 1.15, 2.05, cut('banner-castle'))
  // steep slate pyramid roof + gilded spire
  hipRoof(g, 0, KH + 0.5, KZ, KW - 1.1, KD - 1.1, 3.4, slate)
  sphere(g, 0, KH + 4.05, KZ, 0.16, gold(), 8, 6)
  cone(g, 0, KH + 4.45, KZ, 0.09, 0.55, 8, gold())
  cyl(g, 0, KH + 4.95, KZ, 0.02, 0.02, 0.7, 6, tex('iron-forge', 1, 2))
  plane(g, 0.42, KH + 5.15, KZ, 0.78, 0.42, cut('pennant-castle'))

  // ── GREAT HALL wing (keep → west curtain) with stone gables ──
  const HX = -6.2, HZ2 = -3.2, HHW = 3.6, HHD = 2.3, HHH = 5
  box(g, HX, 0.5, HZ2, 2 * HHW + 0.4, 1.0, 2 * HHD + 0.4, ash(7.6, 1))
  box(g, HX, HHH / 2, HZ2, 2 * HHW, HHH, 2 * HHD, stone(7.2, 5))
  box(g, HX, 3.3, HZ2, 2 * HHW + 0.26, 0.18, 2 * HHD + 0.26, ash(7.4, 0.3))
  const hEave = HHH - 0.05, hRidge = HHH + 2.2
  const hSlope = Math.hypot(HHD + 0.3, hRidge - hEave)
  const hPitch = Math.atan2(hRidge - hEave, HHD + 0.3)
  for (const s of [-1, 1]) {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(2 * HHW - 0.1, 0.12, hSlope + 0.15), slate)
    slab.position.set(HX, (hEave + hRidge) / 2, HZ2 + s * (HHD + 0.3) / 2)
    // pitch sign: each slope must FALL outward (ridge high at the wing centre,
    // eave low over the outer wall). `s * -hPitch` raised the OUTER edges — the
    // two slabs met in a valley and read as a ramp leaning against the keep.
    slab.rotation.x = s * hPitch
    g.add(slab)
  }
  for (const sx of [-1, 1]) { // stone gable stacks at the wing ends
    for (let i = 0; i < 3; i++) {
      const span = (2 * HHD + 0.3) * (1 - i / 3)
      box(g, HX + sx * (HHW - 0.05), hEave - 0.3 + i * 0.78, HZ2, 0.46, 0.8, span, stone(0.5, 0.8))
    }
    cone(g, HX + sx * (HHW - 0.05), hEave + 2.3, HZ2, 0.2, 0.5, 6, ash(0.3, 0.5))
  }
  for (const wx of [-1.9, 0, 1.9]) putWindow(g, HX + wx, 3.6, HZ2 + HHD + SK, 0, 0.6, 1.05)
  arrowSlit(g, HX - 1.0, 1.7, HZ2 + HHD + SK, 0)
  arrowSlit(g, HX + 1.0, 1.7, HZ2 + HHD + SK, 0)

  // paved forecourt apron before the gate steps
  const apron = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 3.4), tex('floor-paving', 5, 3))
  apron.rotation.x = -Math.PI / 2
  apron.position.set(0, 0.045, HD + 3.4)
  g.add(apron)
  return g
}

// ═══ CASTLE placement helpers ═══════════════════════════════════════════════
// The world pre-places the castle prop rotated on the rich plateau. These
// return the ACCURATE world-space collider set, the dais walk-surfaces and the
// openable-gate wiring for any placement (position + Y-rotation), so the world
// and the level editor stay consistent with the prop's real layout instead of
// hand-typed approximations.

interface CastleLocalBox { x0: number; z0: number; x1: number; z1: number; y0: number; y1: number }

/** Rotate a local (lx,lz) into world space for a placement at (px,pz,rotY). */
const castlePt = (px: number, pz: number, rotY: number, lx: number, lz: number): [number, number] => {
  const c = Math.cos(rotY), s = Math.sin(rotY)
  return [px + lx * c + lz * s, pz - lx * s + lz * c]
}
const castleBox = (px: number, py: number, pz: number, rotY: number, b: CastleLocalBox): Aabb => {
  const [ax, az] = castlePt(px, pz, rotY, b.x0, b.z0)
  const [bx, bz] = castlePt(px, pz, rotY, b.x1, b.z1)
  return {
    x0: Math.min(ax, bx), z0: Math.min(az, bz), x1: Math.max(ax, bx), z1: Math.max(az, bz),
    y0: py + b.y0, y1: py + b.y1, wall: true
  }
}

/** Colliders in the prop's LOCAL frame (origin on the ground, front +z),
 *  derived from buildCastle's real geometry: curtain runs at their battered-
 *  plinth extents, round towers as visual-radius octagon box pairs, the
 *  buttresses, the gatehouse, the hollow keep with its doorway gap, the
 *  great-hall wing and the throne-room furniture. */
const CASTLE_LOCAL_COLLIDERS: CastleLocalBox[] = (() => {
  const list: CastleLocalBox[] = [
    // curtain walls (wall + battered plinth extents), parted at the gatehouse
    { x0: -11.25, z0: 8.05, x1: -2.95, z1: 9.95, y0: -0.2, y1: 7 }, // front west
    { x0: 2.95, z0: 8.05, x1: 11.25, z1: 9.95, y0: -0.2, y1: 7 }, // front east
    { x0: -9.75, z0: -9.95, x1: 9.75, z1: -8.05, y0: -0.2, y1: 7 }, // back
    { x0: -11.95, z0: -7.75, x1: -10.05, z1: 7.75, y0: -0.2, y1: 7 }, // west
    { x0: 10.05, z0: -7.75, x1: 11.95, z1: 7.75, y0: -0.2, y1: 7 }, // east
    // gatehouse twin towers (plinth extents; the tunnel between stays open)
    { x0: -4.55, z0: 7.2, x1: -1.55, z1: 10.8, y0: -0.2, y1: 11 },
    { x0: 1.55, z0: 7.2, x1: 4.55, z1: 10.8, y0: -0.2, y1: 11 },
    // front arch jambs proud of the tunnel mouth
    { x0: -1.91, z0: 9.17, x1: -1.41, z1: 9.67, y0: -0.2, y1: 4.6 },
    { x0: 1.41, z0: 9.17, x1: 1.91, z1: 9.67, y0: -0.2, y1: 4.6 },
    // keep ground floor (hollow — front parted at the doorway x ±1.0)
    { x0: -4.3, z0: -5.6, x1: 4.3, z1: -4.6, y0: -0.2, y1: 13 }, // back wall
    { x0: -4.3, z0: -5.6, x1: -3.3, z1: 2.0, y0: -0.2, y1: 13 }, // west wall
    { x0: 3.3, z0: -5.6, x1: 4.3, z1: 2.0, y0: -0.2, y1: 13 }, // east wall
    { x0: -4.3, z0: 1.0, x1: -1.0, z1: 2.0, y0: -0.2, y1: 13 }, // front, west of the door
    { x0: 1.0, z0: 1.0, x1: 4.3, z1: 2.0, y0: -0.2, y1: 13 }, // front, east of the door
    // great-hall wing (keep → west curtain)
    { x0: -10.0, z0: -5.7, x1: -2.4, z1: -0.7, y0: -0.2, y1: 7.5 },
    // throne-room furniture
    { x0: -0.75, z0: -4.62, x1: 0.75, z1: -3.9, y0: 0.4, y1: 3.9 }, // throne + footpace
    { x0: -1.9, z0: -4.25, x1: -1.5, z1: -3.85, y0: 0.4, y1: 2.5 }, // candelabrum W
    { x0: 1.5, z0: -4.25, x1: 1.9, z1: -3.85, y0: 0.4, y1: 2.5 }, // candelabrum E
    { x0: -2.37, z0: -3.72, x1: -1.93, z1: -3.28, y0: 0.2, y1: 1.9 }, // brazier W
    { x0: 1.93, z0: -3.72, x1: 2.37, z1: -3.28, y0: 0.2, y1: 1.9 } // brazier E
  ]
  // corner towers: two overlapping boxes ≈ an octagon at the visual radius
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const tx = sx * 11, tz = sz * 9
    list.push({ x0: tx - 2.75, z0: tz - 2.06, x1: tx + 2.75, z1: tz + 2.06, y0: -0.2, y1: 12 })
    list.push({ x0: tx - 2.06, z0: tz - 2.75, x1: tx + 2.06, z1: tz + 2.75, y0: -0.2, y1: 12 })
  }
  // curtain buttresses (front + flanks — small piers proud of the walls)
  for (const bx of [-8.9, -5.3, 5.3, 8.9]) list.push({ x0: bx - 0.36, z0: 9.73, x1: bx + 0.36, z1: 10.28, y0: -0.2, y1: 5.3 })
  for (const bz of [-5.4, -1.8, 1.8, 5.4]) for (const s of [-1, 1]) {
    list.push({ x0: s > 0 ? 11.68 : -12.28, z0: bz - 0.36, x1: s > 0 ? 12.28 : -11.68, z1: bz + 0.36, y0: -0.2, y1: 5.3 })
  }
  // throne-hall columns (both aisles)
  for (const s of [-1, 1]) for (const cz of [-2.8, -1.0, 0.8]) {
    list.push({ x0: s * 2.2 - 0.32, z0: cz - 0.32, x1: s * 2.2 + 0.32, z1: cz + 0.32, y0: 0, y1: 4.4 })
  }
  return list
})()

/** World-space colliders for a castle placed at (px, py, pz) rotated rotY. */
export const castleColliders = (px: number, py: number, pz: number, rotY: number): Aabb[] =>
  CASTLE_LOCAL_COLLIDERS.map((b) => castleBox(px, py, pz, rotY, b))

/** The throne dais' walkable surfaces (step + platform) for that placement. */
export const castleWalkSurfaces = (px: number, py: number, pz: number, rotY: number): WalkSurface[] => {
  const flat2 = (b: { x0: number; z0: number; x1: number; z1: number; y: number }): WalkSurface => {
    const [ax, az] = castlePt(px, pz, rotY, b.x0, b.z0)
    const [bx, bz] = castlePt(px, pz, rotY, b.x1, b.z1)
    return {
      x0: Math.min(ax, bx), z0: Math.min(az, bz), x1: Math.max(ax, bx), z1: Math.max(az, bz),
      yAt0: py + b.y, yAt1: py + b.y, axis: 'x'
    }
  }
  return [
    flat2({ x0: -2.56, z0: -3.73, x1: 2.56, z1: -3.27, y: 0.22 }), // dais step
    flat2({ x0: -2.6, z0: -4.62, x1: 2.6, z1: -3.6, y: 0.44 }) // dais platform
  ]
}

export interface CastleGateSpec {
  id: string
  x: number
  z: number
  leaves: Array<{ pivot: THREE.Object3D; openRot: number; openAabb: Aabb }>
  centerAabb: Aabb
}

/** Wire the built castle's named door pivots as town-style openable gates:
 *  the gatehouse double door + the keep's throne-hall door. Leaves fold INTO
 *  the tunnel walls / the hall (openRot is local, so the parent's rotation
 *  needs no compensation); all AABBs come out in world space. */
export const castleGates = (castle: THREE.Object3D, px: number, py: number, pz: number, rotY: number): CastleGateSpec[] => {
  const defs = [
    {
      id: 'castle', names: ['castleGateL', 'castleGateR'], gz: 8.3, y1: 4.4,
      open: [{ x0: -1.9, z0: 6.7, x1: -1.1, z1: 8.5 }, { x0: 1.1, z0: 6.7, x1: 1.9, z1: 8.5 }],
      center: { x0: -1.8, z0: 8.0, x1: 1.8, z1: 8.6 }
    },
    {
      id: 'castle-keep', names: ['castleKeepL', 'castleKeepR'], gz: 1.35, y1: 3.6,
      open: [{ x0: -1.15, z0: 0.3, x1: -0.85, z1: 1.45 }, { x0: 0.85, z0: 0.3, x1: 1.15, z1: 1.45 }],
      center: { x0: -1.15, z0: 1.05, x1: 1.15, z1: 1.65 }
    }
  ]
  const out: CastleGateSpec[] = []
  for (const d of defs) {
    const pivotL = castle.getObjectByName(d.names[0]!)
    const pivotR = castle.getObjectByName(d.names[1]!)
    if (!pivotL || !pivotR) continue // defensive: prop build mid-flight
    const [gx, gzw] = castlePt(px, pz, rotY, 0, d.gz)
    out.push({
      id: d.id, x: gx, z: gzw,
      leaves: [
        { pivot: pivotL, openRot: 1.62, openAabb: castleBox(px, py, pz, rotY, { ...d.open[0]!, y0: -0.2, y1: d.y1 }) },
        { pivot: pivotR, openRot: -1.62, openAabb: castleBox(px, py, pz, rotY, { ...d.open[1]!, y0: -0.2, y1: d.y1 }) }
      ],
      centerAabb: castleBox(px, py, pz, rotY, { ...d.center, y0: -0.2, y1: d.y1 })
    })
  }
  return out
}

// ── registry ─────────────────────────────────────────────────────────────────
export const RICH_PROPS: G2Prop[] = [
  { id: 'richHouseA', name: 'Rich House (Sun)', usage: 'A patrician townhouse under the sign of the sun — walk in and take the grand stair.', kind: 'decor', category: 'houses', footprint: 4.6, structural: true, build: buildRichHouseA, parts: richHouseAParts },
  { id: 'richHouseB', name: 'Rich House (Moon)', usage: 'A noble villa with corner tower, balcony and a galleried hall.', kind: 'decor', category: 'houses', footprint: 4.6, structural: true, build: buildRichHouseB, parts: richHouseBParts },
  { id: 'castle', name: 'Castle', usage: 'A battlemented castle: gatehouse, towers and keep.', kind: 'decor', category: 'houses', footprint: 14, build: buildCastle },
  { id: 'fountainNoble', name: 'Noble Fountain', usage: 'A tiered marble fountain crowned in gold.', kind: 'decor', category: 'outdoor', footprint: 2.8, build: buildFountainNoble },
  { id: 'lanternNoble', name: 'Noble Lantern', usage: 'A gilded street lantern of the rich district.', kind: 'decor', category: 'lighting', footprint: 0.35, build: buildLanternNoble }
]
