import * as THREE from 'three'
import { type G2Prop, flat, tex, texD, grp, box, cyl, cone, sphere, plane } from './kit'
import { buildFire } from '../fireMesh'
import { lightPool } from '../decals'

/**
 * Gothic-2-inspired DECORATION & LIGHTING prop set — the atmosphere layer of a
 * hold: torches, braziers, banners, gallows, bones and household clutter that
 * dress a scene and light it.
 *
 * Reinterpreted from memory, never copied. Every prop's local origin sits on
 * the floor (y = 0), the "front" faces +z, and each is roughly centred on x.
 * Bodies are built from real textured primitives; `flat(...)` is used ONLY for
 * small glow / metal-glint / rope accents. Animated fire always comes from
 * `buildFire` (torches/braziers ~0.25–0.35, candles ~0.1). Cloth banners, flags
 * and awnings use the double-sided `texD` so they never read see-through.
 */

// ── shared accents & helpers ─────────────────────────────────────────────────

const ROPE = 0x9a8259 // hemp rope / cord
const FLAME_GLOW = 0xff7a26 // warm pool of light under a fire
const MAGIC = 0x8b5bff // summoning-circle glow

/** Additive glow material — a soft light pool or arcane sigil (no depth write). */
const glow = (c: number, o = 1): THREE.MeshBasicMaterial =>
  new THREE.MeshBasicMaterial({
    color: c, transparent: true, opacity: o,
    blending: THREE.AdditiveBlending, depthWrite: false, fog: false
  })

/** A short length of hanging chain (thin textured cylinder along y). */
const chain = (g: THREE.Object3D, x: number, yTop: number, z: number, len: number): void => {
  cyl(g, x, yTop - len / 2, z, 0.018, 0.018, len, 6, tex('chain-iron', 1, Math.max(1, Math.round(len * 4))))
}

/** A taut/hanging rope segment between two points (thin flat cylinder). */
const rope = (
  g: THREE.Object3D, x: number, y: number, z: number,
  len: number, r = 0.02
): THREE.Mesh => cyl(g, x, y, z, r, r, len, 6, flat(ROPE))

// ── 1. Wall Torch ────────────────────────────────────────────────────────────
const buildWallTorch = (): THREE.Group => {
  const g = grp()
  const iron = tex('iron-forge')
  const wood = tex('wood-dark')
  // back plate bolted to the (implied) wall behind, at z ≈ 0
  box(g, 0, 1.5, -0.04, 0.16, 0.34, 0.05, iron)
  for (const sy of [1.36, 1.64]) box(g, 0, sy, 0.0, 0.09, 0.05, 0.05, iron) // bolts
  // angled iron arm reaching out and up (+z)
  const arm = cyl(g, 0, 1.55, 0.16, 0.03, 0.035, 0.42, 6, iron)
  arm.rotation.x = Math.PI / 2.6
  // torch stub cradled in a ring at the arm's tip
  const cup = cyl(g, 0, 1.72, 0.34, 0.07, 0.05, 0.12, 8, iron)
  const stub = cyl(g, 0, 1.62, 0.30, 0.035, 0.045, 0.24, 8, wood)
  stub.rotation.x = 0.28
  void cup
  // animated flame + warm light pool
  buildFire(g, 0, 0.34, 0.3).position.y = 1.78
  sphere(g, 0, 1.86, 0.34, 0.16, glow(FLAME_GLOW, 0.35), 8, 6)
  return g
}

// ── 2. Iron Cresset (standing brazier on legs) ───────────────────────────────
const buildCresset = (): THREE.Group => {
  const g = grp()
  const iron = tex('iron-forge')
  // three splayed legs meeting under the bowl
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2
    const leg = cyl(g, Math.cos(a) * 0.24, 0.55, Math.sin(a) * 0.24, 0.02, 0.03, 1.12, 6, iron)
    leg.rotation.z = Math.cos(a) * 0.22
    leg.rotation.x = -Math.sin(a) * 0.22
  }
  // cross-braces low down for a wrought-iron look
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.012, 6, 16), iron)
  ring.position.y = 0.4
  ring.rotation.x = Math.PI / 2
  g.add(ring)
  // shallow fire bowl
  const bowl = cyl(g, 0, 1.12, 0, 0.32, 0.16, 0.22, 14, iron)
  cyl(g, 0, 1.24, 0, 0.32, 0.3, 0.03, 14, iron) // rim
  void bowl
  // ember bed + animated flames
  cyl(g, 0, 1.12, 0, 0.24, 0.24, 0.04, 12, flat(0xff5a1e))
  buildFire(g, 0, 0, 0.3).position.y = 1.14
  sphere(g, 0, 1.4, 0, 0.3, glow(FLAME_GLOW, 0.3), 8, 6)
  return g
}

