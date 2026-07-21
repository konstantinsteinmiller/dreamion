import * as THREE from 'three'
import type { G2Prop } from './kit'
import { grp, box, tex, texD, texFor, flat } from './kit'
import { tiledMaterial, cutoutMaterial } from '@/dream/textures'
import type { Aabb, WalkSurface } from '@/dream/worldKit'

/**
 * The COLOSSEUM ARENA — a round fighting pit inside an amphitheatre bowl:
 * three stepped spectator rows rising outward, twin staircases flanking the
 * entrance up to the seating, stool rows on every tier, a tall arched
 * entrance tunnel under the seats with a working PORTCULLIS (the scene drops
 * it when a fight starts and raises it on victory), and a pilaster-and-band
 * upper facade. Plus the challenge POSTSIGN.
 *
 * WALKABILITY: the seating rows step 0.4 m — UNDER the engine's 0.45 stepUp —
 * so spectators walk freely up/down the whole bowl and the rows need NO riser
 * colliders. (The previous 0.85 m tiers needed full-height riser rings, which
 * crossed the entrance tunnel — the "invisible wall" — and clipped the stair
 * landings — the "fall off the last step". Keep rows ≤ stepUp.)
 *
 * Z-FIGHT RULE (worldKit SKIN): every joint INTERPENETRATES.
 */

// ── dimensions (shared with beastiaryWorld + the scene's gate logic) ──
export const ARENA_HALF = 18.6
const R_PIT = 13.7 // pit floor radius (runs under the podium wall)
const R_IN = 13.6 // podium wall centre radius
const IN_T = 0.7
export const ARENA_GATE_HALF = 3.1 // entrance tunnel half-width (+z side)
/** The PORTCULLIS: the scene animates `arena-portcullis` between y 0 (closed)
 *  and `openY`, and swaps the blocking collider in/out. */
export const ARENA_PORTCULLIS = { z: 17.6, half: ARENA_GATE_HALF - 0.15, height: 3.8, openY: 3.0 }

/** Three spectator rows, each 0.4 m up (≤ stepUp — freely walkable, see above).
 *  Row 1 doubles as the entrance-tunnel roof, so the tunnel is 2.8 m tall. */
const TIERS = [
  { r0: 13.6, r1: 15.2, y: 2.8 },
  { r0: 15.2, r1: 16.8, y: 3.2 },
  { r0: 16.8, r1: 18.2, y: 3.6 }
] as const
const TOP_Y = TIERS[2].y // 3.6
const IN_H = TIERS[0].y + 0.85 // podium parapet: chest-high above row 1 (3.65)
const R_OUT = 18.2
const OUT_T = 0.8
const PARA_H = 1.15 // outer parapet above row 3
const PIL_TOP = 6.5 // upper facade tops

// twin entry stairs flanking the tunnel (axis-aligned, land on row 3)
const ESTAIR_X = ARENA_GATE_HALF + 2.35 // centreline |x|
const ESTAIR_W = 2.2
const ESTAIR_ZTOP = 16.6
const ESTAIR_ZBOT = 23.0
// the whole frontage (gate + both stairs) is one opening in the drum arcs
const FRONT_ARC = 0.43

const GATE_ARC_IN = Math.asin(ARENA_GATE_HALF / R_IN) + 0.05

/** Signed smallest difference between two angles. */
const angDiff = (a: number, b: number): number => {
  let d = a - b
  while (d > Math.PI) d -= 2 * Math.PI
  while (d < -Math.PI) d += 2 * Math.PI
  return d
}

/** Open-ended cylinder-side arc (θ like THREE: x=r·sinθ, z=r·cosθ, θ=0 → +z). */
const arcWall = (
  g: THREE.Object3D, r: number, y0: number, y1: number,
  thetaStart: number, thetaLength: number, mat: THREE.Material, seg = 48
): THREE.Mesh => {
  const geo = new THREE.CylinderGeometry(r, r, y1 - y0, seg, 1, true, thetaStart, thetaLength)
  const mesh = new THREE.Mesh(geo, mat)
  mesh.position.y = (y0 + y1) / 2
  g.add(mesh)
  return mesh
}

