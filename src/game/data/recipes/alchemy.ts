import type { RecipeDef } from './types'

/**
 * Alchemy domain — herbs + flask → potions, and the King's-Sorrel-gated
 * PERMANENT elixirs. See alchemy-job.md.
 *
 * Every alchemy recipe EXCEPT `brewHealing` is `learned: true`: they are now
 * taught by Alchemist Vera for LP (talk to her → "What can you teach me?" →
 * teach modal → learn for LP). CraftPanel hides a `learned` recipe until
 * `knowsRecipe(id)`, so a learnable brew stays off the bench until Vera teaches
 * it. `brewHealing` stays FREE — it is the starter brew every alchemist knows.
 */
export const ALCHEMY_RECIPES: RecipeDef[] = [
  // ── alchemy: herbs + flask → healing potion (the free starter brew) ──
  {
    id: 'brewHealing',
    nameKey: 'brewHealing',
    station: 'alchemy',
    inputs: [{ id: 'herb', count: 2 }, { id: 'flask', count: 1 }],
    output: { id: 'potionHp', count: 1 }
  },
  // ── alchemy: the PLANT chain. Tiered plants concentrate into potions that
  //    beat eating them raw (3x healPlant = 30 HP grazed vs 50 in a flask), and
  //    King's Sorrel — worthless eaten, 5 HP for 500g — is the irreplaceable
  //    base of every PERMANENT elixir. That is the whole point of the plant: it
  //    is the gate, which is why it only grows deep. See alchemy-job.md.
  {
    id: 'brewMana',
    nameKey: 'brewMana',
    station: 'alchemy',
    inputs: [{ id: 'manaNettle', count: 2 }, { id: 'flask', count: 1 }],
    output: { id: 'potionMana', count: 1 },
    learned: true
  },
  {
    id: 'brewStrongHealing',
    nameKey: 'brewStrongHealing',
    station: 'alchemy',
    inputs: [{ id: 'healHerb', count: 2 }, { id: 'healPlant', count: 2 }, { id: 'flask', count: 1 }],
    output: { id: 'potionHp', count: 2 },
    learned: true
  },
  // The four permanent elixirs. Each takes ONE King's Sorrel plus the tier-3
  // plant of its own school, so the two lines the player has been grazing all
  // game turn out to have a second, better use. `flask` keeps them on the same
  // economy as every other brew.
  {
    id: 'brewElixirStr',
    nameKey: 'brewElixirStr',
    station: 'alchemy',
    inputs: [{ id: 'kingsSorrel', count: 1 }, { id: 'healRoot', count: 2 }, { id: 'flask', count: 1 }],
    output: { id: 'elixirStr', count: 1 },
    learned: true
  },
  {
    id: 'brewElixirDex',
    nameKey: 'brewElixirDex',
    station: 'alchemy',
    inputs: [{ id: 'kingsSorrel', count: 1 }, { id: 'swiftLeaf', count: 2 }, { id: 'flask', count: 1 }],
    output: { id: 'elixirDex', count: 1 },
    learned: true
  },
  {
    id: 'brewElixirHp',
    nameKey: 'brewElixirHp',
    station: 'alchemy',
    inputs: [{ id: 'kingsSorrel', count: 1 }, { id: 'healRoot', count: 3 }, { id: 'healHerb', count: 2 }, { id: 'flask', count: 1 }],
    output: { id: 'elixirHp', count: 1 },
    learned: true
  },
  {
    id: 'brewElixirMana',
    nameKey: 'brewElixirMana',
    station: 'alchemy',
    inputs: [{ id: 'kingsSorrel', count: 1 }, { id: 'manaRoot', count: 3 }, { id: 'manaHerb', count: 2 }, { id: 'flask', count: 1 }],
    output: { id: 'elixirMana', count: 1 },
    learned: true
  }
]

/**
 * The learnable alchemy recipe ids, in the order Alchemist Vera teaches them
 * (cheap brews first, permanent elixirs last). Consumed by the trainer table
 * (`data/trainers.ts`) so it need not hard-code the id list. `brewHealing` is
 * deliberately absent — it is the free starter brew, not a taught recipe.
 */
export const alchemyRecipeIds = (): string[] => [
  'brewMana',
  'brewStrongHealing',
  'brewElixirStr',
  'brewElixirDex',
  'brewElixirHp',
  'brewElixirMana'
]
