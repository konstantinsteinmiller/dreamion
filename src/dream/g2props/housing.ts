import * as THREE from 'three'
import { type G2Prop, type PropDoorSpec, flat, tex, texD, texFor, grp, box, cyl, cone, plane, sphere } from './kit'
import type { Aabb, WalkSurface } from '@/dream/worldKit'
import { SKIN } from '@/dream/worldKit'
import { gt } from '@/i18n'

/**
 * HOUSING props — the three buyable town houses (small / middle / villa) plus
 * the "FOR SALE" sign post that fronts them. All four are placeable from the
 * level-editor palette (category 'houses'); the OWNER places them, the housing
 * system (src/game/systems/housing.ts) then makes the sign interactive and the
 * house buyable + furnishable.
 *
 * Each house is a HOLLOW SHELL: a floor slab, four perimeter walls with a door
 * opening on the FRONT (+z, local), and a pitched roof. Being `structural`, a
 * placed house contributes its perimeter WALLS as height-aware colliders (via
 * `parts`, so you cannot walk through masonry) with NO blocking footprint box —
 * leaving the door gap free so the player can step inside. The interior AABB the
 * furniture editor confines placement to is derived from `HOUSE_DIMS` (see
 * `interiorBounds`), the very same numbers the shell is built from.
 *
 * Every house's front door is a WORKING [E] interactable (see `doorSpecFor`):
 * each house's `parts()` returns a `PropDoorSpec` alongside its walls/surfaces,
 * so `spawnPlacement`/`wireDoor` (levelEditor.ts) — the SAME proven door system
 * the six Rich Houses use — wires it EAGERLY at spawn time: swings the leaf
 * INWARD into the room and swaps a doorway blocker in/out of the live world
 * colliders. No lazy `onBeforeRender` boot, no fragile `window.__dreamEngine`
 * lookup.
 *
 * Reinterpreted from memory of Gothic-2 town houses — never the original assets.
 */

export interface HouseDim {
  /** Exterior half-extents (local, before Y-rotation): x=hw, z=hd. */
  hw: number
  hd: number
  /** Wall thickness. */
  wall: number
  /** Wall height. */
  wallH: number
  /** Door opening width on the front (+z) wall. */
  doorW: number
}

/** Per-house dimensions. The shell builder AND the interior-bounds math both
 *  read these, so the walls and the furniture-placement clamp can never drift. */
export const HOUSE_DIMS: Record<string, HouseDim> = {
  houseSmall: { hw: 2.6, hd: 2.4, wall: 0.22, wallH: 2.8, doorW: 1.2 },
  houseMiddle: { hw: 3.6, hd: 3.2, wall: 0.28, wallH: 3.2, doorW: 1.4 },
  // the villa is a grand TWO-STOREY manor — ~2× the middle house in each plan
  // dimension (≈4× floor area) and tall enough for two full storeys.
  // doorW is wide (a proper double door): the raised shell is reached by climbing
  // a broad ~6m grand staircase onto an equally broad landing (see `villaLayout`'s
  // `flightOuter`/`landHalfX`), and a merely house-sized 1.9m door gap there was an
  // invisible-wall trap — anyone who didn't climb dead-center hit a solid front-wall
  // pier right beside the (visibly open) door and bounced off it, reading as "can't
  // get in". 3.2 m keeps solid piers each side while giving a forgiving margin.
  houseVilla: { hw: 7.4, hd: 6.4, wall: 0.34, wallH: 7.0, doorW: 3.2 }
}

/** The villa's upper-floor height (walk surface for the second storey + the top
 *  of its ramp). Exported so the walk-surface parts and the mesh agree.
 *  NOTE: this is a LOCAL height inside the raised shell — the world gallery floor
 *  sits at `VILLA_LIFT + VILLA_MID_Y`. */
export const VILLA_MID_Y = 3.5

/** The baroque manor is a RAISED building: its whole shell (ground floor, gallery,
 *  towers, side rooms, balconies, stair) is built inside one subgroup translated
 *  +VILLA_LIFT in y, standing on a solid ashlar foundation plinth (0…VILLA_LIFT).
 *  The grand exterior double-flight staircase climbs the plinth from the ground
 *  (0) up to the raised front door (VILLA_LIFT). Exported so surfaces/colliders,
 *  built OUTSIDE the raised subgroup, can add the same lift. */
export const VILLA_LIFT = 1.5

/** Cardinal front normal (rounded) for a placement yaw — +z at rot 0. Houses are
 *  meant to be placed on the cardinals; this keeps the wall colliders honest. */
export const frontNormal = (rot: number): { nx: number; nz: number } => ({
  nx: Math.round(Math.sin(rot)),
  nz: Math.round(Math.cos(rot))
})

/**
 * The interior AABB (world space) of a placed house, inset from the walls by the
 * wall thickness. Furniture placement is clamped to this. A 90° placement swaps
 * width↔depth (the shell mesh rotates with the placement), which the front-normal
 * check below mirrors.
 */
export const interiorBounds = (
  propId: string, cx: number, cz: number, rot: number
): { x0: number; z0: number; x1: number; z1: number } | null => {
  const d = HOUSE_DIMS[propId]
  if (!d) return null
  const { nz } = frontNormal(rot)
  // front along z (rot 0 / π) keeps x=hw,z=hd; front along x (±π/2) swaps them
  const whx = nz !== 0 ? d.hw : d.hd
  const whz = nz !== 0 ? d.hd : d.hw
  const ix = whx - d.wall * 1.5
  const iz = whz - d.wall * 1.5
  return { x0: cx - ix, z0: cz - iz, x1: cx + ix, z1: cz + iz }
}

/** The four perimeter wall colliders for a placed house (door gap left open on
 *  the rotated front). Shared by `parts` below. */
const wallColliders = (cx: number, cz: number, rot: number, d: HouseDim, y0: number): Aabb[] => {
  const { nx: fnx, nz: fnz } = frontNormal(rot)
  const whx = fnz !== 0 ? d.hw : d.hd
  const whz = fnz !== 0 ? d.hd : d.hw
  const y1 = y0 + d.wallH
  const t = d.wall
  const out: Aabb[] = []
  const sides = [{ nx: 0, nz: 1 }, { nx: 0, nz: -1 }, { nx: 1, nz: 0 }, { nx: -1, nz: 0 }]
  for (const s of sides) {
    const isFront = s.nx === fnx && s.nz === fnz
    if (s.nz !== 0) {
      const zc = cz + s.nz * (whz - t / 2)
      if (isFront) {
        // split around the door gap
        const gap = d.doorW / 2
        out.push({ x0: cx - whx, z0: zc - t / 2, x1: cx - gap, z1: zc + t / 2, y0, y1 })
        out.push({ x0: cx + gap, z0: zc - t / 2, x1: cx + whx, z1: zc + t / 2, y0, y1 })
      } else {
        out.push({ x0: cx - whx, z0: zc - t / 2, x1: cx + whx, z1: zc + t / 2, y0, y1 })
      }
    } else {
      const xc = cx + s.nx * (whx - t / 2)
      if (isFront) {
        const gap = d.doorW / 2
        out.push({ x0: xc - t / 2, z0: cz - whz, x1: xc + t / 2, z1: cz - gap, y0, y1 })
        out.push({ x0: xc - t / 2, z0: cz + gap, x1: xc + t / 2, z1: cz + whz, y0, y1 })
      } else {
        out.push({ x0: xc - t / 2, z0: cz - whz, x1: xc + t / 2, z1: cz + whz, y0, y1 })
      }
    }
  }
  return out
}

// ── working front door ─────────────────────────────────────────────────────────

/** Local door-opening height for a house shell — shared by the mesh (`buildShell`)
 *  and the door spec (`doorSpecFor`) so the two can never drift apart. */
const doorHeightFor = (d: HouseDim): number => Math.min(2.2, d.wallH - 0.4)

/** Build the front door's `PropDoorSpec` for a placed house — the doorway
 *  blocker AABB (world space, matching `wallColliders`' door gap exactly) plus
 *  the single hinge pivot `buildShell` names 'leaf'. Built with the SAME
 *  rotated-local-box math (`rotAabb`) the Rich Houses use for their doors, so
 *  this rides the proven `wireDoor` in `levelEditor.ts` (wired EAGERLY at spawn
 *  time from `spawnPlacement`) instead of the old bespoke `wireHouseDoor`, which
 *  lazily fetched the live collider array off the DEV-only `window.__dreamEngine`
 *  global on first render and could silently never wire at all if that global
 *  wasn't assigned yet.
 *  `liftY` is the world-y the door sits at: 0 for the small/middle house, and
 *  `VILLA_LIFT` for the raised manor, whose shell (and door hinge) live inside
 *  the `raised` subgroup translated +VILLA_LIFT — `rotAabb` has no matrixWorld to
 *  read the lift from, so it must be passed in explicitly. */
const doorSpecFor = (d: HouseDim, ox: number, oz: number, rot: number, liftY: number): PropDoorSpec => {
  const doorH = doorHeightFor(d)
  const zFace = d.hd - d.wall / 2 // door plane (front wall centreline), local
  const g = d.doorW / 2 + 0.04, th = d.wall
  const aabb = rotAabb({ x0: -g, z0: zFace - th / 2, x1: g, z1: zFace + th / 2, y0: liftY, y1: liftY + doorH + 0.1 }, ox, oz, rot)
  return {
    x: (aabb.x0 + aabb.x1) / 2, z: (aabb.z0 + aabb.z1) / 2,
    aabb,
    hinges: [{ name: 'leaf', openRot: 1.72 }], // ~99°, swung INWARD (−z)
    label: gt('dream.mobsi.door')
    // NOT lockable: a player-bought house never joined the town's night curfew.
  }
}

/** A crafted, panelled door leaf hung on a hinge group (closed, filling the
 *  opening). Shared by every house — a textured noble-door face dressed with a
 *  proud stile/rail frame, iron strap hinges and a ring-plate handle. */
