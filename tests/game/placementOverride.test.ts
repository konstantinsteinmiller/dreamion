import { describe, it, expect } from 'vitest'
import {
  applyPlacementOverride,
  diffPlacements,
  type Placement,
  type EditorPlacementOverride
} from '@/game/systems/levelEditor'

// The pristine, hand-authored town defaults (a small stand-in for WORLD_PLACEMENTS_BASE).
const BASE: Placement[] = [
  { propId: 'kitchenCounter', x: 10, z: 9.9, rot: 0, seedId: 'tv-bar1' },
  { propId: 'barrel', x: 11.7, z: 9.7, rot: 0, seedId: 'tv-keg1' },
  { propId: 'tapestry', x: 12, z: 9.4, rot: 0, seedId: 'tv-crest' }
]

/** Simulate a persist: mint has already run in the editor, so player-placed props
 *  carry `ed-` ids. We diff the live scene against the pristine base and pack the
 *  result the way `buildSceneOverride` does. */
const overrideFrom = (live: Placement[], removed: string[], version: number): EditorPlacementOverride => {
  const d = diffPlacements(live, BASE, removed)
  return { version, added: d.added, moved: d.moved, removed: d.deleted.map((x) => x.seedId!).filter(Boolean) }
}

describe('applyPlacementOverride — merges editor edits over the pristine base', () => {
  it('with no override, returns the base unchanged', () => {
    expect(applyPlacementOverride(BASE, null)).toEqual(BASE)
  })

  it('appends a player-placed prop (the woodworking-bench case)', () => {
    const bench: Placement = { propId: 'woodworkBench', x: 14, z: 8, rot: 0, seedId: 'ed-woodworkbench-1' }
    const ov = overrideFrom([...BASE, bench], [], 14)
    const merged = applyPlacementOverride(BASE, ov)
    expect(merged).toHaveLength(4)
    expect(merged.find((p) => p.seedId === 'ed-woodworkbench-1')).toMatchObject({ propId: 'woodworkBench', x: 14, z: 8 })
  })

  it('replaces a moved base default in place (no duplicate)', () => {
    const moved = BASE.map((p) => (p.seedId === 'tv-keg1' ? { ...p, x: 20, z: 5 } : p))
    const ov = overrideFrom(moved, [], 14)
    const merged = applyPlacementOverride(BASE, ov)
    expect(merged).toHaveLength(3)
    expect(merged.find((p) => p.seedId === 'tv-keg1')).toMatchObject({ x: 20, z: 5 })
  })

  it('drops a deleted (tombstoned) base default', () => {
    const live = BASE.filter((p) => p.seedId !== 'tv-crest')
    const ov = overrideFrom(live, ['tv-crest'], 14)
    const merged = applyPlacementOverride(BASE, ov)
    expect(merged.map((p) => p.seedId)).not.toContain('tv-crest')
    expect(merged).toHaveLength(2)
  })

  it('never doubles an added prop when a stale override is re-applied', () => {
    const bench: Placement = { propId: 'woodworkBench', x: 14, z: 8, rot: 0, seedId: 'ed-woodworkbench-1' }
    const ov = overrideFrom([...BASE, bench], [], 14)
    // apply twice (as if two browsers seeded, or a re-persist happened)
    const once = applyPlacementOverride(BASE, ov)
    const twice = applyPlacementOverride(BASE, ov)
    expect(once).toEqual(twice)
    expect(once.filter((p) => p.seedId === 'ed-woodworkbench-1')).toHaveLength(1)
  })

  it('is IDEMPOTENT across a move of a previously-added prop — the prop is never lost', () => {
    // This is the exact class of bug that lost the user's edits: an added prop,
    // then moved, must still be present after the round trip.
    const bench: Placement = { propId: 'woodworkBench', x: 14, z: 8, rot: 0, seedId: 'ed-woodworkbench-1' }

    // Persist 1: add the bench.
    const ov1 = overrideFrom([...BASE, bench], [], 14)
    const merged1 = applyPlacementOverride(BASE, ov1)
    expect(merged1.find((p) => p.seedId === 'ed-woodworkbench-1')).toBeTruthy()

    // Persist 2: the SAME bench (same ed- id) now at a new spot. Because the
    // override is always diffed against the PRISTINE base (which has no ed- ids),
    // the moved bench is still classified as `added`, so it survives.
    const benchMoved: Placement = { ...bench, x: 30, z: 12 }
    const ov2 = overrideFrom([...BASE, benchMoved], [], 15)
    const merged2 = applyPlacementOverride(BASE, ov2)
    const found = merged2.find((p) => p.seedId === 'ed-woodworkbench-1')
    expect(found).toMatchObject({ x: 30, z: 12 })
    expect(merged2).toHaveLength(4)
  })

  it('a persist raises the seed version so every browser re-seeds', () => {
    const bench: Placement = { propId: 'woodworkBench', x: 14, z: 8, rot: 0, seedId: 'ed-woodworkbench-1' }
    const ov = overrideFrom([...BASE, bench], [], 14)
    expect(ov.version).toBe(14)
    expect(ov.added).toHaveLength(1)
  })
})