// ── 3. Fire-Bowl on a Tripod ─────────────────────────────────────────────────
const buildFireBowl = (): THREE.Group => {
  const g = grp()
  const iron = tex('iron-forge')
  const wood = tex('wood-dark')
  // heavy tripod of three timber legs lashed near the top
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.5
    const leg = cyl(g, Math.cos(a) * 0.5, 0.72, Math.sin(a) * 0.5, 0.04, 0.05, 1.6, 6, wood)
    leg.rotation.z = Math.cos(a) * 0.34
    leg.rotation.x = -Math.sin(a) * 0.34
  }
  rope(g, 0, 1.3, 0, 0.16).rotation.x = Math.PI / 2 // lashing knot
  // chains slung from the apex holding a wide bowl
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2
    chain(g, Math.cos(a) * 0.34, 1.32, Math.sin(a) * 0.34, 0.5)
  }
  // big shallow fire bowl hanging low
  cyl(g, 0, 0.82, 0, 0.5, 0.18, 0.3, 18, iron)
  cyl(g, 0, 0.97, 0, 0.5, 0.46, 0.04, 18, iron) // rim
  cyl(g, 0, 0.86, 0, 0.4, 0.4, 0.04, 14, flat(0xff5a1e)) // embers
  buildFire(g, 0, 0, 0.35).position.y = 0.9
  sphere(g, 0, 1.2, 0, 0.4, glow(FLAME_GLOW, 0.28), 8, 6)
  return g
}

// ── 4. Wrought Candelabra (3 candles) ────────────────────────────────────────
const buildCandelabra = (): THREE.Group => {
  const g = grp()
  const iron = tex('iron-forge')
  const wax = tex('candle-wax')
  // weighted foot + central stem
  cyl(g, 0, 0.06, 0, 0.22, 0.28, 0.12, 12, iron)
  cyl(g, 0, 0.8, 0, 0.04, 0.055, 1.4, 8, iron)
  const knob = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.02, 6, 12), iron)
  knob.position.y = 0.9; knob.rotation.x = Math.PI / 2; g.add(knob)
  // three scrolling arms; centre candle sits on the stem top
  const cups: Array<[number, number]> = [[0, 1.5], [-0.34, 1.34], [0.34, 1.34]]
  for (const [ax] of [[-0.34], [0.34]] as [number][]) {
    const arm = cyl(g, ax / 2, 1.2, 0, 0.025, 0.025, 0.42, 6, iron)
    arm.rotation.z = ax > 0 ? -1.0 : 1.0
  }
  for (const [cx, cy] of cups) {
    cyl(g, cx, cy, 0, 0.05, 0.06, 0.04, 8, iron) // drip pan
    cyl(g, cx, cy + 0.12, 0, 0.03, 0.035, 0.2, 8, wax) // candle
    buildFire(g, cx, 0, 0.1).position.y = cy + 0.22 // tiny flame at each wick
    sphere(g, cx, cy + 0.3, 0, 0.1, glow(FLAME_GLOW, 0.25), 6, 5)
  }
  return g
}

// ── 5. Hanging Chained Lantern ───────────────────────────────────────────────
const buildLantern = (): THREE.Group => {
  const g = grp()
  const iron = tex('iron-forge')
  // shepherd's-hook iron stand: base, upright, curved arm reaching +z
  cyl(g, 0, 0.05, 0, 0.2, 0.24, 0.1, 12, iron)
  cyl(g, 0, 1.1, 0, 0.035, 0.05, 2.1, 8, iron)
  const hook = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.03, 6, 12, Math.PI * 1.2), iron)
  hook.position.set(0, 2.12, 0.14); hook.rotation.y = Math.PI / 2; hook.rotation.z = Math.PI / 2
  g.add(hook)
  // chain down to the lantern
  chain(g, 0, 2.18, 0.34, 0.34)
  // lantern body: iron cage top, glazed box, ring finial
  const ly = 1.7
  cone(g, 0, ly + 0.24, 0.34, 0.12, 0.16, 4, iron) // little roof
  for (const sx of [-0.09, 0.09]) for (const sz of [0.25, 0.43]) cyl(g, sx, ly, sz, 0.012, 0.012, 0.26, 4, iron) // corner posts
  box(g, 0, ly + 0.13, 0.34, 0.2, 0.03, 0.2, iron) // top frame
  box(g, 0, ly - 0.13, 0.34, 0.2, 0.03, 0.2, iron) // base frame
  // glowing glazed panes (warm light) + a tiny living flame inside
  for (const [sx, sz, ry] of [[0, 0.44, 0], [0, 0.24, 0], [0.1, 0.34, Math.PI / 2], [-0.1, 0.34, Math.PI / 2]] as const)
    plane(g, sx, ly, sz, 0.18, 0.24, glow(0xffb347, 0.5), ry)
  buildFire(g, 0, 0.34, 0.08).position.y = ly - 0.12
  sphere(g, 0, ly, 0.34, 0.26, glow(FLAME_GLOW, 0.22), 8, 6)
  return g
}