const buildDoorLeaf = (
  hinge: THREE.Object3D, doorW: number, doorH: number
): THREE.Mesh => {
  const faceTex = tex('door-noble', 1, 1)
  const trim = tex('wood-dark')
  const iron = flat(0x26262b)
  const brass = flat(0xc9a23a)
  const leafW = doorW - 0.06
  const th = 0.09
  const cx = leafW / 2 // leaf centre, measured from the hinge at its left edge
  const leaf = box(hinge, cx, doorH / 2, 0, leafW, doorH - 0.03, th, faceTex)
  // proud frame: two stiles + top / mid / bottom rails (raised over the face)
  const fw = 0.1, ft = th + 0.04
  box(hinge, 0.05, doorH / 2, 0, fw, doorH - 0.03, ft, trim) // hinge stile
  box(hinge, leafW - 0.03, doorH / 2, 0, fw, doorH - 0.03, ft, trim) // lock stile
  box(hinge, cx, doorH - 0.08, 0, leafW, fw, ft, trim) // top rail
  box(hinge, cx, doorH * 0.5, 0, leafW, fw, ft, trim) // mid rail
  box(hinge, cx, 0.08, 0, leafW, fw, ft, trim) // bottom rail
  // iron strap hinges on the hinge edge
  for (const hy of [doorH * 0.2, doorH * 0.8]) {
    box(hinge, 0.06, hy, 0, fw + 0.02, 0.14, ft + 0.03, iron)
    box(hinge, 0.28, hy, th / 2 + 0.02, 0.4, 0.09, 0.03, iron) // strap reaching across
  }
  // handle: backplate + ring pull on the lock side, interior face
  box(hinge, leafW - 0.16, doorH * 0.46, -th / 2 - 0.02, 0.1, 0.24, 0.03, iron)
  sphere(hinge, leafW - 0.16, doorH * 0.46, -th / 2 - 0.06, 0.05, brass, 8, 6)
  // matching pull on the exterior face
  box(hinge, leafW - 0.16, doorH * 0.46, th / 2 + 0.02, 0.1, 0.24, 0.03, iron)
  sphere(hinge, leafW - 0.16, doorH * 0.46, th / 2 + 0.06, 0.05, brass, 8, 6)
  return leaf
}

// ── mesh builders ─────────────────────────────────────────────────────────────

/** Window treatment for a house: how big, how many walls, and whether the ornate
 *  6-light casement (with mullions + a keystone lintel) or a modest single pane. */
interface WinSpec { scale: number; sides: 1 | 2; front: boolean; ornate: boolean }
const GRAND_WIN: WinSpec = { scale: 1, sides: 2, front: true, ornate: true }

/** A doorway column carved into BOTH side (±x) walls of a shell: a z-slice
 *  (z0…z1, local) left open across one or more vertical `bands` (y ranges, local
 *  to the shell floor). The villa uses it for the hall→side-room doorway (a
 *  ground band) stacked under a balcony doorway (a gallery-height band). */
interface SideOpening { z0: number; z1: number; bands: Array<{ y0: number; y1: number }> }

/** One wall as a textured box; `openFront` splits the +z wall around the door. */
const buildShell = (
  g: THREE.Object3D, d: HouseDim,
  wallTex: (w: number, h: number) => THREE.Material, floorTex: THREE.Material, roofTex: THREE.Material, trimTex: THREE.Material,
  winSpec: WinSpec = GRAND_WIN, sideOpenings: SideOpening[] = []
): void => {
  const { hw, hd, wall: t, wallH: h, doorW } = d
  // floor slab — sunk so its BOTTOM sits below the terrain (bottom at −0.1),
  // never coplanar with the ground plane at y=0 (that coplanarity z-fought the
  // dirt at the threshold); the walkable TOP stays at 0.1 as before.
  box(g, 0, 0, 0, hw * 2, 0.2, hd * 2, floorTex)
  // back wall (-z), full width; side walls (±x) tuck BETWEEN the front/back walls
  // (depth (hd−t)·2) so no side-wall face is coplanar with a back/front-wall face
  // — the old full-depth side walls double-walled the corners and z-fought.
  // Every wall box below gets its OWN world-sized material (`wallTex(w,h)`, the
  // real width×height of THAT box) — a single fixed-repeat material shared across
  // walls of different real sizes was the "amateur builder" mismatched-stone bug.
  box(g, 0, h / 2, -hd + t / 2, hw * 2, h, t, wallTex(hw * 2, h))
  // side (±x) walls — carved around any `sideOpenings` (doorways) so the mesh
  // matches the collider gaps; solid single box when there are none.
  const buildSideWall = (sx: number): void => {
    const xc = sx * (hw - t / 2)
    const zLo = -(hd - t), zHi = hd - t
    if (!sideOpenings.length) { box(g, xc, h / 2, 0, t, h, (hd - t) * 2, wallTex((hd - t) * 2, h)); return }
    const cols = [...sideOpenings].sort((a, b) => a.z0 - b.z0)
    let cursor = zLo
    for (const c of cols) {
      if (c.z0 - cursor > 0.02) box(g, xc, h / 2, (cursor + c.z0) / 2, t, h, c.z0 - cursor, wallTex(c.z0 - cursor, h))
      // fill the column everywhere EXCEPT the open bands (solid sill/spandrel/lintel)
      const gaps = [...c.bands].sort((a, b) => a.y0 - b.y0)
      let ycur = 0
      for (const gb of gaps) {
        if (gb.y0 - ycur > 0.02) box(g, xc, (ycur + gb.y0) / 2, (c.z0 + c.z1) / 2, t, gb.y0 - ycur, c.z1 - c.z0, wallTex(c.z1 - c.z0, gb.y0 - ycur))
        ycur = gb.y1
      }
      if (h - ycur > 0.02) box(g, xc, (ycur + h) / 2, (c.z0 + c.z1) / 2, t, h - ycur, c.z1 - c.z0, wallTex(c.z1 - c.z0, h - ycur))
      cursor = c.z1
    }
    if (zHi - cursor > 0.02) box(g, xc, h / 2, (cursor + zHi) / 2, t, h, zHi - cursor, wallTex(zHi - cursor, h))
  }
  buildSideWall(-1)
  buildSideWall(1)
  // front wall (+z) — two piers either side of the door + a lintel above it
  const gap = doorW / 2
  const pierW = hw - gap
  box(g, -(gap + pierW / 2), h / 2, hd - t / 2, pierW, h, t, wallTex(pierW, h))
  box(g, gap + pierW / 2, h / 2, hd - t / 2, pierW, h, t, wallTex(pierW, h))
  const doorH = doorHeightFor(d)
  box(g, 0, (doorH + h) / 2, hd - t / 2, doorW, h - doorH, t, wallTex(doorW, h - doorH)) // lintel
  // door frame trim
  box(g, -gap, doorH / 2, hd - t / 2, 0.08, doorH, t + 0.02, trimTex)
  box(g, gap, doorH / 2, hd - t / 2, 0.08, doorH, t + 0.02, trimTex)
  box(g, 0, doorH, hd - t / 2, doorW + 0.16, 0.1, t + 0.02, trimTex)
  // real windows — a LEADED pane in a timber frame with a stone sill. The whole
  // group is pushed well PROUD of the outer wall face (PROUD below), so no frame
  // or sill piece is ever coplanar with — or sunk into — the masonry (that near-
  // coplanarity was the source of the wall flicker). Small houses get a modest
  // single pane per side; larger houses the ornate 6-light casement.
  const PROUD = 0.05 // the group's back sits this far off the outer wall face
  const winY = h * 0.52, wr = Math.min(0.8, h * 0.28) * winSpec.scale
  const windowOn = (px: number, pz: number, axis: 'x' | 'z', out: number): void => {
    const ww = wr * 1.8, wh = wr * 2 // slightly portrait
    const win = grp()
    const frame = tex('timber-carved', 1, 1)
    const stone = tex('stone-ashlar', 1, 1)
    const glass = texD('glass-leaded', Math.max(1, Math.round(ww / 0.38)), Math.max(1, Math.round(wh / 0.38)))
    const ft = 0.09
    plane(win, 0, 0, 0.04, ww, wh, glass) // pane, well proud of the wall
    box(win, 0, wh / 2 + ft / 2 - 0.01, 0.05, ww + 2 * ft, ft, 0.08, frame) // head casing
    box(win, 0, -wh / 2 - ft / 2 + 0.01, 0.05, ww + 2 * ft, ft, 0.08, frame) // sill casing
    for (const sx of [-1, 1]) box(win, sx * (ww / 2 + ft / 2 - 0.01), 0, 0.055, ft, wh + 0.02, 0.075, frame) // jambs
    if (winSpec.ornate) {
      for (const mx of [-ww / 6, ww / 6]) box(win, mx, 0, 0.05, 0.045, wh + 0.02, 0.05, frame) // two mullions
      box(win, 0, 0, 0.052, ww + 0.02, 0.05, 0.046, frame) // transom → 6 lights
      // moulded stone sill + corbel + a keystone lintel, all pushed FORWARD so
      // their backs stay proud of the wall (was sinking in → z-fight)
      box(win, 0, -wh / 2 - ft - 0.04, 0.13, ww + 0.34, 0.1, 0.22, stone)
      box(win, 0, -wh / 2 - ft - 0.13, 0.07, ww + 0.16, 0.08, 0.15, stone)
      box(win, 0, wh / 2 + ft + 0.07, 0.11, ww + 0.34, 0.16, 0.15, stone) // lintel
      box(win, 0, wh / 2 + ft + 0.04, 0.16, 0.18, 0.28, 0.13, stone) // keystone
    } else {
      // modest window (small houses): a single muntin cross + a flush stone sill
      box(win, 0, 0, 0.05, 0.04, wh + 0.02, 0.05, frame) // centre mullion
      box(win, 0, 0, 0.05, ww + 0.02, 0.04, 0.05, frame) // centre transom
      box(win, 0, -wh / 2 - ft - 0.02, 0.1, ww + 0.18, 0.09, 0.16, stone) // simple sill
    }
    const sign = out >= 0 ? 1 : -1
    const eps = PROUD * sign
    if (axis === 'x') {
      win.position.set(px + out + eps, winY, pz)
      win.rotation.y = sign > 0 ? Math.PI / 2 : -Math.PI / 2
    } else {
      win.position.set(px, winY, pz + out + eps)
      win.rotation.y = sign > 0 ? 0 : Math.PI
    }
    g.add(win)
  }
  const sideZ = winSpec.sides === 2 ? [-hd * 0.45, hd * 0.45] : [0]
  // skip a side window that would clash with a carved doorway column
  const clashes = (z: number): boolean =>
    sideOpenings.some((o) => z > o.z0 - 0.7 && z < o.z1 + 0.7)
  for (const z of sideZ) {
    if (clashes(z)) continue
    windowOn(-hw + t / 2, z, 'x', -t / 2) // proud of the west outer face
    windowOn(hw - t / 2, z, 'x', t / 2) // proud of the east outer face
  }
  if (winSpec.front) {
    windowOn(-(gap + pierW / 2), hd - t / 2, 'z', t / 2)
    windowOn(gap + pierW / 2, hd - t / 2, 'z', t / 2)
  }

  // a crafted DOOR leaf, hung CLOSED in the opening on a named hinge ('leaf');
  // `structuralHouse`'s `parts()` builds the matching `PropDoorSpec` (see
  // `doorSpecFor`) that `spawnPlacement`/`wireDoor` (levelEditor.ts) wires into a
  // working [E] interactable that swings it inward.
  {
    const hinge = grp()
    hinge.name = 'houseDoorHinge'
    hinge.userData.doorHinge = 'leaf'
    hinge.position.set(-doorW / 2 + 0.03, 0, hd - t / 2) // hinged at the left jamb
    buildDoorLeaf(hinge, doorW, doorH)
    g.add(hinge)
  }

  // pitched GABLE roof — ONE triangular prism spanning the width, so the sloped
  // faces meet cleanly at a ridge and the gable ends are filled automatically.
  const over = 0.45
  const roofH = hd * 0.85 // peak height above the wall top
  const s = new THREE.Shape()
  s.moveTo(-(hd + over), 0); s.lineTo(hd + over, 0); s.lineTo(0, roofH); s.closePath()
  const rgeo = new THREE.ExtrudeGeometry(s, { depth: (hw + over) * 2, bevelEnabled: false })
  rgeo.translate(0, 0, -(hw + over)) // centre the extrusion on x
  rgeo.rotateY(-Math.PI / 2) // shape's x→world z (eaves), extrude→world x (width)
  const roof = new THREE.Mesh(rgeo, roofTex)
  roof.position.set(0, h, 0)
  g.add(roof)
  box(g, 0, h + roofH + 0.03, 0, (hw + over) * 2, 0.16, 0.2, trimTex) // ridge beam
}

