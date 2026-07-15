import * as THREE from 'three'
import { type G2Prop, flat, tex, texD, cut, grp, box, cyl, cone, sphere, plane } from './kit'

/**
 * Gothic-2-inspired OUTDOOR prop library — village clutter, farm gear, graves
 * and heraldry. Each builder returns a THREE.Group whose local origin sits on
 * the ground (y = 0 is the floor, +y up, "front" faces +z, centered on x).
 *
 * Reinterpreted from memory of G2's outdoor sets — never the original assets.
 * Every main surface is textured; flat() is used only for tiny brass/paint
 * accents.
 */

// ─────────────────────────────────────────────────────────────────────────
// shared sub-builders
// ─────────────────────────────────────────────────────────────────────────

/** A single staved barrel standing on the ground at (cx,cz). */
function addBarrel(g: THREE.Object3D, cx: number, cz: number, s = 1): void {
  const wood = tex('wood-plank', 10, 1)
  const iron = tex('iron-forge', 6, 1)
  const lidM = tex('furniture-wood', 2, 2)
  const h = 0.9 * s
  const r = 0.3 * s
  const rb = 0.36 * s // bulged middle
  // body: a slim drum plus a fatter middle ring to read as a bulging barrel
  cyl(g, cx, h * 0.5, cz, r, r, h, 18, wood)
  cyl(g, cx, h * 0.5, cz, rb, rb, h * 0.5, 18, wood)
  // iron hoops (ends + belly)
  cyl(g, cx, 0.16 * s, cz, r + 0.02, r + 0.02, 0.07 * s, 18, iron)
  cyl(g, cx, 0.74 * s, cz, r + 0.02, r + 0.02, 0.07 * s, 18, iron)
  cyl(g, cx, h * 0.5, cz, rb + 0.02, rb + 0.02, 0.07 * s, 18, iron)
  // top lid
  cyl(g, cx, h + 0.02 * s, cz, r * 0.96, r * 0.96, 0.05 * s, 18, lidM)
}

/** A planked shipping crate centered at (cx,cy,cz) with corner battens. */
function addCrate(
  g: THREE.Object3D, cx: number, cy: number, cz: number,
  sx: number, sy: number, sz: number, faceName = 'crate-a'
): void {
  const face = tex(faceName, 1, 1)
  const batten = tex('wood-dark', 1, 1)
  box(g, cx, cy, cz, sx, sy, sz, face)
  const t = 0.06
  const hx = sx / 2
  const hz = sz / 2
  // 4 vertical corner battens
  for (const dx of [-1, 1]) {
    for (const dz of [-1, 1]) {
      box(g, cx + dx * (hx - t / 2), cy, cz + dz * (hz - t / 2), t, sy + 0.01, t, batten)
    }
  }
  // horizontal mid band on the four faces
  box(g, cx, cy, cz + hz, sx + 0.01, t, 0.02, batten)
  box(g, cx, cy, cz - hz, sx + 0.01, t, 0.02, batten)
  box(g, cx + hx, cy, cz, 0.02, t, sz + 0.01, batten)
  box(g, cx - hx, cy, cz, 0.02, t, sz + 0.01, batten)
}

/** A spoked wheel (plane in y-z, rolls along z) centered at (cx,cy,cz). */
function addWheel(g: THREE.Object3D, cx: number, cy: number, cz: number, r: number): void {
  const ironM = tex('iron-forge', 8, 1)
  const woodM = tex('wood-dark', 1, 1)
  const rim = cyl(g, cx, cy, cz, r, r, 0.08, 18, ironM)
  rim.rotation.z = Math.PI / 2
  const inner = cyl(g, cx, cy, cz, r - 0.05, r - 0.05, 0.06, 18, woodM)
  inner.rotation.z = Math.PI / 2
  const hub = cyl(g, cx, cy, cz, 0.09, 0.09, 0.14, 10, woodM)
  hub.rotation.z = Math.PI / 2
  for (let k = 0; k < 6; k++) {
    const sp = box(g, cx, cy, cz, 0.05, r * 1.85, 0.05, woodM)
    sp.rotation.x = (k * Math.PI) / 6
  }
}

// ─────────────────────────────────────────────────────────────────────────
// props
// ─────────────────────────────────────────────────────────────────────────