// ── 6. Summoning Pentagram ───────────────────────────────────────────────────
const buildPentagram = (): THREE.Group => {
  const g = grp()
  const R = 1.0
  const y = 0.015
  // faint arcane wash filling the circle
  const disc = new THREE.Mesh(new THREE.CircleGeometry(R, 40), glow(MAGIC, 0.1))
  disc.rotation.x = -Math.PI / 2; disc.position.y = 0.008; g.add(disc)
  // outer + inner glowing rings
  for (const rr of [R, R * 0.9]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(rr, 0.02, 6, 48), glow(MAGIC, 0.9))
    ring.rotation.x = Math.PI / 2; ring.position.y = y; g.add(ring)
  }
  // five points of the inscribed star (top-first)
  const pts: Array<[number, number]> = []
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + (i / 5) * Math.PI * 2
    pts.push([Math.cos(a) * R * 0.9, Math.sin(a) * R * 0.9])
  }
  // connect every second vertex (0-2-4-1-3-0) → a unicursal star
  const order = [0, 2, 4, 1, 3, 0]
  for (let i = 0; i < 5; i++) {
    const [x1, z1] = pts[order[i]!]!
    const [x2, z2] = pts[order[i + 1]!]!
    const dx = x2 - x1, dz = z2 - z1
    const len = Math.hypot(dx, dz)
    const seg = box(g, (x1 + x2) / 2, y, (z1 + z2) / 2, len, 0.03, 0.045, glow(MAGIC, 0.9))
    seg.rotation.y = Math.atan2(-dz, dx)
  }
  // guttering candle stubs at each point + a floating spark of magic in the centre
  for (const [px, pz] of pts) {
    cyl(g, px, 0.06, pz, 0.03, 0.035, 0.12, 6, tex('candle-wax'))
    buildFire(g, px, pz, 0.09).position.y = 0.12
  }
  sphere(g, 0, 0.5, 0, 0.14, glow(MAGIC, 0.5), 10, 8)
  return g
}

// ── 7. Wall Tapestry Banner ──────────────────────────────────────────────────
const buildTapestry = (): THREE.Group => {
  const g = grp()
  const wood = tex('wood-dark')
  // top hanging rod with knob ends
  const rod = cyl(g, 0, 2.2, -0.02, 0.04, 0.04, 1.5, 8, wood)
  rod.rotation.z = Math.PI / 2
  for (const sx of [-0.78, 0.78]) sphere(g, sx, 2.2, -0.02, 0.06, tex('gold-plate'), 8, 6)
  // long woven tapestry hanging down (double-sided cloth)
  plane(g, 0, 1.35, 0, 1.4, 1.7, texD('tapestry', 1, 1))
  // frayed lower border + tassel cords
  box(g, 0, 0.48, 0.01, 1.4, 0.06, 0.02, texD('cloth-red'))
  for (let i = -3; i <= 3; i++) rope(g, i * 0.2, 0.4, 0.02, 0.12, 0.012)
  return g
}

// ── 8. Standing Banner on a Pole ─────────────────────────────────────────────
const buildBanner = (): THREE.Group => {
  const g = grp()
  const wood = tex('wood-dark')
  // stone-weighted foot + tall pole
  cyl(g, 0, 0.08, 0, 0.2, 0.26, 0.16, 10, tex('granite-grey'))
  cyl(g, 0, 1.4, 0, 0.045, 0.06, 2.7, 8, wood)
  cone(g, 0, 2.85, 0, 0.07, 0.2, 8, tex('gold-plate')) // spear finial
  // cross-arm the banner hangs from
  const arm = cyl(g, 0, 2.55, 0.0, 0.025, 0.025, 0.7, 6, wood)
  arm.rotation.z = Math.PI / 2
  // long red house-banner with a gold border trim
  plane(g, 0, 1.7, 0.03, 0.66, 1.7, texD('cloth-red', 1, 2))
  box(g, 0, 0.86, 0.035, 0.66, 0.05, 0.01, texD('gold-plate'))
  // little tri-tails at the bottom edge
  for (const sx of [-0.2, 0.2]) {
    const t = cone(g, sx, 0.78, 0.03, 0.14, 0.24, 3, texD('cloth-red'))
    t.rotation.z = Math.PI
  }
  return g
}

// ── 9. Triangular Pennant Flag ───────────────────────────────────────────────
const buildPennant = (): THREE.Group => {
  const g = grp()
  const wood = tex('wood-dark')
  cyl(g, 0, 0.9, 0, 0.03, 0.04, 1.8, 8, wood) // short staff
  sphere(g, 0, 1.82, 0, 0.05, tex('gold-plate'), 8, 6)
  // triangular flag: a flattened 3-sided cone reads as a pennant streaming +x
  const flag = cone(g, 0.42, 1.55, 0, 0.28, 0.9, 3, texD('cloth-red'))
  flag.rotation.z = -Math.PI / 2
  flag.scale.z = 0.05 // flatten to a thin triangle
  return g
}

