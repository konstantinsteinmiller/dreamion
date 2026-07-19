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
      id, kind: 'prop', x: p.x, z: p.z, y: p.y, labelY: doorH * 0.6, radius: 2.2,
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

/** One wall as a textured box; `openFront` splits the +z wall around the door. */
const buildShell = (
  g: THREE.Object3D, d: HouseDim,
  wallTex: THREE.Material, floorTex: THREE.Material, roofTex: THREE.Material, trimTex: THREE.Material
): void => {
  const { hw, hd, wall: t, wallH: h, doorW } = d
  // floor slab
  box(g, 0, 0.05, 0, hw * 2, 0.1, hd * 2, floorTex)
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
  // real windows — LEADED-GLASS panes in a dark timber frame with a stone sill,
  // in the rich district's `mkWindow` language (see g2props/rich.ts). On both
  // side walls and the front piers (decor only — no collider change). Each
  // window group faces +z locally with its BACK at z=0; `windowOn` sets that
  // back on the outer wall face plus a small proud epsilon, so no frame piece
  // ever shares a plane with the masonry (the sill alone sinks INTO the wall).
  const winY = h * 0.52, wr = Math.min(0.8, h * 0.28) // half-size (as before)
  const windowOn = (px: number, pz: number, axis: 'x' | 'z', out: number): void => {
    const ww = wr * 1.8, wh = wr * 2 // slightly portrait, same overall footprint
    const win = grp()
    const frame = tex('wood-dark', 1, 1)
    const glass = texD('glass-leaded', Math.max(1, Math.round(ww / 0.45)), Math.max(1, Math.round(wh / 0.45)))
    plane(win, 0, 0, 0.015, ww, wh, glass) // double-sided pane, proud of the wall
    const ft = 0.09
    box(win, 0, wh / 2 + ft / 2 - 0.01, 0.03, ww + 2 * ft, ft, 0.06, frame) // header
    box(win, 0, -wh / 2 - ft / 2 + 0.01, 0.03, ww + 2 * ft, ft, 0.06, frame) // footer
    for (const sx of [-1, 1]) box(win, sx * (ww / 2 + ft / 2 - 0.01), 0, 0.035, ft, wh + 0.02, 0.055, frame) // jambs
    box(win, 0, 0, 0.028, 0.05, wh + 0.02, 0.05, frame) // centre mullion
    box(win, 0, 0, 0.029, ww + 0.02, 0.05, 0.034, frame) // transom bar (cross)
    box(win, 0, -wh / 2 - ft - 0.02, 0.06, ww + 0.3, 0.07, 0.18, tex('stone-ashlar', 1, 1)) // sill, back sunk into the wall
    // place the group's back on the outer wall face + epsilon, facing outward
    const sign = out >= 0 ? 1 : -1
    const eps = 0.012 * sign
    if (axis === 'x') {
      win.position.set(px + out + eps, winY, pz)
      win.rotation.y = sign > 0 ? Math.PI / 2 : -Math.PI / 2
    } else {
      win.position.set(px, winY, pz + out + eps)
      win.rotation.y = sign > 0 ? 0 : Math.PI
    }
    g.add(win)
  }
  for (const z of [-hd * 0.45, hd * 0.45]) {
    windowOn(-hw + t / 2, z, 'x', -t / 2) // proud of the west outer face
    windowOn(hw - t / 2, z, 'x', t / 2) // proud of the east outer face
  }
  windowOn(-(gap + pierW / 2), hd - t / 2, 'z', t / 2)
  windowOn(gap + pierW / 2, hd - t / 2, 'z', t / 2)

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
  buildShell(g, HOUSE_DIMS.houseSmall!, tex('brick-firebox', 3, 2), tex('wood-plank', 4, 4), tex('roof-shingle', 4, 3), tex('wood-dark'))
  return g
}
const buildHouseMiddle = (): THREE.Group => {
  const g = grp()
  buildShell(g, HOUSE_DIMS.houseMiddle!, tex('wall-stone', 4, 3), tex('wood-plank', 5, 5), tex('roof-shingle', 5, 3), tex('wood-dark'))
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
  const RUNUP = 1.6 // clear floor between the stair's base and the front wall
  const slabZ1 = -1.1 // second floor over the back (pulled back to lengthen the stair)
  const slabZ0 = -hd + t
  const rampHalfW = 1.1 // a grander, wider staircase
  const rampX = hw - t - rampHalfW // hard against the right wall
  const rampZ0 = slabZ1 // top end (meets the slab, y = midY)
  const rampZ1 = hd - t - RUNUP // bottom end (front floor, y = 0)
  return { d, hw, hd, t, midY, ix0, ix1, slabZ0, slabZ1, rampHalfW, rampX, rampZ0, rampZ1 }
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
  g: THREE.Object3D, x0: number, x1: number, z: number, y: number, railTex: THREE.Material
): void => {
  const len = x1 - x0
  if (len <= 0.4) return
  const cx = (x0 + x1) / 2
  const postH = 0.98
  const zr = z + 0.06 // proud of the slab front face
  box(g, cx, y + 0.07, zr, len, 0.08, 0.09, railTex) // bottom rail
  box(g, cx, y + postH, zr, len, 0.11, 0.13, railTex) // capped top rail
  for (const px of [x0 + 0.07, x1 - 0.07]) box(g, px, y + postH / 2, zr, 0.14, postH, 0.14, railTex) // newels
  const spacing = 0.26
  const n = Math.max(2, Math.round(len / spacing))
  for (let i = 1; i < n; i++) {
    const px = x0 + (len * i) / n
    box(g, px, y + (postH + 0.07) / 2, zr, 0.05, postH - 0.07, 0.05, railTex)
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
    const str = box(g, sx, midY / 2, midZ, 0.1, 0.4, slope + 0.06, sideTex)
    str.rotation.x = ang
  }
  // climbing treads + risers. Tread TOP tracks the walk-slope height at its
  // centre so the player's feet land on the steps.
  const N = Math.max(7, Math.round(rise / 0.24))
  const heightAt = (z: number): number => rise * (rampZ1 - z) / run // 0 at base, rise at top
  for (let i = 0; i < N; i++) {
    const f = (i + 0.5) / N
    const z = rampZ1 + (rampZ0 - rampZ1) * f // tread centre (climbs toward −z)
    const yTop = rise * f
    const td = run / N
    box(g, rampX, yTop - 0.05, z, hwid * 2 - 0.06, 0.1, td * 1.25, treadTex) // tread
    const zr = z + td / 2 // lower (front) edge of this tread
    box(g, rampX, heightAt(zr) + (rise / N) / 2, zr, hwid * 2 - 0.1, rise / N + 0.02, 0.06, sideTex) // riser
  }
  // handrail on the OPEN (−x) side: newels, a sloped top rail, balusters
  const hrX = rampX - hwid - 0.05
  const railTop = box(g, hrX, midY / 2 + 0.92, midZ, 0.07, 0.1, slope, sideTex)
  railTop.rotation.x = ang
  box(g, hrX, heightAt(rampZ1) + 0.5, rampZ1 - 0.06, 0.11, 1.0, 0.11, sideTex) // bottom newel
  box(g, hrX, heightAt(rampZ0) + 0.5, rampZ0 + 0.06, 0.11, 1.0, 0.11, sideTex) // top newel
  for (let i = 1; i < N; i++) {
    const f = i / N
    const z = rampZ1 + (rampZ0 - rampZ1) * f
    const hb = heightAt(z)
    box(g, hrX, hb + 0.46, z, 0.05, 0.9, 0.05, sideTex) // baluster
  }
}

