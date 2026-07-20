// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { __resetEpicState } from '@/use/useEpicState'
import { resetPlayerStats, setAttribute, playerStats } from '@/game/stats'
import { clearInventory, countOf } from '@/game/systems/inventory'
import { reloadCookbook, knowsRecipe } from '@/game/systems/cookbook'
import {
  __forceSpellcraftEnabled,
  __resetCustomSpells,
  spellcraftEnabled,
  EFFECT_RUNES,
  TIER_TABLE,
  powerTier,
  composeSpell,
  saveCustomSpell,
  deleteCustomSpell,
  customSpellById,
  customSpells,
  reloadCustomSpells,
  runeItemIdFor,
  scrollItemIdFor,
  writeRecipeIdFor,
  MAX_RUNES
} from '@/game/systems/spellcraft'
import { itemDef } from '@/game/data/items'
import { spellDef } from '@/game/data/spells'
import { recipeDef, recipesForStation } from '@/game/data/recipes'

/**
 * Oblivion-style spell creation: power-tier boundaries, compose determinism +
 * mana-cost scaling, persistence round-trip (save → re-init → dynamic items /
 * spells / recipes re-registered), and rune-count validation.
 */

beforeEach(() => {
  __forceSpellcraftEnabled(true)
  __resetEpicState()
  resetPlayerStats()
  clearInventory()
  reloadCookbook()
  __resetCustomSpells()
})

afterEach(() => {
  __resetCustomSpells()
  __forceSpellcraftEnabled(null)
})

describe('EFFECT_RUNES catalog', () => {
  it('ships exactly the six contract runes with kinds/elements/bases', () => {
    expect(Object.keys(EFFECT_RUNES).sort()).toEqual(
      ['effectFire', 'effectHeal', 'effectIce', 'effectLight', 'effectLightning', 'effectMana'].sort()
    )
    expect(EFFECT_RUNES.effectFire).toMatchObject({ kind: 'damage', element: 'fire', base: 22, color: 0xff8a2c })
    expect(EFFECT_RUNES.effectIce).toMatchObject({ kind: 'damage', element: 'ice', base: 20, color: 0x6ac8ff })
    expect(EFFECT_RUNES.effectLightning).toMatchObject({ kind: 'damage', element: 'magic', base: 24, color: 0xf6f06a })
    expect(EFFECT_RUNES.effectHeal).toMatchObject({ kind: 'heal', base: 30, color: 0x8aff9a })
    expect(EFFECT_RUNES.effectMana).toMatchObject({ kind: 'mana', base: 15, color: 0x9a8aff })
    expect(EFFECT_RUNES.effectLight).toMatchObject({ kind: 'light', base: 60, color: 0xfff2c8 })
    for (const r of Object.values(EFFECT_RUNES)) {
      expect(r.tooltipKey).toBe(`dream.spellcraft.tip.${r.id}`)
    }
  })
})

describe('power tiers from CURRENT manaMax', () => {
  const tierAt = (manaMax: number) => {
    setAttribute('manaMax', manaMax)
    return powerTier()
  }

  it('hits every boundary of the tier table', () => {
    expect(tierAt(1)).toEqual({ id: 'weak', mult: 0.6 })
    expect(tierAt(30)).toEqual({ id: 'weak', mult: 0.6 })
    expect(tierAt(31)).toEqual({ id: 'normal', mult: 1.0 })
    expect(tierAt(60)).toEqual({ id: 'normal', mult: 1.0 })
    expect(tierAt(61)).toEqual({ id: 'strong', mult: 1.4 })
    expect(tierAt(100)).toEqual({ id: 'strong', mult: 1.4 })
    expect(tierAt(101)).toEqual({ id: 'exceptional', mult: 1.9 })
    expect(tierAt(150)).toEqual({ id: 'exceptional', mult: 1.9 })
    expect(tierAt(151)).toEqual({ id: 'godlike', mult: 2.5 })
    expect(tierAt(400)).toEqual({ id: 'godlike', mult: 2.5 })
  })

  it('TIER_TABLE rows are ascending and end open-ended', () => {
    for (let i = 1; i < TIER_TABLE.length; i++) {
      expect(TIER_TABLE[i]!.max).toBeGreaterThan(TIER_TABLE[i - 1]!.max)
      expect(TIER_TABLE[i]!.mult).toBeGreaterThan(TIER_TABLE[i - 1]!.mult)
    }
    expect(TIER_TABLE[TIER_TABLE.length - 1]!.max).toBe(Infinity)
  })
})

