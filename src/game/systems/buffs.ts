import { ref, computed } from 'vue'

/**
 * Timed player buffs — currently just the sprint plant (G2's Snapperkraut, whose
 * `Use_Speed_Herb_01` applies a HUMANS_SPRINT overlay for `Speed_Boost` = 15 s).
 *
 * Deliberately NOT persisted. A fifteen-second buff that survives a save/quit is
 * a bug, not a feature: it would either tick down while the game is closed or
 * resume at full duration on load, and neither is what the player expects. It
 * lives in memory and dies with the session, like the combat controller's state.
 *
 * The scenes MULTIPLY this into `player.moveScale` rather than assigning it,
 * because that field is already owned by terrain: `DungeonScene` rewrites it
 * every frame for swamp wading (`moveScale = wading ? SWAMP_SLOW : 1`). A sprint
 * that assigned directly would be clobbered on the next frame, and a sprint that
 * ignored wading would let you run across a bog at full speed. Composing keeps
 * both true — sprinting through swamp water is faster than wading, slower than
 * sprinting on stone.
 */

/** Wall-clock ms (`performance.now`) at which the sprint expires; 0 = inactive. */
const sprintUntil = ref(0)
const sprintMult = ref(1)

/** Ticked by the scenes so `sprintActive` stays reactive for the HUD. */
const now = ref(0)
export const tickBuffs = (): void => { now.value = performance.now() }

export const sprintActive = computed(() => sprintUntil.value > now.value)

/** Remaining sprint time in seconds (0 when inactive) — for a HUD readout. */
export const sprintRemaining = computed(() =>
  sprintActive.value ? Math.max(0, (sprintUntil.value - now.value) / 1000) : 0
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

/** Test/scene-teardown helper. */
export const clearBuffs = (): void => {
  sprintUntil.value = 0
  sprintMult.value = 1
  now.value = 0
}
