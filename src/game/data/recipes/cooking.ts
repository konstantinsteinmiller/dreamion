import type { RecipeDef } from './types'

/**
 * Cooking domain — raw ingredients → dishes at the cauldron/stove.
 * `grillMeat`/`cookStew` stay FREE (every player can already make them, and
 * gating them now would break existing saves); the richer dishes are
 * `learned: true`, taught by recipe scrolls (see `cookbook.ts`). See cook-job.md.
 */
export const COOKING_RECIPES: RecipeDef[] = [
  // ── cooking: raw meat → grilled meat / stew at the stove ──
  {
    id: 'grillMeat',
    nameKey: 'grillMeat',
    station: 'cauldron',
    inputs: [{ id: 'itfo_meat', count: 1 }],
    output: { id: 'itfo_grilledMeat', count: 1 }
  },
  {
    id: 'cookStew',
    nameKey: 'cookStew',
    station: 'cauldron',
    inputs: [{ id: 'itfo_meat', count: 2 }],
    output: { id: 'itfo_stew', count: 1 }
  },
  // ── learned cooking: taught by recipe scrolls (see the `recipe*` items and
  //    `cookbook.ts`). `grillMeat`/`cookStew` above stay FREE — players can
  //    already make them, and gating them now would break existing saves.
  {
    id: 'bakeRiceBread',
    nameKey: 'bakeRiceBread',
    station: 'cauldron',
    inputs: [{ id: 'itfo_rice', count: 2 }, { id: 'itfo_herb', count: 1 }],
    output: { id: 'itfo_riceBread', count: 1 },
    learned: true
  },
  {
    id: 'makeFruitSalad',
    nameKey: 'makeFruitSalad',
    station: 'cauldron',
    inputs: [{ id: 'itfo_apple', count: 2 }, { id: 'itfo_berry', count: 2 }],
    output: { id: 'itfo_fruitSalad', count: 1 },
    learned: true
  },
  {
    id: 'cookMeatHangover',
    nameKey: 'cookMeatHangover',
    station: 'cauldron',
    inputs: [{ id: 'itfo_meat', count: 3 }, { id: 'itfo_rice', count: 1 }, { id: 'itfo_herb', count: 1 }],
    output: { id: 'itfo_meatHangover', count: 1 },
    learned: true
  },
  {
    id: 'cookMushroomStew',
    nameKey: 'cookMushroomStew',
    station: 'cauldron',
    inputs: [{ id: 'itfo_mushroom', count: 3 }, { id: 'itfo_herb', count: 1 }],
    output: { id: 'itfo_mushroomStew', count: 1 },
    learned: true
  },
  {
    id: 'cookHeartyRoast',
    nameKey: 'cookHeartyRoast',
    station: 'cauldron',
    inputs: [{ id: 'itfo_grilledMeat', count: 2 }, { id: 'itfo_rice', count: 1 }, { id: 'itfo_herb', count: 2 }],
    output: { id: 'itfo_heartyRoast', count: 1 },
    learned: true
  },
  {
    id: 'brewArcaneBroth',
    nameKey: 'brewArcaneBroth',
    station: 'cauldron',
    inputs: [{ id: 'itfo_mushroom', count: 4 }, { id: 'itfo_berry', count: 2 }, { id: 'itfo_herb', count: 2 }],
    output: { id: 'itfo_arcaneBroth', count: 1 },
    learned: true
  }
]