// ── 10. Heraldic Shield ──────────────────────────────────────────────────────
const buildShield = (): THREE.Group => {
  const g = grp()
  const iron = tex('iron-forge')
  const y = 1.5
  // two crossed spears behind the shield
  for (const s of [-1, 1]) {
    const spear = cyl(g, 0, y, -0.08, 0.02, 0.025, 1.7, 6, tex('wood-dark'))
    spear.rotation.z = s * 0.4
    const tip = cone(g, s * 0.62, y + 0.78, -0.08, 0.05, 0.2, 6, iron)
    tip.rotation.z = s * 0.4
    void tip
  }
  // shield body: rounded top (cylinder slab) + tapering point (cone)
  const face = cyl(g, 0, y + 0.1, 0, 0.42, 0.42, 0.08, 20, texD('gold-plate'), )
  face.rotation.x = Math.PI / 2
  face.scale.y = 0.5 // half-disc feel via later clip; keep simple
  const point = cone(g, 0, y - 0.32, 0.0, 0.44, 0.55, 3, tex('gold-plate'))
  point.rotation.x = Math.PI / 2
  point.scale.z = 0.16
  // red heraldic field + a gold boss
  plane(g, 0, y + 0.12, 0.05, 0.5, 0.55, texD('cloth-red'))
  sphere(g, 0, y + 0.12, 0.09, 0.08, tex('gold-plate'), 10, 8)
  // rim studs
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2
    sphere(g, Math.cos(a) * 0.32, y + 0.12 + Math.sin(a) * 0.32, 0.07, 0.03, iron, 6, 5)
  }
  return g
}

// ── 11. Wooden Signboard ─────────────────────────────────────────────────────
const buildSignboard = (): THREE.Group => {
  const g = grp()
  const post = tex('wood-dark')
  const board = tex('wood-plank', 2, 1)
  const iron = tex('iron-forge')
  cyl(g, 0, 1.0, 0, 0.06, 0.07, 2.0, 8, post) // post
  // cross-arm the board swings from
  const arm = cyl(g, 0.0, 1.85, 0, 0.035, 0.035, 0.7, 6, post)
  arm.rotation.z = Math.PI / 2
  // hanging board on two little chains/hooks
  for (const sx of [-0.28, 0.28]) chain(g, sx, 1.82, 0.02, 0.18)
  box(g, 0, 1.45, 0.02, 0.86, 0.44, 0.05, board)
  box(g, 0, 1.45, 0.055, 0.86, 0.44, 0.01, iron) // iron trim / painted crest plate
  // carved emblem hint (a gold rune blob)
  sphere(g, 0, 1.45, 0.08, 0.08, tex('gold-plate'), 8, 6).scale.z = 0.3
  return g
}

// ── 12. Gallows ──────────────────────────────────────────────────────────────
const buildGallows = (): THREE.Group => {
  const g = grp()
  const wood = tex('wood-dark')
  // upright post + angled top beam + diagonal brace
  cyl(g, -0.7, 1.4, 0, 0.09, 0.11, 2.8, 8, wood)
  box(g, -0.05, 2.78, 0, 1.5, 0.14, 0.14, wood) // top beam
  const brace = box(g, -0.42, 2.4, 0, 0.5, 0.08, 0.08, wood)
  brace.rotation.z = Math.PI / 4
  cyl(g, -0.7, 0.04, 0, 0.34, 0.4, 0.1, 10, tex('granite-grey')) // footing
  // the noose: rope down + a coiled loop at the end
  rope(g, 0.55, 2.15, 0, 1.2)
  const loop = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.025, 6, 16), flat(ROPE))
  loop.position.set(0.55, 1.5, 0); loop.rotation.x = Math.PI / 2.4
  g.add(loop)
  // knot at the top of the coil
  sphere(g, 0.55, 1.66, 0, 0.05, flat(ROPE), 6, 5)
  return g
}

// ── 13. Iron Hanging Cage ────────────────────────────────────────────────────
const buildCage = (): THREE.Group => {
  const g = grp()
  const iron = tex('iron-forge')
  const cy = 1.1 // cage centre height
  const R = 0.4, H = 0.9
  // top & bottom hoops
  for (const hy of [cy + H / 2, cy - H / 2]) {
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(R, 0.03, 6, 18), iron)
    hoop.position.y = hy; hoop.rotation.x = Math.PI / 2; g.add(hoop)
  }
  // vertical bars around the cage
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2
    cyl(g, Math.cos(a) * R, cy, Math.sin(a) * R, 0.022, 0.022, H, 5, iron)
  }
  // domed cap converging to a ring, then a chain rising to the (implied) ceiling
  cone(g, 0, cy + H / 2 + 0.18, 0, R, 0.36, 8, iron)
  const topRing = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.02, 6, 12), iron)
  topRing.position.y = cy + H / 2 + 0.4; topRing.rotation.x = Math.PI / 2; g.add(topRing)
  chain(g, 0, cy + H / 2 + 0.4 + 1.0, 0, 1.0)
  return g
}

