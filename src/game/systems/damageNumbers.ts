import { ref } from 'vue'

/**
 * FLOATING DAMAGE NUMBERS — the combat feedback layer that replaced the old
 * damage TOASTS. A struck target pops a number at the impact point that floats
 * up with a slight wobble at a random ≤30° angle (so a flurry never reads as a
 * monotone stack), coloured by what happened:
 *   • normal    — WHITE  · the player's ordinary hit, from the impact point
 *   • crit      — ORANGE · a critical / weak-point hit, from the target
 *   • heal      — GREEN  · the player regained HP (self, near the HP bar)
 *   • playerHit — RED    · the player TOOK damage (bottom-left quarter)
 * All on a heavy black text-shadow for contrast against any background.
 *
 * Positions are SCREEN PERCENTAGES. World hits are projected to screen by the
 * scene's camera (`engine.projectToScreen`) before `showHitAt`; the self
 * effects (heal / player-hit) are screen-space and need no camera, so the
 * combat/item systems push them directly. `<DamageNumbers>` renders + animates
 * the list and self-removes each entry when its float finishes.
 */

export type DamageKind = 'normal' | 'crit' | 'heal' | 'playerHit'

export interface FloatingNumber {
  id: number
  /** Screen position, in %. */
  xPct: number
  yPct: number
  /** The number shown (already rounded, always ≥ 0 — colour carries the sign). */
  value: number
  kind: DamageKind
  /** End-of-life horizontal drift (px) from the random ≤30° travel angle. */
  driftPx: number
  /** End-of-life vertical rise (px, negative = up). */
  risePx: number
  /** Signed wobble amplitude (px) so numbers don't sway in lockstep. */
  wobblePx: number
}

let seq = 0
export const floatingNumbers = ref<FloatingNumber[]>([])
const MAX = 48 // hard cap so a huge multi-hit can't unbounded-grow the overlay

/** A travel vector within ±30° of straight up, as end drift/rise pixels. */
const travel = (): { driftPx: number; risePx: number } => {
  const angle = (Math.random() * 2 - 1) * (30 * Math.PI / 180)
  const dist = 64 + Math.random() * 26 // 64–90 px of rise
  return { driftPx: Math.sin(angle) * dist, risePx: -Math.cos(angle) * dist }
}

const push = (xPct: number, yPct: number, value: number, kind: DamageKind): void => {
  const { driftPx, risePx } = travel()
  const wobblePx = (Math.random() < 0.5 ? -1 : 1) * (3.5 + Math.random() * 3) // ±3.5–6.5 px sway
  floatingNumbers.value = [
    ...floatingNumbers.value,
    { id: ++seq, xPct, yPct, value: Math.max(0, Math.round(value)), kind, driftPx, risePx, wobblePx }
  ].slice(-MAX)
}

/** A hit on a target ALREADY projected to screen % by the scene camera. */
export const showHitAt = (xPct: number, yPct: number, value: number, crit: boolean): void =>
  push(xPct, yPct, value, crit ? 'crit' : 'normal')

/** THIRD-PERSON self-anchor: the scene registers a resolver returning the
 *  player MODEL's screen position (%) while in third-person, or null in
 *  first-person. When present, the player's own hit/heal numbers pop off the
 *  body; otherwise they float up from the HP-bar corner. */
let selfAnchor: (() => { xPct: number; yPct: number } | null) | null = null
export const setSelfAnchor = (fn: (() => { xPct: number; yPct: number } | null) | null): void => { selfAnchor = fn }

/** Where the player's own hit/heal number is emitted: off the MODEL in
 *  third-person (small jitter), else around the CENTRE of the bottom-left
 *  quarter (≈25%, 74%) — where the HP bar lives, so it reads as "your health". */
const selfPoint = (): { x: number; y: number } => {
  const a = selfAnchor?.()
  if (a) return { x: a.xPct + (Math.random() * 2 - 1) * 4, y: a.yPct + (Math.random() * 2 - 1) * 3 }
  return { x: 25 + (Math.random() * 2 - 1) * 9, y: 74 + (Math.random() * 2 - 1) * 8 }
}

/** The player TOOK damage — a red number floats up from the bottom-left quarter. */
export const showPlayerHit = (value: number): void => {
  if (value <= 0) return
  const p = selfPoint()
  push(p.x, p.y, value, 'playerHit')
}

/** The player was HEALED — a green +number floats up from the same corner. */
export const showHeal = (value: number): void => {
  if (value <= 0) return
  const p = selfPoint()
  push(p.x, p.y, value, 'heal')
}

export const removeFloatingNumber = (id: number): void => {
  floatingNumbers.value = floatingNumbers.value.filter((n) => n.id !== id)
}
export const clearFloatingNumbers = (): void => { if (floatingNumbers.value.length) floatingNumbers.value = [] }
