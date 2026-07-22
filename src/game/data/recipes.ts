/**
 * Crafting recipes — Gothic's smithing / alchemy / cooking chains reduced to
 * a data-driven recipe list (design doc "World interactables & crafting").
 * Each recipe names its input stack(s), the station kind it must run at, an
 * optional talent gate, and the produced output.
 *
 * The definitions live per-domain under `data/recipes/` (smithing, alchemy,
 * cooking, leather, woodwork); this module is the thin INDEX that aggregates
 * them into `RECIPES` and re-exports the stable public surface — `RECIPES`,
 * `recipeDef`, `recipesForStation`, `StationKind`, `RecipeDef` — so every
 * existing importer keeps compiling unchanged. See alchemy-job.md §"File map".
 */

export type { StationKind, RecipeDef } from './recipes/types'
import type { RecipeDef, StationKind } from './recipes/types'
import { SMITHING_RECIPES } from './recipes/smithing'
import { ALCHEMY_RECIPES } from './recipes/alchemy'
import { COOKING_RECIPES } from './recipes/cooking'
import { LEATHER_RECIPES } from './recipes/leather'
import { JEWELRY_RECIPES } from './recipes/jewelry'
import { WOODWORK_RECIPES } from './recipes/woodwork'
import { SCROLLCRAFT_RECIPES } from './recipes/scrollcraft'
import { RUNECRAFT_RECIPES } from './recipes/runecraft'
import { WEAPONSMITH_RECIPES } from './recipes/weaponsmith'

// Re-export the alchemy trainer helper so A4's trainer table can list the
// learnable alchemy recipes without hard-coding them.
export { alchemyRecipeIds } from './recipes/alchemy'
// Same for the rune-shrine recipes the mage trainers teach.
export { runecraftRecipeIds } from './recipes/runecraft'
// …and Armourer Dorn's nine armour patterns (teach order + LP prices).
export { ARMOR_RECIPE_OFFERS } from './recipes/leather'
// …and Smith Gorlan's thirteen weapon patterns (data/weaponsmith.ts).
export { SMITH_RECIPE_OFFERS } from './weaponsmith'

export const RECIPES: RecipeDef[] = [
  ...SMITHING_RECIPES,
  ...ALCHEMY_RECIPES,
  ...COOKING_RECIPES,
  ...LEATHER_RECIPES,
  ...JEWELRY_RECIPES,
  ...WOODWORK_RECIPES,
  ...SCROLLCRAFT_RECIPES,
  ...RUNECRAFT_RECIPES,
  ...WEAPONSMITH_RECIPES
]

// ─── Dynamic recipe registry (custom spellcraft — systems/spellcraft.ts) ────
// A custom spell saved as a RUNE injects its `writeScroll_<spellId>` recipe
// here so it appears at the scroll desk. Static RECIPES win on id collision.
// Re-registered from the persisted custom-spell list at module init.
const DYNAMIC_RECIPES = new Map<string, RecipeDef>()

export const registerDynamicRecipe = (def: RecipeDef): void => {
  DYNAMIC_RECIPES.set(def.id, def)
}

export const unregisterDynamicRecipe = (id: string): void => {
  DYNAMIC_RECIPES.delete(id)
}

export const recipeDef = (id: string): RecipeDef | undefined =>
  RECIPES.find((r) => r.id === id) ?? DYNAMIC_RECIPES.get(id)
export const recipesForStation = (station: StationKind): RecipeDef[] => [
  ...RECIPES.filter((r) => r.station === station),
  ...[...DYNAMIC_RECIPES.values()].filter((r) => r.station === station)
]
