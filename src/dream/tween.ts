/**
 * Tiny rAF rotation tweener shared by every hinged door/gate in the game
 * (town doors, gate leaves, placement doors). Runs on requestAnimationFrame —
 * independent of the sim loop — so a door still finishes its swing while a
 * panel has the world paused. Re-tweening the same object cancels the
 * in-flight swing (toggling a door mid-swing reverses smoothly from where
 * it is).
 */

/** How long one door swing takes, in seconds. */
export const DOOR_SWING_SEC = 0.4

// latest tween token per object — a stale rAF loop sees a newer token and stops
const active = new WeakMap<object, number>()

/** Swing `obj.rotation.y` to `target` over `duration` seconds (smoothstep).
 *  Pass `instant: true` to snap (world setup / state restore). */
export const tweenRotY = (
  obj: { rotation: { y: number } },
  target: number,
  duration = DOOR_SWING_SEC,
  instant = false
): void => {
  const token = (active.get(obj) ?? 0) + 1
  active.set(obj, token)
  const from = obj.rotation.y
  if (instant || Math.abs(target - from) < 1e-4) { obj.rotation.y = target; return }
  const start = performance.now()
  const step = (now: number): void => {
    if (active.get(obj) !== token) return // superseded by a newer swing
    const t = Math.min((now - start) / (duration * 1000), 1)
    const e = t * t * (3 - 2 * t)
    obj.rotation.y = from + (target - from) * e
    if (t < 1) requestAnimationFrame(step)
  }
  requestAnimationFrame(step)
}
