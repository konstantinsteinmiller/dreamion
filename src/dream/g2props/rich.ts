import * as THREE from 'three'
import { type G2Prop, type PropDoorSpec, flat, tex, texD, texFor, cut, grp, box, cyl, cone, sphere, plane } from './kit'
import { lightPool } from '../decals'
import { buildChandelier } from './house'
import { buildFire } from '../fireMesh'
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

/** NOBLE STANDING TORCH — the rich district's floor light: stepped octagonal
 *  marble base, fluted iron stem with gilded collars, a gilt bowl with an iron
 *  rim and a REAL animated flame (fireMesh planes + its own warm floor pool).
 *  Origin on the ground; also a placeable LevelEditor prop (`nobleTorch`). */
const buildNobleTorch = (): THREE.Group => {
  const g = grp()
  const marbleT = texFor('marble-white', 0.7, 0.4, 1.2)
  const p1 = cyl(g, 0, 0.09, 0, 0.3, 0.36, 0.18, 8, marbleT); p1.rotation.y = Math.PI / 8
  const p2 = cyl(g, 0, 0.25, 0, 0.19, 0.24, 0.16, 8, marbleT); p2.rotation.y = Math.PI / 8
  cyl(g, 0, 0.38, 0, 0.1, 0.14, 0.1, 8, gold()) // gilt base collar
  cyl(g, 0, 1.02, 0, 0.05, 0.075, 1.34, 8, tex('iron-forge', 1, 4)) // fluted stem
  cyl(g, 0, 1.14, 0, 0.08, 0.085, 0.06, 8, gold()) // mid collar
  cyl(g, 0, 1.66, 0, 0.095, 0.06, 0.1, 8, gold()) // capital under the bowl
  cyl(g, 0, 1.78, 0, 0.24, 0.1, 0.18, 8, gold()) // flared gilt bowl
  cyl(g, 0, 1.885, 0, 0.255, 0.25, 0.045, 8, tex('iron-forge', 2, 1)) // iron rim
  sphere(g, 0, 1.88, 0, 0.09, glow(0xff9a3c, 0.85), 8, 6) // ember bed
  buildFire(g, 0, 0, 0.17).position.y = 1.87 // the live flame (+ its floor pool)
  return g
}

/** The gauntlet's hanging iron-ring candle chandelier (house.ts prop), hung so
 *  its ceiling boss touches `ceilY`. `s` scales it uniformly for tall halls.
 *  The boss sits at local y 3.24, so the group drops by 3.24·s. */
const chandelier = (g: THREE.Object3D, x: number, ceilY: number, z: number, s = 1): void => {
  const c = buildChandelier()
  c.scale.setScalar(s)
  c.position.set(x, ceilY - 3.24 * s, z)
  g.add(c)
}

/** A carved staircase: solid oak risers (the closed body doubles as the
 *  under-stair spandrel), plank treads, a carpet runner, marble balusters and a
 *  sloped carved handrail. Runs along z from `zBot` (floor `yBot`) up to `zTop`
 *  (floor `yTop`), spanning x0..x1; the balustrade stands on the `railSide`. */
const grandStair = (
  g: THREE.Object3D, x0: number, x1: number, zBot: number, zTop: number,
  yBot: number, yTop: number, railSide: -1 | 1, carve: THREE.Material, N = 11
): void => {
  const rise = (yTop - yBot) / N
  const depth = (zBot - zTop) / N
  const cx = (x0 + x1) / 2, w = x1 - x0
  const railX = railSide < 0 ? x0 : x1
  const body = tex('wood-dark', 2, 1)
  const tread = tex('wood-plank', 2, 1)
  const runner = texFor('carpet-noble', 0.6, 0.36, 0.6)
  const marble = tex('marble-white', 1, 1)
  // a turned baluster on EVERY tread whose capital just meets the underside of
  // the sloped rail — the rail runs 0.84 above each step's nose, so a shaft this
  // tall lands flush instead of the old fixed 0.8 cylinders that punched through
  // the rail as plain floating poles (the "ugly pole + diagonal" seen indoors)
  const shaftH = Math.max(0.3, 0.68 - rise / 2)
  for (let i = 0; i < N; i++) {
    const top = yBot + rise * (i + 1)
    const zc = zBot - depth * (i + 0.5)
    box(g, cx, (yBot + top - 0.06) / 2, zc, w, top - 0.06 - yBot, depth + 0.02, body) // solid riser stack
    box(g, cx, top - 0.025, zc - 0.01, w + 0.04, 0.05, depth + 0.05, tread) // tread with a nosing lip
    box(g, cx, top + 0.001, zc - 0.005, 0.62, 0.014, depth + 0.03, runner) // carpet runner
    box(g, railX, top + 0.03, zc, 0.1, 0.06, 0.1, carve) // square plinth on the tread
    cyl(g, railX, top + 0.06 + shaftH / 2, zc, 0.032, 0.042, shaftH, 8, marble) // turned marble shaft
    box(g, railX, top + 0.06 + shaftH + 0.025, zc, 0.1, 0.05, 0.1, carve) // capital, tucked under the rail
  }
  // sloped handrail + newel posts with gilded finials. Length is EXACTLY the
  // diagonal run (no +0.3 over-shoot) so its top end dies at the upper newel
  // instead of stabbing on through the plaster wall / ceiling behind the stair.
  const run = zBot - zTop, riseT = yTop - yBot
  const rail = box(g, railX, (yBot + yTop) / 2 + 0.84, (zBot + zTop) / 2, 0.09, 0.1, Math.hypot(run, riseT), carve)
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
const doubleDoor = (g: THREE.Object3D, cx: number, cz: number, openW: number, h: number, wallC = cz, wallTh = 0.32): void => {
  // REVEAL LINING first: full-depth dark jamb boards centred ON the opening
  // edges + a head board, so the wall's raw cut END faces (bare ashlar slivers
  // beside/above the leaves) are never visible through the doorway. The leaves
  // are narrowed to swing clear of the lining's 8 cm intrusion per side.
  const lining = tex('wood-dark', 1, 2)
  for (const s of [-1, 1] as const) {
    box(g, cx + s * openW / 2, h / 2 + 0.03, wallC, 0.16, h + 0.06, wallTh + 0.1, lining)
  }
  box(g, cx, h + 0.05, wallC, openW + 0.18, 0.14, wallTh + 0.1, lining)
  const leafW = openW / 2 - 0.11
  const leafTex = tex('door-noble-leaf', 1, 1)
  for (const s of [-1, 1] as const) {
    const hinge = grp()
    hinge.position.set(cx + s * (openW / 2 - 0.08), 0, cz)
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
  W: 8.6, D: 7.4, G: 2.9, TOP: 7.3, // exterior; ground-storey top; wall top
  F2: 3.3, CEIL: 6.86, FLOOR: 0.05, // storey heights
  doorHW: 0.75, doorH: 2.35, // door opening half-width / height
  stX0: 2.68, stX1: 3.98, stZTop: -1.82, stZBot: 1.9 // staircase run (east wall; base 1.5 m clear of the front wall)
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
  box(g, 0, G / 2, -3.54, 8.64, G, 0.32, ashlar(8.6, 2.9)) // back
  box(g, -4.14, G / 2, 0, 0.32, G, 7.36, ashlar(7.4, 2.9)) // west
  box(g, 4.14, G / 2, 0, 0.32, G, 7.36, ashlar(7.4, 2.9)) // east
  box(g, -2.525, G / 2, 3.54, 3.55, G, 0.32, ashlar(3.6, 2.9)) // front pier W
  box(g, 2.525, G / 2, 3.54, 3.55, G, 0.32, ashlar(3.6, 2.9)) // front pier E
  box(g, 0, (doorH + G) / 2, 3.54, 2 * doorHW, G - doorH, 0.32, ashlar(1.5, 0.6)) // over the door
  // ── jettied plaster upper storey (one tall noble chamber inside) ──
  box(g, 0, G + 2.2, 3.6, 8.88, 4.4, 0.44, plas) // front
  box(g, 0, G + 2.2, -3.6, 8.88, 4.4, 0.44, plas) // back
  box(g, -4.195, G + 2.2, 0, 0.43, 4.4, 7.36, plas) // west
  box(g, 4.195, G + 2.2, 0, 0.43, 4.4, 7.36, plas) // east
  for (const ex of [-1, 1]) for (const ez of [-1, 1]) {
    box(g, ex * 4.4, G + 2.2, ez * 3.72, 0.24, 4.4, 0.24, dark) // corner posts hide the joints
  }
  // ── plinth frame (proud dressed base) + door threshold ──
  box(g, 0, 0.26, -3.6, 8.82, 0.52, 0.42, ashlar(8.8, 0.6))
  box(g, -2.6, 0.26, 3.6, 3.64, 0.52, 0.42, ashlar(3.6, 0.6))
  box(g, 2.6, 0.26, 3.6, 3.64, 0.52, 0.42, ashlar(3.6, 0.6))
  for (const sx of [-1, 1]) box(g, sx * 4.2, 0.26, 0, 0.42, 0.52, 7.4, ashlar(7.4, 0.6))
  box(g, 0, 0.045, 3.6, 1.9, 0.09, 0.58, ashlar(1.9, 0.2)) // threshold slab
  // ── carved gilt bands as PERIMETER FRAMES (the house is hollow now): jetty
  //    sill, storey band (parted around the oriel), cornice ──
  for (const sz of [-1, 1]) box(g, 0, G + 0.02, sz * 3.72, 9.1, 0.26, 0.32, carve)
  for (const sx of [-1, 1]) box(g, sx * 4.25, G + 0.02, 0, 0.4, 0.26, 7.7, carve)
  box(g, -2.88, 5.14, 3.845, 3.12, 0.18, 0.25, carve) // storey band, west of the oriel
  box(g, 2.88, 5.14, 3.845, 3.12, 0.18, 0.25, carve) // east of the oriel
  box(g, 0, 5.14, -3.845, 8.96, 0.18, 0.25, carve)
  for (const sx of [-1, 1]) box(g, sx * 4.27, 5.14, 0, 0.34, 0.18, 7.6, carve)
  for (const sz of [-1, 1]) box(g, 0, TOP - 0.08, sz * 3.87, 9.04, 0.24, 0.3, carve) // cornice
  for (const sx of [-1, 1]) box(g, sx * 4.35, TOP - 0.08, 0, 0.34, 0.24, 7.7, carve)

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
  const wallF = 4.41 // upper side-wall face
  for (const sx of [-2.9, 2.9]) putWindow(g, sx, 4.05, zF + SK, 0, 0.85, 1.15, true)
  for (const sx of [-2.9, 0, 2.9]) putWindow(g, sx, 6.25, zF + SK, 0, 0.85, 1.15)
  for (const sz of [-2.05, 2.05]) {
    putWindow(g, wallF + SK, 4.05, sz, Math.PI / 2)
    putWindow(g, wallF + SK, 6.25, sz, Math.PI / 2)
    putWindow(g, -wallF - SK, 4.05, sz, -Math.PI / 2)
    putWindow(g, -wallF - SK, 6.25, sz, -Math.PI / 2)
  }
  for (const sx of [-2.9, 2.9]) putWindow(g, sx, 1.95, D / 2 + SK, 0, 0.8, 0.95, true) // ground windows
  for (const sx of [-2.2, 2.2]) putWindow(g, sx, 6.25, -3.82 - SK, Math.PI, 0.75, 1.05) // rear chamber windows
  for (const sx of [-2.7, 2.7]) putWindow(g, sx, 1.95, -D / 2 - SK, Math.PI, 0.7, 0.9) // rear ground windows
  for (const sz of [-2.05, 2.05]) { // ground-floor side windows — no bare ashlar flanks
    putWindow(g, W / 2 + SK, 1.95, sz, Math.PI / 2, 0.7, 0.9)
    putWindow(g, -W / 2 - SK, 1.95, sz, -Math.PI / 2, 0.7, 0.9)
  }

  // ── porch: marble columns, entablature, slate hood over OPENABLE doors ──
  const dzF = D / 2 // ground front face (3.7)
  for (const sx of [-0.95, 0.95]) {
    cyl(g, sx, 1.3, 4.25, 0.15, 0.17, 2.3, 10, tex('marble-white', 1, 2)) // marble column
    cyl(g, sx, 2.38, 4.25, 0.19, 0.16, 0.09, 10, gold()) // gilded necking
    box(g, sx, 2.5, 4.25, 0.38, 0.14, 0.38, carve) // capital
    box(g, sx, 0.2, 4.25, 0.42, 0.4, 0.42, tex('marble-white', 1, 1)) // base
  }
  box(g, 0, 2.66, 4.12, 2.4, 0.24, 1.0, carve) // entablature
  const hoodL = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.08, 1.02), slate)
  hoodL.position.set(0, 3.075, 4.295); hoodL.rotation.x = 0.459; g.add(hoodL) // shed hood, low edge out
  box(g, 0, 3.32, 3.86, 2.72, 0.1, 0.14, dark) // hood ridge against the wall
  for (const sx of [-1, 1]) box(g, sx * 0.86, 1.2, dzF, 0.16, 2.4, 0.2, dark) // door jambs
  box(g, 0, 2.45, dzF, 1.94, 0.2, 0.2, carve) // carved door head
  doubleDoor(g, 0, dzF - 0.15, 2 * doorHW, doorH, 3.54) // the openable double door (reveal lined on the wall centre)
  flatPatch(g, 0, 0.042, 4.65, 3.2, 1.5, texFor('floor-paving', 3.2, 1.5, 1.5)) // paved apron

  // ── twin heraldic sun banners flanking the oriel ──
  putBanner(g, 'banner-noble-a', -1.9, 5.0, zF + 0.05, 0)
  putBanner(g, 'banner-noble-a', 1.9, 5.0, zF + 0.05, 0)

  // ── roof: ONE steep slate prism (ridge along x) whose end caps are hidden by
  //    the STEPPED ashlar gables. The prism cannot "stand on its head": its
  //    section IS the triangle eave→ridge→eave. ──
  const eaveY = TOP - 0.02, roofH = 4.35, run = D / 2 + 0.12 + 0.35 // real eave overhang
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
    for (let i = 0; i < 6; i++) {
      const half = run * (1 - (0.72 * (i + 1)) / roofH) + 0.15
      box(g, gx, eaveY + 0.72 * i + 0.355, 0, 0.52, 0.8, half * 2, ashlar(0.6, 0.8))
    }
    box(g, gx, eaveY + 4.14, 0, 0.6, 0.55, 0.8, ashlar(0.6, 0.5)) // chimney-like cap
    sphere(g, gx, eaveY + 4.57, 0, 0.13, gold(), 8, 6) // gilded finial ball
    cone(g, gx, eaveY + 4.82, 0, 0.07, 0.34, 6, gold())
  }
  // two dormers SEATED IN the front slope (base buried, face proud of the plane)
  for (const sx of [-2.1, 2.1]) {
    const dGrp = grp()
    box(dGrp, 0, 0.48, 0, 0.9, 0.96, 0.9, plas)
    putWindow(dGrp, 0, 0.55, 0.45 + SK, 0, 0.5, 0.62)
    const rl = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.07, 0.8), slate)
    rl.position.set(-0.3, 1.06, -0.04); rl.rotation.z = 0.75; dGrp.add(rl)
    const rr = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.07, 0.8), slate)
    rr.position.set(0.3, 1.06, -0.04); rr.rotation.z = -0.75; dGrp.add(rr)
    dGrp.position.set(sx, 8.35, 2.9)
    g.add(dGrp)
  }
  // chimney breaking the rear slope
  box(g, 1.9, 10.7, -1.1, 0.62, 2.6, 0.62, ashlar(0.6, 2.6))
  box(g, 1.9, 12.02, -1.1, 0.8, 0.16, 0.8, ashlar(0.8, 0.2))
  box(g, 1.9, 12.22, -1.1, 0.3, 0.3, 0.3, tex('wall-stone', 1, 1))

  // ═══ INTERIOR — entrance hall + parlour, grand stair, galleried chamber ═══
  flatPatch(g, 0, FLOOR, 0, 7.96, 6.76, texFor('parquet-noble', 7.96, 6.76, 1.6)) // parquet
  // second-floor slab (parted over the stairwell) + parquet on top
  box(g, -0.69, F2 - 0.08, 0, 6.74, 0.16, 7.16, dark) // main slab (edges sunk into walls)
  box(g, 3.33, F2 - 0.08, -2.6, 1.4, 0.16, 1.66, dark) // stair-head landing
  flatPatch(g, -0.66, F2 + 0.007, 0, 6.6, 6.76, texFor('parquet-noble', 6.6, 6.76, 1.6))
  flatPatch(g, 3.31, F2 + 0.007, -2.58, 1.24, 1.5, texFor('parquet-noble', 1.2, 1.5, 1.6))
  for (const bz of [-2.25, 0, 2.25]) box(g, -0.69, F2 - 0.21, bz, 6.6, 0.12, 0.16, dark) // ceiling beams
  flatPatch(g, 0, CEIL, 0, 7.96, 6.76, texFor('plaster-noble', 7.96, 6.76, 3.2), false) // upper ceiling
  // wainscot + cap rail + plaster, both storeys (front face parted at the door)
  // corner ends overrun 0.12 INTO the perpendicular wall's body — spans that
  // stop short of the neighbouring face leave a raw-ashlar sliver at the corner
  innerFace(g, 'z', -3.38, 1, -4.1, 4.1, FLOOR, F2 - 0.16, wain, plasIn, carve)
  innerFace(g, 'z', 3.38, -1, -4.1, -0.82, FLOOR, F2 - 0.16, wain, plasIn, carve)
  innerFace(g, 'z', 3.38, -1, 0.82, 4.1, FLOOR, F2 - 0.16, wain, plasIn, carve)
  innerFace(g, 'x', -3.98, 1, -3.5, 3.5, FLOOR, F2 - 0.16, wain, plasIn, carve)
  innerFace(g, 'x', 3.98, -1, -3.5, 3.5, FLOOR, F2 - 0.16, wain, plasIn, carve)
  box(g, 0, (doorH + 0.05 + F2 - 0.16) / 2, 3.35, 1.66, F2 - 0.21 - doorH, 0.07, plasIn) // over the door
  innerFace(g, 'z', -3.38, 1, -4.1, 4.1, F2, CEIL, wain, plasIn, dark, false)
  innerFace(g, 'z', 3.38, -1, -4.1, 4.1, F2, CEIL, wain, plasIn, dark, false)
  innerFace(g, 'x', -3.98, 1, -3.5, 3.5, F2, CEIL, wain, plasIn, dark, false)
  innerFace(g, 'x', 3.98, -1, -3.5, 3.5, F2, CEIL, wain, plasIn, dark, false)
  // the grand staircase up the east wall + the gallery railing around the well
  grandStair(g, stX0, stX1, stZBot, stZTop, FLOOR, F2, -1, carve, 13)
  galleryRail(g, 'z', 2.56, stZTop, 3.32, F2, carve)
  // (no built-in fireplace — the hearth wall stays free for player furnishing)
  // rugs + chandeliers — the warm liveable dressing
  flatPatch(g, -0.9, FLOOR + 0.012, 0.4, 3.2, 2.4, texFor('carpet-red', 3.2, 2.4, 1.4))
  flatPatch(g, -0.7, F2 + 0.019, 0.3, 3.4, 2.6, texFor('carpet-noble', 3.4, 2.6, 1.4))
  // (no built-in wall lights — the owner hangs torches/lanterns via the editor)
  chandelier(g, -0.65, F2 - 0.16, 0, 1.0)
  chandelier(g, -0.65, CEIL, 0, 1.15)
  const poolG = lightPool(g, -0.65, 0.4, 2.2, 0xffc878, 0.2)
  poolG.position.y = 0.07
  const poolU = lightPool(g, -0.65, 0, 2.3, 0xffc878, 0.2)
  poolU.position.y = F2 + 0.03
  // EVERY exterior window reads from inside too, mirrored at the same spot on
  // the interior face — no more blind walls / phantom panes
  for (const sx of [-2.9, 2.9]) putWindow(g, sx, 1.95, 3.3, Math.PI, 0.8, 0.95) // front ground
  for (const sx of [-2.7, 2.7]) putWindow(g, sx, 1.95, -3.3, 0, 0.7, 0.9) // rear ground
  for (const sz of [-2.05, 2.05]) {
    putWindow(g, -3.9, 1.95, sz, Math.PI / 2, 0.7, 0.9) // ground sides
    putWindow(g, 3.9, 1.95, sz, -Math.PI / 2, 0.7, 0.9)
  }
  putWindow(g, 0, 4.1, 3.3, Math.PI, 1.15, 1.25) // the oriel bay
  for (const sx of [-2.9, 2.9]) { putWindow(g, sx, 4.05, 3.3, Math.PI); putWindow(g, sx, 6.25, 3.3, Math.PI) }
  putWindow(g, 0, 6.25, 3.3, Math.PI)
  for (const sx of [-2.2, 2.2]) putWindow(g, sx, 6.25, -3.3, 0, 0.75, 1.05) // rear chamber
  for (const sz of [-2.05, 2.05]) {
    putWindow(g, -3.9, 4.05, sz, Math.PI / 2)
    putWindow(g, 3.9, 4.05, sz, -Math.PI / 2)
    putWindow(g, -3.9, 6.25, sz, Math.PI / 2)
    putWindow(g, 3.9, 6.25, sz, -Math.PI / 2)
  }
  return g
}

/** The placement layout of Rich House A — colliders, walk surfaces and the
 *  openable front door, in world space. Reads the SAME `AH` constants the mesh
 *  is built from. */
