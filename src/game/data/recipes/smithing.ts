import type { RecipeDef } from './types'

/**
 * Smithing domain — fletching salvage, ore smelting, and the raw-steel →
 * heated → hammered blade → ground sword chain (forge / anvil / grindstone).
 * The chain is a sequence of one-step recipes each needing the previous
 * product, so the player performs the steps in order.
 */
export const SMITHING_RECIPES: RecipeDef[] = [
  // ── fletching: salvage cracked arrows back into usable ones ──
  {
    id: 'reforgeArrows',
    nameKey: 'reforgeArrows',
    station: 'anvil',
    inputs: [{ id: 'itmi_crackedArrow', count: 3 }],
    output: { id: 'itmu_arrow', count: 2 }
  },
  // ── smelting: mined ore → usable metal. `smeltGold` outputs the currency
  //    item itself (GOLD_ID) — `addGold` is just a wrapper around
  //    addItem(GOLD_ID, n) and `goldCount` reads countOf(GOLD_ID), so the
  //    generic craft() output path credits the purse with no special-casing.
  {
    id: 'smeltIron',
    nameKey: 'smeltIron',
    station: 'forge',
    inputs: [{ id: 'itmi_ironOre', count: 2 }],
    output: { id: 'itmi_rawSteel', count: 1 }
  },
  {
    id: 'smeltGold',
    nameKey: 'smeltGold',
    station: 'forge',
    inputs: [{ id: 'itmi_goldOre', count: 1 }],
    output: { id: 'itmi_gold', count: 25 }
  },
  // ── smithing chain: raw steel → heated → hammered blade → ground sword ──
  {
    id: 'heatSteel',
    nameKey: 'heatSteel',
    station: 'forge',
    inputs: [{ id: 'itmi_rawSteel', count: 1 }],
    output: { id: 'itmi_heatedSteel', count: 1 }
  },
  {
    id: 'forgeBlade',
    nameKey: 'forgeBlade',
    station: 'anvil',
    inputs: [{ id: 'itmi_heatedSteel', count: 1 }],
    output: { id: 'itmi_roughBlade', count: 1 }
  },
  {
    id: 'grindBlade',
    nameKey: 'grindBlade',
    station: 'grindstone',
    inputs: [{ id: 'itmi_roughBlade', count: 1 }],
    output: { id: 'itmw_swordShort', count: 1 },
    talent: { id: 'acrobatics', min: 0 }, // placeholder smithing talent slot
    // finishing a blade under Smith Gorlan's apprenticeship trains the hand
    // that will wield it (see crafting.ts — +7 to oneHand/twoHand, capped 100)
    grantsWeaponProficiency: true
  }
]
