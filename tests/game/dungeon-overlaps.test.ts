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

/**
 * Ore veins are mineable rock you walk up to and swing at, so a vein must never
 * spawn inside a chest, another vein, or (on the hazard floors) a lava lake /
 * frozen sea / bog you couldn't stand in to mine it. Veins ARE colliders
 * themselves, so we compare vein footprints against chests + each other rather
 * than against the world collider list (which contains their own boxes).
 */
const VEIN_HALF = 0.55
const veinBoxes = (veins: Array<{ id: string; x: number; z: number }>): Array<Aabb & { id: string }> =>
  veins.map((v) => ({ id: v.id, x0: v.x - VEIN_HALF, z0: v.z - VEIN_HALF, x1: v.x + VEIN_HALF, z1: v.z + VEIN_HALF }))

describe('dungeon ore veins', () => {
  it('every floor carries veins, iron stays shallow and gold stays deep', () => {
    for (const floor of [1, 2, 3, 4, 5, 6, 7, 8, 9]) {
      const w = buildDungeonWorld(floor)
      expect(w.veins.length, `floor ${floor} has veins`).toBeGreaterThan(0)
      const kinds = new Set(w.veins.map((v) => v.kind))
      // gold is a DEEP resource — never on the first three floors
      if (floor <= 3) expect(kinds.has('gold'), `floor ${floor} has no gold`).toBe(false)
      // iron is a SHALLOW resource — the deepest floors are gold + stone only
      if (floor >= 7) expect(kinds.has('iron'), `floor ${floor} has no iron`).toBe(false)
    }
  })

  it('vein ids are unique and stable across rebuilds (persisted mining state)', () => {
    for (const floor of [1, 2, 3, 4, 5, 6, 7, 8, 9]) {
      const a = buildDungeonWorld(floor), b = buildDungeonWorld(floor)
      const ids = a.veins.map((v) => v.id)
      expect(new Set(ids).size, `floor ${floor} vein ids unique`).toBe(ids.length)
      // a rebuild must reproduce the same id at the same spot, or a mined-out
      // seam would come back full (or a fresh one arrive already empty)
      expect(b.veins.map((v) => `${v.id}@${v.x.toFixed(2)},${v.z.toFixed(2)}`))
        .toEqual(a.veins.map((v) => `${v.id}@${v.x.toFixed(2)},${v.z.toFixed(2)}`))
    }
  })

  it('vein ids never collide across floors', () => {
    const seen = new Set<string>()
    for (const floor of [1, 2, 3, 4, 5, 6, 7, 8, 9]) {
      for (const v of buildDungeonWorld(floor).veins) {
        expect(seen.has(v.id), `${v.id} is unique across floors`).toBe(false)
        seen.add(v.id)
      }
    }
  })

  for (const floor of [1, 2, 3, 4, 5, 6, 7, 8, 9]) {
    it(`floor ${floor}: veins are clear of chests, each other and the bounds`, () => {
      const w = buildDungeonWorld(floor)
      const boxes = veinBoxes(w.veins)

      // never buried in a chest
      const vsChest = findClearanceIssues(chestBoxes(w.chests), boxes)
      if (vsChest.length) console.warn(`floor ${floor} vein∩chest:`, vsChest.map((b) => b.id))
      expect(vsChest.length).toBe(0)

      // never merged into another vein
      for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i]!, b = boxes[j]!
        const penX = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)
        const penZ = Math.min(a.z1, b.z1) - Math.max(a.z0, b.z0)
        expect(penX > 0.22 && penZ > 0.22, `${a.id} overlaps ${b.id}`).toBe(false)
      }

      // inside the playable bounds
      for (const v of w.veins) {
        expect(v.x, `${v.id} x in bounds`).toBeGreaterThan(w.bounds.x0)
        expect(v.x, `${v.id} x in bounds`).toBeLessThan(w.bounds.x1)
        expect(v.z, `${v.id} z in bounds`).toBeGreaterThan(w.bounds.z0)
        expect(v.z, `${v.id} z in bounds`).toBeLessThan(w.bounds.z1)
      }
    })
  }
})

describe('hazard floors (7 volcano lava, 8 glacier frozen seas)', () => {
  const inHazard = (hz: Aabb[], x: number, z: number): boolean =>
    hz.some((h) => x > h.x0 && x < h.x1 && z > h.z0 && z < h.z1)

  it('no vein sits in lava, a frozen sea or a bog lake (you must be able to stand and swing)', () => {
    for (const floor of [7, 8, 9]) {
      const w = buildDungeonWorld(floor)
      for (const v of w.veins) {
        expect(inHazard(w.hazards, v.x, v.z), `floor ${floor} ${v.id} in a hazard`).toBe(false)
        expect(inHazard(w.slowZones, v.x, v.z), `floor ${floor} ${v.id} in a slow zone`).toBe(false)
      }
    }
  })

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