const barrel: G2Prop = {
  id: 'barrel', name: 'Barrel', usage: 'A wooden barrel.', kind: 'decor', category: 'storage', footprint: 0.45,
  build: () => { const g = grp(); addBarrel(g, 0, 0, 1); return g }
}

const barrelStack: G2Prop = {
  id: 'barrelStack', name: 'Stacked Barrels', usage: 'A stack of barrels.', kind: 'decor', category: 'storage', footprint: 0.7,
  build: () => {
    const g = grp()
    // two on the ground, snug against each other
    addBarrel(g, -0.34, 0.02, 1)
    addBarrel(g, 0.34, -0.02, 1)
    // one resting on top, in the cradle between them
    const top = grp()
    addBarrel(top, 0, 0, 1)
    top.position.y = 0.9
    top.rotation.z = Math.PI / 2 // lie on its side
    g.add(top)
    return g
  }
}

const crate: G2Prop = {
  id: 'crate', name: 'Crate', usage: 'A wooden shipping crate.', kind: 'decor', category: 'storage', footprint: 0.5,
  build: () => { const g = grp(); addCrate(g, 0, 0.4, 0, 0.8, 0.8, 0.8, 'crate-a'); return g }
}

const cratePile: G2Prop = {
  id: 'cratePile', name: 'Crate Pile', usage: 'A pile of crates.', kind: 'decor', category: 'storage', footprint: 0.9,
  build: () => {
    const g = grp()
    addCrate(g, -0.42, 0.45, 0.1, 0.9, 0.9, 0.9, 'crate-a')
    addCrate(g, 0.45, 0.3, -0.15, 0.6, 0.6, 0.6, 'crate-b')
    addCrate(g, 0.4, 0.35, 0.5, 0.5, 0.5, 0.5, 'crate-a')
    const topC = grp()
    addCrate(topC, 0, 0.35, 0, 0.7, 0.7, 0.7, 'crate-b')
    topC.position.set(-0.42, 0.9, 0.1)
    topC.rotation.y = 0.35
    g.add(topC)
    return g
  }
}

const sack: G2Prop = {
  id: 'sack', name: 'Grain Sack', usage: 'A sack of grain.', kind: 'decor', category: 'storage', footprint: 0.4,
  build: () => {
    const g = grp()
    const bm = tex('sack-burlap', 2, 2)
    const b1 = sphere(g, 0, 0.3, 0, 0.34, bm); b1.scale.set(1, 0.95, 1)
    const b2 = sphere(g, 0.02, 0.58, 0.01, 0.28, bm); b2.scale.set(1, 0.9, 1)
    const b3 = sphere(g, -0.02, 0.78, 0, 0.2, bm)
    void b3
    // tied neck
    cyl(g, 0, 0.9, 0, 0.09, 0.15, 0.14, 12, bm)
    cyl(g, 0, 0.87, 0, 0.11, 0.11, 0.045, 12, tex('wood-dark', 1, 1)) // rope tie
    // gathered top gather
    const gath = sphere(g, 0, 1.0, 0, 0.11, bm); gath.scale.set(1, 0.7, 1)
    void gath
    return g
  }
}

const basket: G2Prop = {
  id: 'basket', name: 'Basket', usage: 'A woven basket.', kind: 'decor', category: 'storage', footprint: 0.4,
  build: () => {
    const g = grp()
    const wick = tex('basket-wicker', 4, 2)
    // slightly tapered body (wider at the rim)
    cyl(g, 0, 0.28, 0, 0.36, 0.27, 0.56, 20, wick)
    // rim band
    cyl(g, 0, 0.57, 0, 0.38, 0.38, 0.06, 20, tex('wood-dark', 1, 1))
    // fruit + a cloth peeking over the rim
    const clothM = tex('cloth-red', 1, 1)
    const drape = plane(g, 0.24, 0.55, 0.16, 0.3, 0.24, clothM)
    drape.rotation.x = 0.5
    sphere(g, -0.12, 0.62, 0.06, 0.09, flat(0xc0342a))
    sphere(g, 0.05, 0.64, -0.08, 0.09, flat(0xcc4a20))
    sphere(g, 0.14, 0.61, 0.1, 0.08, flat(0x7fae3a))
    return g
  }
}

