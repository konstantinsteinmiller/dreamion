import * as THREE from 'three'
import { type G2Prop, flat, tex, grp, box, cyl, cone, sphere } from './kit'

/**
 * Gothic-2-inspired CLUTTER prop library — the containers and rubbish that
 * fill a hold's storerooms, cellars and yards: crates, barrels, sacks, wood
 * and ore piles, rope, rubble and the odd barrel of weapons.
 *
 * Reinterpreted from memory of G2's storage clutter — never the original
 * assets. Every builder returns a THREE.Group whose local origin sits on the
 * floor (y = 0 is the ground, +y up, "front" faces +z, centered on x). Main
 * bodies are built from real textured primitives; flat() is used only for tiny
 * metal / lock accents.
 */

// ── shared sub-builders ──────────────────────────────────────────────────────

/** A thin iron band ring wrapping a barrel of radius `r` at height `y`. */
const hoop = (g: THREE.Object3D, x: number, y: number, z: number, r: number, s = 1): void => {
  cyl(g, x, y, z, r + 0.02 * s, r + 0.02 * s, 0.07 * s, 18, tex('chain-iron', 6, 1))
}

/** A single staved barrel standing at (cx,cz); `s` scales it, `fat` bulges it. */
const addBarrel = (g: THREE.Object3D, cx: number, cz: number, s = 1, fat = 1): void => {
  const wood = tex('wood-plank', 8, 1)
  const lid = tex('furniture-wood', 2, 2)
  const h = 0.9 * s
  const r = 0.3 * s
  const rb = 0.3 * s * (1.18 * fat) // bulged belly
  // tapered staves: narrow ends, fat middle (two stacked cones read as a bulge)
  cyl(g, cx, h * 0.28, cz, rb, r, h * 0.56, 18, wood)
  cyl(g, cx, h * 0.72, cz, r, rb, h * 0.56, 18, wood)
  // top + bottom lids
  cyl(g, cx, h - 0.02 * s, cz, r * 0.98, r * 0.98, 0.05 * s, 18, lid)
  cyl(g, cx, 0.03 * s, cz, r * 0.98, r * 0.98, 0.05 * s, 18, lid)
  // iron hoops: two ends + belly
  hoop(g, cx, 0.15 * s, cz, r, s)
  hoop(g, cx, h * 0.5, cz, rb, s)
  hoop(g, cx, h - 0.16 * s, cz, r, s)
}

/** A planked shipping crate centered at (cx,cy,cz) with corner battens. */
const addCrate = (
  g: THREE.Object3D, cx: number, cy: number, cz: number,
  sx: number, sy: number, sz: number, faceName = 'crate-a'
): void => {
  const face = tex(faceName, 1, 1)
  const batten = tex('wood-dark', 1, 1)
  box(g, cx, cy, cz, sx, sy, sz, face)
  const t = 0.05
  const hx = sx / 2
  const hz = sz / 2
  // vertical corner battens
  for (const dx of [-1, 1]) for (const dz of [-1, 1])
    box(g, cx + dx * (hx - t / 2), cy, cz + dz * (hz - t / 2), t, sy + 0.01, t, batten)
  // top + bottom rails on the four faces
  for (const dy of [-1, 1]) {
    box(g, cx, cy + dy * (sy / 2 - t / 2), cz + hz, sx + 0.01, t, 0.02, batten)
    box(g, cx, cy + dy * (sy / 2 - t / 2), cz - hz, sx + 0.01, t, 0.02, batten)
  }
  // diagonal brace across the front face
  const br = box(g, cx, cy, cz + hz + 0.005, Math.hypot(sx, sy) * 0.92, t, 0.02, batten)
  br.rotation.z = Math.atan2(sy, sx)
}

