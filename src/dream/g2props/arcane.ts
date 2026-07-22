import * as THREE from 'three'
import { type G2Prop, flat, tex, texD, cut, grp, box, cyl, cone, sphere, plane } from './kit'
import { BOOK_TINTS, bookMat, bookStack } from './household'
import { buildFire } from '../fireMesh'
import { lightPool } from '../decals'

/**
 * Gothic-2-inspired ARCANE prop set — the working kit of a mage's tower:
 * an alchemy bench and its glassware, a scriptorium's scrolls and books, and
 * the two showpieces a wizard actually shows off (a crystal ball and a brass
 * orrery). The catalog had a lectern, a bookshelf and a summoning circle but no
 * mage EQUIPMENT; these fill that gap as reusable, editor-placeable props.
 *
 * Reinterpreted from memory, never copied. Every prop's local origin sits on
 * the floor (y = 0), the "front" faces +z, and each is roughly centred on x.
 * Bodies are built from real textured primitives; `flat(...)` is used ONLY for
 * small glow / brass-glint / liquid accents. Animated fire always comes from
 * `buildFire` (burners ~0.1). Cloth uses the double-sided `texD` so a banner
 * never reads see-through from behind.
 */

// ── shared accents & helpers ─────────────────────────────────────────────────

const ARCANE = 0x8b5bff // the tower's signature violet magic
const AETHER = 0x6fd8ff // cold blue-white starlight (crystal, orrery)
const EMBER = 0xff7a26 // warm pool of light under a burner flame
const BRASS = 0xcaa23a // brass / gold glint

/** Additive glow material — a soft halo or a burning sigil (no depth write). */
const glow = (c: number, o = 1): THREE.MeshBasicMaterial =>
  new THREE.MeshBasicMaterial({
    color: c, transparent: true, opacity: o,
    blending: THREE.AdditiveBlending, depthWrite: false, fog: false
  })

/** A stoppered glass phial of some tincture: tinted body, neck, wooden cork and
 *  a faint sheen off the shoulder. `c` colours the liquid inside. */
const phial = (g: THREE.Object3D, x: number, y: number, z: number, c: number, s = 1): void => {
  const glass = flat(c)
  cyl(g, x, y + 0.10 * s, z, 0.026 * s, 0.042 * s, 0.20 * s, 8, glass) // body
  cyl(g, x, y + 0.23 * s, z, 0.018 * s, 0.022 * s, 0.07 * s, 6, glass) // neck
  cyl(g, x, y + 0.28 * s, z, 0.024 * s, 0.024 * s, 0.02 * s, 6, tex('wood-dark')) // cork
  sphere(g, x, y + 0.14 * s, z, 0.014 * s, glow(c, 0.5), 6, 5) // sheen off the shoulder
}

// ── the four BREWED-POTION bottle models ─────────────────────────────────────
// 3D echoes of the inventory icon families (scripts/textures/alchemy-icons.mjs)
// so the bench glassware matches the potions the player actually brews. Body is
// the liquid colour (tinted glass, like `phial`), each with its family's tell:
// extract side-bulb, big strap band, boost wax seal, stat gold collar + stopper.
const BOTTLE_NECK = 0xb4bcc8 // pale clear-glass neck / faceted stopper
const BOTTLE_CORK = 0x6b4f2e

/** EXTRACT — a slim graduated vial with a small round side-retort bulb. */
const extractBottle = (g: THREE.Object3D, x: number, y: number, z: number, liquid: number, s = 1): void => {
  const body = flat(liquid)
  cyl(g, x, y + 0.028 * s, z, 0.03 * s, 0.036 * s, 0.056 * s, 8, body) // flared foot
  cyl(g, x, y + 0.125 * s, z, 0.029 * s, 0.031 * s, 0.15 * s, 8, body) // slim column
  cyl(g, x, y + 0.215 * s, z, 0.019 * s, 0.024 * s, 0.05 * s, 6, flat(BOTTLE_NECK)) // clear neck
  cyl(g, x, y + 0.245 * s, z, 0.023 * s, 0.023 * s, 0.02 * s, 6, tex('wood-dark')) // cork
  sphere(g, x + 0.045 * s, y + 0.075 * s, z, 0.03 * s, body, 8, 6) // side retort bulb
  sphere(g, x + 0.05 * s, y + 0.085 * s, z + 0.02 * s, 0.008 * s, glow(liquid, 0.5), 6, 5) // bulb glint
}

/** BIG — a wide-bellied field flask with a leather strap band across the equator. */
const bigBottle = (g: THREE.Object3D, x: number, y: number, z: number, liquid: number, s = 1): void => {
  const body = flat(liquid)
  sphere(g, x, y + 0.085 * s, z, 0.072 * s, body, 12, 9) // round belly
  cyl(g, x, y + 0.16 * s, z, 0.024 * s, 0.032 * s, 0.05 * s, 6, flat(BOTTLE_NECK)) // short neck
  cyl(g, x, y + 0.195 * s, z, 0.03 * s, 0.03 * s, 0.028 * s, 6, tex('wood-dark')) // heavy cork
  cyl(g, x, y + 0.085 * s, z, 0.078 * s, 0.078 * s, 0.024 * s, 12, flat(BOTTLE_CORK)) // strap band
  sphere(g, x - 0.032 * s, y + 0.11 * s, z + 0.03 * s, 0.009 * s, glow(liquid, 0.5), 6, 5) // sheen
}

/** BOOST — an angular cut-glass diamond flask with a wax-sealed stopper. */
const boostBottle = (g: THREE.Object3D, x: number, y: number, z: number, liquid: number, wax: number, s = 1): void => {
  const body = flat(liquid)
  cone(g, x, y + 0.14 * s, z, 0.066 * s, 0.10 * s, 8, body) // upper facet (apex up)
  const low = cone(g, x, y + 0.05 * s, z, 0.066 * s, 0.08 * s, 8, body) // lower facet
  low.rotation.x = Math.PI // apex down → a cut-glass diamond
  cyl(g, x, y + 0.205 * s, z, 0.018 * s, 0.024 * s, 0.05 * s, 6, flat(BOTTLE_NECK)) // neck
  sphere(g, x, y + 0.23 * s, z, 0.027 * s, flat(wax), 8, 6) // wax seal blob
  sphere(g, x - 0.03 * s, y + 0.105 * s, z + 0.035 * s, 0.008 * s, glow(liquid, 0.6), 6, 5) // facet glint
}