const stoneMat = (repX: number, repY: number): THREE.Material => {
  const m = (tiledMaterial('colosseum-stone', repX, repY) as THREE.MeshBasicMaterial).clone()
  m.side = THREE.DoubleSide
  return m
}

const buildArena = (): THREE.Group => {
  const g = grp()

  // ── the pit: a round paved floor with the barest lip ──
  {
    const fl = new THREE.Mesh(new THREE.CylinderGeometry(R_PIT, R_PIT, 0.08, 48), texFor('floor-paving', R_PIT * 2, R_PIT * 2, 1.5))
    fl.position.y = 0.05
    g.add(fl)
  }
  // paved tunnel floor (stone all the way in)
  box(g, 0, 0.045, 16.1, ARENA_GATE_HALF * 2 + 0.9, 0.07, 6.9, texFor('floor-paving', ARENA_GATE_HALF * 2, 6.9, 1.5))

  // ── podium wall around the pit (gate arc open) ──
  arcWall(g, R_IN, 0.01, IN_H, GATE_ARC_IN, Math.PI * 2 - 2 * GATE_ARC_IN, stoneMat(42, 1.7))
  arcWall(g, R_IN + 0.06, IN_H - 0.22, IN_H + 0.1, GATE_ARC_IN, Math.PI * 2 - 2 * GATE_ARC_IN, tiledMaterial('colosseum-stone', 48, 0.16))

  // ── the SEATING BOWL: three ring slabs + shallow riser faces ──
  for (let ti = 0; ti < TIERS.length; ti++) {
    const t = TIERS[ti]!
    const ringGeo = new THREE.RingGeometry(t.r0 - 0.15, t.r1 + 0.15, 48)
    const rm = (texFor('colosseum-stone', 9, 9, 2) as THREE.MeshBasicMaterial).clone()
    rm.side = THREE.DoubleSide
    const ring = new THREE.Mesh(ringGeo, rm)
    ring.rotation.x = -Math.PI / 2
    ring.position.y = t.y + ti * 0.001
    g.add(ring)
    if (ti < TIERS.length - 1) {
      arcWall(g, t.r1, t.y - 0.12, TIERS[ti + 1]!.y + 0.01, 0, Math.PI * 2, stoneMat(50, 0.3))
    }
  }
  // fascia under row 1's inner rim (tunnel-mouth edge)
  arcWall(g, TIERS[0].r0 + 0.35, TIERS[0].y - 0.34, TIERS[0].y + 0.02, 0, Math.PI * 2, tiledMaterial('colosseum-stone', 46, 0.2))

  // ── outer drum + parapet, one opening across the frontage ──
  arcWall(g, R_OUT, 0.01, TOP_Y + 0.02, FRONT_ARC, Math.PI * 2 - 2 * FRONT_ARC, stoneMat(56, 1.7))
  arcWall(g, R_OUT, TOP_Y - 0.1, TOP_Y + PARA_H, FRONT_ARC, Math.PI * 2 - 2 * FRONT_ARC, stoneMat(56, 0.5))

  // ── upper facade: pilasters + banners + top band ──
  const pilMat = texFor('colosseum-stone', 1.2, PIL_TOP - TOP_Y, 2)
  for (let i = 0; i < 14; i++) {
    const th = (i / 14) * Math.PI * 2 + Math.PI / 14
    if (Math.abs(angDiff(th, 0)) < FRONT_ARC + 0.08) continue
    const px = (R_OUT - 0.05) * Math.sin(th), pz = (R_OUT - 0.05) * Math.cos(th)
    box(g, px, (TOP_Y - 0.25 + PIL_TOP) / 2, pz, 0.6, PIL_TOP - TOP_Y + 0.25, 0.6, pilMat)
    if (i % 2 === 0) {
      const b = box(g, (R_OUT + 0.38) * Math.sin(th), 5.2, (R_OUT + 0.38) * Math.cos(th), 0.9, 1.7, 0.06, texD('banner-castle', 1, 1))
      b.rotation.y = th
    }
  }
  arcWall(g, R_OUT + 0.12, PIL_TOP - 0.35, PIL_TOP + 0.25, 0, Math.PI * 2, tiledMaterial('colosseum-stone', 52, 0.3))

  // ── STOOLS on every row (clear of the frontage) ──
  const wood = tex('wood-dark', 1, 1)
  const seat = texD('wall-planks', 1, 0.5)
  const stool = (r: number, th: number, ty: number): void => {
    const sx = r * Math.sin(th), sz = r * Math.cos(th)
    for (const [lx, lz] of [[-0.14, -0.14], [0.14, -0.14], [-0.14, 0.14], [0.14, 0.14]] as const) {
      box(g, sx + lx, ty + 0.14, sz + lz, 0.08, 0.42, 0.08, wood)
    }
    const s = box(g, sx, ty + 0.38, sz, 0.46, 0.09, 0.46, seat)
    s.rotation.y = th
  }
  const stoolRows: Array<[number, number, number]> = [[14.4, 14, TIERS[0].y], [16.0, 18, TIERS[1].y], [17.5, 22, TIERS[2].y]]
  for (const [r, n, ty] of stoolRows) {
    for (let i = 0; i < n; i++) {
      const th = (i / n) * Math.PI * 2 + Math.PI / n
      if (Math.abs(angDiff(th, 0)) < FRONT_ARC + 0.1) continue
      stool(r, th, ty)
    }
  }

  // ── entrance tunnel (2.8 m tall now): side walls, posts, lintel, gatehouse ──
  const tunnelMat = texFor('colosseum-stone', 6.9, TIERS[0].y, 2)
  for (const sx of [-1, 1]) {
    box(g, sx * (ARENA_GATE_HALF + 0.25), TIERS[0].y / 2 + 0.005, 15.9, 0.5, TIERS[0].y - 0.01, 6.9, tunnelMat)
    box(g, sx * (ARENA_GATE_HALF + 0.25), 2.2, 18.85, 0.62, 4.4, 0.62, wood) // gate posts
    box(g, sx * (ARENA_GATE_HALF + 0.92), 2.3, 18.1, 1.0, 4.6, 1.6, stoneMat(2, 3)) // frontage filler
  }
  box(g, 0, 4.1, 18.85, ARENA_GATE_HALF * 2 + 1.7, 0.62, 0.7, texD('wall-planks', 3, 1)) // lintel (raised — tall opening)
  box(g, 0, 5.45, 18.6, ARENA_GATE_HALF * 2 + 1.2, 2.9, 0.55, texFor('colosseum-stone', ARENA_GATE_HALF * 2, 2.9, 2)) // gatehouse → top band
  box(g, 0, 5.4, 18.95, 1.15, 1.8, 0.08, texD('banner-castle', 1, 1)) // entrance crest
  for (const sx of [-1, 1]) box(g, sx * (ARENA_GATE_HALF + 0.25), 4.3, 18.85, 0.3, 0.3, 0.3, flat(0xffb23a)) // braziers

  // ── the PORTCULLIS (scene-animated) + its guide grooves ──
  {
    const pc = new THREE.Group()
    pc.name = 'arena-portcullis'
    const iron = cutoutMaterial('portcullis', { doubleSide: true })
    const p = new THREE.Mesh(new THREE.PlaneGeometry(ARENA_PORTCULLIS.half * 2, ARENA_PORTCULLIS.height), iron)
    p.position.y = ARENA_PORTCULLIS.height / 2 + 0.02
    pc.add(p)
    box(pc, 0, 0.16, 0, ARENA_PORTCULLIS.half * 2, 0.22, 0.14, flat(0x2a2d33)) // heavy bottom bar
    pc.position.set(0, ARENA_PORTCULLIS.openY, ARENA_PORTCULLIS.z) // starts RAISED
    g.add(pc)
    for (const sx of [-1, 1]) box(g, sx * (ARENA_PORTCULLIS.half + 0.08), 3.4, ARENA_PORTCULLIS.z, 0.22, 6.8, 0.3, flat(0x3a3d44)) // grooves
  }

  // ── twin entry staircases up to row 3, with stringers on BOTH edges ──
  const stepMat = texFor('colosseum-stone', ESTAIR_W, 0.4, 2)
  const stringer = stoneMat(3, 2)
  for (const sx of [-1, 1]) {
    const STEPS = 9
    const run = ESTAIR_ZBOT - ESTAIR_ZTOP
    for (let i = 0; i < STEPS; i++) {
      const h = (TOP_Y * (i + 1)) / STEPS
      const zc = ESTAIR_ZBOT - (run * (i + 0.5)) / STEPS
      box(g, sx * ESTAIR_X, h / 2, zc, ESTAIR_W, h, run / STEPS + 0.05, stepMat)
    }
    for (const side of [-1, 1]) {
      box(g, sx * (ESTAIR_X + side * (ESTAIR_W / 2 + 0.12)), TOP_Y / 2 + 0.35, (ESTAIR_ZTOP + ESTAIR_ZBOT) / 2, 0.28, TOP_Y + 0.7, run + 0.7, stringer)
    }
    // FRONTAGE CLOSURE: the wall piece between the stair's outer stringer and
    // the drum's arc end — without it there is an open slot into the bowl
    // (structure-consistency check: every frontage edge overlaps a neighbour)
    box(g, sx * 7.4, (TOP_Y + PARA_H) / 2, 16.85, 1.75, TOP_Y + PARA_H - 0.02, 1.35, stoneMat(2, 3))
  }

  return g
}