/** A round log lying horizontally along x, centered at (cx,cy,cz). */
const addLog = (g: THREE.Object3D, cx: number, cy: number, cz: number, r: number, len: number): void => {
  const l = cyl(g, cx, cy, cz, r, r, len, 12, tex('wood-dark', 3, 1))
  l.rotation.z = Math.PI / 2
  // pale end-grain caps
  const cap = tex('furniture-wood', 1, 1)
  cyl(g, cx - len / 2 + 0.005, cy, cz, r * 0.98, r * 0.98, 0.02, 12, cap).rotation.z = Math.PI / 2
  cyl(g, cx + len / 2 - 0.005, cy, cz, r * 0.98, r * 0.98, 0.02, 12, cap).rotation.z = Math.PI / 2
}

/** A burlap sack of belly-radius `r` and height `h` standing at (cx,cz). */
const addSack = (g: THREE.Object3D, cx: number, cz: number, r: number, h: number): THREE.Mesh => {
  const cloth = tex('sack-burlap', 2, 2)
  // rounded bulging body (squashed sphere) with a pinched, tied-off neck
  const body = sphere(g, cx, h * 0.42, cz, r, cloth, 12, 10)
  body.scale.set(1, (h * 0.42) / r, 0.92)
  cyl(g, cx, h * 0.78, cz, r * 0.34, r * 0.62, h * 0.34, 10, cloth) // shoulder
  const neck = cyl(g, cx, h * 0.96, cz, r * 0.16, r * 0.3, h * 0.14, 8, cloth) // tied neck
  sphere(g, cx, h * 1.02, cz, r * 0.2, cloth, 8, 6) // knotted top
  void neck
  return body
}

/** An upright hilt (sword or dagger) poking out of a barrel at (x,y0,z). */
const addHilt = (g: THREE.Object3D, x: number, y0: number, z: number, len: number): void => {
  const iron = tex('iron-forge', 1, 4)
  const grip = tex('leather', 1, 3)
  box(g, x, y0 + len, z, 0.09, len * 0.9, 0.02, iron) // blade
  box(g, x, y0 + 0.02, z, 0.22, 0.03, 0.04, iron) // crossguard
  cyl(g, x, y0 - 0.1, z, 0.024, 0.026, 0.18, 8, grip) // grip
  box(g, x, y0 - 0.2, z, 0.05, 0.05, 0.05, iron) // pommel
}

// ── 1. Crate ─────────────────────────────────────────────────────────────────
const buildCrate = (): THREE.Group => {
  const g = grp()
  addCrate(g, 0, 0.4, 0, 0.8, 0.8, 0.8, 'crate-a')
  return g
}

// ── 2. Tall Crate ────────────────────────────────────────────────────────────
const buildTallCrate = (): THREE.Group => {
  const g = grp()
  addCrate(g, 0, 0.7, 0, 0.7, 1.4, 0.7, 'crate-b')
  return g
}

// ── 3. Crate Pile ────────────────────────────────────────────────────────────
const buildCratePile = (): THREE.Group => {
  const g = grp()
  // big base crate
  addCrate(g, -0.1, 0.45, -0.05, 0.9, 0.9, 0.9, 'crate-a')
  // medium crate stacked back-right, turned
  addCrate(g, 0.55, 0.32, -0.2, 0.62, 0.62, 0.62, 'crate-b')
  // small crate perched on top, askew
  const small = grp()
  addCrate(small, 0, 0.26, 0, 0.5, 0.5, 0.5, 'crate-b')
  small.position.set(-0.05, 0.9, 0.05)
  small.rotation.y = 0.4
  g.add(small)
  // a lone crate toppled on its side at the front
  const tip = grp()
  addCrate(tip, 0, 0.28, 0, 0.55, 0.55, 0.55, 'crate-a')
  tip.position.set(0.5, 0.28, 0.55)
  tip.rotation.set(0, -0.3, Math.PI / 2)
  g.add(tip)
  return g
}

