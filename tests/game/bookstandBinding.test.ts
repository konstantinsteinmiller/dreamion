import { describe, it, expect } from 'vitest'
import {
  applyPlacementOverride,
  diffPlacements,
  placementLine,
  type Placement,
  type EditorPlacementOverride
} from '@/game/systems/levelEditor'

// A bookstand is a `lectern` placement carrying a `bookId`. The binding must
// survive the editor→code round trip (Save to code) and re-binding must count as
// an edit, or a mapper's book choice would silently vanish.

describe('bookstand book binding — persistence & serialization', () => {
  it('carries bookId through an added editor placement (Save to code)', () => {
    const base: Placement[] = []
    const stand: Placement = { propId: 'lectern', x: 5, z: 5, rot: 0, seedId: 'ed-lectern-1', bookId: 'bookWorld' }
    const ov: EditorPlacementOverride = { version: 15, added: [stand], moved: [], removed: [] }
    const merged = applyPlacementOverride(base, ov)
    expect(merged).toHaveLength(1)
    expect(merged[0]!.bookId).toBe('bookWorld')
  })

  it('re-binding a base bookstand counts as a MOVED edit (not silently dropped)', () => {
    const base: Placement[] = [{ propId: 'lectern', x: 1, z: 1, rot: 0, seedId: 'gd-bookstand', bookId: 'bookWorld' }]
    const live: Placement[] = [{ propId: 'lectern', x: 1, z: 1, rot: 0, seedId: 'gd-bookstand', bookId: 'bookDescents' }]
    const d = diffPlacements(live, base, [])
    expect(d.moved).toHaveLength(1)
    expect(d.moved[0]!.bookId).toBe('bookDescents')
    // and the merge applies the new book in place, no duplicate
    const ov: EditorPlacementOverride = { version: 15, added: [], moved: d.moved, removed: [] }
    const merged = applyPlacementOverride(base, ov)
    expect(merged).toHaveLength(1)
    expect(merged[0]!.bookId).toBe('bookDescents')
  })

  it('clearing the book (decorative again) is an edit and drops the binding', () => {
    const base: Placement[] = [{ propId: 'lectern', x: 1, z: 1, rot: 0, seedId: 'gd-bookstand', bookId: 'bookWorld' }]
    const live: Placement[] = [{ propId: 'lectern', x: 1, z: 1, rot: 0, seedId: 'gd-bookstand' }]
    const d = diffPlacements(live, base, [])
    expect(d.moved).toHaveLength(1)
    expect(d.moved[0]!.bookId).toBeUndefined()
  })

  it('serializes bookId as a full descriptor (not the p() short form)', () => {
    const line = placementLine({ propId: 'lectern', x: 3, z: 4, rot: 0, seedId: 'ed-lectern-2', bookId: 'bookWorld' })
    expect(line).toContain("bookId: 'bookWorld'")
    expect(line.startsWith('p(')).toBe(false)
  })
})
