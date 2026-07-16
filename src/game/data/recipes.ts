import type { InvEntry } from '../systems/inventory'
import type { SkillId } from '../stats'

/**
 * Crafting recipes — Gothic's smithing / alchemy / cooking chains reduced to
 * a data-driven recipe list (design doc "World interactables & crafting").
 * Each recipe names its input stack(s), the station kind it must run at, an
 * optional talent gate, and the produced output. The smithing chain is
 * modelled as a sequence of one-step recipes (raw → heated → blade), each
 * needing the previous product, so the player performs the steps in order.
 */

export type StationKind = 'forge' | 'anvil' | 'grindstone' | 'alchemy' | 'cauldron' | 'tanningRack' | 'workbench' | 'woodwork'

export interface RecipeDef {
  id: string
  nameKey: string
  station: StationKind
  inputs: InvEntry[]
  output: InvEntry
  /** Optional talent required (e.g. smithing/alchemy tier ≥ 1). */
  talent?: { id: SkillId; min: number }
  /** Must be learned from a recipe scroll before it can be cooked. */
  learned?: boolean
}

export const RECIPES: RecipeDef[] = [
  // ── fletching: salvage cracked arrows back into usable ones ──
  {
    id: 'reforgeArrows',
    nameKey: 'reforgeArrows',
    station: 'anvil',
    inputs: [{ id: 'crackedArrow', count: 3 }],
    output: { id: 'arrow', count: 2 }
  },
  // ── smelting: mined ore → usable metal. `smeltGold` outputs the currency
  //    item itself (GOLD_ID) — `addGold` is just a wrapper around
  //    addItem(GOLD_ID, n) and `goldCount` reads countOf(GOLD_ID), so the
  //    generic craft() output path credits the purse with no special-casing.
  {
    id: 'smeltIron',
    nameKey: 'smeltIron',
    station: 'forge',
    inputs: [{ id: 'ironOre', count: 2 }],
    output: { id: 'rawSteel', count: 1 }
  },
  {
    id: 'smeltGold',
    nameKey: 'smeltGold',
    station: 'forge',
    inputs: [{ id: 'goldOre', count: 1 }],
    output: { id: 'gold', count: 25 }
  },
  // ── smithing chain: raw steel → heated → hammered blade → ground sword ──
  {
    id: 'heatSteel',
    nameKey: 'heatSteel',
    station: 'forge',
    inputs: [{ id: 'rawSteel', count: 1 }],
    output: { id: 'heatedSteel', count: 1 }
  },
  {
    id: 'forgeBlade',
    nameKey: 'forgeBlade',
    station: 'anvil',
    inputs: [{ id: 'heatedSteel', count: 1 }],
    output: { id: 'roughBlade', count: 1 }
  },
  {
    id: 'grindBlade',
    nameKey: 'grindBlade',
    station: 'grindstone',
    inputs: [{ id: 'roughBlade', count: 1 }],
    output: { id: 'swordShort', count: 1 },
    talent: { id: 'acrobatics', min: 0 } // placeholder smithing talent slot
  },
  // ── alchemy: herbs + flask → healing potion ──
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
    output: { id: 'potionMana', count: 1 }
  },
  {
    id: 'brewStrongHealing',
    nameKey: 'brewStrongHealing',
    station: 'alchemy',
    inputs: [{ id: 'healHerb', count: 2 }, { id: 'healPlant', count: 2 }, { id: 'flask', count: 1 }],
    output: { id: 'potionHp', count: 2 }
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
    output: { id: 'elixirStr', count: 1 }
  },
  {
    id: 'brewElixirDex',
    nameKey: 'brewElixirDex',
    station: 'alchemy',
    inputs: [{ id: 'kingsSorrel', count: 1 }, { id: 'swiftLeaf', count: 2 }, { id: 'flask', count: 1 }],
    output: { id: 'elixirDex', count: 1 }
  },
  {
    id: 'brewElixirHp',
    nameKey: 'brewElixirHp',
    station: 'alchemy',
    inputs: [{ id: 'kingsSorrel', count: 1 }, { id: 'healRoot', count: 3 }, { id: 'healHerb', count: 2 }, { id: 'flask', count: 1 }],
    output: { id: 'elixirHp', count: 1 }
  },
  {
    id: 'brewElixirMana',
    nameKey: 'brewElixirMana',
    station: 'alchemy',
    inputs: [{ id: 'kingsSorrel', count: 1 }, { id: 'manaRoot', count: 3 }, { id: 'manaHerb', count: 2 }, { id: 'flask', count: 1 }],
    output: { id: 'elixirMana', count: 1 }
  },
  // ── cooking: raw meat → grilled meat / stew at the stove ──
  {
    id: 'grillMeat',
    nameKey: 'grillMeat',
    station: 'cauldron',
    inputs: [{ id: 'meat', count: 1 }],
    output: { id: 'grilledMeat', count: 1 }
  },
  {
    id: 'cookStew',
    nameKey: 'cookStew',
    station: 'cauldron',
    inputs: [{ id: 'meat', count: 2 }],
    output: { id: 'stew', count: 1 }
  },
  // ── learned cooking: taught by recipe scrolls (see the `recipe*` items and
  //    `cookbook.ts`). `grillMeat`/`cookStew` above stay FREE — players can
  //    already make them, and gating them now would break existing saves.
  {
    id: 'bakeRiceBread',
    nameKey: 'bakeRiceBread',
    station: 'cauldron',
    inputs: [{ id: 'rice', count: 2 }, { id: 'herb', count: 1 }],
    output: { id: 'riceBread', count: 1 },
    learned: true
  },
  {
    id: 'makeFruitSalad',
    nameKey: 'makeFruitSalad',
    station: 'cauldron',
    inputs: [{ id: 'apple', count: 2 }, { id: 'berry', count: 2 }],
    output: { id: 'fruitSalad', count: 1 },
    learned: true
  },
  {
    id: 'cookMeatHangover',
    nameKey: 'cookMeatHangover',
    station: 'cauldron',
    inputs: [{ id: 'meat', count: 3 }, { id: 'rice', count: 1 }, { id: 'herb', count: 1 }],
    output: { id: 'meatHangover', count: 1 },
    learned: true
  },
  {
    id: 'cookMushroomStew',
    nameKey: 'cookMushroomStew',
    station: 'cauldron',
    inputs: [{ id: 'mushroom', count: 3 }, { id: 'herb', count: 1 }],
    output: { id: 'mushroomStew', count: 1 },
    learned: true
  },
  {
    id: 'cookHeartyRoast',
    nameKey: 'cookHeartyRoast',
    station: 'cauldron',
    inputs: [{ id: 'grilledMeat', count: 2 }, { id: 'rice', count: 1 }, { id: 'herb', count: 2 }],
    output: { id: 'heartyRoast', count: 1 },
    learned: true
  },
  {
    id: 'brewArcaneBroth',
    nameKey: 'brewArcaneBroth',
    station: 'cauldron',
    inputs: [{ id: 'mushroom', count: 4 }, { id: 'berry', count: 2 }, { id: 'herb', count: 2 }],
    output: { id: 'arcaneBroth', count: 1 },
    learned: true
  },
  // ── leather-working: raw skins → leather → hardened leather at the rack ──
  {
    id: 'tanSkin',
    nameKey: 'tanSkin',
    station: 'tanningRack',
    inputs: [{ id: 'skin', count: 3 }],
    output: { id: 'leather', count: 1 },
    talent: { id: 'tanning', min: 1 }
  },
  {
    id: 'hardenLeather',
    nameKey: 'hardenLeather',
    station: 'tanningRack',
    inputs: [{ id: 'leather', count: 2 }],
    output: { id: 'hardenedLeather', count: 1 },
    talent: { id: 'hardening', min: 1 }
  },
  // ── armour crafting: the workbench chain. `armorCraft` is tiered 1..3, so
  //    each armour tier gates on one more learned tier than the last.
  {
    id: 'craftArmorLight',
    nameKey: 'craftArmorLight',
    station: 'workbench',
    inputs: [{ id: 'leather', count: 4 }],
    output: { id: 'armorLeatherLight', count: 1 },
    talent: { id: 'armorCraft', min: 1 }
  },
  {
    id: 'craftArmorMedium',
    nameKey: 'craftArmorMedium',
    station: 'workbench',
    inputs: [{ id: 'leather', count: 6 }, { id: 'hardenedLeather', count: 2 }],
    output: { id: 'armorLeatherMedium', count: 1 },
    talent: { id: 'armorCraft', min: 2 }
  },
  {
    id: 'craftArmorHeavy',
    nameKey: 'craftArmorHeavy',
    station: 'workbench',
    inputs: [{ id: 'leather', count: 4 }, { id: 'hardenedLeather', count: 6 }],
    output: { id: 'armorLeatherHeavy', count: 1 },
    talent: { id: 'armorCraft', min: 3 }
  },
  // ── woodworking: the felled stems get split down at the bench outside the
  //    farmhouse. Deliberately UNGATED (no talent, no scroll): the lumber loop's
  //    reward has to be reachable the moment the player buys an axe, and every
  //    output here is a consumable the town already sells — the bench makes them
  //    cheaper for a woodcutter, it does not unlock anything new.
  {
    id: 'carveArrows',
    nameKey: 'carveArrows',
    station: 'woodwork',
    inputs: [{ id: 'woodStem', count: 1 }],
    output: { id: 'arrow', count: 10 }
  },
  {
    id: 'carveBolts',
    nameKey: 'carveBolts',
    station: 'woodwork',
    inputs: [{ id: 'woodStem', count: 1 }],
    output: { id: 'bolt', count: 8 }
  },
  {
    id: 'carveTorches',
    nameKey: 'carveTorches',
    station: 'woodwork',
    inputs: [{ id: 'woodStem', count: 2 }],
    output: { id: 'torch', count: 3 }
  }
]

export const recipeDef = (id: string): RecipeDef | undefined => RECIPES.find((r) => r.id === id)
export const recipesForStation = (station: StationKind): RecipeDef[] => RECIPES.filter((r) => r.station === station)
