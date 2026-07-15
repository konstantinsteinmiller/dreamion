import * as THREE from 'three'
import { type G2Prop, flat, tex, grp, box, cyl, cone, sphere, plane } from './kit'

/**
 * Gothic-2-inspired STONE / MINING prop library — boulders, ore, carved
 * monoliths and quarry gear. Each builder returns a THREE.Group whose local
 * origin sits on the ground (y = 0 is the floor, +y up, "front" faces +z,
 * centered on x).
 *
 * Reinterpreted from memory of G2's stone sets — never the original assets.
 * Rocks are built from a few overlapping, irregularly-scaled spheres / low-poly
 * boxes textured with stone (never bare flat blocks); flat() is reserved for
 * tiny ore glints, rune paint and moss.
 */

// ─────────────────────────────────────────────────────────────────────────
// shared sub-builders
// ─────────────────────────────────────────────────────────────────────────

/**
 * A lumpy stone mass centered at (cx,cz) resting on the ground. `r` is the
 * nominal radius; the body is a squashed main lobe plus a few overlapping
 * bumps so the silhouette reads as an irregular rock rather than a ball.
 * Returns the base height reached (top of the mass) for stacking.
 */
function addRock(
  g: THREE.Object3D, cx: number, cz: number, r: number, m: THREE.Material,
  sx = 1.05, sy = 0.78, sz = 1.0
): number {
  const cy = r * sy * 0.72 // sink the base slightly into the ground
  const main = sphere(g, cx, cy, cz, r, m, 7, 6); main.scale.set(sx, sy, sz)
  const b1 = sphere(g, cx + r * 0.42, cy + r * 0.12, cz - r * 0.34, r * 0.6, m, 6, 5); b1.scale.set(1.0, 0.82, 1.1)
  const b2 = sphere(g, cx - r * 0.46, cy + r * 0.02, cz + r * 0.28, r * 0.55, m, 6, 5); b2.scale.set(1.1, 0.8, 0.9)
  const b3 = sphere(g, cx + r * 0.08, cy + r * 0.34, cz + r * 0.34, r * 0.5, m, 6, 5); b3.scale.set(0.95, 0.9, 0.95)
  const b4 = sphere(g, cx - r * 0.2, cy + r * 0.28, cz - r * 0.3, r * 0.44, m, 6, 5); b4.scale.set(1.0, 0.85, 1.0)
  void b1; void b2; void b3; void b4
  return cy + r * sy
}

/** Scatter a handful of small glinting ore nuggets over a rock at (cx,cy,cz). */
function addOreGlints(g: THREE.Object3D, cx: number, cy: number, cz: number, r: number, colors: number[]): void {
  const pts: [number, number, number, number][] = [
    [0.55, 0.35, 0.5, 0.09], [-0.5, 0.15, 0.55, 0.075], [0.15, 0.62, 0.35, 0.08],
    [-0.35, 0.5, -0.45, 0.07], [0.45, -0.05, -0.4, 0.085], [-0.1, 0.28, 0.7, 0.065]
  ]
  pts.forEach(([dx, dy, dz, rr], i) => {
    const c = colors[i % colors.length]!
    const nug = sphere(g, cx + dx * r, cy + dy * r, cz + dz * r, rr * r, flat(c), 6, 5)
    nug.scale.set(1, 0.8, 1)
  })
}

// ─────────────────────────────────────────────────────────────────────────
// boulders & loose rock
// ─────────────────────────────────────────────────────────────────────────

const smallBoulder: G2Prop = {
  id: 'smallBoulder', name: 'Small Boulder', usage: 'A small granite boulder.', kind: 'decor', category: 'nature', footprint: 0.45,
  build: () => { const g = grp(); addRock(g, 0, 0, 0.4, tex('granite-grey', 2, 2), 1.1, 0.72, 0.95); return g }
}

const mediumBoulder: G2Prop = {
  id: 'mediumBoulder', name: 'Boulder', usage: 'A weathered granite boulder.', kind: 'decor', category: 'nature', footprint: 0.75,
  build: () => { const g = grp(); addRock(g, 0, 0, 0.72, tex('granite-grey', 3, 3), 1.05, 0.8, 1.05); return g }
}

