import * as THREE from 'three'
import { type G2Prop, flat, tex, cut, grp, box, cyl, cone, sphere, plane } from './kit'

/**
 * Gothic-2-inspired NATURE prop library — trees, bushes, marsh growth, fungi
 * and forest-floor scenery. Each builder returns a THREE.Group whose local
 * origin sits on the ground (y = 0 is the floor, +y up, "front" faces +z,
 * centered on x).
 *
 * Reinterpreted from memory of G2's woodland flora — never the original
 * assets. Trunks/branches are solid bark cylinders; canopies are several
 * overlapping leafy spheres/cones (never a single flat green blob), with a
 * couple of crossed alpha-cutout sprites layered on for silhouette detail.
 * flat() is used only for tiny accents (flowers, berries, mushroom flesh).
 *
 * Tree footprints are sized to the TRUNK (the collider), not the canopy.
 */

// ─────────────────────────────────────────────────────────────────────────
// shared sub-builders
// ─────────────────────────────────────────────────────────────────────────

/** A leafy blob material (green foliage). */
const leaf = (rx = 2, ry = 2): THREE.Material => tex('leafy', rx, ry)
/** Bark trunk material. */
const bark = (rx = 1, ry = 4): THREE.Material => tex('tree-bark', rx, ry)

/** A rounded leafy canopy clump centred at (cx,cy,cz). */
function addLeafClump(g: THREE.Object3D, cx: number, cy: number, cz: number, r: number, m?: THREE.Material): void {
  const s = sphere(g, cx, cy, cz, r, m ?? leaf(2, 2), 12, 9)
  s.scale.set(1, 0.9, 1) // slightly squashed = leafier read
}

/** Two crossed alpha-cutout billboard planes (a sprite bush/tree). */
function addCrossedSprite(g: THREE.Object3D, cx: number, cy: number, cz: number, w: number, h: number, sprite: string): void {
  plane(g, cx, cy + h / 2, cz, w, h, cut(sprite), 0)
  plane(g, cx, cy + h / 2, cz, w, h, cut(sprite), Math.PI / 2)
}

/** A single upright bark trunk from the floor; returns its top y. */
function addTrunk(g: THREE.Object3D, cx: number, cz: number, rBot: number, rTop: number, h: number): number {
  cyl(g, cx, h / 2, cz, rTop, rBot, h, 10, bark(1, Math.max(2, Math.round(h))))
  return h
}

/** A little 3D mushroom (stem + domed cap) at (cx,cz). */
function addMushroom(g: THREE.Object3D, cx: number, cz: number, s: number, capColor: number, stemColor = 0xe8e0cf): void {
  const stemH = 0.16 * s
  cyl(g, cx, stemH / 2, cz, 0.03 * s, 0.045 * s, stemH, 8, flat(stemColor))
  const cap = sphere(g, cx, stemH, cz, 0.11 * s, flat(capColor), 10, 6)
  cap.scale.set(1, 0.6, 1)
}

// ─────────────────────────────────────────────────────────────────────────
// props
// ─────────────────────────────────────────────────────────────────────────

const youngPine: G2Prop = {
  id: 'youngPine', name: 'Young Pine', usage: 'A small pine sapling tree.', kind: 'decor', category: 'nature', footprint: 0.3,
  build: () => {
    const g = grp()
    addTrunk(g, 0, 0, 0.12, 0.08, 1.0)
    const nm = leaf(1, 2)
    cone(g, 0, 1.15, 0, 0.62, 0.95, 10, nm)
    cone(g, 0, 1.7, 0, 0.45, 0.8, 10, nm)
    cone(g, 0, 2.2, 0, 0.28, 0.65, 10, nm)
    addCrossedSprite(g, 0, 0.2, 0, 1.3, 2.4, 'pine')
    return g
  }
}

const tallPine: G2Prop = {
  id: 'tallPine', name: 'Tall Pine', usage: 'A towering pine tree.', kind: 'decor', category: 'nature', footprint: 0.4,
  build: () => {
    const g = grp()
    addTrunk(g, 0, 0, 0.24, 0.12, 2.4)
    const nm = leaf(1, 2)
    cone(g, 0, 2.3, 0, 1.05, 1.5, 12, nm)
    cone(g, 0, 3.2, 0, 0.82, 1.35, 12, nm)
    cone(g, 0, 4.0, 0, 0.55, 1.15, 12, nm)
    cone(g, 0, 4.7, 0, 0.3, 0.85, 12, nm)
    addCrossedSprite(g, 0, 0.4, 0, 2.1, 4.6, 'pine')
    return g
  }
}

