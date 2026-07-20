// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest'
import { __resetEpicState } from '@/use/useEpicState'
import { resetPlayerStats, playerStats, setAttribute } from '@/game/stats'
import {
  addItem,
  removeItem,
  countOf,
  goldCount,
  addGold,
  clearInventory,
  inventory
} from '@/game/systems/inventory'
import {
  equipItem,
  unequipItem,
  equippedSlotOf,
  effectiveStat,
  totalResist,
  clearEquipment,
  equipped
} from '@/game/systems/equipment'
import { useItem } from '@/game/systems/useItem'

/**
 * P1 acceptance tests — inventory stacking, gold, equip conditions +
 * bonuses (G2 change_atr semantics), consumption incl. the permanent
 * elixir raising BASE attributes (the P5 LP-tier interaction depends on
 * this) and effective-max clamping (mana amulet raises the potion ceiling).
 */

beforeEach(() => {
  __resetEpicState()
  resetPlayerStats()
  clearInventory()
  clearEquipment()
})

describe('inventory', () => {
  it('stacks identical items and removes partial counts', () => {
    addItem('apple', 3)
    addItem('apple', 2)
    expect(countOf('apple')).toBe(5)
    expect(inventory.value.filter((e) => e.id === 'apple')).toHaveLength(1)
    expect(removeItem('apple', 4)).toBe(true)
    expect(countOf('apple')).toBe(1)
    expect(removeItem('apple', 2)).toBe(false) // not enough
    expect(countOf('apple')).toBe(1)
  })

  it('rejects unknown items', () => {
    expect(addItem('no-such-item')).toBe(false)
  })

  it('tracks gold through the gold item', () => {
    addGold(150)
    expect(goldCount.value).toBe(150)
    addGold(-50)
    expect(goldCount.value).toBe(100)
  })
})

describe('equipment', () => {
  it('gates equipping on required attributes (G2 cond_atr)', () => {
    addItem('swordWar') // requires STR 40
    expect(equipItem('swordWar')).toEqual({ ok: false, reason: 'requires' })
    setAttribute('strength', 40)
    expect(equipItem('swordWar')).toEqual({ ok: true, slot: 'melee' })
    expect(equippedSlotOf('swordWar')).toBe('melee')
  })

  it('applies equip bonuses to EFFECTIVE stats without touching base', () => {
    addItem('ringStr')
    expect(equipItem('ringStr').ok).toBe(true)
    expect(effectiveStat('strength')).toBe(15) // base 10 + 5
    expect(playerStats.value.strength).toBe(10) // base untouched
    unequipItem('ringStr')
    expect(effectiveStat('strength')).toBe(10)
  })

  it('equip bonuses satisfy conditions (ring of strength unlocks a sword)', () => {
    setAttribute('strength', 35)
    addItem('swordWar') // requires 40
    addItem('ringStr') // +5
    expect(equipItem('swordWar').ok).toBe(false)
    equipItem('ringStr')
    expect(equipItem('swordWar').ok).toBe(true)
  })

  it('fills both ring slots before replacing', () => {
    addItem('ringStr')
    addItem('ringDex')
    expect(equipItem('ringStr')).toEqual({ ok: true, slot: 'ring1' })
    expect(equipItem('ringDex')).toEqual({ ok: true, slot: 'ring2' })
    expect(equipped.value.ring1).toBe('ringStr')
    expect(equipped.value.ring2).toBe('ringDex')
  })

  it('exposes per-damage-type armor resist for the P3 damage pipeline', () => {
    addItem('armorGuard')
    equipItem('armorGuard')
    // blunt 10 + strike 18 + pierce 12 (magic 0) — same total (40) as the old
    // flat `protection`, now split across the 4 damage types (defs/ItemDef.ts)
    expect(totalResist.value).toEqual({ blunt: 10, strike: 18, pierce: 12, magic: 0 })
  })
})

describe('useItem', () => {
  it('healing potion restores +50 HP capped at the effective max', () => {
    setAttribute('hp', 5)
    addItem('potionHp', 2)
    const res = useItem('potionHp')
    expect(res.ok).toBe(true)
    expect(playerStats.value.hp).toBe(40) // 5 + 50 capped at hpMax 40
    expect(countOf('potionHp')).toBe(1) // consumed
  })

  it('mana amulet raises the ceiling mana potions can fill', () => {
    addItem('amuletMana')
    equipItem('amuletMana') // manaMax 10 → effective 20
    setAttribute('mana', 0)
    addItem('potionMana')
    useItem('potionMana')
    expect(playerStats.value.mana).toBe(20)
  })

  it('permanent elixir raises the BASE attribute (G2 +3 STR elixir)', () => {
    addItem('elixirStr')
    useItem('elixirStr')
    expect(playerStats.value.strength).toBe(13)
    expect(countOf('elixirStr')).toBe(0)
  })

  it('reading the map does not consume it', () => {
    addItem('map')
    const res = useItem('map')
    expect(res).toMatchObject({ ok: true, effect: 'openMap', consumed: false })
    expect(countOf('map')).toBe(1)
  })

  it('stone tablet grants +2 DEX and is consumed', () => {
    addItem('tabletDex')
    useItem('tabletDex')
    expect(playerStats.value.dexterity).toBe(12)
    expect(countOf('tabletDex')).toBe(0)
  })
})