/** STAT — the ornate permanent-boost decanter: gold foot + collar, faceted stopper. */
const statBottle = (g: THREE.Object3D, x: number, y: number, z: number, liquid: number, s = 1): void => {
  const body = flat(liquid)
  const gold = flat(BRASS)
  cyl(g, x, y + 0.02 * s, z, 0.046 * s, 0.056 * s, 0.03 * s, 10, gold) // gold foot ring
  sphere(g, x, y + 0.10 * s, z, 0.068 * s, body, 12, 9) // belly
  cyl(g, x, y + 0.175 * s, z, 0.026 * s, 0.04 * s, 0.06 * s, 8, body) // fluted shoulder → neck
  cyl(g, x, y + 0.21 * s, z, 0.031 * s, 0.031 * s, 0.022 * s, 8, gold) // gold collar
  sphere(g, x, y + 0.245 * s, z, 0.028 * s, flat(BOTTLE_NECK), 8, 6) // faceted glass stopper
  sphere(g, x, y + 0.115 * s, z + 0.052 * s, 0.012 * s, glow(0xfff2c0, 0.85), 6, 5) // star glint
}

/** A rolled parchment scroll lying along its axis, tied with a cord. */
const scroll = (
  g: THREE.Object3D, x: number, y: number, z: number, len = 0.3, r = 0.028
): THREE.Mesh => {
  const m = cyl(g, x, y, z, r, r, len, 8, tex('parchment', 1, 2))
  m.rotation.x = Math.PI / 2 // lie along z (poking out of a pigeonhole)
  cyl(g, x, y, z + len * 0.18, r * 1.12, r * 1.12, 0.02, 8, flat(0x9a8259)) // cord
  return m
}

/** A copper alembic: a rounded cucurbit body, a domed still-head and the long
 *  swan-neck condenser that drips into a receiving phial. Shared by the
 *  standalone `alembic` and the glassware dressing the `alchemyBench`. */
const alembicRig = (g: THREE.Object3D, x: number, y: number, z: number, s = 1): void => {
  const copper = tex('gold-plate')
  const glass = flat(0x9fd6c4)
  // squat cucurbit (the boiling vessel) on a flared foot
  cyl(g, x, y + 0.02 * s, z, 0.10 * s, 0.12 * s, 0.04 * s, 12, copper)
  sphere(g, x, y + 0.14 * s, z, 0.13 * s, glass, 12, 8)
  cyl(g, x, y + 0.26 * s, z, 0.05 * s, 0.08 * s, 0.10 * s, 10, copper) // shoulder collar
  // domed still-head (the "moor's head") clamped on top
  sphere(g, x, y + 0.34 * s, z, 0.09 * s, copper, 12, 8)
  cyl(g, x, y + 0.30 * s, z, 0.095 * s, 0.095 * s, 0.02 * s, 12, copper) // clamp band
  sphere(g, x, y + 0.44 * s, z, 0.02 * s, flat(BRASS), 6, 5) // finial
  // swan-neck: three segments arcing out over +z and bending down
  const neck1 = cyl(g, x, y + 0.36 * s, z + 0.11 * s, 0.022 * s, 0.022 * s, 0.16 * s, 8, copper)
  neck1.rotation.x = Math.PI / 2.3
  const neck2 = cyl(g, x, y + 0.30 * s, z + 0.20 * s, 0.020 * s, 0.022 * s, 0.14 * s, 8, copper)
  neck2.rotation.x = Math.PI / 4
  const neck3 = cyl(g, x, y + 0.19 * s, z + 0.23 * s, 0.018 * s, 0.020 * s, 0.14 * s, 8, copper)
  neck3.rotation.x = 0.18
  // the receiver catching the distillate under the spout
  phial(g, x, y, z + 0.24 * s, 0x7fe0a0, s * 0.8)
}

// ── 1. Alchemy Bench ─────────────────────────────────────────────────────────
/** The ULTRA-HD alchemy lab — the brewing station of Vera's house and the
 *  guild. A granite-topped oak laboratory bench: sunken brick firebox with a
 *  sooted splash-back driving a working alembic, a coil condenser dripping
 *  into a catch basin, a two-post reagent shelf (properly JOINED to the top —
 *  no floating boards), drawer, balance scale, mortar, open formula ledger and
 *  drying herb bundles. `kind: 'mob'` marks it an interactive station. */