const buildHouseSmall = (): THREE.Group => {
  const g = grp()
  // brick density chosen to read close to the old fixed tex('brick-firebox',3,2)
  // (tuned against the ~5.2×2.8 front wall) — but now DERIVED per wall box, so
  // the front/back wall and the narrower side walls show the SAME brick size.
  const brick = (w: number, h: number): THREE.Material => texFor('brick-firebox', w, h, 1.6)
  // modest windows like the artisan/professional houses: one small, simple pane
  // per side wall, none on the front — not the grand 6-light casements.
  buildShell(g, HOUSE_DIMS.houseSmall!, brick, tex('wood-plank', 4, 4), tex('roof-shingle', 4, 3), tex('wood-dark'),
    { scale: 0.5, sides: 1, front: false, ornate: false })
  return g
}
const buildHouseMiddle = (): THREE.Group => {
  const g = grp()
  // same fix as houseSmall: one wall-stone density for every wall box instead of
  // a single fixed tex('wall-stone',4,3) reused across the ~7.2m front and the
  // ~5.8m side walls (which showed visibly different stone scales).
  const wallStone = (w: number, h: number): THREE.Material => texFor('wall-stone', w, h, 1.4)
  // a middle house: a couple of tidy windows per side, no front-pier windows
  buildShell(g, HOUSE_DIMS.houseMiddle!, wallStone, tex('wood-plank', 5, 5), tex('roof-shingle', 5, 3), tex('wood-dark'),
    { scale: 0.7, sides: 2, front: false, ornate: false })
  return g
}

/** The villa's second-floor + stair geometry in the LOCAL (unrotated) frame, so
 *  the mesh builder and the walk-surface parts read identical numbers. The slab
 *  covers the back portion; a stair against the +x wall climbs from the front
 *  floor up to the slab's front edge. The stair's low end is set well IN from the
 *  front wall (`RUNUP`) so there is comfortable room to walk onto it. */
const villaLayout = () => {
  const d = HOUSE_DIMS.houseVilla!
  const { hw, hd, wall: t } = d
  const midY = VILLA_MID_Y // LOCAL gallery height (world = lift + midY)
  const lift = VILLA_LIFT // raised ground-floor height
  const ix0 = -hw + t, ix1 = hw - t
  const iz0 = -hd + t, iz1 = hd - t
  const RUNUP = 2.5 // clear floor at the stair base — also keeps the run clear of
  // the front-right corner TOWER's interior intrusion (its solid inner quarter
  // reaches to z ≈ hd−1.9; the base at hd−t−RUNUP must sit further back than that)
  const slabZ1 = -0.8 // gallery front edge — a double-height hall opens in front
  const slabZ0 = -hd + t
  const rampHalfW = 1.15 // a grander, wider interior staircase
  const rampX = hw - t - rampHalfW // hard against the right wall
  const rampZ0 = slabZ1 // top end (meets the gallery slab, y = midY)
  const rampZ1 = hd - t - RUNUP // bottom end (front floor, y = 0 local)
  // ── round corner TOWERS bulging out of the two front (+z) corners ──
  const towerR = 2.0
  const towerBody = 9.4 // masonry body top (above the eaves at 7, below the ridge)
  const towerCx = hw - 0.6, towerCz = hd - 0.6 // straddle the +z corners
  // ── SIDE ROOMS: a single-storey, flat-roofed suite projecting off EACH side
  //    (±x), back half, entered by a doorway carved in that side wall FROM THE
  //    HALL. Balconies sit above them on the gallery level. ──
  const roomProj = 2.6 // how far each side room projects outward in x
  const roomWallT = 0.3
  const roomH = 2.9 // LOCAL wall height (flat roof clears below the gallery slab)
  const roomZ0 = -hd // aligned with the main back wall
  const roomZ1 = -1.0 // front wall (back half only — front is towers/stairs)
  // shared side doorway: a ground band (hall→room) stacked under a gallery band
  // (gallery→balcony), carved in BOTH side walls at this z-column.
  const sideDoorZc = -4.0
  const sideDoorW = 1.5
  const roomDoorH = 2.2 // LOCAL: ground doorway head
  const balDoorH = 2.2 // LOCAL: balcony doorway head (sill at midY)
  // ── BALCONIES on the gallery level, one each side, over the side rooms ──
  const balProj = 2.3 // projects a touch less than the room below it
  const balCz = sideDoorZc // centred on the balcony door
  const balHalfZ = 1.2
  const railH = 1.05
  // ── grand exterior DOUBLE-FLIGHT staircase (front +z), ground → raised door ──
  const perronFront = hd + 0.6 // front edge of the raised terrace (flights begin)
  const stairRun = 4.6
  const stairBottomZ = perronFront + stairRun // ground end of the flights
  const flightInner = 0.75 // central solid core half-width
  const flightOuter = 3.1 // outer stringer of each flight
  const landHalfX = 3.2 // half-width of the top landing / perron
  // ── FOUNDATION plinth ──
  const plinthMargin = 0.4
  return {
    d, hw, hd, t, midY, lift, ix0, ix1, iz0, iz1, slabZ0, slabZ1, rampHalfW, rampX, rampZ0, rampZ1,
    towerR, towerBody, towerCx, towerCz,
    roomProj, roomWallT, roomH, roomZ0, roomZ1, sideDoorZc, sideDoorW, roomDoorH, balDoorH,
    balProj, balCz, balHalfZ, railH,
    perronFront, stairRun, stairBottomZ, flightInner, flightOuter, landHalfX, plinthMargin
  }
}

/** Rotate a LOCAL axis-aligned collider box (front +z) onto a CARDINAL placement
 *  at (ox,oz). Same Three Y-rotation convention as `rotSurface`; extents swap on
 *  a quarter turn. Height range (y0/y1) + the `wall` opt-out ride along. */
interface LBox { x0: number; z0: number; x1: number; z1: number; y0?: number; y1?: number; wall?: boolean }
const rotAabb = (b: LBox, ox: number, oz: number, rot: number): Aabb => {
  const c = Math.round(Math.cos(rot)), s = Math.round(Math.sin(rot))
  const cxL = (b.x0 + b.x1) / 2, czL = (b.z0 + b.z1) / 2
  const hx = (b.x1 - b.x0) / 2, hz = (b.z1 - b.z0) / 2
  const wcx = cxL * c + czL * s, wcz = -cxL * s + czL * c
  const whx = Math.abs(hx * c) + Math.abs(hz * s), whz = Math.abs(hx * s) + Math.abs(hz * c)
  return { x0: ox + wcx - whx, z0: oz + wcz - whz, x1: ox + wcx + whx, z1: oz + wcz + whz, y0: b.y0, y1: b.y1, wall: b.wall }
}

