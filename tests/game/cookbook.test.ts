// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { __resetEpicState, reloadEpicState, flushPersist } from '@/use/useEpicState'
import { knownRecipes, knowsRecipe, learnRecipe, reloadCookbook, __resetCookbook } from '@/game/systems/cookbook'
import { canCraft, craft } from '@/game/systems/crafting'
import { quickSave, restoreQuickInPlace } from '@/game/systems/persistence'
import { RECIPES, type RecipeDef } from '@/game/data/recipes'
import { ITEMS } from '@/game/data/items'
import type { ItemDef } from '@/game/defs/ItemDef'
import { addItem, countOf, clearInventory } from '@/game/systems/inventory'
import { equipItem } from '@/game/systems/equipment'
import { useItem } from '@/game/systems/useItem'
import { playerStats, setAttribute, resetPlayerStats } from '@/game/stats'

/**
 * The cookbook: scroll → learned recipe → craftable, and the `nourish` food
 * maths underneath it.
 *
 * The fixtures below are registered into the live item/recipe tables rather
 * than leaning on `items.ts` content, so this suite pins the SYSTEM's contract
 * (percentages of the effective max, clamping, consume-on-success-only) and
 * cannot be silently re-tuned by a balance edit to a real food's numbers.
 */

const TEST_RECIPE = 'testLearnedRecipe'

/** Register a fixture item. `ITEMS` is Readonly only in the type system — the
 *  underlying object is a plain `Object.fromEntries` map. */
const defineItem = (def: ItemDef): void => {
  ;(ITEMS as Record<string, ItemDef>)[def.id] = def
}

const FIXTURE_ITEMS: ItemDef[] = [
  { id: 'tFlatHp', nameKey: 'x', category: 'food', value: 1, icon: 'bread', use: { kind: 'nourish', hp: 10 } },
  { id: 'tPctHp', nameKey: 'x', category: 'food', value: 1, icon: 'bread', use: { kind: 'nourish', hpPct: 50 } },
  { id: 'tFlatPctHp', nameKey: 'x', category: 'food', value: 1, icon: 'bread', use: { kind: 'nourish', hp: 5, hpPct: 25 } },
  { id: 'tPctMana', nameKey: 'x', category: 'food', value: 1, icon: 'bread', use: { kind: 'nourish', manaPct: 50 } },
  { id: 'tBoth', nameKey: 'x', category: 'food', value: 1, icon: 'bread', use: { kind: 'nourish', hp: 8, mana: 3 } },
  { id: 'tScroll', nameKey: 'x', category: 'docs', value: 1, icon: 'recipe', use: { kind: 'learnRecipe', recipeId: TEST_RECIPE } }
]

const FIXTURE_RECIPE: RecipeDef = {
  id: TEST_RECIPE,
  nameKey: 'x',
  station: 'cauldron',
  inputs: [{ id: 'itfo_meat', count: 1 }],
  output: { id: 'itfo_stew', count: 1 },
  learned: true
}

beforeEach(() => {
  __resetEpicState()
  __resetCookbook()
  resetPlayerStats()
  clearInventory()
  for (const def of FIXTURE_ITEMS) defineItem(def)
  RECIPES.push(FIXTURE_RECIPE)
})

afterEach(() => {
  const i = RECIPES.indexOf(FIXTURE_RECIPE)
  if (i >= 0) RECIPES.splice(i, 1)
  for (const def of FIXTURE_ITEMS) delete (ITEMS as Record<string, ItemDef>)[def.id]
})

