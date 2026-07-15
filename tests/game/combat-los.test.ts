import { describe, it, expect } from 'vitest'
import { segmentBlocked, type Aabb } from '@/dream/worldKit'

/** Combat line-of-sight: you can't hit — or be hit — through a solid wall. */
describe('combat line-of-sight', () => {
  const wall: Aabb = { x0: -1, z0: 4, x1: 1, z1: 5 } // a wall slab spanning z 4..5

  it('blocks a strike that crosses a wall between attacker and target', () => {
    expect(segmentBlocked(0, 0, 0, 8, [wall])).toBe(true) // wall sits between (0,0) and (0,8)
  })

  it('allows a strike with a clear line of sight', () => {
    expect(segmentBlocked(0, 0, 0, 3, [wall])).toBe(false) // both in front of the wall
    expect(segmentBlocked(5, 0, 5, 8, [wall])).toBe(false) // off to the side of the wall
  })

  it('ignores overhead-only colliders (e.g. upper-floor railings)', () => {
    const rail: Aabb = { x0: -1, z0: 4, x1: 1, z1: 5, y0: 2.6, y1: 3.6 }
    expect(segmentBlocked(0, 0, 0, 8, [rail])).toBe(false)
  })

  it('does not block when merely grazing a wall corner', () => {
    // segment passing just outside the wall's corner (inset tolerance)
    expect(segmentBlocked(-3, 5.02, 3, 5.02, [wall])).toBe(false)
  })
})
