import { playerStats, addAttribute, setAttribute, setSkill, type SkillId } from '../stats'
import { knowsRecipe, learnRecipe } from './cookbook'

/**
 * Character progression — the exact LP economy from the design doc
 * ("Character Progression, Talents, and Learning Thresholds"):
 *
 *   • every level grants EXACTLY 10 Learning Points,
 *   • training costs scale with the CURRENT BASE value at the START of the
 *     transaction:  10-29→1 LP, 30-59→2, 60-89→3, 90-119→4, ≥120→5 per +1;
 *     a +5 bundle costs 5× the START tier even when it crosses a threshold —
 *     the documented "threshold leap" (29 → +5 for 5 LP → 34) MUST work,
 *   • permanent potions/tablets raise the base and therefore future tiers
 *     (why hoarding them until the trainer caps is optimal).
 *
 * XP curve: a GENTLED ramp for pacing (level L→L+1 costs 300×(L+1)+100 XP;
 * cumulative 150·L·(L+1) + 100·L). This deliberately softens G2's steeper
 * 500-per-level engine ramp — the old curve made a full 10-floor dungeon clear
 * top out at only ~level 6 (see level-progression-simulation.md, Session 3), i.e.
 * ~2.5 clears to reach L10. The shape (later levels cost more) is preserved; the
 * magnitude is ~36% lower, so a full clear now reaches ~L8 and L10 ≈ 1.6 clears.
 */

export type TrainableAttribute = 'strength' | 'dexterity' | 'manaMax'
export type Trainable = TrainableAttribute | SkillId

export const LP_PER_LEVEL = 10

/**
 * Max HP gained per level — G2's `HP_PER_LEVEL` (AI_Constants.d:524), applied to
 * hpMax AND current HP exactly as `B_GivePlayerXP.d:26-27` does, so a level-up
 * never leaves you standing further from full than you were.
 *
 * This is the ONLY source of hpMax growth: it is not trainable (see
 * `TrainableAttribute`), no item uses the `permHpMax` effect, and no equipment
 * grants it. Without this, hpMax is pinned at its starting 40 for the whole run,
 * which makes every percentage-of-max heal a disguised flat heal (see cook-job.md).
 */
export const HP_PER_LEVEL = 12

export const xpToNextLevel = (level: number): number => 300 * (level + 1) + 100

/** Grant XP; handles (possibly multiple) level-ups → +10 LP and +12 max HP each.
 *  Returns how many levels were gained. */
export const grantXp = (amount: number): number => {
  let xp = playerStats.value.xp + amount
  let level = playerStats.value.level
  let lp = playerStats.value.lp
  let levels = 0
  while (xp >= xpToNextLevel(level)) {
    xp -= xpToNextLevel(level)
    level += 1
    lp += LP_PER_LEVEL
    levels += 1
  }
  setAttribute('xp', xp)
  setAttribute('level', level)
  setAttribute('lp', lp)
  if (levels > 0) {
    const gain = HP_PER_LEVEL * levels
    addAttribute('hpMax', gain)
    // heal by the same amount (G2 raises both), then clamp — a stale save could
    // already sit above max, and a level-up must never push it further past.
    setAttribute('hp', Math.min(playerStats.value.hpMax, playerStats.value.hp + gain))
  }
  return levels
}

/** LP cost per +1 at a given CURRENT base value (design-doc tier table). */
export const lpCostPerPoint = (currentValue: number): number => {
  if (currentValue < 30) return 1
  if (currentValue < 60) return 2
  if (currentValue < 90) return 3
  if (currentValue < 120) return 4
  return 5
}

/** Cost of a training transaction of `amount` points starting from
 *  `currentValue` — evaluated ONCE at the start (bundle/threshold-leap rule). */
export const trainingCost = (currentValue: number, amount: 1 | 5): number =>
  lpCostPerPoint(currentValue) * amount

const readTrainable = (what: Trainable): number => {
  const s = playerStats.value
  if (what === 'strength') return s.strength
  if (what === 'dexterity') return s.dexterity
  if (what === 'manaMax') return s.manaMax
  return s.skills[what]
}

const writeTrainable = (what: Trainable, value: number): void => {
  if (what === 'strength' || what === 'dexterity' || what === 'manaMax') {
    setAttribute(what, value)
  } else {
    setSkill(what, value)
  }
}

