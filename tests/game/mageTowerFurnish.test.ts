// @vitest-environment jsdom
import { describe, it, expect } from 'vitest'
import { MAGE_TOWER_PLACEMENTS, WORLD_PLACEMENTS } from '@/dream/worldFurnishings'
import { MAGE_TOWER } from '@/dream/dreamisWorld'
import { towerGeom, exitAngleAt } from '@/dream/towerKit'

/**
 * The mage tower is furnished in POLAR coordinates around its axis, and the
 * layout is only correct RELATIVE to the tower's geometry. That makes it a
 * uniquely quiet class of bug: if the tower's radius, revolutions or door angle
 * ever change, or the site moves, the furniture does not visibly break — it ends
 * up hanging in the stairwell void, buried in the central column, or parked
 * across the one arc the player has to walk through to get off the ramp. None of
 * that throws; you only find it by climbing the tower.
 *
 * So assert the invariants against the SAME `towerGeom()` the builder uses.
 */

const G = towerGeom({ doorA: MAGE_TOWER.doorA })
/** Distance of a placement from the tower's axis. */
const radiusOf = (p: { x: number; z: number }): number =>
  Math.hypot(p.x - MAGE_TOWER.x, p.z - MAGE_TOWER.z)
/** Compass bearing of a placement in the tower's frame (the shell is laid out
 *  as (cos a, sin a), so this matches `exitAngleAt`'s frame). */
const bearingOf = (p: { x: number; z: number }): number =>
  Math.atan2(p.z - MAGE_TOWER.z, p.x - MAGE_TOWER.x)
/** Smallest absolute difference between two angles, wrapped to [0, π]. */
const angDiff = (a: number, b: number): number => {
  let d = Math.abs(a - b) % (Math.PI * 2)
  if (d > Math.PI) d = Math.PI * 2 - d
  return d
}

describe('mage tower furnishings', () => {
  it('every prop stands on a real floor of the tower', () => {
    const floors = [0, ...G.floorYs]
    for (const p of MAGE_TOWER_PLACEMENTS) {
      expect(floors, `${p.seedId} sits at y=${p.y}, which is not a floor`).toContain(p.y ?? 0)
    }
  })

  it('every prop is inside the floor disc and clear of the central column', () => {
    // The prop ORIGIN must sit well inside the rim: `rIn` is where the disc ends
    // and the ramp begins, and the rail ring stands 0.10 inside that. 0.4 of
    // slack leaves room for each body's own half-depth (the per-prop corner math
    // is worked through in worldFurnishings.ts).
    const maxR = G.rIn - 0.4
    // the column's collider is a 0.55 half-extent box → its corner reaches 0.78
    const minR = 0.85
    for (const p of MAGE_TOWER_PLACEMENTS) {
      const r = radiusOf(p)
      expect(r, `${p.seedId} at r=${r.toFixed(2)} hangs over the stairwell void (rim ${G.rIn})`).toBeLessThanOrEqual(maxR)
      expect(r, `${p.seedId} at r=${r.toFixed(2)} is inside the central column`).toBeGreaterThanOrEqual(minR)
    }
  })

  it('no prop blocks the arc where the spiral arrives at a floor', () => {
    // The rim rail is cut open at `exitAngleAt(y)` — that gap is the storey's
    // only doorway. Furniture parked across it fences the player out.
    for (const p of MAGE_TOWER_PLACEMENTS.filter((q) => (q.y ?? 0) > 0)) {
      const exit = exitAngleAt(p.y!, G)
      const d = angDiff(bearingOf(p), exit)
      expect(d, `${p.seedId} is ${(d * 180 / Math.PI).toFixed(1)}° from the y=${p.y} exit — it blocks the way off the ramp`)
        .toBeGreaterThan(0.5)
    }
  })

  it('no prop stands where the kit puts that floor\'s brazier', () => {
    // buildMageTower stands a brazier opposite each exit, at r = rRail − 0.9.
    const bx = G.rIn - 0.1 - 0.9
    for (const p of MAGE_TOWER_PLACEMENTS.filter((q) => (q.y ?? 0) > 0)) {
      const brazier = exitAngleAt(p.y!, G) + Math.PI
      const near = angDiff(bearingOf(p), brazier) < 0.25 && Math.abs(radiusOf(p) - bx) < 0.7
      expect(near, `${p.seedId} collides with the floor's brazier`).toBe(false)
    }
  })

  it('seed ids are unique across the whole town scene', () => {
    // restorePlacements() keys every seeded default by seedId — a duplicate
    // silently drops one prop and makes the player's deletions ambiguous.
    const ids = WORLD_PLACEMENTS.map((p) => p.seedId).filter(Boolean)
    expect(new Set(ids).size).toBe(ids.length)
    expect(MAGE_TOWER_PLACEMENTS.every((p) => p.seedId?.startsWith('mt-'))).toBe(true)
  })
})
