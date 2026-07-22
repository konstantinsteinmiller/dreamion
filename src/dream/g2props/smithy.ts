import * as THREE from 'three'
import { type G2Prop, flat, tex, texD, grp, box, cyl, cone, sphere, plane } from './kit'
import { buildFire } from '../fireMesh'

/**
 * Gothic-2-inspired SMITHY prop set — the forge quarter of a hold: anvil,
 * forge, grindstone, cauldron, smelting furnace and the tools of the trade.
 *
 * Reinterpreted from memory, never copied. Every prop's local origin sits on
 * the floor (y = 0), the "front" faces +z, and each is roughly centred on x.
 * Bodies are built from real textured primitives; `flat(...)` is used ONLY for
 * tiny hot-metal / fire glow accents.
 */

// ── shared local builders ───────────────────────────────────────────────────

const GLOW = 0xff5a1e // coal / hot-iron glow (accent only)
const EMBER = 0xff8c3a

/** A thin iron hoop wrapping a box of x-width `w` (band lies in the y/z plane at x). */
const ironHoop = (
  g: THREE.Object3D, x: number, y: number, z: number,
  h: number, d: number, w: number, t: number
): void => {
  const iron = tex('iron-forge')
  box(g, x, y + h / 2, z, w + t, t, t, iron) // top
  box(g, x, y - h / 2, z, w + t, t, t, iron) // bottom
  box(g, x, y, z + d / 2, w + t, h, t, iron) // front
  box(g, x, y, z - d / 2, w + t, h, t, iron) // back
}

/** An upright sword resting in a rack, hilt down, blade up. */
const sword = (g: THREE.Object3D, x: number, z: number, len: number): void => {
  const blade = tex('iron-forge')
  const grip = tex('leather')
  cyl(g, x, 0.28, z, 0.028, 0.03, 0.22, 8, grip) // grip
  box(g, x, 0.14, z, 0.06, 0.06, 0.06, blade) // pommel
  box(g, x, 0.40, z, 0.26, 0.04, 0.05, blade) // crossguard
  box(g, x, 0.42 + len / 2, z, 0.09, len, 0.03, blade) // blade
  box(g, x, 0.42 + len / 2, z + 0.017, 0.015, len, 0.006, flat(0xd9dde3)) // edge glint
}

// ── 1. Anvil ─────────────────────────────────────────────────────────────────
/** Ultra-HD rebuild (the Blacksmith's anvil backs the weapon-pattern chain's
 *  anvil step). Structurally CONSISTENT top to bottom: every course rests on
 *  the one below (stump → end-grain cap → base plate → waist → face), the
 *  horn roots INSIDE the face block instead of floating ahead of it, and the
 *  old "hot-metal glint" (an anvil is cold iron) gave way to a polished
 *  working face, hardy + pritchel holes, and the smith's resting tools. */
