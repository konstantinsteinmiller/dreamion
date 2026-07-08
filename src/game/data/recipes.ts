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

export type StationKind = 'forge' | 'anvil' | 'grindstone' | 'alchemy' | 'cauldron'

export interface RecipeDef {
  id: string
  nameKey: string
  station: StationKind
  inputs: InvEntry[]
  output: InvEntry
  /** Optional talent required (e.g. smithing/alchemy tier ≥ 1). */
  talent?: { id: SkillId; min: number }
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
  }
]

export const recipeDef = (id: string): RecipeDef | undefined => RECIPES.find((r) => r.id === id)
export const recipesForStation = (station: StationKind): RecipeDef[] => RECIPES.filter((r) => r.station === station)