// ── 14. Antler / Skull Trophy ────────────────────────────────────────────────
const buildTrophy = (): THREE.Group => {
  const g = grp()
  const bone = tex('bone-white')
  const wood = tex('wood-plank', 1, 1)
  const y = 1.7
  // wooden shield mount plaque
  const plaque = cyl(g, 0, y, -0.04, 0.34, 0.34, 0.06, 6, wood)
  plaque.rotation.x = Math.PI / 2
  // elongated deer skull
  sphere(g, 0, y, 0.06, 0.14, bone, 10, 8).scale.set(0.7, 1.1, 0.7)
  cone(g, 0, y - 0.18, 0.08, 0.09, 0.22, 8, bone) // snout
  for (const sx of [-0.05, 0.05]) sphere(g, sx, y + 0.02, 0.14, 0.03, flat(0x111111), 6, 5) // eye sockets
  // two branching antlers sweeping up and out
  for (const s of [-1, 1]) {
    const base = cyl(g, s * 0.1, y + 0.2, 0.06, 0.03, 0.04, 0.4, 6, bone)
    base.rotation.z = s * 0.5
    for (const [ty, tz, tr] of [[0.42, 0.4, 0.4], [0.6, 0.1, 0.6]] as const) {
      const tine = cyl(g, s * tz, y + ty, 0.06, 0.015, 0.025, 0.28, 5, bone)
      tine.rotation.z = s * tr
    }
    const tip = cyl(g, s * 0.34, y + 0.62, 0.06, 0.01, 0.02, 0.3, 5, bone)
    tip.rotation.z = s * 0.9
    void tip; void base
  }
  return g
}

// ── 15. Slumped Skeleton ─────────────────────────────────────────────────────
const buildSkeleton = (): THREE.Group => {
  const g = grp()
  const bone = tex('bone-white')
  // seated, slumped forward — pelvis on the ground, back curling down
  // pelvis + slumped ribcage
  box(g, 0, 0.14, 0, 0.26, 0.14, 0.18, bone) // pelvis
  const spine = cyl(g, 0, 0.4, 0.1, 0.04, 0.05, 0.5, 6, bone)
  spine.rotation.x = 0.7 // hunched forward
  // ribcage (flattened sphere) leaning forward
  sphere(g, 0, 0.5, 0.22, 0.16, bone, 10, 8).scale.set(1, 1.2, 0.7)
  for (const ry of [0.42, 0.5, 0.58]) { // rib hoops
    const rib = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.012, 5, 12), bone)
    rib.position.set(0, ry, 0.22); rib.rotation.x = Math.PI / 2 + 0.5; g.add(rib)
  }
  // skull tipped down onto the chest
  sphere(g, 0, 0.42, 0.36, 0.11, bone, 10, 8)
  for (const sx of [-0.04, 0.04]) sphere(g, sx, 0.43, 0.45, 0.025, flat(0x111111), 6, 5)
  box(g, 0, 0.35, 0.46, 0.09, 0.04, 0.03, bone) // jaw
  // legs sprawled forward, arms fallen to the sides
  for (const s of [-1, 1]) {
    const thigh = cyl(g, s * 0.12, 0.1, 0.3, 0.035, 0.04, 0.5, 6, bone)
    thigh.rotation.x = Math.PI / 2; thigh.rotation.z = s * 0.2
    const shin = cyl(g, s * 0.2, 0.08, 0.55, 0.028, 0.032, 0.45, 6, bone)
    shin.rotation.x = Math.PI / 2.2
    const arm = cyl(g, s * 0.22, 0.28, 0.12, 0.025, 0.03, 0.5, 6, bone)
    arm.rotation.z = s * 0.3; arm.rotation.x = 0.4
    void shin
  }
  return g
}

// ── 16. Pile of Skulls & Bones ───────────────────────────────────────────────
const buildBonePile = (): THREE.Group => {
  const g = grp()
  const bone = tex('bone-white')
  // scattered long bones as a low base mat
  const longs: Array<[number, number, number, number]> = [
    [-0.3, 0.05, 0.2, 0.4], [0.35, 0.05, -0.1, 1.1], [0.1, 0.05, 0.35, -0.6],
    [-0.2, 0.05, -0.3, 2.4], [0.0, 0.05, 0.0, 1.6]
  ]
  for (const [x, y, z, r] of longs) {
    const b = cyl(g, x, y, z, 0.03, 0.035, 0.42, 6, bone)
    b.rotation.z = Math.PI / 2; b.rotation.y = r
    sphere(g, x + Math.cos(r) * 0.22, y, z - Math.sin(r) * 0.22, 0.05, bone, 6, 5) // knobbed end
  }
  // heap of skulls
  const skulls: Array<[number, number, number]> = [
    [0, 0.14, 0], [-0.22, 0.13, 0.12], [0.22, 0.13, -0.06], [0.02, 0.32, 0.04], [-0.1, 0.14, -0.24]
  ]
  for (const [x, y, z] of skulls) {
    sphere(g, x, y, z, 0.13, bone, 10, 8)
    for (const sx of [-0.05, 0.05]) sphere(g, x + sx, y + 0.02, z + 0.11, 0.03, flat(0x111111), 6, 5)
    box(g, x, y - 0.09, z + 0.08, 0.1, 0.05, 0.05, bone) // jaw
  }
  return g
}