// ── 4. Chained Box ───────────────────────────────────────────────────────────
const buildChainedBox = (): THREE.Group => {
  const g = grp()
  addCrate(g, 0, 0.4, 0, 0.85, 0.8, 0.7, 'crate-b')
  const chain = tex('chain-iron', 1, 6)
  // chain wrapped over the top and down both sides (a full girth loop)
  box(g, 0, 0.4, 0.36, 0.09, 0.82, 0.06, chain) // front run
  box(g, 0, 0.4, -0.36, 0.09, 0.82, 0.06, chain) // back run
  box(g, 0, 0.81, 0, 0.09, 0.06, 0.74, chain) // over the top
  box(g, 0, -0.005, 0, 0.09, 0.06, 0.74, chain) // under
  // a second girth around the long axis
  box(g, 0.28, 0.4, 0, 0.06, 0.82, 0.08, chain)
  box(g, -0.28, 0.4, 0, 0.06, 0.82, 0.08, chain)
  box(g, 0.28, 0.81, 0, 0.62, 0.06, 0.08, chain)
  // heavy padlock hanging on the front
  box(g, 0, 0.34, 0.4, 0.14, 0.16, 0.07, tex('iron-forge'))
  const shackle = cyl(g, 0, 0.44, 0.4, 0.05, 0.05, 0.06, 10, tex('iron-forge'))
  shackle.rotation.x = Math.PI / 2
  box(g, 0, 0.34, 0.44, 0.05, 0.05, 0.02, flat(0x2a2a2e)) // keyhole
  return g
}

// ── 5. Barrel ────────────────────────────────────────────────────────────────
const buildBarrel = (): THREE.Group => {
  const g = grp()
  addBarrel(g, 0, 0, 1, 1)
  return g
}

// ── 6. Fat Barrel ────────────────────────────────────────────────────────────
const buildFatBarrel = (): THREE.Group => {
  const g = grp()
  addBarrel(g, 0, 0, 1.15, 1.4)
  return g
}

// ── 7. Broken Barrel ─────────────────────────────────────────────────────────
const buildBrokenBarrel = (): THREE.Group => {
  const g = grp()
  const wood = tex('wood-plank', 1, 4)
  const r = 0.34
  // bottom lid still on the ground
  cyl(g, 0, 0.05, 0, r, r, 0.06, 16, tex('furniture-wood', 2, 2))
  // a broken iron hoop lying around the base
  hoop(g, 0, 0.09, 0, r * 0.98, 1)
  // staves splayed outward at varying heights/angles, some snapped short
  const n = 11
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2
    const broken = i % 3 === 0
    const len = broken ? 0.3 + (i % 2) * 0.12 : 0.7 + (i % 3) * 0.08
    const lean = broken ? 0.55 : 0.18 + (i % 4) * 0.05
    const px = Math.cos(a) * r
    const pz = Math.sin(a) * r
    const stave = box(g, px, 0.06 + len * 0.5, pz, 0.11, len, 0.05, wood)
    stave.rotation.y = -a
    // lean each stave radially outward
    stave.rotation.x = Math.sin(a) * lean
    stave.rotation.z = -Math.cos(a) * lean
  }
  // one stave fallen flat on the ground
  const fallen = box(g, r + 0.35, 0.04, 0.1, 0.11, 0.6, 0.05, wood)
  fallen.rotation.set(Math.PI / 2, 0.5, 0)
  return g
}

// ── 8. Row of Barrels ────────────────────────────────────────────────────────
const buildBarrelRow = (): THREE.Group => {
  const g = grp()
  addBarrel(g, -0.72, 0, 1, 1)
  addBarrel(g, 0, 0.05, 1, 1)
  addBarrel(g, 0.72, 0, 1, 1)
  return g
}