/** ALL of the raised manor's colliders (local frame, front +z). Because the villa
 *  opts out of the generic `wallColliders` (its side walls carry doorways), this
 *  emits the full perimeter too: the solid foundation plinth (0…lift), every
 *  raised perimeter wall (front piers, back wall, side walls split around the
 *  ground+balcony doorways), the two solid corner towers, the enclosed side
 *  rooms, the balconies with chest-high rails, the exterior stair's solid cheeks
 *  + central core, and the fall-protecting gallery/interior-stair edges. Wall Y
 *  ranges are WORLD y — the shell is lifted, so everything raised carries +lift. */
const villaLocalColliders = (): LBox[] => {
  const L = villaLayout()
  const { t, midY, lift, hw, hd, ix0 } = L
  const wallH = L.d.wallH
  const y0 = lift, y1 = lift + wallH // world span of the raised perimeter walls
  const galleryY = lift + midY // world gallery floor
  const railTop = galleryY + L.railH
  const out: LBox[] = []
  // ── FOUNDATION plinth (solid, 0…lift): main block + a block under each side
  //    room. y1 = lift so it stops blocking once the player has climbed onto it. ──
  const m = L.plinthMargin
  // front face pulled back to the front-wall line (hd) — NOT out to the perron —
  // so its 1.5-high top never walls off the last exterior stair tread (the player
  // reaches 1.5 on the landing, which overlaps the flight top, before this block).
  out.push({ x0: -hw - m, z0: -hd - m, x1: hw + m, z1: hd, y0: 0, y1: lift, wall: true })
  for (const sx of [-1, 1]) {
    const ox = sx * (hw + L.roomProj)
    out.push({ x0: Math.min(sx * hw, ox) - 0.3, z0: L.roomZ0 - 0.3, x1: Math.max(sx * hw, ox), z1: L.roomZ1 + 0.3, y0: 0, y1: lift, wall: true })
  }
  // ── raised perimeter walls ──
  // back wall (−z)
  out.push({ x0: -hw, z0: -hd, x1: hw, z1: -hd + t, y0, y1, wall: true })
  // front wall (+z) — two piers either side of the door gap (the leaf's own
  // blocker AABB, from `doorSpecFor`, plugs the gap while the door is closed)
  const dg = L.d.doorW / 2
  out.push({ x0: -hw, z0: hd - t, x1: -dg, z1: hd, y0, y1, wall: true })
  out.push({ x0: dg, z0: hd - t, x1: hw, z1: hd, y0, y1, wall: true })
  // side (±x) walls, split around the shared ground+balcony doorway column
  const dc0 = L.sideDoorZc - L.sideDoorW / 2, dc1 = L.sideDoorZc + L.sideDoorW / 2
  const roomHeadY = lift + L.roomDoorH // world head of the ground doorway
  const balSill = galleryY, balHead = galleryY + L.balDoorH
  for (const sx of [-1, 1]) {
    const xa = sx > 0 ? hw - t : -hw, xb = sx > 0 ? hw : -hw + t
    const xw0 = Math.min(xa, xb), xw1 = Math.max(xa, xb)
    // back segment + front segment (full height)
    out.push({ x0: xw0, z0: -hd, x1: xw1, z1: dc0, y0, y1, wall: true })
    out.push({ x0: xw0, z0: dc1, x1: xw1, z1: hd, y0, y1, wall: true })
    // door column: sill spandrel between the ground door head and the balcony sill
    out.push({ x0: xw0, z0: dc0, x1: xw1, z1: dc1, y0: roomHeadY, y1: balSill, wall: true })
    // door column: lintel above the balcony door up to the wall top
    out.push({ x0: xw0, z0: dc0, x1: xw1, z1: dc1, y0: balHead, y1, wall: true })
  }
  // ── two round towers, carried on an interior ARCHWAY: only their OUTER walls
  //    (the +z face and the outward-x face) block — the interior corner is left
  //    open so the player can walk under the arch to the stairs. ──
  const th = L.towerR - 0.14, wallT2 = 0.95
  for (const sx of [-1, 1]) {
    const xc = sx * L.towerCx, bx0 = xc - th, bx1 = xc + th
    const bz0 = L.towerCz - th, bz1 = L.towerCz + th
    // outward-x wall slab (far side away from the hall)
    const xw0 = sx > 0 ? bx1 - wallT2 : bx0, xw1 = sx > 0 ? bx1 : bx0 + wallT2
    out.push({ x0: xw0, z0: bz0, x1: xw1, z1: bz1, wall: true })
    // +z (front) wall slab
    out.push({ x0: bx0, z0: bz1 - wallT2, x1: bx1, z1: bz1, wall: true })
  }
  // ── enclosed SIDE ROOMS (outer + back + front walls; inner = the shared side
  //    wall with the doorway). Raised: y0=lift…y0+roomH. ──
  const rt = L.roomWallT, rY1 = lift + L.roomH
  for (const sx of [-1, 1]) {
    const inner = sx * hw, outer = sx * (hw + L.roomProj)
    const ox0 = Math.min(inner, outer), ox1 = Math.max(inner, outer)
    const outX = sx > 0 ? outer - rt : outer
    out.push({ x0: outX, z0: L.roomZ0, x1: outX + rt, z1: L.roomZ1, y0: lift, y1: rY1, wall: true }) // outer wall
    out.push({ x0: ox0, z0: L.roomZ0, x1: ox1, z1: L.roomZ0 + rt, y0: lift, y1: rY1, wall: true }) // back wall
    out.push({ x0: ox0, z0: L.roomZ1 - rt, x1: ox1, z1: L.roomZ1, y0: lift, y1: rY1, wall: true }) // front wall
  }
  // ── BALCONIES: chest-high rail colliders on the three open edges (inner edge is
  //    the wall). Raised to the gallery floor. ──
  for (const sx of [-1, 1]) {
    const inner = sx * hw, outer = sx * (hw + L.balProj)
    const ox0 = Math.min(inner, outer), ox1 = Math.max(inner, outer)
    const bz0 = L.balCz - L.balHalfZ, bz1 = L.balCz + L.balHalfZ
    const edgeX = sx > 0 ? outer - 0.12 : outer
    out.push({ x0: edgeX, z0: bz0, x1: edgeX + 0.12, z1: bz1, y0: galleryY, y1: railTop, wall: true }) // outer edge
    out.push({ x0: ox0, z0: bz0, x1: ox1, z1: bz0 + 0.12, y0: galleryY, y1: railTop, wall: true }) // −z end
    out.push({ x0: ox0, z0: bz1 - 0.12, x1: ox1, z1: bz1, y0: galleryY, y1: railTop, wall: true }) // +z end
  }
  // ── exterior single-flight stair: outer cheek walls (chest-high) so the player
  //    can't step off the flanks. ──
  for (const sx of [-1, 1]) {
    const xo = sx * L.flightOuter
    out.push({ x0: Math.min(xo, xo - sx * 0.22), z0: L.perronFront - 0.2, x1: Math.max(xo, xo - sx * 0.22), z1: L.stairBottomZ + 0.25, y0: 0, y1: lift + 1.0, wall: true })
  }
  // ── fall protection on the raised interior ──
  // gallery front-edge balustrade (from the −x wall across to the interior stair)
  out.push({ x0: ix0, z0: L.slabZ1 - 0.09, x1: L.rampX - L.rampHalfW, z1: L.slabZ1 + 0.11, y0: galleryY, y1: railTop })
  // interior staircase closed-string side wall (−x side of the run)
  out.push({ x0: L.rampX - L.rampHalfW - 0.16, z0: L.rampZ0 - 0.1, x1: L.rampX - L.rampHalfW - 0.02, z1: L.rampZ1 + 0.25, y0: lift, y1: railTop })
  return out
}

/** The manor's walkable surfaces (LOCAL frame, WORLD y — the shell is raised so
 *  every interior/gallery height carries +lift, and there is a fresh set from the
 *  ground up: the exterior double-flight ramps 0→lift, the entrance landing, the
 *  raised ground floor + both side-room floors at lift, the interior stair
 *  lift→gallery, the gallery, and both balconies at gallery height). */
const villaSurfaces = (): WalkSurface[] => {
  const L = villaLayout()
  const lift = L.lift, galleryY = lift + L.midY
  const out: WalkSurface[] = [
    // raised ground floor (whole interior footprint)
    { x0: L.ix0, z0: L.iz0, x1: L.ix1, z1: L.iz1, yAt0: lift, yAt1: lift, axis: 'x' },
    // gallery (back portion)
    { x0: L.ix0, z0: L.slabZ0, x1: L.ix1, z1: L.slabZ1, yAt0: galleryY, yAt1: galleryY, axis: 'x' },
    // interior stair: gallery → raised floor
    { x0: L.rampX - L.rampHalfW, z0: L.rampZ0, x1: L.rampX + L.rampHalfW, z1: L.rampZ1, yAt0: galleryY, yAt1: lift, axis: 'z' },
    // entrance landing / perron at the raised door — extends FORWARD past the
    // perron front so it overlaps the flight tops (a seamless 1.5 step-off)
    { x0: -L.landHalfX, z0: L.hd - L.t, x1: L.landHalfX, z1: L.perronFront + 0.4, yAt0: lift, yAt1: lift, axis: 'x' }
  ]
  // exterior single broad flight (bottom at ground, top at the perron)
  out.push({ x0: -L.flightOuter + 0.2, z0: L.perronFront, x1: L.flightOuter - 0.2, z1: L.stairBottomZ, yAt0: lift, yAt1: 0, axis: 'z' })
  // side-room floors (extend inward to the hall edge so the doorway has no gap)
  for (const sx of [-1, 1]) {
    const outer = sx * (L.hw + L.roomProj), edge = sx > 0 ? L.ix1 : L.ix0
    out.push({ x0: Math.min(outer + L.roomWallT, edge), z0: L.roomZ0 + L.roomWallT, x1: Math.max(outer - L.roomWallT, edge), z1: L.roomZ1 - L.roomWallT, yAt0: lift, yAt1: lift, axis: 'x' })
  }
  // balcony floors (extend inward to the gallery edge)
  for (const sx of [-1, 1]) {
    const inset = sx * (L.hw + L.balProj) - sx * 0.15, edge = sx > 0 ? L.ix1 : L.ix0
    const bz0 = L.balCz - L.balHalfZ + 0.15, bz1 = L.balCz + L.balHalfZ - 0.15
    out.push({ x0: Math.min(inset, edge), z0: bz0, x1: Math.max(inset, edge), z1: bz1, yAt0: galleryY, yAt1: galleryY, axis: 'x' })
  }
  return out
}

