// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest'
import { __resetEpicState } from '@/use/useEpicState'
import { resetPlayerStats, setSkill } from '@/game/stats'
import { addItem, countOf, clearInventory } from '@/game/systems/inventory'
import { craft, canCraft } from '@/game/systems/crafting'
import { recipeDef } from '@/game/data/recipes'
import { SCROLLCRAFT_RECIPES } from '@/game/data/recipes/scrollcraft'
import { learnRecipe, reloadCookbook } from '@/game/systems/cookbook'
import { SPELLS, scrollManaCost } from '@/game/data/spells'
import { itemDef } from '@/game/data/items'

/**
 * Scroll-writing: the reduced scroll mana-cost formula, the `scrollBlank`
 * item, and the per-recipe `learned`-gated fireball scroll recipe at the scroll
 * desk (learned by reading a recipe scroll or from Haynold).
 */

beforeEach(() => {
  __resetEpicState()
  resetPlayerStats()
  clearInventory()
  reloadCookbook() // start with no recipes learned
})

describe('scrollManaCost — a fraction of the rune cost, clamped to 5..15', () => {
  it('lands every spell in the designed 5..15 band', () => {
    for (const spell of Object.values(SPELLS)) {
      const c = scrollManaCost(spell)
      expect(c, spell.id).toBeGreaterThanOrEqual(5)
      expect(c, spell.id).toBeLessThanOrEqual(15)
    }
  })

  it('is exactly clamp(round(cost/2), 5, 15) against the real table', () => {
    // fireBolt 5 → round 2.5→3 → floored to 5; iceBolt 10 → 5; fireball 15 → 8;
    // fireStorm 30 → 15 (hits the ceiling)
    expect(scrollManaCost(SPELLS.fireBolt!)).toBe(5)
    expect(scrollManaCost(SPELLS.iceBolt!)).toBe(5)
    expect(scrollManaCost(SPELLS.fireball!)).toBe(8)
    expect(scrollManaCost(SPELLS.fireStorm!)).toBe(15)
  })

  it('never exceeds the full rune cost (a scroll is always cheaper or equal)', () => {
    for (const spell of Object.values(SPELLS)) {
      expect(scrollManaCost(spell)).toBeLessThanOrEqual(spell.manaCost)
    }
  })

  it('orders scroll cost by spell power', () => {
    expect(scrollManaCost(SPELLS.fireball!)).toBeLessThan(scrollManaCost(SPELLS.fireStorm!))
  })
})

describe('scrollBlank item', () => {
  it('exists as a modest, stackable misc ingredient with the scroll-blank icon', () => {
    const def = itemDef('itmi_scrollBlank')
    expect(def).toBeTruthy()
    expect(def!.category).toBe('misc')
    expect(def!.icon).toBe('scroll-blank')
    expect(def!.stackable).toBe(true)
    // cheaper than the cheapest finished scroll (scrollFire = 80)
    expect(def!.value).toBeLessThan(itemDef('itsc_scrollFire')!.value)
  })
})

describe('scrollcraft recipe — fireball scroll, learned per-recipe', () => {
  const RID = 'writeScrollFireball'

  it('is registered in the aggregate table at the scrollDesk station, learned-gated', () => {
    const def = recipeDef(RID)
    expect(def).toBeTruthy()
    expect(def!.station).toBe('scrollDesk')
    expect(def!.output).toEqual({ id: 'itsc_scrollFireball', count: 1 })
    expect(def!.learned).toBe(true)
    // gated by BOTH the base scribe skill AND the per-recipe learned flag
    expect(def!.talent).toEqual({ id: 'scrollwriting', min: 1 })
    expect(SCROLLCRAFT_RECIPES.some((r) => r.id === RID)).toBe(true)
  })

  it('takes a blank scroll + existing fire reagents that all resolve to real items', () => {
    const def = recipeDef(RID)!
    expect(def.inputs.some((i) => i.id === 'itmi_scrollBlank')).toBe(true)
    for (const inp of def.inputs) expect(itemDef(inp.id), inp.id).toBeTruthy()
  })

  it('has a recipe scroll that teaches it (reading path)', () => {
    const scroll = itemDef('itwr_recipeScrollFireball')
    expect(scroll).toBeTruthy()
    expect(scroll!.use).toEqual({ kind: 'learnRecipe', recipeId: RID })
  })

  it('is blocked until the recipe is learned, even with the inputs in hand', () => {
    const def = recipeDef(RID)!
    for (const inp of def.inputs) addItem(inp.id, inp.count)
    // recipe not learned → learned gate fails
    expect(canCraft(def, 'scrollDesk')).toEqual({ ok: false, reason: 'notLearned' })
    expect(craft(RID, 'scrollDesk')).toEqual({ ok: false, reason: 'notLearned' })
  })

  it('is still blocked when the recipe is learned but the scribe skill is not (talent gate)', () => {
    const def = recipeDef(RID)!
    for (const inp of def.inputs) addItem(inp.id, inp.count)
    learnRecipe(RID) // recipe known, but scrollwriting skill is still 0
    expect(canCraft(def, 'scrollDesk')).toEqual({ ok: false, reason: 'talent' })
    expect(craft(RID, 'scrollDesk')).toEqual({ ok: false, reason: 'talent' })
  })

  it('writes the scroll once the recipe is learned AND the scribe skill is known', () => {
    const def = recipeDef(RID)!
    for (const inp of def.inputs) addItem(inp.id, inp.count)
    learnRecipe(RID)
    setSkill('scrollwriting', 1) // Haynold's base scribe skill
    expect(craft(RID, 'scrollDesk')).toMatchObject({ ok: true, output: 'itsc_scrollFireball', count: 1 })
    expect(countOf('itsc_scrollFireball')).toBe(1)
    expect(countOf('itmi_scrollBlank')).toBe(0)
  })
})
