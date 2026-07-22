import * as THREE from 'three'
import { tiledMaterial } from './textures'
import { texFor } from './g2props/kit'
import { box, type Aabb, type WalkSurface } from './worldKit'
import { buildFire } from './fireMesh'
import { lightPool } from './decals'

/**
 * Round mage-tower kit — a reusable, Xardas-style stone tower.
 *
 * Extracted out of `gauntletWorld.ts` (which showcased the first one) so the
 * town can raise the same tower. Everything is parameterised through
 * `MageTowerOpts`; the defaults reproduce the original gauntlet tower exactly,
 * so the historical 5-argument call still builds the identical structure.
 *
 * The tower is a genuinely CYLINDRICAL stone shell (fine-polygon wall + battered
 * base course + buttress ribs + arched doorway) wrapping a central wooden
 * support column, with one CONTINUOUS round wooden spiral ramp winding up the
 * inside of the wall from the ground to the top deck.
 *
 * ── Why floor DISCS (and not the old "landings") ──
 * The first version hung 1.7 m radial planks off a beam wherever the spiral
 * crossed a storey height. They looked like landings but there was nothing to
 * stand on or furnish — the tower "had no ground". The geometry gives us a real
 * floor for free:
 *
 *   the ramp centre-line rides at `rRamp`, half-width `halfW`
 *     → the ramp occupies the annulus  rIn = rRamp − halfW  ..  rRamp + halfW
 *     → the CENTRAL VOID (r < rIn) is empty at every height
 *
 * So a full disc of radius `rIn` at a storey height fills the void and can never
 * overlap the ramp horizontally. That disc IS the floor. And because the spiral
 * is a single continuous height field, it passes height `floorY` at exactly one
 * angle per revolution — `exitAngleAt()` — where the ramp's inner edge and the
 * disc's rim meet at EQUAL height. That is the logical exit: no step, no gap.
 * Railings (spiral-inner + disc-rim) are cut open there so the player is not
 * fenced out of their own floor.
 */

/** Ramp half-width. Fixed: it sets the corridor the player walks in. */
const HALF_W = 0.95
/** Wall segment thickness — the inner wall face sits at `R − WALL_THICK/2`. */
const WALL_THICK = 0.5
/** Polygon resolution of the shell / spiral / rings. */
const SIDES = 40
/** Railing height above the deck it guards. */
const RAIL_H = 1.0
/** Half-angle of the railing gap at a floor's exit (rad). Wide enough that,
 *  after whole rail segments are dropped, the surviving hole still clears the
 *  player's 0.76 m diameter with room to spare. */
const EXIT_GAP = 0.45
/** Half-angle of the gap cut in the spiral's own inner rail at each exit. */
const SPIRAL_GAP = 0.35
/** Strips per floor disc (see `discSurfaces`). Drives both the walk surface and
 *  the visual slab's radius, so the timber you see matches the floor you feel. */
const DISC_STRIPS = 24

export interface MageTowerOpts {
  /** Shell radius (wall centre-line). Default 5.5. */
  R?: number
  /** Top of the stone wall (the roof sits on it). Default 11.5. */
  wallTopY?: number
  /** Height the spiral tops out at = the deck floor. Default 9.5. */
  yTop?: number
  /** Revolutions the spiral makes from the ground to `yTop`. Default 1.75. */
  revs?: number
  /** Doorway angle; the spiral also starts here. Default `Math.PI` (faces −X). */
  doorA?: number
  /** Real floor discs, as heights. Default `[3, 6]`. */
  floorYs?: number[]
  /** Hang `flag-mage` banners on the outside of the shell. Default false. */
  banner?: boolean
}

export interface MageTowerResult {
  /** The floor-disc heights actually built (sorted, validated). */
  floorYs: number[]
  /** Height of the top deck. */
  deckY: number
  /** Doorway angle used. */
  doorA: number
}

/** Everything derived from `MageTowerOpts` — resolved once so the builder and
 *  the tests agree on the same numbers. Pure: no THREE objects, no side effects. */