const buildAnvil = (): THREE.Group => {
  const g = grp()
  const oak = tex('furniture-wood')
  const dark = tex('wood-dark')
  const iron = tex('iron-forge')
  // the polished working face — hardened steel, brighter than the body
  const faceSteel = (tex('iron-forge') as THREE.MeshBasicMaterial).clone()
  faceSteel.color.setHex(0xcfd4da)

  // oak stump: waisted trunk, iron band near the top, dark end-grain cap
  cyl(g, 0, 0.28, 0, 0.31, 0.36, 0.56, 12, oak)
  cyl(g, 0, 0.5, 0, 0.325, 0.325, 0.06, 12, iron) // shrink-fit band
  cyl(g, 0, 0.565, 0, 0.305, 0.305, 0.025, 12, dark) // end grain (top 0.578)
  // anvil body — each course seats on the last
  box(g, 0, 0.615, 0, 0.54, 0.07, 0.34, iron) // base plate (0.58..0.65)
  box(g, 0, 0.7, 0, 0.3, 0.1, 0.2, iron) // waist (0.65..0.75)
  box(g, 0, 0.8, 0.02, 0.62, 0.1, 0.26, iron) // face block (0.75..0.85)
  box(g, 0, 0.856, 0.02, 0.6, 0.014, 0.24, faceSteel) // polished top plate
  // hardy + pritchel holes on the heel end of the face
  box(g, -0.2, 0.866, 0.02, 0.05, 0.006, 0.05, flat(0x17191c))
  box(g, -0.11, 0.866, 0.02, 0.028, 0.006, 0.028, flat(0x17191c))
  // horn: rooted inside the face block, tapering out over the +z edge
  const horn = cone(g, 0, 0.8, 0.28, 0.105, 0.32, 10, iron)
  horn.rotation.x = Math.PI / 2 // tip at z 0.44, base buried at z 0.12
  // heel step off the back of the face
  box(g, 0, 0.79, -0.17, 0.26, 0.07, 0.13, iron)
  // the smith's tools at rest: hammer on the face, tongs leaning on the stump
  box(g, 0.17, 0.895, 0.05, 0.15, 0.065, 0.065, iron) // hammer head
  const haft = cyl(g, 0.3, 0.96, 0.05, 0.019, 0.022, 0.32, 6, dark)
  haft.rotation.z = -1.05 // haft angling up off the face edge
  for (const s of [0, 0.12]) { // tongs: two crossed reins against the stump
    const rein = cyl(g, -0.3 + s * 0.3, 0.34, 0.2 + s, 0.012, 0.012, 0.58, 5, iron)
    rein.rotation.z = 0.4 - s * 0.9
    rein.rotation.x = -0.12
  }
  return g
}

// ── 2. Forge ─────────────────────────────────────────────────────────────────
const buildForge = (): THREE.Group => {
  const g = grp()
  const brick = tex('brick-firebox')
  const iron = tex('iron-forge')
  const stone = tex('wall-stone')
  // firebrick hearth block
  box(g, 0, 0.36, 0, 1.05, 0.72, 1.05, brick)
  // recessed coal pit + glowing bed
  box(g, 0, 0.66, 0, 0.78, 0.10, 0.78, iron) // inner lining
  box(g, 0, 0.72, 0, 0.66, 0.05, 0.66, flat(GLOW)) // glowing coal bed
  // animated volumetric flames rising from the glowing coal bed
  buildFire(g, 0, 0, 0.5).position.y = 0.74
  // iron rim around the pit
  ironHoop(g, 0, 0.72, 0, 0.10, 0.94, 0.94, 0.06)
  // stone flue hood tapering up, then chimney
  const hood = cone(g, 0, 1.35, -0.05, 0.72, 0.7, 4, stone)
  hood.rotation.y = Math.PI / 4
  cyl(g, 0, 1.9, -0.05, 0.18, 0.20, 0.5, 8, stone)
  // side bellows nozzle feeding the fire
  box(g, -0.62, 0.5, 0, 0.24, 0.34, 0.5, tex('leather'))
  const nozzle = cyl(g, -0.42, 0.62, 0, 0.04, 0.05, 0.3, 8, iron)
  nozzle.rotation.z = Math.PI / 2
  return g
}

// ── 3. Grindstone ────────────────────────────────────────────────────────────
const buildGrindstone = (): THREE.Group => {
  const g = grp()
  const wood = tex('wood-dark')
  const iron = tex('iron-forge')
  const stone = tex('stone-grave')
  // trestle: two splayed A-legs left/right
  for (const sx of [-0.34, 0.34]) {
    const l1 = box(g, sx, 0.35, 0.16, 0.07, 0.72, 0.07, wood)
    l1.rotation.x = 0.28
    const l2 = box(g, sx, 0.35, -0.16, 0.07, 0.72, 0.07, wood)
    l2.rotation.x = -0.28
  }
  box(g, 0, 0.66, 0, 0.80, 0.07, 0.09, wood) // top rail
  // grinding wheel (vertical disc, axle along x)
  const wheel = cyl(g, 0, 0.78, 0, 0.34, 0.34, 0.09, 20, stone)
  wheel.rotation.z = Math.PI / 2
  const axle = cyl(g, 0, 0.78, 0, 0.03, 0.03, 0.5, 8, iron)
  axle.rotation.z = Math.PI / 2
  // crank handle on the right side
  box(g, 0.26, 0.78, 0, 0.05, 0.16, 0.05, iron)
  const grip = cyl(g, 0.26, 0.70, 0.10, 0.025, 0.025, 0.14, 8, wood)
  grip.rotation.x = Math.PI / 2
  // water trough beneath the wheel
  box(g, 0, 0.44, 0.02, 0.42, 0.12, 0.30, wood)
  plane(g, 0, 0.50, 0.02, 0.34, 0.24, flat(0x1b2b33), 0).rotation.x = -Math.PI / 2
  return g
}

