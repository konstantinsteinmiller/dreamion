import { ref, computed } from 'vue'

/**
 * Timed player buffs — the sprint plant (G2's Snapperkraut) plus Vera's brewed
 * BATTLE potions: a damage draught (+strength/+dexterity, so both blades and
 * bows profit) and a stoneskin draught (flat resist against every damage type).
 *
 * Deliberately NOT persisted. A minutes-long buff that survives a save/quit is
 * a bug, not a feature: it would either tick down while the game is closed or
 * resume at full duration on load, and neither is what the player expects. It
 * lives in memory and dies with the session, like the combat controller's state.
 *
 * The scenes MULTIPLY sprint into `player.moveScale` rather than assigning it,
 * because that field is already owned by terrain: `DungeonScene` rewrites it
 * every frame for swamp wading (`moveScale = wading ? SWAMP_SLOW : 1`). A sprint
 * that assigned directly would be clobbered on the next frame, and a sprint that
 * ignored wading would let you run across a bog at full speed. Composing keeps
 * both true — sprinting through swamp water is faster than wading, slower than
 * sprinting on stone.
 *
 * The stat buffs are consumed CENTRALLY: `equipment.ts#effectiveStat` adds
 * `buffAttrBonus` and `totalResist` adds `buffResistBonus`, so melee damage,
 * the character sheet and incoming-hit resolution all see the same numbers
 * without any caller knowing buffs exist.
 */

/** Wall-clock ms (`performance.now`) at which the sprint expires; 0 = inactive. */
const sprintUntil = ref(0)
const sprintMult = ref(1)

// battle draughts — one slot each; drinking again RESETS the timer (no stacking,
// same rule as the sprint: a pocketful of potions must not multiply into a
// permanent +60 strength)
const attackUntil = ref(0)
const attackAmount = ref(0)
const defenseUntil = ref(0)
const defenseAmount = ref(0)

/** Ticked by the scenes so the `*Active` computeds stay reactive for the HUD
 *  AND so the buffed `totalResist`/character-sheet computeds re-evaluate as
 *  time passes (a Vue computed only invalidates via reactive deps). */
const now = ref(0)
export const tickBuffs = (): void => { now.value = performance.now() }

export const sprintActive = computed(() => sprintUntil.value > now.value)
export const attackBuffActive = computed(() => attackUntil.value > now.value)
export const defenseBuffActive = computed(() => defenseUntil.value > now.value)

/** Remaining sprint time in seconds (0 when inactive) — for a HUD readout. */
export const sprintRemaining = computed(() =>
  sprintActive.value ? Math.max(0, (sprintUntil.value - now.value) / 1000) : 0
)
export const attackBuffRemaining = computed(() =>
  attackBuffActive.value ? Math.max(0, (attackUntil.value - now.value) / 1000) : 0
)
export const defenseBuffRemaining = computed(() =>
  defenseBuffActive.value ? Math.max(0, (defenseUntil.value - now.value) / 1000) : 0
)

/**
 * The factor to multiply into `player.moveScale`. Reads `performance.now()`
 * directly rather than the ticked `now` ref so it is correct even on a frame
 * before `tickBuffs` has run — movement must never depend on HUD bookkeeping.
 */
export const speedMultiplier = (): number =>
  sprintUntil.value > performance.now() ? sprintMult.value : 1

/** Start (or refresh) the sprint. Re-using a plant RESETS the timer rather than
 *  stacking the multiplier — stacking would let a stack of plants trivialize
 *  movement, and G2's overlay likewise just restarts. */
export const startSprint = (ms: number, mult: number): void => {
  sprintUntil.value = performance.now() + Math.max(0, ms)
  sprintMult.value = Math.max(1, mult)
  now.value = performance.now()
}

/** The damage draught: +amount to strength AND dexterity while it lasts, so
 *  every weapon school profits (melee scales with STR, the finesse/ranged
 *  paths with DEX). */
export const startAttackBuff = (ms: number, amount: number): void => {
  attackUntil.value = performance.now() + Math.max(0, ms)
  attackAmount.value = Math.max(0, amount)
  now.value = performance.now()
}

/** The stoneskin draught: flat +amount resist vs every damage type. */
export const startDefenseBuff = (ms: number, amount: number): void => {
  defenseUntil.value = performance.now() + Math.max(0, ms)
  defenseAmount.value = Math.max(0, amount)
  now.value = performance.now()
}

/** Active attribute bonus from the damage draught (strength + dexterity only).
 *  Reads real time like `speedMultiplier` — damage must never lag the HUD tick.
 *  The reactive `now` read keeps consumers that ARE computeds invalidating. */
export const buffAttrBonus = (attr: string): number => {
  void now.value
  if (attr !== 'strength' && attr !== 'dexterity') return 0
  return attackUntil.value > performance.now() ? attackAmount.value : 0
}

/** Active flat resist bonus from the stoneskin draught. */
export const buffResistBonus = (): number => {
  void now.value
  return defenseUntil.value > performance.now() ? defenseAmount.value : 0
}

/** Test/scene-teardown helper. */
export const clearBuffs = (): void => {
  sprintUntil.value = 0
  sprintMult.value = 1
  attackUntil.value = 0
  attackAmount.value = 0
  defenseUntil.value = 0
  defenseAmount.value = 0
  now.value = 0
}