export interface TowerGeom {
  R: number
  wallTopY: number
  /** Ramp centre-line radius. */
  rRamp: number
  halfW: number
  /** Inner edge of the ramp === radius of the central void === floor-disc radius. */
  rIn: number
  yBase: number
  yTop: number
  theta0: number
  /** Total swept angle of the spiral. */
  dTheta: number
  revs: number
  doorA: number
  floorYs: number[]
  deckY: number
}

export const towerGeom = (opts: MageTowerOpts = {}): TowerGeom => {
  const R = opts.R ?? 5.5
  const wallTopY = opts.wallTopY ?? 11.5
  const yTop = opts.yTop ?? 9.5
  const revs = opts.revs ?? 1.75
  const doorA = opts.doorA ?? Math.PI
  const yBase = 0
  // The ramp's outer edge hugs the inner wall face; everything else follows.
  const rRamp = R - WALL_THICK / 2 - HALF_W
  const rIn = rRamp - HALF_W
  const floorYs = (opts.floorYs ?? [3, 6])
    .filter((y) => y > yBase + 1 && y < yTop - 1)
    .slice()
    .sort((a, b) => a - b)
  return { R, wallTopY, rRamp, halfW: HALF_W, rIn, yBase, yTop, theta0: doorA, dTheta: revs * Math.PI * 2, revs, doorA, floorYs, deckY: yTop }
}

/** The (unwrapped) spiral angle at which the ramp stands exactly at height `y` —
 *  i.e. where a floor disc at `y` meets the ramp at equal height. This is the
 *  storey's exit. Inverse of the spiral's linear height field. */
export const exitAngleAt = (y: number, g: TowerGeom): number =>
  g.theta0 + ((y - g.yBase) / (g.yTop - g.yBase)) * g.dTheta

/** Smallest absolute difference between two angles, wrapped to [0, π]. */
const angDiff = (a: number, b: number): number => {
  let d = Math.abs(a - b) % (Math.PI * 2)
  if (d > Math.PI) d = Math.PI * 2 - d
  return d
}

/** Orient `mesh` so its local +X axis points along `ex` and its local +Z axis
 *  lies along the component of `ezHint` perpendicular to `ex` (its +Y falls out
 *  as the remaining orthogonal axis). Lets a BoxGeometry be laid down along an
 *  arbitrary 3D direction — used for pitched spiral treads and tangential wall
 *  segments that a single `rotation.y` cannot express. */
export const orientBox = (mesh: THREE.Mesh, ex: THREE.Vector3, ezHint: THREE.Vector3): void => {
  const X = ex.clone().normalize()
  const Z = ezHint.clone().addScaledVector(X, -ezHint.dot(X)).normalize()
  const Y = new THREE.Vector3().crossVectors(Z, X).normalize()
  mesh.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z))
}

/**
 * Tile a horizontal DISC with axis-aligned `WalkSurface` strips.
 *
 * `WalkSurface` is an AABB, so a round floor has to be approximated. The old top
 * deck used ONE big square (half 3.6 around a 3.35 void) — its corners reach
 * r ≈ 5.1, deep into the ramp annulus, which makes `ceilingHeightAt` think there
 * is a floor directly over the ramp and head-caps anyone jumping on it.
 *
 * Strips fix that: `strips` rectangles across x, each as deep as the circle is at
 * the strip's MIDPOINT. Midpoint (rather than the strip's outer |x|) is the point
 * — it balances the error instead of accumulating it, giving at most ~s/2 of
 * overshoot past `r` at a strip corner and ~s/2 of shortfall on the diagonals
 * (s = strip width). Callers pass `r` a hair LARGER than the void so even the
 * shortfall still laps over the ramp's inner edge: that guarantees there is no
 * unwalkable ring between disc and ramp for the player to drop through.
 */
export const discSurfaces = (
  surfaces: WalkSurface[], cx: number, cz: number, r: number, y: number, strips = DISC_STRIPS
): void => {
  const s = (2 * r) / strips
  for (let i = 0; i < strips; i++) {
    const xm = -r + (i + 0.5) * s
    const hz = Math.sqrt(Math.max(0, r * r - xm * xm))
    if (hz < 1e-3) continue
    surfaces.push({ x0: cx + xm - s / 2, z0: cz - hz, x1: cx + xm + s / 2, z1: cz + hz, yAt0: y, yAt1: y, axis: 'x' })
  }
}