const drawWell: G2Prop = {
  id: 'drawWell', name: 'Draw Well', usage: 'Draw water from the well.', kind: 'mob', category: 'outdoor', footprint: 1.0,
  build: () => {
    const g = grp()
    const stone = tex('wall-stone', 5, 2)
    const woodP = tex('wood-dark', 1, 4)
    // round stone ring (drum) + cap lip
    cyl(g, 0, 0.42, 0, 0.72, 0.78, 0.84, 22, stone)
    cyl(g, 0, 0.85, 0, 0.75, 0.75, 0.08, 22, tex('wall-stone', 5, 1))
    // dark water opening
    cyl(g, 0, 0.82, 0, 0.56, 0.56, 0.02, 22, flat(0x0b1518))
    cyl(g, 0, 0.86, 0, 0.58, 0.58, 0.02, 22, flat(0x1c3a44)) // water hint
    // two posts
    box(g, -0.6, 1.35, 0, 0.12, 1.8, 0.12, woodP)
    box(g, 0.6, 1.35, 0, 0.12, 1.8, 0.12, woodP)
    // gable roof (two shingled panels)
    const shingle = tex('roof-shingle', 3, 2)
    const rl = box(g, 0, 2.15, -0.26, 1.5, 0.06, 0.62, shingle); rl.rotation.x = -0.55
    const rr = box(g, 0, 2.15, 0.26, 1.5, 0.06, 0.62, shingle); rr.rotation.x = 0.55
    box(g, 0, 2.42, 0, 1.55, 0.07, 0.08, tex('wood-dark', 4, 1)) // ridge beam
    // winch crossbar + crank
    const bar = cyl(g, 0, 1.55, 0, 0.06, 0.06, 1.15, 12, tex('wood-plank', 4, 1)); bar.rotation.z = Math.PI / 2
    box(g, 0.62, 1.4, 0, 0.05, 0.32, 0.05, woodP) // crank handle
    // rope + hanging bucket
    box(g, 0.18, 1.15, 0, 0.02, 0.9, 0.02, tex('wood-dark', 1, 4))
    cyl(g, 0.18, 0.62, 0, 0.14, 0.12, 0.24, 14, tex('wood-plank', 6, 1))
    cyl(g, 0.18, 0.55, 0, 0.13, 0.13, 0.04, 14, tex('iron-forge', 5, 1)) // bucket hoop
    return g
  }
}

const gravestone: G2Prop = {
  id: 'gravestone', name: 'Gravestone', usage: 'A weathered grave marker.', kind: 'decor', category: 'outdoor', footprint: 0.6,
  build: () => {
    const g = grp()
    const graveM = tex('stone-grave', 2, 3)
    // buried mound in front
    const mound = sphere(g, 0, 0.06, 0.34, 0.52, tex('cobble', 3, 3)); mound.scale.set(1.1, 0.3, 0.7)
    // base slab
    box(g, 0, 0.11, 0, 0.72, 0.22, 0.42, tex('stone-grave', 2, 1))
    // tilted headstone (rounded top)
    const stele = grp()
    box(stele, 0, 0.62, 0, 0.5, 0.9, 0.14, graveM)
    const arch = cyl(stele, 0, 1.06, 0, 0.25, 0.25, 0.14, 18, graveM); arch.rotation.x = Math.PI / 2
    stele.rotation.z = 0.07 // weathered lean
    stele.position.y = 0.2
    g.add(stele)
    return g
  }
}

const fieldGrave: G2Prop = {
  id: 'fieldGrave', name: 'Field Grave', usage: 'A simple wooden grave.', kind: 'decor', category: 'outdoor', footprint: 0.5,
  build: () => {
    const g = grp()
    // low earth mound
    const mound = sphere(g, 0, 0.05, 0, 0.55, tex('cobble', 3, 3)); mound.scale.set(1.2, 0.32, 0.85)
    // wooden cross, planted at the head, leaning a touch
    const cross = grp()
    const woodM = tex('wood-dark', 1, 4)
    box(cross, 0, 0.55, 0, 0.1, 1.1, 0.1, woodM) // upright
    box(cross, 0, 0.78, 0, 0.5, 0.1, 0.09, woodM) // arms
    cross.position.set(0, 0, -0.3)
    cross.rotation.z = 0.05
    g.add(cross)
    return g
  }
}