const broadOak: G2Prop = {
  id: 'broadOak', name: 'Broad Oak', usage: 'A wide, ancient oak tree.', kind: 'decor', category: 'nature', footprint: 0.5,
  build: () => {
    const g = grp()
    const h = addTrunk(g, 0, 0, 0.34, 0.24, 2.3)
    // a couple of forking boughs
    const b1 = cyl(g, -0.25, h - 0.2, 0, 0.09, 0.14, 0.9, 8, bark(1, 2)); b1.rotation.z = 0.7
    const b2 = cyl(g, 0.28, h - 0.1, 0.1, 0.08, 0.13, 0.8, 8, bark(1, 2)); b2.rotation.z = -0.8
    void b1; void b2
    // 4 overlapping leafy canopy spheres = broad crown
    const cm = leaf(2, 2)
    addLeafClump(g, 0, h + 0.5, 0, 1.15, cm)
    addLeafClump(g, -0.95, h + 0.25, 0.1, 0.85, cm)
    addLeafClump(g, 0.95, h + 0.35, -0.15, 0.9, cm)
    addLeafClump(g, 0.1, h + 1.1, 0.2, 0.8, cm)
    addCrossedSprite(g, 0, h - 0.4, 0, 2.6, 2.6, 'tree-oak')
    return g
  }
}

const birch: G2Prop = {
  id: 'birch', name: 'Birch Tree', usage: 'A slim, pale-barked birch.', kind: 'decor', category: 'nature', footprint: 0.3,
  build: () => {
    const g = grp()
    // pale slender trunk (bark tinted lighter via a thin overlay-free basic)
    const trunkM = tex('tree-bark', 1, 6)
    cyl(g, 0, 1.6, 0, 0.09, 0.13, 3.2, 10, trunkM)
    // a few dark birch scars
    box(g, 0.09, 1.1, 0, 0.02, 0.06, 0.04, flat(0x2b2b28))
    box(g, -0.09, 2.0, 0.02, 0.02, 0.05, 0.04, flat(0x2b2b28))
    // light, airy canopy up top
    const cm = leaf(2, 2)
    addLeafClump(g, 0, 3.4, 0, 0.7, cm)
    addLeafClump(g, -0.4, 3.1, 0.1, 0.55, cm)
    addLeafClump(g, 0.35, 3.6, -0.1, 0.5, cm)
    return g
  }
}

const gnarledTree: G2Prop = {
  id: 'gnarledTree', name: 'Gnarled Old Tree', usage: 'A twisted, weathered old tree.', kind: 'decor', category: 'nature', footprint: 0.5,
  build: () => {
    const g = grp()
    // leaning, twisting trunk built from stacked tilted segments
    const seg1 = cyl(g, 0, 0.7, 0, 0.28, 0.4, 1.4, 9, bark(1, 3)); seg1.rotation.z = 0.12
    const seg2 = cyl(g, 0.2, 1.9, 0.05, 0.2, 0.28, 1.3, 9, bark(1, 3)); seg2.rotation.z = -0.25
    void seg1; void seg2
    // gnarled branches
    const b1 = cyl(g, -0.35, 2.3, 0, 0.06, 0.12, 1.0, 7, bark(1, 2)); b1.rotation.z = 0.9
    const b2 = cyl(g, 0.55, 2.6, 0.1, 0.05, 0.11, 0.9, 7, bark(1, 2)); b2.rotation.z = -1.0
    void b1; void b2
    const cm = leaf(2, 2)
    addLeafClump(g, 0.1, 3.1, 0, 1.0, cm)
    addLeafClump(g, -0.7, 2.9, 0.15, 0.7, cm)
    addLeafClump(g, 0.85, 3.2, -0.1, 0.65, cm)
    return g
  }
}

