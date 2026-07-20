// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest'
import { __resetEpicState, setState, flushPersist } from '@/use/useEpicState'
import { G2_INVENTORY_KEY, G2_EQUIPMENT_KEY, G2_SPELL_SLOTS_KEY } from '@/keys'
import { addItem, clearInventory, countOf, reloadInventory } from '@/game/systems/inventory'
import { equipped, reloadEquipment } from '@/game/systems/equipment'
import { setAttribute } from '@/game/stats'
import { createPlayerCombat } from '@/game/usePlayerCombat'
import {
  spellForItem, isSpellItem, requestSpellSelect, assignSpellItem, readySlot,
  activeSpellId, activeSpellItem, reloadSpellSlots, spellSlots
} from '@/game/systems/spellbook'
import { migrateItemId, itemDef } from '@/game/data/items'
import { SPELLS } from '@/game/data/spells'

/**
 * REGRESSION: readying (equipping) a rune/scroll to the spell hotbar, and the
 * legacy-item-id MIGRATION that kept it working after every item id gained an
 * `it??_` category prefix (the rename orphaned saved runes/scrolls → the hotbar
 * pointed at dead ids and the inventory dropped them, so "magic equipment
 * stopped working").
 */
beforeEach(() => {
  __resetEpicState(); clearInventory(); reloadSpellSlots(); reloadEquipment()
  activeSpellId.value = null; activeSpellItem.value = null
})
const mountCombat = () => createPlayerCombat({ engine: () => null })

describe('rune / scroll spell mapping', () => {
  it('every SPELLS rune/scroll id maps back to its spell', () => {
    for (const s of Object.values(SPELLS)) {
      if (s.runeItem) expect(spellForItem(s.runeItem)).toBe(s.id)
      if (s.scrollItem) expect(spellForItem(s.scrollItem)).toBe(s.id)
    }
  })
  it('fire rune + scroll are recognised as spell items', () => {
    expect(isSpellItem('itru_runeFire')).toBe(true)
    expect(isSpellItem('itsc_scrollFire')).toBe(true)
  })
})

describe('readying from the inventory (the "equip" flow)', () => {
  it('readies a SCROLL (no circle needed) → activeSpell set', () => {
    mountCombat()
    addItem('itsc_scrollFire', 1)
    const spellId = spellForItem('itsc_scrollFire')!
    expect(assignSpellItem('itsc_scrollFire')).toBeGreaterThanOrEqual(0)
    expect(requestSpellSelect('itsc_scrollFire')).toBe(true)
    expect(activeSpellId.value).toBe(spellId)
    expect(activeSpellItem.value).toBe('itsc_scrollFire')
  })
  it('readies a RUNE only once the magic circle is learned', () => {
    mountCombat()
    addItem('itru_runeFire', 1)
    setAttribute('magicCircle', 0)
    expect(requestSpellSelect('itru_runeFire')).toBe(false) // circle 0 < 1
    setAttribute('magicCircle', 3)
    expect(requestSpellSelect('itru_runeFire')).toBe(true)
    expect(activeSpellItem.value).toBe('itru_runeFire')
  })
  it('the number-key hotbar readies the slot it was assigned to', () => {
    mountCombat()
    addItem('itsc_scrollFire', 1)
    const slot = assignSpellItem('itsc_scrollFire')
    activeSpellItem.value = null
    expect(readySlot(slot)).toBe(true)
    expect(activeSpellItem.value).toBe('itsc_scrollFire')
  })
})

describe('legacy item-id migration (pre-prefix saves)', () => {
  it('maps a legacy id forward, leaves current/unknown ids alone', () => {
    expect(migrateItemId('runeFire')).toBe('itru_runeFire')
    expect(migrateItemId('scrollFire')).toBe('itsc_scrollFire')
    expect(migrateItemId('swordShort')).toBe('itmw_swordShort')
    expect(migrateItemId('itru_runeFire')).toBe('itru_runeFire') // already current
    expect(migrateItemId('totally_made_up')).toBe('totally_made_up') // unknown → unchanged
  })

  it('a pre-rename INVENTORY survives load (items kept, not dropped)', () => {
    setState(G2_INVENTORY_KEY, [{ id: 'runeFire', count: 2 }, { id: 'scrollFire', count: 5 }, { id: 'swordShort', count: 1 }])
    flushPersist(); reloadInventory()
    expect(countOf('itru_runeFire')).toBe(2)
    expect(countOf('itsc_scrollFire')).toBe(5)
    expect(countOf('itmw_swordShort')).toBe(1)
    expect(countOf('runeFire')).toBe(0) // the old id no longer holds anything
  })

  it('a pre-rename SPELL HOTBAR survives load → the slot still readies', () => {
    mountCombat()
    setState(G2_SPELL_SLOTS_KEY, ['scrollFire', null, null, null, null, null, null])
    reloadSpellSlots()
    expect(spellSlots.value[0]).toBe('itsc_scrollFire') // migrated forward
    addItem('itsc_scrollFire', 1)
    expect(readySlot(0)).toBe(true)
  })

  it('a pre-rename EQUIPPED weapon survives load', () => {
    setState(G2_EQUIPMENT_KEY, { melee: 'swordShort', ranged: null, armor: null, ring1: null, ring2: null, amulet: null })
    reloadEquipment()
    expect(equipped.value.melee).toBe('itmw_swordShort')
    expect(itemDef(equipped.value.melee!)).toBeTruthy()
  })
})