const richHouseAParts = (ox: number, oz: number, rot: number): { surfaces: WalkSurface[]; colliders: Aabb[]; door?: PropDoorSpec } => {
  const { F2, FLOOR, doorH, stX0, stX1, stZTop, stZBot } = AH
  const B = (x0: number, z0: number, x1: number, z1: number, y0?: number, y1?: number): Aabb => rBox(x0, z0, x1, z1, ox, oz, rot, y0, y1)
  const colliders: Aabb[] = [
    B(-4.44, -3.82, 4.44, -3.38), // back wall
    B(-4.42, -3.8, -3.98, 3.8), // west wall
    B(3.98, -3.8, 4.42, 3.8), // east wall
    B(-4.44, 3.38, -0.75, 3.82), // front pier W
    B(0.75, 3.38, 4.44, 3.82), // front pier E
    B(-0.75, 3.38, 0.75, 3.82, doorH, 7.3), // over-door header
    B(-1.17, 4.03, -0.73, 4.48, 0, 2.8), // porch column W
    B(0.73, 4.03, 1.17, 4.48, 0, 2.8), // porch column E
    B(2.49, stZTop, 2.63, stZBot, 0, 4.4), // stair balustrade (seals the well, ground → rail top)
    B(2.49, stZBot, 2.63, 3.38, F2, 4.4), // gallery rail over the stair approach
    B(2.63, stZTop, stX1, -0.6, 0, 1.4) // under-stair spandrel — its top stays ≥0.4 m under the ramp at first contact (player radius 0.38), so climbing never catches it
  ]
  const local: WalkSurface[] = [
    { x0: -3.98, z0: -3.38, x1: 3.98, z1: 3.38, yAt0: FLOOR, yAt1: FLOOR, axis: 'x' }, // ground floor
    { x0: stX0, z0: stZTop, x1: stX1, z1: stZBot, yAt0: F2, yAt1: FLOOR, axis: 'z' }, // the stair ramp
    { x0: -3.98, z0: -3.38, x1: 2.56, z1: 3.38, yAt0: F2, yAt1: F2, axis: 'x' }, // second floor
    { x0: 2.56, z0: -3.38, x1: stX1, z1: stZTop, yAt0: F2, yAt1: F2, axis: 'x' } // stair-head landing
  ]
  const [dx, dz] = rp2(0, 3.65, ox, oz, rot)
  return {
    colliders,
    surfaces: local.map((s) => rotSurface(s, ox, oz, rot)),
    door: {
      x: dx, z: dz,
      aabb: B(-0.82, 3.3, 0.82, 3.8, 0, doorH + 0.05),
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
  MW: 6.6, MD: 6.8, MX: -0.8, G: 2.9, TOP: 7.27, // main block; ground top; wall top
  F2: 3.3, CEIL: 6.8, FLOOR: 0.05, // storey heights
  DX: -1.7, doorHW: 0.65, doorH: 2.3, // door centre + opening
  stX0: -3.78, stX1: -2.48, stZTop: -2.1, stZBot: 1.5 // staircase run (west wall; base 1.6 m clear of the front wall)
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
  box(g, MX, G / 2, -3.24, 6.64, G, 0.32, ashlar(6.6, 2.9)) // back
  box(g, -3.94, G / 2, 0, 0.32, G, 6.5, ashlar(6.4, 2.9)) // west (ends tucked into front/back)
  box(g, 2.34, G / 2, 0, 0.32, G, 6.5, ashlar(6.4, 2.9)) // east
  box(g, -3.235, G / 2, 3.24, 1.77, G, 0.32, ashlar(1.8, 2.9)) // front, west of the door
  box(g, 0.735, G / 2, 3.24, 3.57, G, 0.32, ashlar(3.6, 2.9)) // front, east of the door
  box(g, DX, (doorH + G) / 2, 3.24, 2 * doorHW, G - doorH, 0.32, ashlar(1.3, 0.6)) // over the door
  // jettied plaster upper storey
  box(g, MX, G + 2.185, 3.295, 6.86, 4.37, 0.43, plas) // front
  box(g, MX, G + 2.185, -3.295, 6.86, 4.37, 0.43, plas) // back
  box(g, -3.995, G + 2.185, 0, 0.43, 4.37, 6.5, plas) // west
  box(g, 2.395, G + 2.185, 0, 0.43, 4.37, 6.5, plas) // east
  for (const ex of [-1, 1]) for (const ez of [-1, 1]) {
    box(g, MX + ex * 3.37, G + 2.185, ez * 3.42, 0.22, 4.37, 0.22, dark) // corner posts hide joints
  }
  // plinth frame + threshold
  box(g, MX, 0.26, -3.3, 6.82, 0.52, 0.42, ashlar(6.8, 0.6))
  box(g, -3.28, 0.26, 3.3, 1.86, 0.52, 0.42, ashlar(1.9, 0.6))
  box(g, 0.78, 0.26, 3.3, 3.66, 0.52, 0.42, ashlar(3.7, 0.6))
  for (const sx of [-1, 1]) box(g, MX + sx * 3.4, 0.26, 0, 0.42, 0.52, 6.0, ashlar(6, 0.6))
  box(g, DX, 0.045, 3.3, 1.7, 0.09, 0.55, ashlar(1.7, 0.2)) // threshold slab
  // carved bands as PERIMETER FRAMES (storey band parted around the balcony)
  for (const sz of [-1, 1]) box(g, MX, G + 0.02, sz * 3.41, 7.1, 0.24, 0.3, carve) // jetty
  for (const sx of [-1, 1]) box(g, MX + sx * 3.47, G + 0.02, 0, 0.34, 0.24, 6.6, carve)
  box(g, -3.55, 5.12, 3.42, 1.2, 0.16, 0.28, carve) // storey band, west of the balcony
  box(g, 1.05, 5.12, 3.42, 3.0, 0.16, 0.28, carve) // east of the balcony
  box(g, MX, 5.12, -3.42, 7.0, 0.16, 0.28, carve)
  for (const sx of [-1, 1]) box(g, MX + sx * 3.48, 5.12, 0, 0.32, 0.16, 6.6, carve)
  for (const sz of [-1, 1]) box(g, MX, 7.16, sz * 3.47, 7.2, 0.22, 0.34, carve) // cornice
  for (const sx of [-1, 1]) box(g, MX + sx * 3.54, 7.16, 0, 0.34, 0.22, 6.7, carve)
  // ── steep hipped roof with REAL eaves: base rim BELOW the cornice top and
  //    overhanging it, so the pyramid clears the carved fascia on every side ──
  hipRoof(g, MX, 7.22, 0, MW + 1.3, MD + 1.2, 3.6, slate)
  sphere(g, MX, 10.92, 0, 0.12, gold(), 8, 6)
  // chimney breaking the hip
  box(g, MX - 1.5, 9.5, -1.4, 0.56, 3.0, 0.56, ashlar(0.6, 2.6))
  box(g, MX - 1.5, 11.07, -1.4, 0.72, 0.14, 0.72, ashlar(0.8, 0.2))

  const zF = MD / 2
  // ── CORNER TOWER (front-right), rising past the roof, conical slate cap ──
  const TX = 3.05, TZ = 2.3
  // real drum radius ~1.16-1.42m — use the true circumference for texFor
  // tiling so this round tower's stone reads at the same size as flat walls
  const TR = 1.2, TCirc = 2 * Math.PI * TR
  cyl(g, TX, 0.6, TZ, 1.28, 1.42, 1.2, 12, ashlar(TCirc, 1.2)) // battered foot
  cyl(g, TX, G / 2 + 0.3, TZ, 1.16, 1.22, G + 0.6, 12, ashlar(TCirc, 3))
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
  doubleDoor(g, DX, zF - 0.15, 2 * doorHW, doorH, 3.24)
  flatPatch(g, DX, 0.042, 4.0, 2.6, 1.3, texFor('floor-paving', 2.6, 1.3, 1.5)) // paved apron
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
  putWindow(g, MX + 1.8, 4.1, zF + 0.11 + SK, 0, 0.85, 1.15, true)
  putWindow(g, MX - 2.75, 4.1, zF + 0.11 + SK, 0, 0.7, 1.15)
  putWindow(g, MX + 1.0, 1.95, zF + SK, 0, 0.8, 0.95, true)
  for (const sz of [-2.0, 1.4]) {
    putWindow(g, MX - MW / 2 - 0.11 - SK, 4.1, sz, -Math.PI / 2)
    putWindow(g, MX - MW / 2 - 0.11 - SK, 6.3, sz, -Math.PI / 2, 0.65, 0.95)
  }
  putWindow(g, MX + MW / 2 + 0.11 + SK, 6.3, -1.8, Math.PI / 2, 0.75, 1.1)
  putWindow(g, MX + MW / 2 + SK, 1.95, -1.5, Math.PI / 2, 0.7, 0.9)
  putWindow(g, MX, 4.1, -MD / 2 - 0.11 - SK, Math.PI, 0.85, 1.15)
  putWindow(g, MX + 2.0, 6.3, -MD / 2 - 0.11 - SK, Math.PI, 0.75, 1.05)
  putWindow(g, MX - 2.0, 6.3, -MD / 2 - 0.11 - SK, Math.PI, 0.75, 1.05)
  for (const sx of [-1.8, 1.8]) putWindow(g, MX + sx, 1.95, -MD / 2 - SK, Math.PI, 0.7, 0.9) // rear ground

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
  flatPatch(g, MX, FLOOR, 0, 5.96, 6.16, texFor('parquet-noble', 5.96, 6.16, 1.6)) // parquet
  box(g, -0.11, F2 - 0.08, 0, 4.74, 0.16, 6.36, dark) // second-floor slab (east of the well)
  box(g, -3.13, F2 - 0.08, -2.64, 1.4, 0.16, 1.18, dark) // stair-head landing
  flatPatch(g, -0.13, F2 + 0.007, 0, 4.62, 6.16, texFor('parquet-noble', 4.62, 6.16, 1.6))
  flatPatch(g, -3.11, F2 + 0.007, -2.62, 1.28, 1.06, texFor('parquet-noble', 1.3, 1.1, 1.6))
  for (const bz of [-2.0, 0, 2.0]) box(g, -0.13, F2 - 0.21, bz, 4.6, 0.12, 0.16, dark) // beams
  flatPatch(g, MX, CEIL, 0, 5.96, 6.16, texFor('plaster-noble-b', 5.96, 6.16, 3.2), false) // ceiling
  // wainscot + plaster, both storeys (front parted at the door)
  // corner ends overrun 0.12 into the perpendicular wall (anti-sliver rule)
  innerFace(g, 'z', -3.08, 1, -3.9, 2.3, FLOOR, F2 - 0.16, wain, plasIn, carve)
  innerFace(g, 'z', 3.08, -1, -3.9, -2.42, FLOOR, F2 - 0.16, wain, plasIn, carve)
  innerFace(g, 'z', 3.08, -1, -0.98, 2.3, FLOOR, F2 - 0.16, wain, plasIn, carve)
  innerFace(g, 'x', -3.78, 1, -3.2, 3.2, FLOOR, F2 - 0.16, wain, plasIn, carve)
  innerFace(g, 'x', 2.18, -1, -3.2, 3.2, FLOOR, F2 - 0.16, wain, plasIn, carve)
  box(g, DX, (doorH + 0.05 + F2 - 0.16) / 2, 3.05, 1.46, F2 - 0.21 - doorH, 0.07, plasIn) // over the door
  innerFace(g, 'z', -3.08, 1, -3.9, 2.3, F2, CEIL, wain, plasIn, dark, false)
  innerFace(g, 'z', 3.08, -1, -3.9, 2.3, F2, CEIL, wain, plasIn, dark, false)
  innerFace(g, 'x', -3.78, 1, -3.2, 3.2, F2, CEIL, wain, plasIn, dark, false)
  innerFace(g, 'x', 2.18, -1, -3.2, 3.2, F2, CEIL, wain, plasIn, dark, false)
  // grand stair up the west wall + gallery railing along the well
  grandStair(g, stX0, stX1, stZBot, stZTop, FLOOR, F2, 1, carve, 13)
  galleryRail(g, 'z', -2.42, stZTop, 3.02, F2, carve)
  // (no built-in fireplace — the east wall stays free for player furnishing)
  // rugs + chandeliers
  flatPatch(g, -0.6, FLOOR + 0.012, -0.3, 2.8, 2.2, texFor('carpet-noble', 2.8, 2.2, 1.4))
  flatPatch(g, -0.1, F2 + 0.019, 0.4, 2.8, 2.2, texFor('carpet-red', 2.8, 2.2, 1.4))
  // (no built-in wall lights — the owner hangs torches/lanterns via the editor)
  chandelier(g, -0.1, F2 - 0.16, 0.3, 0.95)
  chandelier(g, -0.1, CEIL, 0, 1.1)
  const poolG = lightPool(g, -0.5, 0.3, 1.8, 0xffc878, 0.2)
  poolG.position.y = 0.07
  const poolU = lightPool(g, -0.1, 0.3, 1.9, 0xffc878, 0.2)
  poolU.position.y = F2 + 0.03
  // EVERY exterior window reads from inside too, at the same spot
  putWindow(g, MX + 1.0, 1.95, 3.0, Math.PI, 0.8, 0.95) // front ground
  putWindow(g, MX + 1.8, 4.1, 3.0, Math.PI, 0.85, 1.15) // front upper
  putWindow(g, MX - 2.75, 4.1, 3.0, Math.PI, 0.7, 1.15)
  putWindow(g, DX, 5.9, 3.0, Math.PI, 1.0, 1.5) // the french door, read from inside
  for (const sz of [-2.0, 1.4]) {
    putWindow(g, -3.7, 4.1, sz, Math.PI / 2) // west upper rows
    putWindow(g, -3.7, 6.3, sz, Math.PI / 2, 0.65, 0.95)
  }
  putWindow(g, 2.1, 6.3, -1.8, -Math.PI / 2, 0.75, 1.1) // east upper
  putWindow(g, 2.1, 1.95, -1.5, -Math.PI / 2, 0.7, 0.9) // east ground
  putWindow(g, MX, 4.1, -3.0, 0, 0.85, 1.15) // rear upper
  putWindow(g, MX + 2.0, 6.3, -3.0, 0, 0.75, 1.05)
  putWindow(g, MX - 2.0, 6.3, -3.0, 0, 0.75, 1.05)
  for (const sx of [-1.8, 1.8]) putWindow(g, MX + sx, 1.95, -3.0, 0, 0.7, 0.9) // rear ground
  return g
}

/** The placement layout of Rich House B — colliders, walk surfaces and the
 *  openable front door, in world space (same `BH` constants as the mesh). */
const richHouseBParts = (ox: number, oz: number, rot: number): { surfaces: WalkSurface[]; colliders: Aabb[]; door?: PropDoorSpec } => {
  const { F2, FLOOR, doorH, DX, stX0, stX1, stZTop, stZBot } = BH
  const B = (x0: number, z0: number, x1: number, z1: number, y0?: number, y1?: number): Aabb => rBox(x0, z0, x1, z1, ox, oz, rot, y0, y1)
  const colliders: Aabb[] = [
    B(-4.23, -3.51, 2.63, -3.08), // back wall
    B(-4.21, -3.4, -3.78, 3.4), // west wall
    B(2.18, -3.4, 2.61, 3.4), // east wall
    B(-4.23, 3.08, -2.35, 3.51), // front, west of the door
    B(-1.05, 3.08, 2.63, 3.51), // front, east of the door
    B(-2.35, 3.08, -1.05, 3.51, doorH, 7.27), // over-door header
    B(-2.55, stZTop, -2.41, stZBot, 0, 4.4), // stair balustrade (seals the well)
    B(-2.55, stZBot, -2.41, 3.08, F2, 4.4), // gallery rail over the stair approach
    B(stX0, stZTop, stX1, -0.9, 0, 1.35), // under-stair spandrel — top ≥0.4 m under the ramp at first contact, so climbing never catches it
    B(1.7, 0.95, 4.4, 3.65), // corner tower (bulges into the SE nook)
    B(-5.75, -1.8, -3.85, 2.6, 0, 4.35) // side wing (roof apex now 4.27)
  ]
  const local: WalkSurface[] = [
    { x0: -3.78, z0: -3.08, x1: 2.18, z1: 3.08, yAt0: FLOOR, yAt1: FLOOR, axis: 'x' }, // ground floor
    { x0: stX0, z0: stZTop, x1: stX1, z1: stZBot, yAt0: F2, yAt1: FLOOR, axis: 'z' }, // stair ramp
    { x0: stX1, z0: -3.08, x1: 2.18, z1: 3.08, yAt0: F2, yAt1: F2, axis: 'x' }, // second floor
    { x0: stX0, z0: -3.08, x1: stX1, z1: stZTop, yAt0: F2, yAt1: F2, axis: 'x' } // stair-head landing
  ]
  const [dwx, dwz] = rp2(DX, 3.5, ox, oz, rot)
  return {
    colliders,
    surfaces: local.map((s) => rotSurface(s, ox, oz, rot)),
    door: {
      x: dwx, z: dwz,
      aabb: B(DX - 0.72, 3.0, DX + 0.72, 3.48, 0, doorH + 0.05),
      hinges: [{ name: 'leafL', openRot: 1.8 }, { name: 'leafR', openRot: -1.8 }],
      label: 'Rich House (Moon)', lockable: true
    }
  }
}

// ═══ 2b. RICH HOUSE C — loggia house: three-arch arcade, star cross-gable ═══
//
// The third patrician design language: a WIDE symmetric hall behind a recessed
// three-arch ground-floor LOGGIA, a hipped roof pierced by a front cross-gable
// with a round leaded oculus under a gilt star. Hollow like A/B: parquet hall,
// grand stair up the east wall, galleried second floor, openable double doors
// set back inside the loggia. `richHouseCParts` reads the same `CH` constants.
// Lessons from A/B are baked in: the cross-gable's roof planes are plain sloped
// slabs (no anisotropic cone scaling), every band overlaps its wall (nothing
// floats, nothing coplanar), and every exterior window is mirrored inside.
// NO built-in chimney/fireplace/beds — those are placeable props.
const CH = {
  W: 9.4, D: 6.8, G: 2.9, TOP: 7.3, // exterior; ground-storey top; wall top
  F2: 3.3, CEIL: 6.86, FLOOR: 0.05, // storey heights
  doorHW: 0.75, doorH: 2.35, // door opening half-width / height
  LW: 3.7, LZ: 2.1, // loggia opening width; recessed front wall centre z
  stX0: 3.06, stX1: 4.36, stZTop: -1.72, stZBot: 2.0 // staircase run (east wall)
} as const

const buildRichHouseC = (): THREE.Group => {
  const g = grp()
  const { W, D, G, TOP, F2, CEIL, FLOOR, doorHW, doorH, LW, LZ, stX0, stX1, stZTop, stZBot } = CH
  const ashlar = (w: number, h: number): THREE.Material => texFor('stone-ashlar', w, h, 2.4)
  const plas = texFor('plaster-noble-c', 8, 4.5, 3.2)
  const plasIn = texFor('plaster-noble-c', 7, 3.4, 3.2)
  const carve = tex('timber-carved', 8, 1)
  const slate = texFor('roof-slate', 8, 5, 2.6)
  const dark = tex('wood-dark', 1, 1)
  const marble = tex('marble-white', 1, 2)
  const wain = texFor('wainscot-noble', 7, 1.16, 1.16)

  // ── HOLLOW ground storey (ashlar). The centre front bay is RECESSED (the
  //    loggia): side piers on the front line, return walls into the recess,
  //    and the door wall set back at z = LZ. ──
  box(g, 0, G / 2, -3.24, 9.44, G, 0.32, ashlar(9.4, 2.9)) // back
  box(g, -4.54, G / 2, 0, 0.32, G, 6.76, ashlar(6.8, 2.9)) // west
  box(g, 4.54, G / 2, 0, 0.32, G, 6.76, ashlar(6.8, 2.9)) // east
  box(g, -3.275, G / 2, 3.24, 2.85, G, 0.32, ashlar(2.9, 2.9)) // front pier W
  box(g, 3.275, G / 2, 3.24, 2.85, G, 0.32, ashlar(2.9, 2.9)) // front pier E
  for (const sx of [-1, 1]) box(g, sx * (LW / 2 + 0.01), G / 2, 2.67, 0.32, G, 1.46, ashlar(1.5, 2.9)) // loggia return walls
  for (const sx of [-1, 1]) box(g, sx * 1.3, G / 2, LZ, 1.1, G, 0.32, ashlar(1.1, 2.9)) // door wall piers
  box(g, 0, (doorH + G) / 2, LZ, 2 * doorHW, G - doorH, 0.32, ashlar(1.5, 0.6)) // over the door
  // ── the LOGGIA: post-and-lintel arcade — marble columns under a carved beam
  //    with a solid ashlar spandrel band (no floating arch fragments: the old
  //    per-bay shoulder/keystone boxes read as debris hanging in the openings) ──
  for (const sx of [-0.65, 0.65]) {
    cyl(g, sx, (G - 0.56) / 2 + 0.06, 3.24, 0.17, 0.2, G - 0.56, 10, texFor('marble-white', 1.1, 2.4, 1.2))
    box(g, sx, G - 0.42, 3.24, 0.44, 0.16, 0.44, carve) // capital
    box(g, sx, 0.22, 3.24, 0.48, 0.44, 0.48, tex('marble-white', 1, 1)) // base
  }
  box(g, 0, G - 0.13, 3.24, 3.78, 0.3, 0.3, carve) // carved arcade beam
  box(g, 0, G - 0.4, 3.24, 3.74, 0.26, 0.26, ashlar(3.8, 0.3)) // ashlar spandrel band
  flatPatch(g, 0, 0.042, 2.68, LW - 0.24, 1.44, texFor('floor-paving', 3.5, 1.5, 1.5)) // loggia paving
  flatPatch(g, 0, 0.042, 4.05, 3.4, 1.2, texFor('floor-paving', 3.4, 1.2, 1.5)) // front apron
  box(g, 0, G + 0.08, 2.7, 4.06, 0.42, 1.72, dark) // loggia soffit (overlaps wall top + F2 slab)
  // small windows flanking the recessed door, read from the loggia
  for (const sx of [-1.3, 1.3]) putWindow(g, sx, 1.85, LZ + 0.16 + SK, 0, 0.6, 0.9)
  // ── jettied plaster upper storey ──
  box(g, 0, G + 2.2, 3.3, 9.68, 4.4, 0.44, plas) // front
  box(g, 0, G + 2.2, -3.3, 9.68, 4.4, 0.44, plas) // back
  box(g, -4.595, G + 2.2, 0, 0.43, 4.4, 6.76, plas) // west
  box(g, 4.595, G + 2.2, 0, 0.43, 4.4, 6.76, plas) // east
  for (const ex of [-1, 1]) for (const ez of [-1, 1]) {
    box(g, ex * 4.8, G + 2.2, ez * 3.42, 0.24, 4.4, 0.24, dark) // corner posts hide the joints
  }
  // ── plinth frame + door threshold ──
  box(g, 0, 0.26, -3.3, 9.62, 0.52, 0.42, ashlar(9.6, 0.6))
  for (const sx of [-1, 1]) box(g, sx * 3.28, 0.26, 3.3, 2.9, 0.52, 0.42, ashlar(2.9, 0.6))
  for (const sx of [-1, 1]) box(g, sx * 4.6, 0.26, 0, 0.42, 0.52, 6.8, ashlar(6.8, 0.6))
  box(g, 0, 0.045, 2.2, 1.9, 0.09, 0.58, ashlar(1.9, 0.2)) // threshold slab in the loggia
  // ── carved gilt bands as perimeter frames ──
  for (const sz of [-1, 1]) box(g, 0, G + 0.02, sz * 3.42, 9.9, 0.26, 0.32, carve) // jetty sill
  for (const sx of [-1, 1]) box(g, sx * 4.65, G + 0.02, 0, 0.4, 0.26, 7.1, carve)
  for (const sz of [-1, 1]) box(g, 0, 5.14, sz * 3.545, 9.5, 0.18, 0.25, carve) // storey band
  for (const sx of [-1, 1]) box(g, sx * 4.67, 5.14, 0, 0.34, 0.18, 7.0, carve)
  for (const sz of [-1, 1]) box(g, 0, TOP - 0.08, sz * 3.67, 9.84, 0.24, 0.3, carve) // cornice
  for (const sx of [-1, 1]) box(g, sx * 4.75, TOP - 0.08, 0, 0.34, 0.24, 7.1, carve)

  const zF = 3.52 // upper front face (jettied)
  // ── windows: symmetric grid ──
  for (const sx of [-3.3, 3.3]) putWindow(g, sx, 4.05, zF + SK, 0, 0.85, 1.15, true) // storey1 outer, flowers
  for (const sx of [-1.1, 1.1]) putWindow(g, sx, 4.05, zF + SK, 0, 0.85, 1.15) // storey1 centre pair
  for (const sx of [-3.3, -1.1, 1.1, 3.3]) putWindow(g, sx, 6.25, zF + SK, 0, 0.85, 1.15) // storey2
  const sideF = 4.81 // upper side-wall face
  for (const sz of [-1.9, 1.9]) {
    putWindow(g, sideF + SK, 4.05, sz, Math.PI / 2)
    putWindow(g, sideF + SK, 6.25, sz, Math.PI / 2)
    putWindow(g, -sideF - SK, 4.05, sz, -Math.PI / 2)
    putWindow(g, -sideF - SK, 6.25, sz, -Math.PI / 2)
  }
  for (const sx of [-3.3, 3.3]) putWindow(g, sx, 1.95, D / 2 + SK, 0, 0.75, 0.95, true) // ground piers
  for (const sz of [-1.9, 1.9]) { // ground sides
    putWindow(g, W / 2 + SK, 1.95, sz, Math.PI / 2, 0.7, 0.9)
    putWindow(g, -W / 2 - SK, 1.95, sz, -Math.PI / 2, 0.7, 0.9)
  }
  for (const sx of [-2.4, 2.4]) { // rear, both storeys + ground
    putWindow(g, sx, 4.05, -3.52 - SK, Math.PI, 0.8, 1.1)
    putWindow(g, sx, 6.25, -3.52 - SK, Math.PI, 0.75, 1.05)
    putWindow(g, sx, 1.95, -D / 2 - SK, Math.PI, 0.7, 0.9)
  }
  // twin star banners on the front piers — held PROUD of the flowered storey1
  // window below (x matches exactly; the flower boxes push its sill out to
  // zF+0.242, so +0.05 buried the cloth in the frame/flowerbox)
  putBanner(g, 'banner-noble-c', -3.3, 5.05, zF + 0.32, 0)
  putBanner(g, 'banner-noble-c', 3.3, 5.05, zF + 0.32, 0)

  // ── roof: big hip + the STAR CROSS-GABLE over the loggia bay ──
  hipRoof(g, 0, 7.24, 0, W + 1.3, D + 1.2, 3.7, slate)
  sphere(g, 0, 11.0, 0, 0.12, gold(), 8, 6)
  // gable wall: a plaster triangle (extruded shape), front face proud of the jetty
  const gShp = new THREE.Shape()
  gShp.moveTo(-1.95, 0); gShp.lineTo(1.95, 0); gShp.lineTo(0, 2.5); gShp.closePath()
  const gGeo = new THREE.ExtrudeGeometry(gShp, { depth: 0.34, bevelEnabled: false })
  const gWall = new THREE.Mesh(gGeo, plas)
  gWall.position.set(0, 7.2, 3.32)
  g.add(gWall)
  // its two roof planes — plain sloped slabs running back into the hip
  const cgA = Math.atan2(2.5, 1.95)
  for (const s of [-1, 1] as const) {
    const pl = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.09, 2.76), slate)
    pl.position.set(s * 0.975, 8.45, 2.28)
    pl.rotation.z = -s * cgA
    g.add(pl)
    const bb = new THREE.Mesh(new THREE.BoxGeometry(3.45, 0.16, 0.1), carve) // bargeboard
    bb.position.set(s * 0.975, 8.45, 3.7)
    bb.rotation.z = -s * cgA
    g.add(bb)
  }
  box(g, 0, 9.72, 2.3, 0.18, 0.14, 2.9, carve) // cross-ridge cap
  // the round leaded OCULUS + gilt star finial
  const ocF = cyl(g, 0, 8.15, 3.6, 0.6, 0.6, 0.14, 12, dark); ocF.rotation.x = Math.PI / 2
  const ocG = cyl(g, 0, 8.15, 3.63, 0.48, 0.48, 0.1, 12, texD('glass-leaded', 2, 2)); ocG.rotation.x = Math.PI / 2
  sphere(g, 0, 9.86, 3.49, 0.09, gold(), 8, 6)
  cone(g, 0, 10.06, 3.49, 0.06, 0.3, 6, gold())
  // two dormers seated in the REAR slope
  for (const sx of [-2.0, 2.0]) {
    const dGrp = grp()
    box(dGrp, 0, 0.48, 0, 0.9, 0.96, 0.9, plas)
    putWindow(dGrp, 0, 0.55, 0.45 + SK, 0, 0.5, 0.62)
    const rl = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.07, 0.8), slate)
    rl.position.set(-0.3, 1.06, -0.04); rl.rotation.z = 0.75; dGrp.add(rl)
    const rr = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.07, 0.8), slate)
    rr.position.set(0.3, 1.06, -0.04); rr.rotation.z = -0.75; dGrp.add(rr)
    dGrp.position.set(sx, 8.1, -2.75)
    dGrp.rotation.y = Math.PI
    g.add(dGrp)
  }

  // ═══ INTERIOR — the hall (parquet, wainscot), east grand stair, gallery ═══
  flatPatch(g, 0, FLOOR, -0.57, 8.76, 5.02, texFor('parquet-noble', 8.76, 5.02, 1.6)) // main hall
  for (const sx of [-1, 1]) flatPatch(g, sx * 3.115, FLOOR, 2.51, 2.53, 1.14, texFor('parquet-noble', 2.5, 1.1, 1.6)) // side bays
  box(g, -0.72, F2 - 0.08, 0, 7.32, 0.16, 6.32, dark) // second-floor slab (east well open)
  box(g, 3.66, F2 - 0.08, -2.44, 1.44, 0.16, 1.44, dark) // stair-head landing
  flatPatch(g, -0.72, F2 + 0.007, 0, 7.2, 6.2, texFor('parquet-noble', 7.2, 6.2, 1.6))
  flatPatch(g, 3.64, F2 + 0.007, -2.42, 1.3, 1.3, texFor('parquet-noble', 1.3, 1.3, 1.6))
  for (const bz of [-2.2, 0, 2.2]) box(g, -0.72, F2 - 0.21, bz, 7.2, 0.12, 0.16, dark) // ceiling beams
  flatPatch(g, 0, CEIL, 0, 8.76, 6.32, texFor('plaster-noble-c', 8.76, 6.32, 3.2), false) // upper ceiling
  // wainscot + cap + plaster, ground storey (front parted: piers, returns, door wall)
  // corner ends overrun 0.12 into the perpendicular wall (anti-sliver rule)
  innerFace(g, 'z', -3.08, 1, -4.5, 4.5, FLOOR, F2 - 0.16, wain, plasIn, carve) // back
  innerFace(g, 'z', 3.08, -1, -4.5, -1.89, FLOOR, F2 - 0.16, wain, plasIn, carve) // front pier W
  innerFace(g, 'z', 3.08, -1, 1.89, 4.5, FLOOR, F2 - 0.16, wain, plasIn, carve) // front pier E
  innerFace(g, 'z', 1.94, -1, -1.97, -0.82, FLOOR, F2 - 0.16, wain, plasIn, carve) // door wall W
  innerFace(g, 'z', 1.94, -1, 0.82, 1.97, FLOOR, F2 - 0.16, wain, plasIn, carve) // door wall E
  innerFace(g, 'x', -2.01, -1, 1.82, 3.2, FLOOR, F2 - 0.16, wain, plasIn, carve) // return W (west bay side)
  innerFace(g, 'x', 2.01, 1, 1.82, 3.2, FLOOR, F2 - 0.16, wain, plasIn, carve) // return E (east bay side)
  innerFace(g, 'x', -4.38, 1, -3.2, 3.2, FLOOR, F2 - 0.16, wain, plasIn, carve) // west
  innerFace(g, 'x', 4.38, -1, -3.2, 3.2, FLOOR, F2 - 0.16, wain, plasIn, carve) // east
  box(g, 0, (doorH + 0.05 + F2 - 0.16) / 2, 1.97, 1.66, F2 - 0.21 - doorH, 0.07, plasIn) // over the door
  // upper storey: skirting + plaster on the full rectangle
  innerFace(g, 'z', -3.08, 1, -4.5, 4.5, F2, CEIL, wain, plasIn, dark, false)
  innerFace(g, 'z', 3.08, -1, -4.5, 4.5, F2, CEIL, wain, plasIn, dark, false)
  innerFace(g, 'x', -4.38, 1, -3.2, 3.2, F2, CEIL, wain, plasIn, dark, false)
  innerFace(g, 'x', 4.38, -1, -3.2, 3.2, F2, CEIL, wain, plasIn, dark, false)
  // the grand staircase up the east wall + gallery railing along the well
  grandStair(g, stX0, stX1, stZBot, stZTop, FLOOR, F2, -1, carve, 13)
  galleryRail(g, 'z', 2.94, stZTop, 3.08, F2, carve)
  // (no built-in fireplace/chimney — hearths, beds and lights are placeable props)
  flatPatch(g, -0.9, FLOOR + 0.012, -0.4, 3.4, 2.5, texFor('carpet-noble', 3.4, 2.5, 1.4))
  flatPatch(g, -0.72, F2 + 0.019, 0.3, 3.4, 2.5, texFor('carpet-red', 3.4, 2.5, 1.4))
  chandelier(g, -0.72, F2 - 0.16, 0, 1.0)
  chandelier(g, -0.72, CEIL, 0, 1.15)
  const poolG = lightPool(g, -0.72, 0.4, 2.3, 0xffc878, 0.2)
  poolG.position.y = 0.07
  const poolU = lightPool(g, -0.72, 0, 2.3, 0xffc878, 0.2)
  poolU.position.y = F2 + 0.03
  // every exterior window mirrored on the interior face
  for (const sx of [-3.3, 3.3]) putWindow(g, sx, 1.95, 3.06, Math.PI, 0.75, 0.95) // ground piers
  for (const sx of [-1.3, 1.3]) putWindow(g, sx, 1.85, 1.96, Math.PI, 0.6, 0.9) // loggia flankers
  for (const sz of [-1.9, 1.9]) {
    putWindow(g, -4.36, 1.95, sz, Math.PI / 2, 0.7, 0.9) // ground sides
    putWindow(g, 4.36, 1.95, sz, -Math.PI / 2, 0.7, 0.9)
  }
  for (const sx of [-2.4, 2.4]) putWindow(g, sx, 1.95, -3.06, 0, 0.7, 0.9) // ground rear
  for (const sx of [-3.3, -1.1, 1.1, 3.3]) { putWindow(g, sx, 4.05, 3.06, Math.PI); putWindow(g, sx, 6.25, 3.06, Math.PI) } // upper front
  for (const sx of [-2.4, 2.4]) { putWindow(g, sx, 4.05, -3.06, 0, 0.8, 1.1); putWindow(g, sx, 6.25, -3.06, 0, 0.75, 1.05) } // upper rear
  for (const sz of [-1.9, 1.9]) {
    putWindow(g, -4.36, 4.05, sz, Math.PI / 2)
    putWindow(g, 4.36, 4.05, sz, -Math.PI / 2)
    putWindow(g, -4.36, 6.25, sz, Math.PI / 2)
    putWindow(g, 4.36, 6.25, sz, -Math.PI / 2)
  }
  doubleDoor(g, 0, LZ - 0.05, 2 * doorHW, doorH, LZ) // the openable double door (recessed wall)
  return g
}

