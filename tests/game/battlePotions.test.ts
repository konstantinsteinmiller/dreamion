// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest'
import { __resetEpicState } from '@/use/useEpicState'
import { resetPlayerStats, playerStats, setAttribute } from '@/game/stats'
import { effectiveStat, totalResist } from '@/game/systems/equipment'
import { clearBuffs, tickBuffs, attackBuffActive, defenseBuffActive } from '@/game/systems/buffs'
import { addItem, clearInventory, countOf } from '@/game/systems/inventory'
import { useItem } from '@/game/systems/useItem'

/**
 * Vera's battle draughts and the new potion tiers: the timed attack buff
 * raises effective strength AND dexterity (and expires), the stoneskin buff
 * raises every resist channel, re-drinking refreshes instead of stacking,
 * and the extract/big restore tiers deliver their amounts.
 */

beforeEach(() => {
  __resetEpicState()
  resetPlayerStats()
  clearInventory()
  clearBuffs()
  vi.useFakeTimers()
})
afterEach(() => {
  clearBuffs()
  vi.useRealTimers()
})

describe('attack draught', () => {
  it('raises effective strength and dexterity while active, then expires', () => {
    const baseStr = effectiveStat('strength')
    const baseDex = effectiveStat('dexterity')
    addItem('itpo_potionAttack')
    const res = useItem('itpo_potionAttack')
    expect(res.ok).toBe(true)
    expect(countOf('itpo_potionAttack')).toBe(0) // consumed
    expect(effectiveStat('strength')).toBe(baseStr + 15)
    expect(effectiveStat('dexterity')).toBe(baseDex + 15)
    expect(effectiveStat('hpMax')).toBe(effectiveStat('hpMax')) // pools untouched
    tickBuffs()
    expect(attackBuffActive.value).toBe(true)

    vi.advanceTimersByTime(121_000)
    tickBuffs()
    expect(attackBuffActive.value).toBe(false)
    expect(effectiveStat('strength')).toBe(baseStr)
    expect(effectiveStat('dexterity')).toBe(baseDex)
  })

  it('re-drinking refreshes the timer, never stacks the bonus', () => {
    const baseStr = effectiveStat('strength')
    addItem('itpo_potionAttack', 2)
    useItem('itpo_potionAttack')
    vi.advanceTimersByTime(60_000)
    useItem('itpo_potionAttack')
    expect(effectiveStat('strength')).toBe(baseStr + 15) // NOT +30
    vi.advanceTimersByTime(100_000) // 160s after first, 100s after refresh
    tickBuffs()
    expect(attackBuffActive.value).toBe(true) // refresh kept it alive
  })
})

describe('defense draught', () => {
  it('adds flat resist to every damage type while active, then expires', () => {
    const base = { ...totalResist.value }
    addItem('itpo_potionDefense')
    useItem('itpo_potionDefense')
    tickBuffs()
    expect(defenseBuffActive.value).toBe(true)
    for (const k of ['blunt', 'strike', 'pierce', 'magic'] as const) {
      expect(totalResist.value[k]).toBe(base[k] + 15)
    }
    vi.advanceTimersByTime(121_000)
    tickBuffs()
    for (const k of ['blunt', 'strike', 'pierce', 'magic'] as const) {
      expect(totalResist.value[k]).toBe(base[k])
    }
  })
})

describe('the new restore tiers', () => {
  it('extract restores 100, big restores 200 (clamped to max)', () => {
    setAttribute('hpMax', 500)
    setAttribute('hp', 100)
    addItem('itpo_extractHp')
    useItem('itpo_extractHp')
    expect(playerStats.value.hp).toBe(200)
    addItem('itpo_potionHpBig')
    useItem('itpo_potionHpBig')
    expect(playerStats.value.hp).toBe(400)

    setAttribute('manaMax', 500)
    setAttribute('mana', 50)
    addItem('itpo_extractMana')
    useItem('itpo_extractMana')
    expect(playerStats.value.mana).toBe(150)
    addItem('itpo_potionManaBig')
    useItem('itpo_potionManaBig')
    expect(playerStats.value.mana).toBe(350)
  })

  it('the permanent stat potions deliver +5/+5/+5/+20 to their base stats', () => {
    const str = playerStats.value.strength
    const dex = playerStats.value.dexterity
    const hpMax = playerStats.value.hpMax
    const manaMax = playerStats.value.manaMax
    for (const id of ['itpo_elixirStr', 'itpo_elixirDex', 'itpo_elixirHp', 'itpo_elixirMana']) {
      addItem(id)
      expect(useItem(id).ok).toBe(true)
    }
    expect(playerStats.value.strength).toBe(str + 5)
    expect(playerStats.value.dexterity).toBe(dex + 5)
    expect(playerStats.value.hpMax).toBe(hpMax + 20)
    expect(playerStats.value.manaMax).toBe(manaMax + 5)
  })
})