const largeBoulder: G2Prop = {
  id: 'largeBoulder', name: 'Great Boulder', usage: 'A massive lumpy granite boulder.', kind: 'decor', category: 'nature', footprint: 1.25,
  build: () => {
    const g = grp()
    const m = tex('granite-grey', 4, 4)
    addRock(g, 0, 0, 1.2, m, 1.1, 0.85, 1.0)
    // a lower shoulder lobe to broaden the base
    const sh = sphere(g, 0.7, 0.55, 0.4, 0.7, m, 7, 6); sh.scale.set(1.1, 0.7, 1.0)
    return g
  }
}

const rockCluster: G2Prop = {
  id: 'rockCluster', name: 'Rock Cluster', usage: 'A cluster of scattered rocks.', kind: 'decor', category: 'nature', footprint: 1.1,
  build: () => {
    const g = grp()
    const m = tex('granite-grey', 2, 2)
    addRock(g, -0.55, 0.3, 0.5, m, 1.0, 0.8, 1.05)
    addRock(g, 0.6, -0.35, 0.42, m, 1.1, 0.72, 0.95)
    addRock(g, 0.05, 0.7, 0.34, m, 0.95, 0.85, 1.0)
    // a couple of loose chips on the ground
    const chip1 = box(g, -0.1, 0.06, -0.55, 0.22, 0.12, 0.18, m); chip1.rotation.y = 0.5
    const chip2 = box(g, 0.85, 0.05, 0.3, 0.18, 0.1, 0.15, m); chip2.rotation.y = -0.6
    void chip1; void chip2
    return g
  }
}

const steppingStone: G2Prop = {
  id: 'steppingStone', name: 'Stepping Stone', usage: 'A flat stone to step on.', kind: 'decor', category: 'nature', footprint: 0.7,
  build: () => {
    const g = grp()
    const m = tex('granite-grey', 2, 2)
    // a low, flattened slab-rock with a couple of rounded edges
    const slab = sphere(g, 0, 0.13, 0, 0.62, m, 8, 6); slab.scale.set(1.15, 0.28, 0.95)
    const lip = sphere(g, 0.28, 0.11, 0.2, 0.34, m, 7, 5); lip.scale.set(1.0, 0.26, 1.0)
    void lip
    return g
  }
}

// ─────────────────────────────────────────────────────────────────────────
// ore
// ─────────────────────────────────────────────────────────────────────────

const oreChunk: G2Prop = {
  id: 'oreChunk', name: 'Ore Chunk', usage: 'A rock studded with raw ore.', kind: 'decor', category: 'nature', footprint: 0.7,
  build: () => {
    const g = grp()
    const top = addRock(g, 0, 0, 0.62, tex('granite-grey', 3, 3), 1.05, 0.85, 1.0)
    void top
    addOreGlints(g, 0, 0.5, 0, 0.62, [0xd9a441, 0xb8b8c4, 0xcaa23a])
    return g
  }
}

const oreVein: G2Prop = {
  id: 'oreVein', name: 'Rich Ore Vein', usage: 'Mine the glowing ore streaks.', kind: 'mob', category: 'nature', footprint: 0.85,
  build: () => {
    const g = grp()
    const rock = tex('granite-grey', 3, 3)
    // a shoulder of host rock, richer and taller than a plain chunk
    addRock(g, 0, 0, 0.78, rock, 1.15, 0.95, 1.0)
    // bright ore streaks running diagonally across the exposed face (+z side)
    const veinM = tex('ore-vein', 1, 2)
    const streaks: [number, number, number, number][] = [
      [-0.28, 0.7, 0.62, 0.5], [0.05, 0.55, 0.7, 0.62], [0.32, 0.85, 0.55, 0.42]
    ]
    streaks.forEach(([x, y, z, h]) => {
      const s = box(g, x, y, z, 0.14, h, 0.08, veinM)
      s.rotation.z = 0.5; s.rotation.x = -0.25
    })
    // sparkling nuggets embedded in the vein
    addOreGlints(g, 0, 0.62, 0.1, 0.78, [0xf1c95b, 0xe8e2b0, 0xd9a441])
    return g
  }
}