// ── 4. Cauldron ──────────────────────────────────────────────────────────────
const buildCauldron = (): THREE.Group => {
  const g = grp()
  const iron = tex('iron-forge')
  const wood = tex('wood-dark')
  // little fire of logs
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI
    const log = cyl(g, Math.cos(a) * 0.12, 0.06, Math.sin(a) * 0.12, 0.05, 0.05, 0.34, 8, wood)
    log.rotation.z = Math.PI / 2
    log.rotation.y = a
  }
  box(g, 0, 0.03, 0, 0.34, 0.05, 0.34, flat(GLOW)) // ember bed
  // animated cook-fire under the pot, at the tripod base
  buildFire(g, 0, 0, 0.32).position.y = 0.05
  // tripod
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2
    const leg = cyl(g, Math.cos(a) * 0.30, 0.42, Math.sin(a) * 0.30, 0.025, 0.03, 0.9, 6, iron)
    leg.rotation.z = Math.cos(a) * 0.32
    leg.rotation.x = -Math.sin(a) * 0.32
  }
  // pot: rounded belly + rim
  sphere(g, 0, 0.72, 0, 0.30, iron, 14, 10)
  box(g, 0, 0.86, 0, 0.02, 0.02, 0.02, iron) // (rim anchor, harmless)
  cyl(g, 0, 0.84, 0, 0.30, 0.28, 0.10, 16, iron) // rim collar
  // ladle hooked over the rim
  const handle = cyl(g, 0.24, 0.98, 0.12, 0.02, 0.02, 0.36, 6, iron)
  handle.rotation.x = 0.5
  handle.rotation.z = 0.3
  sphere(g, 0.32, 0.86, 0.20, 0.06, iron, 8, 6)
  return g
}

// ── 5. Smelting Furnace ──────────────────────────────────────────────────────
const buildSmelter = (): THREE.Group => {
  const g = grp()
  const brick = tex('brick-firebox')
  const iron = tex('iron-forge')
  // tall stack, slight taper
  box(g, 0, 0.9, 0, 1.05, 1.8, 1.0, brick)
  box(g, 0, 1.82, 0, 0.85, 0.16, 0.8, brick) // shoulder
  // iron banding
  for (const by of [0.35, 0.95, 1.55]) ironHoop(g, 0, by, 0, 0.10, 1.02, 1.07, 0.05)
  // arched fiery mouth on the front face
  box(g, 0, 0.42, 0.5, 0.5, 0.5, 0.06, iron) // mouth frame
  box(g, 0, 0.40, 0.47, 0.36, 0.42, 0.06, flat(GLOW)) // glowing interior
  const arch = cyl(g, 0, 0.63, 0.5, 0.25, 0.25, 0.06, 16, iron, )
  arch.rotation.x = Math.PI / 2
  // animated fire licking out of the smelting mouth
  buildFire(g, 0, 0.52, 0.4).position.y = 0.2
  // chimney
  cyl(g, 0, 2.2, 0, 0.2, 0.24, 0.6, 10, iron)
  // ingot mould in front on the ground
  box(g, 0, 0.08, 0.85, 0.6, 0.14, 0.3, iron)
  for (const ix of [-0.16, 0.16]) box(g, ix, 0.17, 0.85, 0.18, 0.06, 0.2, flat(EMBER)) // cast ingots glowing
  return g
}

