// @vitest-environment jsdom
import { describe, it, expect } from 'vitest'
import { meleeDamage, fistDamage, rangedDamage, spellDamage } from '@/game/systems/combat'

/** P3 acceptance: the damage formulas match the design doc EXACTLY. */

const critRoll = () => 0 // roll = 1 → crit whenever skill ≥ 1
const noCritRoll = () => 0.999 // roll = 100 → crit only at skill 100

describe('NotR melee formula', () => {
  it('crit deals full STR + weapon, IGNORING armor', () => {
    expect(meleeDamage({ strength: 50, weaponDamage: 40, skill: 30, resist: 20, ruleset: 'notr', rng: critRoll }))
      .toEqual({ damage: 90, crit: true })
  })

  it('normal hit is INTEGER division by 10', () => {
    // (50 + 40 − 20) / 10 = 7 ; (55 + 44 − 20) / 10 = 7.9 → 7
    expect(meleeDamage({ strength: 50, weaponDamage: 40, skill: 30, resist: 20, ruleset: 'notr', rng: noCritRoll }).damage).toBe(7)
    expect(meleeDamage({ strength: 55, weaponDamage: 44, skill: 30, resist: 20, ruleset: 'notr', rng: noCritRoll }).damage).toBe(7)
  })

  it('skill % is exactly the crit chance', () => {
    // roll 30 with skill 30 → crit; roll 31 → no crit
    expect(meleeDamage({ strength: 10, weaponDamage: 10, skill: 30, resist: 0, ruleset: 'notr', rng: () => 0.29 }).crit).toBe(true)
    expect(meleeDamage({ strength: 10, weaponDamage: 10, skill: 30, resist: 0, ruleset: 'notr', rng: () => 0.3 }).crit).toBe(false)
  })

  it('physical damage below 1 becomes the floor of 5', () => {
    // normal hit: (10 + 5 − 14)/10 = 0 → floor 5
    expect(meleeDamage({ strength: 10, weaponDamage: 5, skill: 0, resist: 14, ruleset: 'notr', rng: noCritRoll }).damage).toBe(5)
    // crit IGNORES armor: 10 + 5 = 15 even against armor 40
    expect(meleeDamage({ strength: 10, weaponDamage: 5, skill: 100, resist: 40, ruleset: 'notr', rng: critRoll }).damage).toBe(15)
  })
})

describe('classic melee formula', () => {
  it('always deals full damage regardless of skill', () => {
    expect(meleeDamage({ strength: 50, weaponDamage: 40, skill: 0, resist: 20, ruleset: 'classic' }))
      .toEqual({ damage: 70, crit: false })
  })
})

describe('fist / ranged / spell', () => {
  it('fist: STR − armor, no divisor, no crit', () => {
    expect(fistDamage(30, 10)).toEqual({ damage: 20, crit: false })
    expect(fistDamage(10, 20).damage).toBe(5) // floor
  })

  it('ranged: DEX + weapon − armor, always full', () => {
    expect(rangedDamage(45, 15, 10)).toEqual({ damage: 50, crit: false })
  })

  it('spells: no floor — matching elemental armor takes exactly 0', () => {
    expect(spellDamage(25, 25).damage).toBe(0)
    expect(spellDamage(25, 40).damage).toBe(0)
    expect(spellDamage(25, 10).damage).toBe(15)
  })
})
