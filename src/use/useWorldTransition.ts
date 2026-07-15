import { ref } from 'vue'

/**
 * World-change loading screen.
 *
 * The initial boot splash lives in `FLogoProgress.vue`; this is its sibling for
 * IN-GAME world switches (town ⇄ dungeon, floor → floor, → gauntlet). The router
 * guard calls `beginWorldTransition()` before navigating between world scenes
 * (awaiting it so the cover paints first), each scene calls
 * `endWorldTransition()` at the end of `onMounted` once its world is built, and
 * `WorldTransition.vue` renders the cover while `worldLoading` is true.
 */

const worldLoading = ref(false)

let safetyId: number | null = null
let minShownUntil = 0
let hideId: number | null = null

const MIN_SHOWN_MS = 350 // avoid a one-frame flash on instant (cached) scene mounts
const SAFETY_MS = 9000 // hard fallback so the cover always clears if a scene never signals

export const useWorldTransition = (): { worldLoading: typeof worldLoading } => ({ worldLoading })

/** Show the cover and yield two frames so it actually paints before the (often
 *  main-thread-blocking) scene build begins. Awaited by the router guard. */
export const beginWorldTransition = (): Promise<void> => {
  if (hideId !== null) { clearTimeout(hideId); hideId = null }
  worldLoading.value = true
  minShownUntil = performance.now() + MIN_SHOWN_MS
  if (safetyId !== null) clearTimeout(safetyId)
  safetyId = window.setTimeout(() => { worldLoading.value = false; safetyId = null }, SAFETY_MS)
  return new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))
}

/** Hide the cover once the new scene is ready (honouring the minimum show time). */
export const endWorldTransition = (): void => {
  if (safetyId !== null) { clearTimeout(safetyId); safetyId = null }
  if (!worldLoading.value) return
  const wait = Math.max(0, minShownUntil - performance.now())
  if (hideId !== null) clearTimeout(hideId)
  hideId = window.setTimeout(() => { worldLoading.value = false; hideId = null }, wait)
}