const buildAlchemyBench = (): THREE.Group => {
  const g = grp()
  const dark = tex('wood-dark')
  const oak = tex('furniture-wood')
  const stone = tex('granite-grey', 2, 1)
  const brick = tex('brick-firebox')
  const iron = tex('iron-forge')
  const H = 0.86
  // ── carcass: heavy granite slab on an oak apron with a real drawer ──
  box(g, 0, H, 0, 1.9, 0.09, 0.78, stone)
  box(g, 0, H - 0.02, 0, 1.94, 0.025, 0.82, stone) // drip edge overhanging the apron
  box(g, 0, H - 0.1, 0, 1.78, 0.12, 0.7, oak)
  box(g, 0.42, H - 0.1, 0.352, 0.5, 0.09, 0.012, dark) // drawer face, front right
  sphere(g, 0.42, H - 0.1, 0.365, 0.016, flat(BRASS), 6, 5) // brass knob
  // ── trestles: A-frame legs that MEET the apron, tied feet, long stretcher ──
  for (const sx of [-0.74, 0.74]) {
    for (const sz of [-0.26, 0.26]) {
      const l = cyl(g, sx + (sz > 0 ? 0.04 : -0.04), (H - 0.16) / 2 + 0.02, sz * 0.82, 0.045, 0.06, H - 0.12, 8, dark)
      l.rotation.x = sz > 0 ? -0.16 : 0.16
    }
    box(g, sx, H - 0.19, 0, 0.11, 0.06, 0.56, dark) // trestle head the legs join into
    box(g, sx, 0.035, 0, 0.13, 0.07, 0.66, dark) // foot sled — plants the A-frame
  }
  box(g, 0, 0.22, 0, 1.42, 0.08, 0.09, dark) // long stretcher tying the sleds
  // ── the FIREBOX, left: brick surround sunk flush, sooted splash-back ──
  box(g, -0.62, H + 0.075, 0, 0.36, 0.07, 0.36, brick) // low brick curb (flush, not perched)
  box(g, -0.62, H + 0.26, -0.325, 0.4, 0.44, 0.05, brick) // splash-back panel
  box(g, -0.62, H + 0.40, -0.30, 0.34, 0.16, 0.02, flat(0x241d18)) // soot shadow on the panel
  cyl(g, -0.62, H + 0.13, 0, 0.11, 0.13, 0.05, 10, iron) // trivet ring
  for (const a of [0.5, 2.6, 4.7]) { // three trivet feet
    cyl(g, -0.62 + Math.cos(a) * 0.1, H + 0.115, Math.sin(a) * 0.1, 0.012, 0.012, 0.05, 6, iron)
  }
  buildFire(g, -0.62, 0, 0.1).position.y = H + 0.12
  sphere(g, -0.62, H + 0.22, 0, 0.11, glow(EMBER, 0.28), 6, 5)
  lightPool(g, -0.62, 0.28, 0.5, EMBER, 0.12) // warm spill on the floor in front
  // the still working over the burner
  alembicRig(g, -0.62, H + 0.15, 0, 0.9)
  // ── coil condenser, right of the still: a worm of copper descending into a
  //    catch basin — the piece that says LABORATORY, not kitchen ──
  const copper = tex('gold-plate')
  cyl(g, -0.28, H + 0.34, -0.12, 0.016, 0.016, 0.3, 8, copper).rotation.z = Math.PI / 2.6 // feed pipe from the still head
  for (let i = 0; i < 5; i++) { // the worm: five descending rings
    const t = cyl(g, -0.13, H + 0.30 - i * 0.055, -0.12, 0.05, 0.05, 0.018, 10, copper)
    t.rotation.x = Math.PI / 2
    t.rotation.z = i * 0.5
  }
  cyl(g, -0.13, H + 0.05, -0.12, 0.055, 0.07, 0.05, 10, stone) // catch basin
  cyl(g, -0.13, H + 0.075, -0.12, 0.045, 0.045, 0.012, 10, flat(0x7fe0a0)) // distillate pooling
  // ── mid-bench working clutter ──
  cyl(g, 0.14, H + 0.1, 0.16, 0.09, 0.06, 0.13, 12, stone) // granite mortar
  cyl(g, 0.14, H + 0.165, 0.16, 0.072, 0.072, 0.015, 12, flat(0x4a3a2c)) // ground reagent
  const pestle = cyl(g, 0.21, H + 0.18, 0.16, 0.018, 0.03, 0.16, 8, stone)
  pestle.rotation.z = 0.9
  // balance scale: post, beam, two chained pans (brass)
  cyl(g, 0.62, H + 0.19, -0.05, 0.014, 0.03, 0.28, 8, iron) // post
  box(g, 0.62, H + 0.33, -0.05, 0.3, 0.014, 0.014, flat(BRASS)) // beam
  for (const px of [0.49, 0.75]) {
    cyl(g, px, H + 0.27, -0.05, 0.003, 0.003, 0.11, 4, flat(BRASS)) // hang wire
    cyl(g, px, H + 0.21, -0.05, 0.045, 0.035, 0.018, 10, flat(BRASS)) // pan
  }
  sphere(g, 0.75, H + 0.23, -0.05, 0.016, iron, 6, 5) // a weight sitting in one pan
  // open formula ledger (leather boards + parchment leaves)
  const ledger = grp()
  box(ledger, 0, 0.025, 0, 0.3, 0.05, 0.22, tex('leather'))
  plane(ledger, 0, 0.055, 0, 0.28, 0.2, texD('parchment')).rotation.x = -Math.PI / 2
  box(ledger, 0, 0.058, 0, 0.008, 0.006, 0.2, flat(0x8a2020)) // ribbon marker down the spine
  ledger.position.set(0.42, H + 0.045, 0.2)
  ledger.rotation.y = -0.22
  g.add(ledger)
  // ── reagent shelf: two turned posts JOIN it to the worktop (nothing floats) ──
  const shelfY = H + 0.34
  box(g, 0.35, shelfY, -0.32, 1.16, 0.045, 0.16, oak) // shelf board
  box(g, 0.35, shelfY + 0.11, -0.36, 1.16, 0.05, 0.02, dark) // back gallery rail
  for (const px of [-0.16, 0.86]) {
    cyl(g, px, (H + shelfY) / 2 + 0.01, -0.32, 0.026, 0.034, shelfY - H - 0.02, 8, dark) // turned post
    sphere(g, px, shelfY + 0.035, -0.32, 0.03, dark, 8, 6) // post cap
  }
  // stocked with the four brewed-potion families (icon liquid hues, alchemy-icons.mjs)
  const bz = -0.32, by = shelfY + 0.02, bs = 0.72
  extractBottle(g, -0.10, by, bz, 0x3050c8, bs) // mana extract (blue)
  extractBottle(g, 0.06, by, bz, 0xc03030, bs) // health extract (red)
  bigBottle(g, 0.23, by, bz, 0x3050c8, bs) // big mana flask
  boostBottle(g, 0.41, by, bz, 0xe07818, 0xc86018, bs) // draught of fury (orange, orange wax)
  boostBottle(g, 0.58, by, bz, 0x8858c8, 0x7040a8, bs) // draught of stoneskin (purple, purple wax)
  statBottle(g, 0.76, by, bz, BRASS, bs) // gold strength-elixir decanter — the centrepiece
  // two finished bottles left standing on the worktop (top surface at H+0.045),
  // clear of the mortar (0.14,0.16), ledger (0.42,0.2) and candle (0.88,0.12)
  bigBottle(g, 0.14, H + 0.035, 0.3, 0xc03030, 0.6) // big healing, front-left
  extractBottle(g, 0.66, H + 0.045, 0.3, 0x3050c8, 0.58) // a mana extract cooling
  // drying herb bundles hanging from the shelf underside
  for (const [hx, htex] of [[-0.02, 'plant-heal-2'], [0.3, 'plant-mana-2'], [0.62, 'plant-heal-1']] as const) {
    cyl(g, hx, shelfY - 0.05, -0.3, 0.004, 0.004, 0.06, 4, flat(0x9a8259)) // twine
    const bundle = plane(g, hx, shelfY - 0.16, -0.3, 0.16, 0.2, cut(htex))
    bundle.rotation.z = Math.PI // hung head-down to dry
  }
  // candle at the far right, wax-dripped, with a soft glow
  cyl(g, 0.88, H + 0.1, 0.12, 0.022, 0.028, 0.11, 8, flat(0xe8dcc0))
  sphere(g, 0.88, H + 0.17, 0.12, 0.02, glow(0xffc878, 0.7), 6, 5)
  return g
}

// ── 2. Alembic (standing still) ──────────────────────────────────────────────
const buildAlembic = (): THREE.Group => {
  const g = grp()
  const iron = tex('iron-forge')
  // three-legged iron stand with a ring to cradle the vessel
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.4
    const leg = cyl(g, Math.cos(a) * 0.17, 0.34, Math.sin(a) * 0.17, 0.016, 0.024, 0.7, 6, iron)
    leg.rotation.z = Math.cos(a) * 0.24
    leg.rotation.x = -Math.sin(a) * 0.24
  }
  const brace = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.01, 6, 16), iron)
  brace.position.y = 0.26; brace.rotation.x = Math.PI / 2; g.add(brace)
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.014, 6, 18), iron)
  ring.position.y = 0.68; ring.rotation.x = Math.PI / 2; g.add(ring)
  // spirit burner under the vessel — a live flame licking the cucurbit
  cyl(g, 0, 0.05, 0, 0.07, 0.09, 0.1, 10, tex('gold-plate'))
  buildFire(g, 0, 0, 0.1).position.y = 0.12
  sphere(g, 0, 0.22, 0, 0.1, glow(EMBER, 0.3), 6, 5)
  // the still itself sitting in the ring
  alembicRig(g, 0, 0.66, 0, 1)
  lightPool(g, 0, 0, 0.7, 0xffc878, 0.16)
  return g
}

