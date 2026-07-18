import { ref } from 'vue'
import { getState, setState } from '@/use/useEpicState'

/**
 * The "click to look around" hint only helps a brand-new player who has not yet
 * clicked into the pointer-lock view. After the first ~2 minutes of actual play
 * they know how the camera works, so the ever-pulsing label is just clutter — we
 * retire it for good and PERSIST that, so it never returns in a later session.
 */
const KEY = 'dream_look_hint_secs'
const HINT_SECONDS = 120 // the first two minutes of gameplay

let elapsed = getState<number>(KEY, 0)

/** True once the first two minutes of gameplay have been served. Reactive, so the
 *  hint's `v-if` flips off the instant the budget runs out (and starts off for a
 *  returning player whose saved time already crossed the threshold). */
export const lookHintDone = ref<boolean>(elapsed >= HINT_SECONDS)

let sinceWrite = 0

/** Accumulate LIVE gameplay time — call each engine tick while the scene is
 *  playable (paused / panel-open frames don't tick, which is exactly right: time
 *  spent staring at a menu shouldn't burn the new-player hint). */
export const tickLookHint = (dt: number): void => {
  if (lookHintDone.value) return
  elapsed += dt
  sinceWrite += dt
  if (elapsed >= HINT_SECONDS) {
    lookHintDone.value = true
    setState(KEY, HINT_SECONDS)
    return
  }
  // checkpoint every few seconds so quitting mid-hint keeps the accrued time
  if (sinceWrite >= 5) { sinceWrite = 0; setState(KEY, elapsed) }
}
