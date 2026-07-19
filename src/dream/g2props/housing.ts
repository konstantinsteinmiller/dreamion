import * as THREE from 'three'
import { type G2Prop, flat, tex, texD, grp, box, cyl, cone, plane, sphere } from './kit'
import type { Aabb, WalkSurface } from '@/dream/worldKit'
import { SKIN } from '@/dream/worldKit'
import { registerInteractable, unregisterInteractable } from '@/game/interactables'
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
 * Every house's front door is a WORKING [E] interactable (see `wireHouseDoor`):
 * it self-registers on first render (once its placement transform is live) so
 * the level editor never has to know houses have doors, swings INWARD into the
 * room, and swaps a doorway blocker in/out of the live world colliders.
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
  houseVilla: { hw: 7.4, hd: 6.4, wall: 0.34, wallH: 7.0, doorW: 1.9 }
}

/** The villa's upper-floor height (walk surface for the second storey + the top
 *  of its ramp). Exported so the walk-surface parts and the mesh agree. */
export const VILLA_MID_Y = 3.5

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

/** The level-editor's reactive editor-mode flag, resolved LAZILY (never a static
 *  import) so the housing prop module doesn't create a circular import with
 *  levelEditor → g2props/index → housing (which would TDZ-crash HOUSING_PROPS,
 *  and drag the whole editor graph into the lightweight rotSurface unit test).
 *  While unresolved (a microtask at boot, or in tests) it reads as "not editing",
 *  which is the safe default. */
let editorFlag: { value: boolean } | null = null
const inEditor = (): boolean => editorFlag?.value === true
const resolveEditorFlag = (): void => {
  if (editorFlag) return
  void import('@/game/systems/levelEditor')
    .then((m) => { editorFlag = m.editorMode })
    .catch(() => { /* editor not present (e.g. unit test) — stay non-editing */ })
}

let doorSeq = 0

/**
 * Wire a placed house's closed front-door leaf as a working [E] interactable.
 * Runs its world-space setup on FIRST RENDER — when the level editor's placement
 * transform (`node.position`/`rotation`) is already applied and `matrixWorld` is
 * live — so it stays entirely self-contained inside the prop build. Pressing E
 * swings the leaf INWARD (openRot > 0 rotates the +x free edge toward −z, the
 * interior), toggles a doorway blocker in the live world colliders (closed ⇒
 * blocked, open ⇒ passable), and everything unregisters when the house node is
 * removed from the scene.
 */
