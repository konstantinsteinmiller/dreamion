/**
 * Procedural BOW-SHOT pose — the ranged sibling of `swingAnim.ts`, shared by BOTH
 * the third-person hero avatar (engine.ts) and the AI sprites (agentSprites.ts)
 * so the hero and an enemy archer draw and loose on the exact same clock.
 *
 * A sword swing reads through a travelling arc; a bow shot reads through the
 * STRING being PULLED and then RELEASED. So the shot is four beats moving
 * together, not a card flip:
 *
 *   1. PRESENT — the bow comes up in front, arm extends toward the aim, arrow
 *      nocked (`present` 0→1). Fast.
 *   2. DRAW — the string is hauled back, tension building; this is the money
 *      phase, eased so it accelerates into the anchor (`draw` 0→1). Slowest.
 *   3. ANCHOR — a short hold at full draw (steady the aim).
 *   4. LOOSE — the string snaps forward (`draw` 1→0 in a couple of frames) and
 *      the bow KICKS (`recoil` spikes, then settles) as the arrow leaves.
 *
 * `draw` (0..1) selects the held-bow spritesheet frame (bow-draw0..3); the rest
 * are continuous procedural offsets the rig layers on top so the four frames
 * read as one fluid motion. The arrow projectile is spawned by the consumer at
 * {@link BOW_RELEASE} (the loose instant), not when the shot began — a real
 * draw has weight, so the arrow leaves at the anchor, not on the button press.
 */

/** One full shot, present → draw → anchor → loose → recover (ms). */
export const BOW_MS = 720
/** Progress at which the string is loosed — the arrow leaves HERE, and the
 *  spritesheet snaps from full-draw back to rest over the next couple frames. */
export const BOW_RELEASE = 0.66

export interface BowPose {
  /** String pull 0..1 → spritesheet frame index round(draw * (frames-1)). */
  draw: number
  /** Bow presented forward/up 0..1 (arm extends into the aim, then lowers). */
  present: number
  /** Loose kick 0..1 — spikes at release, settles through the follow-through. */
  recoil: number
  /** Small torso brace: + leans a touch into the anchor, recoils on the loose. */
  lean: number
  /** 0..1 raw progress. */
  t: number
  /** false once the shot has fully recovered (t ≥ 1). */
  active: boolean
}

type Ease = 'linear' | 'in' | 'out' | 'inout'
const smooth = (x: number): number => x * x * (3 - 2 * x)
const ease = (x: number, e: Ease): number =>
  e === 'in' ? x * x : e === 'out' ? 1 - (1 - x) * (1 - x) : e === 'inout' ? smooth(x) : x

type Key = [number, number, Ease?]
const track = (t: number, keys: Key[]): number => {
  if (t <= keys[0]![0]) return keys[0]![1]
  const last = keys[keys.length - 1]!
  if (t >= last[0]) return last[1]
  for (let i = 1; i < keys.length; i++) {
    const [t1, v1, e] = keys[i]!
    const [t0, v0] = keys[i - 1]!
    if (t <= t1) return v0 + (v1 - v0) * ease((t - t0) / (t1 - t0), e ?? 'inout')
  }
  return last[1]
}

// ── the keyframes, read top-to-bottom as one shot ──
// DRAW: hold 0 while presenting, haul back accelerating into the anchor, hold at
// full, then SNAP forward on the loose (the fast 0.66→0.70 drop is the release).
const DRAW: Key[] = [
  [0.0, 0.0],
  [0.14, 0.0, 'out'],
  [0.52, 1.0, 'in'], // haul back, accelerating into the anchor
  [BOW_RELEASE, 1.0], // hold at full draw
  [0.7, 0.0, 'in'], // LOOSE — string snaps forward
  [1.0, 0.0]
]
// PRESENT: bow comes up fast, stays up through the aim, lowers on recovery.
const PRESENT: Key[] = [
  [0.0, 0.0],
  [0.16, 1.0, 'out'],
  [0.82, 1.0],
  [1.0, 0.45, 'inout'] // settle toward the drawn-idle ready height, not all the way down
]
// RECOIL: nothing until the loose, then a sharp kick that damps out.
const RECOIL: Key[] = [
  [0.0, 0.0],
  [BOW_RELEASE, 0.0],
  [0.71, 1.0, 'out'], // the kick as the string lets go
  [0.86, 0.0, 'in'],
  [1.0, 0.0]
]
// LEAN: brace a touch into the anchor, snap back on the loose, recover.
const LEAN: Key[] = [
  [0.0, 0.0],
  [0.5, 0.35, 'in'],
  [BOW_RELEASE, 0.4],
  [0.72, -0.25, 'out'],
  [1.0, 0.0, 'inout']
]

export const bowPose = (t: number): BowPose => {
  const c = Math.min(1, Math.max(0, t))
  return {
    draw: track(c, DRAW),
    present: track(c, PRESENT),
    recoil: track(c, RECOIL),
    lean: track(c, LEAN),
    t: c,
    active: t < 1
  }
}

/** The drawn-but-idle ready pose (bow up, arrow nocked, not yet pulling) — the
 *  bow equivalent of swingAnim's GUARD. Consumers hold this while ranged mode is
 *  up but no shot is in flight, and blend into `bowPose` when one starts. */
export const BOW_READY: Pick<BowPose, 'draw' | 'present' | 'recoil' | 'lean'> = {
  draw: 0,
  present: 0.5,
  recoil: 0,
  lean: 0
}

/** Number of frames in the held-bow spritesheet (bow-draw0 … bow-draw{N-1}). */
export const BOW_FRAMES = 4

/** Map a draw amount (0..1) to a spritesheet frame index. */
export const bowFrame = (draw: number): number =>
  Math.max(0, Math.min(BOW_FRAMES - 1, Math.round(draw * (BOW_FRAMES - 1))))