// ── 6. Bellows ───────────────────────────────────────────────────────────────
const buildBellows = (): THREE.Group => {
  const g = grp()
  const wood = tex('wood-dark')
  const leather = tex('leather')
  const iron = tex('iron-forge')
  // low wooden stand
  for (const sx of [-0.22, 0.22]) box(g, sx, 0.18, -0.15, 0.08, 0.36, 0.08, wood)
  box(g, 0, 0.36, -0.15, 0.6, 0.07, 0.5, wood) // stand top
  // teardrop bellows: leather cone (nozzle at +z) between two wood paddles
  const bag = cone(g, 0, 0.52, 0.05, 0.34, 0.95, 12, leather)
  bag.rotation.x = Math.PI / 2
  bag.scale.y = 0.55 // flatten into a paddle
  const topBoard = cone(g, 0, 0.60, 0.05, 0.35, 0.95, 3, wood)
  topBoard.rotation.x = Math.PI / 2
  topBoard.scale.y = 0.02
  const botBoard = cone(g, 0, 0.44, 0.05, 0.35, 0.95, 3, wood)
  botBoard.rotation.x = Math.PI / 2
  botBoard.scale.y = 0.02
  // iron nozzle at the tip
  const nozzle = cyl(g, 0, 0.52, 0.55, 0.04, 0.06, 0.3, 8, iron)
  nozzle.rotation.x = Math.PI / 2
  // pivot handle out the back
  box(g, 0, 0.62, -0.42, 0.05, 0.05, 0.3, wood)
  return g
}

// ── 7. Workbench ─────────────────────────────────────────────────────────────
const buildWorkbench = (): THREE.Group => {
  const g = grp()
  const oak = tex('furniture-wood')
  const iron = tex('iron-forge')
  // top + legs
  box(g, 0, 0.82, 0, 1.4, 0.12, 0.6, oak)
  for (const sx of [-0.62, 0.62]) for (const sz of [-0.24, 0.24]) box(g, sx, 0.4, sz, 0.1, 0.8, 0.1, oak)
  box(g, 0, 0.35, 0, 1.3, 0.08, 0.1, oak) // stretcher
  // vice clamped to the front-left corner
  box(g, -0.55, 0.94, 0.28, 0.18, 0.14, 0.16, iron)
  box(g, -0.55, 0.94, 0.40, 0.18, 0.14, 0.04, iron) // moving jaw
  const screw = cyl(g, -0.55, 0.94, 0.5, 0.02, 0.02, 0.18, 6, iron)
  screw.rotation.x = Math.PI / 2
  box(g, -0.55, 0.94, 0.58, 0.14, 0.03, 0.03, iron) // tommy bar
  // hammer lying on top
  const haft = cyl(g, 0.2, 0.9, -0.1, 0.02, 0.02, 0.34, 6, tex('wood-dark'))
  haft.rotation.z = Math.PI / 2
  box(g, 0.38, 0.91, -0.1, 0.1, 0.09, 0.09, iron) // head
  // tongs lying open
  const arm1 = box(g, 0.15, 0.885, 0.18, 0.36, 0.02, 0.03, iron)
  arm1.rotation.y = 0.18
  const arm2 = box(g, 0.15, 0.885, 0.24, 0.36, 0.02, 0.03, iron)
  arm2.rotation.y = -0.18
  return g
}

// ── 7b. Woodworking Bench ────────────────────────────────────────────────────
/**
 * The carpenter's counterpart to `workbench` — where felled stems are split and
 * shaved down into shafts. It has to read as WOODWORK at a glance and never be
 * mistaken for the smith's bench standing a few metres away in the same palette
 * section, so the two are deliberately separated on silhouette, not just detail:
 * this one is longer and lower, its vice is a wooden leg-vice (not the smith's
 * iron jaw), and the giveaway props on top are a saw, a drawknife and a plane
 * over a litter of shavings, with stems racked underneath.
 *
 * Origin on the ground, front (the working side, where the vice and the tools
 * are) faces +z.
 */