// ── 9. Barrel Rack ───────────────────────────────────────────────────────────
const buildBarrelRack = (): THREE.Group => {
  const g = grp()
  const wood = tex('wood-dark', 2, 1)
  // A-frame cradle: two X-crossed leg pairs joined by ground beams
  for (const sx of [-0.7, 0.7]) {
    const a = box(g, sx, 0.4, 0, 0.09, 0.9, 0.09, wood)
    a.rotation.x = 0.5
    const b = box(g, sx, 0.4, 0, 0.09, 0.9, 0.09, wood)
    b.rotation.x = -0.5
  }
  box(g, 0, 0.03, 0.34, 1.5, 0.09, 0.09, wood) // front ground beam
  box(g, 0, 0.03, -0.34, 1.5, 0.09, 0.09, wood) // back ground beam
  box(g, 0, 0.72, 0, 1.5, 0.08, 0.1, wood) // top ridge the barrels rest against
  // two barrels lying on their sides in the cradle (axis along z)
  for (const sx of [-0.4, 0.4]) {
    const bg = grp()
    addBarrel(bg, 0, 0, 0.82, 1)
    bg.rotation.x = Math.PI / 2
    bg.position.set(sx, 0.5, 0.36) // lift onto the cradle
    g.add(bg)
  }
  return g
}

// ── 10. Big Sack ─────────────────────────────────────────────────────────────
const buildBigSack = (): THREE.Group => {
  const g = grp()
  addSack(g, 0, 0, 0.4, 1.1)
  return g
}

// ── 11. Slumped Sack ─────────────────────────────────────────────────────────
const buildSlumpedSack = (): THREE.Group => {
  const g = grp()
  // a half-empty sack sagging over to one side
  const s = grp()
  addSack(s, 0, 0, 0.42, 0.8)
  s.rotation.z = 0.5
  s.position.set(0.12, 0.02, 0)
  g.add(s)
  // a little spilled grain at the mouth
  const heap = sphere(g, 0.55, 0.06, 0.1, 0.16, tex('straw-hay', 2, 2), 8, 6)
  heap.scale.set(1, 0.4, 1)
  return g
}

// ── 12. Sack Pile ────────────────────────────────────────────────────────────
const buildSackPile = (): THREE.Group => {
  const g = grp()
  // two sacks lying flat side by side, one propped upright on top
  for (const [x, z, rot] of [[-0.28, 0, 0.3], [0.28, 0.05, -0.2]] as const) {
    const lay = grp()
    addSack(lay, 0, 0, 0.36, 0.7)
    lay.rotation.set(Math.PI / 2 * 0.9, rot, 0)
    lay.position.set(x, 0.34, z)
    g.add(lay)
  }
  const top = grp()
  addSack(top, 0, 0, 0.34, 0.75)
  top.position.set(0, 0.5, -0.02)
  top.rotation.z = 0.15
  g.add(top)
  return g
}

// ── 13. Firewood Stack ───────────────────────────────────────────────────────
const buildFirewoodStack = (): THREE.Group => {
  const g = grp()
  const wood = tex('wood-plank', 2, 1)
  const cap = tex('furniture-wood', 1, 1)
  // split logs: square-ish billets criss-crossed in alternating layers
  const layers = 5
  for (let ly = 0; ly < layers; ly++) {
    const y = 0.09 + ly * 0.17
    const alongX = ly % 2 === 0
    for (let i = -1; i <= 1; i++) {
      const off = i * 0.19
      if (alongX) {
        box(g, 0, y, off, 0.66, 0.15, 0.15, wood)
        box(g, -0.33, y, off, 0.02, 0.15, 0.15, cap)
        box(g, 0.33, y, off, 0.02, 0.15, 0.15, cap)
      } else {
        box(g, off, y, 0, 0.15, 0.15, 0.66, wood)
        box(g, off, y, -0.33, 0.15, 0.15, 0.02, cap)
        box(g, off, y, 0.33, 0.15, 0.15, 0.02, cap)
      }
    }
  }
  return g
}