/** The placement layout of Rich House C — same `CH` constants as the mesh. */
const richHouseCParts = (ox: number, oz: number, rot: number): { surfaces: WalkSurface[]; colliders: Aabb[]; door?: PropDoorSpec } => {
  const { F2, FLOOR, doorH, LW, LZ, stX0, stX1, stZTop, stZBot } = CH
  const B = (x0: number, z0: number, x1: number, z1: number, y0?: number, y1?: number): Aabb => rBox(x0, z0, x1, z1, ox, oz, rot, y0, y1)
  const colliders: Aabb[] = [
    B(-4.72, -3.44, 4.72, -3.06), // back wall
    B(-4.72, -3.4, -4.38, 3.4), // west wall
    B(4.38, -3.4, 4.72, 3.4), // east wall
    B(-4.72, 3.06, -LW / 2, 3.44), // front pier W
    B(LW / 2, 3.06, 4.72, 3.44), // front pier E
    B(-2.01, 1.94, -1.69, 3.44), // loggia return W
    B(1.69, 1.94, 2.01, 3.44), // loggia return E
    B(-1.85, LZ - 0.18, -0.75, LZ + 0.18), // door wall W
    B(0.75, LZ - 0.18, 1.85, LZ + 0.18), // door wall E
    B(-0.75, LZ - 0.18, 0.75, LZ + 0.18, doorH, 7.3), // over-door header
    B(-0.83, 3.06, -0.47, 3.42, 0, 2.6), // loggia column W
    B(0.47, 3.06, 0.83, 3.42, 0, 2.6), // loggia column E
    B(2.87, stZTop, 3.01, stZBot, 0, 4.4), // stair balustrade (seals the well)
    B(2.87, stZBot, 3.01, 3.06, F2, 4.4), // gallery rail over the stair approach
    B(3.01, stZTop, stX1, -0.5, 0, 1.4) // under-stair spandrel (top ≥0.4 m under the ramp at first contact)
  ]
  const local: WalkSurface[] = [
    { x0: -4.38, z0: -3.08, x1: 4.38, z1: 3.08, yAt0: FLOOR, yAt1: FLOOR, axis: 'x' }, // ground hall
    { x0: -LW / 2 + 0.16, z0: LZ, x1: LW / 2 - 0.16, z1: 3.5, yAt0: FLOOR, yAt1: FLOOR, axis: 'x' }, // loggia floor
    { x0: stX0, z0: stZTop, x1: stX1, z1: stZBot, yAt0: F2, yAt1: FLOOR, axis: 'z' }, // stair ramp
    { x0: -4.38, z0: -3.08, x1: 2.94, z1: 3.08, yAt0: F2, yAt1: F2, axis: 'x' }, // second floor
    { x0: 2.94, z0: -3.08, x1: stX1, z1: stZTop, yAt0: F2, yAt1: F2, axis: 'x' } // stair-head landing
  ]
  const [dx, dz] = rp2(0, LZ + 0.5, ox, oz, rot)
  return {
    colliders,
    surfaces: local.map((s) => rotSurface(s, ox, oz, rot)),
    door: {
      x: dx, z: dz,
      aabb: B(-0.82, LZ - 0.25, 0.82, LZ + 0.25, 0, doorH + 0.05),
      hinges: [{ name: 'leafL', openRot: 1.8 }, { name: 'leafR', openRot: -1.8 }],
      label: 'Rich House (Star)', lockable: true
    }
  }
}

// ═══ 2c. RICH HOUSE D — merchant palais: stepped scroll gable, roof hoist ═══
//
// The fourth design language: TALL and NARROW, gable-to-street like a Khorinis
// harbour merchant's house. Rusticated ashlar ground floor with a marble
// portal, two jettied plaster storeys, and above them a stepped scroll gable
// with gilt ball finials, a beam HOIST with pulley and rope, and a loading
// hatch. Hollow like the others: parquet hall, grand stair up the west wall,
// galleried second floor, openable double doors. `richHouseDParts` reads `DH`.
// The gable is one extruded stepped POLYGON (each step wider than the roof
// section behind it — the A/B lesson: never let a roof poke past its fascia).
// NO built-in chimney/fireplace/beds — those are placeable props.
const DH = {
  W: 6.9, D: 8.6, G: 2.9, TOP: 7.3, // exterior; ground top; side-wall top
  F2: 3.3, CEIL: 6.86, FLOOR: 0.05, // storey heights
  doorHW: 0.7, doorH: 2.3, // door opening
  stX0: -3.11, stX1: -1.81, stZTop: -2.6, stZBot: 1.4 // staircase run (west wall)
} as const

