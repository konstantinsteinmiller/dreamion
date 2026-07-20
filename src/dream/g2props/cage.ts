import * as THREE from 'three'
import { type G2Prop, flat, tex, box, cyl, grp } from './kit'

/**
 * A wrought-iron holding CAGE — a ~3 m × 3 m × 2 m barred box with a hinged
 * front door that swings open. Reinterpreted G2 bandit-camp furniture; the
 * bars/frame are the new `cage-iron` texture, the sill is planking (kit rule:
 * textured body, `flat()` only for the tiny lock/keyhole glint).
 *
 * The DOOR is a named pivot node (`userData.doorHinge = 'cageDoor'`, and
 * `name = 'cageDoor'`) hinged on its left edge, so a scene can find it and swing
 * it between closed (rot 0) and `CAGE.doorOpenRot`. The prop itself carries NO
 * world colliders — a placing scene owns those (see `cageColliders`), which lets
 * the door's blocking collider be removed the moment it opens (mirrors the
 * floor-10 boss door).
 */

// ── dimensions (metres). W across x (front), D along z, H up. ──
export const CAGE = {
  W: 3,
  D: 3,
  H: 2,
  bar: 0.035, // bar radius
  post: 0.08, // corner-post radius
  doorW: 1.1, // clear door opening
  doorOpenRot: -1.95, // swings outward (+z) ~112°
  sill: 0.14 // planked base ring height
} as const

const IRON = (): THREE.Material => tex('cage-iron', 1, 2)
const WOOD = (): THREE.Material => tex('wall-planks', 2, 1)

/** A run of evenly spaced vertical bars from x0→x1 at fixed z (or along z when
 *  `axis==='z'` from z0→z1 at fixed x). */
const barRun = (g: THREE.Object3D, axis: 'x' | 'z', a0: number, a1: number, fixed: number, count: number, m: THREE.Material): void => {
  for (let i = 0; i <= count; i++) {
    const t = i / count
    const p = a0 + (a1 - a0) * t
    const x = axis === 'x' ? p : fixed
    const z = axis === 'x' ? fixed : p
    cyl(g, x, CAGE.H / 2, z, CAGE.bar, CAGE.bar, CAGE.H, 6, m)
  }
}

/** Two horizontal rails (top + mid) spanning a side, tying the bars together. */
const rails = (g: THREE.Object3D, axis: 'x' | 'z', len: number, cx: number, cz: number, m: THREE.Material): void => {
  for (const y of [CAGE.H - 0.08, CAGE.H * 0.5]) {
    if (axis === 'x') box(g, cx, y, cz, len, 0.05, 0.05, m)
    else box(g, cx, y, cz, 0.05, 0.05, len, m)
  }
}

export const buildCage = (): THREE.Group => {
  const g = grp()
  const iron = IRON()
  const wood = WOOD()
  const hx = CAGE.W / 2, hz = CAGE.D / 2

  // ── planked sill ring on the ground (a base the bars are driven into) ──
  box(g, 0, CAGE.sill / 2, -hz, CAGE.W, CAGE.sill, 0.16, wood) // back
  box(g, -hx, CAGE.sill / 2, 0, 0.16, CAGE.sill, CAGE.D, wood) // left
  box(g, hx, CAGE.sill / 2, 0, 0.16, CAGE.sill, CAGE.D, wood) // right
  // front sill, split by the door opening (opening centred on x)
  const oL = -CAGE.doorW / 2, oR = CAGE.doorW / 2
  box(g, (-hx + oL) / 2, CAGE.sill / 2, hz, (oL + hx), CAGE.sill, 0.16, wood)
  box(g, (hx + oR) / 2, CAGE.sill / 2, hz, (hx - oR), CAGE.sill, 0.16, wood)

  // ── corner posts (thicker) ──
  for (const sx of [-hx, hx]) for (const sz of [-hz, hz]) cyl(g, sx, CAGE.H / 2, sz, CAGE.post, CAGE.post, CAGE.H + 0.06, 8, iron)

  // ── barred sides (back / left / right full; front split by the doorway) ──
  barRun(g, 'x', -hx + 0.15, hx - 0.15, -hz, 9, iron); rails(g, 'x', CAGE.W, 0, -hz, iron) // back
  barRun(g, 'z', -hz + 0.15, hz - 0.15, -hx, 9, iron); rails(g, 'z', CAGE.D, -hx, 0, iron) // left
  barRun(g, 'z', -hz + 0.15, hz - 0.15, hx, 9, iron); rails(g, 'z', CAGE.D, hx, 0, iron) // right
  // front — bars only in the two stubs flanking the door opening
  barRun(g, 'x', -hx + 0.15, oL, hz, 3, iron)
  barRun(g, 'x', oR, hx - 0.15, hz, 3, iron)
  rails(g, 'x', hx + oL, (-hx + oL) / 2, hz, iron)
  rails(g, 'x', hx - oR, (hx + oR) / 2, hz, iron)

  // ── roof bars (a full cage — the hostage can't climb out) ──
  for (let i = 0; i <= 9; i++) {
    const x = -hx + 0.15 + (CAGE.W - 0.3) * (i / 9)
    box(g, x, CAGE.H, 0, 0.05, 0.05, CAGE.D - 0.1, iron)
  }

  // ── the DOOR: a barred panel hinged on the LEFT edge of the opening ──
  const door = grp()
  door.name = 'cageDoor'
  door.userData.doorHinge = 'cageDoor'
  door.position.set(oL, 0, hz) // pivot at the opening's left edge, on the front plane
  const dw = CAGE.doorW
  // door frame + 4 inner bars, built in LOCAL space from the hinge (x: 0→dw)
  box(door, 0, CAGE.H / 2, 0, 0.06, CAGE.H, 0.06, iron) // hinge stile at x=0
  cyl(door, dw, CAGE.H / 2, 0, 0.05, 0.05, CAGE.H, 8, iron) // free-edge stile
  for (const y of [CAGE.H - 0.12, CAGE.H * 0.5, 0.2]) box(door, dw / 2, y, 0, dw, 0.05, 0.05, iron) // rails
  for (let i = 1; i <= 3; i++) cyl(door, (dw * i) / 4, CAGE.H / 2, 0, CAGE.bar, CAGE.bar, CAGE.H - 0.1, 6, iron)
  // lock plate + keyhole glint on the free edge (flat accents only)
  box(door, dw - 0.02, CAGE.H * 0.5, 0.04, 0.12, 0.22, 0.06, flat(0x2a2622))
  box(door, dw - 0.02, CAGE.H * 0.5, 0.08, 0.04, 0.08, 0.02, flat(0xd9c25a)) // brass keyhole
  g.add(door)

  return g
}

export const CAGE_PROPS: G2Prop[] = [
  {
    id: 'holdingCage',
    name: 'Holding Cage',
    usage: 'A barred iron cage with a locked door — for keeping something, or someone, penned.',
    kind: 'decor',
    category: 'outdoor',
    footprint: 2.2,
    build: buildCage
  }
]