// ── 14. Woodpile ─────────────────────────────────────────────────────────────
const buildWoodpile = (): THREE.Group => {
  const g = grp()
  // round logs stacked in a triangular cross-section (4-3-2-1)
  const r = 0.13
  const rows = [4, 3, 2, 1]
  rows.forEach((count, row) => {
    const y = r + 0.02 + row * (r * 1.9)
    const startX = -((count - 1) * (r * 2.02)) / 2
    for (let i = 0; i < count; i++) {
      addLog(g, startX + i * (r * 2.02), y, 0, r, 1.3)
    }
  })
  return g
}

// ── 15. Kindling Bundle ──────────────────────────────────────────────────────
const buildKindling = (): THREE.Group => {
  const g = grp()
  const stick = tex('wood-dark', 1, 3)
  // a faggot of thin sticks stood upright, tied with cord
  const n = 14
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2
    const rr = 0.02 + (i % 3) * 0.03
    const px = Math.cos(a) * rr
    const pz = Math.sin(a) * rr
    const h = 0.75 + (i % 4) * 0.06
    const s = cyl(g, px, h * 0.5, pz, 0.018, 0.022, h, 5, stick)
    s.rotation.x = pz * 0.5
    s.rotation.z = -px * 0.5
  }
  // two binding cords
  for (const y of [0.28, 0.58]) cyl(g, 0, y, 0, 0.11, 0.11, 0.05, 12, tex('sack-burlap', 4, 1))
  return g
}

// ── 16. Ore Heap ─────────────────────────────────────────────────────────────
const buildOreHeap = (): THREE.Group => {
  const g = grp()
  const ore = tex('ore-heap', 2, 2)
  cone(g, 0, 0.34, 0, 0.62, 0.68, 9, ore)
  sphere(g, 0, 0.26, 0, 0.5, ore, 10, 6).scale.set(1, 0.5, 1)
  const chunks: Array<[number, number, number]> = [
    [0.56, 0.08, 0.22], [-0.5, 0.09, -0.15], [0.1, 0.07, 0.56], [-0.36, 0.06, 0.46], [0.44, 0.1, -0.42]
  ]
  for (const [x, y, z] of chunks) {
    const c = box(g, x, y, z, 0.19, 0.16, 0.16, ore)
    c.rotation.set(0.3, x + z, 0.2)
  }
  return g
}

// ── 17. Ore Heap with Fence ──────────────────────────────────────────────────
const buildOreHeapFenced = (): THREE.Group => {
  const g = grp()
  const ore = tex('ore-heap', 2, 2)
  // the heap
  cone(g, 0, 0.32, -0.05, 0.55, 0.62, 9, ore)
  sphere(g, 0, 0.24, -0.05, 0.46, ore, 10, 6).scale.set(1, 0.5, 1)
  // a low three-sided plank fence holding it in (open to +z front)
  const plank = tex('wood-plank', 3, 1)
  const post = tex('wood-dark', 1, 1)
  const W = 1.3, H = 0.34, D = 1.1
  for (const dz of [-1]) box(g, 0, H / 2, dz * D / 2, W, H, 0.06, plank) // back rail
  box(g, -W / 2, H / 2, -0.15, 0.06, H, D * 0.7, plank) // left rail
  box(g, W / 2, H / 2, -0.15, 0.06, H, D * 0.7, plank) // right rail
  // corner posts
  for (const sx of [-W / 2, W / 2]) for (const sz of [-D / 2, 0.1])
    box(g, sx, H / 2 + 0.03, sz, 0.09, H + 0.14, 0.09, post)
  return g
}