const knightStatue: G2Prop = {
  id: 'knightStatue', name: 'Knight Statue', usage: 'A stone statue of a knight.', kind: 'decor', category: 'outdoor', footprint: 0.7,
  build: () => {
    const g = grp()
    const marble = tex('stone-statue', 1, 2)
    const plinthM = tex('stone-statue', 2, 1)
    // plinth
    box(g, 0, 0.22, 0, 1.0, 0.44, 1.0, plinthM)
    box(g, 0, 0.48, 0, 0.82, 0.1, 0.82, marble)
    // legs
    box(g, -0.16, 0.9, 0, 0.2, 0.78, 0.26, marble)
    box(g, 0.16, 0.9, 0, 0.2, 0.78, 0.26, marble)
    // torso + shoulders
    box(g, 0, 1.52, 0, 0.5, 0.72, 0.32, marble)
    box(g, 0, 1.86, 0, 0.68, 0.16, 0.36, marble)
    // head + helm crest
    box(g, 0, 2.1, 0, 0.24, 0.28, 0.26, marble)
    cone(g, 0, 2.36, 0, 0.13, 0.2, 8, marble)
    // right arm + left arm (clasping the sword grip in front)
    box(g, 0.28, 1.5, 0.18, 0.15, 0.62, 0.15, marble)
    box(g, -0.28, 1.5, 0.18, 0.15, 0.62, 0.15, marble)
    // sword held point-DOWN in front
    box(g, 0, 0.95, 0.42, 0.09, 1.25, 0.04, marble) // blade
    cone(g, 0, 0.28, 0.42, 0.07, 0.2, 4, marble)    // point (down)
    box(g, 0, 1.62, 0.42, 0.34, 0.08, 0.07, marble) // crossguard
    box(g, 0, 1.76, 0.42, 0.07, 0.2, 0.07, marble)  // grip
    sphere(g, 0, 1.9, 0.42, 0.06, marble)           // pommel
    // shield on the left
    const shield = box(g, -0.46, 1.5, 0.12, 0.06, 0.56, 0.42, marble)
    shield.rotation.y = 0.25
    box(g, -0.48, 1.5, 0.14, 0.03, 0.4, 0.08, flat(0x8a8f96)) // heraldic band accent
    return g
  }
}

const handCart: G2Prop = {
  id: 'handCart', name: 'Hand Cart', usage: 'A two-wheeled hand cart.', kind: 'decor', category: 'outdoor', footprint: 1.0,
  build: () => {
    const g = grp()
    const wood = tex('wood-plank', 5, 1)
    // bed + rails (rolls along z, wheels on the x sides)
    box(g, 0, 0.52, 0, 0.9, 0.1, 0.62, wood)
    box(g, 0, 0.66, 0.3, 0.9, 0.24, 0.05, wood)
    box(g, 0, 0.66, -0.3, 0.9, 0.24, 0.05, wood)
    box(g, -0.44, 0.66, 0, 0.05, 0.24, 0.62, wood) // rear panel
    // wheels
    addWheel(g, -0.5, 0.36, 0, 0.36)
    addWheel(g, 0.5, 0.36, 0, 0.36)
    // two pull handles reaching forward (+z), angled up
    const hl = box(g, -0.22, 0.6, 0.62, 0.06, 0.06, 0.9, tex('wood-dark', 1, 3)); hl.rotation.x = 0.2
    const hr = box(g, 0.22, 0.6, 0.62, 0.06, 0.06, 0.9, tex('wood-dark', 1, 3)); hr.rotation.x = 0.2
    void hl; void hr
    // a sack riding in the bed
    const s = sphere(g, 0.05, 0.72, -0.05, 0.26, tex('sack-burlap', 2, 2)); s.scale.set(1, 0.85, 1)
    void s
    return g
  }
}

const plow: G2Prop = {
  id: 'plow', name: 'Plow', usage: "A farmer's plow.", kind: 'decor', category: 'outdoor', footprint: 0.8,
  build: () => {
    const g = grp()
    const wood = tex('furniture-wood', 3, 1)
    const iron = tex('iron-forge', 3, 1)
    // sole beam running fore-aft along z
    box(g, 0, 0.16, -0.15, 0.13, 0.13, 1.1, wood)
    // iron share blade at the front, biting down/forward
    const share = cone(g, 0, 0.13, 0.5, 0.2, 0.42, 4, iron); share.rotation.x = 2.0
    // mouldboard (curved iron plate) — a tilted box
    const mb = box(g, 0.12, 0.28, 0.28, 0.04, 0.36, 0.5, iron); mb.rotation.x = 0.4; mb.rotation.z = 0.4
    void mb
    // A-frame draft beam angling up toward the front
    const beam = box(g, 0, 0.62, 0.4, 0.08, 0.08, 1.3, wood); beam.rotation.x = 0.55
    void beam
    // two handles rising up and back
    const h1 = box(g, -0.18, 0.62, -0.5, 0.06, 1.05, 0.06, wood); h1.rotation.x = -0.32
    const h2 = box(g, 0.18, 0.62, -0.5, 0.06, 1.05, 0.06, wood); h2.rotation.x = -0.32
    box(g, 0, 1.02, -0.72, 0.42, 0.06, 0.06, wood) // handle crossbrace
    void h1; void h2
    return g
  }
}

