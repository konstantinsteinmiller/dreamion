// @vitest-environment jsdom
import { describe, it, expect } from 'vitest'
import { svmGainAt, svmVolumeMultiplier, SVM_DIALOGUE_DUCK } from '@/game/systems/speech'
import { svmSubtitleVisible, SVM_SUBTITLE_RANGE, type ActiveSvm } from '@/game/systems/svm'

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

describe('SVM subtitle distance gate', () => {
  const positional: ActiveSvm = { id: 'SVM_HERALD_01', text: 'Hear ye!', speaker: 'Herald', x: 100, z: 50 }

  it('range constant is 10 m', () => {
    expect(SVM_SUBTITLE_RANGE).toBe(10)
  })

  it('shows a positional bark when the player is within 10 m', () => {
    expect(svmSubtitleVisible(positional, { x: 100, z: 50 })).toBe(true) // on top
    expect(svmSubtitleVisible(positional, { x: 108, z: 50 })).toBe(true) // 8 m
    expect(svmSubtitleVisible(positional, { x: 100, z: 60 })).toBe(true) // exactly 10 m (inclusive)
    expect(svmSubtitleVisible(positional, { x: 106, z: 58 })).toBe(true) // 10 m diagonal
  })

  it('hides a positional bark when the player is beyond 10 m', () => {
    expect(svmSubtitleVisible(positional, { x: 111, z: 50 })).toBe(false) // 11 m
    expect(svmSubtitleVisible(positional, { x: 100, z: 70 })).toBe(false) // 20 m
    expect(svmSubtitleVisible(positional, { x: 200, z: 150 })).toBe(false) // far
  })

  it('always shows a non-positional bark (no x/z), regardless of player distance', () => {
    const nonPositional: ActiveSvm = { id: 'SVM_HERO_HIT', text: 'Take that!', speaker: '' }
    expect(svmSubtitleVisible(nonPositional, { x: 0, z: 0 })).toBe(true)
    expect(svmSubtitleVisible(nonPositional, { x: 9999, z: 9999 })).toBe(true)
    expect(svmSubtitleVisible(nonPositional, null)).toBe(true)
    // partial position (only x) is treated as non-positional → always shows
    expect(svmSubtitleVisible({ ...nonPositional, x: 5 }, { x: 9999, z: 9999 })).toBe(true)
  })

  it('shows when there is no active SVM-independent player fix (unknown player) rather than hiding', () => {
    // player position unavailable → err on the side of showing the line
    expect(svmSubtitleVisible(positional, null)).toBe(true)
    expect(svmSubtitleVisible(positional, undefined)).toBe(true)
  })

  it('returns false when there is no active SVM', () => {
    expect(svmSubtitleVisible(null, { x: 0, z: 0 })).toBe(false)
  })
})
