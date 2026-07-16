// @vitest-environment jsdom
import { describe, it, expect } from 'vitest'
import { buildDreamisWorld } from '@/dream/dreamisWorld'
import { WORLD_PLACEMENTS } from '@/dream/worldFurnishings'
import { PROP_COLLIDERS } from '@/game/systems/levelEditor'
import { ALL_G2_PROPS } from '@/dream/g2props'
import type { Aabb } from '@/dream/worldKit'

/**
 * Editor PLACEMENTS vs the world's built geometry.
 *
 * `validateWorld`'s `findOverlaps` structurally cannot catch this class of bug:
 * it only sees `world.colliders`, and a seeded placement's collider is not
 * created until `spawnPlacement` runs in the scene at runtime — long after the
 * world was built. So a market stall could sit inside the tavern for as long as
 * it liked and every existing check stayed green.
 *
 * This reproduces `spawnPlacement`'s box math (levelEditor.ts) against the town's
 * static geometry and fails on any prop sunk into a wall.
 */

/** The world-space AABB a placement will occupy — the exact rotation math from
 *  `spawnPlacement`: a rotated box's extents are hw·|cos| + hd·|sin| etc. */
const placementBox = (propId: string, x: number, z: number, rot: number): Aabb | null => {
  const c = PROP_COLLIDERS[propId]
  if (!c) return null
  const co = Math.abs(Math.cos(rot)), si = Math.abs(Math.sin(rot))
  const ew = c.hw * co + c.hd * si
  const ed = c.hd * co + c.hw * si
  return { x0: x - ew, z0: z - ed, x1: x + ew, z1: z + ed }
}

/** A wall: long and thin, or explicitly declared (curved shells). Mirrors
 *  `validateWorld.isWallLike` — kept in step with it deliberately. */
const isWall = (c: Aabb): boolean => {
  if (c.wall) return true
  const w = c.x1 - c.x0, d = c.z1 - c.z0
  const mx = Math.max(w, d), mn = Math.min(w, d)
  return mx >= 3 && mx >= mn * 3
}

const overlap = (a: Aabb, b: Aabb): { x: number; z: number } | null => {
  const px = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)
  const pz = Math.min(a.z1, b.z1) - Math.max(a.z0, b.z0)
  return px > 0 && pz > 0 ? { x: px, z: pz } : null
}

const fmt = (c: Aabb): string =>
  `(${((c.x0 + c.x1) / 2).toFixed(1)},${((c.z0 + c.z1) / 2).toFixed(1)} ${(c.x1 - c.x0).toFixed(1)}x${(c.z1 - c.z0).toFixed(1)})`

/** How far a prop may sink into a wall before it reads as a bug. Furniture is
 *  MEANT to stand flush against walls, and the boxes are rectangular
 *  approximations of round/irregular art, so a few centimetres of slop is
 *  normal. A quarter of a metre is not — that is the prop visibly inside the
 *  masonry. Same spirit as findOverlaps' own `minPen = 0.22`. */
const MAX_SINK = 0.25