const wireHouseDoor = (
  root: THREE.Object3D, hinge: THREE.Object3D, leaf: THREE.Mesh,
  d: HouseDim, doorH: number, openRot: number
): void => {
  const id = `housedoor-${++doorSeq}`
  const zFace = d.hd - d.wall / 2 // door plane (front wall centreline), local
  let booted = false
  let open = false
  let animId = 0
  let blocker: Aabb | null = null
  let colliders: Aabb[] | null = null

  const worldPoint = (lx: number, ly: number, lz: number): THREE.Vector3 =>
    new THREE.Vector3(lx, ly, lz).applyMatrix4(root.matrixWorld)

  // doorway blocker in world space — the local box corners transformed, then
  // min/max'd (exact for the cardinal placements houses snap to).
  const doorwayAabb = (): Aabb => {
    const g = d.doorW / 2 + 0.04, th = d.wall
    const pts = [
      worldPoint(-g, 0, zFace - th / 2), worldPoint(g, 0, zFace - th / 2),
      worldPoint(-g, 0, zFace + th / 2), worldPoint(g, 0, zFace + th / 2)
    ]
    const xs = pts.map((p) => p.x), zs = pts.map((p) => p.z)
    const y0 = worldPoint(0, 0, zFace).y
    return {
      x0: Math.min(...xs), z0: Math.min(...zs), x1: Math.max(...xs), z1: Math.max(...zs),
      y0, y1: y0 + doorH + 0.1
    }
  }

  const applyBlock = (blocked: boolean): void => {
    if (!colliders || !blocker) return
    const i = colliders.indexOf(blocker)
    if (!blocked && i >= 0) colliders.splice(i, 1)
    else if (blocked && i < 0) colliders.push(blocker)
  }

  const setOpen = (v: boolean): void => {
    open = v
    applyBlock(!v)
    const from = hinge.rotation.y
    const to = v ? openRot : 0
    if (animId) cancelAnimationFrame(animId)
    const t0 = performance.now(), dur = 260
    const tick = (now: number): void => {
      const k = Math.min(1, (now - t0) / dur)
      const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2 // easeInOut
      hinge.rotation.y = from + (to - from) * e
      animId = k < 1 ? requestAnimationFrame(tick) : 0
    }
    animId = requestAnimationFrame(tick)
  }

  const boot = (): void => {
    if (booted) return
    booted = true
    resolveEditorFlag()
    const eng = (window as unknown as { __dreamEngine?: { getWorld?: () => { colliders: Aabb[] } } }).__dreamEngine
    colliders = eng?.getWorld?.()?.colliders ?? null
    blocker = doorwayAabb()
    applyBlock(true) // houses start with the door SHUT (and blocking)
    const p = worldPoint(0, 0, zFace)
    registerInteractable({
      id, kind: 'prop', x: p.x, z: p.z, y: p.y, labelY: doorH * 0.6, radius: 2.6,
      enabled: () => !inEditor(),
      focusName: () => gt('dream.mobsi.door'),
      prompt: () => `[E] ${gt(open ? 'dream.town.doorClose' : 'dream.town.doorOpen')}`,
      onInteract: () => { if (!inEditor()) setOpen(!open) }
    })
  }

  // onBeforeRender fires only for a rendered (visible) mesh, once the scene's
  // world matrices are up to date — the moment the placement transform is real.
  leaf.onBeforeRender = () => { boot() }
  root.addEventListener('removed', () => {
    if (animId) cancelAnimationFrame(animId)
    applyBlock(false)
    unregisterInteractable(id)
  })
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

/** One wall as a textured box; `openFront` splits the +z wall around the door. */
const buildShell = (
  g: THREE.Object3D, d: HouseDim,
  wallTex: THREE.Material, floorTex: THREE.Material, roofTex: THREE.Material, trimTex: THREE.Material,
  winSpec: WinSpec = GRAND_WIN
): void => {
  const { hw, hd, wall: t, wallH: h, doorW } = d
  // floor slab — sunk so its BOTTOM sits below the terrain (bottom at −0.1),
  // never coplanar with the ground plane at y=0 (that coplanarity z-fought the
  // dirt at the threshold); the walkable TOP stays at 0.1 as before.
  box(g, 0, 0, 0, hw * 2, 0.2, hd * 2, floorTex)
  // back wall (-z), full width; side walls (±x) tuck BETWEEN the front/back walls
  // (depth (hd−t)·2) so no side-wall face is coplanar with a back/front-wall face
  // — the old full-depth side walls double-walled the corners and z-fought.
  box(g, 0, h / 2, -hd + t / 2, hw * 2, h, t, wallTex)
  box(g, -hw + t / 2, h / 2, 0, t, h, (hd - t) * 2, wallTex)
  box(g, hw - t / 2, h / 2, 0, t, h, (hd - t) * 2, wallTex)
  // front wall (+z) — two piers either side of the door + a lintel above it
  const gap = doorW / 2
  const pierW = hw - gap
  box(g, -(gap + pierW / 2), h / 2, hd - t / 2, pierW, h, t, wallTex)
  box(g, gap + pierW / 2, h / 2, hd - t / 2, pierW, h, t, wallTex)
  const doorH = Math.min(2.2, h - 0.4)
  box(g, 0, (doorH + h) / 2, hd - t / 2, doorW, h - doorH, t, wallTex) // lintel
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
  for (const z of sideZ) {
    windowOn(-hw + t / 2, z, 'x', -t / 2) // proud of the west outer face
    windowOn(hw - t / 2, z, 'x', t / 2) // proud of the east outer face
  }
  if (winSpec.front) {
    windowOn(-(gap + pierW / 2), hd - t / 2, 'z', t / 2)
    windowOn(gap + pierW / 2, hd - t / 2, 'z', t / 2)
  }

  // a crafted DOOR leaf, hung CLOSED in the opening on a named hinge; `wireHouseDoor`
  // turns it into a working [E] interactable that swings it inward.
  {
    const hinge = grp()
    hinge.name = 'houseDoorHinge'
    hinge.userData.doorHinge = 'leaf'
    hinge.position.set(-doorW / 2 + 0.03, 0, hd - t / 2) // hinged at the left jamb
    const leaf = buildDoorLeaf(hinge, doorW, doorH)
    g.add(hinge)
    wireHouseDoor(g, hinge, leaf, d, doorH, 1.72) // ~99°, swung INWARD (−z)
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
  // modest windows like the artisan/professional houses: one small, simple pane
  // per side wall, none on the front — not the grand 6-light casements.
  buildShell(g, HOUSE_DIMS.houseSmall!, tex('brick-firebox', 3, 2), tex('wood-plank', 4, 4), tex('roof-shingle', 4, 3), tex('wood-dark'),
    { scale: 0.5, sides: 1, front: false, ornate: false })
  return g
}
const buildHouseMiddle = (): THREE.Group => {
  const g = grp()
  // a middle house: a couple of tidy windows per side, no front-pier windows
  buildShell(g, HOUSE_DIMS.houseMiddle!, tex('wall-stone', 4, 3), tex('wood-plank', 5, 5), tex('roof-shingle', 5, 3), tex('wood-dark'),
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
  const midY = VILLA_MID_Y
  const ix0 = -hw + t, ix1 = hw - t
  const RUNUP = 2.5 // clear floor at the stair base — also keeps the run clear of
  // the front-right corner TOWER's interior intrusion (its solid inner quarter
  // reaches to z ≈ hd−1.9; the base at hd−t−RUNUP must sit further back than that)
  const slabZ1 = -0.8 // gallery front edge — a double-height hall opens in front
  const slabZ0 = -hd + t
  const rampHalfW = 1.15 // a grander, wider staircase
  const rampX = hw - t - rampHalfW // hard against the right wall
  const rampZ0 = slabZ1 // top end (meets the gallery slab, y = midY)
  const rampZ1 = hd - t - RUNUP // bottom end (front floor, y = 0)
  // ── round corner TOWERS bulging out of the two front (+z) corners ──
  const towerR = 2.0
  const towerBody = 9.4 // masonry body top (above the eaves at 7, below the ridge)
  const towerCx = hw - 0.6, towerCz = hd - 0.6 // straddle the +z corners
  // ── left annex WING off the −x side (back half), two rooms, +z archway entry ──
  const wingProj = 3.6
  const wingX0 = -hw - wingProj // outer (west) face
  const wingX1 = -hw // butts the main −x wall (which seals it from the hall)
  const wingZ0 = -hd // aligned with the main back wall
  const wingZ1 = -0.6 // front wall (carries the archway)
  const wingH = 3.8
  const wingArchW = 2.2
  const wingArchCx = (wingX0 + wingX1) / 2
  const wingPartZ = -3.6 // internal partition → front + back rooms
  const wingDoorW = 1.4
  return {
    d, hw, hd, t, midY, ix0, ix1, slabZ0, slabZ1, rampHalfW, rampX, rampZ0, rampZ1,
    towerR, towerBody, towerCx, towerCz,
    wingProj, wingX0, wingX1, wingZ0, wingZ1, wingH, wingArchW, wingArchCx, wingPartZ, wingDoorW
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

/** The villa's EXTRA colliders (local frame, front +z) beyond the perimeter walls
 *  that `wallColliders` already emits: the two solid corner towers, the annex
 *  wing's enclosing walls (with archway + inner-door gaps), and — the crucial
 *  fall protection — the upper gallery's open-edge balustrade + the staircase's
 *  closed-string side wall. Every raised open edge gets a chest-high collider so
 *  the player cannot walk off the second storey. */
const villaLocalColliders = (): LBox[] => {
  const L = villaLayout()
  const { t, midY, ix0 } = L
  const railTop = midY + 1.15
  const out: LBox[] = []
  // gallery front-edge balustrade (from the −x wall across to the stair opening)
  out.push({ x0: ix0, z0: L.slabZ1 - 0.09, x1: L.rampX - L.rampHalfW, z1: L.slabZ1 + 0.11, y0: midY, y1: railTop })
  // staircase closed-string side wall (−x side of the run) — full height, so the
  // player can never step off the open side at any point of the climb
  out.push({ x0: L.rampX - L.rampHalfW - 0.16, z0: L.rampZ0 - 0.1, x1: L.rampX - L.rampHalfW - 0.02, z1: L.rampZ1 + 0.25, y0: 0, y1: railTop })
  // two solid round towers (over-square inscribed box; the cylinder overhangs it)
  const th = L.towerR - 0.14
  for (const sx of [-1, 1]) out.push({ x0: sx * L.towerCx - th, z0: L.towerCz - th, x1: sx * L.towerCx + th, z1: L.towerCz + th, wall: true })
  // annex wing enclosure
  const w = L
  out.push({ x0: w.wingX0, z0: w.wingZ0, x1: w.wingX0 + t, z1: w.wingZ1, y0: 0, y1: w.wingH, wall: true }) // west wall
  out.push({ x0: w.wingX0, z0: w.wingZ0, x1: w.wingX1, z1: w.wingZ0 + t, y0: 0, y1: w.wingH, wall: true }) // back wall
  const aL = w.wingArchCx - w.wingArchW / 2, aR = w.wingArchCx + w.wingArchW / 2
  out.push({ x0: w.wingX0, z0: w.wingZ1 - t, x1: aL, z1: w.wingZ1, y0: 0, y1: w.wingH, wall: true }) // front wall, left of arch
  out.push({ x0: aR, z0: w.wingZ1 - t, x1: w.wingX1, z1: w.wingZ1, y0: 0, y1: w.wingH, wall: true }) // front wall, right of arch
  const dL = w.wingArchCx - w.wingDoorW / 2, dR = w.wingArchCx + w.wingDoorW / 2
  out.push({ x0: w.wingX0 + t, z0: w.wingPartZ - t / 2, x1: dL, z1: w.wingPartZ + t / 2, y0: 0, y1: w.wingH, wall: true }) // partition, left of door
  out.push({ x0: dR, z0: w.wingPartZ - t / 2, x1: w.wingX1, z1: w.wingPartZ + t / 2, y0: 0, y1: w.wingH, wall: true }) // partition, right of door
  return out
}

/** The villa's walkable surfaces (LOCAL frame): the flat upper floor + the sloped
 *  stair (the visual steps sit on this single slope). `structuralHouse` rotates
 *  these onto the placement. */
const villaSurfaces = (): WalkSurface[] => {
  const L = villaLayout()
  return [
    { x0: L.ix0, z0: L.slabZ0, x1: L.ix1, z1: L.slabZ1, yAt0: L.midY, yAt1: L.midY, axis: 'x' },
    { x0: L.rampX - L.rampHalfW, z0: L.rampZ0, x1: L.rampX + L.rampHalfW, z1: L.rampZ1, yAt0: L.midY, yAt1: 0, axis: 'z' }
  ]
}

/** A tasteful balustrade run along an open floor edge: newel posts, a bottom
 *  rail, a capped top rail and evenly-spaced balusters — all pushed slightly
 *  proud (+z) of the slab edge so nothing z-fights the slab face. */
const buildBalustrade = (
  g: THREE.Object3D, x0: number, x1: number, z: number, y: number,
  railTex: THREE.Material, stoneTex: THREE.Material
): void => {
  const len = x1 - x0
  if (len <= 0.4) return
  const cx = (x0 + x1) / 2
  const postH = 1.02
  const zr = z + 0.06 // proud of the slab front face
  box(g, cx, y + 0.09, zr, len, 0.1, 0.11, railTex) // moulded bottom rail
  box(g, cx, y + postH, zr, len, 0.1, 0.16, railTex) // capped top rail
  box(g, cx, y + postH + 0.07, zr, len, 0.05, 0.2, stoneTex) // stone coping over the cap
  // square carved newel posts with a ball finial at each end
  for (const px of [x0 + 0.09, x1 - 0.09]) {
    box(g, px, y + postH / 2, zr, 0.17, postH, 0.17, railTex)
    box(g, px, y + postH + 0.02, zr, 0.2, 0.08, 0.2, railTex) // cap
    sphere(g, px, y + postH + 0.14, zr, 0.09, flat(0xc9a23a), 8, 6) // gilt finial
  }
  // turned vase balusters (stacked cylinders + a belly bulge)
  const spacing = 0.28
  const n = Math.max(2, Math.round(len / spacing))
  for (let i = 1; i < n; i++) {
    const px = x0 + (len * i) / n
    cyl(g, px, y + postH * 0.5, zr, 0.045, 0.055, postH - 0.16, 8, railTex)
    sphere(g, px, y + postH * 0.42, zr, 0.07, railTex, 8, 6) // belly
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
  g: THREE.Object3D, cx: number, cz: number, R: number, bodyTop: number, outX: number,
  wallTex: THREE.Material, coneTex: THREE.Material, ringTex: THREE.Material
): void => {
  cyl(g, cx, bodyTop / 2, cz, R, R + 0.06, bodyTop, 20, wallTex) // masonry drum (slight batter)
  // corbelled string course — BOTH radii clearly proud of the drum so it reads as
  // a projecting band, never coplanar with the drum surface (that z-fought)
  cyl(g, cx, bodyTop - 0.55, cz, R + 0.18, R + 0.1, 0.34, 20, ringTex)
  cyl(g, cx, bodyTop - 0.05, cz, R + 0.16, R + 0.16, 0.16, 20, ringTex) // eaves ring
  const coneH = 3.6
  cone(g, cx, bodyTop + coneH / 2, cz, R + 0.3, coneH, 20, coneTex) // copper cone
  cyl(g, cx, bodyTop + coneH + 0.14, cz, 0.045, 0.055, 0.34, 8, ringTex) // finial spike
  sphere(g, cx, bodyTop + coneH + 0.36, cz, 0.12, flat(0xc9a23a), 10, 8) // gilt ball
  const glass = texD('glass-leaded', 1, 2)
  const frame = tex('timber-carved', 1, 2)
  // a tall leaded slit as a small GROUP rotated to face outward along `a` and set
  // well PROUD of the drum, so nothing sits on (or clips through) the curved
  // surface — the old axis-aligned bars floated off the round wall.
  const slit = (a: number): void => {
    for (const wy of [2.6, 5.0, 7.4]) {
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

/** The left annex wing: a two-room single-storey block on the −x side, entered
 *  through a +z archway, roofed with a slate gable, leaded windows on the west
 *  wall. Its enclosing colliders come from `villaLocalColliders`. */
const buildVillaWing = (
  g: THREE.Object3D, L: ReturnType<typeof villaLayout>,
  wallTex: THREE.Material, roofTex: THREE.Material, trimTex: THREE.Material, floorTex: THREE.Material
): void => {
  const { wingX0, wingX1, wingZ0, wingZ1, wingH, t, wingArchCx, wingArchW, wingPartZ, wingDoorW } = L
  const wcx = (wingX0 + wingX1) / 2, wlen = wingX1 - wingX0
  const wcz = (wingZ0 + wingZ1) / 2, wdep = wingZ1 - wingZ0
  box(g, wcx, 0, wcz, wlen, 0.2, wdep, floorTex) // floor slab (sunk; top at 0.1, bottom below ground)
  box(g, wingX0 + t / 2, wingH / 2, wcz, t, wingH, wdep, wallTex) // west wall
  box(g, wcx, wingH / 2, wingZ0 + t / 2, wlen, wingH, t, wallTex) // back wall
  // front (+z) wall split around the archway + lintel
  const archH = 2.7
  const gapL = wingArchCx - wingArchW / 2, gapR = wingArchCx + wingArchW / 2
  box(g, (wingX0 + gapL) / 2, wingH / 2, wingZ1 - t / 2, gapL - wingX0, wingH, t, wallTex)
  box(g, (gapR + wingX1) / 2, wingH / 2, wingZ1 - t / 2, wingX1 - gapR, wingH, t, wallTex)
  box(g, wingArchCx, (archH + wingH) / 2, wingZ1 - t / 2, wingArchW, wingH - archH, t, wallTex)
  box(g, wingArchCx, archH, wingZ1 - t / 2, wingArchW + 0.24, 0.14, t + 0.05, trimTex) // arch trim
  // internal partition with a doorway
  const pdL = wingArchCx - wingDoorW / 2, pdR = wingArchCx + wingDoorW / 2
  const pdoorH = 2.2
  const pLw = pdL - (wingX0 + t), pRw = wingX1 - pdR
  if (pLw > 0.05) box(g, (wingX0 + t + pdL) / 2, wingH / 2, wingPartZ, pLw, wingH, t, wallTex)
  if (pRw > 0.05) box(g, (pdR + wingX1) / 2, wingH / 2, wingPartZ, pRw, wingH, t, wallTex)
  box(g, wingArchCx, (pdoorH + wingH) / 2, wingPartZ, wingDoorW, wingH - pdoorH, t, wallTex) // partition lintel
  // slate gable roof, ridge running along z (the wing's long axis)
  const over = 0.35, roofH = 1.3, half = wlen / 2
  const sh = new THREE.Shape()
  sh.moveTo(-(half + over), 0); sh.lineTo(half + over, 0); sh.lineTo(0, roofH); sh.closePath()
  const rgeo = new THREE.ExtrudeGeometry(sh, { depth: wdep + over * 2, bevelEnabled: false })
  rgeo.translate(0, 0, -(wdep / 2 + over))
  const roof = new THREE.Mesh(rgeo, roofTex)
  roof.position.set(wcx, wingH, wcz)
  g.add(roof)
  box(g, wcx, wingH + roofH + 0.02, wcz, 0.18, 0.14, wdep + over * 2, trimTex) // ridge beam
  // a leaded window in each room, on the west wall
  const glass = texD('glass-leaded', 2, 2)
  const frame = tex('timber-carved', 1, 1)
  for (const wz of [(wingZ0 + wingPartZ) / 2, (wingPartZ + wingZ1) / 2]) {
    // proud of the OUTER (west) face (−x), never sunk into the wall solid
    plane(g, wingX0 - 0.06, 1.7, wz, 1.4, 1.5, glass, -Math.PI / 2)
    for (const dz of [-0.8, 0.8]) box(g, wingX0 - 0.05, 1.7, wz + dz, 0.1, 1.7, 0.08, frame)
    box(g, wingX0 - 0.05, 2.5, wz, 0.1, 0.1, 1.7, frame)
  }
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
  const innerZ = (hd - t) * 2 - 0.2
  // side-wall dados — the panel's wall-side face is held 0.04 OFF the inner wall
  // face (was coplanar → z-fight): panel depth 0.06, centred 0.07 into the room.
  for (const sx of [-1, 1]) {
    box(g, sx * (hw - t) - sx * 0.07, dadoH / 2, 0, 0.06, dadoH, innerZ, wainscotTex)
    box(g, sx * (hw - t) - sx * 0.06, dadoH + 0.04, 0, 0.09, 0.08, innerZ, wainscotTex) // chair rail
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
  const ashlar = tex('villa-ashlar', 6, 5)
  const carved = tex('timber-carved')
  // no front-pier windows — the two front corners are the round TOWERS, and the
  // old front windows collided with them. Windows live on the side walls only.
  buildShell(g, L.d, tex('villa-ashlar', 6, 5), tex('villa-marble', 5, 5), tex('roof-slate', 8, 4), carved,
    { scale: 0.85, sides: 2, front: false, ornate: true })
  const floorTex = tex('wood-plank', 6, 4), rail = tex('timber-carved')
  const stone = tex('stone-ashlar', 3, 1)
  // ── panelled interior walls ──
  buildVillaInterior(g, L, tex('timber-carved', 4, 1))
  // ── upper GALLERY slab over the back portion (inset from walls by SKIN) ──
  const slabW = (L.ix1 - L.ix0) - SKIN * 2
  box(g, 0, L.midY, (L.slabZ0 + L.slabZ1) / 2, slabW, 0.2, L.slabZ1 - L.slabZ0, floorTex)
  // balustrade along the open (front) edge, up to the stair landing (matches the
  // collider in villaLocalColliders)
  const railX1 = L.rampX - L.rampHalfW - 0.02
  buildBalustrade(g, L.ix0 + 0.12, railX1, L.slabZ1, L.midY + 0.1, rail, stone)
  // ── the crafted grand STAIRCASE up to the gallery (against the +x wall) ──
  buildStaircase(g, L, floorTex, rail)
  // ── two round corner TOWERS with copper cones ──
  const copper = tex('roof-copper', 3, 3)
  buildVillaTower(g, -L.towerCx, L.towerCz, L.towerR, L.towerBody, -1, ashlar, copper, stone)
  buildVillaTower(g, L.towerCx, L.towerCz, L.towerR, L.towerBody, 1, ashlar, copper, stone)
  // ── the left annex WING (two rooms) ──
  buildVillaWing(g, L, ashlar, tex('roof-slate', 5, 3), carved, tex('villa-marble', 4, 4))
  // ── grand entrance PORTICO: columns, entablature, pediment ──
  const pz = L.hd + 0.55, colH = 3.2, portW = L.d.doorW + 1.9
  for (const sx of [-(L.d.doorW / 2 + 0.55), L.d.doorW / 2 + 0.55]) {
    cyl(g, sx, 0.13, pz, 0.26, 0.3, 0.26, 16, stone) // moulded base
    cyl(g, sx, colH / 2 + 0.22, pz, 0.19, 0.21, colH - 0.24, 16, ashlar) // fluted shaft
    cyl(g, sx, colH + 0.3, pz, 0.28, 0.2, 0.2, 16, stone) // capital
  }
  box(g, 0, colH + 0.52, pz, portW, 0.34, 0.72, carved) // entablature beam
  const ph = 0.95
  const ps = new THREE.Shape()
  ps.moveTo(-portW / 2, 0); ps.lineTo(portW / 2, 0); ps.lineTo(0, ph); ps.closePath()
  const pgeo = new THREE.ExtrudeGeometry(ps, { depth: 0.55, bevelEnabled: false })
  pgeo.translate(0, 0, -0.275)
  const ped = new THREE.Mesh(pgeo, tex('villa-ashlar', 3, 1))
  ped.position.set(0, colH + 0.69, pz + 0.05)
  g.add(ped)
  box(g, 0, colH + 0.69 + ph + 0.03, pz + 0.05, portW + 0.2, 0.1, 0.7, copper) // copper ridge cap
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
  localSurfaces?: () => WalkSurface[], localColliders?: () => LBox[]
): G2Prop => ({
  id, name, usage: `A ${name.toLowerCase()} for sale — place its sign in front.`,
  kind: 'mob', category: 'houses', footprint, structural: true, build,
  parts: (ox, oz, rot) => {
    const d = HOUSE_DIMS[id]!
    const surfaces = localSurfaces ? localSurfaces().map((s) => rotSurface(s, ox, oz, rot)) : ([] as WalkSurface[])
    const colliders = wallColliders(ox, oz, rot, d, 0)
    if (localColliders) for (const b of localColliders()) colliders.push(rotAabb(b, ox, oz, rot))
    return { surfaces, colliders }
  }
})

export const HOUSING_PROPS: G2Prop[] = [
  structuralHouse('houseSmall', 'Small House', 1000, buildHouseSmall, 3.0),
  structuralHouse('houseMiddle', 'Middle House', 5000, buildHouseMiddle, 4.0),
  structuralHouse('houseVilla', 'Villa', 25000, buildHouseVilla, 8.0, villaSurfaces, villaLocalColliders),
  {
    id: 'houseSign', name: 'For Sale Sign', usage: 'A house-for-sale sign post.',
    kind: 'mob', category: 'houses', footprint: 0.5, build: buildHouseSign
  }
]