const oreHeap: G2Prop = {
  id: 'oreHeap', name: 'Ore Heap', usage: 'A heap of mined ore.', kind: 'decor', category: 'nature', footprint: 0.75,
  build: () => {
    const g = grp()
    const oreM = tex('ore-heap', 2, 2)
    // conical pile plus chunky lumps so it doesn't read as a smooth cone
    const dome = sphere(g, 0, 0.28, 0, 0.7, oreM, 12, 8); dome.scale.set(1.1, 0.55, 1.0)
    cone(g, 0, 0.5, 0, 0.62, 0.55, 12, oreM)
    const lumps: [number, number, number, number][] = [
      [-0.35, 0.14, 0.3, 0.16], [0.4, 0.12, 0.15, 0.14], [0.1, 0.16, -0.4, 0.15], [0.25, 0.42, 0.2, 0.12]
    ]
    lumps.forEach(([x, y, z, r]) => { const l = sphere(g, x, y, z, r, oreM, 6, 5); l.scale.set(1, 0.8, 1) })
    // a few bright flecks
    sphere(g, -0.1, 0.5, 0.28, 0.06, flat(0xd9a441), 6, 5)
    sphere(g, 0.28, 0.32, -0.1, 0.05, flat(0xb8b8c4), 6, 5)
    return g
  }
}

const cobblePile: G2Prop = {
  id: 'cobblePile', name: 'Cobblestone Pile', usage: 'A pile of loose cobblestones.', kind: 'decor', category: 'nature', footprint: 0.85,
  build: () => {
    const g = grp()
    const m = tex('cobble', 1, 1)
    // low spread mound of rounded cobbles
    const stones: [number, number, number, number][] = [
      [-0.4, 0.14, 0.25, 0.2], [0.35, 0.14, 0.3, 0.19], [0.0, 0.15, -0.35, 0.21],
      [-0.15, 0.13, -0.05, 0.2], [0.45, 0.13, -0.2, 0.17], [-0.45, 0.12, -0.3, 0.16],
      [0.1, 0.36, 0.05, 0.19], [-0.2, 0.34, 0.28, 0.16], [0.28, 0.34, -0.1, 0.15],
      [0.02, 0.54, 0.02, 0.16]
    ]
    stones.forEach(([x, y, z, r], i) => {
      const s = sphere(g, x, y, z, r, m, 7, 6)
      s.scale.set(1.05, 0.85, 1.0)
      s.rotation.y = i * 0.7
    })
    return g
  }
}

// ─────────────────────────────────────────────────────────────────────────
// carved monoliths & ceremonial stone
// ─────────────────────────────────────────────────────────────────────────

const stonePillar: G2Prop = {
  id: 'stonePillar', name: 'Carved Pillar', usage: 'A fluted stone column.', kind: 'decor', category: 'outdoor', footprint: 0.6,
  build: () => {
    const g = grp()
    const stone = tex('wall-stone', 2, 2)
    const shaftM = tex('wall-stone', 3, 4)
    // stepped square base
    box(g, 0, 0.12, 0, 0.86, 0.24, 0.86, stone)
    box(g, 0, 0.3, 0, 0.7, 0.14, 0.7, stone)
    // round shaft
    const H = 2.4
    cyl(g, 0, 0.4 + H / 2, 0, 0.3, 0.34, H, 20, shaftM)
    // vertical flutes — thin recessed ribs around the shaft
    const flutes = 10
    for (let i = 0; i < flutes; i++) {
      const a = (i / flutes) * Math.PI * 2
      const fr = 0.33
      const f = box(g, Math.sin(a) * fr, 0.4 + H / 2, Math.cos(a) * fr, 0.05, H - 0.1, 0.05, shaftM)
      f.rotation.y = -a
    }
    // capital: flaring block on top
    box(g, 0, 0.4 + H + 0.08, 0, 0.5, 0.16, 0.5, stone)
    box(g, 0, 0.4 + H + 0.22, 0, 0.66, 0.14, 0.66, stone)
    return g
  }
}

