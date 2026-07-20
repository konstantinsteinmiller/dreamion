import { describe, it, expect } from 'vitest'
import { RECIPES, recipeDef, recipesForStation, alchemyRecipeIds } from '@/game/data/recipes'

/**
 * Guards the recipe split (per-domain files under `data/recipes/` re-aggregated
 * by the `recipes.ts` index) and the alchemy `learned` flags Vera's teaching
 * depends on. If the split ever drops or duplicates a recipe, the id snapshot
 * fails; if an alchemy recipe loses/gains a `learned` flag, the flag test fails.
 */

// The complete id set BEFORE the split — snapshotted so a lost/duplicated
// recipe fails loudly. Order-independent (sorted on both sides).
const EXPECTED_IDS = [
  'reforgeArrows',
  'smeltIron',
  'smeltGold',
  'heatSteel',
  'forgeBlade',
  'grindBlade',
  'brewHealing',
  'brewMana',
  'brewStrongHealing',
  'brewElixirStr',
  'brewElixirDex',
  'brewElixirHp',
  'brewElixirMana',
  // Alchemist Vera's two apprentice-only master elixirs
  'brewElixirArcaneWell',
  'brewElixirWarMastery',
  'grillMeat',
  'cookStew',
  'bakeRiceBread',
  'makeFruitSalad',
  'cookMeatHangover',
  'cookMushroomStew',
  'cookHeartyRoast',
  'brewArcaneBroth',
  'tanSkin',
  'hardenLeather',
  'craftArmorLight',
  'craftArmorMedium',
  'craftArmorHeavy',
  // Jeweler Isolde's workbench chain (data/recipes/jewelry.ts): three open
  // bands + her two apprentice-only masterworks
  'craftRingStr',
  'craftRingDex',
  'craftAmuletMana',
  'craftRingSovereign',
  'craftAmuletAbyssal',
  'splitSticks',
  'fletchBolts',
  'fletchArrows',
  'carveLockpicks',
  'writeScrollFireball',
  'writeScrollFire',
  'writeScrollFireStorm',
  // the full-roster scroll expansion (one write recipe per learnable spell)
  'writeScrollFireRain',
  'writeScrollHeal',
  'writeScrollHealLight',
  'writeScrollIce',
  'writeScrollIceCube',
  'writeScrollIceLance',
  'writeScrollIceWave',
  'writeScrollPyrokinesis',
  'writeScrollSummonGolem',
  'writeScrollSummonGuardian',
  'writeScrollSummonIceGolem',
  'writeScrollSummonWolf',
  'writeScrollThunderbolt',
  'writeScrollThunderstorm',
  'writeScrollZap',
  // the RUNE MAGIC expansion (data/recipes/runecraft.ts, station 'runeShrine')
  'runecraftFireBolt',
  'runecraftFireball',
  'runecraftFireStorm',
  'runecraftIceBolt',
  'runecraftIceLance',
  'runecraftZap',
  'runecraftThunderbolt',
  'runecraftSummonWolf',
  'runecraftSummonIceGolem',
  'runecraftHealLight',
  'runecraftHeal'
].sort()

const LEARNABLE_ALCHEMY = ['brewMana', 'brewStrongHealing', 'brewElixirStr', 'brewElixirDex', 'brewElixirHp', 'brewElixirMana']

describe('recipe split', () => {
  it('RECIPES still contains exactly the id set it did before the split', () => {
    const ids = RECIPES.map((r) => r.id).sort()
    expect(ids).toEqual(EXPECTED_IDS)
  })

  it('has no duplicate recipe ids', () => {
    const ids = RECIPES.map((r) => r.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('recipeDef and recipesForStation resolve through the re-export', () => {
    expect(recipeDef('grindBlade')?.station).toBe('grindstone')
    expect(recipesForStation('alchemy').map((r) => r.id)).toContain('brewHealing')
  })
})

describe('alchemy recipes are learnable (except the starter brew)', () => {
  it('the 6 named alchemy recipes carry learned === true', () => {
    for (const id of LEARNABLE_ALCHEMY) {
      expect(recipeDef(id)?.learned, id).toBe(true)
    }
  })

  it('brewHealing stays free (no learned flag)', () => {
    expect(recipeDef('brewHealing')?.learned).toBeUndefined()
  })

  it('alchemyRecipeIds() returns exactly those 6 in teach order', () => {
    expect(alchemyRecipeIds()).toEqual(LEARNABLE_ALCHEMY)
  })
})