describe('cookbook — learning', () => {
  it('starts empty and knows nothing', () => {
    expect(knownRecipes.value).toEqual([])
    expect(knowsRecipe(TEST_RECIPE)).toBe(false)
  })

  it('learnRecipe teaches a recipe once and reports the duplicate', () => {
    expect(learnRecipe(TEST_RECIPE)).toBe(true)
    expect(knowsRecipe(TEST_RECIPE)).toBe(true)
    expect(learnRecipe(TEST_RECIPE)).toBe(false)
    expect(knownRecipes.value).toEqual([TEST_RECIPE]) // no duplicate entry
  })

  it('knowing one recipe says nothing about another', () => {
    learnRecipe(TEST_RECIPE)
    expect(knowsRecipe('someOtherRecipe')).toBe(false)
  })
})

describe('cookbook — the recipe scroll', () => {
  it('reading a scroll learns the recipe AND consumes the scroll', () => {
    addItem('tScroll', 2)
    const res = useItem('tScroll')
    expect(res).toMatchObject({ ok: true, effect: 'learnRecipe', consumed: true, recipeId: TEST_RECIPE })
    expect(knowsRecipe(TEST_RECIPE)).toBe(true)
    expect(countOf('tScroll')).toBe(1)
  })

  it('re-reading a known recipe does NOT consume the scroll and says why', () => {
    learnRecipe(TEST_RECIPE)
    addItem('tScroll', 1)
    expect(useItem('tScroll')).toEqual({ ok: false, reason: 'alreadyKnown' })
    // the scroll is still sellable — nothing was spent on a no-op
    expect(countOf('tScroll')).toBe(1)
  })

  it('a scroll you do not own teaches nothing', () => {
    expect(useItem('tScroll')).toEqual({ ok: false, reason: 'notOwned' })
    expect(knowsRecipe(TEST_RECIPE)).toBe(false)
  })
})

describe('cookbook — the craft gate', () => {
  it('an unlearned recipe cannot be crafted even with every input in hand', () => {
    addItem('itfo_meat', 5)
    expect(canCraft(FIXTURE_RECIPE, 'cauldron')).toEqual({ ok: false, reason: 'notLearned' })
    expect(craft(TEST_RECIPE, 'cauldron')).toEqual({ ok: false, reason: 'notLearned' })
    expect(countOf('itfo_meat')).toBe(5) // a blocked craft spends nothing
  })

  it('learning the recipe unlocks the craft', () => {
    addItem('itfo_meat', 1)
    learnRecipe(TEST_RECIPE)
    expect(craft(TEST_RECIPE, 'cauldron')).toEqual({ ok: true, recipeId: TEST_RECIPE, output: 'itfo_stew', count: 1 })
    expect(countOf('itfo_stew')).toBe(1)
  })

  it('the learned gate outranks the inputs — an unknown recipe never leaks its shopping list', () => {
    expect(canCraft(FIXTURE_RECIPE, 'cauldron')).toEqual({ ok: false, reason: 'notLearned' })
  })

  it('free recipes stay free — cookStew is not gated', () => {
    addItem('itfo_meat', 2)
    expect(craft('cookStew', 'cauldron').ok).toBe(true)
  })
})

describe('cookbook — persistence', () => {
  it('learned recipes survive a full reload', () => {
    learnRecipe(TEST_RECIPE)
    flushPersist()
    reloadEpicState()
    reloadCookbook()
    expect(knowsRecipe(TEST_RECIPE)).toBe(true)
  })

  it('reloadCookbook re-reads the blob rather than trusting memory', () => {
    learnRecipe(TEST_RECIPE)
    flushPersist()
    reloadEpicState()
    __resetCookbook() // wipe both memory AND the blob
    reloadCookbook()
    expect(knowsRecipe(TEST_RECIPE)).toBe(false)
  })

  /**
   * The registration guard. A system that persists but is missing from
   * `reloadAllGameSystems()` looks fine until F9: the blob is restored, the
   * in-memory ref is not, and the player silently keeps the newer state. This
   * asserts a quick-load actually ROLLS BACK the cookbook.
   */
  it('quick-load rolls the cookbook back to the snapshot (reloadAllGameSystems registration)', async () => {
    await quickSave() // snapshot: nothing learned
    learnRecipe(TEST_RECIPE)
    expect(knowsRecipe(TEST_RECIPE)).toBe(true)
    expect(await restoreQuickInPlace()).toBe(true)
    expect(knowsRecipe(TEST_RECIPE)).toBe(false)
  })

  it('quick-load restores a cookbook that was saved WITH a recipe', async () => {
    learnRecipe(TEST_RECIPE)
    await quickSave()
    __resetCookbook()
    expect(knowsRecipe(TEST_RECIPE)).toBe(false)
    await restoreQuickInPlace()
    expect(knowsRecipe(TEST_RECIPE)).toBe(true)
  })
})