const buildWoodworkBench = (): THREE.Group => {
  const g = grp()
  const oak = tex('furniture-wood')
  const dark = tex('wood-dark')
  const bark = tex('tree-bark', 1, 2)
  const iron = tex('iron-forge')
  const H = 0.8 // bench height — a touch lower than the smith's for planing

  // ── top: three planks with visible gaps, not one slab ──
  for (const pz of [-0.22, 0, 0.22]) box(g, 0, H, pz, 1.7, 0.1, 0.2, oak)
  box(g, 0, H + 0.04, -0.33, 1.7, 0.02, 0.06, dark) // back fence/stop
  // bench dogs: square holes punched along the front plank
  for (const dx of [-0.5, -0.2, 0.1, 0.4]) box(g, dx, H + 0.05, 0.22, 0.045, 0.02, 0.045, flat(0x2a1e12))
  box(g, 0.62, H + 0.08, 0.22, 0.04, 0.09, 0.04, dark) // one dog standing proud

  // ── trestle legs: splayed, braced, with a stem rack between them ──
  for (const sx of [-0.72, 0.72]) {
    for (const sz of [-0.26, 0.26]) {
      const leg = box(g, sx, H / 2 - 0.05, sz, 0.1, H - 0.1, 0.1, dark)
      leg.rotation.z = sx > 0 ? -0.05 : 0.05 // splay outward
    }
    box(g, sx, 0.3, 0, 0.08, 0.06, 0.56, dark) // end rail
  }
  box(g, 0, 0.28, -0.2, 1.5, 0.07, 0.07, dark) // long stretcher
  box(g, 0, 0.28, 0.2, 1.5, 0.07, 0.07, dark)
  // offcut stems racked on the stretchers — the bench's own input, in plain view
  for (const [sx, sy] of [[-0.42, 0.36], [-0.1, 0.36], [0.24, 0.36], [-0.26, 0.44]] as const) {
    const s = cyl(g, sx, sy, 0, 0.055, 0.06, 0.5, 8, bark)
    s.rotation.x = Math.PI / 2
  }

  // ── leg vice on the front-left: a wooden jaw on a screw ──
  box(g, -0.58, H - 0.24, 0.36, 0.14, 0.5, 0.06, oak) // the moving chop
  const screw = cyl(g, -0.58, H - 0.1, 0.42, 0.022, 0.022, 0.2, 8, dark)
  screw.rotation.x = Math.PI / 2
  const handle = cyl(g, -0.58, H - 0.1, 0.52, 0.018, 0.018, 0.18, 6, dark)
  handle.rotation.z = Math.PI / 2 // tommy bar across the screw
  // a board clamped in the jaw, mid-shave
  box(g, -0.58, H - 0.06, 0.3, 0.06, 0.34, 0.03, oak)

  // ── the tools that name the trade ──
  // hand saw lying across the top: wooden tote + a toothed iron plate
  const plate = box(g, 0.18, H + 0.07, -0.06, 0.62, 0.005, 0.11, iron)
  plate.rotation.y = 0.14
  const tote = box(g, -0.16, H + 0.09, -0.1, 0.11, 0.09, 0.05, dark)
  tote.rotation.y = 0.14
  // drawknife: a blade with two grips, the woodworker's signature tool
  const dk = box(g, 0.34, H + 0.07, 0.2, 0.3, 0.01, 0.05, iron)
  dk.rotation.y = -0.1
  for (const gx of [0.17, 0.51]) box(g, gx, H + 0.08, 0.22, 0.05, 0.05, 0.05, dark)
  // hand plane parked at the right end
  box(g, 0.66, H + 0.11, -0.14, 0.22, 0.1, 0.09, oak)
  box(g, 0.66, H + 0.15, -0.14, 0.05, 0.06, 0.08, iron) // the iron

  // ── curled shavings: pale wood accents (flat() is fine here — each is a
  //    sub-centimetre curl, not a body) ──
  for (const [cx, cz, r] of [[-0.3, 0.28, 0.03], [-0.14, 0.3, 0.025], [0.02, 0.26, 0.02]] as const) {
    const sh = cyl(g, cx, H + 0.06, cz, r, r, 0.012, 6, flat(0xd9bb8c))
    sh.rotation.x = Math.PI / 2
  }
  return g
}