// ── rotation helpers (same math as structures.ts) ──
const rp = (lx: number, lz: number, ox: number, oz: number, rot: number): [number, number] => {
  const c = Math.cos(rot), s = Math.sin(rot)
  return [ox + lx * c + lz * s, oz - lx * s + lz * c]
}
const xBox = (lx0: number, lz0: number, lx1: number, lz1: number, ox: number, oz: number, rot: number, y0?: number, y1?: number): Aabb => {
  const pts = ([[lx0, lz0], [lx1, lz0], [lx1, lz1], [lx0, lz1]] as [number, number][]).map(([x, z]) => rp(x, z, ox, oz, rot))
  const xs = pts.map((p) => p[0]), zs = pts.map((p) => p[1])
  return { x0: Math.min(...xs), z0: Math.min(...zs), x1: Math.max(...xs), z1: Math.max(...zs), y0, y1 }
}
const xRamp = (lx0: number, lz0: number, lx1: number, lz1: number, yLo0: number, yLo1: number, ox: number, oz: number, rot: number): WalkSurface => {
  const b = xBox(lx0, lz0, lx1, lz1, ox, oz, rot)
  const cx = (lx0 + lx1) / 2
  const p0 = rp(cx, lz0, ox, oz, rot)
  const p1 = rp(cx, lz1, ox, oz, rot)
  const axis: 'x' | 'z' = Math.abs(p1[0] - p0[0]) >= Math.abs(p1[1] - p0[1]) ? 'x' : 'z'
  const firstIsLow = axis === 'x' ? p0[0] <= p1[0] : p0[1] <= p1[1]
  return { x0: b.x0, z0: b.z0, x1: b.x1, z1: b.z1, yAt0: firstIsLow ? yLo0 : yLo1, yAt1: firstIsLow ? yLo1 : yLo0, axis }
}