const buildRichHouseD = (): THREE.Group => {
  const g = grp()
  const { W, D, G, TOP, F2, CEIL, FLOOR, doorHW, doorH, stX0, stX1, stZTop, stZBot } = DH
  const ashlar = (w: number, h: number): THREE.Material => texFor('stone-ashlar', w, h, 2.4)
  const plas = texFor('plaster-noble-d', 7, 4.4, 3.2)
  const plasIn = texFor('plaster-noble-d', 6, 3.4, 3.2)
  const carve = tex('timber-carved', 7, 1)
  const slate = texFor('roof-slate', 7, 4.5, 2.6)
  const slateM = tex('roof-slate', 0.385, 0.385) // extrude geometry (metric UVs)
  const dark = tex('wood-dark', 1, 1)
  const marble = tex('marble-white', 2, 1)
  const wain = texFor('wainscot-noble', 6, 1.16, 1.16)

  // ── HOLLOW ground storey (ashlar), door centre-front ──
  box(g, 0, G / 2, -4.14, 6.94, G, 0.32, ashlar(6.9, 2.9)) // back
  box(g, -3.29, G / 2, 0, 0.32, G, 8.56, ashlar(8.6, 2.9)) // west
  box(g, 3.29, G / 2, 0, 0.32, G, 8.56, ashlar(8.6, 2.9)) // east
  box(g, -2.075, G / 2, 4.14, 2.75, G, 0.32, ashlar(2.8, 2.9)) // front pier W
  box(g, 2.075, G / 2, 4.14, 2.75, G, 0.32, ashlar(2.8, 2.9)) // front pier E
  box(g, 0, (doorH + G) / 2, 4.14, 2 * doorHW, G - doorH, 0.32, ashlar(1.4, 0.6)) // over the door
  // quoin strips on the front corners (rustication)
  for (const sx of [-1, 1]) box(g, sx * 3.31, G / 2, 4.12, 0.4, G, 0.4, ashlar(0.8, 2.9))
  // ── jettied plaster upper storeys (one tall band, split by the storey band) ──
  box(g, 0, G + 2.2, 4.2, 7.18, 4.4, 0.44, plas) // front
  box(g, 0, G + 2.2, -4.2, 7.18, 4.4, 0.44, plas) // back
  box(g, -3.345, G + 2.2, 0, 0.43, 4.4, 8.56, plas) // west
  box(g, 3.345, G + 2.2, 0, 0.43, 4.4, 8.56, plas) // east
  for (const ex of [-1, 1]) for (const ez of [-1, 1]) {
    box(g, ex * 3.55, G + 2.2, ez * 4.32, 0.24, 4.4, 0.24, dark) // corner posts
  }
  // ── plinth + threshold ──
  box(g, 0, 0.26, -4.2, 7.12, 0.52, 0.42, ashlar(7.1, 0.6))
  for (const sx of [-1, 1]) box(g, sx * 2.08, 0.26, 4.2, 2.8, 0.52, 0.42, ashlar(2.8, 0.6))
  for (const sx of [-1, 1]) box(g, sx * 3.35, 0.26, 0, 0.42, 0.52, 8.6, ashlar(8.6, 0.6))
  box(g, 0, 0.045, 4.2, 1.8, 0.09, 0.58, ashlar(1.8, 0.2)) // threshold slab
  // ── carved bands ──
  for (const sz of [-1, 1]) box(g, 0, G + 0.02, sz * 4.32, 7.4, 0.26, 0.32, carve) // jetty sill
  for (const sx of [-1, 1]) box(g, sx * 3.4, G + 0.02, 0, 0.4, 0.26, 8.9, carve)
  for (const sz of [-1, 1]) box(g, 0, 5.14, sz * 4.445, 7.26, 0.18, 0.25, carve) // storey band
  for (const sx of [-1, 1]) box(g, sx * 3.42, 5.14, 0, 0.34, 0.18, 8.8, carve)
  for (const sz of [-1, 1]) box(g, 0, TOP - 0.08, sz * 4.44, 7.34, 0.24, 0.3, carve) // cornice
  for (const sx of [-1, 1]) box(g, sx * 3.5, TOP - 0.08, 0, 0.34, 0.24, 8.9, carve)

  const zF = 4.42 // upper front face
  // ── the marble PORTAL ──
  for (const sx of [-1, 1]) {
    box(g, sx * 1.02, 1.3, 4.32, 0.3, 2.6, 0.2, marble) // pilasters
    box(g, sx * 1.02, 0.16, 4.34, 0.4, 0.32, 0.26, marble) // pilaster bases
  }
  box(g, 0, 2.76, 4.34, 2.7, 0.28, 0.26, carve) // entablature
  for (const s of [-1, 1] as const) { // triangular pediment
    const pd = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.14, 0.24), marble)
    pd.position.set(s * 0.66, 3.14, 4.34)
    pd.rotation.z = -s * 0.42
    g.add(pd)
  }
  sphere(g, 0, 3.36, 4.34, 0.09, gold(), 8, 6) // gilt boss in the pediment
  for (const sx of [-1, 1]) box(g, sx * 0.8, 1.2, 4.14, 0.16, 2.4, 0.2, dark) // door jambs
  box(g, 0, 2.42, 4.14, 1.78, 0.18, 0.2, carve) // carved door head
  doubleDoor(g, 0, 4.15, 2 * doorHW, doorH, 4.14)
  flatPatch(g, 0, 0.042, 4.95, 2.8, 1.3, texFor('floor-paving', 2.8, 1.3, 1.5)) // paved apron
  // lily banners flanking the portal — held PROUD of the storey1 narrow-outer
  // window right below/beside them (sill proud to zF+0.162; +0.05 buried the
  // cloth in the window frame)
  putBanner(g, 'banner-noble-d', -2.4, 5.05, zF + 0.22, 0)
  putBanner(g, 'banner-noble-d', 2.4, 5.05, zF + 0.22, 0)

  // ── windows: tall vertical rhythm (gable-front house) ──
  for (const sx of [-1.05, 1.05]) putWindow(g, sx, 4.1, zF + SK, 0, 0.85, 1.35) // storey1 tall pair
  for (const sx of [-2.45, 2.45]) putWindow(g, sx, 4.05, zF + SK, 0, 0.6, 1.0) // storey1 narrow outer
  for (const sx of [-1.05, 1.05]) putWindow(g, sx, 6.3, zF + SK, 0, 0.8, 1.15) // storey2
  for (const sx of [-2.1, 2.1]) putWindow(g, sx, 1.95, D / 2 + SK, 0, 0.75, 0.95, true) // ground, flowers
  const sideF = 3.56 // upper side face
  for (const sz of [-2.8, 0, 2.8]) {
    putWindow(g, sideF + SK, 4.05, sz, Math.PI / 2, 0.75, 1.1)
    putWindow(g, sideF + SK, 6.25, sz, Math.PI / 2, 0.7, 1.0)
    putWindow(g, -sideF - SK, 4.05, sz, -Math.PI / 2, 0.75, 1.1)
    putWindow(g, -sideF - SK, 6.25, sz, -Math.PI / 2, 0.7, 1.0)
  }
  for (const sz of [-1.8, 1.8]) { // ground sides
    putWindow(g, W / 2 + SK, 1.95, sz, Math.PI / 2, 0.7, 0.9)
    putWindow(g, -W / 2 - SK, 1.95, sz, -Math.PI / 2, 0.7, 0.9)
  }
  for (const sx of [-1.2, 1.2]) { // rear
    putWindow(g, sx, 4.05, -4.42 - SK, Math.PI, 0.8, 1.1)
    putWindow(g, sx, 6.25, -4.42 - SK, Math.PI, 0.75, 1.05)
  }
  for (const sx of [-1.8, 1.8]) putWindow(g, sx, 1.95, -D / 2 - SK, Math.PI, 0.7, 0.9) // rear ground

  // ── roof: steep prism, ridge along z, ends closed by the gables ──
  const roofH = 3.55, run2 = 3.75
  const rShp = new THREE.Shape()
  rShp.moveTo(-run2, 0); rShp.lineTo(run2, 0); rShp.lineTo(0, roofH); rShp.closePath()
  const rGeo = new THREE.ExtrudeGeometry(rShp, { depth: 8.0, bevelEnabled: false })
  rGeo.translate(0, 0, -4.0)
  const roof = new THREE.Mesh(rGeo, slateM)
  roof.position.set(0, TOP - 0.06, 0)
  g.add(roof)
  box(g, 0, TOP - 0.06 + roofH + 0.04, 0, 0.24, 0.16, 7.9, carve) // ridge crest
  for (const s of [-1, 1]) box(g, s * run2, TOP - 0.03, 0, 0.14, 0.2, 8.1, dark) // eave fascia
  // ── the STEPPED SCROLL GABLE (front) — one extruded polygon; every step is
  //    wider than the roof triangle behind it. Gilt balls on the step ledges. ──
  const steps: Array<[number, number]> = [[3.7, 0.8], [3.05, 1.6], [2.3, 2.35], [1.7, 3.0], [1.15, 3.5], [0.7, 3.82]]
  const mkGable = (stepped: boolean): THREE.Shape => {
    const s = new THREE.Shape()
    if (stepped) {
      s.moveTo(-3.7, 0)
      let prevY = 0
      for (const [hw, yT] of steps) { s.lineTo(-hw, prevY); s.lineTo(-hw, yT); prevY = yT }
      for (let i = steps.length - 1; i >= 0; i--) { const [hw, yT] = steps[i]!; s.lineTo(hw, yT); s.lineTo(hw, i === 0 ? 0 : steps[i - 1]![1]) }
      s.lineTo(3.7, 0)
    } else {
      s.moveTo(-3.7, 0); s.lineTo(3.7, 0); s.lineTo(0, 3.82)
    }
    s.closePath()
    return s
  }
  const fgGeo = new THREE.ExtrudeGeometry(mkGable(true), { depth: 0.36, bevelEnabled: false })
  const fGable = new THREE.Mesh(fgGeo, plas)
  fGable.position.set(0, TOP - 0.06, 4.0)
  g.add(fGable)
  for (const [hw, yT] of steps) { // carve caps + gilt balls on each step ledge
    box(g, 0, TOP - 0.06 + yT + 0.05, 4.19, hw * 2 + 0.16, 0.12, 0.44, carve)
    if (hw < 3.7) for (const s of [-1, 1]) sphere(g, s * (hw + 0.16), TOP - 0.06 + yT + 0.22, 4.19, 0.09, gold(), 6, 5)
  }
  sphere(g, 0, TOP - 0.06 + 4.1, 4.19, 0.12, gold(), 8, 6) // crowning finial
  // rear gable: plain triangle closing the roof
  const rgGeo = new THREE.ExtrudeGeometry(mkGable(false), { depth: 0.34, bevelEnabled: false })
  const rGable = new THREE.Mesh(rgGeo, plas)
  rGable.position.set(0, TOP - 0.06, -4.36)
  g.add(rGable)
  // ── the HOIST: beam, gilt pulley, rope + hook, loading hatch ──
  box(g, 0, 9.55, 4.6, 0.15, 0.15, 1.6, dark) // hoist beam, projecting past the gable
  const wheel = cyl(g, 0, 9.36, 5.28, 0.13, 0.13, 0.07, 10, gold())
  wheel.rotation.z = Math.PI / 2 // pulley wheel, axle across x
  cyl(g, 0, 8.5, 5.28, 0.016, 0.016, 1.7, 6, tex('iron-forge', 1, 3)) // the rope
  cyl(g, 0, 7.62, 5.28, 0.05, 0.05, 0.1, 8, tex('iron-forge', 2, 1)) // hook eye
  plane(g, 0, 8.5, 4.375 + SK, 0.95, 1.4, tex('door-noble', 1, 1)) // loading hatch in the gable
  box(g, 0, 7.72, 4.4, 1.15, 0.12, 0.14, dark) // hatch sill

  // ═══ INTERIOR — the deep hall, west grand stair, galleried upper floor ═══
  flatPatch(g, 0, FLOOR, 0, 6.16, 7.86, texFor('parquet-noble', 6.16, 7.86, 1.6)) // parquet
  box(g, 0.71, F2 - 0.08, 0, 4.88, 0.16, 8.02, dark) // second-floor slab (west well open)
  box(g, -2.44, F2 - 0.08, -3.28, 1.42, 0.16, 1.42, dark) // stair-head landing
  flatPatch(g, 0.71, F2 + 0.007, 0, 4.76, 7.86, texFor('parquet-noble', 4.76, 7.86, 1.6))
  flatPatch(g, -2.46, F2 + 0.007, -3.27, 1.28, 1.28, texFor('parquet-noble', 1.3, 1.3, 1.6))
  for (const bz of [-2.6, 0, 2.6]) box(g, 0.71, F2 - 0.21, bz, 4.76, 0.12, 0.16, dark) // ceiling beams
  flatPatch(g, 0, CEIL, 0, 6.16, 7.86, texFor('plaster-noble-d', 6.16, 7.86, 3.2), false) // upper ceiling
  // wainscot + cap + plaster (front parted at the door)
  innerFace(g, 'z', -3.98, 1, -3.35, 3.35, FLOOR, F2 - 0.16, wain, plasIn, carve) // back
  // boundary is doorHW(0.7)+0.07=0.77 — 0.88 left an ~0.11 m gap of bare
  // plaster between the door's reveal lining and the wainscot (matching A/B/C's
  // already-correct doorHW+0.07 convention)
  innerFace(g, 'z', 3.98, -1, -3.35, -0.77, FLOOR, F2 - 0.16, wain, plasIn, carve) // front W
  innerFace(g, 'z', 3.98, -1, 0.77, 3.35, FLOOR, F2 - 0.16, wain, plasIn, carve) // front E
  // x-face spans overrun 0.12 into the front/back walls (anti-sliver rule)
  innerFace(g, 'x', -3.13, 1, -4.1, 4.1, FLOOR, F2 - 0.16, wain, plasIn, carve) // west
  innerFace(g, 'x', 3.13, -1, -4.1, 4.1, FLOOR, F2 - 0.16, wain, plasIn, carve) // east
  box(g, 0, (doorH + 0.05 + F2 - 0.16) / 2, 3.95, 1.56, F2 - 0.21 - doorH, 0.07, plasIn) // over the door
  innerFace(g, 'z', -3.98, 1, -3.35, 3.35, F2, CEIL, wain, plasIn, dark, false)
  innerFace(g, 'z', 3.98, -1, -3.35, 3.35, F2, CEIL, wain, plasIn, dark, false)
  innerFace(g, 'x', -3.13, 1, -4.1, 4.1, F2, CEIL, wain, plasIn, dark, false)
  innerFace(g, 'x', 3.13, -1, -4.1, 4.1, F2, CEIL, wain, plasIn, dark, false)
  // grand stair up the west wall + gallery railing along the well
  grandStair(g, stX0, stX1, stZBot, stZTop, FLOOR, F2, 1, carve, 13)
  galleryRail(g, 'z', -1.67, stZTop, 3.98, F2, carve)
  // (no built-in fireplace/chimney — hearths, beds and lights are placeable props)
  flatPatch(g, 0.7, FLOOR + 0.012, 0.6, 3.0, 2.4, texFor('carpet-red', 3.0, 2.4, 1.4))
  flatPatch(g, 0.71, F2 + 0.019, -0.4, 3.0, 2.4, texFor('carpet-noble', 3.0, 2.4, 1.4))
  chandelier(g, 0.71, F2 - 0.16, 0, 1.0)
  chandelier(g, 0.71, CEIL, 0, 1.1)
  const poolG = lightPool(g, 0.7, 0.4, 2.2, 0xffc878, 0.2)
  poolG.position.y = 0.07
  const poolU = lightPool(g, 0.71, 0, 2.2, 0xffc878, 0.2)
  poolU.position.y = F2 + 0.03
  // every exterior window mirrored on the interior face
  for (const sx of [-2.1, 2.1]) putWindow(g, sx, 1.95, 3.96, Math.PI, 0.75, 0.95) // ground front
  for (const sx of [-1.8, 1.8]) putWindow(g, sx, 1.95, -3.96, 0, 0.7, 0.9) // ground rear
  for (const sz of [-1.8, 1.8]) {
    putWindow(g, -3.11, 1.95, sz, Math.PI / 2, 0.7, 0.9) // ground sides
    putWindow(g, 3.11, 1.95, sz, -Math.PI / 2, 0.7, 0.9)
  }
  for (const sx of [-1.05, 1.05]) { putWindow(g, sx, 4.1, 3.96, Math.PI, 0.85, 1.35); putWindow(g, sx, 6.3, 3.96, Math.PI, 0.8, 1.15) }
  for (const sx of [-2.45, 2.45]) putWindow(g, sx, 4.05, 3.96, Math.PI, 0.6, 1.0)
  for (const sx of [-1.2, 1.2]) { putWindow(g, sx, 4.05, -3.96, 0, 0.8, 1.1); putWindow(g, sx, 6.25, -3.96, 0, 0.75, 1.05) }
  for (const sz of [-2.8, 0, 2.8]) {
    putWindow(g, -3.11, 4.05, sz, Math.PI / 2, 0.75, 1.1)
    putWindow(g, 3.11, 4.05, sz, -Math.PI / 2, 0.75, 1.1)
    putWindow(g, -3.11, 6.25, sz, Math.PI / 2, 0.7, 1.0)
    putWindow(g, 3.11, 6.25, sz, -Math.PI / 2, 0.7, 1.0)
  }
  return g
}

/** The placement layout of Rich House D — same `DH` constants as the mesh. */
const richHouseDParts = (ox: number, oz: number, rot: number): { surfaces: WalkSurface[]; colliders: Aabb[]; door?: PropDoorSpec } => {
  const { F2, FLOOR, doorH, stX0, stX1, stZTop, stZBot } = DH
  const B = (x0: number, z0: number, x1: number, z1: number, y0?: number, y1?: number): Aabb => rBox(x0, z0, x1, z1, ox, oz, rot, y0, y1)
  const colliders: Aabb[] = [
    B(-3.47, -4.32, 3.47, -3.98), // back wall
    B(-3.45, -4.3, -3.13, 4.3), // west wall
    B(3.13, -4.3, 3.45, 4.3), // east wall
    B(-3.47, 3.98, -0.7, 4.32), // front pier W
    B(0.7, 3.98, 3.47, 4.32), // front pier E
    B(-0.7, 3.98, 0.7, 4.32, doorH, 7.3), // over-door header
    B(-1.88, stZTop, -1.74, stZBot, 0, 4.4), // stair balustrade (seals the well)
    B(-1.88, stZBot, -1.74, 3.98, F2, 4.4), // gallery rail over the stair approach
    B(stX0, stZTop, -1.74, -1.3, 0, 1.4) // under-stair spandrel (top ≥0.4 m under the ramp at first contact)
  ]
  const local: WalkSurface[] = [
    { x0: -3.13, z0: -3.98, x1: 3.13, z1: 3.98, yAt0: FLOOR, yAt1: FLOOR, axis: 'x' }, // ground floor
    { x0: stX0, z0: stZTop, x1: stX1, z1: stZBot, yAt0: F2, yAt1: FLOOR, axis: 'z' }, // stair ramp
    { x0: stX1, z0: -3.98, x1: 3.13, z1: 3.98, yAt0: F2, yAt1: F2, axis: 'x' }, // second floor
    { x0: stX0, z0: -3.98, x1: stX1, z1: stZTop, yAt0: F2, yAt1: F2, axis: 'x' } // stair-head landing
  ]
  const [dx, dz] = rp2(0, 4.55, ox, oz, rot)
  return {
    colliders,
    surfaces: local.map((s) => rotSurface(s, ox, oz, rot)),
    door: {
      x: dx, z: dz,
      aabb: B(-0.77, 3.9, 0.77, 4.4, 0, doorH + 0.05),
      hinges: [{ name: 'leafL', openRot: 1.8 }, { name: 'leafR', openRot: -1.8 }],
      label: 'Rich House (Lily)', lockable: true
    }
  }
}

// ═══ 2d. RICH HOUSE E — twin-gable house: M-silhouette, front timber gallery ═══
//
// The fifth design language: a Hanseatic TWIN-GABLE house — two parallel steep
// roofs side by side (the M dip between them), plaster the colour of warm
// apricot, and the signature FRONT GALLERY: a covered timber balcony on carved
// brackets across the whole facade, its balusters fronting the second-storey
// windows under a slate pent. Hollow like A–D: parquet hall, east grand stair,
// galleried second floor, openable double doors. `richHouseEParts` reads `EH`.
// Lessons carried forward: each gable wall is WIDER than the roof prism behind
// it, the pent's high edge tucks UNDER the gable bases (nothing floats), and
// every exterior window is mirrored inside. NO built-in chimney/fireplace/beds.
const EH = {
  W: 8.8, D: 7.6, G: 2.9, TOP: 7.3, // exterior; ground-storey top; wall top
  F2: 3.3, CEIL: 6.86, FLOOR: 0.05, // storey heights
  doorHW: 0.75, doorH: 2.35, // door opening (centre front)
  stX0: 2.76, stX1: 4.06, stZTop: -1.9, stZBot: 1.82 // staircase run (east wall)
} as const