describe('seeded placements do not penetrate the world', () => {
  const world = buildDreamisWorld()
  const walls = world.colliders.filter(isWall)

  it('no placement is sunk into a wall', () => {
    const bad: string[] = []
    for (const pl of WORLD_PLACEMENTS) {
      if (pl.solid === false) continue // explicitly non-colliding decor
      const box = placementBox(pl.propId, pl.x, pl.z, pl.rot)
      if (!box) continue // no collider table entry = passable clutter
      // A placement on an upper floor (guild mezzanine / mage-tower storeys)
      // cannot be judged against full-height ground walls in 2D.
      if (pl.y !== undefined && pl.y > 0.5) continue
      for (const w of walls) {
        const o = overlap(box, w)
        if (!o) continue
        const sink = Math.min(o.x, o.z)
        if (sink > MAX_SINK) {
          bad.push(`${pl.propId} '${pl.seedId}' at (${pl.x},${pl.z}) sinks ${sink.toFixed(2)}m into wall ${fmt(w)}`)
        }
      }
    }
    expect(bad).toEqual([])
  })

  it('no two placements occupy the same space', () => {
    const bad: string[] = []
    const boxes = WORLD_PLACEMENTS.map((pl) => ({ pl, box: placementBox(pl.propId, pl.x, pl.z, pl.rot) }))
      .filter((e) => e.box && e.pl.solid !== false) as Array<{ pl: (typeof WORLD_PLACEMENTS)[number]; box: Aabb }>
    for (let i = 0; i < boxes.length; i++) {
      for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i]!, b = boxes[j]!
        // different storeys never clash
        if ((a.pl.y ?? 0) !== (b.pl.y ?? 0)) continue
        const o = overlap(a.box, b.box)
        if (!o) continue
        const pen = Math.min(o.x, o.z)
        if (pen > MAX_SINK) {
          bad.push(`${a.pl.propId} '${a.pl.seedId}' overlaps ${b.pl.propId} '${b.pl.seedId}' by ${pen.toFixed(2)}m`)
        }
      }
    }
    expect(bad).toEqual([])
  })

  it('every placement names a real prop', () => {
    const ids = new Set(ALL_G2_PROPS.map((p) => p.id))
    const missing = WORLD_PLACEMENTS.filter((p) => !ids.has(p.propId)).map((p) => `${p.propId} '${p.seedId}'`)
    expect(missing).toEqual([])
  })

  /**
   * Forage grows OUTDOORS. A plant inside a house is the same bug class as the
   * market stall — a hand-typed coordinate that happens to land in a footprint —
   * and it is just as invisible to every other check, because a forage spot is
   * only a position until the scene spawns a sprite for it.
   *
   * `buildingRects` is the authority the world itself uses for "is this inside a
   * house" (`inBuilding`), so the test asks the same question the builder does.
   */
  it('no forage spot grows inside a building', () => {
    const bad = world.forage
      .filter((f) => world.buildingRects.some((b) =>
        Math.abs(f.x - b.x) < b.w / 2 && Math.abs(f.z - b.z) < b.d / 2))
      .map((f) => `${f.kind} at (${f.x},${f.z})`)
    expect(bad).toEqual([])
  })

  /**
   * Same bug class as the forage plants, one layer up: a station is a hand-typed
   * coordinate too. Most stations are SUPPOSED to be indoors (the forge is in
   * the smithy, the alchemy bench in the lab), so "inside a building" is only a
   * bug for the one station specified as outdoor work — the woodcutter's bench
   * in the farmhouse yard, whose whole point is that it is out where the stems
   * are. That property is one character away from being lost silently.
   */
  it('the woodworking bench stands outside the farmhouse, and reachable', () => {
    const bench = world.stations.find((s) => s.kind === 'woodwork')
    expect(bench).toBeDefined()
    // the farmhouse: centre (72,-6), 10 × 8 → x[67,77] · z[-10,-2]
    const fh = world.buildingRects.find((b) => Math.abs(b.x - 72) < 0.01 && Math.abs(b.z + 6) < 0.01)
    expect(fh).toBeDefined()
    // a clear metre of standing room between the cottage's south wall and the
    // player's spot at the bench — not merely "not overlapping"
    expect(bench!.z).toBeGreaterThan(fh!.z + fh!.d / 2 + 1)
    // and it is genuinely OUT of the footprint, not just past one wall
    const inside = world.buildingRects.some((b) =>
      Math.abs(bench!.x - b.x) < b.w / 2 && Math.abs(bench!.z - b.z) < b.d / 2)
    expect(inside).toBe(false)
  })

  /**
   * A choppable tree is felled by REMOVING its mesh. If one were ever given a
   * collider, felling it would leave that collider standing as an invisible wall
   * in the middle of the forest — the exact trap `retireVein` avoids by KEEPING
   * a spent seam's rock. The trees carry none, and this is what says so.
   */
  it('no choppable tree has a collider that could outlive it', () => {
    expect(world.trees.length).toBeGreaterThan(0)
    const bad = world.trees
      .filter((t) => world.colliders.some((c) =>
        t.x > c.x0 && t.x < c.x1 && t.z > c.z0 && t.z < c.z1))
      .map((t) => `${t.kind} '${t.id}' at (${t.x.toFixed(1)},${t.z.toFixed(1)})`)
    expect(bad).toEqual([])
  })

  it('no choppable tree grows inside a building', () => {
    const bad = world.trees
      .filter((t) => world.buildingRects.some((b) =>
        Math.abs(t.x - b.x) < b.w / 2 && Math.abs(t.z - b.z) < b.d / 2))
      .map((t) => `${t.kind} '${t.id}' at (${t.x.toFixed(1)},${t.z.toFixed(1)})`)
    expect(bad).toEqual([])
  })
})