// ── 8. Ore Pile ──────────────────────────────────────────────────────────────
const buildOreHeap = (): THREE.Group => {
  const g = grp()
  const ore = tex('ore-heap', 2, 2)
  // conical heap, low and lumpy
  cone(g, 0, 0.34, 0, 0.6, 0.68, 9, ore)
  sphere(g, 0, 0.30, 0, 0.5, ore, 10, 6).scale.set(1, 0.5, 1) // rounded base mass
  // loose chunks scattered round the foot
  const chunks: Array<[number, number, number]> = [
    [0.55, 0.08, 0.2], [-0.5, 0.09, -0.15], [0.1, 0.07, 0.55], [-0.35, 0.06, 0.45], [0.42, 0.1, -0.4]
  ]
  for (const [x, y, z] of chunks) {
    const c = box(g, x, y, z, 0.18, 0.16, 0.16, ore)
    c.rotation.set(0.3, x + z, 0.2)
  }
  return g
}

// ── 9. Weapon Rack ───────────────────────────────────────────────────────────
const buildWeaponRack = (): THREE.Group => {
  const g = grp()
  const wood = tex('wall-planks')
  const dark = tex('wood-dark')
  // two posts + back panel + rails
  for (const sx of [-0.5, 0.5]) box(g, sx, 0.8, -0.12, 0.09, 1.6, 0.12, wood)
  box(g, 0, 1.55, -0.12, 1.1, 0.1, 0.12, wood) // top rail
  box(g, 0, 0.5, -0.12, 1.1, 0.1, 0.12, wood) // lower rail (blade rest)
  plane(g, 0, 0.95, -0.19, 1.0, 1.3, dark) // back board
  // upright blades
  sword(g, -0.32, 0.02, 0.85)
  sword(g, -0.06, 0.02, 0.95)
  sword(g, 0.2, 0.02, 0.8)
  // a spear leaning in the last slot
  const shaft = cyl(g, 0.42, 0.9, 0.04, 0.025, 0.03, 1.7, 8, dark)
  const tip = cone(g, 0.42, 1.82, 0.04, 0.05, 0.24, 8, tex('iron-forge'))
  void shaft; void tip
  return g
}

// ── 10. Tanning Rack ─────────────────────────────────────────────────────────
/** Ultra-HD rebuild. The old rack's legs rotated the WRONG way (tops spread
 *  apart into a V), so the ridge beam floated in mid-air between them and the
 *  hide/pegs attached to nothing. This one is COMPUTED: each A-side's leg pair
 *  meets exactly at the apex, the ridge lies lashed in the joints, the hide is
 *  laced to the frame with visible cords, and the trade dresses the scene —
 *  a half-scraped patch, a spare hide over the ridge end, the tanbark pail
 *  and the scraper. All bodies textured; `flat()` only for the thin cords. */