const buildRichHouseE = (): THREE.Group => {
  const g = grp()
  const { W, D, G, TOP, F2, CEIL, FLOOR, doorHW, doorH, stX0, stX1, stZTop, stZBot } = EH
  const ashlar = (w: number, h: number): THREE.Material => texFor('stone-ashlar', w, h, 2.4)
  const plas = texFor('plaster-noble-e', 7.5, 4.4, 3.2)
  const plasIn = texFor('plaster-noble-e', 6.5, 3.4, 3.2)
  const carve = tex('timber-carved', 8, 1)
  const slate = texFor('roof-slate', 7.5, 4.5, 2.6)
  const slateM = tex('roof-slate', 0.385, 0.385) // extrude geometry (metric UVs)
  const dark = tex('wood-dark', 1, 1)
  const wain = texFor('wainscot-noble', 6.5, 1.16, 1.16)

  // ── HOLLOW ground storey (ashlar), door centre-front ──
  box(g, 0, G / 2, -3.64, 8.84, G, 0.32, ashlar(8.8, 2.9)) // back
  box(g, -4.24, G / 2, 0, 0.32, G, 7.56, ashlar(7.6, 2.9)) // west
  box(g, 4.24, G / 2, 0, 0.32, G, 7.56, ashlar(7.6, 2.9)) // east
  box(g, -2.575, G / 2, 3.64, 3.65, G, 0.32, ashlar(3.7, 2.9)) // front pier W
  box(g, 2.575, G / 2, 3.64, 3.65, G, 0.32, ashlar(3.7, 2.9)) // front pier E
  box(g, 0, (doorH + G) / 2, 3.64, 2 * doorHW, G - doorH, 0.32, ashlar(1.5, 0.6)) // over the door
  // ── jettied plaster upper storey ──
  box(g, 0, G + 2.2, 3.7, 9.08, 4.4, 0.44, plas) // front
  box(g, 0, G + 2.2, -3.7, 9.08, 4.4, 0.44, plas) // back
  box(g, -4.295, G + 2.2, 0, 0.43, 4.4, 7.56, plas) // west
  box(g, 4.295, G + 2.2, 0, 0.43, 4.4, 7.56, plas) // east
  for (const ex of [-1, 1]) for (const ez of [-1, 1]) {
    box(g, ex * 4.5, G + 2.2, ez * 3.82, 0.24, 4.4, 0.24, dark) // corner posts hide the joints
  }
  // ── plinth + threshold ──
  box(g, 0, 0.26, -3.7, 9.02, 0.52, 0.42, ashlar(9, 0.6))
  for (const sx of [-1, 1]) box(g, sx * 2.6, 0.26, 3.7, 3.7, 0.52, 0.42, ashlar(3.7, 0.6))
  for (const sx of [-1, 1]) box(g, sx * 4.3, 0.26, 0, 0.42, 0.52, 7.6, ashlar(7.6, 0.6))
  box(g, 0, 0.045, 3.7, 1.9, 0.09, 0.58, ashlar(1.9, 0.2)) // threshold slab
  // ── carved bands ──
  for (const sz of [-1, 1]) box(g, 0, G + 0.02, sz * 3.82, 9.3, 0.26, 0.32, carve) // jetty sill
  for (const sx of [-1, 1]) box(g, sx * 4.35, G + 0.02, 0, 0.4, 0.26, 7.9, carve)
  box(g, 0, 5.14, -3.925, 9.16, 0.18, 0.25, carve) // storey band (rear; the front one is the gallery floor)
  for (const sx of [-1, 1]) box(g, sx * 4.37, 5.14, 0, 0.34, 0.18, 7.8, carve)
  for (const sz of [-1, 1]) box(g, 0, TOP - 0.08, sz * 3.97, 9.24, 0.24, 0.3, carve) // cornice
  for (const sx of [-1, 1]) box(g, sx * 4.45, TOP - 0.08, 0, 0.34, 0.24, 7.9, carve)

  const zF = 3.92 // upper front face (jettied)
  // ── the FRONT GALLERY: bracketed floor, turned balusters, posts, slate pent ──
  box(g, 0, 5.14, zF + 0.42, 9.0, 0.14, 1.0, dark) // gallery floor slab
  for (const bx of [-4.0, -2.0, 0, 2.0, 4.0]) { // carved brackets under it
    box(g, bx, 4.86, zF + 0.2, 0.18, 0.42, 0.5, carve)
  }
  const galZ = zF + 0.86 // balustrade line
  for (let bx = -4.2; bx <= 4.2; bx += 0.42) cyl(g, bx, 5.52, galZ, 0.042, 0.055, 0.62, 6, tex('wood-dark', 1, 1)) // turned balusters
  box(g, 0, 5.9, galZ, 9.04, 0.09, 0.11, carve) // handrail
  for (const sx of [-1, 1]) { // end balustrades close the gallery flanks
    box(g, sx * 4.42, 5.62, zF + 0.44, 0.09, 0.86, 0.92, dark)
  }
  for (const px of [-4.15, -1.4, 1.4, 4.15]) box(g, px, 6.42, galZ, 0.13, 1.9, 0.13, dark) // posts to the pent
  const pent = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.09, 1.24), slate)
  pent.position.set(0, 7.44, zF + 0.5)
  pent.rotation.x = 0.32 // high edge against the wall (7.62), tucked under the gable bases (7.24 + proud front)
  g.add(pent)
  box(g, 0, 7.62, zF + 0.06, 9.1, 0.1, 0.13, dark) // pent ridge board against the wall

  // ── windows ──
  for (const sx of [-2.9, 2.9]) putWindow(g, sx, 1.95, D / 2 + SK, 0, 0.8, 0.95, true) // ground front, flowers
  for (const sx of [-2.9, 0, 2.9]) putWindow(g, sx, 4.05, zF + SK, 0, 0.85, 1.15) // storey1 front
  for (const sx of [-2.9, 0, 2.9]) putWindow(g, sx, 6.35, zF + SK, 0, 0.85, 1.15) // storey2 — opens onto the gallery
  const sideF = 4.51 // upper side face
  for (const sz of [-1.9, 1.9]) {
    putWindow(g, sideF + SK, 4.05, sz, Math.PI / 2)
    putWindow(g, sideF + SK, 6.25, sz, Math.PI / 2)
    putWindow(g, -sideF - SK, 4.05, sz, -Math.PI / 2)
    putWindow(g, -sideF - SK, 6.25, sz, -Math.PI / 2)
  }
  for (const sz of [-1.9, 1.9]) { // ground sides
    putWindow(g, W / 2 + SK, 1.95, sz, Math.PI / 2, 0.7, 0.9)
    putWindow(g, -W / 2 - SK, 1.95, sz, -Math.PI / 2, 0.7, 0.9)
  }
  for (const sx of [-2.4, 2.4]) { // rear, both storeys + ground
    putWindow(g, sx, 4.05, -3.92 - SK, Math.PI, 0.8, 1.1)
    putWindow(g, sx, 6.25, -3.92 - SK, Math.PI, 0.75, 1.05)
    putWindow(g, sx, 1.95, -D / 2 - SK, Math.PI, 0.7, 0.9)
  }
  // rose banners flanking the door on the ground piers — held PROUD of the
  // flowered ground window below (x matches exactly; sill proud to
  // D/2+0.242, so +0.05 buried the cloth in the frame/flowerbox)
  putBanner(g, 'banner-noble-e', -2.9, 2.72, D / 2 + 0.32, 0, 0.56)
  putBanner(g, 'banner-noble-e', 2.9, 2.72, D / 2 + 0.32, 0, 0.56)

  // ── door: jambs, carved head, openable leaves, paved apron ──
  for (const sx of [-1, 1]) box(g, sx * 0.86, 1.2, D / 2, 0.16, 2.4, 0.2, dark)
  box(g, 0, 2.45, D / 2, 1.94, 0.2, 0.2, carve)
  doubleDoor(g, 0, D / 2 - 0.15, 2 * doorHW, doorH, 3.64)
  flatPatch(g, 0, 0.042, 4.6, 3.0, 1.4, texFor('floor-paving', 3, 1.4, 1.5))

  // ── the TWIN ROOFS: two prisms ridge along z + four gable walls + valley ──
  const roofH = 2.9, half = 2.55
  for (const s of [-1, 1] as const) {
    const shp = new THREE.Shape()
    shp.moveTo(-half, 0); shp.lineTo(half, 0); shp.lineTo(0, roofH); shp.closePath()
    const geo = new THREE.ExtrudeGeometry(shp, { depth: 7.4, bevelEnabled: false })
    geo.translate(0, 0, -3.7)
    const roof = new THREE.Mesh(geo, slateM)
    roof.position.set(s * 2.2, TOP - 0.06, 0)
    g.add(roof)
    box(g, s * 2.2, TOP - 0.06 + roofH + 0.04, 0, 0.2, 0.14, 7.3, carve) // ridge crests
  }
  box(g, 0, TOP + 0.08, 0, 0.5, 0.18, 7.34, dark) // the valley board in the M dip
  const gShp = new THREE.Shape() // gable wall: WIDER than the roof prism behind it
  gShp.moveTo(-2.7, 0); gShp.lineTo(2.7, 0); gShp.lineTo(0, 3.05); gShp.closePath()
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const geo = new THREE.ExtrudeGeometry(gShp, { depth: 0.34, bevelEnabled: false })
    const wall = new THREE.Mesh(geo, plas)
    wall.position.set(sx * 2.2, TOP - 0.06, sz > 0 ? 3.62 : -3.96)
    g.add(wall)
    if (sz > 0) { // carved bargeboards + gilt finial on the SHOW gables only
      const bAng = Math.atan2(3.05, 2.7)
      for (const s2 of [-1, 1] as const) {
        const bb = new THREE.Mesh(new THREE.BoxGeometry(4.1, 0.16, 0.1), carve)
        bb.position.set(sx * 2.2 + s2 * 1.35, TOP - 0.06 + 1.52, 4.0)
        bb.rotation.z = -s2 * bAng
        g.add(bb)
      }
      sphere(g, sx * 2.2, TOP + 3.14, 3.85, 0.09, gold(), 6, 5)
      putWindow(g, sx * 2.2, TOP + 1.1, 3.96 + SK, 0, 0.5, 0.66) // attic gable window
    }
  }

  // ═══ INTERIOR — hall, east grand stair, galleried upper floor ═══
  flatPatch(g, 0, FLOOR, 0, 8.16, 6.96, texFor('parquet-noble', 8.16, 6.96, 1.6)) // parquet
  box(g, -0.76, F2 - 0.08, 0, 6.84, 0.16, 7.36, dark) // second-floor slab (east well open)
  box(g, 3.41, F2 - 0.08, -2.66, 1.44, 0.16, 1.6, dark) // stair-head landing
  flatPatch(g, -0.76, F2 + 0.007, 0, 6.7, 6.9, texFor('parquet-noble', 6.7, 6.9, 1.6))
  flatPatch(g, 3.39, F2 + 0.007, -2.64, 1.3, 1.44, texFor('parquet-noble', 1.3, 1.44, 1.6))
  for (const bz of [-2.3, 0, 2.3]) box(g, -0.76, F2 - 0.21, bz, 6.7, 0.12, 0.16, dark) // ceiling beams
  flatPatch(g, 0, CEIL, 0, 8.16, 6.96, texFor('plaster-noble-e', 8.16, 6.96, 3.2), false) // upper ceiling
  // wainscot + cap + plaster (front parted at the door)
  // corner ends overrun 0.12 into the perpendicular wall (anti-sliver rule)
  innerFace(g, 'z', -3.48, 1, -4.2, 4.2, FLOOR, F2 - 0.16, wain, plasIn, carve) // back
  // boundary is doorHW(0.75)+0.07=0.82 — 0.88 left an ~0.06 m gap of bare
  // plaster between the door's reveal lining and the wainscot
  innerFace(g, 'z', 3.48, -1, -4.2, -0.82, FLOOR, F2 - 0.16, wain, plasIn, carve) // front W
  innerFace(g, 'z', 3.48, -1, 0.82, 4.2, FLOOR, F2 - 0.16, wain, plasIn, carve) // front E
  innerFace(g, 'x', -4.08, 1, -3.6, 3.6, FLOOR, F2 - 0.16, wain, plasIn, carve) // west
  innerFace(g, 'x', 4.08, -1, -3.6, 3.6, FLOOR, F2 - 0.16, wain, plasIn, carve) // east
  box(g, 0, (doorH + 0.05 + F2 - 0.16) / 2, 3.45, 1.66, F2 - 0.21 - doorH, 0.07, plasIn) // over the door
  innerFace(g, 'z', -3.48, 1, -4.2, 4.2, F2, CEIL, wain, plasIn, dark, false)
  innerFace(g, 'z', 3.48, -1, -4.2, 4.2, F2, CEIL, wain, plasIn, dark, false)
  innerFace(g, 'x', -4.08, 1, -3.6, 3.6, F2, CEIL, wain, plasIn, dark, false)
  innerFace(g, 'x', 4.08, -1, -3.6, 3.6, F2, CEIL, wain, plasIn, dark, false)
  // grand stair up the east wall + gallery railing along the well
  grandStair(g, stX0, stX1, stZBot, stZTop, FLOOR, F2, -1, carve, 13)
  galleryRail(g, 'z', 2.64, stZTop, 3.48, F2, carve)
  // (no built-in fireplace/chimney — hearths, beds and lights are placeable props)
  flatPatch(g, -0.9, FLOOR + 0.012, -0.3, 3.3, 2.5, texFor('carpet-red', 3.3, 2.5, 1.4))
  flatPatch(g, -0.76, F2 + 0.019, 0.3, 3.3, 2.5, texFor('carpet-noble', 3.3, 2.5, 1.4))
  chandelier(g, -0.76, F2 - 0.16, 0, 1.0)
  chandelier(g, -0.76, CEIL, 0, 1.15)
  const poolG = lightPool(g, -0.76, 0.4, 2.3, 0xffc878, 0.2)
  poolG.position.y = 0.07
  const poolU = lightPool(g, -0.76, 0, 2.3, 0xffc878, 0.2)
  poolU.position.y = F2 + 0.03
  // every exterior window mirrored on the interior face
  for (const sx of [-2.9, 2.9]) putWindow(g, sx, 1.95, 3.46, Math.PI, 0.8, 0.95) // ground front
  for (const sx of [-2.9, 0, 2.9]) { putWindow(g, sx, 4.05, 3.46, Math.PI); putWindow(g, sx, 6.35, 3.46, Math.PI) } // upper front
  for (const sx of [-2.4, 2.4]) { putWindow(g, sx, 4.05, -3.46, 0, 0.8, 1.1); putWindow(g, sx, 6.25, -3.46, 0, 0.75, 1.05) } // upper rear
  for (const sx of [-2.4, 2.4]) putWindow(g, sx, 1.95, -3.46, 0, 0.7, 0.9) // ground rear
  for (const sz of [-1.9, 1.9]) {
    putWindow(g, -4.06, 1.95, sz, Math.PI / 2, 0.7, 0.9)
    putWindow(g, 4.06, 1.95, sz, -Math.PI / 2, 0.7, 0.9)
    putWindow(g, -4.06, 4.05, sz, Math.PI / 2)
    putWindow(g, 4.06, 4.05, sz, -Math.PI / 2)
    putWindow(g, -4.06, 6.25, sz, Math.PI / 2)
    putWindow(g, 4.06, 6.25, sz, -Math.PI / 2)
  }
  return g
}

/** The placement layout of Rich House E — same `EH` constants as the mesh. */
const richHouseEParts = (ox: number, oz: number, rot: number): { surfaces: WalkSurface[]; colliders: Aabb[]; door?: PropDoorSpec } => {
  const { F2, FLOOR, doorH, stX0, stX1, stZTop, stZBot } = EH
  const B = (x0: number, z0: number, x1: number, z1: number, y0?: number, y1?: number): Aabb => rBox(x0, z0, x1, z1, ox, oz, rot, y0, y1)
  const colliders: Aabb[] = [
    B(-4.52, -3.86, 4.52, -3.48), // back wall
    B(-4.5, -3.8, -4.08, 3.8), // west wall
    B(4.08, -3.8, 4.5, 3.8), // east wall
    B(-4.52, 3.48, -0.75, 3.86), // front pier W
    B(0.75, 3.48, 4.52, 3.86), // front pier E
    B(-0.75, 3.48, 0.75, 3.86, doorH, 7.3), // over-door header
    B(2.57, stZTop, 2.71, stZBot, 0, 4.4), // stair balustrade (seals the well)
    B(2.57, stZBot, 2.71, 3.48, F2, 4.4), // gallery rail over the stair approach
    B(2.71, stZTop, stX1, -0.7, 0, 1.4) // under-stair spandrel (top ≥0.4 m under the ramp at first contact)
  ]
  const local: WalkSurface[] = [
    { x0: -4.08, z0: -3.48, x1: 4.08, z1: 3.48, yAt0: FLOOR, yAt1: FLOOR, axis: 'x' }, // ground floor
    { x0: stX0, z0: stZTop, x1: stX1, z1: stZBot, yAt0: F2, yAt1: FLOOR, axis: 'z' }, // stair ramp
    { x0: -4.08, z0: -3.48, x1: 2.64, z1: 3.48, yAt0: F2, yAt1: F2, axis: 'x' }, // second floor
    { x0: 2.64, z0: -3.48, x1: stX1, z1: stZTop, yAt0: F2, yAt1: F2, axis: 'x' } // stair-head landing
  ]
  const [dx, dz] = rp2(0, 3.75, ox, oz, rot)
  return {
    colliders,
    surfaces: local.map((s) => rotSurface(s, ox, oz, rot)),
    door: {
      x: dx, z: dz,
      aabb: B(-0.82, 3.4, 0.82, 3.9, 0, doorH + 0.05),
      hinges: [{ name: 'leafL', openRot: 1.8 }, { name: 'leafR', openRot: -1.8 }],
      label: 'Rich House (Rose)', lockable: true
    }
  }
}

// ═══ 2e. RICH HOUSE F — patrician tower-house: stone crown, belvedere ═══
//
// The sixth design language: a Geschlechterturm — the tall square STONE tower a
// patrician family builds to look down on everyone else. Rusticated ashlar all
// the way up with full-height quoins and marble string courses, paired deep
// windows, then the crown: a machicolation corbel row, a CRENELLATED parapet,
// four corner bartizans with slate cones, and an open BELVEDERE pavilion on
// the flat deck instead of any roof mass. Hollow like the others: the same
// two-storey hall contract (west grand stair, galleried floor 2, openable
// doors). `richHouseFParts` reads `FH`. The crown lives entirely above head
// height, so it needs no colliders. NO built-in chimney/fireplace/beds.
const FH = {
  W: 7.0, D: 7.0, G: 2.9, TOP: 7.9, // exterior; ground band top; wall top
  F2: 3.3, CEIL: 6.86, FLOOR: 0.05, // storey heights
  doorHW: 0.7, doorH: 2.3, // door opening (centre front)
  stX0: -3.16, stX1: -1.86, stZTop: -2.1, stZBot: 1.7 // staircase run (west wall)
} as const

