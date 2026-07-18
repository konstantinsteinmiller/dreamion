/**
 * Procedural sword-swing pose — the shared "animation brain" for BOTH the
 * third-person player avatar (engine.ts) and the AI sprites (agentSprites.ts),
 * so a guard and the hero swing with the exact same timing and read as trained
 * with the same blade.
 *
 * There is no skeletal system here; a character is a flat cutout. A believable
 * swing is therefore built from FOUR things moving together, not a blade card
 * spinning around its hilt (which is all the old code did — a windscreen wiper):
 *
 *   1. the SHOULDER angle — the arm carries the whole sword through a big arc,
 *      so the grip TRAVELS (up over the shoulder, then down across the body),
 *      it does not merely rotate in place.
 *   2. a WRIST snap layered on top through the contact window, so the tip leads
 *      the cut and whips — the difference between a chop and a shove.
 *   3. the body LEAN — coil back on the wind-up, drive forward through the cut.
 *   4. a forward STEP — weight goes into the strike, then recovers.
 *
 * The timing is the other half of "real": a swing is NOT symmetric. It is a
 * quick cock, a FAST accelerating strike (the money frames, eased-in so it
 * arrives hard at contact), a short follow-through past the target, then a SLOW
 * recovery back to guard. A symmetric sine — the old curve — has no snap and no
 * anticipation, so it always looks like a toy.
 *
 * Angles are in radians in the sprite's own frame: shoulder 0 = arm out
 * horizontal (blade forward), positive = raised toward vertical. The consumer
 * decides handedness (mirror for a left-facing sprite) and pivot placement.
 */

/** One swing, wind-up through full recovery (ms). Longer than the old 260 ms so
 *  the anticipation and follow-through have room to read; the STRIKE itself is
 *  still fast because it is compressed into ~0.24 of this window. */
export const SWING_MS = 440

export interface SwingPose {
  /** Arm rotation at the shoulder (rad). guard ≈ -0.35, cocked ≈ +1.5, strike ≈ -1.4. */
  shoulder: number
  /** Blade rotation relative to the forearm (rad) — the wrist snap through contact. */
  wrist: number
  /** Body forward drive: -1 = coiled back (wind-up), +1 = fully forward (strike). */
  lean: number
  /** Forward weight-step, 0..1, peaking at contact. */
  step: number
  /** 0..1 through the swing (for consumers that want raw progress). */
  t: number
  /** false once the swing has fully recovered (t ≥ 1). */
  active: boolean
}

type Ease = 'linear' | 'in' | 'out' | 'inout'
const smooth = (x: number): number => x * x * (3 - 2 * x) // smoothstep
const ease = (x: number, e: Ease): number =>
  e === 'in' ? x * x : e === 'out' ? 1 - (1 - x) * (1 - x) : e === 'inout' ? smooth(x) : x

/** Piecewise keyframe track: `[t, value, easeIntoThisKey]`. Segments are eased
 *  independently so a fast strike can sit between a settle and a slow recovery. */
type Key = [number, number, Ease?]
const track = (t: number, keys: Key[]): number => {
  if (t <= keys[0]![0]) return keys[0]![1]
  const last = keys[keys.length - 1]!
  if (t >= last[0]) return last[1]
  for (let i = 1; i < keys.length; i++) {
    const [t1, v1, e] = keys[i]!
    const [t0, v0] = keys[i - 1]!
    if (t <= t1) {
      const u = (t - t0) / (t1 - t0)
      return v0 + (v1 - v0) * ease(u, e ?? 'inout')
    }
  }
  return last[1]
}

// ── the keyframes. Read them top to bottom as the story of one cut. ──
// GUARD → quick COCK (wind up over the shoulder) → FAST STRIKE down-across →
// short FOLLOW-THROUGH past the body → SLOW RECOVER to guard.
//
// The amplitudes are deliberately TIGHT: a real overhead cut is a ~120° arc from
// high-over-the-shoulder to low-forward, NOT a windmill. Cocking past vertical or
// striking past straight-down wraps the blade around the body and reads as a
// cartwheel. Guard sits blade-forward-and-down (a ready stance, not limp).
const GUARD = -0.3
const SHOULDER: Key[] = [
  [0.0, GUARD],
  [0.26, 1.35, 'out'], // cock: raise the blade up over the shoulder, settle
  [0.5, -0.8, 'in'], // strike: whip down-and-forward, accelerating into contact
  [0.6, -1.05, 'out'], // follow-through: a touch past the cut line
  [1.0, GUARD, 'inout'] // recover: slow, controlled return to guard
]
const WRIST: Key[] = [
  [0.0, 0.0],
  [0.42, 0.3, 'out'], // load the wrist just before contact (blade lags, cocked)
  [0.54, -0.45, 'in'], // snap through — the tip whips ahead and leads the cut
  [0.72, 0.0, 'out'],
  [1.0, 0.0]
]
const LEAN: Key[] = [
  [0.0, 0.0],
  [0.24, -0.4, 'out'], // coil back with the cock
  [0.5, 1.0, 'in'], // drive forward through the strike
  [0.66, 0.9, 'out'],
  [1.0, 0.0, 'inout']
]
const STEP: Key[] = [
  [0.0, 0.0],
  [0.28, 0.05],
  [0.5, 1.0, 'in'], // plant the weight at contact
  [0.66, 0.85, 'out'],
  [1.0, 0.0, 'inout']
]

/**
 * The pose at progress `t` (0..1) through the swing. Past 1 it clamps to guard
 * and reports `active: false` so the caller can stop driving it. The consumer
 * multiplies `shoulder`/`wrist` by ±1 for handedness and scales `lean`/`step`
 * to its own body size.
 */
export const swingPose = (t: number): SwingPose => {
  const c = Math.min(1, Math.max(0, t))
  return {
    shoulder: track(c, SHOULDER),
    wrist: track(c, WRIST),
    lean: track(c, LEAN),
    step: track(c, STEP),
    t: c,
    active: t < 1
  }
}

/** The at-rest guard pose (weapon drawn, not swinging) — a hair of idle sway is
 *  the caller's to add. Exposed so "drawn but idle" and "mid-swing" share one
 *  source of truth for the guard angle. */
export const GUARD_SHOULDER = GUARD

/** Resting WRIST lift for the drawn-but-idle carry: with the arm hanging at
 *  GUARD, this rotates the blade forward-and-up into a "at the ready" hold rather
 *  than letting it hang limp to the floor. Shared by the hero avatar (engine.ts)
 *  and the AI sprites (agentSprites.ts) so an armed guard and the hero rest the
 *  blade the same way. Consumers damp toward it so the idle↔swing hand-off is
 *  smooth (the wrist is a secondary joint; lagging it a frame reads as blade weight).
 *  The blade hangs straight DOWN the arm line at wrist 0, so lifting it "at the
 *  ready" takes most of a half-turn: GUARD (-0.3) + 2.9 points the blade up with
 *  a slight forward tilt. The old 0.2 left it hanging tip-into-the-ground. */
export const IDLE_WRIST = 2.9