// ── 18. Rubble Pile ──────────────────────────────────────────────────────────
const buildRubblePile = (): THREE.Group => {
  const g = grp()
  const stone = tex('wall-stone', 1, 1)
  const granite = tex('granite-grey', 1, 1)
  const plank = tex('wood-dark', 1, 1)
  // low base mound of debris
  const base = sphere(g, 0, 0.08, 0, 0.6, granite, 10, 6)
  base.scale.set(1, 0.34, 0.85)
  // broken masonry chunks
  const rocks: Array<[number, number, number, number]> = [
    [-0.3, 0.12, 0.1, 0.24], [0.25, 0.14, -0.1, 0.28], [0.05, 0.2, 0.15, 0.2],
    [-0.15, 0.1, -0.3, 0.18], [0.4, 0.09, 0.3, 0.16]
  ]
  for (const [x, y, z, sz] of rocks) {
    const r = box(g, x, y, z, sz, sz * 0.8, sz, x > 0 ? stone : granite)
    r.rotation.set(x, z, y)
  }
  // a couple of splintered planks poking out
  const p1 = box(g, -0.35, 0.18, 0.3, 0.5, 0.05, 0.09, plank)
  p1.rotation.set(0, 0.4, 0.3)
  const p2 = box(g, 0.3, 0.22, 0.25, 0.42, 0.05, 0.08, plank)
  p2.rotation.set(0, -0.6, -0.5)
  // a broken pot shard and some straw litter
  const shard = sphere(g, 0.2, 0.14, 0.35, 0.13, tex('ceramic-jug', 1, 1), 8, 4)
  shard.scale.set(1, 1, 0.5)
  const straw = sphere(g, -0.4, 0.05, -0.1, 0.18, tex('straw-hay', 2, 2), 8, 4)
  straw.scale.set(1, 0.3, 1)
  return g
}

// ── 19. Rope & Bucket ────────────────────────────────────────────────────────
const buildRopeBucket = (): THREE.Group => {
  const g = grp()
  const rope = tex('sack-burlap', 6, 1)
  // coil of rope: stacked rings of decreasing radius
  const coilX = -0.35
  for (let i = 0; i < 5; i++) {
    const rr = 0.24 - i * 0.015
    cyl(g, coilX, 0.04 + i * 0.05, 0, rr, rr, 0.05, 16, rope)
    cyl(g, coilX, 0.04 + i * 0.05, 0, rr - 0.06, rr - 0.06, 0.052, 16, rope) // inner turn
  }
  // wooden bucket: tapered staves (narrow bottom), iron bands, handle
  const bx = 0.38
  const staves = tex('wood-plank', 8, 1)
  cyl(g, bx, 0.2, 0, 0.22, 0.17, 0.4, 16, staves)
  cyl(g, bx, 0.015, 0, 0.17, 0.17, 0.03, 16, tex('wood-dark', 1, 1)) // base
  hoop(g, bx, 0.06, 0, 0.175, 1)
  hoop(g, bx, 0.36, 0, 0.215, 1)
  const handle = cyl(g, bx, 0.46, 0, 0.02, 0.02, 0.46, 8, tex('chain-iron', 1, 4))
  handle.rotation.z = Math.PI / 2
  handle.scale.z = 0.9
  // handle risers
  for (const dx of [-0.21, 0.21]) cyl(g, bx + dx, 0.42, 0, 0.014, 0.014, 0.12, 6, tex('iron-forge'))
  return g
}

// ── 20. Barrel of Weapons ────────────────────────────────────────────────────
const buildWeaponBarrel = (): THREE.Group => {
  const g = grp()
  addBarrel(g, 0, 0, 1.05, 1.1)
  // blades and shafts bristling out of the open top (~y 0.95)
  const topY = 0.92
  addHilt(g, -0.1, topY, 0.08, 0.5)
  addHilt(g, 0.12, topY, -0.05, 0.58)
  addHilt(g, 0.02, topY, 0.14, 0.44)
  // a couple of spears/polearms leaning out at an angle
  for (const [x, z, tilt, rot] of [[-0.05, -0.12, 0.32, 0.4], [0.14, 0.1, -0.28, -0.5]] as const) {
    const shaft = cyl(g, x, topY + 0.55, z, 0.022, 0.026, 1.3, 8, tex('wood-dark', 1, 4))
    shaft.rotation.set(tilt, 0, rot)
    const tip = cone(g, x + rot * 0.55, topY + 1.2, z - tilt * 0.55, 0.05, 0.24, 8, tex('iron-forge', 1, 2))
    tip.rotation.set(tilt, 0, rot)
  }
  // an axe hooked over the rim
  const haft = cyl(g, 0.28, topY - 0.1, 0.2, 0.02, 0.024, 0.5, 6, tex('wood-dark', 1, 3))
  haft.rotation.set(0.5, 0, 0.3)
  box(g, 0.42, topY + 0.1, 0.32, 0.04, 0.16, 0.14, tex('iron-forge'))
  return g
}

