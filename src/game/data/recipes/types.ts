import type { InvEntry } from '../../systems/inventory'
import type { SkillId } from '../../stats'

/**
 * Shared recipe types for the per-domain recipe files under `data/recipes/`.
 * Kept in their own module so the domain files (smithing/alchemy/cooking/…)
 * and the `recipes.ts` index can all import them without a circular reference.
 */

export type StationKind = 'forge' | 'anvil' | 'grindstone' | 'quench' | 'alchemy' | 'cauldron' | 'tanningRack' | 'workbench' | 'woodwork' | 'scrollDesk' | 'runeShrine' | 'spellCrystal'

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
  /** Downstream step of a taught chain: this recipe unlocks when ANOTHER
   *  recipe id is in the cookbook (e.g. `quenchClaymore`/`grindClaymore`
   *  unlock with `smithClaymore` — buying the anvil pattern opens the whole
   *  quench→grind chain). Implies the learned gate; checked by `canCraft`
   *  and the CraftPanel filter. */
  learnedWith?: string
  /** Minimum MAGIC CIRCLE (the player's `magicCircle` stat, raised by mage
   *  trainers) required to craft — the rune-shrine gate. Unlike `talent` this is
   *  not a SkillId: circles live beside skills on playerStats (see stats.ts). */
  circle?: number
  /** Smith-apprenticeship perk hook: when set, crafting this recipe as
   *  Smith Gorlan's committed apprentice grants a permanent weapon-proficiency
   *  boost to the skill matching the OUTPUT weapon (`twoHand` if the output item
   *  is two-handed, else `oneHand`). Ignored for anyone who is not the smith's
   *  apprentice. See `crafting.ts` for the applied amount/cap. */
  grantsWeaponProficiency?: boolean
}
