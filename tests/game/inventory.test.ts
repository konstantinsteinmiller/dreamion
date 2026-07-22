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
    addItem('itfo_apple', 3)
    addItem('itfo_apple', 2)
    expect(countOf('itfo_apple')).toBe(5)
    expect(inventory.value.filter((e) => e.id === 'itfo_apple')).toHaveLength(1)
    expect(removeItem('itfo_apple', 4)).toBe(true)
    expect(countOf('itfo_apple')).toBe(1)
    expect(removeItem('itfo_apple', 2)).toBe(false) // not enough
    expect(countOf('itfo_apple')).toBe(1)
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
    addItem('itmw_swordWar') // requires STR 40
    expect(equipItem('itmw_swordWar')).toEqual({ ok: false, reason: 'requires' })
    setAttribute('strength', 40)
    expect(equipItem('itmw_swordWar')).toEqual({ ok: true, slot: 'melee' })
    expect(equippedSlotOf('itmw_swordWar')).toBe('melee')
  })

  it('applies equip bonuses to EFFECTIVE stats without touching base', () => {
    addItem('itri_ringStr')
    expect(equipItem('itri_ringStr').ok).toBe(true)
    expect(effectiveStat('strength')).toBe(15) // base 10 + 5
    expect(playerStats.value.strength).toBe(10) // base untouched
    unequipItem('itri_ringStr')
    expect(effectiveStat('strength')).toBe(10)
  })

  it('equip bonuses satisfy conditions (ring of strength unlocks a sword)', () => {
    setAttribute('strength', 35)
    addItem('itmw_swordWar') // requires 40
    addItem('itri_ringStr') // +5
    expect(equipItem('itmw_swordWar').ok).toBe(false)
    equipItem('itri_ringStr')
    expect(equipItem('itmw_swordWar').ok).toBe(true)
  })

  it('fills both ring slots before replacing', () => {
    addItem('itri_ringStr')
    addItem('itri_ringDex')
    expect(equipItem('itri_ringStr')).toEqual({ ok: true, slot: 'ring1' })
    expect(equipItem('itri_ringDex')).toEqual({ ok: true, slot: 'ring2' })
    expect(equipped.value.ring1).toBe('itri_ringStr')
    expect(equipped.value.ring2).toBe('itri_ringDex')
  })

  it('exposes per-damage-type armor resist for the P3 damage pipeline', () => {
    addItem('itar_armorGuard')
    equipItem('itar_armorGuard')
    // blunt 10 + strike 18 + pierce 12 (magic 0) — same total (40) as the old
    // flat `protection`, now split across the 4 damage types (defs/ItemDef.ts)
    expect(totalResist.value).toEqual({ blunt: 10, strike: 18, pierce: 12, magic: 0 })
  })
})

describe('useItem', () => {
  it('healing potion restores +50 HP capped at the effective max', () => {
    setAttribute('hp', 5)
    addItem('itpo_potionHp', 2)
    const res = useItem('itpo_potionHp')
    expect(res.ok).toBe(true)
    expect(playerStats.value.hp).toBe(40) // 5 + 50 capped at hpMax 40
    expect(countOf('itpo_potionHp')).toBe(1) // consumed
  })

  it('mana amulet raises the ceiling mana potions can fill', () => {
    addItem('itam_amuletMana')
    equipItem('itam_amuletMana') // manaMax 10 → effective 20
    setAttribute('mana', 0)
    addItem('itpo_potionMana')
    useItem('itpo_potionMana')
    expect(playerStats.value.mana).toBe(20)
  })

  it('permanent elixir raises the BASE attribute (+5 STR stat potion)', () => {
    addItem('itpo_elixirStr')
    useItem('itpo_elixirStr')
    expect(playerStats.value.strength).toBe(15)
    expect(countOf('itpo_elixirStr')).toBe(0)
  })

  it('reading the map does not consume it', () => {
    addItem('itwr_map')
    const res = useItem('itwr_map')
    expect(res).toMatchObject({ ok: true, effect: 'openMap', consumed: false })
    expect(countOf('itwr_map')).toBe(1)
  })

  it('stone tablet grants +2 DEX and is consumed', () => {
    addItem('itwr_tabletDex')
    useItem('itwr_tabletDex')
    expect(playerStats.value.dexterity).toBe(12)
    expect(countOf('itwr_tabletDex')).toBe(0)
  })
})