/**
 * A guard rail ring around a floor disc, open at `gapA`.
 *
 * The colliders are HEIGHT-AWARE (`y0: deckY, y1: deckY + RAIL_H`, the
 * `buildLoft` pattern) — a full-height ring here would wall off the ground floor
 * and every ramp turn that passes the same radius. Because it is height-aware it
 * only bites while the player's body straddles that one storey, which is exactly
 * "the rail of THIS floor".
 */
const railRing = (
  group: THREE.Group, colliders: Aabb[], cx: number, cz: number,
  r: number, deckY: number, gapA: number, mat: THREE.Material, postMat: THREE.Material
): void => {
  const n = Math.round(SIDES / 2)
  const chord = 2 * r * Math.sin(Math.PI / n) + 0.06
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2
    if (angDiff(a, gapA) < EXIT_GAP) continue // the storey's exit — never fence it
    const wx = cx + Math.cos(a) * r, wz = cz + Math.sin(a) * r
    const tx = -Math.sin(a), tz = Math.cos(a)
    const nx = Math.cos(a), nz = Math.sin(a)
    const seg = box(group, null, wx, deckY + RAIL_H - 0.1, wz, chord, 0.09, 0.09, mat) // top rung
    orientBox(seg, new THREE.Vector3(tx, 0, tz), new THREE.Vector3(nx, 0, nz))
    const mid = box(group, null, wx, deckY + RAIL_H * 0.5, wz, chord, 0.07, 0.07, mat) // mid rung
    orientBox(mid, new THREE.Vector3(tx, 0, tz), new THREE.Vector3(nx, 0, nz))
    if (i % 2 === 0) box(group, null, wx, deckY + RAIL_H / 2, wz, 0.1, RAIL_H, 0.1, postMat)
    const xs: number[] = [], zs: number[] = []
    for (const sL of [-chord / 2, chord / 2]) for (const sT of [-0.07, 0.07]) {
      xs.push(wx + tx * sL + nx * sT); zs.push(wz + tz * sL + nz * sT)
    }
    colliders.push({
      x0: Math.min(...xs), z0: Math.min(...zs), x1: Math.max(...xs), z1: Math.max(...zs),
      y0: deckY, y1: deckY + RAIL_H
    })
  }
}

/** Continuous ROUND spiral ramp: many short WalkSurface segments winding up the
 *  inside of the tower wall from `yBase`→`yTop` over `revs` revolutions (a fine
 *  polygon spiral, `segPerRev` segments per turn, so it reads as round). Each
 *  segment's linear height field is FITTED to pass through the exact spiral
 *  height at both of its join angles, so consecutive segments agree precisely at
 *  their shared join — the player climbs smoothly with no steps or gaps from the
 *  ground to the top. Also lays pitched wooden plank treads + an inner railing
 *  (visual only). The ramp centre-line rides at radius `rRamp`; its outer edge
 *  (`rRamp+halfW`) hugs the inner wall face, its inner edge (`rRamp−halfW`) opens
 *  onto the central stairwell void.
 *
 *  `railGapAngles` are UNWRAPPED spiral angles (same frame as `theta0 + t·dTheta`,
 *  NOT mod 2π): the inner rail is omitted within ±`SPIRAL_GAP` of each, so the
 *  player can step sideways off the ramp onto the floor disc waiting there. Using
 *  unwrapped angles matters — a wrapped compare would also punch a hole in the
 *  rail on every OTHER revolution that passes the same compass bearing. */