const haystack: G2Prop = {
  id: 'haystack', name: 'Haystack', usage: 'A stack of hay.', kind: 'decor', category: 'outdoor', footprint: 1.0,
  build: () => {
    const g = grp()
    const hay = tex('straw-hay', 5, 3)
    // rounded dome base + tall cone body around a center pole
    const dome = sphere(g, 0, 0.45, 0, 0.9, hay, 16, 10); dome.scale.set(1, 0.6, 1)
    cone(g, 0, 0.95, 0, 0.92, 1.4, 18, hay)
    cone(g, 0, 1.5, 0, 0.35, 0.5, 14, hay) // shaggy top tuft
    cyl(g, 0, 1.78, 0, 0.025, 0.025, 0.35, 6, tex('wood-dark', 1, 1)) // pole tip
    return g
  }
}

const ladder: G2Prop = {
  id: 'ladder', name: 'Ladder', usage: 'Walk into it and hold forward to climb.', kind: 'mob', category: 'outdoor', footprint: 0.7,
  build: () => {
    const g = grp()
    const lad = grp()
    const rail = tex('wood-plank', 1, 8)
    const rung = tex('wood-dark', 1, 1)
    box(lad, -0.3, 1.2, 0, 0.08, 2.4, 0.08, rail)
    box(lad, 0.3, 1.2, 0, 0.08, 2.4, 0.08, rail)
    for (let i = 0; i < 8; i++) {
      box(lad, 0, 0.28 + i * 0.3, 0, 0.66, 0.05, 0.06, rung)
    }
    lad.rotation.x = -0.12 // leaning slightly back
    g.add(lad)
    return g
  }
}

const guildBanner: G2Prop = {
  id: 'guildBanner', name: 'Guild Banner', usage: 'A hanging guild banner.', kind: 'decor', category: 'decor', footprint: 0.6,
  build: () => {
    const g = grp()
    const poleM = tex('wood-dark', 1, 10)
    const cloth = texD('cloth-red', 1, 2) // double-sided so the banner isn't see-through from behind
    const gold = flat(0xcaa23a)
    // tall pole + finial
    cyl(g, 0, 1.4, 0, 0.055, 0.07, 2.8, 12, poleM)
    sphere(g, 0, 2.86, 0, 0.09, gold)
    // crossbar the banner hangs from (along x, forward of the pole)
    const bar = cyl(g, 0, 2.58, 0.42, 0.04, 0.04, 0.95, 10, poleM); bar.rotation.z = Math.PI / 2
    // long red cloth banner
    plane(g, 0, 1.66, 0.42, 0.82, 1.82, cloth)
    // gold trim top + bottom + a tail chevron
    box(g, 0, 2.56, 0.42, 0.84, 0.05, 0.02, gold)
    box(g, 0, 0.78, 0.42, 0.84, 0.05, 0.02, gold)
    const tip = box(g, 0, 0.6, 0.42, 0.42, 0.42, 0.015, cloth); tip.rotation.z = Math.PI / 4
    void tip
    // small gold emblem
    plane(g, 0, 1.7, 0.44, 0.28, 0.28, gold)
    return g
  }
}

/** A hanging shop sign: a clean iron wall-bracket (arm + diagonal brace + finial)
 *  and a swinging oak board bearing a painted plaque emblem on both faces. The
 *  board hangs out on +z (over the street); place against a shop's front wall. */
