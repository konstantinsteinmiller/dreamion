// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest'
import { __resetEpicState } from '@/use/useEpicState'
import { createPickSession, pickStep, rollPickBreak } from '@/game/systems/lockpicking'
import { defineMobsi, tryOpenMobsi, unlockMobsi, takeLoot, takeAllLoot, mobsiState, __resetMobsi } from '@/game/systems/mobsi'
import { addItem, countOf, clearInventory } from '@/game/systems/inventory'

/** P2 acceptance: exact G2 lockpicking semantics + chest/door state layer. */

const rngAlways = () => 0 // roll = 1 → breaks whenever chance > 0
const rngNever = () => 0.999 // roll = 100 → breaks only at chance 100

beforeEach(() => {
  __resetEpicState()
  __resetMobsi()
  clearInventory()
})

describe('lockpicking (G2 LR sequence)', () => {
  it('advances on correct inputs and opens at the end', () => {
    const s = createPickSession('LRRL')
    expect(pickStep(s, 'L', 100)).toEqual({ kind: 'advance', pos: 1 })
    expect(pickStep(s, 'R', 100)).toEqual({ kind: 'advance', pos: 2 })
    expect(pickStep(s, 'R', 100)).toEqual({ kind: 'advance', pos: 3 })
    expect(pickStep(s, 'L', 100)).toEqual({ kind: 'open' })
  })

  it('a wrong input resets the WHOLE sequence to the start', () => {
    const s = createPickSession('LRRL')
    pickStep(s, 'L', 100, rngNever)
    pickStep(s, 'R', 100, rngNever)
    expect(pickStep(s, 'L', 100, rngNever)).toMatchObject({ kind: 'reset' }) // expected R
    expect(s.pos).toBe(0)
    // must re-enter from the beginning
    expect(pickStep(s, 'L', 100)).toEqual({ kind: 'advance', pos: 1 })
  })

  it('break chance is exactly 100 − DEX', () => {
    // DEX 10 → chance 90: roll 90 breaks, roll 91 doesn't
    expect(rollPickBreak(10, () => 0.89)).toBe(true) // roll 90
    expect(rollPickBreak(10, () => 0.9)).toBe(false) // roll 91
    // DEX 50 → chance 50
    expect(rollPickBreak(50, () => 0.49)).toBe(true) // roll 50
    expect(rollPickBreak(50, () => 0.5)).toBe(false) // roll 51
    // DEX 100 → picks never break
    expect(rollPickBreak(100, rngAlways)).toBe(false)
  })

  it('wrong input at low DEX breaks the pick, at 100 DEX never', () => {
    const s = createPickSession('LR')
    expect(pickStep(s, 'R', 10, rngAlways)).toEqual({ kind: 'reset', broke: true })
    expect(pickStep(s, 'R', 100, rngAlways)).toEqual({ kind: 'reset', broke: false })
  })
})

describe('mobsi (chests & doors)', () => {
  it('unlocked chests toggle open and hand out loot until empty', () => {
    defineMobsi({ id: 'c1', kind: 'chest', loot: [{ id: 'itmi_gold', count: 50 }, { id: 'itfo_apple', count: 2 }] })
    expect(tryOpenMobsi('c1')).toEqual({ kind: 'opened' })
    expect(takeLoot('c1', 'itmi_gold')).toBe(true)
    expect(countOf('itmi_gold')).toBe(50)
    expect(takeAllLoot('c1')).toBe(1) // remaining apple stack
    expect(countOf('itfo_apple')).toBe(2)
    expect(mobsiState('c1')?.loot).toHaveLength(0)
  })

  it('key locks: refuse without the key, unlock with it', () => {
    defineMobsi({ id: 'd1', kind: 'door', lock: { keyId: 'itmi_keyRusty' } })
    expect(tryOpenMobsi('d1')).toEqual({ kind: 'lockedNeedsKey' })
    addItem('itmi_keyRusty')
    expect(tryOpenMobsi('d1')).toEqual({ kind: 'unlockedWithKey' })
    expect(mobsiState('d1')?.open).toBe(true)
    // stays unlocked afterwards — plain toggle
    expect(tryOpenMobsi('d1')).toEqual({ kind: 'closed' })
  })

  it('pickable locks report pickable; unlockMobsi opens them', () => {
    defineMobsi({ id: 'c2', kind: 'chest', lock: { sequence: 'LRRL' }, loot: [{ id: 'itmw_swordShort', count: 1 }] })
    expect(tryOpenMobsi('c2')).toEqual({ kind: 'lockedPickable' })
    unlockMobsi('c2')
    expect(mobsiState('c2')?.open).toBe(true)
  })

  it('looted state persists through the store (reload semantics)', () => {
    defineMobsi({ id: 'c3', kind: 'chest', loot: [{ id: 'itmi_gold', count: 10 }] })
    tryOpenMobsi('c3')
    takeAllLoot('c3')
    // re-registering the same def must NOT refill the chest
    defineMobsi({ id: 'c3', kind: 'chest', loot: [{ id: 'itmi_gold', count: 10 }] })
    expect(mobsiState('c3')?.loot).toHaveLength(0)
  })
})