export const spiralRamp = (
  group: THREE.Group, surfaces: WalkSurface[],
  cx: number, cz: number, rRamp: number, halfW: number,
  yBase: number, yTop: number, theta0: number, revs: number, segPerRev: number,
  treadMat: THREE.Material, railMat: THREE.Material,
  railGapAngles: number[] = []
): void => {
  const N = Math.max(1, Math.round(revs * segPerRev))
  const dTheta = revs * Math.PI * 2
  const dY = yTop - yBase
  const rIn = rRamp - halfW
  const inGap = (t: number): boolean => railGapAngles.some((g) => Math.abs(t - g) < SPIRAL_GAP)
  const pt = (r: number, t: number): [number, number] => [cx + Math.cos(t) * r, cz + Math.sin(t) * r]
  for (let i = 0; i < N; i++) {
    const ta = theta0 + (i / N) * dTheta
    const tb = theta0 + ((i + 1) / N) * dTheta
    const tm = (ta + tb) / 2
    const ya = yBase + (i / N) * dY
    const yb = yBase + ((i + 1) / N) * dY
    const [ax, az] = pt(rRamp, ta)
    const [bx, bz] = pt(rRamp, tb)
    const nx = Math.cos(tm), nz = Math.sin(tm) // radial (width) direction at the segment mid
    // AABB of the width-inflated segment quad
    const xs: number[] = [], zs: number[] = []
    for (const [px, pz] of [[ax, az], [bx, bz]] as Array<[number, number]>) {
      for (const w of [-halfW, halfW]) { xs.push(px + nx * w); zs.push(pz + nz * w) }
    }
    const X0 = Math.min(...xs), X1 = Math.max(...xs), Z0 = Math.min(...zs), Z1 = Math.max(...zs)
    const tx = bx - ax, tz = bz - az
    const axis: 'x' | 'z' = Math.abs(tx) >= Math.abs(tz) ? 'x' : 'z'
    // Fit the AABB-wide linear height field so it evaluates to ya at join A and yb
    // at join B (in the segment's dominant axis), independent of the width
    // inflation — this is what makes adjacent segments meet exactly at their join.
    const ca = axis === 'x' ? ax : az
    const cb = axis === 'x' ? bx : bz
    const A0 = axis === 'x' ? X0 : Z0
    const A1 = axis === 'x' ? X1 : Z1
    const denom = Math.abs(cb - ca) > 1e-4 ? cb - ca : (cb - ca >= 0 ? 1e-4 : -1e-4)
    const m = (yb - ya) / denom
    surfaces.push({ x0: X0, z0: Z0, x1: X1, z1: Z1, yAt0: ya + m * (A0 - ca), yAt1: ya + m * (A1 - ca), axis })
    // pitched plank tread
    const mx = (ax + bx) / 2, mz = (az + bz) / 2, my = (ya + yb) / 2
    const len = Math.hypot(tx, tz)
    const L3 = Math.hypot(len, yb - ya) * 1.08
    const tread = box(group, null, mx, my - 0.08, mz, L3, 0.16, 2 * halfW, treadMat)
    orientBox(tread, new THREE.Vector3(tx, yb - ya, tz), new THREE.Vector3(nx, 0, nz))
    // inner railing: a rail rung along the tangent + a post every other join —
    // opened up at each storey exit so the floor disc is actually reachable
    if (inGap(tm)) continue
    const [rx, rz] = pt(rIn, tm)
    const rail = box(group, null, rx, my + 0.9, rz, L3, 0.09, 0.09, railMat)
    orientBox(rail, new THREE.Vector3(tx, yb - ya, tz), new THREE.Vector3(nx, 0, nz))
    if (i % 2 === 0 && !inGap(ta)) {
      const [px, pz] = pt(rIn, ta)
      box(group, null, px, ya + 0.45, pz, 0.09, 0.9, 0.09, railMat)
    }
  }
}

/**
 * Raise a round, Xardas-style stone mage tower centred on (cx, cz).
 *
 * Structure, bottom to top:
 *  - a paved ground disc filling the shell (the tower HAS a floor at y=0),
 *  - a cylindrical stone shell with an arched doorway at `doorA`,
 *  - a central wooden column, full-height collider, that the spiral winds around,
 *  - one continuous spiral ramp, ground → `yTop`,
 *  - a real timber floor DISC at every `floorYs` height, each with a rail ring
 *    opened at the angle where the ramp arrives at that height,
 *  - a top deck at `yTop` (same disc treatment) under a conical roof,
 *  - a brazier per level, and optional `flag-mage` banners on the shell.
 *
 * Height budget with the defaults: ground 0→3, floor 3→6, floor 6→9.5. Every
 * storey clears 3 m, far more than the player's 1.8 m, and far more than
 * `surfaceHeightAt`'s 0.45 m `stepUp` — so no floor can ever be mistaken for the
 * one above or below it, and the disc heights stay unambiguous.
 */