// ── 17. Stone Chimney Stack ──────────────────────────────────────────────────
const buildChimney = (): THREE.Group => {
  const g = grp()
  const stone = tex('wall-stone', 2, 3)
  const brick = tex('brick-firebox', 2, 1)
  const granite = tex('granite-grey', 1, 1)
  // broad stone base tapering to a square flue
  box(g, 0, 0.9, 0, 1.1, 1.8, 1.0, stone)
  box(g, 0, 2.2, 0, 0.7, 1.0, 0.66, stone) // upper shaft
  box(g, 0, 2.78, 0, 0.82, 0.16, 0.78, granite) // corbelled cap
  // fire mouth at the base (front)
  box(g, 0, 0.5, 0.5, 0.6, 0.7, 0.06, brick) // hearth surround
  const arch = cyl(g, 0, 0.85, 0.5, 0.3, 0.3, 0.06, 12, brick)
  arch.rotation.x = Math.PI / 2
  box(g, 0, 0.4, 0.54, 0.44, 0.5, 0.04, flat(0x120a06)) // sooty opening
  // twin chimney pots on the cap
  for (const sx of [-0.18, 0.18]) cyl(g, sx, 2.98, 0, 0.1, 0.12, 0.28, 8, brick)
  return g
}

// ── 18. Market Awning / Canopy ───────────────────────────────────────────────
const buildAwning = (): THREE.Group => {
  const g = grp()
  const wood = tex('wood-dark')
  const W = 1.8, D = 1.2, postH = 1.8
  // four corner posts
  for (const sx of [-W / 2, W / 2]) for (const sz of [-D / 2, D / 2])
    cyl(g, sx, postH / 2, sz, 0.05, 0.06, postH, 6, wood)
  // top rails
  box(g, 0, postH, 0, W, 0.07, 0.07, wood)
  box(g, 0, postH, -D / 2, W, 0.06, 0.06, wood) // back rail (higher)
  // sloped canvas roof (front dips lower for shed-water look)
  const roof = plane(g, 0, postH - 0.02, 0, W, D * 1.25, texD('canvas-tent', 2, 2))
  roof.rotation.x = -Math.PI / 2 + 0.32
  roof.position.y = postH + 0.06
  // scalloped valance hanging off the front edge
  const valance = plane(g, 0, postH - 0.12, D / 2 + 0.05, W, 0.3, texD('canvas-tent', 3, 1))
  void valance
  for (let i = 0; i < 6; i++) {
    const vx = -W / 2 + 0.15 + i * (W - 0.3) / 5
    const scallop = cone(g, vx, postH - 0.3, D / 2 + 0.06, 0.14, 0.18, 3, texD('canvas-tent'))
    scallop.rotation.x = Math.PI / 2; scallop.rotation.z = Math.PI
  }
  return g
}

// ── 19. Wooden Fence Section ─────────────────────────────────────────────────
const buildFence = (): THREE.Group => {
  const g = grp()
  const wood = tex('wood-dark')
  const plank = tex('wood-plank', 1, 2)
  const W = 2.2
  // two end posts + a mid post
  for (const sx of [-W / 2, 0, W / 2]) {
    cyl(g, sx, 0.6, 0, 0.06, 0.07, 1.2, 6, wood)
    cone(g, sx, 1.24, 0, 0.08, 0.14, 6, wood) // pointed cap
  }
  // two horizontal rails
  for (const ry of [0.4, 0.95]) box(g, 0, ry, 0, W, 0.09, 0.06, wood)
  // vertical pales / pickets
  for (let i = 0; i < 9; i++) {
    const px = -W / 2 + 0.2 + i * (W - 0.4) / 8
    box(g, px, 0.62, 0.01, 0.11, 1.14, 0.03, plank)
    const cap = cone(g, px, 1.22, 0.01, 0.09, 0.12, 4, plank) // pointed tops
    void cap
  }
  return g
}

// ── 20. Hitching Post ────────────────────────────────────────────────────────
const buildHitchingPost = (): THREE.Group => {
  const g = grp()
  const wood = tex('wood-dark')
  const iron = tex('iron-forge')
  // two stout posts + a rail to tie horses to
  for (const sx of [-0.6, 0.6]) {
    cyl(g, sx, 0.6, 0, 0.08, 0.1, 1.2, 8, wood)
    sphere(g, sx, 1.22, 0, 0.1, wood, 8, 6) // rounded top
  }
  const rail = cyl(g, 0, 1.05, 0, 0.06, 0.06, 1.3, 8, wood)
  rail.rotation.z = Math.PI / 2
  // iron tie-rings hanging from the rail
  for (const sx of [-0.3, 0.3]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.015, 6, 12), iron)
    ring.position.set(sx, 0.96, 0); g.add(ring)
  }
  // a coil of rope slung over the rail
  rope(g, 0.15, 0.85, 0.08, 0.3).rotation.set(0.4, 0.3, 0.6)
  return g
}

