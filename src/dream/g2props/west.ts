import * as THREE from 'three'
import { tiledMaterial } from '../textures'
import { box, SKIN, type Aabb, type WalkSurface } from '../worldKit'
import type { G2Prop } from './kit'

/**
 * THE WEST TERRACE — Dreamis' second elevated district, a mirror of the eastern
 * RICH PLATEAU on the opposite (west) side of town. A raised stone deck at y 6,
 * reached through a broken hole in the west wall and a grand balustraded
 * staircase, dressed as a genteel PROMENADE: a marble fountain at its heart,
 * cobbled walks, benches, torchères, planters and heraldic banners.
 *
 * ENCLOSURE IS THE FIRST PRINCIPLE. The whole thing is built exactly the way the
 * east plateau proved out:
 *   • ONE solid full-footprint core collider fills the entire under-deck volume
 *     (y 0 → deck−0.4), so nothing can ever get beneath the deck or fall into a
 *     void; deck-walkers at y 6 skip it by the engine's height rule.
 *   • the deck is ONE continuous WalkSurface at y 6; the stair is three walkable
 *     ramp/landing surfaces meeting the deck edge with no seam.
 *   • a chest-high PARAPET collider rings EVERY deck edge, opening only at the
 *     stair mouth — and that mouth is sealed on both flanks by full-height stair
 *     cheek colliders, so the only way off the deck is down the stairs.
 *
 * Everything here is placed in WORLD space (this district is a one-off, not a
 * catalog prop), so the caller just folds the returned group / colliders /
 * surfaces straight into the town.
 */

// ── terrace footprint (world space) ──────────────────────────────────────────
const DECK_Y = 6 // deck height (matches the east plateau's PLAT_Y)
const W_X0 = -116 // far (west) deck edge
const W_X1 = -82 // town-facing (east) deck edge — the stairs meet the deck here
const W_Z0 = -56 // north deck edge
const W_Z1 = -16 // south deck edge
const DCx = (W_X0 + W_X1) / 2 // -99
const DCz = (W_Z0 + W_Z1) / 2 // -36

// ── the grand stair: rises WEST (town → deck), centred on the wall hole (z −36),
//    6 m wide. x grows toward town, so the HIGH-x end is the ground and the
//    LOW-x end (the deck lip) is the top. ──
const S_XG = -70 // ground foot (y 0), just west of the wall hole
const S_M0 = -75 // landing, ground side (y 3)
const S_M1 = -77 // landing, deck side (y 3)
const S_XD = W_X1 // deck lip (y 6) === -82
const S_ZL = -39 // stair south flank (HOLE_Z − 3)
const S_ZR = -33 // stair north flank (HOLE_Z + 3)
const S_W = S_ZR - S_ZL // 6

/** Ramp height at world-x along the stair centre-line (0 at the foot → 6 at the
 *  deck lip, flat 3 across the mid landing). */
const rampY = (x: number): number =>
  x >= S_XG ? 0
    : x >= S_M0 ? ((S_XG - x) / (S_XG - S_M0)) * 3
      : x >= S_M1 ? 3
        : x >= S_XD ? 3 + ((S_M1 - x) / (S_M1 - S_XD)) * 3
          : 6

export interface WestBuild {
  group: THREE.Group
  colliders: Aabb[]
  surfaces: WalkSurface[]
}

/**
 * Build the west terrace. `catalog` is ALL_G2_PROPS — the promenade dressing is
 * assembled from existing catalog builders (fountain, torchères, benches,
 * planters, banners, obelisk) looked up by id, so no prop art is duplicated.
 * `wallX` / `holeZ` / `holeW` describe the wall hole this deck is entered through
 * (for the visual jamb dressing only — the wall collision is the town's own).
 */
