import { describe, it, expect } from 'vitest'
import { rotSurface } from '@/dream/g2props/housing'
import type { WalkSurface } from '@/dream/worldKit'

// a ramp running along +z: low at z0, high at z1
const ramp: WalkSurface = { x0: 4, z0: 0, x1: 6, z1: 5, yAt0: 3, yAt1: 0, axis: 'z' }

describe('rotSurface — villa walk surfaces follow a cardinal placement', () => {
  it('rot 0 is an offset only (axis + heights unchanged)', () => {
    const s = rotSurface(ramp, 10, 20, 0)
    expect(s).toMatchObject({ x0: 14, z0: 20, x1: 16, z1: 25, axis: 'z', yAt0: 3, yAt1: 0 })
  })

  it('a 90° turn swaps the slope onto the x axis and keeps the high/low ends', () => {
    const s = rotSurface(ramp, 0, 0, Math.PI / 2)
    expect(s.axis).toBe('x')
    // the z-span [0,5] rotates onto x; the high end (yAt0 at z0) stays attached to
    // whichever world corner z0 mapped to — heights must still bracket 0..3
    expect(Math.min(s.yAt0, s.yAt1)).toBe(0)
    expect(Math.max(s.yAt0, s.yAt1)).toBe(3)
    // the x-span [4,6] rotates onto z (width preserved)
    expect(Math.round(s.z1 - s.z0)).toBe(2)
    expect(Math.round(s.x1 - s.x0)).toBe(5)
  })

  it('a flat slab stays flat under any turn', () => {
    const slab: WalkSurface = { x0: -3, z0: -2, x1: 3, z1: 2, yAt0: 3.5, yAt1: 3.5, axis: 'x' }
    const s = rotSurface(slab, 0, 0, Math.PI / 2)
    expect(s.yAt0).toBe(3.5)
    expect(s.yAt1).toBe(3.5)
  })
})