const deadTree: G2Prop = {
  id: 'deadTree', name: 'Dead Tree', usage: 'A bare, lifeless tree.', kind: 'decor', category: 'nature', footprint: 0.4,
  build: () => {
    const g = grp()
    const h = addTrunk(g, 0, 0, 0.26, 0.1, 3.0)
    // bare clawing branches, no leaves
    const bm = bark(1, 2)
    const spec: [number, number, number, number, number][] = [
      [-0.2, h - 0.5, 0, 0.8, 0.8],
      [0.2, h - 0.1, 0.05, 0.9, -0.9],
      [0.1, h - 1.1, -0.1, 0.7, 0.5],
      [-0.15, h - 1.5, 0.1, 0.7, -0.6]
    ]
    for (const [x, y, z, len, rot] of spec) {
      const b = cyl(g, x, y, z, 0.03, 0.08, len, 6, bm)
      b.rotation.z = rot
      // a forking twig
      const t = cyl(g, x + Math.sin(rot) * len * 0.4, y + Math.cos(rot) * len * 0.35, z, 0.015, 0.04, len * 0.5, 5, bm)
      t.rotation.z = rot * 0.4
      void t
    }
    return g
  }
}

const fallenLog: G2Prop = {
  id: 'fallenLog', name: 'Fallen Log', usage: 'A toppled, rotting log.', kind: 'decor', category: 'nature', footprint: 0.7,
  build: () => {
    const g = grp()
    // trunk lying along z
    const log = cyl(g, 0, 0.28, 0, 0.28, 0.32, 2.4, 12, bark(1, 4))
    log.rotation.x = Math.PI / 2
    log.rotation.z = 0.04
    // exposed pale end-grain faces
    cyl(g, 0, 0.28, 1.2, 0.28, 0.28, 0.04, 12, flat(0xb79d74)).rotation.x = Math.PI / 2
    cyl(g, 0, 0.28, -1.2, 0.32, 0.32, 0.04, 12, flat(0xa8905f)).rotation.x = Math.PI / 2
    // moss patch + a couple of mushrooms sprouting on it
    const moss = sphere(g, 0.1, 0.5, 0.3, 0.22, leaf(1, 1), 8, 6); moss.scale.set(1.4, 0.4, 1.2)
    addMushroom(g, -0.05, -0.5, 0.7, 0x9c5a2c)
    addMushroom(g, 0.12, 0.6, 0.6, 0x9c5a2c)
    return g
  }
}

const treeStump: G2Prop = {
  id: 'treeStump', name: 'Tree Stump', usage: 'The stump of a felled tree.', kind: 'decor', category: 'nature', footprint: 0.4,
  build: () => {
    const g = grp()
    cyl(g, 0, 0.24, 0, 0.34, 0.4, 0.48, 12, bark(1, 1))
    // sawn top: pale concentric end-grain
    cyl(g, 0, 0.485, 0, 0.33, 0.33, 0.02, 14, flat(0xc2a878))
    cyl(g, 0, 0.49, 0, 0.14, 0.14, 0.015, 12, flat(0xa88a5c)) // heartwood rings
    // exposed roots flaring at the base
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2
      const r = cyl(g, Math.cos(a) * 0.33, 0.08, Math.sin(a) * 0.33, 0.04, 0.1, 0.35, 6, bark(1, 1))
      r.rotation.z = Math.cos(a) * 1.1
      r.rotation.x = -Math.sin(a) * 1.1
    }
    return g
  }
}

const treeRoots: G2Prop = {
  id: 'treeRoots', name: 'Exposed Roots', usage: 'Big roots clawing from the earth.', kind: 'decor', category: 'nature', footprint: 0.6,
  build: () => {
    const g = grp()
    const bm = bark(1, 2)
    // low knotted crown
    const crown = sphere(g, 0, 0.28, 0, 0.4, bm, 10, 7); crown.scale.set(1.2, 0.6, 1.2)
    void crown
    // thick roots splaying out and arching down into the ground
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2
      const dx = Math.cos(a)
      const dz = Math.sin(a)
      const root = cyl(g, dx * 0.55, 0.2, dz * 0.55, 0.05, 0.16, 1.0, 7, bm)
      root.rotation.z = dx * 1.15
      root.rotation.x = -dz * 1.15
    }
    return g
  }
}

const smallBush: G2Prop = {
  id: 'smallBush', name: 'Small Bush', usage: 'A small round shrub.', kind: 'decor', category: 'nature', footprint: 0.4,
  build: () => {
    const g = grp()
    const cm = leaf(2, 2)
    addLeafClump(g, 0, 0.36, 0, 0.42, cm)
    addLeafClump(g, -0.28, 0.28, 0.05, 0.3, cm)
    addLeafClump(g, 0.26, 0.3, -0.05, 0.32, cm)
    addCrossedSprite(g, 0, 0, 0, 0.9, 0.8, 'bush')
    return g
  }
}