// ── 3. Crystal Ball (showpiece) ──────────────────────────────────────────────
/** A scrying orb rebuilt at full fidelity: a stepped stone plinth draped in
 *  gold-hemmed midnight velvet, a turned dark column with a brass collar, an
 *  ornate THREE-clawed brass mount, and the crystal itself — a real textured
 *  glass sphere (`crystal-orb` nebula swirl) made faintly translucent over an
 *  inner light-core sphere, so the ball reads as having DEPTH instead of a
 *  painted surface. A violet light-pool grounds it (as the noble torch does
 *  with its warm one). Footprint/height match the old prop (collider
 *  hw 0.32 / h 0.95 unchanged). `flat()` appears only on talon-glint accents. */
const buildCrystalBall = (): THREE.Group => {
  const g = grp()
  const dark = tex('wood-dark')
  const stone = tex('granite-grey')
  const brass = tex('gold-plate') // real textured metal for the mount
  const BY = 1.13 // ball centre height
  // stepped stone plinth, its top step dressed in the arcane velvet drape
  cyl(g, 0, 0.04, 0, 0.29, 0.32, 0.08, 8, stone) // bottom step (octagonal)
  cyl(g, 0, 0.11, 0, 0.235, 0.265, 0.06, 8, stone) // second step
  // velvet drape: a cloth cap over the top step + a hanging skirt whose bottom
  // rim carries the texture's gold-thread hem (tile v=0 = cylinder bottom)
  cyl(g, 0, 0.155, 0, 0.245, 0.245, 0.015, 10, tex('arcane-velvet', 3, 0.25)) // cap
  cyl(g, 0, 0.105, 0, 0.245, 0.272, 0.09, 10, tex('arcane-velvet', 3, 1)) // skirt w/ hem
  // turned baluster column — foot, knop, swelling shaft, brass collar, capital
  cyl(g, 0, 0.21, 0, 0.1, 0.14, 0.11, 12, dark)
  cyl(g, 0, 0.32, 0, 0.06, 0.11, 0.12, 12, dark) // knop swell
  cyl(g, 0, 0.55, 0, 0.055, 0.075, 0.36, 12, dark) // shaft
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.015, 6, 14), brass)
  collar.position.y = 0.74; collar.rotation.x = Math.PI / 2; g.add(collar)
  cyl(g, 0, 0.8, 0, 0.12, 0.06, 0.1, 12, dark) // flared capital
  cyl(g, 0, 0.86, 0, 0.135, 0.13, 0.025, 12, brass) // brass seat plate
  // ornate three-clawed brass mount — each claw is a leg, a curling talon
  // segment and a glinting tip, gripping the orb's underside
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + Math.PI / 6
    const nx = Math.cos(a), nz = Math.sin(a)
    const leg = cyl(g, nx * 0.115, 0.94, nz * 0.115, 0.016, 0.026, 0.17, 6, brass)
    leg.rotation.z = -nx * 0.42
    leg.rotation.x = nz * 0.42
    const talon = cyl(g, nx * 0.155, 1.06, nz * 0.155, 0.011, 0.017, 0.12, 6, brass)
    talon.rotation.z = -nx * 0.85 // curling in over the glass
    talon.rotation.x = nz * 0.85
    sphere(g, nx * 0.175, 1.115, nz * 0.175, 0.018, flat(BRASS), 6, 5) // talon-tip glint
    sphere(g, nx * 0.125, 0.885, nz * 0.125, 0.024, brass, 6, 5) // knuckle boss
  }
  cyl(g, 0, 0.92, 0, 0.095, 0.125, 0.05, 12, brass) // cradle cup
  // ── the crystal itself: inner light-core → textured glass shell → halo ──
  // inner core: a slightly smaller second sphere, softly self-lit, that shows
  // THROUGH the translucent textured shell and gives the ball optical depth
  const core = new THREE.MeshBasicMaterial({
    color: AETHER, transparent: true, opacity: 0.35, depthWrite: false, fog: false
  })
  const coreMesh = sphere(g, 0, BY, 0, 0.155, core, 14, 10)
  coreMesh.renderOrder = 1
  sphere(g, 0, BY, 0, 0.07, glow(0xffffff, 0.5), 10, 8) // white heart of the scry
  // glass shell: the authored nebula texture on a real sphere, faintly
  // see-through so the core reads inside it (material is per-call from
  // tiledMaterial, so mutating it never touches the shared texture cache)
  const glass = tex('crystal-orb') as THREE.MeshBasicMaterial
  glass.transparent = true
  glass.opacity = 0.88
  glass.depthWrite = false
  glass.fog = false
  const orb = sphere(g, 0, BY, 0, 0.185, glass, 20, 14)
  orb.renderOrder = 2
  sphere(g, 0, BY, 0, 0.23, glow(ARCANE, 0.1), 12, 8) // faint violet halo
  // two hard catch-lights riding the glass (glint accents only)
  sphere(g, 0.07, BY + 0.11, 0.11, 0.014, glow(0xffffff, 0.85), 6, 5)
  sphere(g, -0.1, BY + 0.05, 0.13, 0.009, glow(AETHER, 0.7), 6, 5)
  // motes of light drifting around the orb
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2
    sphere(g, Math.cos(a) * 0.25, BY + 0.13 + (i % 3) * 0.06, Math.sin(a) * 0.25, 0.015, glow(i % 2 ? AETHER : ARCANE, 0.8), 6, 5)
  }
  lightPool(g, 0, 0, 1.3, ARCANE, 0.18) // violet pool beneath, à la noble torch
  return g
}