export const arenaParts = (ox: number, oz: number, rot: number): { surfaces: WalkSurface[]; colliders: Aabb[] } => {
  const colliders: Aabb[] = []
  const surfaces: WalkSurface[] = []

  const ringChunks = (r: number, t: number, n: number, skip: (th: number) => boolean, y0?: number, y1?: number): void => {
    const arc = (Math.PI * 2 * r) / n
    const half = Math.max(t / 2 + 0.08, arc * 0.36)
    for (let i = 0; i < n; i++) {
      const th = (i / n) * Math.PI * 2
      if (skip(th)) continue
      const cx = r * Math.sin(th), cz = r * Math.cos(th)
      colliders.push(xBox(cx - half, cz - half, cx + half, cz + half, ox, oz, rot, y0, y1))
    }
  }

  // podium ring (pit side) — gap at the gate. NO riser colliders: the 0.4 m
  // rows are freely walkable (see the header note).
  ringChunks(R_IN, IN_T, 44, (th) => Math.abs(angDiff(th, 0)) < GATE_ARC_IN)
  // outer drum + parapet — one opening across the frontage
  ringChunks(R_OUT, OUT_T, 56, (th) => Math.abs(angDiff(th, 0)) < FRONT_ARC, 0, TOP_Y + PARA_H + 0.1)

  // tunnel side walls + frontage fillers + the gatehouse face (stops row
  // walkers strolling off the roof through the gate hole)
  for (const sx of [-1, 1]) {
    colliders.push(xBox(sx * (ARENA_GATE_HALF + 0.02), 12.6, sx * (ARENA_GATE_HALF + 0.56), 19.25, ox, oz, rot))
    colliders.push(xBox(sx * (ARENA_GATE_HALF + 0.44), 17.3, sx * (ARENA_GATE_HALF + 1.44), 18.9, ox, oz, rot))
  }
  colliders.push(xBox(-(ARENA_GATE_HALF + 0.6), 18.35, ARENA_GATE_HALF + 0.6, 18.9, ox, oz, rot, 2.6, PIL_TOP + 0.3))

  // seating-row walk-surfaces: 24 generous chunks per row (overlaps harmless —
  // adjacent rows differ by 0.4 ≤ stepUp, so every transition is walkable)
  for (const t of TIERS) {
    const rMid = (t.r0 + t.r1) / 2
    const arc = (Math.PI * 2 * rMid) / 24
    const half = Math.max((t.r1 - t.r0) / 2 + 0.3, arc * 0.6)
    for (let i = 0; i < 24; i++) {
      const th = (i / 24) * Math.PI * 2
      const cx = rMid * Math.sin(th), cz = rMid * Math.cos(th)
      const s = xBox(cx - half, cz - half, cx + half, cz + half, ox, oz, rot)
      surfaces.push({ x0: s.x0, z0: s.z0, x1: s.x1, z1: s.z1, yAt0: t.y, yAt1: t.y, axis: 'x' })
    }
  }

  // twin entry staircases: ramp + stringers on BOTH edges (no falling off the
  // open side — the previous single outer stringer left the inner edge bare)
  for (const sx of [-1, 1]) {
    surfaces.push(xRamp(sx * ESTAIR_X - ESTAIR_W / 2, ESTAIR_ZTOP - 0.6, sx * ESTAIR_X + ESTAIR_W / 2, ESTAIR_ZBOT, TOP_Y, 0, ox, oz, rot))
    for (const side of [-1, 1]) {
      colliders.push(xBox(sx * (ESTAIR_X + side * (ESTAIR_W / 2 + 0.02)), ESTAIR_ZTOP - 0.5, sx * (ESTAIR_X + side * (ESTAIR_W / 2 + 0.28)), ESTAIR_ZBOT + 0.4, ox, oz, rot))
    }
    colliders.push(xBox(sx * 6.5, 16.15, sx * 8.3, 17.55, ox, oz, rot)) // frontage closure wall
  }

  return { surfaces, colliders }
}