const buildTanningRack = (): THREE.Group => {
  const g = grp()
  const wood = tex('wood-dark')
  const oak = tex('furniture-wood')
  // double-sided: the stretched hide is a thin plane and must read from BOTH
  // faces (the rack is walkable all the way around) — `tex` culls the back.
  const leather = texD('leather')
  const cord = flat(0xcfb98a) // rawhide lacing (accent-thin)

  // ── the A-frame, joints computed so they actually meet ──
  const FOOT = 0.46 // each foot's z-stance from the frame plane
  const APEX = 1.46 // where a leg pair meets
  const RIDGE_Y = APEX - 0.1 // the ridge lies IN the joint, not on top of it
  const legLen = Math.hypot(APEX, FOOT) + 0.06 // a whisker past the apex (real poles cross)
  const tilt = Math.atan2(FOOT, APEX)
  for (const sx of [-0.62, 0.62]) {
    for (const s of [1, -1]) {
      const leg = box(g, sx, APEX / 2, (s * FOOT) / 2, 0.09, legLen, 0.09, wood)
      leg.rotation.x = -s * tilt // feet apart, tops together — an A, not a V
    }
    // rope lashing wrapped around the apex joint
    const lash = cyl(g, sx, APEX - 0.04, 0, 0.075, 0.075, 0.14, 7, oak)
    lash.rotation.z = Math.PI / 2
  }
  // ridge beam resting in the two lashed crotches, ends proud of the frame
  const ridge = cyl(g, 0, RIDGE_Y, 0, 0.05, 0.05, 1.5, 8, oak)
  ridge.rotation.z = Math.PI / 2
  // front cross-brace nailed across the leg pair (sits flush on the slope)
  const braceY = 0.42
  box(g, 0, braceY, FOOT * (1 - braceY / APEX) + 0.05, 1.34, 0.07, 0.06, wood)
  // low stringer under the hide for the bottom lacing
  box(g, 0, 0.12, 0, 1.36, 0.07, 0.07, wood)

  // ── the hide, laced into the frame plane ──
  plane(g, 0, 0.82, 0, 0.96, 0.92, leather)
  // half-scraped patch — a lighter pass just proud of the hide face
  const scraped = (texD('leather') as THREE.MeshBasicMaterial).clone()
  scraped.color.setHex(0xd8c9a6)
  plane(g, -0.1, 0.9, 0.012, 0.5, 0.42, scraped)
  // lacing cords: top edge → ridge, bottom edge → stringer, sides → legs
  const lace = (x1: number, y1: number, z1: number, x2: number, y2: number, z2: number): void => {
    const len = Math.hypot(x2 - x1, y2 - y1, z2 - z1)
    const c = cyl(g, (x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2, 0.009, 0.009, len, 4, cord)
    // aim the cylinder's y-axis down the cord
    c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(x2 - x1, y2 - y1, z2 - z1).normalize())
  }
  for (const lx of [-0.36, 0, 0.36]) lace(lx, 1.28, 0, lx * 1.2, RIDGE_Y, 0) // top edge up to the ridge
  for (const lx of [-0.3, 0.3]) lace(lx, 0.36, 0, lx * 1.6, 0.155, 0) // bottom edge down to the stringer
  for (const s of [-1, 1]) {
    lace(s * 0.48, 1.05, 0, s * 0.585, 1.12, 0) // sides out to the near leg
    lace(s * 0.48, 0.62, 0, s * 0.6, 0.55, 0)
  }

  // ── the trade's dressing ──
  // a spare raw hide folded over the ridge's proud end
  for (const s of [1, -1]) {
    const fold = plane(g, 0.64, RIDGE_Y - 0.17, s * 0.09, 0.24, 0.34, leather)
    fold.rotation.x = -s * 0.5 // both faces fall outward from the beam
  }
  // tanbark pail at the foot of the frame
  cyl(g, -0.52, 0.13, 0.34, 0.095, 0.11, 0.26, 9, oak)
  cyl(g, -0.52, 0.265, 0.34, 0.08, 0.08, 0.012, 9, tex('wood-dark')) // the bark mash filling
  // the scraper leaning against the cross-brace: iron blade on an oak haft
  const haft = cyl(g, 0.45, 0.28, 0.42, 0.018, 0.02, 0.52, 6, oak)
  haft.rotation.x = -0.5
  box(g, 0.45, 0.05, 0.53, 0.1, 0.05, 0.03, tex('iron-forge'))
  return g
}

// ── 11. Quenching Trough ─────────────────────────────────────────────────────
const buildQuenchTrough = (): THREE.Group => {
  const g = grp()
  const wood = tex('wood-plank', 3, 1)
  const dark = tex('wood-dark')
  const W = 1.4, H = 0.42, D = 0.52
  const wall = 0.07
  // hollow wooden trough: floor slab + four stave walls (so it can hold water)
  box(g, 0, 0.05, 0, W, 0.1, D, wood) // floor
  box(g, 0, H / 2 + 0.05, D / 2 - wall / 2, W, H, wall, wood) // front wall
  box(g, 0, H / 2 + 0.05, -D / 2 + wall / 2, W, H, wall, wood) // back wall
  box(g, -W / 2 + wall / 2, H / 2 + 0.05, 0, wall, H, D, wood) // left wall
  box(g, W / 2 - wall / 2, H / 2 + 0.05, 0, wall, H, D, wood) // right wall
  // dark inner rim capping the stave tops
  box(g, 0, H + 0.04, 0, W - 0.02, 0.04, D - 0.02, dark)
  // WATER SURFACE inset just below the rim (dark blue-green)
  const waterMat = (tex('water', 2, 2) as THREE.MeshBasicMaterial).clone()
  waterMat.color.setHex(0x24484a)
  const water = plane(g, 0, H - 0.02, 0, W - 2 * wall - 0.02, D - 2 * wall - 0.02, waterMat, 0)
  water.rotation.x = -Math.PI / 2
  // iron hoops binding the staves
  ironHoop(g, -0.45, H / 2 + 0.05, 0, H, D, 0, 0.05)
  ironHoop(g, 0.45, H / 2 + 0.05, 0, H, D, 0, 0.05)
  return g
}