// ── 21. Hanging Chain ────────────────────────────────────────────────────────
const buildHangingChain = (): THREE.Group => {
  const g = grp()
  const iron = tex('iron-forge', 1, 1)
  const chain = tex('chain-iron', 1, 20)
  // a wall/beam bracket at the top of the group the chain hangs from
  box(g, 0, 2.1, -0.18, 0.5, 0.12, 0.16, tex('wood-dark', 1, 1)) // beam
  box(g, 0, 2.02, 0.02, 0.12, 0.06, 0.44, iron) // iron arm reaching out
  // the chain itself hanging straight down, front-of-arm
  cyl(g, 0, 1.1, 0.2, 0.035, 0.035, 1.75, 8, chain)
  // top eye-ring where it fastens to the arm
  const ring = cyl(g, 0, 1.98, 0.2, 0.06, 0.06, 0.04, 12, iron)
  ring.rotation.x = Math.PI / 2
  // a big hook on the free end
  const hook = cyl(g, 0, 0.24, 0.2, 0.03, 0.03, 0.22, 8, iron)
  const curl = cone(g, 0.07, 0.12, 0.22, 0.045, 0.14, 8, iron)
  curl.rotation.z = -1.0
  void hook
  return g
}

// ── 22. Stack of Ceramic Pots ────────────────────────────────────────────────
const buildPotStack = (): THREE.Group => {
  const g = grp()
  const clay = tex('ceramic-jug', 1, 2)
  const rim = tex('ceramic-jug', 2, 1)
  // a single bellied pot builder
  const pot = (x: number, y: number, z: number, s: number): void => {
    sphere(g, x, y + 0.16 * s, z, 0.2 * s, clay, 12, 10).scale.set(1, 1.1, 1)
    cyl(g, x, y + 0.34 * s, z, 0.12 * s, 0.16 * s, 0.1 * s, 12, clay) // neck
    cyl(g, x, y + 0.4 * s, z, 0.15 * s, 0.13 * s, 0.04 * s, 12, rim) // lip
  }
  // three big pots in a row on the ground
  pot(-0.34, 0, 0, 1)
  pot(0.34, 0, 0.02, 1)
  pot(0.02, 0, -0.32, 1.05)
  // two smaller pots nested on top of the back one
  pot(0.02, 0.42, -0.32, 0.6)
  // a toppled small pot at the front (built in its own group so it can tip over)
  const fall = grp()
  fall.position.set(0.5, 0.1, 0.4)
  fall.rotation.z = Math.PI / 2
  const clayF = tex('ceramic-jug', 1, 2)
  sphere(fall, 0, 0.12, 0, 0.12, clayF, 10, 8).scale.set(1, 1.1, 1)
  cyl(fall, 0, 0.28, 0, 0.08, 0.1, 0.08, 10, clayF)
  g.add(fall)
  return g
}

