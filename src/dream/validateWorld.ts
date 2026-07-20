import * as THREE from 'three'
import type { Aabb } from './worldKit'

/**
 * World consistency guard (improvement-plan P1). Scans a world's collider list
 * for deep interpenetrations — the class of bug behind "a chest sitting inside a
 * wall / a boulder pile". Runs at build time in dev and logs offenders with
 * coordinates; also exposes a wireframe overlay for the cheat/debug view.
 *
 * Heuristics:
 *  - report a pair only when the overlap is DEEP on BOTH axes (> `minPen`), so
 *    props merely flush against a wall (~0 overlap) don't false-positive.
 *  - skip wall∩wall pairs (long thin colliders meeting at building corners is
 *    legitimate structure, not a bug).
 */

export interface OverlapIssue { a: number; b: number; ax: Aabb; bx: Aabb; penX: number; penZ: number; kind: 'prop-in-wall' | 'prop-in-prop' }

export const isWallLike = (c: Aabb): boolean => {
  if (c.wall) return true // declared structure (curved shells — see Aabb.wall)
  const w = c.x1 - c.x0, d = c.z1 - c.z0
  const mx = Math.max(w, d), mn = Math.min(w, d)
  return mx >= 3 && mx >= mn * 3 // long + thin
}
const maxDim = (c: Aabb): number => Math.max(c.x1 - c.x0, c.z1 - c.z0)
const SMALL = 2.2 // furniture/chest/crate scale — bigger = a structure (gate, hut)
const centerInside = (small: Aabb, big: Aabb): boolean => {
  const cx = (small.x0 + small.x1) / 2, cz = (small.z0 + small.z1) / 2
  return cx >= big.x0 && cx <= big.x1 && cz >= big.z0 && cz <= big.z1
}

const fmt = (c: Aabb): string =>
  `(${((c.x0 + c.x1) / 2).toFixed(1)},${((c.z0 + c.z1) / 2).toFixed(1)} · ${(c.x1 - c.x0).toFixed(1)}×${(c.z1 - c.z0).toFixed(1)})`

/**
 * Deeply-overlapping collider pairs that look like actual bugs:
 *  - a SMALL prop (furniture/chest/crate) sunk into a WALL, or
 *  - two separate props side-clipping (neither contains the other's centre).
 * Skips: wall∩wall corners, big structures embedded in walls (gates/huts), and
 * composite props whose sub-parts nest inside a base (stove+chimney, stall+post,
 * boat+cabin) — those share a centre so one contains the other.
 */
export const findOverlaps = (colliders: Aabb[], minPen = 0.22): OverlapIssue[] => {
  const issues: OverlapIssue[] = []
  for (let i = 0; i < colliders.length; i++) {
    const a = colliders[i]!
    const aWall = isWallLike(a)
    for (let j = i + 1; j < colliders.length; j++) {
      const b = colliders[j]!
      const penX = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)
      const penZ = Math.min(a.z1, b.z1) - Math.max(a.z0, b.z0)
      if (penX <= minPen || penZ <= minPen) continue
      const bWall = isWallLike(b)
      if (aWall && bWall) continue // wall corners
      if (aWall || bWall) {
        // a prop clipping a wall — only a bug for SMALL props (furniture/chests);
        // gates/gatehouses embedded in perimeter walls are intentional
        const prop = aWall ? b : a
        if (maxDim(prop) < SMALL) issues.push({ a: i, b: j, ax: a, bx: b, penX, penZ, kind: 'prop-in-wall' })
        continue
      }
      // two props: nesting (one centre inside the other) = a composite, skip
      if (centerInside(a, b) || centerInside(b, a)) continue
      issues.push({ a: i, b: j, ax: a, bx: b, penX, penZ, kind: 'prop-in-prop' })
    }
  }
  return issues
}

/** Check each placed object's footprint against the world colliders for a deep
 *  overlap (used for things NOT yet in the collider list — e.g. dungeon chests,
 *  whose colliders the scene adds later — to catch chest-in-rock / chest-in-wall
 *  at build time). Returns one entry per offending (placement, collider) pair. */
export const findClearanceIssues = (
  colliders: Aabb[],
  placements: Array<Aabb & { id: string }>,
  minPen = 0.22
): Array<{ id: string; hit: Aabb; penX: number; penZ: number }> => {
  const out: Array<{ id: string; hit: Aabb; penX: number; penZ: number }> = []
  for (const p of placements) {
    for (const c of colliders) {
      const penX = Math.min(p.x1, c.x1) - Math.max(p.x0, c.x0)
      const penZ = Math.min(p.z1, c.z1) - Math.max(p.z0, c.z0)
      if (penX > minPen && penZ > minPen) out.push({ id: p.id, hit: c, penX, penZ })
    }
  }
  return out
}

/** Scan + console-report; returns the issues so callers can act on them. */
export const validateWorld = (label: string, colliders: Aabb[]): OverlapIssue[] => {
  const issues = findOverlaps(colliders)
  if (issues.length) {
    console.warn(`[validateWorld:${label}] ${issues.length} penetration(s):`)
    for (const it of issues) {
      console.warn(`  [${it.kind}] #${it.a} ${fmt(it.ax)}  ∩  #${it.b} ${fmt(it.bx)}   pen ${it.penX.toFixed(2)}×${it.penZ.toFixed(2)}`)
    }
  } else {
    console.info(`[validateWorld:${label}] clean — no penetrations`)
  }
  return issues
}

/** A wireframe box per collider (for the debug overlay). Offenders are tinted
 *  red, everything else green, so penetrations pop while walking the scene. */
export const makeColliderOverlay = (colliders: Aabb[], h = 2): THREE.Group => {
  const group = new THREE.Group()
  group.renderOrder = 20
  const bad = new Set<number>()
  for (const it of findOverlaps(colliders)) { bad.add(it.a); bad.add(it.b) }
  const green = new THREE.LineBasicMaterial({ color: 0x35d07a, fog: false, depthTest: false })
  const red = new THREE.LineBasicMaterial({ color: 0xff4030, fog: false, depthTest: false })
  colliders.forEach((c, i) => {
    const w = c.x1 - c.x0, d = c.z1 - c.z0
    const box = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(w, h, d)), bad.has(i) ? red : green)
    box.position.set((c.x0 + c.x1) / 2, h / 2, (c.z0 + c.z1) / 2)
    box.renderOrder = 20
    group.add(box)
  })
  return group
}

/** Nudge (x,z) out of any collider it deeply penetrates (placement helper). */
export const insetFromColliders = (x: number, z: number, halfW: number, halfD: number, colliders: Aabb[], minPen = 0.22): { x: number; z: number } => {
  let rx = x, rz = z
  for (const c of colliders) {
    if (isWallLike(c)) {
      const a = { x0: rx - halfW, z0: rz - halfD, x1: rx + halfW, z1: rz + halfD }
      const penX = Math.min(a.x1, c.x1) - Math.max(a.x0, c.x0)
      const penZ = Math.min(a.z1, c.z1) - Math.max(a.z0, c.z0)
      if (penX > minPen && penZ > minPen) {
        // push out along the shallower axis
        if (penZ <= penX) rz += ((rz > (c.z0 + c.z1) / 2) ? 1 : -1) * (penZ + 0.02)
        else rx += ((rx > (c.x0 + c.x1) / 2) ? 1 : -1) * (penX + 0.02)
      }
    }
  }
  return { x: rx, z: rz }
}