const buildArenaPostsign = (): THREE.Group => {
  const g = grp()
  const post = tex('wood-dark', 1, 2)
  for (const dx of [-1, 1]) box(g, dx * 0.85, 1.25, 0, 0.16, 2.5, 0.16, post)
  box(g, 0, 1.75, 0, 1.95, 1.05, 0.1, texD('wall-planks', 2, 1))
  box(g, 0, 2.38, 0, 2.15, 0.12, 0.26, tex('wood-dark', 2, 1))
  for (const [nx, ny, w, h] of [[-0.55, 1.85, 0.42, 0.5], [0.1, 1.7, 0.5, 0.6], [0.62, 1.9, 0.36, 0.44]] as const) {
    box(g, nx, ny, 0.04, w, h, 0.04, flat(0xe8dcae))
  }
  return g
}

export const ARENA_PROPS: G2Prop[] = [
  {
    id: 'arena',
    name: 'Colosseum Arena',
    usage: 'A tiered amphitheatre — fight in the pit, watch from the rows.',
    kind: 'decor',
    category: 'houses',
    footprint: ARENA_HALF,
    structural: true,
    build: buildArena,
    parts: arenaParts
  },
  {
    id: 'arenaPostsign',
    name: 'Arena Postsign',
    usage: 'The arena challenge board — pick an opponent.',
    kind: 'mob',
    category: 'outdoor',
    footprint: 1.1,
    build: buildArenaPostsign
  }
]