const buildHouseVilla = (): THREE.Group => {
  const g = grp()
  const L = villaLayout()
  buildShell(g, L.d, tex('stone-statue', 6, 5), tex('furniture-wood', 6, 6), tex('roof-shingle', 8, 4), flat(0xcaa23a))
  const floorTex = tex('wood-plank', 6, 4), rail = tex('wood-dark')
  // ── second-floor slab over the back portion (inset from walls by SKIN) ──
  const slabW = (L.ix1 - L.ix0) - SKIN * 2
  box(g, 0, L.midY, (L.slabZ0 + L.slabZ1) / 2, slabW, 0.2, L.slabZ1 - L.slabZ0, floorTex)
  // railing along the open (front) edge, left of the stair landing
  const railX1 = L.rampX - L.rampHalfW - 0.12
  buildBalustrade(g, L.ix0 + 0.12, railX1, L.slabZ1, L.midY + 0.1, rail)
  // ── the crafted STAIRCASE up to the second floor (against the right wall) ──
  buildStaircase(g, L, floorTex, rail)
  // ── villa flourish: a columned porch over the door ──
  for (const sx of [-L.d.doorW / 2 - 0.4, L.d.doorW / 2 + 0.4]) cyl(g, sx, 1.55, L.hd + 0.5, 0.16, 0.18, 3.1, 12, tex('stone-statue', 1, 3))
  box(g, 0, 3.2, L.hd + 0.5, L.d.doorW + 1.6, 0.24, 1.0, tex('stone-statue', 3, 1)) // porch lintel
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
  localSurfaces?: () => WalkSurface[]
): G2Prop => ({
  id, name, usage: `A ${name.toLowerCase()} for sale — place its sign in front.`,
  kind: 'mob', category: 'houses', footprint, structural: true, build,
  parts: (ox, oz, rot) => {
    const d = HOUSE_DIMS[id]!
    const surfaces = localSurfaces ? localSurfaces().map((s) => rotSurface(s, ox, oz, rot)) : ([] as WalkSurface[])
    return { surfaces, colliders: wallColliders(ox, oz, rot, d, 0) }
  }
})

export const HOUSING_PROPS: G2Prop[] = [
  structuralHouse('houseSmall', 'Small House', 1000, buildHouseSmall, 3.0),
  structuralHouse('houseMiddle', 'Middle House', 5000, buildHouseMiddle, 4.0),
  structuralHouse('houseVilla', 'Villa', 25000, buildHouseVilla, 8.0, villaSurfaces),
  {
    id: 'houseSign', name: 'For Sale Sign', usage: 'A house-for-sale sign post.',
    kind: 'mob', category: 'houses', footprint: 0.5, build: buildHouseSign
  }
]
