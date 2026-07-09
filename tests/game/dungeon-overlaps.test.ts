// @vitest-environment jsdom
import { describe, it, expect } from 'vitest'
import { buildDungeonWorld } from '@/dream/dungeonWorld'
import { findOverlaps, findClearanceIssues } from '@/dream/validateWorld'
import type { Aabb } from '@/dream/worldKit'

/**
 * Improvement-plan P6: sweep every dungeon floor for object penetrations at
 * build time (the browser's dungeon entry-guard blocks direct QA navigation to
 * floors 2/3). The HARD guard is chest clearance — a chest must never spawn
 * inside a wall or a boulder pile (the original bug class). Terrain colliders
 * (rock clusters, mountain peaks) legitimately touch to form cave walls and the
 * mountain ring, so their overlaps are only logged, not failed.
 */

// a chest's ground footprint (matches DIM.chestW × DIM.chestD)
const CHEST_HALF_W = 0.5
const CHEST_HALF_D = 0.33

const chestBoxes = (chests: Array<{ id: string; x: number; z: number }>): Array<Aabb & { id: string }> =>
  chests.map((c) => ({ id: c.id, x0: c.x - CHEST_HALF_W, z0: c.z - CHEST_HALF_D, x1: c.x + CHEST_HALF_W, z1: c.z + CHEST_HALF_D }))

describe('dungeon floors: chests never buried in walls or rocks', () => {
  for (const floor of [1, 2, 3]) {
    it(`floor ${floor}: every chest is clear of rocks/walls`, () => {
      const world = buildDungeonWorld(floor)
      const bad = findClearanceIssues(world.colliders, chestBoxes(world.chests))
      if (bad.length) {
        console.warn(`floor ${floor} chest clearance:`, bad.map((b) => `${b.id} sunk into (${((b.hit.x0 + b.hit.x1) / 2).toFixed(1)},${((b.hit.z0 + b.hit.z1) / 2).toFixed(1)}) pen ${b.penX.toFixed(2)}×${b.penZ.toFixed(2)}`))
      }
      expect(bad.length).toBe(0)

      // informational: terrain colliders (rocks/peaks) may touch — just log
      const terrain = findOverlaps(world.colliders)
      if (terrain.length) console.info(`floor ${floor}: ${terrain.length} terrain-collider contacts (rocks/peaks; not chests — informational)`)
    })
  }
})
