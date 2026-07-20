// @vitest-environment jsdom
/**
 * Regression guard for the Gothic-2-style `itXX_` item-id rename. Written
 * after the rename shipped with several real gaps: the `itsc_`/`itru_`
 * prefixes missing from spellcraft.ts's dynamic rune/scroll id generator, the
 * template-literal `mapFloor${i+1}` ids in items.ts (a plain string-literal
 * codemod can't see into a template literal), and — the one that actually
 * locked players out of binding new spells — persisted saves (inventory,
 * spell-hotbar slots, chest loot, merchant stock) still holding PRE-RENAME
 * ids, which a naive loader just drops as unknown. `migrateItemId` (see
 * data/items.ts) maps a legacy id forward to its current one; every loader
 * that reads item ids off persisted state must run entries through it.
 */
import { describe, it, expect, beforeEach } from 'vitest'
import { __resetEpicState, setState } from '@/use/useEpicState'
import { addItem, clearInventory, inventory, reloadInventory } from '@/game/systems/inventory'
import { equipItem, unequipItem, equippedSlotOf, clearEquipment } from '@/game/systems/equipment'
import { spellForItem, isSpellItem, assignSpellItem, reloadSpellSlots } from '@/game/systems/spellbook'
import { itemDef, ITEMS, migrateItemId } from '@/game/data/items'
import { ITEM_CATEGORIES, type ItemCategory } from '@/game/defs/ItemDef'
import { SPELLS } from '@/game/data/spells'
import { runeItemIdFor, scrollItemIdFor } from '@/game/systems/spellcraft'
import en from '@/i18n/locales/en'
import { G2_INVENTORY_KEY, G2_SPELL_SLOTS_KEY, G2_MOBSI_KEY, G2_MERCHANTS_KEY } from '@/keys'
import { defineMobsi, mobsiState, reloadMobsi, __resetMobsi } from '@/game/systems/mobsi'
import { reloadMerchants, startTrade, merchantOffer } from '@/game/systems/trade'

beforeEach(() => {
  __resetEpicState()
  clearInventory()
  clearEquipment()
  reloadSpellSlots()
})

// The one-true-mapping: every item's category implies its id prefix (except
// `rune`, which is shared by two prefixes — itru_ runes and itsc_ scrolls).
const PREFIX_FOR: Partial<Record<ItemCategory, RegExp>> = {
  melee: /^itmw_/,
  ranged: /^itrw_/,
  ammo: /^itmu_/,
  armor: /^itar_/,
  potion: /^itpo_/,
  food: /^itfo_/,
  docs: /^itwr_/
}

describe('item id scheme — itXX_ prefixes', () => {
  it('every item id in the catalog uses a known itXX_ prefix', () => {
    const bad = Object.keys(ITEMS).filter((id) => !/^it[a-z]{2}_/.test(id))
    expect(bad).toEqual([])
  })

  it("a category's items all carry that category's prefix", () => {
    for (const [cat, re] of Object.entries(PREFIX_FOR) as Array<[ItemCategory, RegExp]>) {
      const offenders = Object.values(ITEMS).filter((d) => d.category === cat && !re.test(d.id))
      expect(offenders.map((d) => d.id)).toEqual([])
    }
  })

  it('rune-category items are only itru_ (rune) or itsc_ (scroll)', () => {
    const offenders = Object.values(ITEMS).filter((d) => d.category === 'rune' && !/^it(ru|sc)_/.test(d.id))
    expect(offenders.map((d) => d.id)).toEqual([])
  })

  it('magic-category items are itri_ (ring) or itam_ (amulet)', () => {
    const offenders = Object.values(ITEMS).filter((d) => d.category === 'magic' && !/^it(ri|am)_/.test(d.id))
    expect(offenders.map((d) => d.id)).toEqual([])
  })

  it('every hand-authored item has an English display-name key (dream.items.<nameKey>)', () => {
    // spell-generated rune/scroll items are exempt — they resolve their name
    // from the SPELL, not the item (see InventoryPanel.vue's itemName()).
    const spellItemIds = new Set(Object.values(SPELLS).flatMap((s) => [s.runeItem, s.scrollItem].filter(Boolean)))
    const items = en.dream.items as Record<string, string>
    const missing = Object.values(ITEMS)
      .filter((d) => !spellItemIds.has(d.id) && !(d.nameKey in items))
      .map((d) => d.id)
    expect(missing).toEqual([])
  })
})

describe('item id scheme — the mapFloor gap (template-literal ids missed a plain-string codemod)', () => {
  it('all 9 dungeon floor maps exist under the itwr_ prefix', () => {
    for (let i = 1; i <= 9; i++) {
      expect(itemDef(`itwr_mapFloor${i}`)).toBeDefined()
      expect(itemDef(`mapFloor${i}`)).toBeUndefined() // the old bare id must NOT resolve
    }
  })
})

describe('item id scheme — rune/scroll readying still works end to end', () => {
  it('a static rune resolves to its spell via spellForItem and can be readied', () => {
    addItem('itru_runeFire')
    expect(isSpellItem('itru_runeFire')).toBe(true)
    expect(spellForItem('itru_runeFire')).toBe('fireBolt')
    expect(assignSpellItem('itru_runeFire')).toBeGreaterThanOrEqual(0)
  })

  it('every SPELLS entry with a runeItem/scrollItem carries the itru_/itsc_ prefix', () => {
    for (const s of Object.values(SPELLS)) {
      if (s.runeItem) expect(s.runeItem).toMatch(/^itru_/)
      if (s.scrollItem) expect(s.scrollItem).toMatch(/^itsc_/)
    }
  })

  it('custom-spellcraft dynamic rune/scroll ids also carry the new prefixes', () => {
    expect(runeItemIdFor('mySpell')).toMatch(/^itru_/)
    expect(scrollItemIdFor('mySpell')).toMatch(/^itsc_/)
  })
})