const largeBush: G2Prop = {
  id: 'largeBush', name: 'Large Bush', usage: 'A big, dense shrub.', kind: 'decor', category: 'nature', footprint: 0.6,
  build: () => {
    const g = grp()
    const cm = leaf(2, 2)
    addLeafClump(g, 0, 0.6, 0, 0.7, cm)
    addLeafClump(g, -0.55, 0.45, 0.1, 0.5, cm)
    addLeafClump(g, 0.55, 0.5, -0.1, 0.52, cm)
    addLeafClump(g, 0.05, 0.95, 0.15, 0.48, cm)
    addLeafClump(g, -0.15, 0.4, -0.4, 0.4, cm)
    addCrossedSprite(g, 0.2, 0, 0.2, 1.2, 1.1, 'bush')
    return g
  }
}

const floweringBush: G2Prop = {
  id: 'floweringBush', name: 'Flowering Bush', usage: 'A shrub speckled with blossoms.', kind: 'decor', category: 'nature', footprint: 0.5,
  build: () => {
    const g = grp()
    const cm = leaf(2, 2)
    addLeafClump(g, 0, 0.5, 0, 0.55, cm)
    addLeafClump(g, -0.4, 0.4, 0.08, 0.4, cm)
    addLeafClump(g, 0.4, 0.42, -0.08, 0.42, cm)
    // scattered little flower dots
    const petals = [0xf2e6a8, 0xe6a0c8, 0xf2e6a8, 0xd98fbf, 0xf5f0c0, 0xe6a0c8]
    for (let k = 0; k < petals.length; k++) {
      const a = (k / petals.length) * Math.PI * 2 + 0.4
      const rr = 0.5 + (k % 2) * 0.06
      sphere(g, Math.cos(a) * rr, 0.55 + Math.sin(a * 1.7) * 0.2, Math.sin(a) * rr * 0.8, 0.06, flat(petals[k]!), 6, 5)
    }
    return g
  }
}

const reedClump: G2Prop = {
  id: 'reedClump', name: 'Reed Clump', usage: 'Tall, thin marsh reeds.', kind: 'decor', category: 'nature', footprint: 0.4,
  build: () => {
    const g = grp()
    const bm = leaf(1, 3)
    // many tall thin blades fanning out
    for (let k = 0; k < 14; k++) {
      const a = Math.random() * Math.PI * 2
      const rr = Math.random() * 0.3
      const h = 1.1 + Math.random() * 0.8
      const blade = box(g, Math.cos(a) * rr, h / 2, Math.sin(a) * rr, 0.03, h, 0.03, bm)
      blade.rotation.z = (Math.cos(a)) * 0.22
      blade.rotation.x = (-Math.sin(a)) * 0.22
    }
    return g
  }
}

const cattail: G2Prop = {
  id: 'cattail', name: 'Cattail Reeds', usage: 'Marsh reeds with brown seed heads.', kind: 'decor', category: 'nature', footprint: 0.4,
  build: () => {
    const g = grp()
    const bladeM = leaf(1, 3)
    const stalks: [number, number, number][] = [
      [0, 0, 1.7], [-0.18, 0.1, 1.5], [0.2, -0.08, 1.85], [0.05, 0.22, 1.4]
    ]
    for (const [x, z, h] of stalks) {
      // slim green stalk
      cyl(g, x, h / 2, z, 0.02, 0.03, h, 6, bladeM)
      // brown sausage seed head near the top
      const head = cyl(g, x, h - 0.28, z, 0.055, 0.055, 0.42, 8, flat(0x6b4a2a))
      cyl(g, x, h + 0.02, z, 0.012, 0.02, 0.2, 5, bladeM) // thin tip above head
      void head
    }
    // a few basal blades
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2
      const blade = box(g, Math.cos(a) * 0.14, 0.55, Math.sin(a) * 0.14, 0.04, 1.1, 0.02, bladeM)
      blade.rotation.z = Math.cos(a) * 0.3
      blade.rotation.x = -Math.sin(a) * 0.3
    }
    return g
  }
}