const brokenColumn: G2Prop = {
  id: 'brokenColumn', name: 'Toppled Column', usage: 'A broken column, drums scattered.', kind: 'decor', category: 'outdoor', footprint: 1.3,
  build: () => {
    const g = grp()
    const stone = tex('wall-stone', 2, 2)
    const drumM = tex('wall-stone', 3, 2)
    // standing stump on its base, snapped off jagged
    box(g, -0.7, 0.11, -0.2, 0.8, 0.22, 0.8, stone)
    cyl(g, -0.7, 0.55, -0.2, 0.3, 0.32, 0.66, 18, drumM)
    // jagged break — a tilted thin slab across the stump top
    const brk = box(g, -0.7, 0.9, -0.2, 0.56, 0.14, 0.56, drumM); brk.rotation.x = 0.18; brk.rotation.z = 0.12
    void brk
    // fallen drums lying on the ground (cylinders on their side)
    const d1 = cyl(g, 0.1, 0.3, 0.35, 0.3, 0.3, 0.7, 18, drumM); d1.rotation.z = Math.PI / 2; d1.rotation.y = 0.3
    const d2 = cyl(g, 0.75, 0.3, -0.15, 0.29, 0.31, 0.66, 18, drumM); d2.rotation.z = Math.PI / 2; d2.rotation.y = -0.25
    const d3 = cyl(g, 0.5, 0.29, 0.7, 0.28, 0.28, 0.6, 18, drumM); d3.rotation.z = Math.PI / 2; d3.rotation.y = 1.0
    void d1; void d2; void d3
    // a scatter chip
    const chip = box(g, -0.05, 0.08, -0.6, 0.24, 0.16, 0.2, stone); chip.rotation.y = 0.6
    void chip
    return g
  }
}

const orcIdol: G2Prop = {
  id: 'orcIdol', name: 'Orc Idol', usage: 'A menacing carved orc idol.', kind: 'decor', category: 'outdoor', footprint: 0.85,
  build: () => {
    const g = grp()
    const stone = tex('stone-statue', 1, 2)
    const plinthM = tex('stone-statue', 2, 1)
    // rough stone plinth
    box(g, 0, 0.2, 0, 1.1, 0.4, 1.1, plinthM)
    box(g, 0, 0.44, 0, 0.9, 0.1, 0.9, stone)
    // squat, hunched legs
    box(g, -0.22, 0.78, 0, 0.28, 0.6, 0.34, stone)
    box(g, 0.22, 0.78, 0, 0.28, 0.6, 0.34, stone)
    // heavy blocky torso, leaning forward menacingly
    const torso = box(g, 0, 1.34, 0.04, 0.68, 0.78, 0.44, stone); torso.rotation.x = -0.12
    void torso
    // huge hunched shoulders
    box(g, 0, 1.76, 0, 0.98, 0.26, 0.5, stone)
    // long brutish arms hanging to fists at the sides
    box(g, -0.5, 1.28, 0.06, 0.22, 0.9, 0.24, stone)
    box(g, 0.5, 1.28, 0.06, 0.22, 0.9, 0.24, stone)
    sphere(g, -0.5, 0.82, 0.08, 0.16, stone, 7, 6) // fist
    sphere(g, 0.5, 0.82, 0.08, 0.16, stone, 7, 6)
    // low-set brutish head with heavy brow
    box(g, 0, 2.0, 0.08, 0.36, 0.34, 0.36, stone)
    box(g, 0, 2.12, 0.24, 0.38, 0.1, 0.12, stone) // jutting brow
    // curved horns / tusks flaring up and out
    const hl = cone(g, -0.22, 2.2, 0.02, 0.08, 0.34, 6, stone); hl.rotation.z = 0.5
    const hr = cone(g, 0.22, 2.2, 0.02, 0.08, 0.34, 6, stone); hr.rotation.z = -0.5
    void hl; void hr
    // sunken glowing eye accents
    sphere(g, -0.09, 2.04, 0.26, 0.035, flat(0x9c2f22), 5, 4)
    sphere(g, 0.09, 2.04, 0.26, 0.035, flat(0x9c2f22), 5, 4)
    return g
  }
}