const buildRichHouseF = (): THREE.Group => {
  const g = grp()
  const { W, D, G, TOP, F2, CEIL, FLOOR, doorHW, doorH, stX0, stX1, stZTop, stZBot } = FH
  const ashlar = (w: number, h: number): THREE.Material => texFor('stone-ashlar', w, h, 2.4)
  const plasIn = texFor('plaster-noble', 6, 3.4, 3.2) // interiors stay the noble cream
  const carve = tex('timber-carved', 7, 1)
  const slate = texFor('roof-slate', 4, 3, 2.6)
  const dark = tex('wood-dark', 1, 1)
  const marble = tex('marble-white', 2, 1)
  const wain = texFor('wainscot-noble', 6, 1.16, 1.16)

  // ── the STONE SHAFT — full-height hollow walls (no jetty: a tower is sheer) ──
  box(g, 0, TOP / 2, -3.34, 7.04, TOP, 0.32, ashlar(7, 7.9)) // back
  box(g, -3.34, TOP / 2, 0, 0.32, TOP, 6.96, ashlar(7, 7.9)) // west
  box(g, 3.34, TOP / 2, 0, 0.32, TOP, 6.96, ashlar(7, 7.9)) // east
  box(g, -2.075, TOP / 2, 3.34, 2.85, TOP, 0.32, ashlar(2.9, 7.9)) // front pier W
  box(g, 2.075, TOP / 2, 3.34, 2.85, TOP, 0.32, ashlar(2.9, 7.9)) // front pier E
  box(g, 0, (doorH + TOP) / 2, 3.34, 2 * doorHW, TOP - doorH, 0.32, ashlar(1.4, 5.6)) // over the door
  for (const ex of [-1, 1]) for (const ez of [-1, 1]) { // full-height corner quoins
    box(g, ex * 3.44, TOP / 2, ez * 3.44, 0.36, TOP, 0.36, ashlar(0.7, 7.9))
  }
  // plinth + marble string courses at each storey line
  box(g, 0, 0.3, -3.42, 7.24, 0.6, 0.42, ashlar(7.2, 0.7))
  for (const sx of [-1, 1]) box(g, sx * 2.19, 0.3, 3.42, 2.7, 0.6, 0.42, ashlar(2.7, 0.7))
  for (const sx of [-1, 1]) box(g, sx * 3.42, 0.3, 0, 0.42, 0.6, 7.1, ashlar(7.1, 0.7))
  for (const sy of [G + 0.05, 5.3]) {
    for (const sz of [-1, 1]) box(g, 0, sy, sz * 3.46, 7.3, 0.16, 0.26, marble)
    for (const sx of [-1, 1]) box(g, sx * 3.46, sy, 0, 0.26, 0.16, 7.1, marble)
  }
  box(g, 0, 0.045, 3.42, 1.8, 0.09, 0.58, ashlar(1.8, 0.2)) // threshold slab

  // ── the PORTAL: stone jambs, carved head, gilt griffin boss, openable doors ──
  for (const sx of [-1, 1]) box(g, sx * 0.82, 1.2, 3.46, 0.24, 2.4, 0.22, marble) // jambs
  box(g, 0, 2.48, 3.46, 1.9, 0.24, 0.24, carve) // carved head
  sphere(g, 0, 2.86, 3.5, 0.1, gold(), 8, 6) // gilt boss over the door
  doubleDoor(g, 0, 3.19, 2 * doorHW, doorH, 3.34)
  flatPatch(g, 0, 0.042, 4.35, 2.6, 1.3, texFor('floor-paving', 2.6, 1.3, 1.5)) // paved apron

  // ── windows: PAIRED deep lights under a marble relieving band ──
  const pair = (x: number, y: number, z: number, ry: number): void => {
    const off = 0.36
    const c = Math.cos(ry), s = Math.sin(ry)
    putWindow(g, x + c * off, y, z - s * off, ry, 0.45, 1.05)
    putWindow(g, x - c * off, y, z + s * off, ry, 0.45, 1.05)
    // the relieving band above the pair (proud, back sunk)
    const b = new THREE.Mesh(new THREE.BoxGeometry(1.34, 0.14, 0.08), marble)
    b.position.set(x - s * 0.02, y + 0.78, z - c * 0.02)
    b.rotation.y = ry
    g.add(b)
  }
  for (const sx of [-1.7, 1.7]) { pair(sx, 4.35, D / 2 + SK, 0); pair(sx, 6.55, D / 2 + SK, 0) } // front, two storeys
  for (const sz of [-1.7, 1.7]) {
    pair(W / 2 + SK, 4.35, sz, Math.PI / 2); pair(W / 2 + SK, 6.55, sz, Math.PI / 2)
    pair(-W / 2 - SK, 4.35, sz, -Math.PI / 2); pair(-W / 2 - SK, 6.55, sz, -Math.PI / 2)
  }
  for (const sx of [-1.7, 1.7]) { pair(sx, 4.35, -D / 2 - SK, Math.PI); pair(sx, 6.55, -D / 2 - SK, Math.PI) } // rear
  for (const sx of [-1.9, 1.9]) putWindow(g, sx, 1.9, D / 2 + SK, 0, 0.6, 0.85) // ground singles
  for (const sz of [-1.9, 1.9]) {
    putWindow(g, W / 2 + SK, 1.9, sz, Math.PI / 2, 0.6, 0.85)
    putWindow(g, -W / 2 - SK, 1.9, sz, -Math.PI / 2, 0.6, 0.85)
  }
  for (const sx of [-1.9, 1.9]) putWindow(g, sx, 1.9, -D / 2 - SK, Math.PI, 0.6, 0.85)
  // the griffin banner, centred between the storey-2 window pairs
  putBanner(g, 'banner-noble-f', 0, 6.9, D / 2 + 0.05, 0, 0.6)

  // ── the CROWN: machicolation corbels, crenellated parapet, bartizans, deck ──
  const stone = tex('wall-stone', 4, 1)
  for (const [ax, sgn] of [['z', 1], ['z', -1]] as const) { // corbel rows, front/back
    for (let x = -3.1; x <= 3.1; x += 0.62) box(g, x, TOP + 0.14, sgn * 3.38, 0.3, 0.3, 0.34, stone)
    void ax
  }
  for (const sgn of [1, -1]) { // corbel rows, sides
    for (let z = -3.1; z <= 3.1; z += 0.62) box(g, sgn * 3.38, TOP + 0.14, z, 0.34, 0.3, 0.3, stone)
  }
  for (const sz of [-1, 1]) box(g, 0, TOP + 0.44, sz * 3.44, 7.28, 0.32, 0.3, ashlar(7.3, 0.4)) // parapet base band
  for (const sx of [-1, 1]) box(g, sx * 3.44, TOP + 0.44, 0, 0.3, 0.32, 7.0, ashlar(7, 0.4))
  merlonRow(g, ashlar(0.6, 0.8), -3.1, 3.44, 3.1, 3.44, TOP + 0.6) // crenels, all four edges
  merlonRow(g, ashlar(0.6, 0.8), -3.1, -3.44, 3.1, -3.44, TOP + 0.6)
  merlonRow(g, ashlar(0.6, 0.8), -3.44, -3.1, -3.44, 3.1, TOP + 0.6)
  merlonRow(g, ashlar(0.6, 0.8), 3.44, -3.1, 3.44, 3.1, TOP + 0.6)
  box(g, 0, TOP - 0.04, 0, 6.9, 0.18, 6.9, ashlar(6.9, 6.9)) // the stone deck slab
  // real bartizan drum radius ~0.34-0.42m — use the true circumference for
  // texFor tiling so these turrets don't show oversized stone vs. flat walls
  const bartR = 0.4, bartCirc = 2 * Math.PI * bartR
  for (const ex of [-1, 1]) for (const ez of [-1, 1]) { // corner BARTIZANS
    const bx = ex * 3.3, bz = ez * 3.3
    cyl(g, bx, TOP - 0.1, bz, 0.34, 0.22, 0.5, 8, stone) // corbelled foot
    cyl(g, bx, TOP + 0.62, bz, 0.42, 0.36, 1.0, 8, ashlar(bartCirc, 1))
    cone(g, bx, TOP + 1.54, bz, 0.5, 0.85, 8, slate) // slate cone
    sphere(g, bx, TOP + 2.02, bz, 0.06, gold(), 6, 5)
  }
  // the BELVEDERE: four posts and a pyramidal slate cap, open to the wind
  for (const ex of [-1, 1]) for (const ez of [-1, 1]) {
    box(g, ex * 1.2, TOP + 0.75, ez * 1.2, 0.14, 1.7, 0.14, dark)
  }
  for (const sz of [-1, 1]) box(g, 0, TOP + 1.52, sz * 1.2, 2.6, 0.12, 0.12, carve) // head beams
  for (const sx of [-1, 1]) box(g, sx * 1.2, TOP + 1.52, 0, 0.12, 0.12, 2.6, carve)
  hipRoof(g, 0, TOP + 1.6, 0, 3.3, 3.3, 1.25, slate)
  sphere(g, 0, TOP + 2.95, 0, 0.1, gold(), 8, 6)
  cyl(g, 0, TOP + 3.35, 0, 0.022, 0.022, 0.8, 6, tex('iron-forge', 1, 2))
  plane(g, 0.4, TOP + 3.55, 0, 0.75, 0.4, cut('pennant-castle')) // pennon over the deck

  // ═══ INTERIOR — the same two-storey hall contract, west grand stair ═══
  flatPatch(g, 0, FLOOR, 0, 6.28, 6.28, texFor('parquet-noble', 6.28, 6.28, 1.6)) // parquet
  box(g, 0.66, F2 - 0.08, 0, 5.02, 0.16, 6.68, dark) // second-floor slab (west well open)
  box(g, -2.51, F2 - 0.08, -2.66, 1.4, 0.16, 1.16, dark) // stair-head landing
  flatPatch(g, 0.66, F2 + 0.007, 0, 4.9, 6.28, texFor('parquet-noble', 4.9, 6.28, 1.6))
  flatPatch(g, -2.49, F2 + 0.007, -2.64, 1.26, 1.04, texFor('parquet-noble', 1.3, 1.05, 1.6))
  for (const bz of [-2.1, 0, 2.1]) box(g, 0.66, F2 - 0.21, bz, 4.9, 0.12, 0.16, dark) // ceiling beams
  flatPatch(g, 0, CEIL, 0, 6.28, 6.28, texFor('plaster-noble', 6.28, 6.28, 3.2), false) // upper ceiling
  // wainscot + cap + plaster (front parted at the door)
  // corner ends overrun 0.12 into the perpendicular wall (anti-sliver rule)
  innerFace(g, 'z', -3.18, 1, -3.3, 3.3, FLOOR, F2 - 0.16, wain, plasIn, carve) // back
  // boundary is doorHW(0.7)+0.07=0.77 — 0.88 left an ~0.11 m gap of bare
  // plaster between the door's reveal lining and the wainscot
  innerFace(g, 'z', 3.18, -1, -3.3, -0.77, FLOOR, F2 - 0.16, wain, plasIn, carve) // front W
  innerFace(g, 'z', 3.18, -1, 0.77, 3.3, FLOOR, F2 - 0.16, wain, plasIn, carve) // front E
  innerFace(g, 'x', -3.18, 1, -3.3, 3.3, FLOOR, F2 - 0.16, wain, plasIn, carve) // west
  innerFace(g, 'x', 3.18, -1, -3.3, 3.3, FLOOR, F2 - 0.16, wain, plasIn, carve) // east
  box(g, 0, (doorH + 0.05 + F2 - 0.16) / 2, 3.15, 1.56, F2 - 0.21 - doorH, 0.07, plasIn) // over the door
  innerFace(g, 'z', -3.18, 1, -3.3, 3.3, F2, CEIL, wain, plasIn, dark, false)
  innerFace(g, 'z', 3.18, -1, -3.3, 3.3, F2, CEIL, wain, plasIn, dark, false)
  innerFace(g, 'x', -3.18, 1, -3.3, 3.3, F2, CEIL, wain, plasIn, dark, false)
  innerFace(g, 'x', 3.18, -1, -3.3, 3.3, F2, CEIL, wain, plasIn, dark, false)
  // grand stair up the west wall + gallery railing along the well
  grandStair(g, stX0, stX1, stZBot, stZTop, FLOOR, F2, 1, carve, 13)
  galleryRail(g, 'z', -1.72, stZTop, 3.18, F2, carve)
  // (no built-in fireplace/chimney — hearths, beds and lights are placeable props)
  flatPatch(g, 0.66, FLOOR + 0.012, 0.4, 2.8, 2.2, texFor('carpet-noble', 2.8, 2.2, 1.4))
  flatPatch(g, 0.66, F2 + 0.019, -0.3, 2.8, 2.2, texFor('carpet-red', 2.8, 2.2, 1.4))
  chandelier(g, 0.66, F2 - 0.16, 0, 0.95)
  chandelier(g, 0.66, CEIL, 0, 1.05)
  const poolG = lightPool(g, 0.6, 0.3, 2.0, 0xffc878, 0.2)
  poolG.position.y = 0.07
  const poolU = lightPool(g, 0.66, 0.2, 2.0, 0xffc878, 0.2)
  poolU.position.y = F2 + 0.03
  // every exterior window mirrored on the interior face
  const pairIn = (x: number, y: number, z: number, ry: number): void => {
    const off = 0.36
    const c = Math.cos(ry), s = Math.sin(ry)
    putWindow(g, x + c * off, y, z - s * off, ry, 0.45, 1.05)
    putWindow(g, x - c * off, y, z + s * off, ry, 0.45, 1.05)
  }
  for (const sx of [-1.7, 1.7]) { pairIn(sx, 4.35, 3.16, Math.PI); pairIn(sx, 6.55, 3.16, Math.PI) } // front
  for (const sx of [-1.7, 1.7]) { pairIn(sx, 4.35, -3.16, 0); pairIn(sx, 6.55, -3.16, 0) } // rear
  for (const sz of [-1.7, 1.7]) {
    pairIn(-3.16, 4.35, sz, Math.PI / 2); pairIn(-3.16, 6.55, sz, Math.PI / 2)
    pairIn(3.16, 4.35, sz, -Math.PI / 2); pairIn(3.16, 6.55, sz, -Math.PI / 2)
  }
  for (const sx of [-1.9, 1.9]) putWindow(g, sx, 1.9, 3.16, Math.PI, 0.6, 0.85) // ground front
  for (const sx of [-1.9, 1.9]) putWindow(g, sx, 1.9, -3.16, 0, 0.6, 0.85) // ground rear
  for (const sz of [-1.9, 1.9]) {
    putWindow(g, -3.16, 1.9, sz, Math.PI / 2, 0.6, 0.85)
    putWindow(g, 3.16, 1.9, sz, -Math.PI / 2, 0.6, 0.85)
  }
  return g
}