describe('composeSpell', () => {
  it('is deterministic given playerStats (same inputs → same numbers)', () => {
    setAttribute('manaMax', 80) // strong ×1.4
    const a = composeSpell({ name: 'Twin Flame', runes: ['effectFire', 'effectFire'], range: 0.5, duration: 0.25 })
    const b = composeSpell({ name: 'Twin Flame', runes: ['effectFire', 'effectFire'], range: 0.5, duration: 0.25 })
    expect(a.effects).toEqual(b.effects)
    expect(a.manaCost).toBe(b.manaCost)
    expect(a.tier).toBe(b.tier)
    expect(a.color).toBe(b.color)
    // exact numbers: damage = round(22 × 1.4) = 31 per bolt (duration ≤ 0.5 → no burn)
    expect(a.effects.map((e) => e.amount)).toEqual([31, 31])
    // cost = ceil((7+7) × 1.4 × (0.8 + 0.4×0.5 + 0.4×0.25)) = ceil(14 × 1.4 × 1.1) = 22
    expect(a.manaCost).toBe(22)
  })

  it('scales damage with the tier multiplier', () => {
    setAttribute('manaMax', 10) // weak ×0.6
    const weak = composeSpell({ name: 'x', runes: ['effectFire'], range: 0, duration: 0 })
    setAttribute('manaMax', 200) // godlike ×2.5
    const god = composeSpell({ name: 'x', runes: ['effectFire'], range: 0, duration: 0 })
    expect(weak.effects[0]!.amount).toBe(Math.round(22 * 0.6))
    expect(god.effects[0]!.amount).toBe(Math.round(22 * 2.5))
    expect(weak.tier).toBe('weak')
    expect(god.tier).toBe('godlike')
  })

  it('mana cost scales with tier and both sliders', () => {
    setAttribute('manaMax', 50) // normal ×1.0
    const cheap = composeSpell({ name: 'x', runes: ['effectLight'], range: 0, duration: 0 })
    const dear = composeSpell({ name: 'x', runes: ['effectLight'], range: 1, duration: 1 })
    expect(cheap.manaCost).toBe(Math.ceil(4 * 0.8)) // 4
    expect(dear.manaCost).toBe(Math.ceil(4 * 1.6)) // 7
    expect(dear.manaCost).toBeGreaterThan(cheap.manaCost)
    setAttribute('manaMax', 200)
    const godlike = composeSpell({ name: 'x', runes: ['effectLight'], range: 1, duration: 1 })
    expect(godlike.manaCost).toBe(Math.ceil(4 * 2.5 * 1.6)) // 16
  })

  it('duration > 0.5 folds a burn bonus into damage; ≤ 0.5 does not', () => {
    setAttribute('manaMax', 50)
    const plain = composeSpell({ name: 'x', runes: ['effectIce'], range: 0, duration: 0.5 })
    const burning = composeSpell({ name: 'x', runes: ['effectIce'], range: 0, duration: 1 })
    expect(plain.effects[0]!.amount).toBe(20)
    expect(burning.effects[0]!.amount).toBe(Math.round(20 * 1.5))
  })

  it('duration scales over-time effects (mana trickle, light orb)', () => {
    setAttribute('manaMax', 50)
    const short = composeSpell({ name: 'x', runes: ['effectMana', 'effectLight'], range: 0, duration: 0 })
    const long = composeSpell({ name: 'x', runes: ['effectMana', 'effectLight'], range: 0, duration: 1 })
    expect(short.effects[0]!.amount).toBe(15) // 15 × (1+0)
    expect(long.effects[0]!.amount).toBe(30) // 15 × (1+1)
    expect(short.effects[1]!.durationSec).toBe(30) // 60 × 0.5
    expect(long.effects[1]!.durationSec).toBe(90) // 60 × 1.5
  })

  it('rejects fewer than 1 and more than MAX_RUNES (3) runes, and unknown ids', () => {
    expect(() => composeSpell({ name: 'x', runes: [], range: 0, duration: 0 })).toThrow()
    expect(() =>
      composeSpell({ name: 'x', runes: ['effectFire', 'effectFire', 'effectFire', 'effectFire'], range: 0, duration: 0 })
    ).toThrow()
    expect(() => composeSpell({ name: 'x', runes: ['effectVoid'], range: 0, duration: 0 })).toThrow()
    expect(MAX_RUNES).toBe(3)
    // exactly 3 (duplicates allowed = stacking) is fine
    const triple = composeSpell({ name: 'x', runes: ['effectFire', 'effectFire', 'effectIce'], range: 0, duration: 0 })
    expect(triple.effects).toHaveLength(3)
  })

  it('assigns unique slugged ids across saves of the same name', () => {
    const first = composeSpell({ name: 'My Spell!', runes: ['effectFire'], range: 0, duration: 0 })
    expect(first.id).toBe('custom_my_spell_1')
    saveCustomSpell(first, 'scroll')
    const second = composeSpell({ name: 'My Spell!', runes: ['effectFire'], range: 0, duration: 0 })
    expect(second.id).toBe('custom_my_spell_2')
  })
})