export const buildMageTower = (
  group: THREE.Group, colliders: Aabb[], surfaces: WalkSurface[], cx: number, cz: number,
  opts: MageTowerOpts = {}
): MageTowerResult => {
  const g = towerGeom(opts)
  const { R, wallTopY, rRamp, halfW, rIn, yBase, yTop, theta0, dTheta, revs, doorA, floorYs } = g
  // dedicated arcane-masonry texture (see scripts/textures/mage-tower.mjs) —
  // sized off each surface's own real width/height so the 40 wall segments,
  // buttress ribs and lintel all read as one consistent stone density
  const stone = (w: number, h: number): THREE.Material => texFor('mage-tower-wall', w, h, 2.0)
  const stoneBase = (w: number, h: number): THREE.Material => texFor('mage-tower-base', w, h, 2.0)
  const wood = tiledMaterial('wood-plank', 3, 3)
  const woodDark = tiledMaterial('wood-dark', 2, 2)

  const doorHalf = 0.26 // half-angle of the doorway opening
  const doorTop = 3.0
  const chord = 2 * R * Math.sin(Math.PI / SIDES) + 0.1

  // ── the GROUND: a paved disc filling the whole shell, so the tower reads as a
  //    room and not as a ramp hanging over the void. The base plane (y = 0) is
  //    already walkable, this gives it a surface to be. ──
  const groundSlab = new THREE.Mesh(new THREE.CylinderGeometry(R - WALL_THICK / 2, R - WALL_THICK / 2, 0.12, SIDES), tiledMaterial('floor-paving', 4, 4))
  groundSlab.position.set(cx, 0.02, cz)
  group.add(groundSlab)

  // ── outer round stone wall — thin tangential segments (arched over the door),
  //    each with a tight AABB collider so the player can't pass through ──
  for (let i = 0; i < SIDES; i++) {
    const a = (i / SIDES) * Math.PI * 2
    const inDoor = angDiff(a, doorA) < doorHalf
    const wx = cx + Math.cos(a) * R, wz = cz + Math.sin(a) * R
    const tx = -Math.sin(a), tz = Math.cos(a) // tangent
    const nx = Math.cos(a), nz = Math.sin(a) // radial
    const y0 = inDoor ? doorTop : 0
    const h = wallTopY - y0
    if (h <= 0.01) continue
    const seg = box(group, null, wx, y0 + h / 2, wz, chord, h, WALL_THICK, stone(chord, h))
    orientBox(seg, new THREE.Vector3(tx, 0, tz), new THREE.Vector3(nx, 0, nz))
    const cxs: number[] = [], czs: number[] = []
    for (const sL of [-chord / 2, chord / 2]) for (const sT of [-WALL_THICK / 2, WALL_THICK / 2]) {
      cxs.push(wx + tx * sL + nx * sT); czs.push(wz + tz * sL + nz * sT)
    }
    colliders.push({
      x0: Math.min(...cxs), z0: Math.min(...czs), x1: Math.max(...cxs), z1: Math.max(...czs),
      wall: true,
      ...(inDoor ? { y0: doorTop, y1: wallTopY } : {})
    })
  }
  // battered stone base course (wider + shorter ring for a heavy footing)
  for (let i = 0; i < SIDES; i++) {
    const a = (i / SIDES) * Math.PI * 2
    if (angDiff(a, doorA) < doorHalf) continue
    const wx = cx + Math.cos(a) * (R + 0.18), wz = cz + Math.sin(a) * (R + 0.18)
    const seg = box(group, null, wx, 0.75, wz, chord + 0.12, 1.5, WALL_THICK + 0.35, stoneBase(chord + 0.12, 1.5))
    orientBox(seg, new THREE.Vector3(-Math.sin(a), 0, Math.cos(a)), new THREE.Vector3(Math.cos(a), 0, Math.sin(a)))
  }
  // buttress ribs (a few vertical stone ribs breaking up the silhouette)
  for (let r = 0; r < 6; r++) {
    const a = (r / 6) * Math.PI * 2 + Math.PI / 6
    if (angDiff(a, doorA) < doorHalf + 0.15) continue
    const wx = cx + Math.cos(a) * (R + 0.22), wz = cz + Math.sin(a) * (R + 0.22)
    const rib = box(group, null, wx, wallTopY / 2, wz, 0.5, wallTopY, 0.5, stone(0.5, wallTopY))
    orientBox(rib, new THREE.Vector3(-Math.sin(a), 0, Math.cos(a)), new THREE.Vector3(Math.cos(a), 0, Math.sin(a)))
  }
  // arched doorway lintel spanning the opening
  const dlx = cx + Math.cos(doorA) * R, dlz = cz + Math.sin(doorA) * R
  const lintelW = 2 * R * Math.sin(doorHalf) + chord
  const lintel = box(group, null, dlx, doorTop + 0.35, dlz, lintelW, 0.7, WALL_THICK + 0.2, stone(lintelW, 0.7))
  orientBox(lintel, new THREE.Vector3(-Math.sin(doorA), 0, Math.cos(doorA)), new THREE.Vector3(Math.cos(doorA), 0, Math.sin(doorA)))

  // ── central wooden support column (the spiral winds around it) + a slim,
  //    FULL-height collider: it is solid on every storey ──
  const col = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.62, wallTopY, 12), woodDark)
  col.position.set(cx, wallTopY / 2, cz)
  group.add(col)
  colliders.push({ x0: cx - 0.55, z0: cz - 0.55, x1: cx + 0.55, z1: cz + 0.55 })

  // ── the storeys: a REAL floor disc per level, plus the top deck ──
  // `rDisc` is the void radius nudged out by `rimLap`. The nudge is deliberate:
  // `discSurfaces` under-covers the diagonals by ~s/2, and the lap guarantees
  // even that shortfall still reaches the ramp's inner edge, so there is no
  // walkable gap for the player to fall through when stepping off the ramp.
  const rimLap = 0.12
  const rDisc = rIn + rimLap
  const levels = [...floorYs, yTop]
  const exits = levels.map((y) => exitAngleAt(y, g))
  const rRail = rIn - 0.10 // just inside the void, clear of the ramp treads

  levels.forEach((floorY, li) => {
    const isDeck = floorY === yTop
    const exitU = exits[li]! // unwrapped (spiral frame)
    const exitA = ((exitU % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) // compass bearing

    // visual slab — sized to the surface's true outer reach (~rDisc + s/2) so the
    // walkable rim and the timber you can see line up
    const rSlab = rDisc + rDisc / DISC_STRIPS
    const slab = new THREE.Mesh(new THREE.CylinderGeometry(rSlab, rSlab, 0.2, SIDES), wood)
    slab.position.set(cx, floorY - 0.1, cz)
    group.add(slab)
    // joists + a rim ring under it, carried by the column — so it doesn't float
    for (let j = 0; j < 6; j++) {
      const a = (j / 6) * Math.PI * 2
      const jm = box(group, null, cx + Math.cos(a) * (rSlab / 2), floorY - 0.3, cz + Math.sin(a) * (rSlab / 2), rSlab, 0.2, 0.18, woodDark)
      orientBox(jm, new THREE.Vector3(Math.cos(a), 0, Math.sin(a)), new THREE.Vector3(-Math.sin(a), 0, Math.cos(a)))
    }
    for (let j = 0; j < SIDES / 2; j++) {
      const a = (j / (SIDES / 2)) * Math.PI * 2
      const rc = 2 * (rSlab - 0.1) * Math.sin(Math.PI / (SIDES / 2)) + 0.04
      const rg = box(group, null, cx + Math.cos(a) * (rSlab - 0.1), floorY - 0.3, cz + Math.sin(a) * (rSlab - 0.1), rc, 0.18, 0.14, woodDark)
      orientBox(rg, new THREE.Vector3(-Math.sin(a), 0, Math.cos(a)), new THREE.Vector3(Math.cos(a), 0, Math.sin(a)))
    }

    // the walkable floor itself
    discSurfaces(surfaces, cx, cz, rDisc, floorY)
    // rim rail, open at the exit
    railRing(group, colliders, cx, cz, rRail, floorY, exitA, woodDark, woodDark)

    // light: a small brazier on the far side from the exit, so it never stands
    // in the doorway you walk through
    const ba = exitA + Math.PI
    const bx = cx + Math.cos(ba) * (rRail - 0.9), bz = cz + Math.sin(ba) * (rRail - 0.9)
    const lvl = new THREE.Group()
    lvl.position.y = floorY
    group.add(lvl)
    box(lvl, null, bx, 0.25, bz, 0.5, 0.5, 0.5, stoneBase(0.5, 0.5)) // brazier bowl
    buildFire(lvl, bx, bz + 0.0, 0.32)
    if (!isDeck) lightPool(lvl, cx, cz, rDisc * 0.9, 0xffb060, 0.16) // gentle floor-wide fill
  })

  // ── the continuous round spiral itself; its inner rail is cut open at every
  //    storey exit (unwrapped angles — one hole per storey, not per bearing) ──
  spiralRamp(group, surfaces, cx, cz, rRamp, halfW, yBase, yTop, theta0, revs, SIDES, wood, woodDark, exits)

  // ground-floor light (the base plane is the ground floor — it gets a brazier too)
  {
    const ba = theta0 + Math.PI * 0.6
    const bx = cx + Math.cos(ba) * (rRail - 0.9), bz = cz + Math.sin(ba) * (rRail - 0.9)
    box(group, null, bx, 0.25, bz, 0.5, 0.5, 0.5, stoneBase(0.5, 0.5))
    buildFire(group, bx, bz, 0.32)
  }

  // conical roof sized to the round wall
  const roof = new THREE.Mesh(new THREE.ConeGeometry(R + 0.7, 3.4, SIDES), tiledMaterial('roof-shingle', 3, 2))
  roof.position.set(cx, wallTopY + 1.7, cz)
  group.add(roof)

  // ── banners: the guild colours on the outside of the shell, one over the door
  //    and one on the far side, so the tower reads as a mage tower from either
  //    approach. Mirrors the per-house profession flags in dreamisWorld. ──
  if (opts.banner) {
    const bmat = tiledMaterial('flag-mage', 1, 1)
    bmat.side = THREE.DoubleSide
    const bw = 1.6, bh = 2.5, topY = 7.0
    for (const a of [doorA, doorA + Math.PI]) {
      const nx = Math.cos(a), nz = Math.sin(a)
      const tx = -Math.sin(a), tz = Math.cos(a)
      // cross-arm holding the cloth proud of the wall face + a gold finial
      const arm = box(group, null, cx + nx * (R + 0.15), topY + 0.16, cz + nz * (R + 0.15), 0.1, 0.1, 0.8, woodDark)
      orientBox(arm, new THREE.Vector3(tx, 0, tz), new THREE.Vector3(nx, 0, nz))
      box(group, null, cx + nx * (R + 0.3), topY + 0.3, cz + nz * (R + 0.3), 0.16, 0.22, 0.16, stoneBase(0.16, 0.22))
      const banner = new THREE.Mesh(new THREE.PlaneGeometry(bw, bh), bmat)
      banner.position.set(cx + nx * (R + 0.3), topY - bh / 2, cz + nz * (R + 0.3))
      // +X along −tangent so the derived +Y comes out UP (cross(radial, −tangent));
      // +Z ends up radial-outward, i.e. the cloth faces away from the tower
      orientBox(banner, new THREE.Vector3(-tx, 0, -tz), new THREE.Vector3(nx, 0, nz))
      group.add(banner)
    }
  }

  return { floorYs: floorYs.slice(), deckY: yTop, doorA }
}