const fern: G2Prop = {
  id: 'fern', name: 'Fern', usage: 'A spreading forest fern.', kind: 'decor', category: 'nature', footprint: 0.5,
  build: () => {
    const g = grp()
    const fm = leaf(2, 1)
    // fronds = long thin arching leaf planes radiating from the base
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2
      const frond = plane(g, Math.cos(a) * 0.28, 0.3, Math.sin(a) * 0.28, 0.22, 0.95, fm, a)
      frond.rotation.x = -Math.PI / 2 + 0.55 // lay outward, tips up
      // second angled layer for volume
      const f2 = plane(g, Math.cos(a) * 0.18, 0.42, Math.sin(a) * 0.18, 0.18, 0.7, fm, a + 0.3)
      f2.rotation.x = -Math.PI / 2 + 0.9
      void frond; void f2
    }
    return g
  }
}

const tallGrass: G2Prop = {
  id: 'tallGrass', name: 'Tall Grass Tuft', usage: 'A cluster of tall grass.', kind: 'decor', category: 'nature', footprint: 0.45,
  build: () => {
    const g = grp()
    // several crossed grass-tuft sprites at varied heights/positions
    const spots: [number, number, number][] = [
      [0, 0, 0.9], [-0.3, 0.1, 0.7], [0.28, -0.1, 0.8], [0.1, 0.28, 0.6], [-0.15, -0.25, 0.65]
    ]
    for (const [x, z, h] of spots) {
      addCrossedSprite(g, x, 0, z, h * 0.9, h, 'grass-tuft')
    }
    return g
  }
}

const brownMushrooms: G2Prop = {
  id: 'brownMushrooms', name: 'Brown Mushrooms', usage: 'A cluster of edible brown mushrooms.', kind: 'decor', category: 'nature', footprint: 0.35,
  build: () => {
    const g = grp()
    // sprite billboards for detail + a few 3D caps
    addCrossedSprite(g, -0.05, 0, 0.05, 0.5, 0.4, 'mushroom-brown')
    addMushroom(g, 0.14, 0.1, 1.1, 0x9c5a2c)
    addMushroom(g, -0.16, -0.1, 0.9, 0x8a4d24)
    addMushroom(g, 0.05, -0.18, 0.7, 0xa8683a)
    addMushroom(g, -0.02, 0.2, 0.8, 0x9c5a2c)
    return g
  }
}

const toadstoolRing: G2Prop = {
  id: 'toadstoolRing', name: 'Toadstool Ring', usage: 'A fairy ring of red toadstools.', kind: 'decor', category: 'nature', footprint: 0.6,
  build: () => {
    const g = grp()
    const n = 7
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2
      const x = Math.cos(a) * 0.5
      const z = Math.sin(a) * 0.5
      // red-cap 3D toadstool with white-spotted feel (flat accent)
      const stemH = 0.22
      cyl(g, x, stemH / 2, z, 0.035, 0.05, stemH, 8, flat(0xefe9d6))
      const cap = sphere(g, x, stemH, z, 0.14, flat(0xc0342a), 10, 6); cap.scale.set(1, 0.62, 1)
      // a couple of white spots
      sphere(g, x + 0.05, stemH + 0.05, z, 0.02, flat(0xf2ede0), 5, 4)
      sphere(g, x - 0.04, stemH + 0.06, z + 0.03, 0.018, flat(0xf2ede0), 5, 4)
    }
    return g
  }
}

const berryBush: G2Prop = {
  id: 'berryBush', name: 'Berry Bush', usage: 'A shrub laden with dark berries.', kind: 'decor', category: 'nature', footprint: 0.45,
  build: () => {
    const g = grp()
    const cm = leaf(2, 2)
    addLeafClump(g, 0, 0.5, 0, 0.55, cm)
    addLeafClump(g, -0.42, 0.4, 0.08, 0.4, cm)
    addLeafClump(g, 0.42, 0.42, -0.08, 0.42, cm)
    // dark berries clustered over the foliage
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2 + k * 0.3
      const rr = 0.45 + (k % 3) * 0.05
      const col = k % 4 === 0 ? 0x7a1f3a : 0x3a1f52 // some red, mostly purple-black
      sphere(g, Math.cos(a) * rr, 0.45 + Math.sin(a * 2.1) * 0.28, Math.sin(a) * rr * 0.85, 0.04, flat(col), 6, 5)
    }
    return g
  }
}

