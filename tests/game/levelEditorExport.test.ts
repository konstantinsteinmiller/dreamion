// @vitest-environment jsdom
import { describe, it, expect } from 'vitest'
import { buildPlacementSource, mintSeedIds, placementLine } from '@/game/systems/levelEditor'
import type { Placement } from '@/game/systems/levelEditor'
import { WORLD_PLACEMENTS } from '@/dream/worldFurnishings'

/**
 * The level editor's EXPORT is the bridge between "I moved a shelf in my
 * browser" and "every player sees the shelf moved": it prints the live scene
 * back out as worldFurnishings.ts source. That makes its output a COMPILER
 * TARGET — if the emitted text does not evaluate back to the same scene, the
 * export silently ships a different world than the one that was authored, and
 * nothing throws. So the load-bearing test here is a round trip: emit source,
 * evaluate it with the real helpers, compare.
 */

const HALF = Math.PI / 2
const N = Math.PI
const S = 0
const E = HALF
const W = -HALF
const GUILD_MEZZ_Y = 3.9

// The exact helpers worldFurnishings.ts defines — the emitted lines are pasted
// into a file where these are in scope, so the round trip must use the same ones.
const p = (propId: string, x: number, z: number, rot: number, seedId: string): Placement => ({ propId, x, z, rot, seedId })
const pm = (propId: string, x: number, z: number, rot: number, seedId: string): Placement => ({ propId, x, z, rot, seedId, y: GUILD_MEZZ_Y })

/** Evaluate an emitted `export const WORLD_PLACEMENTS: Placement[] = [...]`
 *  block the way the TypeScript file would: pull out the array literal and run
 *  it with the helpers + angle constants in scope. */
const evalExportedArray = (text: string): Placement[] => {
  const open = text.indexOf('= [')
  expect(open, 'the export has no WORLD_PLACEMENTS array literal').toBeGreaterThan(-1)
  const body = text.slice(open + 2, text.lastIndexOf(']') + 1)
  // strip the `: Placement[]` type annotation is unnecessary — we sliced from `[`
  const fn = new Function('p', 'pm', 'HALF', 'N', 'S', 'E', 'W', `return ${body}`)
  return fn(p, pm, HALF, N, S, E, W) as Placement[]
}

/** Yaw is only meaningful mod 2π (`node.rotation.y`), and the exporter wraps to
 *  (−π, π] so a turn past a cardinal still prints as that cardinal. Wrap both
 *  sides before comparing, or the round trip would flag 4.1888 vs −2.0944 —
 *  the same facing — as a difference. */
