import * as THREE from 'three'
import { type G2Prop, flat, tex, texD, texFor, cut, grp, box, cyl, cone, sphere, plane } from './kit'
import { lightPool } from '../decals'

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

/** A pyramid/hip roof over a w×d rectangle (4-seg cone, rotated 45°). */
const hipRoof = (g: THREE.Object3D, cx: number, yBase: number, cz: number, w: number, d: number, h: number, mat: THREE.Material): THREE.Mesh => {
  const c = cone(g, cx, yBase + h / 2, cz, 1, h, 4, mat)
  c.rotation.y = Math.PI / 4
  c.scale.set((w / 2) / 0.7071, 1, (d / 2) / 0.7071)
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

// ═══ 1. RICH HOUSE A — symmetric patrician house, central oriel, stepped gables ═══
const buildRichHouseA = (): THREE.Group => {
  const g = grp()
  const W = 7, D = 6, G = 2.9, TOP = 7.3 // ground-floor top, wall top
  const ashlar = (w: number, h: number): THREE.Material => texFor('stone-ashlar', w, h, 2.4)
  const plas = texFor('plaster-noble', 7.3, 4.5, 3.2)
  const carve = tex('timber-carved', 8, 1)
  const slate = texFor('roof-slate', 7.5, 5, 2.6)
  const dark = tex('wood-dark', 1, 1)

  // solid body: ashlar ground floor + jettied plaster upper floors
  box(g, 0, 0.26, 0, W + 0.22, 0.52, D + 0.22, ashlar(7.2, 0.6)) // plinth, proud
  box(g, 0, G / 2, 0, W, G, D, ashlar(7, 2.9))
  box(g, 0, G + 2.2 - 0.02, 0, W + 0.24, 4.44, D + 0.24, plas) // upper storeys overhang (jetty)
  // carved gilt bands: jetty sill, storey band, cornice — each proud, backs sunk
  box(g, 0, G + 0.02, 0, W + 0.4, 0.26, D + 0.4, carve)
  box(g, 0, 5.14, 0, W + 0.36, 0.18, D + 0.36, carve)
  box(g, 0, TOP - 0.08, 0, W + 0.44, 0.24, D + 0.44, carve)
  // dark timber corner posts up the plaster storeys
  for (const ex of [-1, 1]) for (const ez of [-1, 1]) {
    box(g, ex * (W / 2 + 0.12 - 0.02), G + 2.2, ez * (D / 2 + 0.12 - 0.02), 0.24, 4.4, 0.24, dark)
  }

  const zF = D / 2, zB = -D / 2
  // ── central ORIEL on the first storey ──
  const oW = 2.0, oD = 0.72, oz = zF + oD / 2 + 0.1
  box(g, 0, 4.0, oz, oW, 2.16, oD, plas)
  box(g, 0, 2.98, oz - 0.06, oW - 0.3, 0.24, oD - 0.1, carve) // corbel step 1
  box(g, 0, 2.78, oz - 0.16, oW - 0.7, 0.2, oD - 0.28, carve) // corbel step 2
  box(g, 0, 2.62, oz - 0.26, oW - 1.2, 0.16, oD - 0.44, dark) // corbel step 3
  hipRoof(g, 0, 5.06, oz, oW + 0.3, oD + 0.3, 0.62, slate)
  sphere(g, 0, 5.78, oz, 0.07, gold(), 6, 5)
  putWindow(g, 0, 4.1, oz + oD / 2 + SK, 0, 1.15, 1.25)
  putWindow(g, oW / 2 + SK, 4.1, oz, Math.PI / 2, 0.5, 1.25)
  putWindow(g, -oW / 2 - SK, 4.1, oz, -Math.PI / 2, 0.5, 1.25)

  // ── windows: symmetric grid (front storey1 flanking the oriel, storey2 ×3) ──
  const wallF = W / 2 + 0.12 // upper wall half-extents (jettied)
  for (const sx of [-2.35, 2.35]) putWindow(g, sx, 4.05, zF + 0.12 + SK, 0, 0.85, 1.15, true)
  for (const sx of [-2.35, 0, 2.35]) putWindow(g, sx, 6.25, zF + 0.12 + SK, 0, 0.85, 1.15)
  for (const sz of [-1.6, 1.6]) {
    putWindow(g, wallF + SK, 4.05, sz, Math.PI / 2)
    putWindow(g, wallF + SK, 6.25, sz, Math.PI / 2)
    putWindow(g, -wallF - SK, 4.05, sz, -Math.PI / 2)
    putWindow(g, -wallF - SK, 6.25, sz, -Math.PI / 2)
  }
  for (const sx of [-2.35, 2.35]) putWindow(g, sx, 1.95, zF + SK, 0, 0.8, 0.95, true) // ground windows
  for (const sz of [-1.6, 1.6]) { // ground-floor side windows — no bare ashlar flanks
    putWindow(g, W / 2 + SK, 1.95, sz, Math.PI / 2, 0.7, 0.9)
    putWindow(g, -W / 2 - SK, 1.95, sz, -Math.PI / 2, 0.7, 0.9)
  }

  // ── porch: two columns, entablature, slate hood, carved double door, steps ──
  const dz = zF + SK
  for (const sx of [-0.95, 0.95]) {
    cyl(g, sx, 1.3, dz + 0.55, 0.15, 0.17, 2.3, 10, tex('marble-white', 1, 2)) // marble column
    cyl(g, sx, 2.38, dz + 0.55, 0.19, 0.16, 0.09, 10, gold()) // gilded necking
    box(g, sx, 2.5, dz + 0.55, 0.38, 0.14, 0.38, carve) // capital
    box(g, sx, 0.2, dz + 0.55, 0.42, 0.4, 0.42, tex('marble-white', 1, 1)) // base
  }
  box(g, 0, 2.66, dz + 0.42, 2.4, 0.24, 1.0, carve) // entablature
  const hoodL = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.09, 0.85), slate)
  hoodL.position.set(0, 3.0, dz + 0.62); hoodL.rotation.x = 0.62; g.add(hoodL)
  box(g, 0, 3.22, dz + 0.28, 2.62, 0.1, 0.12, dark) // hood ridge against wall
  box(g, 0, 1.32, dz + 0.05, 1.5, 2.3, 0.12, tex('door-noble', 1, 1)) // carved double door, proud
  box(g, 0, 2.52, dz + 0.03, 1.7, 0.16, 0.1, ashlar(1.7, 0.2)) // lintel
  for (let i = 0; i < 3; i++) box(g, 0, 0.3 - i * 0.12, dz + 0.5 + i * 0.3, 2.2 + i * 0.3, 0.12, 0.5, ashlar(2.4, 0.3))

  // ── twin heraldic sun banners flanking the oriel ──
  putBanner(g, 'banner-noble-a', -1.55, 5.0, zF + 0.15 + SK, 0)
  putBanner(g, 'banner-noble-a', 1.55, 5.0, zF + 0.15 + SK, 0)

  // ── roof: steep slate gable (ridge along x) with STEPPED ashlar gables ──
  const eaveY = TOP - 0.05, ridgeY = 10.9, halfD = D / 2 + 0.35
  const slopeLen = Math.hypot(halfD, ridgeY - eaveY)
  const pitch = Math.atan2(ridgeY - eaveY, halfD)
  for (const s of [-1, 1]) {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(W - 0.1, 0.14, slopeLen + 0.2), slate)
    slab.position.set(0, (eaveY + ridgeY) / 2, s * halfD / 2)
    slab.rotation.x = s * -pitch
    g.add(slab)
  }
  box(g, 0, ridgeY + 0.04, 0, W - 0.06, 0.16, 0.22, carve) // ridge crest
  // stepped gables (crow steps) at both x ends
  for (const sx of [-1, 1]) {
    const gx = sx * (W / 2 - 0.02)
    for (let i = 0; i < 5; i++) {
      const span = (D + 0.5) * (1 - i / 5)
      box(g, gx, eaveY - 0.25 + i * 0.78, 0, 0.52, 0.82, span, ashlar(0.6, 0.8))
    }
    box(g, gx, eaveY - 0.25 + 5 * 0.78 + 0.1, 0, 0.6, 0.5, 0.9, ashlar(0.6, 0.5)) // chimney-like cap
    sphere(g, gx, eaveY + 3.9 + 0.42, 0, 0.13, gold(), 8, 6) // gilded finial ball
    cone(g, gx, eaveY + 3.9 + 0.66, 0, 0.07, 0.34, 6, gold())
  }
  // two dormers on the front slope
  for (const sx of [-1.7, 1.7]) {
    const dGrp = grp()
    box(dGrp, 0, 0.42, 0, 0.86, 0.9, 0.9, plas)
    putWindow(dGrp, 0, 0.48, 0.45 + SK, 0, 0.5, 0.6)
    const rl = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.07, 0.75), slate)
    rl.position.set(-0.28, 1.05, -0.05); rl.rotation.z = 0.72; dGrp.add(rl)
    const rr = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.07, 0.75), slate)
    rr.position.set(0.28, 1.05, -0.05); rr.rotation.z = -0.72; dGrp.add(rr)
    dGrp.position.set(sx, 7.9, 2.05)
    g.add(dGrp)
  }
  // chimney
  box(g, 1.9, 10.3, -1.1, 0.62, 2.6, 0.62, ashlar(0.6, 2.6))
  box(g, 1.9, 11.62, -1.1, 0.8, 0.16, 0.8, ashlar(0.8, 0.2))
  box(g, 1.9, 11.82, -1.1, 0.3, 0.3, 0.3, tex('wall-stone', 1, 1))
  return g
}