// ── 4. Scroll Rack ───────────────────────────────────────────────────────────
const buildScrollRack = (): THREE.Group => {
  const g = grp()
  const oak = tex('furniture-wood')
  const dark = tex('wood-dark')
  const W = 0.92, D = 0.4, H = 1.7
  // plinth, sides, back, cornice
  box(g, 0, 0.05, 0, W, 0.1, D, dark)
  for (const sx of [-W / 2 + 0.04, W / 2 - 0.04]) box(g, sx, H / 2, 0, 0.08, H, D, oak)
  box(g, 0, H / 2, -D / 2 + 0.03, W, H, 0.06, tex('wall-planks', 1, 2))
  box(g, 0, H + 0.06, 0, W + 0.1, 0.12, D + 0.08, dark) // cornice
  box(g, 0, H + 0.14, 0, W + 0.02, 0.05, D, oak)
  // four courses of pigeonholes: a shelf board + two vertical dividers each
  const rows = [0.28, 0.66, 1.04, 1.42]
  for (let r = 0; r < rows.length; r++) {
    const ry = rows[r]!
    box(g, 0, ry, 0, W - 0.14, 0.04, D - 0.06, oak) // shelf board
    for (const dx of [-0.13, 0.13]) box(g, dx, ry + 0.17, 0, 0.03, 0.3, D - 0.08, oak) // dividers
    // rolled scrolls stuffed into the three holes (a couple left empty)
    for (let c = 0; c < 3; c++) {
      if ((r + c) % 5 === 3) continue // an empty pigeonhole reads as "in use"
      const hx = -0.26 + c * 0.26
      scroll(g, hx - 0.035, ry + 0.09, 0.06, 0.34)
      scroll(g, hx + 0.035, ry + 0.16, 0.02, 0.3, 0.024)
      if (c === 1) scroll(g, hx, ry + 0.22, 0.09, 0.26, 0.022)
    }
  }
  // a ledger and a few loose scrolls resting on the cornice top
  bookStack(g, -0.22, H + 0.17, 0, 2)
  const loose = scroll(g, 0.24, H + 0.2, 0, 0.36, 0.032)
  loose.rotation.z = Math.PI / 2 // lying across the top, not front-on
  return g
}

// ── 5. Mortar & Pestle ───────────────────────────────────────────────────────
const buildMortarPestle = (): THREE.Group => {
  const g = grp()
  const stone = tex('granite-grey')
  const dark = tex('wood-dark')
  // low grinding block the mortar stands on (so it reads at floor level)
  box(g, 0, 0.24, 0, 0.5, 0.48, 0.44, dark)
  box(g, 0, 0.5, 0, 0.56, 0.05, 0.5, tex('wood-plank', 1, 1)) // worn plank top
  for (const sx of [-0.2, 0.2]) box(g, sx, 0.24, 0.21, 0.05, 0.44, 0.04, tex('iron-forge')) // strap bands
  // the mortar: a heavy flared granite bowl with a thick rim
  cyl(g, -0.04, 0.56, 0, 0.09, 0.11, 0.07, 12, stone) // foot
  cyl(g, -0.04, 0.68, 0, 0.15, 0.09, 0.18, 14, stone) // bowl
  cyl(g, -0.04, 0.78, 0, 0.16, 0.15, 0.03, 14, stone) // rim
  cyl(g, -0.04, 0.74, 0, 0.12, 0.12, 0.02, 12, flat(0x5a4634)) // ground reagent inside
  // the pestle leaning out of the bowl
  const p = cyl(g, 0.06, 0.84, 0.05, 0.026, 0.045, 0.28, 8, stone)
  p.rotation.z = -0.7; p.rotation.x = -0.2
  sphere(g, 0.13, 0.94, 0.09, 0.032, stone, 8, 6) // knob handle
  // spilled powder + a bundle of dried herbs waiting to be ground
  cyl(g, 0.16, 0.53, -0.1, 0.05, 0.06, 0.012, 10, flat(0x6a5540))
  for (const hz of [-0.14, -0.1]) {
    const h = cyl(g, -0.2, 0.6, hz, 0.02, 0.03, 0.2, 6, tex('grass-tuft'))
    h.rotation.z = 0.5
  }
  cyl(g, -0.2, 0.56, -0.12, 0.03, 0.03, 0.015, 6, flat(0x9a8259)) // twine
  return g
}

// ── 6. Orrery (showpiece) ────────────────────────────────────────────────────
/** A brass armillary orrery: a tripod stand carrying a graduated meridian ring,
 *  a glowing sun at the centre and three planets on arms inside tilted orbit
 *  rings. This is the piece a tower is furnished AROUND — the detail budget
 *  goes here. */
const buildOrrery = (): THREE.Group => {
  const g = grp()
  const brassM = tex('gold-plate')
  const dark = tex('wood-dark')
  const brass = flat(BRASS)
  const CY = 1.22 // sun / armature centre height
  // heavy tripod: a plinth and three splayed brass legs to a collar
  cyl(g, 0, 0.05, 0, 0.42, 0.46, 0.1, 12, dark)
  cyl(g, 0, 0.12, 0, 0.34, 0.4, 0.05, 12, brassM)
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.5
    const leg = cyl(g, Math.cos(a) * 0.2, 0.42, Math.sin(a) * 0.2, 0.022, 0.038, 0.62, 8, brassM)
    leg.rotation.z = Math.cos(a) * 0.44
    leg.rotation.x = -Math.sin(a) * 0.44
    sphere(g, Math.cos(a) * 0.36, 0.14, Math.sin(a) * 0.36, 0.045, brass, 8, 6) // ball foot
  }
  // central column up to the armature, with a turned knop
  cyl(g, 0, 0.62, 0, 0.05, 0.07, 0.42, 10, brassM)
  cyl(g, 0, 0.76, 0, 0.09, 0.05, 0.08, 10, brassM) // knop
  cyl(g, 0, 0.98, 0, 0.035, 0.045, 0.38, 10, brassM)
  // graduated meridian ring standing upright around the whole armature
  const meridian = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.022, 8, 40), brassM)
  meridian.position.y = CY; meridian.rotation.y = Math.PI / 2; g.add(meridian)
  for (let i = 0; i < 16; i++) { // degree ticks engraved round the meridian
    const a = (i / 16) * Math.PI * 2
    box(g, 0.03, CY + Math.sin(a) * 0.52, Math.cos(a) * 0.52, 0.05, 0.012, 0.012, brass)
  }
  // the equatorial band, flat through the middle
  const equator = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.016, 8, 36), brassM)
  equator.position.y = CY; equator.rotation.x = Math.PI / 2; g.add(equator)
  // the sun: a glowing core inside a pierced brass shell
  sphere(g, 0, CY, 0, 0.055, glow(0xffe6a0, 0.9), 10, 8)
  sphere(g, 0, CY, 0, 0.085, glow(BRASS, 0.35), 10, 8)
  sphere(g, 0, CY, 0, 0.15, glow(0xffb050, 0.14), 10, 8)
  // three tilted orbit rings, each with a planet on a radial arm
  const orbits: Array<[number, number, number, number]> = [
    // [radius, tilt, planet angle, planet colour]
    [0.18, 0.3, 0.9, 0x9ac4ff],
    [0.29, -0.22, 2.7, 0xd68a5a],
    [0.4, 0.44, 4.4, AETHER]
  ]
  for (const [r, tilt, pa, col] of orbits) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.009, 6, 32), brassM)
    ring.position.y = CY; ring.rotation.x = Math.PI / 2 + tilt; g.add(ring)
    const px = Math.cos(pa) * r
    const pz = Math.sin(pa) * r * Math.cos(tilt)
    const py = CY + Math.sin(pa) * r * Math.sin(tilt)
    // the radial arm from the sun out to the planet
    const arm = cyl(g, px / 2, (CY + py) / 2, pz / 2, 0.007, 0.007, r, 6, brassM)
    arm.rotation.z = Math.PI / 2
    arm.rotation.y = -Math.atan2(pz, px)
    sphere(g, px, py, pz, 0.035, flat(col), 8, 6)
    sphere(g, px, py, pz, 0.055, glow(col, 0.25), 8, 6)
  }
  // a small moon trailing the outermost planet, for depth
  sphere(g, 0.4, CY + 0.28, 0.1, 0.016, brass, 6, 5)
  lightPool(g, 0, 0, 1.3, 0xffc878, 0.14)
  return g
}