const wrap = (a: number): number => { const x = ((a % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2); return x > Math.PI ? x - Math.PI * 2 : x }

/** The exporter rounds to the centimetre, so the round-trip fixture must be
 *  compared against its own rounded self, not the raw floats. */
const rounded = (pl: Placement): Placement => {
  const out: Placement = {
    propId: pl.propId,
    x: Math.round(pl.x * 100) / 100 + 0,
    z: Math.round(pl.z * 100) / 100 + 0,
    rot: Math.round(wrap(pl.rot) * 10000) / 10000 + 0,
    seedId: pl.seedId
  }
  if (pl.y !== undefined && Math.round(pl.y * 100) / 100 !== 0) out.y = Math.round(pl.y * 100) / 100 + 0
  if (pl.solid !== undefined) out.solid = pl.solid
  return out
}
/** Compare ignoring order (the exporter groups by prop, so line order changes). */
const byKey = (list: Placement[]): Record<string, Placement> =>
  Object.fromEntries(list.map((pl) => [pl.seedId!, rounded(pl)]))

describe('level editor · export round trip', () => {
  it('emitted source evaluates back to the same scene', () => {
    // a scene covering every emit path: ground floor, guild mezzanine (pm), an
    // arbitrary upper storey (no helper → descriptor literal), a forced solid
    // flag, all four cardinals, and an off-cardinal wheel angle.
    const live: Placement[] = [
      p('bookshelf', 12.4137, -3.2049, HALF, 'tv-shelf1'),
      p('stool', 11.0, 12.3, S, 'tv-s1a'),
      p('barrel', -8.5, 19.25, N, 'tv-keg1'),
      p('crate', 3.4, -34.0, W, 'ed-crate-1'),
      p('cresset', 0.005, 0.004, E, 'ed-cresset-1'), // rounds to 0 / 0
      { propId: 'chair', x: 5.5, z: -44.2, rot: 0.7854, seedId: 'ed-chair-1' }, // off-cardinal
      pm('roundTable', 8.2, -48.6, S, 'g-mezz-t1'), // guild mezzanine → pm()
      { propId: 'lectern', x: -28.1, z: -57.9, rot: 2.1, seedId: 'mt-3-lectern', y: 6 }, // no helper
      { propId: 'rug', x: 1.0, z: 2.0, rot: S, seedId: 'ed-rug-1', solid: false }
    ]

    const { text } = buildPlacementSource({
      scene: 'world', live, defaults: [], version: 12, removed: [], mode: 'all'
    })
    const back = evalExportedArray(text)

    expect(back).toHaveLength(live.length)
    expect(byKey(back)).toEqual(byKey(live))
  })

  it('re-exporting the round-tripped scene is byte-identical (idempotent)', () => {
    // If a re-export drifted, every export cycle would produce a fresh diff and
    // the version bump would churn the world for no reason.
    const live: Placement[] = [
      p('bookshelf', 12.4137, -3.2049, HALF, 'tv-shelf1'),
      p('crate', 3.4, -34.0, W, 'ed-crate-1'),
      pm('roundTable', 8.2, -48.6, S, 'g-mezz-t1')
    ]
    const opts = { scene: 'world', defaults: [], version: 12, removed: [], mode: 'all' as const }
    const first = buildPlacementSource({ ...opts, live }).text
    const second = buildPlacementSource({ ...opts, live: evalExportedArray(first) }).text
    expect(second).toBe(first)
  })

  it('prints the real worldFurnishings vocabulary', () => {
    expect(placementLine(p('bookshelf', 12.4, -3.2, HALF, 'tv-shelf1'))).toBe(`p('bookshelf', 12.4, -3.2, HALF, 'tv-shelf1'),`)
    expect(placementLine(p('stool', 11, 12.3, S, 'tv-s1a'))).toBe(`p('stool', 11, 12.3, S, 'tv-s1a'),`)
    expect(placementLine(p('barrel', -8.5, 19.25, N, 'k'))).toBe(`p('barrel', -8.5, 19.25, N, 'k'),`)
    // W is *defined* as −HALF in worldFurnishings, and the two are the same
    // value, so the exporter prints the arithmetic form rather than guessing.
    expect(placementLine(p('crate', 3.4, -34, W, 'k'))).toBe(`p('crate', 3.4, -34, -HALF, 'k'),`)
    expect(placementLine(pm('roundTable', 8.2, -48.6, S, 'k'))).toBe(`pm('roundTable', 8.2, -48.6, S, 'k'),`)
    // a full turn past a cardinal still prints as that cardinal, not 4.7124
    expect(placementLine(p('crate', 0, 0, W + Math.PI * 2, 'k'))).toBe(`p('crate', 0, 0, -HALF, 'k'),`)
    // −0 never leaks into the source
    expect(placementLine(p('crate', -0.001, -0.001, S, 'k'))).toBe(`p('crate', 0, 0, S, 'k'),`)
  })

  it('a full export of the SHIPPED defaults round-trips unchanged', () => {
    // The strongest available fixture: the real 200-odd town placements, incl.
    // the mage tower's polar tp() output and the guild mezzanine.
    const { text } = buildPlacementSource({
      scene: 'world', live: WORLD_PLACEMENTS, defaults: [], version: 12, removed: [], mode: 'all'
    })
    const back = evalExportedArray(text)
    expect(back).toHaveLength(WORLD_PLACEMENTS.length)
    expect(byKey(back)).toEqual(byKey(WORLD_PLACEMENTS))
  })
})

describe('level editor · export delta', () => {
  const defaults: Placement[] = [
    p('bookshelf', 12.4, -3.2, HALF, 'tv-shelf1'),
    p('stool', 11, 12.3, S, 'tv-s1a'),
    p('cresset', 9.9, 15.9, S, 'tv-light1')
  ]

  it('classifies added / moved / deleted against the shipped defaults', () => {
    const live: Placement[] = [
      p('bookshelf', 12.4, -3.2, HALF, 'tv-shelf1'), // untouched
      p('stool', 11.6, 12.9, E, 'tv-s1a'), // moved + turned
      p('crate', 2, 3, S, 'ed-crate-1') // player-placed, id already minted
      // tv-light1 deleted
    ]
    const r = buildPlacementSource({ scene: 'world', live, defaults, version: 12, removed: ['tv-light1'], mode: 'delta' })
    expect({ added: r.added, moved: r.moved, deleted: r.deleted }).toEqual({ added: 1, moved: 1, deleted: 1 })
    expect(r.text).toContain(`p('crate', 2, 3, S, 'ed-crate-1'),`)
    expect(r.text).toContain(`p('stool', 11.6, 12.9, HALF, 'tv-s1a'),`)
    // a deletion is spelled as "remove the source line", commented out so the
    // block can't be pasted in by accident
    expect(r.text).toContain(`  // p('cresset', 9.9, 15.9, S, 'tv-light1'),`)
    expect(r.text).toContain('WORLD_FURNISH_VERSION = 13')
    // an untouched default is not restated
    expect(r.text).not.toContain(`'tv-shelf1'`)
  })

  it('never reports an un-tombstoned missing default as a deletion', () => {
    // A default absent because THIS browser's seed version is stale is a stale
    // save, not an edit — reporting it as deleted would delete a prop from the
    // shipped world that the author never touched.
    const live = [defaults[0]!, defaults[1]!]
    const r = buildPlacementSource({ scene: 'world', live, defaults, version: 12, removed: [], mode: 'delta' })
    expect(r.deleted).toBe(0)
    expect(r.text).toContain('seed version is stale')
    expect(r.text).toContain('tv-light1')
  })

  it('a scene equal to the defaults exports nothing', () => {
    const r = buildPlacementSource({ scene: 'world', live: [...defaults], defaults, version: 12, removed: [], mode: 'delta' })
    expect({ added: r.added, moved: r.moved, deleted: r.deleted }).toEqual({ added: 0, moved: 0, deleted: 0 })
    expect(r.text).toContain('No differences')
  })

  it('sub-centimetre jitter is not a move', () => {
    const live = defaults.map((d) => ({ ...d, x: d.x + 0.0004, z: d.z - 0.0004 }))
    expect(buildPlacementSource({ scene: 'world', live, defaults, version: 12, removed: [], mode: 'delta' }).moved).toBe(0)
  })
})

describe('level editor · seedId minting', () => {
  it('mints stable, unique, readable ids that never collide with the shipped ones', () => {
    const taken = new Set(WORLD_PLACEMENTS.map((pl) => pl.seedId!))
    const live: Placement[] = [
      { propId: 'bookshelf', x: 1, z: 2, rot: 0 },
      { propId: 'bookshelf', x: 5, z: 2, rot: 0 },
      { propId: 'shopSign-trader', x: 3, z: 4, rot: 0 }
    ]
    expect(mintSeedIds(live, taken)).toBe(3)
    const ids = live.map((pl) => pl.seedId)
    expect(ids).toEqual(['ed-bookshelf-1', 'ed-bookshelf-2', 'ed-shopsign-trader-1'])
    for (const id of ids) expect(WORLD_PLACEMENTS.some((pl) => pl.seedId === id)).toBe(false)
  })

  it('leaves an already-minted id alone, so a re-export is stable', () => {
    const live: Placement[] = [
      p('bookshelf', 1, 2, S, 'ed-bookshelf-7'),
      { propId: 'bookshelf', x: 5, z: 2, rot: 0 }
    ]
    expect(mintSeedIds(live, new Set(['ed-bookshelf-7']))).toBe(1)
    expect(live[0]!.seedId).toBe('ed-bookshelf-7') // untouched
    expect(live[1]!.seedId).toBe('ed-bookshelf-1') // next free, not a clash
  })

  it('skips ids reserved by a tombstone', () => {
    // recycling a tombstoned id would make the new prop invisible to every
    // player still carrying the old deletion.
    const live: Placement[] = [{ propId: 'crate', x: 1, z: 1, rot: 0 }]
    mintSeedIds(live, new Set(['ed-crate-1', 'ed-crate-2']))
    expect(live[0]!.seedId).toBe('ed-crate-3')
  })

  it('mint order is positional, not insertion order, so a fresh mint is reproducible', () => {
    const mk = (): Placement[] => [
      { propId: 'crate', x: 9, z: 0, rot: 0 },
      { propId: 'crate', x: 1, z: 0, rot: 0 },
      { propId: 'crate', x: 5, z: 0, rot: 0 }
    ]
    const a = mk(); mintSeedIds(a, new Set())
    const b = [mk()[2]!, mk()[0]!, mk()[1]!]; mintSeedIds(b, new Set())
    const posOf = (l: Placement[], id: string): number => l.find((pl) => pl.seedId === id)!.x
    for (const id of ['ed-crate-1', 'ed-crate-2', 'ed-crate-3']) expect(posOf(a, id)).toBe(posOf(b, id))
  })
})