/** A tasteful balustrade run along an open floor edge: newel posts, a bottom
 *  rail, a capped top rail and evenly-spaced turned vase balusters — all pushed
 *  slightly proud of the slab edge so nothing z-fights the slab face. Runs along
 *  `axis` from a0→a1 at the fixed perpendicular coord; `out` (±1) is the proud
 *  direction of that perpendicular. */
const buildBalustrade = (
  g: THREE.Object3D, axis: 'x' | 'z', a0: number, a1: number, fixed: number, y: number,
  railTex: THREE.Material, stoneTex: THREE.Material, out = 1
): void => {
  const len = a1 - a0
  if (len <= 0.4) return
  const mid = (a0 + a1) / 2
  const postH = 1.02
  const f = fixed + 0.06 * out // proud of the slab face
  const rbox = (ac: number, alen: number, cy: number, sy: number, thin: number, mat: THREE.Material): void => {
    if (axis === 'x') box(g, ac, cy, f, alen, sy, thin, mat)
    else box(g, f, cy, ac, thin, sy, alen, mat)
  }
  const rsphere = (ac: number, cy: number, r: number, mat: THREE.Material): void => {
    if (axis === 'x') sphere(g, ac, cy, f, r, mat, 8, 6)
    else sphere(g, f, cy, ac, r, mat, 8, 6)
  }
  const rcyl = (ac: number, cy: number, rt: number, rb: number, hh: number, mat: THREE.Material): void => {
    if (axis === 'x') cyl(g, ac, cy, f, rt, rb, hh, 8, mat)
    else cyl(g, f, cy, ac, rt, rb, hh, 8, mat)
  }
  rbox(mid, len, y + 0.09, 0.1, 0.11, railTex) // moulded bottom rail
  rbox(mid, len, y + postH, 0.1, 0.16, railTex) // capped top rail
  rbox(mid, len, y + postH + 0.07, 0.05, 0.2, stoneTex) // stone coping over the cap
  for (const pa of [a0 + 0.09, a1 - 0.09]) { // carved newel posts + ball finials
    rbox(pa, 0.17, y + postH / 2, postH, 0.17, railTex)
    rbox(pa, 0.2, y + postH + 0.02, 0.08, 0.2, railTex) // cap
    rsphere(pa, y + postH + 0.14, 0.09, flat(0xc9a23a)) // gilt finial
  }
  const spacing = 0.28
  const n = Math.max(2, Math.round(len / spacing))
  for (let i = 1; i < n; i++) {
    const pa = a0 + (len * i) / n
    rcyl(pa, y + postH * 0.5, 0.045, 0.055, postH - 0.16, railTex)
    rsphere(pa, y + postH * 0.42, 0.07, railTex) // belly
  }
}

/** A RAKED (sloped) open stair balustrade — the same turned-baluster
 *  vocabulary as `buildBalustrade` (newel posts + gilt finials, a moulded
 *  bottom rail, a capped top rail with stone coping, vase balusters between),
 *  just built along an incline instead of level ground. Replaces what used to
 *  be a single solid slab tilted to the stair's angle: from below it read as
 *  an oversized ramp jutting into the sky, not a rail you could see through.
 *  Built in LOCAL unrotated space along +z (length `slope`, centred on the
 *  origin) then the whole group is pivoted at the run's MIDPOINT — world
 *  (cheekX, pivotY, midZ) — and rotated by `+ang` about x. `pivotY` is the
 *  step-top height at the middle of the flight (rise/2), so the rake line rides
 *  the treads: the +z (bottom) end drops to the ground and the −z (top) end
 *  climbs to the landing, exactly following the steps. (Previously it used −ang
 *  with pivotY 0 — the rake was inverted AND sunk to grade, so the rail floated
 *  off at the wrong angle: the broken-staircase bug.) */
const buildRakedStairRail = (
  g: THREE.Object3D, cheekX: number, pivotY: number, midZ: number, slope: number, ang: number,
  railTex: THREE.Material, capTex: THREE.Material
): void => {
  const rail = grp()
  rail.position.set(cheekX, pivotY, midZ)
  rail.rotation.x = ang
  g.add(rail)
  const postH = 1.0, half = slope / 2
  box(rail, 0, 0.09, 0, 0.1, 0.1, slope, railTex) // moulded bottom rail, following the rake
  box(rail, 0, postH, 0, 0.1, 0.16, slope, railTex) // capped top rail
  box(rail, 0, postH + 0.07, 0, 0.05, 0.2, slope + 0.1, capTex) // stone coping over the cap
  for (const pz of [-half + 0.09, half - 0.09]) { // newel posts + gilt finials at both ends
    // an UPRIGHT post (0.17 square × postH tall) — the dims used to be swapped
    // (postH along X), so each end grew a 1 m bar jutting sideways out of the
    // cheek instead of a post: the "broken/wrongly-rotated railing end" bug.
    box(rail, 0, postH / 2, pz, 0.17, postH, 0.17, railTex)
    box(rail, 0, postH + 0.02, pz, 0.2, 0.08, 0.2, railTex) // squared cap on top of the post
    sphere(rail, 0, postH + 0.14, pz, 0.09, flat(0xc9a23a), 8, 6)
  }
  const spacing = 0.28
  const n = Math.max(2, Math.round(slope / spacing))
  for (let i = 1; i < n; i++) {
    const pz = -half + (slope * i) / n
    cyl(rail, 0, postH * 0.5, pz, 0.045, 0.055, postH - 0.16, 8, railTex)
    sphere(rail, 0, postH * 0.42, pz, 0.07, railTex, 8, 6)
  }
}

/** The villa's staircase to the second floor: a solid sloped soffit + side
 *  stringers, real climbing treads and risers on top, and a sloped handrail with
 *  balusters on the open side. The player's WalkSurface stays the single slope
 *  underneath, so the visual steps never change how you actually ascend. */
const buildStaircase = (
  g: THREE.Object3D, L: ReturnType<typeof villaLayout>,
  treadTex: THREE.Material, sideTex: THREE.Material
): void => {
  const { rampX, rampHalfW, rampZ0, rampZ1, midY } = L
  const run = rampZ1 - rampZ0 // z length (positive; bottom is +z)
  const rise = midY
  const slope = Math.hypot(run, rise)
  const ang = Math.atan2(rise, run) // tilt about x: +z end low, −z end high
  const midZ = (rampZ0 + rampZ1) / 2
  const hwid = rampHalfW - 0.03 // slight inset from the wall
  // solid sloped soffit under the steps (closes the underside)
  const base = box(g, rampX, midY / 2 - 0.12, midZ, hwid * 2, 0.18, slope, sideTex)
  base.rotation.x = ang
  // side stringers flanking the run
  for (const sx of [rampX - hwid, rampX + hwid]) {
    const str = box(g, sx, midY / 2, midZ, 0.1, 0.42, slope + 0.06, sideTex)
    str.rotation.x = ang
  }
  // climbing treads + risers. Tread TOP tracks the walk-slope height at its
  // centre so the player's feet land on the steps. A rounded bull-nose lip
  // proud of each riser reads as a real moulded tread.
  const N = Math.max(9, Math.round(rise / 0.2))
  const heightAt = (z: number): number => rise * (rampZ1 - z) / run // 0 at base, rise at top
  for (let i = 0; i < N; i++) {
    const f = (i + 0.5) / N
    const z = rampZ1 + (rampZ0 - rampZ1) * f // tread centre (climbs toward −z)
    const yTop = rise * f
    const td = run / N
    box(g, rampX, yTop - 0.05, z, hwid * 2 - 0.06, 0.1, td * 1.28, treadTex) // tread
    const zr = z + td / 2 // lower (front) edge of this tread
    const bn = cyl(g, rampX, yTop - 0.02, zr + 0.02, 0.035, 0.035, hwid * 2 - 0.08, 10, treadTex) // bull-nose
    bn.rotation.z = Math.PI / 2
    box(g, rampX, heightAt(zr) + (rise / N) / 2, zr, hwid * 2 - 0.1, rise / N + 0.02, 0.06, sideTex) // riser
  }
  // bullnose bottom step (a broader landing tread) + carved newel with ball finial
  box(g, rampX, 0.02, rampZ1 + 0.18, hwid * 2 + 0.24, 0.1, 0.6, treadTex)
  // handrail on the OPEN (−x) side: turned balusters + a sloped moulded rail
  const hrX = rampX - hwid - 0.04
  const railTop = box(g, hrX, midY / 2 + 0.94, midZ, 0.09, 0.12, slope, sideTex)
  railTop.rotation.x = ang
  const newel = (z: number, y: number): void => {
    box(g, hrX, y + 0.5, z, 0.15, 1.05, 0.15, sideTex)
    box(g, hrX, y + 1.02, z, 0.18, 0.08, 0.18, sideTex)
    sphere(g, hrX, y + 1.14, z, 0.085, flat(0xc9a23a), 8, 6) // gilt finial
  }
  newel(rampZ1 + 0.02, heightAt(rampZ1 + 0.02))
  newel(rampZ0 + 0.06, heightAt(rampZ0 + 0.06))
  for (let i = 1; i < N; i++) {
    const f = i / N
    const z = rampZ1 + (rampZ0 - rampZ1) * f
    const hb = heightAt(z)
    cyl(g, hrX, hb + 0.46, z, 0.04, 0.05, 0.86, 8, sideTex) // turned baluster
    sphere(g, hrX, hb + 0.4, z, 0.06, sideTex, 8, 6)
  }
}