// ═══ 2. RICH HOUSE B — asymmetric villa: corner tower, balcony, side wing ═══
const buildRichHouseB = (): THREE.Group => {
  const g = grp()
  const G = 2.9
  const ashlar = (w: number, h: number): THREE.Material => texFor('stone-ashlar', w, h, 2.4)
  const plas = texFor('plaster-noble-b', 6, 4.3, 3.2)
  const carve = tex('timber-carved', 7, 1)
  const slate = texFor('roof-slate', 6, 4, 2.6)
  const dark = tex('wood-dark', 1, 1)
  const marble = tex('marble-white', 2, 1)

  // main block (shifted −x, leaving the +x front corner to the tower)
  const MW = 5.2, MD = 5.4, MX = -0.8
  box(g, MX, 0.26, 0, MW + 0.22, 0.52, MD + 0.22, ashlar(5.4, 0.6)) // plinth
  box(g, MX, G / 2, 0, MW, G, MD, ashlar(5.2, 2.9))
  box(g, MX, G + 2.15 - 0.02, 0, MW + 0.22, 4.34, MD + 0.22, plas)
  box(g, MX, G + 0.02, 0, MW + 0.38, 0.24, MD + 0.38, carve) // jetty band
  box(g, MX, 5.12, 0, MW + 0.34, 0.16, MD + 0.34, carve) // storey band
  box(g, MX, 7.16, 0, MW + 0.42, 0.22, MD + 0.42, carve) // cornice
  for (const ex of [-1, 1]) for (const ez of [-1, 1]) {
    box(g, MX + ex * (MW / 2 + 0.11 - 0.02), G + 2.15, ez * (MD / 2 + 0.11 - 0.02), 0.22, 4.3, 0.22, dark)
  }
  hipRoof(g, MX, 7.22, 0, MW + 0.7, MD + 0.7, 3.1, slate) // steep hipped roof
  sphere(g, MX, 10.5, 0, 0.12, gold(), 8, 6)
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

  // ── door (front-left) + BALCONY with marble balustrade above it ──
  const DX = MX - 0.9, dz = zF + SK
  box(g, DX, 1.26, dz + 0.05, 1.3, 2.2, 0.12, tex('door-noble', 1, 1))
  box(g, DX, 2.42, dz + 0.03, 1.56, 0.18, 0.12, ashlar(1.6, 0.2)) // lintel
  box(g, DX - 0.85, 1.2, dz + 0.06, 0.24, 2.4, 0.1, ashlar(0.3, 2.4)) // pilasters
  box(g, DX + 0.85, 1.2, dz + 0.06, 0.24, 2.4, 0.1, ashlar(0.3, 2.4))
  for (let i = 0; i < 2; i++) box(g, DX, 0.24 - i * 0.12, dz + 0.35 + i * 0.28, 1.9 + i * 0.3, 0.12, 0.46, ashlar(2, 0.3))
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

  // ── low SIDE WING on the left with its own hipped roof ──
  const WX = MX - MW / 2 - 0.7
  box(g, WX, 0.22, 0.4, 1.9, 0.44, 4.4, ashlar(2, 0.5))
  box(g, WX, 1.4, 0.4, 1.7, 2.8, 4.2, ashlar(1.7, 2.8))
  box(g, WX, 3.28, 0.4, 1.86, 0.18, 4.36, carve)
  hipRoof(g, WX, 3.34, 0.4, 2.2, 4.7, 1.35, slate)
  putWindow(g, WX - 0.1, 1.9, 0.4 + 2.1 + SK, 0, 0.65, 0.9, true)
  putWindow(g, WX - 0.85 - SK, 1.9, 1.2, -Math.PI / 2, 0.65, 0.9)
  return g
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
  // gate passage: recessed double door + jambs + corbelled arch + portcullis
  box(g, 0, 2.2, HD - 0.4, 3.4, 4.4, 1.2, stoneD(3.4, 4.4)) // passage core the door sinks into
  box(g, 0, 1.85, HD + 0.35, 3.0, 3.7, 0.16, tex('door-castle', 1, 1)) // studded oak leaves
  for (const sx of [-1, 1]) box(g, sx * 1.66, 2.3, HD + 0.42, 0.5, 4.6, 0.5, ash(0.5, 4.6)) // jambs
  box(g, 0, 4.02, HD + 0.42, 3.9, 0.5, 0.5, ash(3.9, 0.5)) // lintel
  box(g, 0, 4.5, HD + 0.38, 3.0, 0.46, 0.42, ash(3, 0.5)) // corbel step
  box(g, 0, 4.9, HD + 0.34, 2.0, 0.4, 0.38, ash(2, 0.4)) // corbel step 2
  const pc = cut('portcullis') as THREE.MeshBasicMaterial
  plane(g, 0, 2.95, HD + 0.56, 3.0, 3.0, pc) // half-lowered portcullis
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

  // ── KEEP — the tall dark heart of the castle ──
  const KW = 8, KD = 7, KH = 13, KZ = -1.8
  box(g, 0, 0.6, KZ, KW + 0.6, 1.2, KD + 0.6, ash(8.6, 1.2)) // battered plinth
  box(g, 0, KH / 2, KZ, KW, KH, KD, stoneD(8, 13))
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
    slab.rotation.x = s * -hPitch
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

// ── registry ─────────────────────────────────────────────────────────────────
export const RICH_PROPS: G2Prop[] = [
  { id: 'richHouseA', name: 'Rich House (Sun)', usage: 'A patrician townhouse under the sign of the sun.', kind: 'decor', category: 'houses', footprint: 4.6, build: buildRichHouseA },
  { id: 'richHouseB', name: 'Rich House (Moon)', usage: 'A noble villa with corner tower and balcony.', kind: 'decor', category: 'houses', footprint: 4.6, build: buildRichHouseB },
  { id: 'castle', name: 'Castle', usage: 'A battlemented castle: gatehouse, towers and keep.', kind: 'decor', category: 'houses', footprint: 14, build: buildCastle },
  { id: 'fountainNoble', name: 'Noble Fountain', usage: 'A tiered marble fountain crowned in gold.', kind: 'decor', category: 'outdoor', footprint: 2.8, build: buildFountainNoble },
  { id: 'lanternNoble', name: 'Noble Lantern', usage: 'A gilded street lantern of the rich district.', kind: 'decor', category: 'lighting', footprint: 0.35, build: buildLanternNoble }
]
