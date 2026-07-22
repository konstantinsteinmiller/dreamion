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
  // Smith Gorlan's weapon chain (data/weaponsmith.ts): the iron bar + the
  // smith→quench→grind triplet for each of the 13 taught patterns
  'forgeIronBar',
  ...['SwordLong', 'Broadsword', 'BastardSword', 'Claymore', 'Zweihander',
    'AxeHand', 'MorningStar', 'AxeBattle', 'AxeWar', 'WarMaul',
    'LanceIron', 'Halberd', 'WarPike'
  ].flatMap((k) => [`smith${k}`, `quench${k}`, `grind${k}`]),
  'brewHealing',
  'brewMana',
  'brewExtractHp',
  'brewExtractMana',
  'brewBigHealing',
  'brewBigMana',
  'brewAttack',
  'brewDefense',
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
  // Armourer Dorn's forge patterns: the adventurer line + the three
  // apprentice-only hero masterworks (all `learned`, taught for LP)
  'craftArmorAdventLight',
  'craftArmorAdvent',
  'craftArmorAdventPro',
  'craftArmorHeroRobe',
  'craftArmorHeroLeather',
  'craftArmorHeroKnight',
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

const LEARNABLE_ALCHEMY = ['brewExtractHp', 'brewExtractMana', 'brewStrongHealing', 'brewBigHealing', 'brewBigMana', 'brewAttack', 'brewDefense', 'brewElixirStr', 'brewElixirDex', 'brewElixirHp', 'brewElixirMana']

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

  it('brewHealing is learned-gated (Vera GRANTS it in the basics talk, no LP)', () => {
    expect(recipeDef('brewHealing')?.learned).toBe(true)
    expect(recipeDef('brewMana')?.learned).toBe(true)
  })

  it('alchemyRecipeIds() returns exactly the LP-taught brews in teach order', () => {
    expect(alchemyRecipeIds()).toEqual(LEARNABLE_ALCHEMY)
  })
})
