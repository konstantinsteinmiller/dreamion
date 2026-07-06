// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest'
import { __resetEpicState } from '@/use/useEpicState'
import { resetPlayerStats, playerStats, setAttribute } from '@/game/stats'
import {
  grantXp,
  xpToNextLevel,
  lpCostPerPoint,
  trainingCost,
  train,
  learnCircle
} from '@/game/systems/progression'

/** P5 acceptance: the LP economy matches the design doc EXACTLY. */

beforeEach(() => {
  __resetEpicState()
  resetPlayerStats()
})

describe('XP / level-ups', () => {
  it('level L→L+1 costs 500×(L+1) XP and grants exactly 10 LP', () => {
    expect(xpToNextLevel(0)).toBe(500)
    expect(xpToNextLevel(1)).toBe(1000)
    expect(grantXp(500)).toBe(1)
    expect(playerStats.value.level).toBe(1)
    expect(playerStats.value.lp).toBe(10)
    expect(playerStats.value.xp).toBe(0)
  })

  it('multi-level grants stack (500+1000 = 2 levels → 20 LP)', () => {
    grantXp(1500)
    expect(playerStats.value.level).toBe(2)
    expect(playerStats.value.lp).toBe(20)
  })
})

describe('LP tier table', () => {
  it('matches the doc tiers', () => {
    expect(lpCostPerPoint(10)).toBe(1)
    expect(lpCostPerPoint(29)).toBe(1)
    expect(lpCostPerPoint(30)).toBe(2)
    expect(lpCostPerPoint(59)).toBe(2)
    expect(lpCostPerPoint(60)).toBe(3)
    expect(lpCostPerPoint(89)).toBe(3)
    expect(lpCostPerPoint(90)).toBe(4)
    expect(lpCostPerPoint(119)).toBe(4)
    expect(lpCostPerPoint(120)).toBe(5)
    expect(lpCostPerPoint(300)).toBe(5)
  })

  it('bundles price at the START tier (documented threshold leap)', () => {
    // at 29, a +5 bundle costs 5×1 = 5 LP and lands on 34
    expect(trainingCost(29, 5)).toBe(5)
    // single steps across the boundary: 29→30 costs 1, 30→31 costs 2
    expect(trainingCost(29, 1)).toBe(1)
    expect(trainingCost(30, 1)).toBe(2)
  })
})

describe('train()', () => {
  it('threshold leap end-to-end: STR 29 + bundle → 34 for 5 LP', () => {
    setAttribute('strength', 29)
    setAttribute('lp', 10)
    const res = train('strength', 5, 200)
    expect(res).toEqual({ ok: true, cost: 5, newValue: 34 })
    expect(playerStats.value.strength).toBe(34)
    expect(playerStats.value.lp).toBe(5)
  })

  it('rejects without LP and at the trainer cap', () => {
    setAttribute('lp', 0)
    expect(train('strength', 1, 200)).toEqual({ ok: false, reason: 'noLp' })
    setAttribute('lp', 10)
    setAttribute('strength', 60)
    expect(train('strength', 1, 60)).toEqual({ ok: false, reason: 'capReached' })
  })

  it('permanent potions push future training tiers (doc optimization)', () => {
    setAttribute('strength', 28)
    setAttribute('lp', 20)
    // +3 permanent elixir first → base 31 → next point costs 2 instead of 1
    setAttribute('strength', 31)
    expect(train('strength', 1, 200)).toMatchObject({ ok: true, cost: 2 })
  })

  it('trains weapon skills with the same tiers', () => {
    setAttribute('lp', 10)
    // weapon skills start at 10; +5 at tier 1 (10-29) costs 5 LP → 15
    const res = train('oneHand', 5, 100)
    expect(res).toMatchObject({ ok: true, cost: 5, newValue: 15 })
    expect(playerStats.value.skills.oneHand).toBe(15)
  })
})

describe('magic circles', () => {
  it('flat-cost circle learning with trainer cap', () => {
    setAttribute('lp', 25)
    expect(learnCircle(10, 2)).toMatchObject({ ok: true, newValue: 1 })
    expect(learnCircle(10, 2)).toMatchObject({ ok: true, newValue: 2 })
    expect(learnCircle(10, 2)).toEqual({ ok: false, reason: 'capReached' })
    expect(playerStats.value.magicCircle).toBe(2)
    expect(playerStats.value.lp).toBe(5)
  })
})