const buildHangingSign = (emblemTex: string): THREE.Group => {
  const g = grp()
  const iron = tex('iron-forge', 3, 1)
  const oak = tex('wood-dark', 1, 1)
  const gold = flat(0xcaa23a)
  const aY = 2.7, out = 0.92 // arm height + how far the board hangs from the wall
  box(g, 0, aY, -0.02, 0.18, 0.66, 0.06, iron) // wall mount plate
  box(g, 0, aY + 0.3, out / 2, 0.06, 0.06, out, iron) // horizontal arm over the street
  const brace = cyl(g, 0, aY + 0.02, out * 0.46, 0.035, 0.035, 1.0, 8, iron) // diagonal support brace
  brace.rotation.x = -Math.atan2(0.6, out - 0.1)
  sphere(g, 0, aY + 0.34, out, 0.055, gold) // finial cap at the arm end
  for (const dz of [-0.34, 0.34]) box(g, 0, aY + 0.12, out + dz, 0.03, 0.36, 0.03, iron) // hanger links
  box(g, 0, aY - 0.3, out, 1.04, 0.74, 0.08, flat(0x241a0e)) // dark board frame
  box(g, 0, aY - 0.3, out, 0.9, 0.6, 0.09, oak) // recessed oak face
  const em = texD(emblemTex, 1, 1)
  plane(g, 0, aY - 0.3, out + 0.05, 0.82, 0.54, em) // emblem (front)
  plane(g, 0, aY - 0.3, out - 0.05, 0.82, 0.54, em, Math.PI) // emblem (back)
  return g
}

const marketStall: G2Prop = {
  id: 'marketStall', name: 'Market Stall', usage: 'A market stall with a striped awning + wares.',
  kind: 'decor', category: 'outdoor', footprint: 1.4,
  build: () => {
    const g = grp()
    const post = tex('wood-dark', 1, 2)
    box(g, 0, 0.5, 0, 2.6, 1.0, 1.4, tex('crate-a', 1, 1)) // counter
    box(g, 0, 1.04, 0, 2.7, 0.08, 1.5, flat(0x8a6a3c)) // counter top
    for (const [px, pz] of [[-1.2, -0.55], [1.2, -0.55], [-1.2, 0.55], [1.2, 0.55]] as const) box(g, px, 1.35, pz, 0.13, 2.7, 0.13, post) // corner posts
    const awnMat = texD('awning', 3, 2) // striped canvas awning (double-sided)
    const awn = cone(g, 0, 2.72, 0, 1.75, 0.72, 4, awnMat); awn.rotation.y = Math.PI / 4; awn.scale.set(1.16, 1, 0.78)
    box(g, 0, 2.34, 0.95, 2.9, 0.22, 0.04, awnMat); box(g, 0, 2.34, -0.95, 2.9, 0.22, 0.04, awnMat) // front/back valance
    // wares so it reads as a stall: a wicker basket of produce, a crate, pots
    cyl(g, -0.85, 1.28, 0, 0.28, 0.22, 0.34, 10, tex('basket-wicker', 1, 1))
    for (const [ox, oz, c] of [[-0.85, 0, 0xb0402c], [-0.72, 0.14, 0xc86a2a], [-0.98, -0.12, 0x8a9a3a]] as const) sphere(g, ox, 1.5, oz, 0.1, flat(c), 8, 6)
    box(g, 0.7, 1.32, 0, 0.6, 0.56, 0.6, tex('crate-b', 1, 1))
    for (const [ox, oz] of [[0.15, 0.3], [0.35, -0.2]] as const) cyl(g, ox, 1.23, oz, 0.11, 0.14, 0.3, 8, tex('ceramic-jug', 1, 1))
    return g
  }
}

const SHOP_EMBLEMS: Array<[string, string]> = [
  ['Trader', 'sign-trader'], ['Tavern', 'sign-tavern'], ['Smithy', 'sign-smithy'],
  ['Armoury', 'sign-armoury'], ['Alchemist', 'sign-alchemist'], ['Fine Goods', 'sign-finegoods']
]
const shopSigns: G2Prop[] = SHOP_EMBLEMS.map(([label, texName]) => ({
  id: `shopSign-${texName.slice(5)}`, name: `${label} Sign`, usage: 'A hanging carved shop sign.',
  kind: 'decor', category: 'decor', footprint: 0.5, build: () => buildHangingSign(texName)
}))

export const OUTDOOR_PROPS: G2Prop[] = [
  barrel, barrelStack, crate, cratePile, sack, basket, drawWell, gravestone,
  fieldGrave, knightStatue, handCart, plow, haystack, ladder, guildBanner, marketStall, ...shopSigns
]
