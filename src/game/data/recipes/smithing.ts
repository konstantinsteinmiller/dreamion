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
  }
]
