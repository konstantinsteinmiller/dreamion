import { ref } from 'vue'
import { getState, setState } from '@/use/useEpicState'
import { G2_COOKBOOK_KEY } from '@/keys'

/**
 * COOKBOOK state layer — the recipes the player has learned from scrolls.
 *
 * Gothic 2's stove is a MOB with a fixed, always-available recipe list; our
 * cooking is a learned craft instead: a `learnRecipe` scroll (bought from a
 * merchant or looted from a deep chest) teaches ONE recipe id, permanently.
 * `RecipeDef.learned` marks which recipes are gated this way — the pre-existing
 * `grillMeat` / `cookStew` stay free so no save loses a craft it already had.
 *
 * Pure state module (mirrors `mining.ts` / `mobsi.ts`): the scroll's toast and
 * the panel's filtering live above in `useItem` / `CraftPanel`.
 *
 * Persistence: one `g2_cookbook` record — a flat array of recipe ids. Learned
 * is forever, so there is no per-recipe state to keep beyond membership.
 */

const load = (): string[] => {
  const raw = getState<string[]>(G2_COOKBOOK_KEY, [])
  return Array.isArray(raw) ? raw.filter((id): id is string => typeof id === 'string') : []
}

/** Recipe ids the player knows. Persisted. */
export const knownRecipes = ref<string[]>(load())

const persist = (): void => {
  setState(G2_COOKBOOK_KEY, knownRecipes.value)
}

export const knowsRecipe = (recipeId: string): boolean => knownRecipes.value.includes(recipeId)

/** Teach a recipe. `false` when it was already known — the caller must NOT
 *  consume the scroll in that case (and should say so instead). */
export const learnRecipe = (recipeId: string): boolean => {
  if (knowsRecipe(recipeId)) return false
  knownRecipes.value = [...knownRecipes.value, recipeId]
  persist()
  return true
}

export const reloadCookbook = (): void => {
  knownRecipes.value = load()
}

/** Test/debug helper. */
export const __resetCookbook = (): void => {
  knownRecipes.value = []
  persist()
}