// ── 7. Rune Circle ───────────────────────────────────────────────────────────
/** Distinct from the `pentagram` summoning circle: no star, no candles. This is
 *  a PERMANENT floor working — granite flags set into the ground, an engraved
 *  double ring, eight burning glyphs and four low rune-stones marking the
 *  quarters. Complements the pentagram rather than repeating it. */
const buildRuneCircle = (): THREE.Group => {
  const g = grp()
  const granite = tex('granite-grey', 2, 2)
  const stoneM = tex('stone-grave')
  const R = 1.15
  // a ring of granite flagstones laid into the floor
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2
    const f = box(g, Math.cos(a) * R * 0.82, 0.02, Math.sin(a) * R * 0.82, 0.42, 0.04, 0.3, granite)
    f.rotation.y = -a
  }
  // the central slab the working is carved into
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.62, R * 0.62, 0.05, 32), granite)
  disc.position.y = 0.025; g.add(disc)
  // engraved double ring, glowing violet in the cut
  for (const rr of [R * 0.58, R * 0.4]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(rr, 0.018, 6, 48), glow(ARCANE, 0.85))
    ring.rotation.x = Math.PI / 2; ring.position.y = 0.055; g.add(ring)
  }
  // eight glyphs burning in the band between the rings — each a few short
  // strokes, so they read as script rather than as decoration
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2
    const gx = Math.cos(a) * R * 0.49, gz = Math.sin(a) * R * 0.49
    const gl = grp(); gl.position.set(gx, 0.056, gz); gl.rotation.y = -a; g.add(gl)
    const m = glow(ARCANE, 0.95)
    box(gl, 0, 0, 0, 0.02, 0.02, 0.11, m) // stem
    box(gl, 0, 0, i % 2 ? 0.04 : -0.04, 0.07, 0.02, 0.02, m) // cross-stroke
    const bar = box(gl, 0.02, 0, 0.02, 0.06, 0.02, 0.02, m); bar.rotation.y = 0.8 // diagonal
  }
  // a slow violet wash pooling inside the inner ring
  const wash = new THREE.Mesh(new THREE.CircleGeometry(R * 0.4, 32), glow(ARCANE, 0.12))
  wash.rotation.x = -Math.PI / 2; wash.position.y = 0.058; g.add(wash)
  // four low rune-stones marking the quarters
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4
    const sx = Math.cos(a) * R * 0.92, sz = Math.sin(a) * R * 0.92
    const st = box(g, sx, 0.16, sz, 0.16, 0.3, 0.12, stoneM)
    st.rotation.y = -a; st.rotation.z = (i % 2 ? 1 : -1) * 0.07 // each leans a little
    cone(g, sx, 0.33, sz, 0.1, 0.09, 5, stoneM) // chipped cap
    plane(g, sx + Math.cos(a) * 0.065, 0.18, sz + Math.sin(a) * 0.065, 0.07, 0.14, glow(ARCANE, 0.7), -a + Math.PI / 2)
  }
  lightPool(g, 0, 0, R * 1.5, ARCANE, 0.22)
  return g
}

// ── 8. Book Pile ─────────────────────────────────────────────────────────────
const buildBookPile = (): THREE.Group => {
  const g = grp()
  // three leaning stacks of real leather-spined volumes
  const stacks: Array<[number, number, number, number]> = [
    // [x, z, count, yaw]
    [-0.1, 0.06, 4, 0.12], [0.14, -0.08, 3, -0.5], [0.02, -0.2, 2, 1.1]
  ]
  for (const [sx, sz, n, yaw] of stacks) {
    const s = grp(); s.position.set(sx, 0, sz); s.rotation.y = yaw; g.add(s)
    bookStack(s, 0, 0, 0, n)
  }
  // one heavy tome lying askew across the tallest stack
  const top = grp(); top.position.set(-0.1, 0.23, 0.06); top.rotation.y = -0.9; g.add(top)
  box(top, 0, 0.03, 0, 0.3, 0.06, 0.22, tex('leather'))
  box(top, 0.155, 0.03, 0, 0.02, 0.055, 0.2, bookMat(BOOK_TINTS[0]!, 0.3))
  box(top, 0, 0.062, 0, 0.28, 0.005, 0.2, tex('parchment', 1, 1)) // page block
  // a single volume left open on the floor beside them, pages up
  const open = grp(); open.position.set(0.3, 0, 0.24); open.rotation.y = 0.4; g.add(open)
  box(open, 0, 0.015, 0, 0.34, 0.03, 0.26, tex('leather'))
  for (const px of [-0.085, 0.085]) {
    const page = box(open, px, 0.04, 0, 0.16, 0.012, 0.24, tex('parchment', 1, 1))
    page.rotation.z = px < 0 ? 0.07 : -0.07 // the leaves fan open
  }
  cyl(open, 0.02, 0.05, 0.06, 0.008, 0.008, 0.2, 6, flat(0x9a8259)) // ribbon marker
  return g
}

// ── 9. Potion Shelf ──────────────────────────────────────────────────────────
const buildPotionShelf = (): THREE.Group => {
  const g = grp()
  const dark = tex('wood-dark')
  const plank = tex('wood-plank', 2, 1)
  const W = 0.9, D = 0.3, H = 1.66
  // two uprights on a foot rail, planked back
  for (const sx of [-W / 2 + 0.04, W / 2 - 0.04]) box(g, sx, H / 2, 0, 0.07, H, D, dark)
  box(g, 0, 0.04, 0, W, 0.08, D, dark) // foot rail
  box(g, 0, H / 2, -D / 2 + 0.02, W - 0.12, H - 0.1, 0.04, tex('wall-planks', 2, 3))
  box(g, 0, H + 0.05, 0, W + 0.08, 0.09, D + 0.05, dark) // cap
  // four stocked shelves with a front lip so the phials can't roll off
  const shelfYs = [0.3, 0.66, 1.02, 1.38]
  const tinct = [0x8fd67a, 0xd66a6a, 0x6a9cd6, 0xd6c46a, 0xb07ad6, 0x6ad6c4, 0xd68a5a]
  for (let s = 0; s < shelfYs.length; s++) {
    const sy = shelfYs[s]!
    box(g, 0, sy, 0, W - 0.1, 0.04, D - 0.04, plank) // board
    box(g, 0, sy + 0.03, D / 2 - 0.04, W - 0.1, 0.03, 0.02, dark) // front lip
    // a row of phials, sizes alternating so the row isn't a picket fence
    for (let i = 0; i < 5; i++) {
      const px = -0.3 + i * 0.15
      phial(g, px, sy + 0.02, (i % 2 ? 0.04 : -0.04), tinct[(i + s * 3) % tinct.length]!, i % 2 ? 0.8 : 1)
    }
    // a chalked label board hung from the shelf's underside
    if (s % 2 === 1) plane(g, 0.24, sy - 0.06, D / 2 - 0.03, 0.2, 0.08, texD('parchment'))
  }
  // a mortar and a reference volume on the top cap
  cyl(g, -0.26, H + 0.15, 0, 0.07, 0.05, 0.11, 10, tex('granite-grey'))
  bookStack(g, 0.18, H + 0.1, 0, 2)
  return g
}