// ── 21. Well-Bucket on a Rope Stand ──────────────────────────────────────────
const buildWellBucket = (): THREE.Group => {
  const g = grp()
  const wood = tex('wood-plank', 2, 1)
  const dark = tex('wood-dark')
  const iron = tex('iron-forge')
  // low round stone well curb
  cyl(g, 0, 0.3, 0, 0.55, 0.58, 0.6, 16, tex('wall-stone', 3, 1))
  cyl(g, 0, 0.6, 0, 0.55, 0.55, 0.06, 16, tex('granite-grey')) // capstone rim
  cyl(g, 0, 0.32, 0, 0.44, 0.44, 0.02, 12, flat(0x0a0f12)) // dark water inside
  // two uprights + a ridge beam carrying the winch
  for (const sx of [-0.6, 0.6]) {
    const p = box(g, sx, 1.0, 0, 0.08, 1.5, 0.08, dark)
    p.rotation.z = sx > 0 ? -0.1 : 0.1
  }
  box(g, 0, 1.72, 0, 1.3, 0.09, 0.09, dark) // ridge
  // winch drum + crank
  const drum = cyl(g, 0, 1.55, 0, 0.09, 0.09, 0.8, 10, dark)
  drum.rotation.z = Math.PI / 2
  const crank = box(g, 0.5, 1.55, 0, 0.05, 0.2, 0.05, iron)
  crank.rotation.z = 0.3
  cyl(g, 0.62, 1.45, 0, 0.02, 0.02, 0.14, 6, dark).rotation.x = Math.PI / 2 // handle grip
  // rope down to a wooden bucket hanging over the mouth
  rope(g, 0, 1.05, 0, 0.9, 0.015)
  cyl(g, 0, 0.72, 0, 0.13, 0.15, 0.22, 12, wood) // bucket
  for (const by of [0.63, 0.81]) { // iron bands
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.012, 5, 14), iron)
    band.position.y = by; band.rotation.x = Math.PI / 2; g.add(band)
  }
  const bail = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.01, 5, 12, Math.PI), iron)
  bail.position.y = 0.83; g.add(bail) // handle
  return g
}

// ── 22. Decorative Urn / Vase ────────────────────────────────────────────────
const buildUrn = (): THREE.Group => {
  const g = grp()
  const body = tex('gold-plate')
  const stone = tex('granite-grey')
  // stepped stone plinth
  cyl(g, 0, 0.06, 0, 0.3, 0.34, 0.12, 12, stone)
  cyl(g, 0, 0.16, 0, 0.22, 0.28, 0.1, 12, stone)
  // tall belly built from stacked rings (amphora silhouette)
  cyl(g, 0, 0.32, 0, 0.24, 0.14, 0.24, 16, body) // lower taper
  sphere(g, 0, 0.62, 0, 0.3, body, 16, 12).scale.y = 1.15 // rounded belly
  cyl(g, 0, 0.98, 0, 0.14, 0.24, 0.28, 16, body) // neck taper
  cyl(g, 0, 1.16, 0, 0.2, 0.14, 0.14, 16, body) // flared mouth
  cyl(g, 0, 1.24, 0, 0.2, 0.19, 0.03, 16, stone) // lip
  // decorative banding
  for (const by of [0.42, 0.82]) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(by < 0.6 ? 0.27 : 0.24, 0.02, 6, 20), stone)
    band.position.y = by; band.rotation.x = Math.PI / 2; g.add(band)
  }
  // two scrolled handles at the shoulders
  for (const s of [-1, 1]) {
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.025, 6, 14, Math.PI * 1.3), body)
    handle.position.set(s * 0.26, 0.86, 0)
    handle.rotation.z = s * Math.PI / 2
    g.add(handle)
  }
  return g
}

// ── 23. Wrought-Iron Street Lantern ──────────────────────────────────────────
const buildStreetLantern = (): THREE.Group => {
  const g = grp()
  const iron = tex('iron-forge', 1, 8) // dark oiled wrought-iron post (textured body)
  const cage = flat(0x18140f) // near-black iron cage bars / cap (small accents)
  // stout foot + tall octagonal post (~3 m)
  cyl(g, 0, 0.09, 0, 0.2, 0.24, 0.18, 8, iron)
  cyl(g, 0, 1.6, 0, 0.07, 0.1, 3.0, 8, iron)
  // a collar where the lantern head meets the post
  cyl(g, 0, 2.4, 0, 0.12, 0.14, 0.1, 8, cage)
  // caged lantern head: floor slab, four corner bars, peaked cap
  box(g, 0, 2.46, 0, 0.42, 0.08, 0.42, cage) // lantern floor
  for (const [cx, cz] of [[-0.17, -0.17], [0.17, -0.17], [-0.17, 0.17], [0.17, 0.17]] as const)
    box(g, cx, 2.74, cz, 0.05, 0.52, 0.05, cage) // corner bars
  box(g, 0, 3.02, 0, 0.5, 0.1, 0.5, cage) // cap base
  cone(g, 0, 3.2, 0, 0.4, 0.3, 4, cage) // peaked iron roof
  sphere(g, 0, 3.4, 0, 0.05, cage, 6, 5) // finial knob
  // warm glowing flame inside the cage: crossed double-sided glow panes + a halo
  const pane = glow(0xffd27a, 0.85); pane.side = THREE.DoubleSide
  plane(g, 0, 2.72, 0, 0.34, 0.46, pane, 0)
  plane(g, 0, 2.72, 0, 0.34, 0.46, pane, Math.PI / 2)
  sphere(g, 0, 2.72, 0, 0.13, glow(FLAME_GLOW, 0.4), 8, 6)
  // soft warm pool cast on the cobbles at the foot (shared decal helper)
  lightPool(g, 0, 0, 2.2, 0xffc878, 0.32)
  return g
}