/** The placement layout of Rich House F — same `FH` constants as the mesh. */
const richHouseFParts = (ox: number, oz: number, rot: number): { surfaces: WalkSurface[]; colliders: Aabb[]; door?: PropDoorSpec } => {
  const { F2, FLOOR, doorH, stX0, stX1, stZTop, stZBot } = FH
  const B = (x0: number, z0: number, x1: number, z1: number, y0?: number, y1?: number): Aabb => rBox(x0, z0, x1, z1, ox, oz, rot, y0, y1)
  const colliders: Aabb[] = [
    B(-3.62, -3.62, 3.62, -3.18), // back wall (quoins included)
    B(-3.62, -3.5, -3.18, 3.5), // west wall
    B(3.18, -3.5, 3.62, 3.5), // east wall
    B(-3.62, 3.18, -0.7, 3.62), // front pier W
    B(0.7, 3.18, 3.62, 3.62), // front pier E
    B(-0.7, 3.18, 0.7, 3.62, doorH, 7.9), // over-door header
    B(-1.93, stZTop, -1.79, stZBot, 0, 4.4), // stair balustrade (seals the well)
    B(-1.93, stZBot, -1.79, 3.18, F2, 4.4), // gallery rail over the stair approach
    B(stX0, stZTop, -1.79, -0.9, 0, 1.4) // under-stair spandrel (top ≥0.4 m under the ramp at first contact)
  ]
  const local: WalkSurface[] = [
    { x0: -3.18, z0: -3.18, x1: 3.18, z1: 3.18, yAt0: FLOOR, yAt1: FLOOR, axis: 'x' }, // ground floor
    { x0: stX0, z0: stZTop, x1: stX1, z1: stZBot, yAt0: F2, yAt1: FLOOR, axis: 'z' }, // stair ramp
    { x0: stX1, z0: -3.18, x1: 3.18, z1: 3.18, yAt0: F2, yAt1: F2, axis: 'x' }, // second floor
    { x0: stX0, z0: -3.18, x1: stX1, z1: stZTop, yAt0: F2, yAt1: F2, axis: 'x' } // stair-head landing
  ]
  const [dx, dz] = rp2(0, 3.75, ox, oz, rot)
  return {
    colliders,
    surfaces: local.map((s) => rotSurface(s, ox, oz, rot)),
    door: {
      x: dx, z: dz,
      aabb: B(-0.77, 3.1, 0.77, 3.6, 0, doorH + 0.05),
      hinges: [{ name: 'leafL', openRot: 1.8 }, { name: 'leafR', openRot: -1.8 }],
      label: 'Rich House (Griffin)', lockable: true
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

// ═══ 4b. WOODEN ROW HOUSE — bailey worker housing (lean-to against a wall) ═══
//
// European-castle fashion: timber lean-to houses line the INSIDE of the curtain
// wall. Tall rear wall (stands flush against masonry), mono-pitch shingle roof
// falling toward the front, plank walls in a dark timber frame, shuttered
// windows and a stout plank door. Solid decor (PROP_COLLIDERS blocks it);
// place/remove freely with the LevelEditor.
const buildWoodenRowHouse = (): THREE.Group => {
  const g = grp()
  const W = 5.2, D = 3.6 // footprint
  const HB = 4.2, HF = 3.0 // rear / front wall heights (mono-pitch)
  const plank = (w: number, h: number): THREE.Material => texFor('wood-plank', w, h, 1.1)
  const darkW = tex('wood-dark', 1, 1)
  const shingle = texFor('roof-shingle', 5.6, 4.2, 1.4)
  // dressed stone footing keeps the timber off the mud
  box(g, 0, 0.19, 0, W + 0.16, 0.38, D + 0.16, texFor('wall-stone', 5.4, 0.4, 1.6))
  // walls — rear tall, front low, wedge-topped sides (two stacked boxes)
  box(g, 0, 0.38 + HB / 2 - 0.19, -D / 2 + 0.11, W, HB - 0.38 + 0.19, 0.22, plank(5.2, 4.2)) // rear
  box(g, -1.7, 0.38 + (HF - 0.38) / 2, D / 2 - 0.11, 1.8, HF - 0.38, 0.22, plank(1.8, 3)) // front, west of the door
  box(g, 1.55, 0.38 + (HF - 0.38) / 2, D / 2 - 0.11, 2.1, HF - 0.38, 0.22, plank(2.1, 3)) // front, east of the door
  box(g, -0.35, (2.24 + HF) / 2, D / 2 - 0.11, 1.0, HF - 2.24, 0.2, plank(1, 0.8)) // over the door
  for (const s of [-1, 1]) {
    box(g, s * (W / 2 - 0.11), 0.38 + (HF - 0.38) / 2, 0.03, 0.22, HF - 0.38, D - 0.28, plank(3.6, 3)) // side, low part
    const wedge = new THREE.Mesh(new THREE.BoxGeometry(0.2, HB - HF, D - 0.34), plank(3.6, 1.2))
    // the side wedge under the sloped roof — a sheared box reads as the gable
    wedge.position.set(s * (W / 2 - 0.11), HF + (HB - HF) / 2 - 0.62, -0.65)
    g.add(wedge)
  }
  // dark timber frame: corner posts, wall plate, mid rails
  for (const ex of [-1, 1]) for (const ez of [-1, 1]) box(g, ex * (W / 2 - 0.02), 1.9, ez * (D / 2 - 0.02), 0.2, 3.6, 0.2, darkW)
  for (const s of [-1, 1]) box(g, 0, s > 0 ? HF - 0.08 : 1.55, D / 2 + 0.02, W + 0.08, 0.14, 0.1, darkW) // front rails
  box(g, 0, HB - 0.1, -D / 2 - 0.04, W + 0.08, 0.16, 0.12, darkW) // rear wall plate
  // stout plank DOOR with iron straps + a step
  box(g, -0.35, 1.17, D / 2 + 0.005, 0.94, 2.1, 0.09, tex('door-castle', 1, 1))
  sphere(g, -0.02, 1.05, D / 2 + 0.08, 0.045, flat(0x2a2622), 6, 5) // iron knob
  box(g, -0.35, 0.05, D / 2 + 0.28, 1.2, 0.1, 0.5, texFor('wall-stone', 1.2, 0.5, 1.6)) // threshold step
  // shuttered windows (leaded pane + plank shutters + flower box)
  for (const [wx, flowers] of [[-1.7, true], [1.6, false]] as const) {
    plane(g, wx, 1.95, D / 2 + 0.012, 0.62, 0.66, texD('glass-leaded', 1, 1))
    box(g, wx, 2.31, D / 2 + 0.03, 0.74, 0.1, 0.08, darkW) // header
    box(g, wx, 1.59, D / 2 + 0.03, 0.74, 0.1, 0.08, darkW) // sill
    for (const s of [-1, 1]) {
      box(g, wx + s * 0.55, 1.95, D / 2 + 0.02, 0.36, 0.7, 0.05, plank(0.4, 0.7)) // open shutters
      box(g, wx + s * 0.37, 1.95, D / 2 + 0.035, 0.05, 0.66, 0.06, darkW)
    }
    if (flowers) {
      box(g, wx, 1.44, D / 2 + 0.12, 0.66, 0.14, 0.16, tex('timber-carved', 2, 1))
      for (let i = 0; i < 3; i++) {
        sphere(g, wx - 0.2 + i * 0.2, 1.55, D / 2 + 0.14, 0.06, flat(0x4e7a34), 6, 5)
        sphere(g, wx - 0.2 + i * 0.2, 1.61, D / 2 + 0.15, 0.03, flat(i % 2 ? 0xc03a4a : 0xd8b03c), 5, 4)
      }
    }
  }
  // mono-pitch SHINGLE roof, sloping rear→front with real overhang
  const pitch = Math.atan2(HB - HF, D + 0.7)
  const slab = new THREE.Mesh(new THREE.BoxGeometry(W + 0.7, 0.12, Math.hypot(D + 0.7, HB - HF) + 0.1), shingle)
  slab.position.set(0, (HB + HF) / 2 + 0.09, 0.03)
  slab.rotation.x = pitch
  g.add(slab)
  box(g, 0, HF + 0.1, D / 2 + 0.3, W + 0.74, 0.14, 0.12, darkW) // eave fascia
  box(g, 0, HB + 0.16, -D / 2 - 0.12, W + 0.74, 0.14, 0.12, darkW) // rear ridge board
  // lived-in dressing: firewood stack + water barrel + bench by the door
  for (let r = 0; r < 3; r++) for (let i = 0; i < 5; i++) {
    const log = cyl(g, W / 2 - 0.35, 0.5 + r * 0.17, 1.0 - i * 0.19 + (r % 2) * 0.09, 0.085, 0.085, 0.62, 7, tex('wood-dark', 1, 1))
    log.rotation.z = Math.PI / 2
  }
  cyl(g, -W / 2 + 0.42, 0.42, 1.25, 0.3, 0.34, 0.84, 10, texFor('wood-plank', 1.9, 0.9, 1.1)) // barrel
  cyl(g, -W / 2 + 0.42, 0.85, 1.25, 0.28, 0.28, 0.03, 10, texD('water', 1, 1))
  box(g, 1.05, 0.46, D / 2 + 0.42, 1.1, 0.08, 0.34, plank(1.1, 0.4)) // bench seat
  for (const s of [-1, 1]) box(g, 1.05 + s * 0.44, 0.22, D / 2 + 0.42, 0.1, 0.44, 0.3, darkW)
  return g
}

// ═══ 5. CASTLE — curtain wall, corner towers, gatehouse, keep. The crown jewel. ═══
//
// Shared layout constants — the mesh, the colliders, the walk surfaces and the
// gate wiring ALL read these, so the walls you see are the walls that block.
// The keep is a REAL royal residence now: throne hall on the ground floor, a
// grand switchback staircase in its east stair hall, and the king's family
// quarters on floors 2 and 3. The curtain leaves wide strips along its inner
// faces for wooden worker housing (European bailey fashion).
const CK = {
  HW: 19.5, HD: 16.5, // curtain half-extents
  KW: 24, KD: 21, KH: 13, KZ: -2, KT: 0.9, // keep: outer size, height, centre z, wall
  F2: 4.6, F3: 9.0, TOPC: 12.4, // interior storey floor heights + top ceiling
  KDW: 2.4, KDH: 3.8, // keep doorway
  // stair hall (east strip of the keep interior): two lanes + spine + landing
  SX0: 7.8, SW0: 9.35, SE0: 9.55, SX1: 11.1, // west lane 7.8..9.35, spine, east lane 9.55..11.1
  SZ0: -4.6, SZ1: 2.0, // the flight run (z extents)
  LZ0: -6.6, LZ1: -4.6, // the switchback landing
  LAND1: 2.3, LAND2: 6.8 // landing heights (storey 1 / storey 2)
} as const

/** Keep-interior NOBLE TORCH spots (local x, z, floor height). The torches are
 *  NOT baked into the keep mesh (and carry no entry in the castle collider
 *  table) any more: worldFurnishings.ts runs this list through the castle's
 *  world placement (`castleTorchSpots`) and seeds one MOVABLE `nobleTorch`
 *  level-editor placement per entry — each placement gets its own collider from
 *  the editor's PROP_COLLIDERS table. None under low ceilings: the flame tops
 *  out ~2.3 m above its base. */
export const KEEP_TORCHES: Array<[number, number, number]> = [
  [-3.0, -10.75, 0.44], [3.0, -10.75, 0.44], // on the dais, flanking the throne
  [-3.9, -9.35, 0], [3.9, -9.35, 0], // at the dais-step ends
  [-10.3, -6.5, 0], [-10.3, -1.5, 0], [-10.3, 3.5, 0], // west aisle wall
  [7.0, -6.5, 0], [7.0, -1.5, 0], [7.0, 5.6, 0], // east aisle (clear of the side exit)
  [-2.6, 6.7, 0], [2.6, 6.7, 0], // flanking the doors inside
  [10.55, 6.9, 0], // stair-hall entry corner
  [10.55, -6.05, 2.3], // switchback landing 1 (headroom to floor 3 is clear)
  [10.5, 6.9, 4.6], // floor-2 stair arrival
  [-5.5, -10.9, 4.6], [5.5, -10.9, 4.6], [-5.5, 6.85, 4.6], [5.5, 6.85, 4.6], // floor-2 quarters
  [-5.5, -10.9, 9.0], [5.5, -10.9, 9.0], [-5.5, 6.85, 9.0], [5.5, 6.85, 9.0] // floor-3 quarters
]

const buildCastle = (): THREE.Group => {
  const g = grp()
  const { HW, HD } = CK // curtain half-extents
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
  mkWall(-11.35, HD, 16.3, wallT) // front west
  mkWall(11.35, HD, 16.3, wallT) // front east
  mkWall(0, -HD, 2 * HW - 3, wallT) // back
  mkWall(-HW, 0, wallT, 2 * HD - 3) // west
  mkWall(HW, 0, wallT, 2 * HD - 3) // east
  merlonRow(g, merl, -19.1, HD, -3.6, HD, WH + 0.52)
  merlonRow(g, merl, 3.6, HD, 19.1, HD, WH + 0.52)
  merlonRow(g, merl, -18.7, -HD, 18.7, -HD, WH + 0.52)
  merlonRow(g, merl, -HW, -14.7, -HW, 14.7, WH + 0.52)
  merlonRow(g, merl, HW, -14.7, HW, 14.7, WH + 0.52)
  // buttresses + arrow slits along the exterior faces
  // dressed-ashlar buttresses — deliberately a DIFFERENT masonry than the rubble
  // curtain, so the piers read as structure instead of melting into the wall
  for (const bx of [-15.6, -11.2, -6.8, 6.8, 11.2, 15.6]) {
    box(g, bx, 2.4, HD + wallT / 2 + 0.28, 0.72, 4.8, 0.6, ash(0.7, 4.8))
    const cap = cone(g, bx, 5.05, HD + wallT / 2 + 0.28, 0.5, 0.5, 4, ash(0.6, 0.6)); cap.rotation.y = Math.PI / 4
    arrowSlit(g, bx + 1.8, 4.5, HD + wallT / 2 + SK, 0)
  }
  for (const bz of [-12.5, -7.5, -2.5, 2.5, 7.5, 12.5]) for (const sx of [-1, 1]) {
    box(g, sx * (HW + wallT / 2 + 0.28), 2.4, bz, 0.6, 4.8, 0.72, ash(0.7, 4.8))
    const cap = cone(g, sx * (HW + wallT / 2 + 0.28), 5.05, bz, 0.5, 0.5, 4, ash(0.6, 0.6)); cap.rotation.y = Math.PI / 4
    arrowSlit(g, sx * (HW + wallT / 2 + SK), 4.5, bz + 1.6, sx > 0 ? Math.PI / 2 : -Math.PI / 2)
  }
  for (const bx of [-14, -9, -4, 4, 9, 14]) arrowSlit(g, bx, 4.5, -HD - wallT / 2 - SK, Math.PI)

  // ── corner towers with conical roofs + pennants ──
  // real drum radius ~2.3-2.5m (see the cyl() calls below) — use the true
  // circumference for texFor tiling so the round tower's stone blocks read at
  // the SAME size as the flat curtain wall right next to it (was hardcoded 8/9)
  const towerR = 2.4
  const towerCirc = 2 * Math.PI * towerR
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const tx = sx * HW, tz = sz * HD
    cyl(g, tx, 0.7, tz, 2.5, 2.85, 1.4, 12, ash(towerCirc, 1.4)) // battered foot
    cyl(g, tx, 4.8, tz, 2.3, 2.5, 8.4, 12, stone(towerCirc, 8.6))
    cyl(g, tx, 3.24, tz, 2.44, 2.44, 0.18, 12, ash(towerCirc, 0.3)) // string ring
    cyl(g, tx, 6.44, tz, 2.44, 2.44, 0.18, 12, ash(towerCirc, 0.3))
    cyl(g, tx, 9.28, tz, 2.62, 2.36, 0.62, 12, stone(towerCirc, 0.7)) // corbelled crown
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

  // ── KEEP — the royal residence, a REAL three-storey building: the THRONE
  //    HALL fills the ground floor, an east STAIR HALL carries a grand marble
  //    switchback stair to the king's family quarters on floors 2 and 3
  //    (dressed but unfurnished — the LevelEditor furnishes them). Every
  //    number comes from `CK`, which the colliders/walk-surfaces read too. ──
  const { KW, KD, KH, KZ, KT, F2: KF2, F3: KF3, TOPC, KDW, KDH, SX0, SW0, SE0, SX1, SZ0, SZ1, LZ0, LZ1, LAND1, LAND2 } = CK
  const KFZ = KZ + KD / 2, KBZ = KZ - KD / 2 // front / back wall planes (8.5 / −12.5)
  const IX = KW / 2 - KT // 11.1 — interior half-width
  const IZ0 = KBZ + KT, IZ1 = KFZ - KT // interior z −11.6 .. 7.6
  const carveC = tex('timber-carved', 8, 1)
  const darkC = tex('wood-dark', 1, 1)
  // battered plinth — a perimeter RING (the hall floor lives inside), parting
  // at the doorway. Side runs sit 2 cm lower + inset so no face lands on the
  // front/back runs' planes; inner faces hide inside the wall thickness.
  for (const s of [-1, 1]) box(g, s * 6.825, 0.6, KFZ - 0.175, 10.95, 1.2, 0.95, ash(11, 1.2)) // front cheeks (doorway gap x ±1.35)
  box(g, 0, 0.6, KBZ + 0.175, KW + 0.6, 1.2, 0.95, ash(24.6, 1.2)) // back run
  for (const s of [-1, 1]) box(g, s * (KW / 2 - 0.2), 0.59, KZ, 0.96, 1.18, KD + 0.5, ash(1, 1.2)) // side runs
  // full-height HOLLOW walls (dark castle stone), front parted at the doorway
  box(g, 0, KH / 2, KBZ + KT / 2, KW, KH, KT, stoneD(24, 13)) // back wall
  for (const s of [-1, 1]) box(g, s * (KW / 2 - KT / 2), KH / 2, KZ, KT, KH, KD - 0.06, stoneD(21, 13)) // side walls (ends off the front/back planes)
  for (const s of [-1, 1]) box(g, s * 6.6, KH / 2, KFZ - KT / 2, 10.8, KH, KT, stoneD(11, 13)) // front wall, parted at the doorway
  box(g, 0, (KDH + KH) / 2, KFZ - 0.35, KDW + 0.4, KH - KDH, KT - 0.08, stoneD(2.8, 9)) // masonry above the door (faces sunk off the wall planes)
  // door joinery, proud of the exterior face
  for (const s of [-1, 1]) box(g, s * 1.32, 1.88, KFZ + 0.02, 0.3, 3.86, 0.36, ash(0.3, 3.9)) // dressed jambs (inner faces off the doorway plane)
  box(g, 0, KDH + 0.22, KFZ + 0.02, 3.4, 0.34, 0.36, ash(3.4, 0.4)) // lintel
  box(g, 0, KDH + 0.48, KFZ + 0.02, 3.7, 0.2, 0.3, ash(3.7, 0.2)) // cornice drip (faces off the lintel's)
  // door sill spans the WALL thickness so no lawn strip shows through the
  // doorway between the hall floor and the outer step
  box(g, 0, 0.06, KFZ - 0.05, 3.0, 0.12, 2.2, ash(3, 0.3)) // threshold sill
  box(g, 0, 0.045, KFZ + 1.1, 3.6, 0.09, 1.1, ash(3.6, 0.2)) // lower step
  // the working double doors (named pivots — castleGates wires them openable)
  for (const s of [-1, 1]) {
    const pivot = new THREE.Group()
    pivot.name = s < 0 ? 'castleKeepL' : 'castleKeepR'
    pivot.position.set(s * 1.18, 0, KFZ - KT / 2)
    box(pivot, -s * 0.585, 1.9, 0, 1.17, 3.68, 0.1, doorHalf(s > 0))
    sphere(pivot, -s * 1.06, 1.7, 0.08, 0.05, gold(), 6, 5) // ring pull
    g.add(pivot)
  }

  // ── THRONE HALL interior — long axial hall: marble floor, columned side
  //    aisles, a crimson runner to the raised dais and the hyper-fancy throne.
  //    The east aisle is walled off as the STAIR HALL (side exit by the dais
  //    end of the hall). ──
  const marble = (w: number, h: number): THREE.Material => texFor('marble-white', w, h, 1.6)
  const hallFloor = new THREE.Mesh(new THREE.PlaneGeometry(2 * IX, KD - 2 * KT), texFor('marble-white', 22.2, 19.2, 1.3))
  hallFloor.rotation.x = -Math.PI / 2
  hallFloor.position.set(0, 0.065, KZ)
  g.add(hallFloor)
  // FLOOR SLABS — floor 2 and floor 3 (timber, plank tops), parted over the
  // stair lanes (z −4.6..2.0, east strip) and — on floor 2 — the landing bay
  box(g, -1.7, KF2 - 0.1, -2, 19.0, 0.2, 20.4, darkC) // floor-2 hall slab (edges sunk into walls)
  box(g, 9.5, KF2 - 0.1, 4.85, 3.4, 0.2, 5.7, darkC) // floor-2 stair-hall south
  box(g, 9.5, KF2 - 0.1, -9.4, 3.4, 0.2, 5.6, darkC) // floor-2 stair-hall north
  box(g, -1.7, KF3 - 0.1, -2, 19.0, 0.2, 20.4, darkC) // floor-3 hall slab
  box(g, 9.5, KF3 - 0.1, 4.85, 3.4, 0.2, 5.7, darkC) // floor-3 stair-hall south
  box(g, 9.5, KF3 - 0.1, -8.4, 3.4, 0.2, 7.6, darkC) // floor-3 north (covers the landing bay)
  flatPatch(g, -1.65, KF2 + 0.007, -2, 18.9, 19.2, texFor('wood-plank', 18.9, 19.2, 1.1))
  flatPatch(g, 9.45, KF2 + 0.007, 4.8, 3.3, 5.6, texFor('wood-plank', 3.3, 5.6, 1.1))
  flatPatch(g, 9.45, KF2 + 0.007, -9.1, 3.3, 5.0, texFor('wood-plank', 3.3, 5, 1.1))
  flatPatch(g, -1.65, KF3 + 0.007, -2, 18.9, 19.2, texFor('wood-plank', 18.9, 19.2, 1.1))
  flatPatch(g, 9.45, KF3 + 0.007, 4.8, 3.3, 5.6, texFor('wood-plank', 3.3, 5.6, 1.1))
  flatPatch(g, 9.45, KF3 + 0.007, -8.1, 3.3, 7.0, texFor('wood-plank', 3.3, 7, 1.1))
  for (const bz of [-9.5, -6.5, -3.5, -0.5, 2.5, 5.5]) { // tie-beams under both slabs
    box(g, -1.7, KF2 - 0.26, bz, 18.9, 0.14, 0.2, darkC)
    box(g, -1.7, KF3 - 0.26, bz, 18.9, 0.14, 0.2, darkC)
  }
  // top ceiling under the roof + its beams
  box(g, 0, TOPC + 0.1, KZ, KW - 0.7, 0.2, KD - 0.7, darkC)
  for (const bz of [-9.5, -6.5, -3.5, -0.5, 2.5, 5.5]) box(g, 0, TOPC - 0.06, bz + KZ + 2, KW - 0.8, 0.12, 0.18, darkC)
  // ── partition wall: throne hall | stair hall, with the dressed SIDE EXIT.
  //    Faces at x 7.84..8.14 — staggered off the slab-edge plane (7.8); its top
  //    (4.44) hides INSIDE the floor-2 slab so no coplanar pair exists. ──
  box(g, 7.99, 2.22, -4.5, 0.3, 4.44, 14.2, stoneD(14, 4.6)) // north run (to z 2.6)
  box(g, 7.99, 2.22, 5.8, 0.3, 4.44, 3.6, stoneD(3.6, 4.6)) // south run (from z 4.0)
  box(g, 7.99, (3.0 + 4.44) / 2, 3.3, 0.34, 1.44, 1.8, stoneD(1.8, 1.6)) // masonry over the exit
  for (const zj of [2.5, 4.1]) box(g, 7.99, 1.55, zj, 0.44, 3.1, 0.26, ash(0.3, 3.1)) // dressed jambs
  box(g, 7.99, 3.13, 3.3, 0.46, 0.32, 1.9, ash(1.9, 0.3)) // lintel
  // columned side aisles — seven marble columns per side
  for (const s of [-1, 1]) for (const czl of [-8.6, -6.2, -3.8, -1.4, 1.0, 3.4, 5.8]) {
    const px = s * 4.2
    box(g, px, 0.15, czl, 0.6, 0.3, 0.6, marble(0.6, 0.3)) // plinth base
    box(g, px, 0.36, czl, 0.48, 0.14, 0.48, marble(0.5, 0.15)) // torus
    cyl(g, px, 2.35, czl, 0.22, 0.26, 3.9, 10, marble(1.5, 4)) // shaft 0.40..4.30
    box(g, px, 4.32, czl, 0.56, 0.24, 0.56, marble(0.6, 0.2)) // capital (pokes past the slab plane)
    box(g, px, 4.12, czl, 0.5, 0.08, 0.5, gold()) // gilt necking band
  }
  // the crimson runner: door → dais (its far end tucks under the dais step)
  const runner = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 17.4), tex('carpet-throne', 1, 12))
  runner.rotation.x = -Math.PI / 2
  runner.position.set(0, 0.085, -1.1)
  g.add(runner)
  // marble dais at the FAR end: step + platform (climbable — the placement adds
  // matching WalkSurfaces via castleWalkSurfaces)
  box(g, 0, 0.11, -10.05, 8.4, 0.22, 0.56, marble(8.4, 0.4)) // step, z −10.33..−9.77
  box(g, 0, 0.22, -10.9, 9.0, 0.44, 1.2, marble(9, 0.9)) // platform, z −11.5..−10.3
  const stepRunner = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.5), tex('carpet-throne', 1, 0.34))
  stepRunner.rotation.x = -Math.PI / 2
  stepRunner.position.set(0, 0.235, -10.05)
  g.add(stepRunner)
  const daisRunner = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.9), tex('carpet-throne', 1, 0.55))
  daisRunner.rotation.x = -Math.PI / 2
  daisRunner.position.set(0, 0.455, -10.8)
  g.add(daisRunner)
  // ── the THRONE — the king's stool: carved walnut back with a crown finial,
  //    gilded armrests + claw feet, crimson velvet, on a marble footpace ──
  const velvetFor = (w: number, h: number): THREE.Material => texFor('velvet-royal', w, h, 0.9)
  box(g, 0, 0.51, -10.86, 1.5, 0.14, 0.84, marble(1.5, 0.8)) // footpace
  box(g, 0, 0.76, -10.98, 0.98, 0.36, 0.56, tex('timber-carved', 2, 1)) // seat base
  for (const fx of [-0.42, 0.42]) for (const fz of [-11.2, -10.76]) box(g, fx, 0.63, fz, 0.14, 0.12, 0.14, gold()) // claw feet
  box(g, 0, 1.02, -10.97, 0.9, 0.18, 0.5, velvetFor(0.9, 0.5)) // velvet cushion
  box(g, 0, 0.95, -10.72, 0.94, 0.1, 0.08, gold()) // gilt seat rail
  box(g, 0, 2.06, -11.2, 1.06, 2.5, 0.16, tex('timber-carved', 2, 3)) // towering carved back
  plane(g, 0, 2.35, -11.105, 0.74, 1.7, velvetFor(0.74, 1.7)) // velvet back panel
  for (const s of [-1, 1]) box(g, s * 0.42, 2.35, -11.13, 0.07, 1.78, 0.06, gold()) // gilt frame stiles
  box(g, 0, 3.26, -11.13, 0.9, 0.07, 0.06, gold()) // gilt frame head
  box(g, 0, 1.44, -11.13, 0.9, 0.07, 0.06, gold()) // gilt frame foot
  box(g, 0, 3.4, -11.19, 1.18, 0.12, 0.2, gold()) // crest cornice
  cyl(g, 0, 3.56, -11.19, 0.16, 0.18, 0.18, 8, gold()) // crown band
  for (const dxc of [-0.1, 0, 0.1]) cone(g, dxc, 3.72, -11.19, 0.04, 0.16, 5, gold()) // crown points
  sphere(g, 0, 3.86, -11.19, 0.045, gold(), 6, 5) // orb
  for (const s of [-1, 1]) sphere(g, s * 0.5, 3.38, -11.19, 0.07, gold(), 6, 5) // corner pommels
  for (const s of [-1, 1]) {
    box(g, s * 0.53, 1.12, -10.78, 0.1, 0.4, 0.1, tex('timber-carved', 1, 1)) // armrest post
    box(g, s * 0.53, 1.36, -10.98, 0.12, 0.09, 0.56, gold()) // gilded armrest
    sphere(g, s * 0.53, 1.4, -10.72, 0.055, gold(), 6, 5) // scroll knob
  }
  // NOBLE STANDING TORCHES: not built here — they ship as movable level-editor
  // placements seeded from KEEP_TORCHES (see worldFurnishings.ts), so the
  // player can pick them up / move them like any other placed prop.
  for (const [plx, plz] of [[0, -2.9], [0, 4.2], [-6, -6], [6, 1]] as const) {
    const hallPool = lightPool(g, plx, plz, 2.6, 0xffc878, 0.3)
    hallPool.position.y = 0.095 // above the marble + runner planes
  }
  // heraldic banners: two pairs flanking the throne + three per aisle wall
  for (const s of [-1, 1]) plane(g, s * 2.6, 2.7, KBZ + KT + 0.015, 1.0, 1.8, cut('banner-castle'))
  for (const s of [-1, 1]) plane(g, s * 5.5, 2.7, KBZ + KT + 0.015, 1.0, 1.8, cut('banner-castle'))
  for (const bz of [-8.6, -4.4, -0.2, 4.0]) {
    plane(g, -(IX - 0.015), 2.55, bz, 1.0, 1.75, cut('banner-castle'), Math.PI / 2)
  }
  // hall chandeliers hang from the floor-2 slab
  chandelier(g, 0, KF2 - 0.2, -6.5, 1.3)
  chandelier(g, 0, KF2 - 0.2, -1.5, 1.3)
  chandelier(g, 0, KF2 - 0.2, 3.5, 1.3)
  // ═══ GRAND STAIR — marble switchback flights in the east stair hall ═══
  const stepMat = marble(1.6, 0.2)
  const flightB = (x0: number, x1: number, zA: number, yA: number, zB: number, yB: number, solid: boolean): void => {
    const N = 14, cx = (x0 + x1) / 2, w = x1 - x0 - 0.04 // bodies staggered off the spine/screen planes
    const depth = Math.abs(zB - zA) / N
    for (let i = 0; i < N; i++) {
      const zc = zA + ((zB - zA) * (i + 0.5)) / N
      const top = yA + ((yB - yA) * (i + 1)) / N
      if (solid) box(g, cx, (top - 0.06 + 0.05) / 2, zc, w, top - 0.11, depth + 0.02, stoneD(2, 2)) // solid stack to the floor
      else box(g, cx, top - 0.31, zc, w, 0.5, depth + 0.02, stoneD(2, 1)) // floating soffit stack
      box(g, cx, top - 0.025, zc, w + 0.08, 0.05, depth + 0.06, stepMat) // marble tread, nosing sunk into the flanks
      box(g, cx, top + 0.001, zc, w * 0.55, 0.014, depth + 0.04, texFor('carpet-throne', 0.9, 0.5, 0.6)) // runner
    }
  }
  // the WEST lane's visible geometry starts EAST of the partition wall's east
  // face (8.14) — SX0 (7.8) sits inside the wall, and treads built from it
  // poked their 5 cm marble nosings out of the THRONE-ROOM face as a climbing
  // dashed line. The walk surfaces keep using SX0 (the wall collider already
  // stops the player); only the meshes are clamped.
  const SWVIS = 8.2
  flightB(SE0, SX1, SZ1, 0.07, SZ0, LAND1, true) // ground → landing 1 (east lane)
  flightB(SWVIS, SW0, SZ0, LAND1, SZ1, KF2, true) // landing 1 → floor 2 (west lane)
  flightB(SE0, SX1, SZ1, KF2, SZ0, LAND2, false) // floor 2 → landing 2
  flightB(SWVIS, SW0, SZ0, LAND2, SZ1, KF3, false) // landing 2 → floor 3
  // the stair SPINE — a marble wall between the lanes, carved cap, gilt newels
  box(g, (SW0 + SE0) / 2, 4.4, (SZ0 + SZ1) / 2, SE0 - SW0, 8.8, SZ1 - SZ0, marble(6.6, 8.8))
  box(g, (SW0 + SE0) / 2, 8.86, (SZ0 + SZ1) / 2, 0.34, 0.12, SZ1 - SZ0 + 0.1, carveC) // cap rail
  for (const ez of [SZ0 - 0.02, SZ1 + 0.02]) {
    box(g, (SW0 + SE0) / 2, 4.45, ez, 0.3, 8.95, 0.3, marble(0.3, 9)) // newel posts
    sphere(g, (SW0 + SE0) / 2, 9.06, ez, 0.12, gold(), 8, 6) // gilded finials
  }
  // landing 1 (solid masonry base, marble top) + landing 2 (floating slab) —
  // west edges tucked behind the partition plane, east edges just off the wall
  box(g, 9.49, 1.1, (LZ0 + LZ1) / 2, 3.18, 2.2, LZ1 - LZ0, stoneD(3.3, 2.2))
  box(g, 9.5, LAND1 - 0.035, (LZ0 + LZ1) / 2, 3.24, 0.07, LZ1 - LZ0 + 0.06, stepMat)
  box(g, 9.46, LAND2 - 0.11, (LZ0 + LZ1) / 2, 3.24, 0.22, LZ1 - LZ0, stoneD(3.3, 0.3))
  flatPatch(g, 9.46, LAND2 + 0.004, (LZ0 + LZ1) / 2, 3.24, LZ1 - LZ0, stepMat)
  galleryRail(g, 'z', SX0 + 0.07, LZ0, LZ1, LAND2, carveC) // landing-2 west rail
  galleryRail(g, 'x', LZ0 + 0.08, SX0 + 0.2, SX1 - 0.05, LAND1, carveC) // landing-1 NORTH rail — seals the drop into the under-floor alcove
  galleryRail(g, 'x', LZ0 + 0.08, SX0 + 0.2, SX1 - 0.05, LAND2, carveC) // landing-2 NORTH rail — same drop guard one storey up
  // the tall panelled SCREEN along the west edge of the stair well (floors 2+3
  // look onto the stair over it). It stands ON the hall slab, 6 cm west of the
  // slab edge, so the flight treads (x ≥ 7.78) never pierce its face; carved
  // bands break the tall plank field. Its collider keeps walkers out of the well.
  box(g, 7.68, 7.41, (SZ0 + SZ1) / 2, 0.12, 5.58, SZ1 - SZ0, texFor('wood-plank', 6.6, 5.6, 1.1)) // body bottom 4.62 — hidden inside the base rail, off the slab plane
  box(g, 7.68, 10.26, (SZ0 + SZ1) / 2, 0.2, 0.12, SZ1 - SZ0 + 0.08, carveC) // screen cap
  box(g, 7.68, 4.68, (SZ0 + SZ1) / 2, 0.16, 0.16, SZ1 - SZ0 + 0.04, carveC) // base rail seated on the slab
  for (const by of [6.7, 8.9]) box(g, 7.68, by, (SZ0 + SZ1) / 2, 0.16, 0.14, SZ1 - SZ0 + 0.04, carveC) // carved bands
  // stairwell guard rails on the family floors
  galleryRail(g, 'x', LZ0 - 0.05, SX0, SX1, KF2, carveC) // floor 2, over the landing bay
  galleryRail(g, 'x', SZ0 - 0.05, SX0, SX1, KF3, carveC) // floor 3, north edge of the wells
  galleryRail(g, 'x', SZ1 + 0.02, SE0, SX1, KF3, carveC) // floor 3, over the east lane
  // ═══ FAMILY QUARTERS (floors 2 + 3) — dressed, ready to furnish ═══
  for (const fy of [KF2, KF3]) {
    flatPatch(g, -2, fy + 0.019, -2, 7.0, 5.0, texFor(fy === KF2 ? 'carpet-noble' : 'carpet-red', 7, 5, 1.4))
    for (const s of [-1, 1]) plane(g, s * 5.5, fy + 2.6, IZ0 + 0.015, 1.0, 1.8, cut('banner-castle'))
    const fp = lightPool(g, -2, -2, 2.4, 0xffc878, 0.24)
    fp.position.y = fy + 0.03
    const fp2 = lightPool(g, 3, 3, 2.0, 0xffc878, 0.2)
    fp2.position.y = fy + 0.03
  }
  chandelier(g, -3.5, KF3 - 0.2, -2, 1.2)
  chandelier(g, 3.0, KF3 - 0.2, 2.5, 1.1)
  chandelier(g, -3.5, TOPC, -2, 1.2)
  chandelier(g, 3.0, TOPC, 2.5, 1.1)
  for (const cy of [4.5, 9]) { // string courses — PERIMETER FRAMES (the keep is hollow)
    for (const s of [-1, 1]) box(g, 0, cy, KZ + s * (KD / 2 + 0.07), KW + 0.28, 0.22, 0.14, ash(24, 0.3))
    for (const s of [-1, 1]) box(g, s * (KW / 2 + 0.07), cy, KZ, 0.14, 0.22, KD + 0.28, ash(21, 0.3))
  }
  for (const ex of [-1, 1]) for (const ez of [-1, 1]) {
    box(g, ex * (KW / 2 - 0.02), KH / 2 + 0.55, KZ + ez * (KD / 2 - 0.02), 0.56, KH - 1.1, 0.56, ash(0.6, 12)) // quoins
  }
  box(g, 0, KH + 0.26, KZ, KW + 0.34, 0.52, KD + 0.34, stoneD(24.3, 0.6)) // parapet band
  for (let i = 0; i < 24; i++) { // dentil row under the parapet — dark stone, not black
    box(g, -KW / 2 + 0.6 + i * ((KW - 1.2) / 23), KH - 0.34, KZ + KD / 2 + 0.12, 0.26, 0.3, 0.24, flat(0x322f34))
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
  // keep windows: leaded rows light the family floors (6.9 / 11.3), arrow
  // slits guard the throne hall below. EVERY pane is mirrored on the interior
  // face so the rooms read lived-in from within.
  const frontC = [-6.8, -2.3, 2.3, 6.8] // x columns, front + back walls
  const sideC = [-8.5, -4, 0.5, 5] // z columns (about KZ), side walls
  for (const wy of [6.9, 11.3]) {
    for (const wx of frontC) {
      putWindow(g, wx, wy, KFZ + SK, 0, 0.7, 1.25)
      putWindow(g, wx, wy, IZ1 - SK, Math.PI, 0.7, 1.25)
      putWindow(g, wx, wy, KBZ - SK, Math.PI, 0.7, 1.25)
      putWindow(g, wx, wy, IZ0 + SK, 0, 0.7, 1.25)
    }
    for (const wz of sideC) for (const sxx of [-1, 1]) {
      putWindow(g, sxx * (KW / 2 + SK), wy, KZ + wz, sxx > 0 ? Math.PI / 2 : -Math.PI / 2, 0.65, 1.15)
      putWindow(g, sxx * (IX - SK), wy, KZ + wz, sxx > 0 ? -Math.PI / 2 : Math.PI / 2, 0.65, 1.15)
    }
  }
  for (const wx of [-3.9, 3.9]) arrowSlit(g, wx, 2.6, KFZ + SK, 0)
  for (const wz of [-6, -1, 4]) for (const sxx of [-1, 1]) {
    arrowSlit(g, sxx * (KW / 2 + SK), 2.6, KZ + wz, sxx > 0 ? Math.PI / 2 : -Math.PI / 2)
  }
  for (const wx of [-6, 0, 6]) arrowSlit(g, wx, 2.6, KBZ - SK, Math.PI)
  // grand keep banner between the two string courses (4.5 / 9), flat on the wall
  plane(g, 0, 6.85, KFZ + 0.08, 1.3, 2.05, cut('banner-castle'))
  // steep slate pyramid roof + gilded spire
  hipRoof(g, 0, KH + 0.5, KZ, KW - 1.1, KD - 1.1, 5.6, slate)
  sphere(g, 0, KH + 6.25, KZ, 0.18, gold(), 8, 6)
  cone(g, 0, KH + 6.7, KZ, 0.1, 0.6, 8, gold())
  cyl(g, 0, KH + 7.25, KZ, 0.02, 0.02, 0.7, 6, tex('iron-forge', 1, 2))
  plane(g, 0.45, KH + 7.45, KZ, 0.85, 0.46, cut('pennant-castle'))

  // ── GREAT HALL wing (keep → west curtain) with stone gables ──
  const HX = -15.5, HZ2 = -4, HHW = 3.6, HHD = 2.6, HHH = 5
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
  const { HW, HD, KW, KH, KZ, KT, F2, F3, SX0, SW0, SE0, SX1, SZ0, SZ1, LZ0, LZ1 } = CK
  const KFZ = KZ + CK.KD / 2, KBZ = KZ - CK.KD / 2
  const list: CastleLocalBox[] = [
    // curtain walls (wall + battered plinth extents), parted at the gatehouse
    { x0: -19.75, z0: HD - 0.95, x1: -2.95, z1: HD + 0.95, y0: -0.2, y1: 7 }, // front west
    { x0: 2.95, z0: HD - 0.95, x1: 19.75, z1: HD + 0.95, y0: -0.2, y1: 7 }, // front east
    { x0: -18.25, z0: -HD - 0.95, x1: 18.25, z1: -HD + 0.95, y0: -0.2, y1: 7 }, // back
    { x0: -HW - 0.95, z0: -15.25, x1: -HW + 0.95, z1: 15.25, y0: -0.2, y1: 7 }, // west
    { x0: HW - 0.95, z0: -15.25, x1: HW + 0.95, z1: 15.25, y0: -0.2, y1: 7 }, // east
    // gatehouse twin towers (plinth extents; the tunnel between stays open)
    { x0: -4.55, z0: HD - 1.8, x1: -1.55, z1: HD + 1.8, y0: -0.2, y1: 11 },
    { x0: 1.55, z0: HD - 1.8, x1: 4.55, z1: HD + 1.8, y0: -0.2, y1: 11 },
    // front arch jambs proud of the tunnel mouth
    { x0: -1.91, z0: HD + 0.17, x1: -1.41, z1: HD + 0.67, y0: -0.2, y1: 4.6 },
    { x0: 1.41, z0: HD + 0.17, x1: 1.91, z1: HD + 0.67, y0: -0.2, y1: 4.6 },
    // keep shell (hollow — front parted at the doorway x ±1.2)
    { x0: -12.2, z0: KBZ - 0.05, x1: 12.2, z1: KBZ + KT + 0.1, y0: -0.2, y1: KH }, // back wall
    { x0: -12.2, z0: KBZ, x1: -(KW / 2 - KT), z1: KFZ + 0.1, y0: -0.2, y1: KH }, // west wall
    { x0: KW / 2 - KT, z0: KBZ, x1: 12.2, z1: KFZ + 0.1, y0: -0.2, y1: KH }, // east wall
    { x0: -12.2, z0: KFZ - KT - 0.05, x1: -CK.KDW / 2, z1: KFZ + 0.1, y0: -0.2, y1: KH }, // front, west of the door
    { x0: CK.KDW / 2, z0: KFZ - KT - 0.05, x1: 12.2, z1: KFZ + 0.1, y0: -0.2, y1: KH }, // front, east of the door
    // stair-hall partition (ground floor), parted at the side exit z 2.6..4.0
    { x0: SX0, z0: KBZ + KT, x1: SX0 + 0.3, z1: 2.6, y0: 0, y1: F2 },
    { x0: SX0, z0: 4.0, x1: SX0 + 0.3, z1: KFZ - KT, y0: 0, y1: F2 },
    // the stair: spine wall, solid under-bodies, screens and guard rails
    { x0: SW0 - 0.02, z0: SZ0, x1: SE0 + 0.02, z1: SZ1, y0: 0, y1: 8.9 }, // spine wall
    { x0: SX0, z0: SZ0, x1: SW0, z1: SZ1, y0: 0, y1: 2.2 }, // under flight L1→F2 (solid)
    { x0: SE0, z0: SZ0, x1: SX1, z1: -2.6, y0: 0, y1: 1.5 }, // under-stair spandrel (tall half)
    { x0: SX0, z0: LZ0, x1: SX1, z1: LZ1, y0: 0, y1: 2.05 }, // solid base under landing 1 (top sits under the arriving ramp so the last steps never catch)
    { x0: 7.6, z0: SZ0, x1: 7.76, z1: SZ1, y0: F2, y1: 10.3 }, // stair-well screen (floors 2+3)
    { x0: SX0, z0: LZ0 - 0.12, x1: SX1, z1: LZ0 + 0.02, y0: F2, y1: 5.9 }, // floor-2 rail over the landing bay
    { x0: SX0 + 0.1, z0: LZ0 - 0.02, x1: SX1, z1: LZ0 + 0.16, y0: CK.LAND1, y1: CK.LAND1 + 1.25 }, // landing-1 north rail (the alcove drop)
    { x0: SX0 + 0.1, z0: LZ0 - 0.02, x1: SX1, z1: LZ0 + 0.16, y0: CK.LAND2, y1: CK.LAND2 + 1.25 }, // landing-2 north rail
    { x0: SX0 - 0.07, z0: LZ0, x1: SX0 + 0.07, z1: LZ1, y0: CK.LAND2, y1: 8.1 }, // landing-2 west rail
    { x0: SX0, z0: SZ0 - 0.12, x1: SX1, z1: SZ0 + 0.02, y0: F3, y1: 10.3 }, // floor-3 rail, north edge of the wells
    { x0: SE0, z0: SZ1 - 0.02, x1: SX1, z1: SZ1 + 0.12, y0: F3, y1: 10.3 }, // floor-3 rail over the east lane
    // great-hall wing (keep → west curtain)
    { x0: -19.3, z0: -6.9, x1: -11.7, z1: -1.1, y0: -0.2, y1: 7.5 },
    // throne-room furniture
    { x0: -0.75, z0: -11.5, x1: 0.75, z1: -10.78, y0: 0.4, y1: 3.9 } // throne + footpace
  ]
  // (the noble standing torches are seeded editor placements now — each brings
  //  its own PROP_COLLIDERS box, so the castle table no longer lists them)
  // corner towers: two overlapping boxes ≈ an octagon at the visual radius
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const tx = sx * HW, tz = sz * HD
    list.push({ x0: tx - 2.75, z0: tz - 2.06, x1: tx + 2.75, z1: tz + 2.06, y0: -0.2, y1: 12 })
    list.push({ x0: tx - 2.06, z0: tz - 2.75, x1: tx + 2.06, z1: tz + 2.75, y0: -0.2, y1: 12 })
  }
  // curtain buttresses (front + flanks — small piers proud of the walls)
  for (const bx of [-15.6, -11.2, -6.8, 6.8, 11.2, 15.6]) list.push({ x0: bx - 0.36, z0: HD + 0.73, x1: bx + 0.36, z1: HD + 1.28, y0: -0.2, y1: 5.3 })
  for (const bz of [-12.5, -7.5, -2.5, 2.5, 7.5, 12.5]) for (const s of [-1, 1]) {
    list.push({ x0: s > 0 ? HW + 0.68 : -HW - 1.28, z0: bz - 0.36, x1: s > 0 ? HW + 1.28 : -HW - 0.68, z1: bz + 0.36, y0: -0.2, y1: 5.3 })
  }
  // throne-hall columns (both aisles)
  for (const s of [-1, 1]) for (const cz of [-8.6, -6.2, -3.8, -1.4, 1.0, 3.4, 5.8]) {
    list.push({ x0: s * 4.2 - 0.32, z0: cz - 0.32, x1: s * 4.2 + 0.32, z1: cz + 0.32, y0: 0, y1: 4.4 })
  }
  return list
})()

