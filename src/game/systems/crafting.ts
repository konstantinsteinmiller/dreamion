import { recipeDef, recipesForStation, type RecipeDef, type StationKind } from '../data/recipes'
import { countOf, removeItem, addItem } from './inventory'
import { knowsRecipe } from './cookbook'
import { playerStats, setAttribute, setSkill } from '../stats'
import { effectiveStat } from './equipment'
import { setClock, clockHour } from '../clock'
import { itemDef } from '../data/items'
import { isApprenticeOf } from './apprentice'

/** Smith-apprenticeship perk: permanent proficiency gained per weapon forged. */
const SMITH_PROFICIENCY_GAIN = 7

/**
 * Crafting + sleep — the interaction half of Gothic's MOBSI stations
 * (forge/anvil/grindstone/alchemy/cauldron) plus beds. A craft consumes the
 * recipe's inputs and yields its output only when the player is at a station
 * of the matching kind, holds the inputs, and meets any talent gate. Sleeping
 * in a bed advances the clock to a chosen wake hour and fully heals.
 */

export type CraftResult =
  | { ok: true; recipeId: string; output: string; count: number }
  | { ok: false; reason: 'missingInputs' | 'wrongStation' | 'talent' | 'circle' | 'notLearned' | 'unknown' }

export const canCraft = (recipe: RecipeDef, station: StationKind): CraftResult => {
  if (recipe.station !== station) return { ok: false, reason: 'wrongStation' }
  // a scroll-taught recipe you never read is not merely blocked — CraftPanel
  // hides it outright, so this guard is the model-side backstop
  // `learnedWith` chains gate off ANOTHER recipe id (the taught anvil pattern
  // unlocks its quench/grind steps) — see RecipeDef.learnedWith
  if ((recipe.learned || recipe.learnedWith) && !knowsRecipe(recipe.learnedWith ?? recipe.id)) return { ok: false, reason: 'notLearned' }
  if (recipe.talent && playerStats.value.skills[recipe.talent.id] < recipe.talent.min) {
    return { ok: false, reason: 'talent' }
  }
  // the rune-shrine gate: `circle` reads the magicCircle STAT (not a skill —
  // mage trainers raise it), mirroring the talent gate above. Like `talent` it
  // is deliberately ignored by `availableRecipes`/CraftPanel's list so a known
  // recipe above the player's circle shows greyed with "Requires Circle N".
  if (recipe.circle !== undefined && playerStats.value.magicCircle < recipe.circle) {
    return { ok: false, reason: 'circle' }
  }
  for (const inp of recipe.inputs) {
    if (countOf(inp.id) < inp.count) return { ok: false, reason: 'missingInputs' }
  }
  return { ok: true, recipeId: recipe.id, output: recipe.output.id, count: recipe.output.count }
}

/** List recipes the player could attempt at a station (knows, and has inputs
 *  for). NOTE: still ignores the `talent` and `circle` gates — see `canCraft`
 *  for the full check; `CraftPanel` deliberately uses `recipesForStation` +
 *  `canCraft`. */
export const availableRecipes = (station: StationKind): RecipeDef[] =>
  recipesForStation(station).filter(
    (r) => (!r.learned || knowsRecipe(r.id)) && r.inputs.every((i) => countOf(i.id) >= i.count)
  )

export const craft = (recipeId: string, station: StationKind): CraftResult => {
  const recipe = recipeDef(recipeId)
  if (!recipe) return { ok: false, reason: 'unknown' }
  const check = canCraft(recipe, station)
  if (!check.ok) return check
  for (const inp of recipe.inputs) removeItem(inp.id, inp.count)
  addItem(recipe.output.id, recipe.output.count)
  applyCraftPerks(recipe)
  return { ok: true, recipeId, output: recipe.output.id, count: recipe.output.count }
}

/**
 * Post-craft side effects. Today this is only Smith Gorlan's apprenticeship
 * perk: forging a finished weapon (a recipe flagged `grantsWeaponProficiency`)
 * as his committed apprentice permanently trains the hand that wields it —
 * +SMITH_PROFICIENCY_GAIN to `oneHand` or `twoHand` depending on the output
 * weapon, clamped at 100. Keyed off the OUTPUT item's category so it already
 * covers any future two-handed smithing recipe with no extra wiring. A no-op
 * for anyone who is not the smith's apprentice.
 */
const applyCraftPerks = (recipe: RecipeDef): void => {
  if (!recipe.grantsWeaponProficiency || !isApprenticeOf('smith')) return
  const skill = itemDef(recipe.output.id)?.twoHanded ? 'twoHand' : 'oneHand'
  const next = Math.min(100, (playerStats.value.skills[skill] ?? 0) + SMITH_PROFICIENCY_GAIN)
  setSkill(skill, next)
}

/**
 * Sleep in a bed: advance the clock to `wakeHour` (next occurrence) and fully
 * restore HP (design doc / G2 rest behaviour). Returns hours slept.
 */
/**
 * Sleep until `wakeHour`, advancing the clock and regenerating vitals. Rest is
 * the game's primary heal: each STARTED slept hour restores 50% of max HP AND
 * 50% of max mana, so a 2-hour nap is a full recovery and a single hour is a
 * half — capped at full, never overflowing (clampVitals only enforces the
 * lower bound, so the Math.min ceiling here is load-bearing). Returns the whole
 * hours slept for the "you slept N hours" toast.
 */
export const sleepUntil = (wakeHour: number): number => {
  const now = clockHour.value
  const hours = ((wakeHour - now) % 24 + 24) % 24 || 24
  setClock(wakeHour, 0)
  const frac = Math.min(1, 0.5 * hours)
  const hpMax = effectiveStat('hpMax'), manaMax = effectiveStat('manaMax')
  setAttribute('hp', Math.min(hpMax, playerStats.value.hp + frac * hpMax))
  setAttribute('mana', Math.min(manaMax, playerStats.value.mana + frac * manaMax))
  return hours
}
