// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest'
import { __resetEpicState } from '@/use/useEpicState'
import { resetPlayerStats, playerStats, setAttribute } from '@/game/stats'
import { knowsRecipe, __resetCookbook } from '@/game/systems/cookbook'
import { learnRecipeForLp } from '@/game/systems/progression'
import { TRAINERS } from '@/game/data/trainers'
import { alchemyRecipeIds, ALCHEMY_RECIPES } from '@/game/data/recipes/alchemy'
import { recipeDef } from '@/game/data/recipes'

/**
 * Alchemist Vera teaches the alchemy recipes for Learning Points.
 *
 * `learnRecipeForLp` is the trainer-side learn fn TrainerPanel calls for a
 * `recipe` offer: it spends LP and adds the recipe to the cookbook, refusing a
 * re-learn or an unaffordable purchase — the same `{ ok }` contract the other
 * learn fns use.
 */

beforeEach(() => {
  __resetEpicState()
  resetPlayerStats()
  __resetCookbook()
})

describe('learnRecipeForLp', () => {
  it('spends the LP and adds the recipe to the cookbook', () => {
    setAttribute('lp', 10)
    expect(knowsRecipe('brewMana')).toBe(false)
    const res = learnRecipeForLp('brewMana', 2)
    expect(res).toEqual({ ok: true, cost: 2, newValue: 1 })
    expect(playerStats.value.lp).toBe(8)
    expect(knowsRecipe('brewMana')).toBe(true)
  })

  it('refuses to re-learn a recipe already known (and spends nothing)', () => {
    setAttribute('lp', 10)
    learnRecipeForLp('brewMana', 2)
    expect(playerStats.value.lp).toBe(8)
    const res = learnRecipeForLp('brewMana', 2)
    expect(res).toEqual({ ok: false, reason: 'capReached' })
    expect(playerStats.value.lp).toBe(8) // no double charge
  })

  it('refuses when the player cannot afford it (and learns nothing)', () => {
    setAttribute('lp', 4)
    const res = learnRecipeForLp('brewElixirStr', 5)
    expect(res).toEqual({ ok: false, reason: 'noLp' })
    expect(playerStats.value.lp).toBe(4)
    expect(knowsRecipe('brewElixirStr')).toBe(false)
  })
})

describe("Vera's trainer table", () => {
  const alchemist = TRAINERS.alchemist

  it('offers the learnable alchemy recipes in teach order, then the two apprentice-only master elixirs', () => {
    expect(alchemist).toBeTruthy()
    // the ordinary, always-available brews Vera teaches anyone
    const publicOffers = alchemist.offers.filter((o) => !o.apprenticeOnly).map((o) => o.recipeId)
    expect(publicOffers).toEqual(alchemyRecipeIds())
    // her two master recipes, taught only to her committed apprentice
    const apprentice = alchemist.offers.filter((o) => o.apprenticeOnly).map((o) => o.recipeId)
    expect(apprentice).toEqual(['brewElixirArcaneWell', 'brewElixirWarMastery'])
  })

  it('every offer is a recipe offer with a positive LP cost', () => {
    for (const o of alchemist.offers) {
      expect(o.kind).toBe('recipe')
      expect(o.recipeId).toBeTruthy()
      expect(o.cost).toBeGreaterThan(0)
    }
  })

  it('does not teach the free essence brews (Vera GRANTS both in the basics talk)', () => {
    expect(alchemist.offers.some((o) => o.recipeId === 'brewHealing')).toBe(false)
    expect(alchemist.offers.some((o) => o.recipeId === 'brewMana')).toBe(false)
  })

  it('scales cost with potency — extracts 1 LP, big/battle 2 LP, permanent elixirs 5 LP', () => {
    const cost = (id: string): number => alchemist.offers.find((o) => o.recipeId === id)!.cost!
    expect(cost('brewExtractHp')).toBe(1)
    expect(cost('brewExtractMana')).toBe(1)
    expect(cost('brewBigHealing')).toBe(2)
    expect(cost('brewBigMana')).toBe(2)
    expect(cost('brewAttack')).toBe(2)
    expect(cost('brewDefense')).toBe(2)
    expect(cost('brewElixirStr')).toBe(5)
    expect(cost('brewElixirDex')).toBe(5)
    expect(cost('brewElixirHp')).toBe(5)
    expect(cost('brewElixirMana')).toBe(5)
    expect(cost('brewExtractHp')).toBeLessThan(cost('brewBigHealing'))
    expect(cost('brewBigHealing')).toBeLessThan(cost('brewElixirHp'))
  })

  it('every permanent-elixir recipe demands the legendary King\'s Sorrel', () => {
    for (const id of ['brewElixirStr', 'brewElixirDex', 'brewElixirHp', 'brewElixirMana']) {
      const def = recipeDef(id)!
      expect(def.inputs.some((i) => i.id === 'itfo_kingsSorrel' && i.count >= 1)).toBe(true)
    }
  })

  it('every offered recipe resolves to a real learnable alchemy recipe', () => {
    for (const o of alchemist.offers) {
      const def = recipeDef(o.recipeId!)
      expect(def).toBeTruthy()
      expect(def!.station).toBe('alchemy')
      expect(def!.learned).toBe(true)
      // sanity: it is in the alchemy domain table
      expect(ALCHEMY_RECIPES.some((r) => r.id === o.recipeId)).toBe(true)
    }
  })
})