const mossDeadTree: G2Prop = {
  id: 'mossDeadTree', name: 'Hanging-Moss Tree', usage: 'A dead tree draped in hanging moss.', kind: 'decor', category: 'nature', footprint: 0.4,
  build: () => {
    const g = grp()
    const h = addTrunk(g, 0, 0, 0.24, 0.12, 2.8)
    const bm = bark(1, 2)
    // a few bare boughs
    const boughs: [number, number, number][] = [[-0.3, h - 0.4, 0.9], [0.35, h - 0.2, -0.9], [0.1, h - 1.0, 0.7]]
    for (const [x, y, rot] of boughs) {
      const b = cyl(g, x, y, 0, 0.04, 0.1, 1.0, 6, bm); b.rotation.z = rot
    }
    // draping moss curtains hung from the boughs (thin green planes)
    const mossM = leaf(1, 2)
    const drape = (x: number, y: number, z: number, w: number, hh: number, ry: number): void => {
      const p = plane(g, x, y, z, w, hh, mossM, ry)
      void p
    }
    drape(-0.7, h - 0.9, 0.4, 0.5, 1.0, 0.2)
    drape(0.75, h - 0.8, -0.3, 0.5, 1.1, -0.3)
    drape(0.15, h - 0.6, 0.7, 0.45, 0.9, 0.6)
    drape(-0.1, h + 0.1, -0.2, 0.6, 0.8, 1.2)
    return g
  }
}

const sapling: G2Prop = {
  id: 'sapling', name: 'Sapling', usage: 'A tiny young tree.', kind: 'decor', category: 'nature', footprint: 0.2,
  build: () => {
    const g = grp()
    cyl(g, 0, 0.35, 0, 0.03, 0.05, 0.7, 7, bark(1, 2))
    const cm = leaf(1, 1)
    addLeafClump(g, 0, 0.8, 0, 0.26, cm)
    addLeafClump(g, -0.14, 0.68, 0.06, 0.16, cm)
    addLeafClump(g, 0.13, 0.72, -0.05, 0.15, cm)
    // a couple of low leaf sprigs on the stem
    const l1 = plane(g, 0.06, 0.45, 0, 0.18, 0.14, cut('grass-tuft'), 0.3); l1.rotation.z = -0.6
    void l1
    return g
  }
}

const mossyBoulder: G2Prop = {
  id: 'mossyBoulder', name: 'Mossy Boulder', usage: 'A boulder overgrown with plants.', kind: 'decor', category: 'nature', footprint: 0.7,
  build: () => {
    const g = grp()
    const rockM = tex('moss-rock', 2, 2)
    // lumpy boulder = a big squashed sphere plus a couple of side lumps
    const main = sphere(g, 0, 0.5, 0, 0.7, rockM, 12, 9); main.scale.set(1.2, 0.85, 1.1)
    const lump1 = sphere(g, -0.55, 0.28, 0.2, 0.36, rockM, 10, 7); lump1.scale.set(1, 0.8, 1)
    const lump2 = sphere(g, 0.5, 0.24, -0.25, 0.32, rockM, 10, 7); lump2.scale.set(1, 0.8, 1)
    void lump1; void lump2
    // moss cap on top
    const moss = sphere(g, 0, 0.92, 0, 0.5, leaf(2, 2), 10, 7); moss.scale.set(1.1, 0.35, 1.0)
    void moss
    // plants sprouting around/atop it
    addCrossedSprite(g, 0.15, 0.9, 0.1, 0.5, 0.45, 'grass-tuft')
    addCrossedSprite(g, -0.7, 0, 0.35, 0.55, 0.6, 'grass-tuft')
    addMushroom(g, 0.6, -0.35, 0.9, 0x9c5a2c)
    addMushroom(g, -0.75, 0.5, 0.8, 0xc0342a)
    return g
  }
}

export const NATURE_PROPS: G2Prop[] = [
  youngPine, tallPine, broadOak, birch, gnarledTree, deadTree, fallenLog,
  treeStump, treeRoots, smallBush, largeBush, floweringBush, reedClump,
  cattail, fern, tallGrass, brownMushrooms, toadstoolRing, berryBush,
  mossDeadTree, sapling, mossyBoulder
]