export const buildWestPlateau = (
  catalog: readonly G2Prop[],
  opts: { wallX: number; holeZ: number; holeW: number } = { wallX: -68, holeZ: -36, holeW: 5 }
): WestBuild => {
  const group = new THREE.Group()
  const colliders: Aabb[] = []
  const surfaces: WalkSurface[] = []
  const { wallX, holeZ, holeW } = opts

  const tinted = (name: string, rw: number, rh: number, c: number): THREE.Material => {
    const m = (tiledMaterial(name, rw, rh) as THREE.MeshBasicMaterial).clone()
    m.color.setHex(c)
    return m
  }
  const stoneLight = tinted('wall-stone', 1, 1, 0xc6c2b8)
  const cheekMat = tiledMaterial('wall-stone', 1, 2)
  const stepMat = tinted('wall-stone', 4, 1, 0xe6e2d8)
  const stoneMat = tiledMaterial('wall-stone', 2, 2)

  const place = (id: string, x: number, z: number, ry = 0, y = DECK_Y): THREE.Group | null => {
    const prop = catalog.find((p) => p.id === id)
    if (!prop) return null
    let g: THREE.Group | null = null
    try { g = prop.build() } catch { g = null } // a mid-edit catalog prop must not sink the town
    if (!g) return null
    g.position.set(x, y, z)
    g.rotation.y = ry
    group.add(g)
    return g
  }

  // ── the WALL HOLE dressing (visual only; the wall runs carry the collision).
  //    Dressed stone jamb piers + a relieving lintel so the breakthrough reads
  //    deliberate, exactly like the east plateau's hole. ──
  for (const s of [-1, 1]) {
    const jz = holeZ + s * (holeW / 2 + 0.5)
    box(group, null, wallX, 2.3, jz, 2.2, 4.6, 1.1, stoneLight)
    box(group, null, wallX, 4.72, jz, 2.4, 0.44, 1.3, stoneLight)
  }
  box(group, null, wallX, 4.49, holeZ, 1.9, 0.88, holeW + 1.2, stoneLight) // relieving lintel

  // ── the cobble PATH from the hole west to the stair foot ──
  const path = new THREE.Mesh(new THREE.PlaneGeometry(wallX - S_XG + 2, 5), tiledMaterial('cobble', 3, 4))
  path.rotation.x = -Math.PI / 2
  path.position.set((wallX + S_XG) / 2, 0.05, holeZ) // ground between the hole and the stairs
  group.add(path)

  // ══ THE GRAND STAIR ════════════════════════════════════════════════════════
  // three walk surfaces (lower flight ramp / mid landing / upper flight ramp),
  // drawn over solid masonry steps beneath. x0<x1 always; y is high at the deck.
  surfaces.push({ x0: S_M0, z0: S_ZL, x1: S_XG, z1: S_ZR, yAt0: 3, yAt1: 0, axis: 'x' }) // lower flight
  surfaces.push({ x0: S_M1, z0: S_ZL, x1: S_M0, z1: S_ZR, yAt0: 3, yAt1: 3, axis: 'x' }) // landing
  surfaces.push({ x0: S_XD, z0: S_ZL, x1: S_M1, z1: S_ZR, yAt0: 6, yAt1: 3, axis: 'x' }) // upper flight

  // solid stone treads following the ramp (VISUAL — pushes no colliders; the
  // stair's only colliders are the cheeks + the deck core, so the treads can
  // never catch a climber). Each slab's flat top sits a hair under the ramp.
  {
    const n = 26, x0 = S_XD, dep = (S_XG - S_XD) / n
    for (let i = 0; i < n; i++) {
      const xc = x0 + dep * (i + 0.5)
      const top = rampY(xc - dep / 2) - SKIN // ramp height at the step's high (deck-ward) edge
      if (top > 0.03) box(group, null, xc, top / 2, holeZ, dep + 0.05, top, S_W + 0.2, stepMat)
    }
    // the mid-landing block (top just under the walk height)
    box(group, null, (S_M0 + S_M1) / 2, (3 - SKIN) / 2, holeZ, S_M0 - S_M1 + 0.1, 3 - SKIN, S_W + 0.2, stoneMat)
  }

  // balustraded cheeks: stepped stringers + ball finials, both flanks. `sz` is
  // the flank centre-line (just outside the 6 m run).
  for (const sz of [S_ZL - 0.175, S_ZR + 0.175]) {
    for (let x = S_XD; x < S_XG; x += 1) {
      const h = rampY(Math.min(x + 0.5, S_XG)) + 0.55
      const d = Math.round(x - S_XD) % 2 ? 0.29 : 0.35 // alternate depth → no shared joint plane
      box(group, null, x + 0.5, h / 2, sz, 1.06, h, d, cheekMat)
    }
    for (let x = S_XD + 1.5; x <= S_XG - 0.5; x += 1.5) {
      const base = rampY(x) + 0.55
      box(group, null, x, base + 0.3, sz, 0.16, 0.6, 0.16, stoneLight)
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), stoneLight)
      ball.position.set(x, base + 0.72, sz)
      group.add(ball)
    }
    // lantern-ready pedestals at foot / landing / head
    for (const [px, py] of [[S_XG + 0.35, 0], [(S_M0 + S_M1) / 2, 3], [S_XD + 0.3, DECK_Y]] as const) {
      box(group, null, px, py + 0.7, sz, 0.55, 1.4, 0.55, stoneLight)
      box(group, null, px, py + 1.46, sz, 0.68, 0.14, 0.68, stoneLight)
    }
  }
  // cheek COLLIDERS: full-height flank walls. They seal the parapet's stair-mouth
  // gap and stop anyone walking off the stair sides.
  colliders.push({ x0: S_XD - 0.4, z0: S_ZL - 0.35, x1: S_XG + 0.7, z1: S_ZL, wall: true })
  colliders.push({ x0: S_XD - 0.4, z0: S_ZR, x1: S_XG + 0.7, z1: S_ZR + 0.35, wall: true })

  // ══ THE DECK BODY ══════════════════════════════════════════════════════════
  // ONE solid core collider under the whole deck (stops 0.4 below the deck so a
  // climber cresting the top flight is never ejected; deck walkers skip it).
  colliders.push({ x0: W_X0, z0: W_Z0, x1: W_X1, z1: W_Z1, y0: 0, y1: DECK_Y - 0.4, wall: true })
  // the visible cliff core + dressed retaining faces (plinth + string courses)
  box(group, null, DCx, (DECK_Y - 0.03) / 2, DCz, W_X1 - W_X0 - 0.5, DECK_Y - 0.03, W_Z1 - W_Z0 - 0.5,
    tinted('wall-stone', 20, 3, 0x8e8a82))
  const face = (cx: number, cz: number, sx: number, sz: number): void => {
    const horiz = sx > sz
    // the plinth + string-course bands used to hard-code repeat (6,1) regardless
    // of the face's real length — mismatching the main wall's own density
    // (derived from Math.max(sx,sz)) right above/below them. Derive the same
    // horizontal repeat for all three bands so the retaining wall reads as one
    // consistent stone size top to bottom.
    const rep = Math.max(2, Math.round(Math.max(sx, sz) / 2))
    box(group, null, cx, DECK_Y / 2, cz, sx, DECK_Y, sz,
      tiledMaterial('wall-stone', rep, 3))
    box(group, null, cx, 0.35, cz, sx + (horiz ? 0.12 : 0.24), horiz ? 0.7 : 0.74, sz + (horiz ? 0.24 : 0.12),
      tinted('wall-stone', rep, 1, 0xa6a29a)) // plinth
    for (const sy of [2.3, 4.3]) box(group, null, cx, sy, cz, sx + (horiz ? 0.1 : 0.2), horiz ? 0.26 : 0.3,
      sz + (horiz ? 0.2 : 0.1), tinted('wall-stone', rep, 1, 0xb0aca2)) // string courses
  }
  // east (town-facing) face is PARTED around the stair head; ends tuck inside the
  // stair cheeks / the N-S faces so no two end planes coincide.
  face(W_X1 - 0.15, -47.4, 0.8, 16.7) // east, north of the stair head (ends ~ −39.05)
  face(W_X1 - 0.15, -24.7, 0.8, 16.7) // east, south of the stair head (starts ~ −33.05, tucked past the cheek's −33.00 face)
  face(W_X0 + 0.15, DCz, 0.8, W_Z1 - W_Z0 - 0.3) // west (far)
  face(DCx, W_Z0 + 0.15, W_X1 - W_X0 - 0.3, 0.8) // north
  face(DCx, W_Z1 - 0.15, W_X1 - W_X0 - 0.3, 0.8) // south

  // ── the DECK: lawn + a cobbled promenade, all walkable at y 6 via ONE surface ──
  const lawn = new THREE.Mesh(new THREE.PlaneGeometry(W_X1 - W_X0, W_Z1 - W_Z0), tiledMaterial('floor-grass', 17, 20))
  lawn.rotation.x = -Math.PI / 2
  lawn.position.set(DCx, DECK_Y + 0.008, DCz)
  group.add(lawn)
  surfaces.push({ x0: W_X0, z0: W_Z0, x1: W_X1, z1: W_Z1, yAt0: DECK_Y, yAt1: DECK_Y, axis: 'x' })

  const deckPath = (cx: number, cz: number, w: number, d: number, lift: number): void => {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, d),
      tiledMaterial('cobble', Math.max(1, Math.round(w / 1.3)), Math.max(1, Math.round(d / 1.3))))
    p.rotation.x = -Math.PI / 2
    p.position.set(cx, DECK_Y + lift, cz)
    group.add(p)
  }
  deckPath(W_X1 - 6, DCz, 12, 6, 0.02) // off the stair head, west into the plaza
  deckPath(DCx, DCz, 12, 12, 0.03) // the central plaza square around the fountain
  deckPath(DCx, W_Z0 + 10, 6, 20, 0.025) // north promenade arm
  deckPath(DCx, W_Z1 - 10, 6, 20, 0.025) // south promenade arm

  // ── the PARAPET around every deck edge (opening only at the stair mouth, which
  //    the stair cheeks seal). Bodies sink into the deck; colliders are y-ranged
  //    so only deck walkers hit them and the ground waynet never sees them. ──
  const parapet = (cx: number, cz: number, sx: number, sz: number): void => {
    const horiz = sx > sz
    const pMat = tiledMaterial('wall-stone', Math.max(2, Math.round(Math.max(sx, sz) / 1.5)), 1)
    box(group, null, cx, DECK_Y + 0.45, cz, sx, 1.3, sz, pMat) // body y 5.8..7.1
    box(group, null, cx, DECK_Y + 1.14, cz, sx + (horiz ? 0.08 : 0.16), horiz ? 0.16 : 0.2, sz + (horiz ? 0.16 : 0.08),
      stoneLight) // coping
    colliders.push({ x0: cx - sx / 2, z0: cz - sz / 2, x1: cx + sx / 2, z1: cz + sz / 2, y0: DECK_Y - 0.2, y1: DECK_Y + 1.2, wall: true })
  }
  // east edge parted around the stair mouth (z −39..−33); ends overlap the cheeks
  parapet(W_X1 - 0.25, -47.4, 0.4, 16.7) // east, north of the mouth (reaches −39.05)
  parapet(W_X1 - 0.25, -24.65, 0.4, 16.7) // east, south of the mouth (reaches −33.05)
  parapet(W_X0 + 0.2, DCz, 0.4, W_Z1 - W_Z0 - 0.8) // west
  parapet(DCx, W_Z0 + 0.2, W_X1 - W_X0, 0.4) // north
  parapet(DCx, W_Z1 - 0.2, W_X1 - W_X0, 0.4) // south

  // ══ THE PROMENADE DRESSING (existing catalog builders) ══════════════════════
  const fountain = place('fountainNoble', DCx, DCz) // marble centrepiece
  if (fountain) colliders.push({ x0: DCx - 2, z0: DCz - 2, x1: DCx + 2, z1: DCz + 2, y0: DECK_Y - 0.2, y1: DECK_Y + 1.4, wall: true })
  // torchères at the four plaza corners
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) place('nobleTorch', DCx + sx * 4.6, DCz + sz * 4.6)
  // benches facing the fountain along the promenade arms
  place('benchLong', DCx, W_Z0 + 4.2, Math.PI) // north arm, facing south (+z toward fountain)
  place('benchLong', DCx, W_Z1 - 4.2, 0) // south arm, facing north
  place('benchLong', W_X0 + 4.2, DCz, -Math.PI / 2) // west end, facing east
  place('benchLong', W_X1 - 12, DCz, Math.PI / 2) // plaza approach, facing west
  // planters lining the walks
  for (const [px, pz] of [[DCx - 6, W_Z0 + 8], [DCx + 6, W_Z0 + 8], [DCx - 6, W_Z1 - 8], [DCx + 6, W_Z1 - 8],
    [W_X0 + 8, DCz - 6], [W_X0 + 8, DCz + 6]] as const) place('floweringBush', px, pz)
  // a runed obelisk anchoring the far (west) end of the axis
  place('obelisk', W_X0 + 5, DCz)
  // heraldic banners flanking the stair head (on the deck, either side of the mouth)
  place('banner', W_X1 - 1.4, S_ZL - 1.4, Math.PI / 2)
  place('banner', W_X1 - 1.4, S_ZR + 1.4, Math.PI / 2)

  return { group, colliders, surfaces }
}
