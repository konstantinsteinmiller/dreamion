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
  for (const floor of [1, 2, 3, 4, 5, 6, 7, 8]) {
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

describe('hazard floors (7 volcano lava, 8 glacier frozen seas)', () => {
  const inHazard = (hz: Aabb[], x: number, z: number): boolean =>
    hz.some((h) => x > h.x0 && x < h.x1 && z > h.z0 && z < h.z1)

  it('only the volcano + glacier floors have environmental damage zones', () => {
    for (const floor of [1, 2, 3, 4, 5, 6]) expect(buildDungeonWorld(floor).hazards.length).toBe(0)
    expect(buildDungeonWorld(7).hazards.length).toBeGreaterThan(0)
    expect(buildDungeonWorld(8).hazards.length).toBeGreaterThan(0)
  })

  it('the boss isle, its chest and the land bridge are never on lava', () => {
    const w = buildDungeonWorld(7)
    expect(inHazard(w.hazards, w.exit.x, w.exit.z)).toBe(false) // the exit portal on the isle
    for (const c of w.chests) expect(inHazard(w.hazards, c.x, c.z)).toBe(false) // no chest in lava
    // the central bridge column (x=0) from the exit isle north across the moat
    // to the crater floor must stay lava-free end to end
    const z0 = Math.round(w.exit.z)
    for (let z = z0 - 2; z <= z0 + 16; z++) expect(inHazard(w.hazards, 0, z)).toBe(false)
  })

  it('the entrance spawn point is on safe rock', () => {
    const w = buildDungeonWorld(7)
    expect(inHazard(w.hazards, w.entrance.x, w.entrance.z)).toBe(false)
    expect(inHazard(w.hazards, w.entrance.x, w.entrance.z - 2.5)).toBe(false) // 2.5m in, where the player lands
  })

  it('floor 8: the entrance, exit cove and every chest sit on safe snow (never a frozen sea)', () => {
    const w = buildDungeonWorld(8)
    expect(inHazard(w.hazards, w.entrance.x, w.entrance.z)).toBe(false)
    expect(inHazard(w.hazards, w.entrance.x, w.entrance.z - 2.5)).toBe(false) // where the player lands
    expect(inHazard(w.hazards, w.exit.x, w.exit.z)).toBe(false) // the exit portal in the cove
    for (const c of w.chests) expect(inHazard(w.hazards, c.x, c.z)).toBe(false)
  })

  it('floor 8: the exit portal is NOT visible from the entrance (a ridge blocks the line of sight)', () => {
    const w = buildDungeonWorld(8)
    // sample the straight segment entrance→exit; a tall wall collider must cross it
    const { entrance: a, exit: b } = w
    const crosses = (x: number, z: number): boolean =>
      w.colliders.some((c) => (c.y0 ?? 0) < 1.6 && (c.y1 ?? 99) > 1.6 && x > c.x0 && x < c.x1 && z > c.z0 && z < c.z1)
    let blocked = false
    for (let s = 0.05; s < 0.95; s += 0.02) { if (crosses(a.x + (b.x - a.x) * s, a.z + (b.z - a.z) * s)) { blocked = true; break } }
    expect(blocked).toBe(true)
  })
})
