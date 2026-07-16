// @vitest-environment jsdom
import { describe, it, expect } from 'vitest'
import { svmGainAt, svmVolumeMultiplier, SVM_DIALOGUE_DUCK } from '@/game/systems/speech'

describe('SVM local distance attenuation', () => {
  it('is full volume within 5 m of the source', () => {
    expect(svmGainAt(0)).toBe(1)
    expect(svmGainAt(2.5)).toBe(1)
    expect(svmGainAt(5)).toBe(1)
  })

  it('falls off linearly from 5 m to 1% at 30 m', () => {
    expect(svmGainAt(30)).toBeCloseTo(0.01, 5) // 1% at exactly 30 m
    // linear midpoint (17.5 m) sits halfway between 1.0 and 0.01
    expect(svmGainAt(17.5)).toBeCloseTo((1 + 0.01) / 2, 5)
    // monotonic decrease across the ramp
    expect(svmGainAt(10)).toBeGreaterThan(svmGainAt(20))
    expect(svmGainAt(20)).toBeGreaterThan(svmGainAt(29))
  })

  it('is silent beyond 30 m', () => {
    expect(svmGainAt(30.01)).toBe(0)
    expect(svmGainAt(45)).toBe(0)
    expect(svmGainAt(1000)).toBe(0)
  })
})

describe('SVM dialogue ducking', () => {
  it('ducks to 20% while a conversation is open, regardless of distance', () => {
    expect(SVM_DIALOGUE_DUCK).toBe(0.2)
    // close source, dialogue open → 20% of full
    expect(svmVolumeMultiplier(3, true)).toBeCloseTo(0.2, 5)
    // and it still stacks with distance fall-off
    expect(svmVolumeMultiplier(17.5, true)).toBeCloseTo(((1 + 0.01) / 2) * 0.2, 5)
  })

  it('is at full multiplier (no duck) when no conversation is open', () => {
    expect(svmVolumeMultiplier(3, false)).toBe(1)
    expect(svmVolumeMultiplier(17.5, false)).toBeCloseTo((1 + 0.01) / 2, 5)
    expect(svmVolumeMultiplier(40, false)).toBe(0)
  })
})