// ── 9b. Writing Table (scriptorium desk / scroll-writing station) ────────────
/** A scribe's writing table — the `scrollDesk` crafting station. A carved
 *  dark-oak body with a side drawer, a slanted writing top holding an unrolled
 *  half-written manuscript, an inkwell with a standing quill, a lit candle, a
 *  small book stack and a slotted rack of rolled scrolls. `kind: 'mob'` marks
 *  it interactive. Origin on the floor, front (drawer + slope facing you) = +z.
 *  All wood is the new quarter-sawn `writing-oak`; `flat(...)` is used ONLY for
 *  the candle flame + its glow. */
const buildWritingTable = (): THREE.Group => {
  const g = grp()
  const oak = tex('writing-oak', 1, 1)
  const oakSide = tex('writing-oak', 2, 1)
  const dark = tex('wood-dark')
  const brass = flat(BRASS)
  const W = 1.34, D = 0.72, H = 0.78
  // ── body: a plank top on a panelled apron, four chamfered legs ──
  box(g, 0, H, 0, W, 0.06, D, oak) // desktop slab
  box(g, 0, H - 0.02, 0, W + 0.05, 0.03, D + 0.05, dark) // moulded lip under the slab edge
  box(g, 0, H - 0.2, -0.02, W - 0.1, 0.22, D - 0.14, oakSide) // apron carcass (set back so legs read proud)
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const lx = sx * (W / 2 - 0.09), lz = sz * (D / 2 - 0.09)
    box(g, lx, 0.34, lz, 0.1, 0.68, 0.1, dark) // square leg
    box(g, lx, 0.66, lz, 0.13, 0.06, 0.13, oak) // carved capital band
    box(g, lx, 0.05, lz, 0.12, 0.1, 0.12, dark) // block foot
  }
  box(g, 0, 0.16, 0, W - 0.24, 0.06, 0.06, dark) // long front stretcher rail
  // ── side drawer (right end, +x face) with brass pull + keyhole escutcheon ──
  const dfx = W / 2 - 0.03
  box(g, dfx + 0.02, H - 0.2, 0.12, 0.05, 0.17, 0.34, dark) // drawer front (proud of the apron)
  box(g, dfx + 0.05, H - 0.2, 0.12, 0.015, 0.11, 0.26, oak) // inset panel
  sphere(g, dfx + 0.09, H - 0.2, 0.12, 0.028, brass) // ring pull
  box(g, dfx + 0.06, H - 0.2, 0.02, 0.01, 0.05, 0.03, brass) // keyhole escutcheon
  // ── a green baize writing BLOTTER inset on the front working ledge, in a thin
  //    oak frame — the tell-tale scribe's surface where the hand rests to write
  //    (green felt, not the bugged `leather` id which renders black). ──
  box(g, 0.02, H + 0.012, 0.19, 0.66, 0.02, 0.34, oak) // frame tray
  box(g, 0.02, H + 0.023, 0.19, 0.58, 0.02, 0.28, flat(0x2c4a33)) // green baize pad
  // ── the HERO: a proper slanted lectern writing surface across the BACK half
  //    of the desk, low edge (+z) toward the writer, high edge at the back. A
  //    raised pen-ledge along the low edge; a big unrolled manuscript on it. It
  //    is raised a hair above the desktop so no face is coplanar with the slab. ──
  const slope = grp(); slope.position.set(0, H + 0.05, -0.14); slope.rotation.x = 0.46; g.add(slope)
  box(slope, 0, 0, 0, 0.98, 0.04, 0.5, oak) // the slope board
  box(slope, 0, 0.05, 0.24, 0.98, 0.05, 0.03, oak) // pen ledge (oak, low — never a black bar)
  box(slope, 0, -0.03, -0.26, 0.98, 0.06, 0.04, dark) // back cleat holding the slope proud
  // the unrolled half-written manuscript filling the slope, ink-side to the writer
  const page = plane(slope, 0, 0.03, -0.02, 0.82, 0.44, cut('writing-parchment'))
  page.rotation.x = -Math.PI / 2
  // a stub prop bracket under the high edge so the slope reads as furniture
  box(g, 0, H + 0.06, -0.32, 0.9, 0.13, 0.05, oak)
  // ── inkwell + standing quill at the front-right of the flat working ledge ──
  const ix = 0.46, iz = 0.16
  cyl(g, ix, H + 0.05, iz, 0.05, 0.06, 0.08, 12, dark) // horn inkwell body
  cyl(g, ix, H + 0.09, iz, 0.045, 0.05, 0.015, 12, flat(0x120c14)) // ink surface
  const quill = plane(g, ix + 0.02, H + 0.2, iz, 0.28, 0.28, cut('writing-quill'))
  quill.rotation.set(0, 0.2, 0.3) // dipped into the well, leaning back over the desk
  // ── a lit candle in a brass stick (front-left); flame + glow are the ONLY flat() bodies ──
  const cx = -0.5, cz = 0.14
  cyl(g, cx, H + 0.02, cz, 0.075, 0.09, 0.04, 12, brass) // drip dish
  cyl(g, cx, H + 0.06, cz, 0.025, 0.03, 0.05, 10, brass) // socket
  cyl(g, cx, H + 0.17, cz, 0.026, 0.03, 0.18, 10, tex('candle-wax')) // the candle
  cyl(g, cx, H + 0.27, cz, 0.004, 0.006, 0.02, 6, dark) // wick
  cone(g, cx, H + 0.305, cz, 0.018, 0.06, 6, flat(0xffcf6a)) // flame
  sphere(g, cx, H + 0.315, cz, 0.05, glow(0xffb347, 0.35), 8, 6) // candle glow halo
  lightPool(g, cx, 0, 0.9, 0xffc878, 0.16) // warm pool of light on the floor
  // ── an OPEN reference tome at the front-left: a tinted book-spine cover with
  //    two fanned parchment leaves + a ribbon marker. Uses only existing
  //    textures (no `leather` tile — that id has no texture and renders black). ──
  const bkCover = bookMat(BOOK_TINTS[4]!, 0.3)
  const bk = grp(); bk.position.set(-0.3, H + 0.03, 0.17); bk.rotation.y = 0.34; g.add(bk)
  box(bk, 0, 0.02, 0, 0.34, 0.04, 0.28, bkCover) // cover / spine block
  box(bk, 0, 0.045, 0, 0.02, 0.05, 0.28, tex('wood-dark')) // centre gutter
  for (const px of [-0.09, 0.09]) {
    const leaf = box(bk, px, 0.055, 0, 0.15, 0.012, 0.25, tex('parchment', 1, 1))
    leaf.rotation.z = px < 0 ? 0.07 : -0.07 // the two leaves fan open
  }
  cyl(bk, 0.02, 0.06, 0.09, 0.006, 0.006, 0.22, 6, flat(0x9a2f2c)) // red ribbon marker
  // ── a slotted rack of rolled scrolls standing on the RIGHT-back of the desktop ──
  const rack = grp(); rack.position.set(0.5, H + 0.05, -0.2); g.add(rack)
  box(rack, 0, 0.06, 0, 0.3, 0.12, 0.16, oak) // the little slotted box
  box(rack, 0, 0.13, -0.06, 0.3, 0.04, 0.03, dark) // back rail
  for (let i = 0; i < 3; i++) {
    const s = scroll(rack, -0.09 + i * 0.09, 0.15 + i * 0.006, 0.02, 0.2, 0.026)
    s.rotation.z = (i - 1) * 0.12 // fan them a touch so they don't picket-fence
  }
  return g
}

