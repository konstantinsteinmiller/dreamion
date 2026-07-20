// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest'
import { __resetEpicState } from '@/use/useEpicState'
import { resetPlayerStats, playerStats, setAttribute } from '@/game/stats'
import { clearInventory, addItem, countOf } from '@/game/systems/inventory'
import { useItem } from '@/game/systems/useItem'
import { startSprint, speedMultiplier, sprintActive, sprintRemaining, tickBuffs, clearBuffs } from '@/game/systems/buffs'

/**
 * The sprint plant (G2 Snapperkraut: Speed_Boost = 15 s). The buff is
 * deliberately NOT persisted, so these tests only ever exercise memory.
 */

beforeEach(() => {
  __resetEpicState()
  resetPlayerStats()
  clearInventory()
  clearBuffs()
  vi.useFakeTimers()
})
afterEach(() => vi.useRealTimers())

describe('sprint buff', () => {
  it('is inactive by default and multiplies by exactly 1', () => {
    expect(speedMultiplier()).toBe(1)
    tickBuffs()
    expect(sprintActive.value).toBe(false)
    expect(sprintRemaining.value).toBe(0)
  })

  it('applies its multiplier and lapses when the duration runs out', () => {
    startSprint(15000, 1.5)
    expect(speedMultiplier()).toBe(1.5)
    tickBuffs()
    expect(sprintActive.value).toBe(true)

    vi.advanceTimersByTime(14_999)
    expect(speedMultiplier()).toBe(1.5) // still up on the last millisecond

    vi.advanceTimersByTime(2)
    expect(speedMultiplier()).toBe(1) // and gone the moment it expires
    tickBuffs()
    expect(sprintActive.value).toBe(false)
  })

  it('REFRESHES rather than stacks when re-used', () => {
    startSprint(15000, 1.5)
    vi.advanceTimersByTime(10_000)
    startSprint(15000, 1.5)
    // stacking would compound to 2.25 and let a stack of plants trivialize movement
    expect(speedMultiplier()).toBe(1.5)
    vi.advanceTimersByTime(10_000) // 20s after the FIRST plant — a non-refreshing timer would be dead
    expect(speedMultiplier()).toBe(1.5)
    vi.advanceTimersByTime(5_100)
    expect(speedMultiplier()).toBe(1)
  })

  it('never slows the player, whatever it is handed', () => {
    startSprint(1000, 0.2)
    expect(speedMultiplier()).toBe(1) // clamped: a "buff" must not be a debuff
  })

  it('eating swiftLeaf starts the sprint and consumes the plant', () => {
    addItem('itfo_swiftLeaf', 2)
    const res = useItem('itfo_swiftLeaf')
    expect(res).toMatchObject({ ok: true, effect: 'sprint', consumed: true })
    expect(countOf('itfo_swiftLeaf')).toBe(1)
    expect(speedMultiplier()).toBeGreaterThan(1)
    vi.advanceTimersByTime(15_001)
    expect(speedMultiplier()).toBe(1)
  })

  it('clearBuffs drops an active sprint (scene teardown must not leak it)', () => {
    startSprint(15000, 1.5)
    clearBuffs()
    expect(speedMultiplier()).toBe(1)
  })
})

describe('alchemy plants', () => {
  it('the health line ascends 10/20/30 and only touches HP', () => {
    setAttribute('hp', 1)
    setAttribute('mana', 0)
    for (const [id, want] of [['itfo_healPlant', 10], ['itfo_healHerb', 20], ['itfo_healRoot', 30]] as const) {
      setAttribute('hp', 1)
      addItem(id, 1)
      useItem(id)
      expect(`${id}=${playerStats.value.hp - 1}`).toBe(`${id}=${want}`)
      expect(playerStats.value.mana).toBe(0)
    }
  })

  it('the mana line ascends 10/15/20 and only touches mana', () => {
    setAttribute('manaMax', 60) // the base pool is 10 — too small to see the tiers
    for (const [id, want] of [['itfo_manaNettle', 10], ['itfo_manaHerb', 15], ['itfo_manaRoot', 20]] as const) {
      setAttribute('mana', 0)
      setAttribute('hp', 5)
      addItem(id, 1)
      useItem(id)
      expect(`${id}=${playerStats.value.mana}`).toBe(`${id}=${want}`)
      expect(playerStats.value.hp).toBe(5)
    }
  })

  it("King's Sorrel is a trap to eat — its worth is as an elixir base", () => {
    setAttribute('hp', 1)
    addItem('itfo_kingsSorrel', 1)
    useItem('itfo_kingsSorrel')
    expect(playerStats.value.hp).toBe(6) // 5 HP, for a 500-gold plant
  })
})