/** A masonry cooking HEARTH — stone body, iron cooktop with a live cook-fire,
 *  and a chimney at the back. Front (firebox mouth) faces +z, origin on the
 *  ground. Backs a `cauldron` cooking station (see STATION_PROP_KINDS) so a
 *  placed stove grills/cooks exactly like the old hard-built guild hearth. */
const buildStove = (): THREE.Group => {
  const g = grp()
  const stone = tex('wall-stone', 2, 2)
  const iron = tex('iron-forge', 2, 1)
  box(g, 0, 0.5, 0, 1.1, 1.0, 0.9, stone) // masonry body
  box(g, 0, 1.02, 0, 1.2, 0.09, 1.0, iron) // iron cooktop
  box(g, 0, 1.9, -0.4, 0.42, 1.8, 0.34, stone) // chimney at the back (−z)
  box(g, 0, 0.4, 0.46, 0.6, 0.34, 0.05, flat(0x140c08)) // firebox mouth (front +z)
  buildFire(g, 0, 0, 0.34).position.y = 1.02 // cook-fire on the cooktop
  return g
}

// ── registry ─────────────────────────────────────────────────────────────────
export const SMITHY_PROPS: G2Prop[] = [
  { id: 'stove', name: 'Stove', usage: 'A masonry cooking hearth — grill meat and cook stew.', kind: 'mob', category: 'kitchen', footprint: 0.7, build: buildStove },
  { id: 'anvil', name: 'Anvil', usage: 'Hammer heated steel into blades and tools.', kind: 'mob', category: 'crafting', footprint: 0.6, build: buildAnvil },
  { id: 'forge', name: 'Forge', usage: 'Heat steel white-hot over glowing coals.', kind: 'mob', category: 'crafting', footprint: 0.9, build: buildForge },
  { id: 'grindstone', name: 'Grindstone', usage: 'Grind a keen edge onto a blade.', kind: 'mob', category: 'crafting', footprint: 0.7, build: buildGrindstone },
  { id: 'cauldron', name: 'Cauldron', usage: 'Cook stew and grill meat over the fire.', kind: 'mob', category: 'kitchen', footprint: 0.55, build: buildCauldron },
  { id: 'smelter', name: 'Smelting Furnace', usage: 'Smelt raw ore into ingots.', kind: 'mob', category: 'crafting', footprint: 0.9, build: buildSmelter },
  { id: 'bellows', name: 'Bellows', usage: 'Pump air to stoke the forge fire.', kind: 'decor', category: 'crafting', footprint: 0.6, build: buildBellows },
  { id: 'workbench', name: 'Workbench', usage: "A smith's bench of tools and clamps.", kind: 'mob', category: 'crafting', footprint: 0.9, build: buildWorkbench },
  { id: 'woodworkBench', name: 'Woodworking Bench', usage: 'Split and shave felled stems into shafts.', kind: 'mob', category: 'crafting', footprint: 1.0, build: buildWoodworkBench },
  { id: 'oreHeap', name: 'Ore Pile', usage: 'Raw ore waiting to be smelted.', kind: 'decor', category: 'nature', footprint: 0.7, build: buildOreHeap },
  { id: 'weaponRack', name: 'Weapon Rack', usage: 'A rack of swords and spears.', kind: 'decor', category: 'arms', footprint: 0.7, build: buildWeaponRack },
  { id: 'tanningRack', name: 'Tanning Rack', usage: 'Stretch and cure hides into leather.', kind: 'decor', category: 'crafting', footprint: 0.8, build: buildTanningRack },
  // a real STATION since the weapon chain: backs the `quench` step (glowing →
  // blunt weapon, STATION_PROP_KINDS) — 'mob' so its [E] reads as usable
  { id: 'quenchTrough', name: 'Quenching Trough', usage: 'Plunge hot steel to temper it.', kind: 'mob', category: 'crafting', footprint: 0.9, build: buildQuenchTrough }
]