/** A solid round corner turret: ashlar drum, corbelled string course, weathered-
 *  copper conical roof, a gilt finial, and tall leaded slit windows on its two
 *  outward faces (+z and the outward x, `outX`). */
const buildVillaTower = (
  g: THREE.Object3D, cx: number, cz: number, R: number, top: number, outX: number,
  wallTex: THREE.Material, coneTex: THREE.Material, ringTex: THREE.Material,
  hallArch?: { floorY: number; head: number }
): void => {
  // `top` is the WORLD y of the eaves line; the drum rises from GRADE (y=0) up to
  // it, so the tower visibly reaches the ground floor (built in world space, not
  // the raised subgroup).
  const SEG = 20
  // A partial-cylinder band [y0..y1] swept over `thetaLength` from `thetaStart`
  // (THREE's theta uses x=r·sinθ, z=r·cosθ — the SAME convention as the windows).
  const drumBand = (y0: number, y1: number, thetaStart: number, thetaLength: number, m: THREE.Material): void => {
    const geo = new THREE.CylinderGeometry(R, R, y1 - y0, SEG, 1, false, thetaStart, thetaLength)
    const mesh = new THREE.Mesh(geo, m)
    mesh.position.set(cx, (y0 + y1) / 2, cz)
    g.add(mesh)
  }
  if (hallArch) {
    // ARCHWAY: the drum's interior-facing lower band is left OPEN (a stone alcove
    // carried on the tower above), so the round tower no longer blocks the path
    // into the hall/stairs. The opening faces the building interior (toward the
    // origin), hidden from outside by the manor itself; the full solid drum above
    // the arch head is carried across the opening (its capped underside = the
    // flat arch soffit). Below the hall floor the drum stays fully solid.
    const hd = Math.atan2(-cx, -cz) // direction from the tower toward the interior
    const openHalf = 0.95 // ~109° opening
    const solidStart = hd + openHalf, solidLen = Math.PI * 2 - openHalf * 2
    const y0 = hallArch.floorY, y1 = hallArch.floorY + hallArch.head
    const wallD = (wallTex as THREE.MeshBasicMaterial).clone(); wallD.side = THREE.DoubleSide // alcove shows its concave face
    drumBand(0, y0, 0, Math.PI * 2, wallTex) // solid base band (inside the plinth)
    drumBand(y0, y1, solidStart, solidLen, wallD) // open alcove band (C-shaped arc)
    drumBand(y1, top, 0, Math.PI * 2, wallTex) // solid drum above the arch head
    // an arched surround ring picking out the opening head, set proud of the drum
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.09, R + 0.09, 0.34, SEG, 1, true, hd - openHalf, openHalf * 2), ringTex)
    ring.position.set(cx, y1, cz)
    g.add(ring)
  } else {
    cyl(g, cx, top / 2, cz, R, R + 0.06, top, 20, wallTex) // masonry drum (slight batter), grade→eaves
  }
  // corbelled string course — BOTH radii clearly proud of the drum so it reads as
  // a projecting band, never coplanar with the drum surface (that z-fought)
  cyl(g, cx, top - 0.55, cz, R + 0.18, R + 0.1, 0.34, 20, ringTex)
  cyl(g, cx, top - 0.05, cz, R + 0.16, R + 0.16, 0.16, 20, ringTex) // eaves ring
  const coneH = 3.6
  cone(g, cx, top + coneH / 2, cz, R + 0.3, coneH, 28, coneTex) // copper cone (smoother silhouette)
  cyl(g, cx, top + coneH + 0.14, cz, 0.045, 0.055, 0.34, 8, ringTex) // finial spike
  sphere(g, cx, top + coneH + 0.36, cz, 0.12, flat(0xc9a23a), 10, 8) // gilt ball
  const glass = texD('glass-leaded', 1, 2)
  const frame = tex('timber-carved', 1, 2)
  // a tall leaded slit as a small GROUP rotated to face outward along `a` and set
  // well PROUD of the drum, so nothing sits on (or clips through) the curved
  // surface — the old axis-aligned bars floated off the round wall. Windows climb
  // the full drum height (skipping the plinth band so none open into the base).
  const slit = (a: number): void => {
    for (let wy = 2.8; wy < top - 1.3; wy += 2.4) {
      const win = grp()
      plane(win, 0, 0, 0.03, 0.36, 1.05, glass) // pane, proud
      for (const sx of [-0.24, 0.24]) box(win, sx, 0, 0.05, 0.07, 1.16, 0.07, frame) // jambs
      for (const sy of [-0.6, 0.6]) box(win, 0, sy, 0.05, 0.52, 0.09, 0.07, frame) // head + sill
      const surf = R + 0.05
      win.position.set(cx + Math.sin(a) * surf, wy, cz + Math.cos(a) * surf)
      win.rotation.y = a
      g.add(win)
    }
  }
  slit(0) // facing +z (front)
  slit(outX >= 0 ? Math.PI / 2 : -Math.PI / 2) // facing outward along x
}

/** The FOUNDATION plinth the raised manor stands on: a rusticated-ashlar base
 *  (bottom sunk below grade, top at `lift`) with a bold moulded plinth cornice.
 *  Built in WORLD space (NOT the raised subgroup). */
const buildFoundation = (
  g: THREE.Object3D, L: ReturnType<typeof villaLayout>,
  ashlarTex: (w: number, h: number) => THREE.Material, capTex: (w: number, h: number) => THREE.Material
): void => {
  const { hw, hd, lift, plinthMargin: m } = L
  // each plinth block (the big main block AND the two smaller side-room blocks)
  // gets its OWN world-sized material — a single fixed-repeat material shared
  // between them mismatched the stone scale between the main plinth and the
  // side-room plinths (the "plinth trim" part of the amateur-builder bug).
  const plinth = (x0: number, x1: number, z0: number, z1: number): void => {
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0, dd = z1 - z0
    box(g, cx, (lift - 0.2) / 2, cz, w, lift + 0.2, dd, ashlarTex(w, lift + 0.2)) // body (bottom −0.2 below grade)
    box(g, cx, lift - 0.09, cz, w + 0.24, 0.2, dd + 0.24, capTex(w + 0.24, dd + 0.24)) // moulded plinth cornice at the top
  }
  plinth(-hw - m, hw + m, -hd - m, L.perronFront) // main block (front extends to the perron)
  for (const sx of [-1, 1]) { // a block under each side room
    const ox = sx * (hw + L.roomProj)
    plinth(Math.min(sx * hw, ox) - 0.3, Math.max(sx * hw, ox), L.roomZ0 - 0.3, L.roomZ1 + 0.3)
  }
}

/** The grand BAROQUE exterior staircase: ONE broad, symmetric straight flight of
 *  moulded stone treads rising from the ground to the raised entrance landing,
 *  flanked by closed-string cheek walls with coping + ball finials, and a
 *  balustraded landing at the door. Built in WORLD space, standing in front of the
 *  plinth. The player ascends the single ramp WalkSurface from `villaSurfaces`. */
const buildGrandStair = (
  g: THREE.Object3D, L: ReturnType<typeof villaLayout>,
  treadTex: THREE.Material, sideTex: (w: number, h: number) => THREE.Material, capTex: THREE.Material
): void => {
  const { lift, perronFront, stairBottomZ, flightOuter } = L
  const run = stairBottomZ - perronFront, rise = lift, halfW = flightOuter
  const slope = Math.hypot(run, rise), ang = Math.atan2(rise, run)
  const midZ = (perronFront + stairBottomZ) / 2
  // STACKED step boxes, one per riser: each box is ONE step tall (its own y-band
  // i·stepH … (i+1)·stepH) and runs from its exposed nose back INTO the plinth
  // (biting `BITE` past `perronFront`). Because each box owns a distinct y-band,
  // no two step boxes share a side (x=±halfW) or back (z=perronFront) face — and
  // biting into the plinth buries each back face inside the foundation instead of
  // laying it flush on the plinth's front face. That kills the coplanar z-fight
  // the old full-height "nested" blocks produced (every block reached back to
  // perronFront, so all their sides AND backs coincided → the dithered wall).
  const N = Math.max(8, Math.round(rise / 0.17))
  const going = run / N, stepH = rise / N
  const BITE = 0.4 // how far each tread's back sinks into the plinth (interpenetrate)
  for (let i = 0; i < N; i++) {
    const frontZ = stairBottomZ - i * going // this step's exposed nose
    const backZ = perronFront - BITE // buried inside the plinth
    const cz = (frontZ + backZ) / 2, dz = frontZ - backZ
    const cy = (i + 0.5) * stepH
    // each block gets its OWN world-sized material so the ashlar scale stays even
    box(g, 0, cy, cz, halfW * 2, stepH, dz, texFor('villa-ashlar', halfW * 2, stepH, 1.9))
    const bn = cyl(g, 0, (i + 1) * stepH - 0.03, frontZ - 0.03, 0.05, 0.05, halfW * 2 - 0.04, 10, capTex) // proud nosing
    bn.rotation.z = Math.PI / 2
  }
  // OPEN raked stair balustrade each side, following the incline — see
  // `buildRakedStairRail`. This used to be a solid tilted slab (a "closed-
  // string cheek wall"): from below its huge raked face read as an oversized
  // ramp jutting into the sky, not a rail. A real open rail — bottom/top rail,
  // vase balusters, newel posts with finials at both ends — reads correctly
  // from every angle and lets you see the steps (and the town) through it.
  for (const sx of [-1, 1]) {
    const cheekX = sx * (flightOuter - 0.11)
    // pivot at the step-top height mid-flight (rise/2) so the rake rides the treads
    buildRakedStairRail(g, cheekX, rise / 2, midZ, slope + 0.2, ang, sideTex(0.12, 1.0), capTex)
  }
  // balustraded landing edges flanking the door approach (on the perron top)
  for (const sx of [-1, 1]) {
    buildBalustrade(g, 'z', L.hd - L.t + 0.1, perronFront - 0.1, sx * L.landHalfX, lift, treadTex, capTex, sx)
  }
}