/** World-space colliders for a castle placed at (px, py, pz) rotated rotY. */
export const castleColliders = (px: number, py: number, pz: number, rotY: number): Aabb[] =>
  CASTLE_LOCAL_COLLIDERS.map((b) => castleBox(px, py, pz, rotY, b))

/** World-space stands for the keep's noble torches at a castle placement:
 *  KEEP_TORCHES run through the exact rotation the castle mesh gets (castlePt),
 *  each lifted by the deck height + its floor height. worldFurnishings.ts uses
 *  this to seed the torches as movable level-editor placements — move the
 *  castle anchor and the torches follow from the same call. */
export const castleTorchSpots = (px: number, py: number, pz: number, rotY: number): Array<{ x: number; z: number; y: number }> =>
  KEEP_TORCHES.map(([tx, tz, ty]) => {
    const [x, z] = castlePt(px, pz, rotY, tx, tz)
    return { x, z, y: py + ty }
  })

/** ALL of the keep's walkable surfaces for that placement: throne dais, the
 *  switchback stair flights + landings, and the family floors 2 and 3. Local
 *  surfaces are authored in the prop frame and rotated with `rotSurface`
 *  (cardinal placements), then lifted by the placement's deck height. */
export const castleWalkSurfaces = (px: number, py: number, pz: number, rotY: number): WalkSurface[] => {
  const { KW, KD, KZ, KT, F2, F3, SX0, SW0, SE0, SX1, SZ0, SZ1, LZ0, LZ1, LAND1, LAND2 } = CK
  const IX = KW / 2 - KT
  const IZ0 = KZ - KD / 2 + KT, IZ1 = KZ + KD / 2 - KT
  const local: WalkSurface[] = [
    { x0: -4.2, z0: -10.33, x1: 4.2, z1: -9.77, yAt0: 0.22, yAt1: 0.22, axis: 'x' }, // dais step
    { x0: -4.5, z0: -11.5, x1: 4.5, z1: -10.3, yAt0: 0.44, yAt1: 0.44, axis: 'x' }, // dais platform
    // flat rects OVERLAP the flight/landing seams by ~0.1 m — surfaces meeting
    // edge-to-edge exactly can be missed between physics samples (the reported
    // fall-through), an overlap can't
    { x0: -IX, z0: IZ0, x1: SX0, z1: IZ1, yAt0: F2, yAt1: F2, axis: 'x' }, // floor 2 — hall
    { x0: SX0, z0: SZ1 - 0.1, x1: SX1, z1: IZ1, yAt0: F2, yAt1: F2, axis: 'x' }, // floor 2 — stair hall south
    { x0: SX0, z0: IZ0, x1: SX1, z1: LZ0 + 0.1, yAt0: F2, yAt1: F2, axis: 'x' }, // floor 2 — stair hall north
    { x0: SX0, z0: LZ0 - 0.1, x1: SX1, z1: LZ1 + 0.1, yAt0: LAND1, yAt1: LAND1, axis: 'x' }, // landing 1
    { x0: SX0, z0: LZ0 - 0.1, x1: SX1, z1: LZ1 + 0.1, yAt0: LAND2, yAt1: LAND2, axis: 'x' }, // landing 2
    { x0: -IX, z0: IZ0, x1: SX0, z1: IZ1, yAt0: F3, yAt1: F3, axis: 'x' }, // floor 3 — hall
    { x0: SX0, z0: SZ1 - 0.1, x1: SX1, z1: IZ1, yAt0: F3, yAt1: F3, axis: 'x' }, // floor 3 — stair hall south
    { x0: SX0, z0: IZ0, x1: SX1, z1: SZ0 + 0.1, yAt0: F3, yAt1: F3, axis: 'x' }, // floor 3 — north (incl. landing bay)
    { x0: SE0, z0: SZ0 - 0.08, x1: SX1, z1: SZ1 + 0.08, yAt0: LAND1, yAt1: 0.07, axis: 'z' }, // flight: ground → landing 1
    { x0: SX0, z0: SZ0 - 0.08, x1: SW0, z1: SZ1 + 0.08, yAt0: LAND1, yAt1: F2, axis: 'z' }, // flight: landing 1 → floor 2
    { x0: SE0, z0: SZ0 - 0.08, x1: SX1, z1: SZ1 + 0.08, yAt0: LAND2, yAt1: F2, axis: 'z' }, // flight: floor 2 → landing 2
    { x0: SX0, z0: SZ0 - 0.08, x1: SW0, z1: SZ1 + 0.08, yAt0: LAND2, yAt1: F3, axis: 'z' } // flight: landing 2 → floor 3
  ]
  return local.map((s) => {
    const w = rotSurface(s, px, pz, rotY)
    return { ...w, yAt0: w.yAt0 + py, yAt1: w.yAt1 + py }
  })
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
  const GHD = CK.HD, KDZ = CK.KZ + CK.KD / 2 - CK.KT / 2 // gatehouse door z / keep door z
  const defs = [
    {
      id: 'castle', names: ['castleGateL', 'castleGateR'], gz: GHD - 0.7, y1: 4.4,
      open: [
        { x0: -1.9, z0: GHD - 2.3, x1: -1.1, z1: GHD - 0.5 },
        { x0: 1.1, z0: GHD - 2.3, x1: 1.9, z1: GHD - 0.5 }
      ],
      center: { x0: -1.8, z0: GHD - 1.0, x1: 1.8, z1: GHD - 0.4 }
    },
    {
      id: 'castle-keep', names: ['castleKeepL', 'castleKeepR'], gz: KDZ, y1: 4.0,
      open: [
        { x0: -1.43, z0: KDZ - 1.35, x1: -1.03, z1: KDZ + 0.2 },
        { x0: 1.03, z0: KDZ - 1.35, x1: 1.43, z1: KDZ + 0.2 }
      ],
      center: { x0: -1.35, z0: KDZ - 0.3, x1: 1.35, z1: KDZ + 0.3 }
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
  { id: 'richHouseC', name: 'Rich House (Star)', usage: 'A wide patrician hall behind a three-arch loggia, crowned by a star gable with a round oculus.', kind: 'decor', category: 'houses', footprint: 5.0, structural: true, build: buildRichHouseC, parts: richHouseCParts },
  { id: 'richHouseD', name: 'Rich House (Lily)', usage: 'A tall merchant palais: stepped scroll gable, roof hoist and a marble portal.', kind: 'decor', category: 'houses', footprint: 4.6, structural: true, build: buildRichHouseD, parts: richHouseDParts },
  { id: 'richHouseE', name: 'Rich House (Rose)', usage: 'A twin-gable house with a covered timber gallery across the whole facade.', kind: 'decor', category: 'houses', footprint: 4.8, structural: true, build: buildRichHouseE, parts: richHouseEParts },
  { id: 'richHouseF', name: 'Rich House (Griffin)', usage: 'A patrician stone tower-house: crenellated crown, corner bartizans, rooftop belvedere.', kind: 'decor', category: 'houses', footprint: 4.0, structural: true, build: buildRichHouseF, parts: richHouseFParts },
  { id: 'castle', name: 'Castle', usage: 'A battlemented castle: gatehouse, towers and keep.', kind: 'decor', category: 'houses', footprint: 22, build: buildCastle },
  { id: 'woodenRowHouse', name: 'Wooden Row House', usage: 'A timber lean-to for bailey folk — set its tall back against a wall.', kind: 'decor', category: 'houses', footprint: 3.0, build: buildWoodenRowHouse },
  { id: 'fountainNoble', name: 'Noble Fountain', usage: 'A tiered marble fountain crowned in gold.', kind: 'decor', category: 'outdoor', footprint: 2.8, build: buildFountainNoble },
  { id: 'lanternNoble', name: 'Noble Lantern', usage: 'A gilded street lantern of the rich district.', kind: 'decor', category: 'lighting', footprint: 0.35, build: buildLanternNoble },
  { id: 'nobleTorch', name: 'Noble Standing Torch', usage: 'A gilt-bowled marble torchère with a living flame.', kind: 'decor', category: 'lighting', footprint: 0.4, build: buildNobleTorch }
]