describe('nourish — the food maths', () => {
  it('flat restore adds its points and reports the total', () => {
    setAttribute('hp', 5)
    addItem('tFlatHp')
    const res = useItem('tFlatHp')
    expect(playerStats.value.hp).toBe(15)
    expect(res).toMatchObject({ ok: true, effect: 'nourish', amount: 10, consumed: true })
  })

  it('percentual restore is a share of the max, not of the current value', () => {
    setAttribute('hp', 4) // hpMax 40 → 50% = 20, NOT 50% of 4
    addItem('tPctHp')
    useItem('tPctHp')
    expect(playerStats.value.hp).toBe(24)
  })

  it('flat and percentual STACK in one bite', () => {
    setAttribute('hp', 0)
    addItem('tFlatPctHp') // 5 flat + 25% of 40 = 5 + 10
    expect(useItem('tFlatPctHp')).toMatchObject({ amount: 15 })
    expect(playerStats.value.hp).toBe(15)
  })

  it('restore clamps at the max and reports what was ACTUALLY restored', () => {
    setAttribute('hp', 38)
    addItem('tFlatHp') // would be +10, only 2 fit
    const res = useItem('tFlatHp')
    expect(playerStats.value.hp).toBe(40)
    expect(res).toMatchObject({ amount: 2 })
  })

  it('eating at full health restores nothing but still costs the food', () => {
    setAttribute('hp', 40)
    addItem('tFlatHp')
    const res = useItem('tFlatHp')
    expect(playerStats.value.hp).toBe(40)
    expect(res).toMatchObject({ ok: true, amount: 0, consumed: true })
    expect(countOf('tFlatHp')).toBe(0)
  })

  it('percentages are of the EFFECTIVE max — an equip bonus raises the payout', () => {
    addItem('itam_amuletMana')
    equipItem('itam_amuletMana') // manaMax 10 → effective 20
    setAttribute('mana', 0)
    addItem('tPctMana')
    useItem('tPctMana') // 50% of the EFFECTIVE 20 = 10, not 50% of the base 10
    expect(playerStats.value.mana).toBe(10)
  })

  it('percentual restore clamps at the effective max too', () => {
    setAttribute('hp', 30)
    addItem('tPctHp') // +20 → 50, capped at 40
    expect(useItem('tPctHp')).toMatchObject({ amount: 10 })
    expect(playerStats.value.hp).toBe(40)
  })

  it('one food fills BOTH pools — the thing restoreHp/restoreMana could not do', () => {
    setAttribute('hp', 10)
    setAttribute('mana', 0)
    addItem('tBoth')
    const res = useItem('tBoth') // hp 8 + mana 3
    expect(playerStats.value.hp).toBe(18)
    expect(playerStats.value.mana).toBe(3)
    // `amount` is the combined total actually delivered
    expect(res).toMatchObject({ amount: 11 })
  })

  it('a pool that is already full does not drag the other pool down', () => {
    setAttribute('hp', 40) // full
    setAttribute('mana', 0)
    addItem('tBoth')
    expect(useItem('tBoth')).toMatchObject({ amount: 3 }) // only the mana landed
    expect(playerStats.value.hp).toBe(40)
    expect(playerStats.value.mana).toBe(3)
  })
})