/** A single-storey, flat-roofed SIDE ROOM projecting off one side (±x), back half,
 *  entered through the doorway carved in the shared side wall (see buildShell's
 *  sideOpenings). Walls / floor / flat roof + cornice + a leaded window on the
 *  outer face. Enclosing colliders come from `villaLocalColliders`. Built inside
 *  the raised subgroup (local y). */
const buildSideRoom = (
  g: THREE.Object3D, L: ReturnType<typeof villaLayout>, sx: number,
  wallTex: (w: number, h: number) => THREE.Material, roofTex: THREE.Material, trimTex: THREE.Material, floorTex: THREE.Material
): void => {
  const rt = L.roomWallT, H = L.roomH
  const inner = sx * L.hw, outer = sx * (L.hw + L.roomProj)
  const cx = (inner + outer) / 2, len = Math.abs(outer - inner)
  const cz = (L.roomZ0 + L.roomZ1) / 2, dep = L.roomZ1 - L.roomZ0
  box(g, cx, 0, cz, len, 0.2, dep, floorTex) // floor slab (top at 0.1)
  // outer wall (dep×H) vs back/front walls (len×H) are DIFFERENT real sizes — each
  // gets its own world-sized material so the little side-room reads the same
  // ashlar scale as the main shell, not a fixed repeat mismatched between its
  // own faces.
  box(g, outer - sx * rt / 2, H / 2, cz, rt, H, dep, wallTex(dep, H)) // outer wall
  box(g, cx, H / 2, L.roomZ0 + rt / 2, len, H, rt, wallTex(len, H)) // back wall
  box(g, cx, H / 2, L.roomZ1 - rt / 2, len, H, rt, wallTex(len, H)) // front wall
  box(g, cx, H + 0.08, cz, len + 0.3, 0.16, dep + 0.3, roofTex) // flat roof slab
  box(g, cx, H - 0.05, cz, len + 0.36, 0.14, dep + 0.36, trimTex) // moulded cornice band
  box(g, cx, H + 0.2, cz, len + 0.2, 0.16, dep + 0.2, trimTex) // parapet
  // a leaded window on the outer face, well proud of the masonry
  const glass = texD('glass-leaded', 2, 2), frame = tex('timber-carved', 1, 1)
  const wx = outer - sx * 0.06
  plane(g, wx, 1.55, cz, 1.5, 1.6, glass, sx > 0 ? Math.PI / 2 : -Math.PI / 2)
  for (const dz of [-0.82, 0.82]) box(g, outer - sx * 0.05, 1.55, cz + dz, 0.1, 1.75, 0.1, frame)
  box(g, outer - sx * 0.05, 2.42, cz, 0.1, 0.12, 1.8, frame)
  box(g, outer - sx * 0.05, 0.68, cz, 0.1, 0.12, 1.8, frame)
}

/** A projecting second-floor BALCONY off one side (±x) at the gallery level,
 *  reached through the balcony doorway. A stone slab + a chest-high balustrade on
 *  the three open edges (the inner edge is the wall). Built inside the raised
 *  subgroup (local y = midY = gallery). */
const buildVillaBalcony = (
  g: THREE.Object3D, L: ReturnType<typeof villaLayout>, sx: number,
  slabTex: THREE.Material, railTex: THREE.Material, stoneTex: THREE.Material
): void => {
  const y = L.midY // local gallery height
  const inner = sx * L.hw, outer = sx * (L.hw + L.balProj)
  const cx = (inner + outer) / 2, len = Math.abs(outer - inner)
  const bz0 = L.balCz - L.balHalfZ, bz1 = L.balCz + L.balHalfZ
  const cz = (bz0 + bz1) / 2, dep = bz1 - bz0
  box(g, cx, y - 0.1, cz, len + 0.1, 0.2, dep, slabTex) // slab (top at gallery level)
  // moulded corbel brackets under the slab
  for (const bz of [bz0 + 0.4, cz, bz1 - 0.4]) cyl(g, outer - sx * 0.2, y - 0.45, bz, 0.14, 0.2, 0.5, 8, stoneTex)
  // balustrade: outer edge (along z) + the two z-ends (along x)
  buildBalustrade(g, 'z', bz0 + 0.1, bz1 - 0.1, outer, y, railTex, stoneTex, sx)
  buildBalustrade(g, 'x', Math.min(inner, outer) + 0.05, Math.max(inner, outer) - 0.05, bz0, y, railTex, stoneTex, -1)
  buildBalustrade(g, 'x', Math.min(inner, outer) + 0.05, Math.max(inner, outer) - 0.05, bz1, y, railTex, stoneTex, 1)
}

/** Panelled interior walls: a carved-timber wainscot dado around the hall, and a
 *  claret damask feature-wall on the windowless back wall (kept below the windows
 *  on the side walls so they still read from inside). */
const buildVillaInterior = (
  g: THREE.Object3D, L: ReturnType<typeof villaLayout>,
  wainscotTex: THREE.Material
): void => {
  const { hw, hd, t, ix0, ix1, d } = L
  const dadoH = 1.12
  // side-wall dados — the panel's wall-side face is held 0.04 OFF the inner wall
  // face (was coplanar → z-fight): panel depth 0.06, centred 0.07 into the room.
  // Split into a back + front run so the panelling clears the side doorway column.
  const dc0 = L.sideDoorZc - L.sideDoorW / 2 - 0.15, dc1 = L.sideDoorZc + L.sideDoorW / 2 + 0.15
  const zLo = -(hd - t) + 0.1, zHi = (hd - t) - 0.1
  const runs: Array<[number, number]> = [[zLo, dc0], [dc1, zHi]]
  for (const sx of [-1, 1]) for (const [ra, rb] of runs) {
    if (rb - ra < 0.2) continue
    const rc = (ra + rb) / 2, rl = rb - ra
    box(g, sx * (hw - t) - sx * 0.07, dadoH / 2, rc, 0.06, dadoH, rl, wainscotTex)
    box(g, sx * (hw - t) - sx * 0.06, dadoH + 0.04, rc, 0.09, 0.08, rl, wainscotTex) // chair rail
  }
  // front-pier dados either side of the door (held 0.04 off the inner front face)
  const gap = d.doorW / 2, pierW = hw - gap
  for (const sx of [-1, 1]) {
    box(g, sx * (gap + pierW / 2), dadoH / 2, hd - t - 0.07, pierW - 0.1, dadoH, 0.06, wainscotTex)
    box(g, sx * (gap + pierW / 2), dadoH + 0.04, hd - t - 0.06, pierW - 0.1, 0.08, 0.09, wainscotTex)
  }
  // back wall: dado + damask above, both held well off the inner back face
  box(g, 0, dadoH / 2, -hd + t + 0.07, ix1 - ix0, dadoH, 0.06, wainscotTex)
  box(g, 0, dadoH + 0.04, -hd + t + 0.06, ix1 - ix0, 0.08, 0.09, wainscotTex)
  const dTop = 6.3
  const dw = ix1 - ix0 - 0.1
  plane(g, 0, (dadoH + 0.1 + dTop) / 2, -hd + t + 0.1, dw, dTop - dadoH - 0.1, tex('villa-damask', Math.max(1, Math.round(dw / 1.3)), Math.max(1, Math.round((dTop - dadoH) / 1.3))))
}