const obelisk: G2Prop = {
  id: 'obelisk', name: 'Runed Obelisk', usage: 'A tall obelisk carved with runes.', kind: 'decor', category: 'outdoor', footprint: 0.7,
  build: () => {
    const g = grp()
    const stone = tex('stone-grave', 2, 4)
    const baseM = tex('stone-grave', 2, 1)
    // stepped base
    box(g, 0, 0.1, 0, 0.9, 0.2, 0.9, baseM)
    box(g, 0, 0.28, 0, 0.7, 0.16, 0.7, baseM)
    // tall tapering shaft (square section)
    const H = 2.9
    const shaft = cyl(g, 0, 0.36 + H / 2, 0, 0.16, 0.28, H, 4, stone)
    shaft.rotation.y = Math.PI / 4 // square faces the axes
    // pyramidion cap
    const cap = cone(g, 0, 0.36 + H + 0.2, 0, 0.24, 0.42, 4, stone)
    cap.rotation.y = Math.PI / 4
    // painted rune plates marching up the front (+z) face
    const runeM = flat(0xcac2a8)
    for (let i = 0; i < 5; i++) {
      const y = 0.7 + i * 0.5
      const wz = 0.26 - i * 0.03 // narrows with the taper
      plane(g, 0, y, wz, 0.12, 0.12, runeM)
    }
    return g
  }
}

const altarSlab: G2Prop = {
  id: 'altarSlab', name: 'Cracked Altar', usage: 'A cracked ceremonial altar slab.', kind: 'decor', category: 'outdoor', footprint: 1.0,
  build: () => {
    const g = grp()
    const stone = tex('stone-statue', 2, 1)
    const legM = tex('wall-stone', 1, 1)
    // two heavy end supports
    box(g, -0.72, 0.4, 0, 0.4, 0.8, 0.8, legM)
    box(g, 0.72, 0.4, 0, 0.4, 0.8, 0.8, legM)
    // thick slab across the top
    box(g, 0, 0.9, 0, 1.9, 0.2, 0.95, stone)
    box(g, 0, 1.02, 0, 1.7, 0.06, 0.78, stone) // shallow raised offering surface
    // a jagged crack splitting the slab (thin dark boxes)
    const c1 = box(g, -0.15, 1.06, 0, 0.05, 0.02, 0.5, flat(0x14100c)); c1.rotation.y = 0.2
    const c2 = box(g, 0.2, 1.06, 0.1, 0.05, 0.02, 0.4, flat(0x14100c)); c2.rotation.y = -0.35
    void c1; void c2
    // dark ceremonial stain
    plane(g, 0.05, 1.055, 0, 0.4, 0.4, flat(0x3a1512)).rotation.x = -Math.PI / 2
    return g
  }
}

const cairn: G2Prop = {
  id: 'cairn', name: 'Stone Cairn', usage: 'A stack of balanced flat stones.', kind: 'decor', category: 'outdoor', footprint: 0.6,
  build: () => {
    const g = grp()
    const m = tex('granite-grey', 2, 1)
    // decreasing flat slab-stones stacked with slight offsets/rotations
    const layers: [number, number, number, number, number, number][] = [
      // cx, cy, cz, sx, sy, sz
      [0, 0.11, 0, 0.7, 0.22, 0.6],
      [0.04, 0.3, -0.03, 0.56, 0.18, 0.5],
      [-0.05, 0.45, 0.04, 0.46, 0.16, 0.42],
      [0.03, 0.58, -0.02, 0.36, 0.14, 0.34],
      [0, 0.7, 0.02, 0.26, 0.12, 0.26],
      [0, 0.8, 0, 0.16, 0.1, 0.17]
    ]
    layers.forEach(([x, y, z, sx, sy, sz], i) => {
      // use squashed spheres for rounded river-stone slabs
      const s = sphere(g, x, y, z, 0.5, m, 8, 6)
      s.scale.set(sx, sy, sz)
      s.rotation.y = i * 0.55
    })
    return g
  }
}