export type TrainResult =
  | { ok: true; cost: number; newValue: number }
  | { ok: false; reason: 'noLp' | 'capReached' }

/**
 * Execute a training purchase (trainer-side cap applies — G2 trainers only
 * teach up to their own mastery). Weapon skills cap at 100 (they are
 * percentages); attributes have no hard cap.
 */
export const train = (what: Trainable, amount: 1 | 5, cap: number): TrainResult => {
  const current = readTrainable(what)
  if (current >= cap) return { ok: false, reason: 'capReached' }
  const clampedAmount = Math.min(amount, cap - current) as 1 | 5
  const cost = trainingCost(current, amount) // START-tier pricing, full bundle
  if (playerStats.value.lp < cost) return { ok: false, reason: 'noLp' }
  setAttribute('lp', playerStats.value.lp - cost)
  const newValue = current + clampedAmount
  writeTrainable(what, newValue)
  return { ok: true, cost, newValue }
}

/** Graduated LP price of each magic circle (index = circle − 1): the first
 *  circle is a cheap initiation, the sixth a life's work. */
export const CIRCLE_LP_COST: ReadonlyArray<number> = [5, 10, 10, 15, 20, 25]

/** LP cost of learning circle `next` (1..6). Out-of-range clamps to the table
 *  edges so a bad caller can never make a circle free. */
export const circleCost = (next: number): number =>
  CIRCLE_LP_COST[Math.min(CIRCLE_LP_COST.length, Math.max(1, next)) - 1]!

/** The player's current magic circle (0 = none learned). */
export const currentCircle = (): number => playerStats.value.magicCircle

/** Train the NEXT magic circle at the graduated table price (max 6). Same
 *  mutation path as `learnCircle` (Konstantin's 'circle' offer): deduct LP,
 *  bump the `magicCircle` talent. Returns false when maxed or unaffordable. */
export const trainCircle = (): boolean => {
  const current = playerStats.value.magicCircle
  if (current >= CIRCLE_LP_COST.length) return false
  const cost = circleCost(current + 1)
  if (playerStats.value.lp < cost) return false
  setAttribute('lp', playerStats.value.lp - cost)
  setAttribute('magicCircle', current + 1)
  return true
}

/** Learn the next magic circle (flat LP price per circle, trainer-gated). */
export const learnCircle = (cost: number, maxCircle: number): TrainResult => {
  const current = playerStats.value.magicCircle
  if (current >= maxCircle) return { ok: false, reason: 'capReached' }
  if (playerStats.value.lp < cost) return { ok: false, reason: 'noLp' }
  setAttribute('lp', playerStats.value.lp - cost)
  setAttribute('magicCircle', current + 1)
  return { ok: true, cost, newValue: current + 1 }
}

/** Learn/upgrade a talent tier (sneak etc.) at a flat cost. */
export const learnTalent = (talent: SkillId, cost: number, maxTier: number): TrainResult => {
  const current = playerStats.value.skills[talent]
  if (current >= maxTier) return { ok: false, reason: 'capReached' }
  if (playerStats.value.lp < cost) return { ok: false, reason: 'noLp' }
  setAttribute('lp', playerStats.value.lp - cost)
  setSkill(talent, current + 1)
  return { ok: true, cost, newValue: current + 1 }
}

/**
 * Learn an alchemy recipe from a teacher (Alchemist Vera) for a flat LP price.
 * Mirrors `learnTalent`/`learnCircle`: refuses if the recipe is already known
 * (`capReached` — the row is already maxed) or the player cannot afford it
 * (`noLp`); otherwise spends the LP and teaches the recipe to the cookbook, so
 * it appears at the alchemy bench (CraftPanel unlocks `learned` recipes once
 * `knowsRecipe` is true).
 */
export const learnRecipeForLp = (recipeId: string, cost: number): TrainResult => {
  if (knowsRecipe(recipeId)) return { ok: false, reason: 'capReached' }
  if (playerStats.value.lp < cost) return { ok: false, reason: 'noLp' }
  setAttribute('lp', playerStats.value.lp - cost)
  learnRecipe(recipeId)
  return { ok: true, cost, newValue: 1 }
}

/** Debug helper for the gauntlet shrine. */
export const grantLp = (amount: number): void => {
  addAttribute('lp', amount)
}