// ── registry ─────────────────────────────────────────────────────────────────
export const CLUTTER_PROPS: G2Prop[] = [
  { id: 'crate', name: 'Crate', usage: 'A planked shipping crate.', kind: 'decor', category: 'storage', footprint: 0.55, build: buildCrate },
  { id: 'tallCrate', name: 'Tall Crate', usage: 'A tall stacking crate.', kind: 'decor', category: 'storage', footprint: 0.5, build: buildTallCrate },
  { id: 'cratePile', name: 'Crate Pile', usage: 'A jumble of crates of mixed sizes.', kind: 'decor', category: 'storage', footprint: 0.9, build: buildCratePile },
  { id: 'chainedBox', name: 'Chained Box', usage: 'A crate locked shut with chain and padlock.', kind: 'decor', category: 'storage', footprint: 0.6, build: buildChainedBox },
  { id: 'barrel', name: 'Barrel', usage: 'A staved storage barrel.', kind: 'decor', category: 'storage', footprint: 0.4, build: buildBarrel },
  { id: 'fatBarrel', name: 'Fat Barrel', usage: 'A big-bellied brewing barrel.', kind: 'decor', category: 'storage', footprint: 0.5, build: buildFatBarrel },
  { id: 'brokenBarrel', name: 'Broken Barrel', usage: 'A burst barrel, its staves splayed apart.', kind: 'decor', category: 'storage', footprint: 0.6, build: buildBrokenBarrel },
  { id: 'barrelRow', name: 'Row of Barrels', usage: 'Three barrels lined up in a row.', kind: 'decor', category: 'storage', footprint: 1.1, build: buildBarrelRow },
  { id: 'barrelRack', name: 'Barrel Rack', usage: 'An A-frame cradling barrels on their sides.', kind: 'decor', category: 'storage', footprint: 0.9, build: buildBarrelRack },
  { id: 'bigSack', name: 'Big Sack', usage: 'A full burlap sack of grain.', kind: 'decor', category: 'storage', footprint: 0.45, build: buildBigSack },
  { id: 'slumpedSack', name: 'Slumped Sack', usage: 'A half-empty sack sagging to one side.', kind: 'decor', category: 'storage', footprint: 0.55, build: buildSlumpedSack },
  { id: 'sackPile', name: 'Sack Pile', usage: 'A heap of stacked burlap sacks.', kind: 'decor', category: 'storage', footprint: 0.7, build: buildSackPile },
  { id: 'firewoodStack', name: 'Firewood Stack', usage: 'Split logs criss-crossed for seasoning.', kind: 'decor', category: 'outdoor', footprint: 0.55, build: buildFirewoodStack },
  { id: 'woodpile', name: 'Woodpile', usage: 'Round logs stacked in a triangle.', kind: 'decor', category: 'outdoor', footprint: 0.75, build: buildWoodpile },
  { id: 'kindling', name: 'Bundle of Kindling', usage: 'A tied faggot of thin fire-sticks.', kind: 'decor', category: 'outdoor', footprint: 0.3, build: buildKindling },
  { id: 'oreHeap', name: 'Ore Heap', usage: 'A rocky heap of raw ore.', kind: 'decor', category: 'nature', footprint: 0.7, build: buildOreHeap },
  { id: 'oreHeapFenced', name: 'Fenced Ore Heap', usage: 'An ore heap held by a low plank fence.', kind: 'decor', category: 'nature', footprint: 0.75, build: buildOreHeapFenced },
  { id: 'rubblePile', name: 'Rubble Pile', usage: 'A heap of broken masonry and litter.', kind: 'decor', category: 'outdoor', footprint: 0.7, build: buildRubblePile },
  { id: 'ropeBucket', name: 'Rope & Bucket', usage: 'A coil of rope beside a wooden bucket.', kind: 'decor', category: 'outdoor', footprint: 0.6, build: buildRopeBucket },
  { id: 'weaponBarrel', name: 'Barrel of Weapons', usage: 'Grab a blade from the armory barrel.', kind: 'mob', category: 'arms', footprint: 0.5, build: buildWeaponBarrel },
  { id: 'hangingChain', name: 'Hanging Chain', usage: 'A heavy iron chain and hook.', kind: 'decor', category: 'decor', footprint: 0.35, build: buildHangingChain },
  { id: 'potStack', name: 'Stack of Ceramic Pots', usage: 'Clay pots stacked and nested.', kind: 'decor', category: 'decor', footprint: 0.6, build: buildPotStack }
]