describe('persistence round-trip + dynamic registration', () => {
  it('saving as RUNE grants the rune item, registers spell/item/recipe, learns the recipe', () => {
    setAttribute('manaMax', 50)
    const spell = composeSpell({ name: 'Frostfire', runes: ['effectFire', 'effectIce'], range: 0.5, duration: 0.5 })
    const granted = saveCustomSpell(spell, 'rune')
    expect(granted).toBe(runeItemIdFor(spell.id))
    expect(countOf(runeItemIdFor(spell.id))).toBe(1)
    // dynamic lookups resolve
    expect(itemDef(runeItemIdFor(spell.id))).toMatchObject({ category: 'rune', icon: 'rune-blank' })
    expect(itemDef(scrollItemIdFor(spell.id))).toMatchObject({ icon: 'scroll-blank', stackable: true })
    expect(spellDef(spell.id)).toMatchObject({ manaCost: spell.manaCost, circle: 0 })
    expect(spellDef(`${spell.id}__fx0`)).toMatchObject({ element: 'fire' })
    expect(spellDef(`${spell.id}__fx1`)).toMatchObject({ element: 'ice' })
    // writing-desk recipe appears + is always known to its creator
    const rid = writeRecipeIdFor(spell.id)
    expect(recipeDef(rid)).toMatchObject({ station: 'scrollDesk', output: { id: scrollItemIdFor(spell.id), count: 1 } })
    expect(recipesForStation('scrollDesk').some((r) => r.id === rid)).toBe(true)
    expect(knowsRecipe(rid)).toBe(true)
  })

  it('saving as SCROLL grants the scroll ×1 and does NOT inject a recipe', () => {
    const spell = composeSpell({ name: 'Sparks', runes: ['effectLightning'], range: 0, duration: 0 })
    expect(saveCustomSpell(spell, 'scroll')).toBe(scrollItemIdFor(spell.id))
    expect(countOf(scrollItemIdFor(spell.id))).toBe(1)
    expect(recipeDef(writeRecipeIdFor(spell.id))).toBeUndefined()
  })

  it('survives a re-init: reload re-registers items, spells and recipes from the blob', () => {
    const spell = composeSpell({ name: 'Keeper', runes: ['effectFire', 'effectHeal'], range: 0.2, duration: 0.8 })
    saveCustomSpell(spell, 'rune')
    const rid = writeRecipeIdFor(spell.id)

    // simulate a page reload: registries emptied, then module re-init
    reloadCustomSpells()

    expect(customSpells.value).toHaveLength(1)
    expect(customSpellById(spell.id)).toMatchObject({ name: 'Keeper', savedAs: ['rune'] })
    expect(itemDef(runeItemIdFor(spell.id))).toBeTruthy()
    expect(spellDef(spell.id)).toBeTruthy()
    expect(spellDef(`${spell.id}__fx0`)).toBeTruthy()
    expect(recipeDef(rid)).toBeTruthy()
    expect(knowsRecipe(rid)).toBe(true)
    // the granted rune item survived the inventory re-read
    expect(countOf(runeItemIdFor(spell.id))).toBe(1)
  })

  it('saving the same spell in the other form merges savedAs and adds the recipe', () => {
    const spell = composeSpell({ name: 'Both', runes: ['effectIce'], range: 0, duration: 0 })
    saveCustomSpell(spell, 'scroll')
    expect(customSpellById(spell.id)!.savedAs).toEqual(['scroll'])
    saveCustomSpell(spell, 'rune')
    expect(customSpellById(spell.id)!.savedAs).toEqual(['scroll', 'rune'])
    expect(recipeDef(writeRecipeIdFor(spell.id))).toBeTruthy()
    expect(countOf(scrollItemIdFor(spell.id))).toBe(1)
    expect(countOf(runeItemIdFor(spell.id))).toBe(1)
  })

  it('deleteCustomSpell unregisters everything and removes the items', () => {
    const spell = composeSpell({ name: 'Gone', runes: ['effectFire'], range: 0, duration: 0 })
    saveCustomSpell(spell, 'rune')
    expect(deleteCustomSpell(spell.id)).toBe(true)
    expect(customSpellById(spell.id)).toBeUndefined()
    expect(itemDef(runeItemIdFor(spell.id))).toBeUndefined()
    expect(spellDef(spell.id)).toBeUndefined()
    expect(recipeDef(writeRecipeIdFor(spell.id))).toBeUndefined()
    expect(countOf(runeItemIdFor(spell.id))).toBe(0)
  })
})

describe('feature flag gating', () => {
  it('saveCustomSpell no-ops and reload registers nothing while disabled', () => {
    const spell = composeSpell({ name: 'Off', runes: ['effectFire'], range: 0, duration: 0 })
    __forceSpellcraftEnabled(false)
    expect(spellcraftEnabled()).toBe(false)
    expect(saveCustomSpell(spell, 'rune')).toBeNull()
    expect(customSpells.value).toHaveLength(0)
    reloadCustomSpells()
    expect(customSpells.value).toHaveLength(0)
  })
})

describe('spellcraft skill (stats migration)', () => {
  it('defaults to 0 and appears for old saves via the merge-over-defaults load', () => {
    expect(playerStats.value.skills.spellcraft).toBe(0)
  })
})
