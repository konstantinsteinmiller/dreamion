import type { InvEntry } from '../../systems/inventory'
import type { SkillId } from '../../stats'

/**
 * Shared recipe types for the per-domain recipe files under `data/recipes/`.
 * Kept in their own module so the domain files (smithing/alchemy/cooking/…)
 * and the `recipes.ts` index can all import them without a circular reference.
 */

export type StationKind = 'forge' | 'anvil' | 'grindstone' | 'alchemy' | 'cauldron' | 'tanningRack' | 'workbench' | 'woodwork' | 'scrollDesk'

export interface RecipeDef {
  id: string
  nameKey: string
  station: StationKind
  inputs: InvEntry[]
  output: InvEntry
  /** Optional talent required (e.g. smithing/alchemy tier ≥ 1). */
  talent?: { id: SkillId; min: number }
  /** Must be learned (recipe scroll, or taught by a trainer) before it can be crafted. */
  learned?: boolean
}
