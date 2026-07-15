import * as THREE from 'three'
import type { G2Prop } from './kit'
import { grp, box, tex } from './kit'
import type { Aabb, WalkSurface } from '@/dream/worldKit'

/**
 * Multi-level building pieces — the walkable-height kit. Each piece's `build()`
 * is the visual (origin on the floor, front = +Z); `parts()` returns the world
 * walk-surfaces + height-aware colliders it contributes once placed, so the
 * player (and NPCs) can actually walk up and stand on it. Rotation is honoured
 * (best at 90° increments — align pieces to your walls).
 */

const FLOOR_H = 2.6 // one storey

// rotate a local (x,z) by `rot` (Three Y-rotation) and offset to world
const rp = (lx: number, lz: number, ox: number, oz: number, rot: number): [number, number] => {
  const c = Math.cos(rot), s = Math.sin(rot)
  return [ox + lx * c + lz * s, oz - lx * s + lz * c]
}

// local axis-aligned rect → world AABB of its rotated corners
const xBox = (lx0: number, lz0: number, lx1: number, lz1: number, ox: number, oz: number, rot: number, y0?: number, y1?: number): Aabb => {
  const pts = ([[lx0, lz0], [lx1, lz0], [lx1, lz1], [lx0, lz1]] as [number, number][]).map(([x, z]) => rp(x, z, ox, oz, rot))
  const xs = pts.map((p) => p[0]), zs = pts.map((p) => p[1])
  return { x0: Math.min(...xs), z0: Math.min(...zs), x1: Math.max(...xs), z1: Math.max(...zs), y0, y1 }
}

// local ramp: height `yLo0` at the z0 edge, `yLo1` at the z1 edge → world surface
const xRamp = (lx0: number, lz0: number, lx1: number, lz1: number, yLo0: number, yLo1: number, ox: number, oz: number, rot: number): WalkSurface => {
  const b = xBox(lx0, lz0, lx1, lz1, ox, oz, rot)
  const cx = (lx0 + lx1) / 2
  const p0 = rp(cx, lz0, ox, oz, rot) // yLo0 applies here
  const p1 = rp(cx, lz1, ox, oz, rot) // yLo1 applies here
  const axis: 'x' | 'z' = Math.abs(p1[0] - p0[0]) >= Math.abs(p1[1] - p0[1]) ? 'x' : 'z'
  const firstIsLow = axis === 'x' ? p0[0] <= p1[0] : p0[1] <= p1[1]
  return { x0: b.x0, z0: b.z0, x1: b.x1, z1: b.z1, yAt0: firstIsLow ? yLo0 : yLo1, yAt1: firstIsLow ? yLo1 : yLo0, axis }
}

// ── STAIRCASE: walk up +Z→−Z to rise one storey ──
const W = 2.4, RUN = 4, STEPS = 9

const buildStairs = (): THREE.Group => {
  const g = grp()
  const wood = tex('wood-plank', 3, 1)
  const side = tex('wood-plank', 1, 2)
  const dep = RUN / STEPS
  for (let i = 0; i < STEPS; i++) {
    const h = (FLOOR_H * (i + 1)) / STEPS
    const zc = RUN / 2 - dep * (i + 0.5) // i=0 low at front (+z), last high at back (−z)
    box(g, 0, h / 2, zc, W, h, dep + 0.03, wood)
  }
  for (const sx of [-1, 1]) box(g, sx * (W / 2 + 0.05), FLOOR_H / 2, 0, 0.1, FLOOR_H + 0.2, RUN, side) // stringers
  return g
}

// ── RAMP: a smooth sloped plank rising one storey ──
const buildRamp = (): THREE.Group => {
  const g = grp()
  const wood = tex('wood-plank', 3, 1)
  const slope = Math.hypot(RUN, FLOOR_H)
  const slab = box(g, 0, FLOOR_H / 2, 0, W, 0.18, slope, wood)
  slab.rotation.x = Math.atan2(FLOOR_H, RUN) // −Z end up, +Z end down
  for (const sx of [-1, 1]) { const s = box(g, sx * (W / 2 + 0.05), FLOOR_H / 2, 0, 0.1, 0.34, slope, wood); s.rotation.x = slab.rotation.x }
  return g
}

const stairParts = (ox: number, oz: number, rot: number): { surfaces: WalkSurface[]; colliders: Aabb[] } => ({
  // ramp: FLOOR_H at the −Z (back) edge, 0 at the +Z (front) edge
  surfaces: [xRamp(-W / 2, -RUN / 2, W / 2, RUN / 2, FLOOR_H, 0, ox, oz, rot)],
  colliders: []
})

// ── PLATFORM: a 4×4 raised floor, corner posts + railing on 3 sides (open −Z) ──
const PS = 4, RAIL_H = 1.0

const buildPlatform = (): THREE.Group => {
  const g = grp()
  const wood = tex('wood-plank', 3, 3)
  const post = tex('wood-plank', 1, 2)
  const rail = tex('wood-plank', 2, 1)
  box(g, 0, FLOOR_H - 0.1, 0, PS, 0.2, PS, wood) // floor slab
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(g, sx * (PS / 2 - 0.15), FLOOR_H / 2, sz * (PS / 2 - 0.15), 0.24, FLOOR_H, 0.24, post)
  box(g, 0, FLOOR_H + RAIL_H / 2, PS / 2, PS, RAIL_H, 0.1, rail) // back (+z) rail
  box(g, -PS / 2, FLOOR_H + RAIL_H / 2, 0, 0.1, RAIL_H, PS, rail) // −x rail
  box(g, PS / 2, FLOOR_H + RAIL_H / 2, 0, 0.1, RAIL_H, PS, rail) // +x rail
  return g
}

const platformParts = (ox: number, oz: number, rot: number): { surfaces: WalkSurface[]; colliders: Aabb[] } => {
  const surfaces = [xRamp(-PS / 2, -PS / 2, PS / 2, PS / 2, FLOOR_H, FLOOR_H, ox, oz, rot)] // flat floor
  const colliders: Aabb[] = []
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const px = sx * (PS / 2 - 0.15), pz = sz * (PS / 2 - 0.15)
    colliders.push(xBox(px - 0.15, pz - 0.15, px + 0.15, pz + 0.15, ox, oz, rot)) // full-height posts
  }
  const rt = FLOOR_H + RAIL_H
  colliders.push(xBox(-PS / 2, PS / 2 - 0.08, PS / 2, PS / 2 + 0.08, ox, oz, rot, FLOOR_H, rt)) // +z rail
  colliders.push(xBox(-PS / 2 - 0.08, -PS / 2, -PS / 2 + 0.08, PS / 2, ox, oz, rot, FLOOR_H, rt)) // −x rail
  colliders.push(xBox(PS / 2 - 0.08, -PS / 2, PS / 2 + 0.08, PS / 2, ox, oz, rot, FLOOR_H, rt)) // +x rail
  return { surfaces, colliders }
}

export const STRUCTURE_PROPS: G2Prop[] = [
  { id: 'stairs', name: 'Staircase', usage: 'A wooden staircase up one storey.', kind: 'decor', category: 'outdoor', footprint: 2, structural: true, build: buildStairs, parts: stairParts },
  { id: 'ramp', name: 'Ramp', usage: 'A smooth ramp up one storey.', kind: 'decor', category: 'outdoor', footprint: 2, structural: true, build: buildRamp, parts: stairParts },
  { id: 'platform', name: 'Floor Platform', usage: 'A raised floor with railings — a second storey.', kind: 'decor', category: 'outdoor', footprint: 2.2, structural: true, build: buildPlatform, parts: platformParts }
]
