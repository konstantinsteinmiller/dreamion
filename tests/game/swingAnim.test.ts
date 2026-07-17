import { describe, it, expect } from 'vitest'
import { swingPose, SWING_MS, GUARD_SHOULDER } from '@/dream/swingAnim'

describe('swing pose curve', () => {
  it('starts and ends at guard, and is inactive past the end', () => {
    expect(swingPose(0).shoulder).toBeCloseTo(GUARD_SHOULDER, 3)
    expect(swingPose(1).shoulder).toBeCloseTo(GUARD_SHOULDER, 3)
    expect(swingPose(0).active).toBe(true)
    expect(swingPose(1).active).toBe(false)
    expect(swingPose(1.5).shoulder).toBeCloseTo(GUARD_SHOULDER, 3) // clamps
  })

  it('cocks UP before it strikes DOWN (anticipation exists)', () => {
    const cock = swingPose(0.26).shoulder
    const strike = swingPose(0.5).shoulder
    expect(cock).toBeGreaterThan(1.0) // raised over the shoulder
    expect(strike).toBeLessThan(-0.6) // swept down and forward
    // a decisive ~120° arc — big enough to read as a cut, tight enough not to windmill
    expect(cock - strike).toBeGreaterThan(1.8)
    expect(cock - strike).toBeLessThan(2.6)
  })

  it('the strike is the fast part — most angular travel in the contact window', () => {
    const seg = (a: number, b: number) => Math.abs(swingPose(b).shoulder - swingPose(a).shoulder)
    const cockToStrike = seg(0.24, 0.5) // 0.26 of time
    const recover = seg(0.62, 1.0) // 0.38 of time
    // the strike covers more angle in less time than the recovery → it is faster
    expect(cockToStrike / 0.26).toBeGreaterThan((recover / 0.38) * 1.5)
  })

  it('body coils back on the cock, drives forward through the strike', () => {
    expect(swingPose(0.24).lean).toBeLessThan(0) // coiled back
    expect(swingPose(0.5).lean).toBeGreaterThan(0.8) // forward at contact
    expect(swingPose(0.5).step).toBeGreaterThan(0.8) // weight planted
  })

  it('the wrist snaps through contact (tip leads)', () => {
    expect(swingPose(0.42).wrist).toBeGreaterThan(0) // loaded (blade lags)
    expect(swingPose(0.54).wrist).toBeLessThan(-0.3) // snapped through
  })

  it('is continuous — no jumps between sampled frames', () => {
    let prev = swingPose(0).shoulder
    for (let i = 1; i <= 100; i++) {
      const s = swingPose(i / 100).shoulder
      expect(Math.abs(s - prev)).toBeLessThan(0.35) // no discontinuity
      prev = s
    }
  })

  it('SWING_MS is a sane duration', () => {
    expect(SWING_MS).toBeGreaterThan(300)
    expect(SWING_MS).toBeLessThan(700)
  })
})