const menhir: G2Prop = {
  id: 'menhir', name: 'Standing Stone', usage: 'A mossy standing stone.', kind: 'decor', category: 'outdoor', footprint: 0.75,
  build: () => {
    const g = grp()
    const m = tex('granite-grey', 2, 4)
    // a tall, leaning, irregular monolith built from stacked squashed lobes
    const mono = grp()
    const l1 = sphere(mono, 0, 0.5, 0, 0.55, m, 7, 6); l1.scale.set(0.9, 1.1, 0.7)
    const l2 = sphere(mono, 0.04, 1.2, 0.02, 0.5, m, 7, 6); l2.scale.set(0.85, 1.15, 0.65)
    const l3 = sphere(mono, -0.03, 1.85, -0.02, 0.42, m, 7, 6); l3.scale.set(0.8, 1.1, 0.6)
    const l4 = sphere(mono, 0.02, 2.35, 0.01, 0.3, m, 7, 6); l4.scale.set(0.7, 1.0, 0.55)
    void l1; void l2; void l3; void l4
    mono.rotation.z = 0.08 // weathered lean
    g.add(mono)
    // patches of moss creeping up the base
    const moss = flat(0x4d6b34)
    const p1 = sphere(g, 0.24, 0.35, 0.32, 0.16, moss, 6, 5); p1.scale.set(1, 0.6, 0.5)
    const p2 = sphere(g, -0.22, 0.7, 0.28, 0.12, moss, 6, 5); p2.scale.set(1, 0.7, 0.5)
    const p3 = sphere(g, 0.1, 1.1, 0.3, 0.1, moss, 6, 5); p3.scale.set(1, 0.6, 0.5)
    void p1; void p2; void p3
    return g
  }
}

// ─────────────────────────────────────────────────────────────────────────
// quarry / mill gear
// ─────────────────────────────────────────────────────────────────────────

const trough: G2Prop = {
  id: 'trough', name: 'Stone Trough', usage: 'A carved stone water trough.', kind: 'decor', category: 'outdoor', footprint: 1.0,
  build: () => {
    const g = grp()
    const stone = tex('wall-stone', 3, 1)
    const W = 1.7, D = 0.7, Hh = 0.56, t = 0.14
    // solid outer block
    box(g, 0, Hh / 2, 0, W, Hh, D, stone)
    // hollow it: dark water inset + inner walls implied by a sunken top
    box(g, 0, Hh - 0.06, 0, W - t * 2, 0.1, D - t * 2, flat(0x1c3a44)) // water
    // raised rim on all four sides
    box(g, 0, Hh, D / 2 - t / 2, W, 0.08, t, stone)
    box(g, 0, Hh, -(D / 2 - t / 2), W, 0.08, t, stone)
    box(g, W / 2 - t / 2, Hh, 0, t, 0.08, D, stone)
    box(g, -(W / 2 - t / 2), Hh, 0, t, 0.08, D, stone)
    // stubby feet
    for (const dx of [-1, 1]) for (const dz of [-1, 1]) {
      box(g, dx * (W / 2 - 0.15), 0.05, dz * (D / 2 - 0.12), 0.18, 0.1, 0.16, stone)
    }
    return g
  }
}

const millstone: G2Prop = {
  id: 'millstone', name: 'Millstone', usage: 'A great round grinding stone.', kind: 'decor', category: 'outdoor', footprint: 1.0,
  build: () => {
    const g = grp()
    const stone = tex('granite-grey', 3, 3)
    const R = 0.95, Hh = 0.26
    // the big flat wheel lying on the ground
    cyl(g, 0, Hh / 2, 0, R, R, Hh, 28, stone)
    // rounded worn top edge
    cyl(g, 0, Hh, 0, R - 0.05, R - 0.05, 0.04, 28, stone)
    // square central eye (dark hole)
    box(g, 0, Hh - 0.02, 0, 0.22, 0.08, 0.22, flat(0x0c0c0e))
    cyl(g, 0, Hh / 2, 0, 0.14, 0.14, Hh + 0.02, 12, flat(0x141416)) // bore through
    // radial grinding furrows across the top face
    const furrowM = flat(0x6b6b70)
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2
      const f = box(g, Math.sin(a) * R * 0.5, Hh + 0.005, Math.cos(a) * R * 0.5, 0.05, 0.01, R * 0.82, furrowM)
      f.rotation.y = -a
    }
    return g
  }
}

// ─────────────────────────────────────────────────────────────────────────

export const STONES_PROPS: G2Prop[] = [
  smallBoulder, mediumBoulder, largeBoulder, rockCluster, steppingStone,
  oreChunk, oreVein, oreHeap, cobblePile, stonePillar, brokenColumn,
  orcIdol, obelisk, altarSlab, cairn, menhir, trough, millstone
]