// ── registry ─────────────────────────────────────────────────────────────────
export const DECOR_PROPS: G2Prop[] = [
  { id: 'wallTorch', name: 'Wall Torch', usage: 'A pitch torch on an iron bracket lights the hall.', kind: 'mob', category: 'lighting', footprint: 0.4, build: buildWallTorch },
  { id: 'cresset', name: 'Iron Cresset', usage: 'A standing brazier of open flame on iron legs.', kind: 'mob', category: 'lighting', footprint: 0.5, build: buildCresset },
  { id: 'fireBowl', name: 'Fire Bowl', usage: 'A wide fire-bowl slung from a timber tripod.', kind: 'mob', category: 'lighting', footprint: 0.7, build: buildFireBowl },
  { id: 'candelabra', name: 'Candelabra', usage: 'A wrought candelabra of three burning candles.', kind: 'mob', category: 'lighting', footprint: 0.4, build: buildCandelabra },
  { id: 'lantern', name: 'Hanging Lantern', usage: 'A glazed lantern chained to an iron hook.', kind: 'mob', category: 'lighting', footprint: 0.4, build: buildLantern },
  { id: 'streetLantern', name: 'Street Lantern', usage: 'A wrought-iron street lamp with a caged, glowing flame.', kind: 'decor', category: 'lighting', footprint: 0.3, build: buildStreetLantern },
  { id: 'pentagram', name: 'Summoning Circle', usage: 'A glowing pentagram inscribed for a ritual.', kind: 'mob', category: 'decor', footprint: 1.1, build: buildPentagram },
  { id: 'tapestry', name: 'Tapestry', usage: 'A woven wall-hanging telling of old deeds.', kind: 'decor', category: 'decor', footprint: 0.8, build: buildTapestry },
  { id: 'banner', name: 'House Banner', usage: 'A tall standing banner bearing house colours.', kind: 'decor', category: 'decor', footprint: 0.5, build: buildBanner },
  { id: 'pennant', name: 'Pennant Flag', usage: 'A small triangular pennant on a staff.', kind: 'decor', category: 'decor', footprint: 0.5, build: buildPennant },
  { id: 'shield', name: 'Heraldic Shield', usage: 'A crested shield hung over crossed spears.', kind: 'decor', category: 'decor', footprint: 0.5, build: buildShield },
  { id: 'signboard', name: 'Signboard', usage: 'A hanging tavern sign on a carved post.', kind: 'decor', category: 'decor', footprint: 0.5, build: buildSignboard },
  { id: 'gallows', name: 'Gallows', usage: 'A grim gibbet with a hanging noose.', kind: 'decor', category: 'outdoor', footprint: 0.9, build: buildGallows },
  { id: 'cage', name: 'Hanging Cage', usage: 'An iron gibbet-cage swinging from a chain.', kind: 'decor', category: 'outdoor', footprint: 0.5, build: buildCage },
  { id: 'trophy', name: 'Antler Trophy', usage: 'A deer skull and antlers mounted on a plaque.', kind: 'decor', category: 'decor', footprint: 0.5, build: buildTrophy },
  { id: 'skeleton', name: 'Skeleton', usage: 'The slumped bones of some forgotten wretch.', kind: 'decor', category: 'decor', footprint: 0.6, build: buildSkeleton },
  { id: 'bonePile', name: 'Bone Pile', usage: 'A grisly heap of skulls and scattered bones.', kind: 'decor', category: 'decor', footprint: 0.6, build: buildBonePile },
  { id: 'chimney', name: 'Chimney Stack', usage: 'A stone hearth-chimney venting the smoke.', kind: 'decor', category: 'outdoor', footprint: 0.7, build: buildChimney },
  { id: 'awning', name: 'Market Awning', usage: 'A canvas market canopy on four posts.', kind: 'decor', category: 'outdoor', footprint: 1.0, build: buildAwning },
  { id: 'fence', name: 'Fence Section', usage: 'A section of pointed-pale wooden fence.', kind: 'decor', category: 'outdoor', footprint: 1.1, build: buildFence },
  { id: 'hitchingPost', name: 'Hitching Post', usage: 'A rail with iron rings to tie up horses.', kind: 'decor', category: 'outdoor', footprint: 0.7, build: buildHitchingPost },
  { id: 'wellBucket', name: 'Draw Well', usage: 'A winch-and-bucket well over a stone curb.', kind: 'decor', category: 'outdoor', footprint: 0.7, build: buildWellBucket },
  { id: 'urn', name: 'Ornamental Urn', usage: 'A tall patterned urn on a stone plinth.', kind: 'decor', category: 'decor', footprint: 0.4, build: buildUrn }
]