const buildHouseVilla = (): THREE.Group => {
  const g = grp()
  const L = villaLayout()
  // one shared texel density (2.4 m/tile — matching the rich-house ashlar
  // convention) for EVERY ashlar surface on the manor: the flat shell walls, the
  // foundation plinth, the two round tower drums, and the side-room walls all
  // call this with THEIR OWN real world width/height, so the whole building
  // reads as one consistent stone size instead of a fixed repeat that happened
  // to look right on only one of those surfaces (the old amateur-builder bug).
  const ashlar = (w: number, h: number): THREE.Material => texFor('villa-ashlar', w, h, 2.4)
  const carved = tex('timber-carved')
  const floorTex = tex('wood-plank', 6, 4), rail = tex('timber-carved')
  // minor trim (copings, rings, capitals, ball finials) stays a plain fixed
  // material — small decorative accents, not the big-panel scale mismatch.
  const stone = tex('stone-ashlar', 3, 1)
  const marble = tex('villa-marble', 5, 5)
  const copper = tex('roof-copper', 3, 3)
  // ── FOUNDATION plinth + grand exterior stair live in WORLD space (from grade) ──
  buildFoundation(g, L, ashlar, (w, h) => texFor('stone-ashlar', w, h, 2.4))
  // treads use a plain cut-stone tile (busy marble read as a flat checkerboard)
  buildGrandStair(g, L, tex('villa-ashlar', 4, 1), ashlar, stone)
  // ── the whole manor SHELL is built inside a subgroup raised +lift, standing on
  //    the plinth. Its walls' door anchors therefore land at y ≈ lift. ──
  const raised = grp()
  raised.position.y = L.lift
  g.add(raised)
  // doorways carved in BOTH side walls: a ground band (hall→side room) stacked
  // under a gallery band (gallery→balcony).
  const dc0 = L.sideDoorZc - L.sideDoorW / 2, dc1 = L.sideDoorZc + L.sideDoorW / 2
  const sideOpenings: SideOpening[] = [{
    z0: dc0, z1: dc1,
    bands: [{ y0: 0, y1: L.roomDoorH }, { y0: L.midY, y1: L.midY + L.balDoorH }]
  }]
  // no front-pier windows — the two front corners are the round TOWERS. Windows
  // live on the side walls (front position only; the back is the doorway column).
  buildShell(raised, L.d, ashlar, marble, tex('villa-roof', 4, 3), carved,
    { scale: 0.85, sides: 2, front: false, ornate: true }, sideOpenings)
  // ── panelled interior walls ──
  buildVillaInterior(raised, L, tex('timber-carved', 4, 1))
  // ── upper GALLERY slab over the back portion (inset from walls by SKIN) ──
  const slabW = (L.ix1 - L.ix0) - SKIN * 2
  box(raised, 0, L.midY, (L.slabZ0 + L.slabZ1) / 2, slabW, 0.2, L.slabZ1 - L.slabZ0, floorTex)
  // balustrade along the open (front) edge, up to the interior-stair landing
  const railX1 = L.rampX - L.rampHalfW - 0.02
  buildBalustrade(raised, 'x', L.ix0 + 0.12, railX1, L.slabZ1, L.midY + 0.1, rail, stone, 1)
  // ── the crafted interior STAIRCASE up to the gallery (against the +x wall) ──
  buildStaircase(raised, L, floorTex, rail)
  // ── two round corner TOWERS with copper cones — built in WORLD space so their
  //    drums rise from grade (through the plinth) to the eaves, not floating on the
  //    raised subgroup. `top` = raised-body height + lift keeps the eaves where they
  //    were relative to the roof. ──
  const towerArch = { floorY: L.lift, head: 2.6 } // interior alcove opening: hall floor → 2.6 m
  // the drum is a CYLINDER — its wrap-around surface is `circumference × height`,
  // not `diameter × height`; sizing the tiling off the diameter (as the old fixed
  // (6,5) repeat effectively did) is exactly why the tower's stones read smaller
  // than the flat walls' in the reported screenshots.
  const towerTop = L.lift + L.towerBody
  const towerWall = ashlar(2 * Math.PI * L.towerR, towerTop)
  buildVillaTower(g, -L.towerCx, L.towerCz, L.towerR, towerTop, -1, towerWall, copper, stone, towerArch)
  buildVillaTower(g, L.towerCx, L.towerCz, L.towerR, towerTop, 1, towerWall, copper, stone, towerArch)
  // ── two enclosed SIDE ROOMS (hall-accessed) + two BALCONIES above them ──
  for (const sx of [-1, 1]) {
    buildSideRoom(raised, L, sx, ashlar, stone, carved, marble)
    buildVillaBalcony(raised, L, sx, marble, rail, stone)
  }
  // ── grand entrance PORTICO on the raised landing: columns, entablature, pediment ──
  const pz = L.hd + 0.55, colH = 3.2, portW = L.d.doorW + 1.9
  for (const sx of [-(L.d.doorW / 2 + 0.55), L.d.doorW / 2 + 0.55]) {
    cyl(raised, sx, 0.13, pz, 0.26, 0.3, 0.26, 16, stone) // moulded base
    cyl(raised, sx, colH / 2 + 0.22, pz, 0.19, 0.21, colH - 0.24, 16, ashlar(2 * Math.PI * 0.2, colH - 0.24)) // fluted shaft
    cyl(raised, sx, colH + 0.3, pz, 0.28, 0.2, 0.2, 16, stone) // capital
  }
  box(raised, 0, colH + 0.52, pz, portW, 0.34, 0.72, carved) // entablature beam (top at colH+0.69)
  const ph = 0.95
  const ps = new THREE.Shape()
  ps.moveTo(-portW / 2, 0); ps.lineTo(portW / 2, 0); ps.lineTo(0, ph); ps.closePath()
  const pgeo = new THREE.ExtrudeGeometry(ps, { depth: 0.5, bevelEnabled: false })
  pgeo.translate(0, 0, -0.25)
  const ped = new THREE.Mesh(pgeo, ashlar(portW, ph))
  // sits a clean 0.05 ABOVE the beam top and proud of the beam face in z
  const pedY = colH + 0.74
  ped.position.set(0, pedY, pz + 0.14)
  raised.add(ped)
  box(raised, 0, pedY + ph + 0.02, pz + 0.14, portW + 0.2, 0.1, 0.62, copper) // copper ridge cap
  return g
}

// ── FOR SALE sign post ─────────────────────────────────────────────────────────
const buildHouseSign = (): THREE.Group => {
  const g = grp()
  const wood = tex('wood-dark', 1, 3)
  const board = tex('furniture-wood', 1, 1)
  // post + a little pointed cap
  cyl(g, 0, 0.9, 0, 0.07, 0.08, 1.8, 8, wood)
  cone(g, 0, 1.86, 0, 0.09, 0.14, 6, wood)
  // a hanging board slung under a short arm
  box(g, 0, 1.68, 0.14, 0.06, 0.06, 0.3, wood) // arm
  for (const sx of [-0.28, 0.28]) box(g, sx, 1.4, 0.28, 0.02, 0.16, 0.02, tex('iron-forge')) // chains
  box(g, 0, 1.16, 0.28, 0.78, 0.42, 0.06, board) // board frame
  // "FOR SALE" face — a parchment plane with a bold red bar (double-sided)
  plane(g, 0, 1.16, 0.32, 0.66, 0.32, texD('parchment', 1, 1))
  plane(g, 0, 1.16, -0.32, 0.66, 0.32, texD('parchment', 1, 1), Math.PI)
  box(g, 0, 1.24, 0.33, 0.6, 0.06, 0.01, flat(0xb0342a)) // red banner bar
  box(g, 0, 1.08, 0.33, 0.6, 0.06, 0.01, flat(0xb0342a))
  return g
}

/** Transform a LOCAL-frame walk surface onto a CARDINAL placement (0/±90°/180°)
 *  at (ox,oz). Houses snap to the cardinals (Q/E rotate 90°), so this needs to be
 *  exact only for those: it rotates the AABB, swaps the slope axis on a quarter
 *  turn, and keeps the high/low ends attached to the right corners. Exported so
 *  the rotation is unit-tested. */
export const rotSurface = (s: WalkSurface, ox: number, oz: number, rot: number): WalkSurface => {
  const c = Math.round(Math.cos(rot)), sn = Math.round(Math.sin(rot))
  const rx = (x: number, z: number): number => x * c + z * sn
  const rz = (x: number, z: number): number => -x * sn + z * c
  const cx = [rx(s.x0, s.z0), rx(s.x1, s.z0), rx(s.x0, s.z1), rx(s.x1, s.z1)]
  const cz = [rz(s.x0, s.z0), rz(s.x1, s.z0), rz(s.x0, s.z1), rz(s.x1, s.z1)]
  // the slope end-midpoints (yAt0 end → yAt1 end), rotated, decide the new axis + order
  const e0 = s.axis === 'x' ? { x: s.x0, z: (s.z0 + s.z1) / 2 } : { x: (s.x0 + s.x1) / 2, z: s.z0 }
  const e1 = s.axis === 'x' ? { x: s.x1, z: (s.z0 + s.z1) / 2 } : { x: (s.x0 + s.x1) / 2, z: s.z1 }
  const w0x = rx(e0.x, e0.z), w0z = rz(e0.x, e0.z), w1x = rx(e1.x, e1.z), w1z = rz(e1.x, e1.z)
  const axis: 'x' | 'z' = Math.abs(w1x - w0x) >= Math.abs(w1z - w0z) ? 'x' : 'z'
  const startIsMin = axis === 'x' ? w0x <= w1x : w0z <= w1z
  return {
    x0: ox + Math.min(...cx), z0: oz + Math.min(...cz), x1: ox + Math.max(...cx), z1: oz + Math.max(...cz),
    axis, yAt0: startIsMin ? s.yAt0 : s.yAt1, yAt1: startIsMin ? s.yAt1 : s.yAt0
  }
}

const structuralHouse = (
  id: string, name: string, price: number, build: () => THREE.Group, footprint: number,
  localSurfaces?: () => WalkSurface[], localColliders?: () => LBox[], customWalls = false,
  // world-y the front door sits at — 0 for the flat small/middle house, VILLA_LIFT
  // for the raised manor (see `doorSpecFor`).
  doorLiftY = 0
): G2Prop => ({
  id, name, usage: `A ${name.toLowerCase()} for sale — place its sign in front.`,
  kind: 'mob', category: 'houses', footprint, structural: true, build,
  parts: (ox, oz, rot) => {
    const d = HOUSE_DIMS[id]!
    const surfaces = localSurfaces ? localSurfaces().map((s) => rotSurface(s, ox, oz, rot)) : ([] as WalkSurface[])
    // `customWalls` houses (the raised manor) emit their FULL perimeter from
    // `localColliders` (raised walls, split around side doorways) — the flat
    // generic `wallColliders` would double a ground-level, gapless perimeter.
    const colliders = customWalls ? [] as Aabb[] : wallColliders(ox, oz, rot, d, 0)
    if (localColliders) for (const b of localColliders()) colliders.push(rotAabb(b, ox, oz, rot))
    return { surfaces, colliders, door: doorSpecFor(d, ox, oz, rot, doorLiftY) }
  }
})

export const HOUSING_PROPS: G2Prop[] = [
  structuralHouse('houseSmall', 'Small House', 1000, buildHouseSmall, 3.0),
  structuralHouse('houseMiddle', 'Middle House', 5000, buildHouseMiddle, 4.0),
  structuralHouse('houseVilla', 'Villa', 25000, buildHouseVilla, 8.0, villaSurfaces, villaLocalColliders, true, VILLA_LIFT),
  {
    id: 'houseSign', name: 'For Sale Sign', usage: 'A house-for-sale sign post.',
    kind: 'mob', category: 'houses', footprint: 0.5, build: buildHouseSign
  }
]
