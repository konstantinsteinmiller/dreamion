import { describe, it, expect } from 'vitest'
import { buildDungeonWorld } from '@/dream/dungeonWorld'
import { findClearanceIssues, isWallLike } from '@/dream/validateWorld'
import { MAX_FLOOR } from '@/game/systems/dungeonProgress'

/**
 * No monster may spawn INSIDE a wall/prop collider — an embedded monster reads
 * as "stuck behind the wall" (the floor-1 mole-rat report) and, once it can no
 * longer phase through walls, would be unreachable and unplunderable if killed.
 *
 * Each spawn is treated as a small body footprint and checked against every
 * collider with `findClearanceIssues` (the same deep-overlap rule the chest /
 * placement clearance guard uses).
 */

// a monster body half-extent — generous enough that a spawn flush against a
// wall face (legit) passes, but a centre sunk into the wall is caught.
const BODY_HALF = 0.35

describe('dungeon monster spawns are clear of walls', () => {
  for (let floor = 1; floor <= MAX_FLOOR; floor++) {
    it(`floor ${floor}: no monster spawns inside a collider`, () => {
      const w = buildDungeonWorld(floor)
      const placements = w.monsters.map((m) => ({
        id: `${m.id}:${m.kind}`,
        x0: m.x - BODY_HALF, z0: m.z - BODY_HALF, x1: m.x + BODY_HALF, z1: m.z + BODY_HALF
      }))
      // only WALL colliders matter — a monster clipping a decorative rock/column
      // is cosmetic; embedded in a WALL means "stuck behind it / unreachable"
      const issues = findClearanceIssues(w.colliders, placements).filter((i) => isWallLike(i.hit))
      const byId = new Map(w.monsters.map((m) => [`${m.id}:${m.kind}`, m]))
      // surface WHICH monster and where IT sits, so a failure is actionable
      const report = [...new Set(issues.map((i) => i.id))].map((id) => {
        const m = byId.get(id)!
        return `${id} @ (${m.x.toFixed(1)},${m.z.toFixed(1)})`
      })
      expect(report).toEqual([])
    })
  }
})