describe('item id scheme — inventory category tabs group correctly', () => {
  it('items land in the ITEM_CATEGORIES tab matching their def, regardless of id prefix', () => {
    addItem('itmw_dagger') // melee
    addItem('itru_runeFire') // rune
    addItem('itpo_potionHp') // potion
    addItem('itri_ringStr') // magic
    const byCategory = Object.fromEntries(ITEM_CATEGORIES.map((c) => [c, 0])) as Record<ItemCategory, number>
    for (const e of inventory.value) {
      const cat = itemDef(e.id)?.category
      if (cat) byCategory[cat]++
    }
    expect(byCategory.melee).toBe(1)
    expect(byCategory.rune).toBe(1)
    expect(byCategory.potion).toBe(1)
    expect(byCategory.magic).toBe(1)
  })
})

describe('item id scheme — equipping is id-format agnostic', () => {
  it('a weapon equips into melee, a ring into ring1, and unequip clears it', () => {
    addItem('itmw_dagger')
    addItem('itri_ringStr')
    expect(equipItem('itmw_dagger')).toMatchObject({ ok: true, slot: 'melee' })
    expect(equipItem('itri_ringStr')).toMatchObject({ ok: true, slot: 'ring1' })
    expect(equippedSlotOf('itmw_dagger')).toBe('melee')
    unequipItem('itmw_dagger')
    expect(equippedSlotOf('itmw_dagger')).toBeNull()
  })
})

describe('item id scheme — migrateItemId (legacy-save forward compatibility)', () => {
  it('plain prefix-add renames migrate forward (rune/weapon/etc.)', () => {
    expect(migrateItemId('runeFire')).toBe('itru_runeFire')
    expect(migrateItemId('scrollFire')).toBe('itsc_scrollFire')
    expect(migrateItemId('swordShort')).toBe('itmw_swordShort')
    expect(migrateItemId('potionHp')).toBe('itpo_potionHp')
  })

  it('the two SEMANTIC renames (not a plain prefix-add) migrate forward', () => {
    expect(migrateItemId('fell')).toBe('ittr_fur')
    expect(migrateItemId('monsterHorn')).toBe('ittr_horn')
  })

  it('legacy custom-spellcraft rune_/scroll_ ids migrate forward', () => {
    expect(migrateItemId('rune_myCustomSpell')).toBe('itru_rune_myCustomSpell')
    expect(migrateItemId('scroll_myCustomSpell')).toBe('itsc_scroll_myCustomSpell')
  })

  it('already-current ids and genuinely unknown ids pass through unchanged', () => {
    expect(migrateItemId('itmw_dagger')).toBe('itmw_dagger')
    expect(migrateItemId('totally_made_up')).toBe('totally_made_up')
  })
})

describe('item id scheme — a save written before the rename still loads correctly', () => {
  beforeEach(() => {
    __resetMobsi()
  })

  it('a legacy inventory blob migrates on load — this is the exact "runes stopped working" report', () => {
    setState(G2_INVENTORY_KEY, [{ id: 'runeFire', count: 1 }, { id: 'dagger', count: 1 }, { id: 'totally_unknown_junk', count: 3 }])
    reloadInventory()
    expect(inventory.value).toEqual([{ id: 'itru_runeFire', count: 1 }, { id: 'itmw_dagger', count: 1 }])
  })

  it('a legacy spell-hotbar slot resolves through spellForItem after migration', () => {
    setState(G2_SPELL_SLOTS_KEY, ['runeFire', null, null, null, null, null, null])
    reloadSpellSlots()
    expect(spellForItem('itru_runeFire')).toBe('fireBolt')
  })

  it('assignSpellItem prunes an orphaned (genuinely unmappable) slot instead of reporting the hotbar full forever', () => {
    setState(G2_SPELL_SLOTS_KEY, ['ghost_rune_from_a_deleted_mod', null, null, null, null, null, null])
    reloadSpellSlots()
    addItem('itru_runeIce')
    // the ghost slot must NOT block a brand new rune from binding
    expect(assignSpellItem('itru_runeIce')).toBe(0)
  })

  it('a legacy chest/corpse loot array migrates on load, dropping only genuinely unknown ids', () => {
    setState(G2_MOBSI_KEY, { 'chest-1': { unlocked: true, open: false, loot: [{ id: 'monsterHorn', count: 2 }, { id: 'ghost_item', count: 1 }] } })
    reloadMobsi() // re-read the persisted (now-migrated) blob, same as a scene mount after a save-format upgrade
    defineMobsi({ id: 'chest-1', kind: 'chest' }) // registers the def WITHOUT clobbering the reloaded loot
    expect(mobsiState('chest-1')?.loot).toEqual([{ id: 'ittr_horn', count: 2 }])
  })

  it('a legacy merchant stock blob migrates on load — old stock is sellable/buyable again', () => {
    setState(G2_MERCHANTS_KEY, { edgar: [{ id: 'swordShort', count: 2 }, { id: 'arrow', count: 80 }] })
    reloadMerchants()
    startTrade('edgar', 'Edgar')
    expect(merchantOffer.value).toEqual([{ id: 'itmw_swordShort', count: 2 }, { id: 'itmu_arrow', count: 80 }])
  })
})
