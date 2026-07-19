import { describe, it, expect } from 'vitest'
import { reconcileSeeds } from '@/game/systems/levelEditor'
import type { Placement } from '@/game/systems/levelEditor'

const seed = (propId: string, x: number, z: number, seedId: string): Placement => ({ propId, x, z, rot: 0, seedId })

describe('reconcileSeeds — a version bump must never wipe the player\'s edits', () => {
  const defaults: Placement[] = [seed('crate', 0, 0, 'sm-crate'), seed('barrel', 5, 5, 'sm-barrel')]

  it('KEEPS a moved seeded object at the player\'s transform (the regression)', () => {
    // player moved sm-crate from (0,0) to (9,9)
    const saved: Placement[] = [{ propId: 'crate', x: 9, z: 9, rot: 1, seedId: 'sm-crate' }, seed('barrel', 5, 5, 'sm-barrel')]
    const out = reconcileSeeds(saved, defaults, new Set())
    const crate = out.find((p) => p.seedId === 'sm-crate')!
    expect(crate.x).toBe(9)
    expect(crate.z).toBe(9)
    expect(crate.rot).toBe(1) // NOT reset to the default (0,0,rot0)
  })

  it('DROPS an orphaned seed no longer in the defaults (purges stale cached objects)', () => {
    const saved: Placement[] = [seed('greybox', 3, 3, 'old-greybox'), ...defaults.map((d) => ({ ...d }))]
    const out = reconcileSeeds(saved, defaults, new Set())
    expect(out.some((p) => p.seedId === 'old-greybox')).toBe(false)
    expect(out.some((p) => p.seedId === 'sm-crate')).toBe(true)
  })

  it('ADDS a genuinely-new default the save has never seen', () => {
    const saved: Placement[] = [seed('crate', 0, 0, 'sm-crate')] // missing sm-barrel
    const out = reconcileSeeds(saved, defaults, new Set())
    expect(out.some((p) => p.seedId === 'sm-barrel')).toBe(true)
  })

  it('does NOT resurrect a tombstoned (deliberately deleted) default', () => {
    const saved: Placement[] = [seed('crate', 0, 0, 'sm-crate')]
    const out = reconcileSeeds(saved, defaults, new Set(['sm-barrel']))
    expect(out.some((p) => p.seedId === 'sm-barrel')).toBe(false)
  })

  it('always KEEPS player-placed objects (no seedId)', () => {
    const saved: Placement[] = [{ propId: 'stool', x: 2, z: 2, rot: 0 }, seed('crate', 0, 0, 'sm-crate')]
    const out = reconcileSeeds(saved, defaults, new Set())
    expect(out.some((p) => p.propId === 'stool' && !p.seedId)).toBe(true)
  })
})