// ── 10. Mage Banner ──────────────────────────────────────────────────────────
/** The mage guild's colours on a standing pole — the `guildBanner` pattern in
 *  indigo `cloth-mage` with an arcane sigil in place of the plain gold plane. */
const buildMageBanner = (): THREE.Group => {
  const g = grp()
  const poleM = tex('wood-dark', 1, 10)
  const cloth = texD('cloth-mage', 1, 2) // double-sided so it isn't see-through from behind
  const gold = flat(BRASS)
  // tall pole capped with a crystal-set finial instead of a plain ball
  cyl(g, 0, 1.4, 0, 0.055, 0.07, 2.8, 12, poleM)
  cyl(g, 0, 2.84, 0, 0.04, 0.06, 0.1, 8, gold)
  sphere(g, 0, 2.96, 0, 0.06, glow(AETHER, 0.7), 8, 6)
  sphere(g, 0, 2.96, 0, 0.1, glow(ARCANE, 0.25), 8, 6)
  // crossbar the banner hangs from (along x, forward of the pole)
  const bar = cyl(g, 0, 2.58, 0.42, 0.04, 0.04, 0.95, 10, poleM); bar.rotation.z = Math.PI / 2
  for (const sx of [-0.44, 0.44]) sphere(g, sx, 2.58, 0.42, 0.045, gold) // bar caps
  // the long indigo cloth
  plane(g, 0, 1.66, 0.42, 0.82, 1.82, cloth)
  // gold trim top + bottom + the tail chevron
  box(g, 0, 2.56, 0.42, 0.84, 0.05, 0.02, gold)
  box(g, 0, 0.78, 0.42, 0.84, 0.05, 0.02, gold)
  const tip = box(g, 0, 0.6, 0.42, 0.42, 0.42, 0.015, cloth); tip.rotation.z = Math.PI / 4
  void tip
  // arcane sigil emblem: a glowing ring, an inner ring and four radiating rays
  const sig = grp(); sig.position.set(0, 1.74, 0.44); g.add(sig)
  const outer = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.014, 6, 28), glow(ARCANE, 0.85))
  sig.add(outer)
  const inner = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.012, 6, 20), glow(AETHER, 0.9))
  sig.add(inner)
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4
    const ray = box(sig, Math.cos(a) * 0.115, Math.sin(a) * 0.115, 0, 0.09, 0.018, 0.008, glow(ARCANE, 0.9))
    ray.rotation.z = a
  }
  sphere(sig, 0, 0, 0.01, 0.03, glow(0xffffff, 0.8), 6, 5) // the spark at the centre
  return g
}

// ── registry ─────────────────────────────────────────────────────────────────
export const ARCANE_PROPS: G2Prop[] = [
  { id: 'alchemyBench', name: 'Alchemy Bench', usage: 'A stone-topped bench of burners, glassware and reagents.', kind: 'mob', category: 'crafting', footprint: 1.1, build: buildAlchemyBench },
  { id: 'alembic', name: 'Alembic', usage: 'A copper still distilling over a spirit burner.', kind: 'mob', category: 'crafting', footprint: 0.4, build: buildAlembic },
  { id: 'mortarPestle', name: 'Mortar & Pestle', usage: 'A granite mortar on a grinding block, herbs waiting.', kind: 'mob', category: 'crafting', footprint: 0.35, build: buildMortarPestle },
  { id: 'potionShelf', name: 'Potion Shelf', usage: 'A rack of stoppered phials and labelled tinctures.', kind: 'decor', category: 'shelving', footprint: 0.5, build: buildPotionShelf },
  { id: 'scrollRack', name: 'Scroll Rack', usage: 'Pigeonholes stuffed with rolled parchment scrolls.', kind: 'decor', category: 'shelving', footprint: 0.5, build: buildScrollRack },
  { id: 'writingTable', name: 'Writing Table', usage: 'Inscribe spells onto blank scrolls — a scribe\'s slanted desk.', kind: 'mob', category: 'crafting', footprint: 0.9, build: buildWritingTable },
  { id: 'crystalBall', name: 'Crystal Ball', usage: 'A scrying orb glowing in a brass claw cradle.', kind: 'mob', category: 'decor', footprint: 0.4, build: buildCrystalBall },
  { id: 'orrery', name: 'Orrery', usage: 'A brass armillary of sun and planets on a tripod.', kind: 'decor', category: 'decor', footprint: 0.6, build: buildOrrery },
  { id: 'runeCircle', name: 'Rune Circle', usage: 'Granite flags carved with burning runes of warding.', kind: 'mob', category: 'decor', footprint: 1.2, build: buildRuneCircle },
  { id: 'bookPile', name: 'Book Pile', usage: 'Leaning stacks of tomes with one left open.', kind: 'decor', category: 'decor', footprint: 0.4, build: buildBookPile },
  { id: 'mageBanner', name: 'Mage Banner', usage: 'The mage guild\'s indigo colours under an arcane sigil.', kind: 'decor', category: 'decor', footprint: 0.6, build: buildMageBanner }
]
