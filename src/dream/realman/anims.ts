import * as THREE from 'three'
import type { RealManBones, RealManProps } from './model'

/**
 * REAL MAN's animation layer — fully procedural: each STATE is a pose
 * function writing Euler targets per bone each frame; the animator slerps
 * every bone toward its target so state changes blend smoothly instead of
 * popping. No AnimationClips — the motion IS the code.
 *
 * SIGN CONVENTIONS (verified against THREE.Euler on a −y-pointing limb —
 * getting these wrong is what made the first gait read as a moonwalk):
 *   rotation.x > 0  → limb tip swings FORWARD (toward the facing, −z)
 *   knee flexion    → shin.x NEGATIVE only (a knee never bends forward)
 *   elbow flexion   → forearm.x POSITIVE only (an elbow never bends back)
 *   rotation.z > 0  → tip toward +x (outward for the L side, across for R)
 *
 * The gait is CONTRALATERAL (Mixamo-standard: left arm opposes left leg),
 * the knee folds through the swing phase — not the stance — and the stride
 * phase is driven by actual ground speed via `setMoveSpeed`, so the feet
 * plant on the ground instead of sliding.
 *
 * States: idle · walk · run · sword (slash) · axe (two-hand chop) · bow
 * (draw-hold-loose) · interact (crouch + work) · talk. The weapon one-shots
 * show their matching hand prop for exactly their duration. The JAW channel
 * rides on top of any state — `setMouth(0..1)` drives the lip-sync bone.
 */

export type RealManState = 'idle' | 'walk' | 'run' | 'sword' | 'axe' | 'bow' | 'interact' | 'talk'

type PoseTargets = Partial<Record<keyof RealManBones, [number, number, number]>>

const BLEND = 10 // pose-approach rate (1/s) for locomotion/idle
const BLEND_ACTION = 16 // faster tracking so strikes stay snappy
const ss = THREE.MathUtils.smoothstep
type V3 = [number, number, number]
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t
const blend3 = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]

const ONE_SHOT: Partial<Record<RealManState, number>> = {
  sword: 1.0,
  axe: 1.35,
  bow: 1.9,
  interact: 2.4
}

export class RealManAnimator {
  private bones: RealManBones
  private props: RealManProps | null
  private t = 0
  private stride = 0 // gait phase in radians, advanced by ground speed
  private moveSpeed = 0
  private state: RealManState = 'idle'
  private oneShotT = 0
  private oneShotDur = 0
  private onOneShotDone: (() => void) | null = null
  private mouth = 0
  private mouthSmooth = 0
  private pinnedP: number | null = null // QA: pin a one-shot at this progress
  private tmpQ = new THREE.Quaternion()
  private tmpE = new THREE.Euler()

  constructor(bones: RealManBones, props: RealManProps | null = null) {
    this.bones = bones
    this.props = props
  }

  getState(): RealManState { return this.state }

  set(state: RealManState): void {
    if (this.state === state) return
    this.state = state
    const dur = ONE_SHOT[state]
    if (dur) { this.oneShotT = 0; this.oneShotDur = dur }
  }

  /** One-shot states call back when finished (the controller picks the next). */
  onDone(cb: (() => void) | null): void { this.onOneShotDone = cb }

  /** Actual ground speed (m/s) — drives the stride phase so feet plant. */
  setMoveSpeed(v: number): void { this.moveSpeed = v }

  /** Lip-sync input 0..1 — smoothed onto the jaw every frame. */
  setMouth(v: number): void { this.mouth = v }

  update(dt: number): void {
    this.t += dt
    const run = this.state === 'run'
    if (this.state === 'walk' || run) {
      // stride length per full cycle (two steps): walk ~1.45 m, run ~2.7 m —
      // phase advances with the metres actually covered, so no foot-slide.
      const speed = this.moveSpeed > 0.01 ? this.moveSpeed : run ? 4.1 : 1.35
      this.stride += ((Math.PI * 2 * speed) / (run ? 2.7 : 1.45)) * dt
    }
    const T: PoseTargets = {}
    let action = false
    switch (this.state) {
      case 'idle': this.poseIdle(T); break
      case 'talk': this.poseTalk(T); break
      case 'walk': this.poseGait(T, false); break
      case 'run': this.poseGait(T, true); break
      case 'sword': action = true; this.stepOneShot(dt); this.poseSword(T, this.oneShotP()); break
      case 'axe': action = true; this.stepOneShot(dt); this.poseAxe(T, this.oneShotP()); break
      case 'bow': action = true; this.stepOneShot(dt); this.poseBow(T, this.oneShotP()); break
      case 'interact': this.stepOneShot(dt); this.poseInteract(T, this.oneShotP()); break
    }
    // weapon props follow their action state
    if (this.props) {
      this.props.sword.visible = this.state === 'sword'
      this.props.axe.visible = this.state === 'axe'
      this.props.bow.visible = this.state === 'bow'
    }
    // jaw channel rides on top of every state
    this.mouthSmooth += (this.mouth - this.mouthSmooth) * Math.min(1, 18 * dt)
    T.jaw = [0.06 + this.mouthSmooth * 0.38, 0, 0] // hinge open toward the chest

    // slerp every bone toward its target orientation
    const k = Math.min(1, (action ? BLEND_ACTION : BLEND) * dt)
    for (const name of Object.keys(this.bones) as Array<keyof RealManBones>) {
      const tgt = T[name] ?? [0, 0, 0]
      this.tmpE.set(tgt[0], tgt[1], tgt[2])
      this.tmpQ.setFromEuler(this.tmpE)
      this.bones[name].quaternion.slerp(this.tmpQ, k)
    }
  }

  private oneShotP(): number {
    if (this.pinnedP !== null) return this.pinnedP
    return Math.min(1, this.oneShotT / Math.max(0.001, this.oneShotDur))
  }

  /** QA filmstrip hook: hold `state` at one-shot progress `p` (0..1). Pass
   *  null to release. While pinned, one-shots never auto-advance to idle. */
  qaPin(state: RealManState, p: number): void {
    this.state = state
    this.oneShotDur = ONE_SHOT[state] ?? 1
    this.pinnedP = p
    this.stride = p * Math.PI * 2 // also lets gait frames be pinned by p
  }
  qaRelease(): void { this.pinnedP = null }

  private stepOneShot(dt: number): void {
    if (this.pinnedP !== null) return // QA: frozen, never auto-advance
    this.oneShotT += dt
    if (this.oneShotT >= this.oneShotDur) {
      const cb = this.onOneShotDone
      this.state = 'idle'
      cb?.()
    }
  }

  /** Root bob (vertical) — the instance applies it to the group so the whole
   *  body rides the step. Peaks twice per stride cycle, like a real gait. */
  rootBob(): number {
    if (this.state === 'walk') return Math.abs(Math.sin(this.stride)) * 0.026
    if (this.state === 'run') return Math.abs(Math.sin(this.stride)) * 0.055
    if (this.state === 'interact') return 0 // the crouch lives in crouchDrop
    return Math.sin(this.t * 1.4) * 0.006 // breath
  }

  // ── poses ──────────────────────────────────────────────────────────────────
  private poseIdle(T: PoseTargets): void {
    const t = this.t
    const br = Math.sin(t * 1.4) // breath
    const sway = Math.sin(t * 0.45)
    T.chest = [0.02 + br * 0.015, sway * 0.02, 0]
    T.spine = [0.01, sway * 0.015, sway * 0.008]
    T.neck = [0.03, 0, 0]
    // an occasional unhurried look-around
    const look = Math.sin(t * 0.23) > 0.92 ? Math.sin(t * 2.2) * 0.3 : Math.sin(t * 0.31) * 0.06
    T.head = [br * 0.01, look, 0]
    T.upperArmL = [0.05 + br * 0.012, 0, 0.1]
    T.upperArmR = [0.05 + br * 0.012, 0, -0.1]
    T.forearmL = [0.16, 0, 0.02] // elbows carry a soft FORWARD bend
    T.forearmR = [0.16, 0, -0.02]
    T.thighL = [0.02, 0, 0.02]
    T.thighR = [0.02, 0, -0.02]
    T.shinL = [-0.06, 0, 0] // knees soft, bent BACKWARD only
    T.shinR = [-0.06, 0, 0]
  }

  private poseTalk(T: PoseTargets): void {
    this.poseIdle(T)
    const t = this.t
    // conversational life: head nods, a gesturing right hand held chest-high
    T.head = [0.04 + Math.sin(t * 1.9) * 0.045, Math.sin(t * 0.8) * 0.1, Math.sin(t * 1.1) * 0.02]
    T.upperArmR = [0.35 + Math.sin(t * 1.7) * 0.14, -0.1, -0.28]
    T.forearmR = [0.9 + Math.sin(t * 1.7 + 0.6) * 0.2, 0, -0.05]
    T.handR = [0, 0, Math.sin(t * 3.1) * 0.18]
  }

  /** Contralateral walk/run cycle. `L = cos(stride)`: +1 → LEFT heel strike. */
  private poseGait(T: PoseTargets, run: boolean): void {
    const t = this.stride
    const L = Math.cos(t) // +1 → left leg forward, −1 → left leg rearmost
    const R = -L
    const amp = run ? 0.92 : 0.5
    const lean = run ? 0.24 : 0.05
    // pelvis rolls onto the stance leg; chest counter-rotates against it
    T.pelvis = [0, Math.sin(t) * (run ? 0.1 : 0.06), Math.sin(t) * 0.035]
    T.spine = [lean * 0.45, -Math.sin(t) * (run ? 0.08 : 0.05), -Math.sin(t) * 0.02]
    T.chest = [lean, -Math.sin(t) * (run ? 0.12 : 0.07), 0]
    T.neck = [-lean * 0.5, 0, 0]
    T.head = [-lean * 0.35 + (run ? 0.06 : 0.02), Math.sin(this.t * 0.7) * 0.03, 0]
    // legs: thigh swings, the knee folds (backward) through the SWING phase —
    // fold² concentrates the flexion mid-swing, straight at heel strike
    const A = amp * 0.6
    const drive = run ? 0.14 : 0.02 // runners carry the thigh higher
    T.thighL = [L * A + drive, 0, 0.015]
    T.thighR = [R * A + drive, 0, -0.015]
    const foldL = Math.max(0, -Math.sin(t)) // left swing: t ∈ (π, 2π)
    const foldR = Math.max(0, Math.sin(t))
    const foldAmp = (run ? 1.5 : 0.85) * amp
    T.shinL = [-(0.08 + foldL * foldL * foldAmp), 0, 0]
    T.shinR = [-(0.08 + foldR * foldR * foldAmp), 0, 0]
    // feet level out against the leg chain: toe-up into heel strike, toe
    // trailing down through the swing
    T.footL = [-(T.thighL[0] + T.shinL[0]) * 0.6, 0, 0]
    T.footR = [-(T.thighR[0] + T.shinR[0]) * 0.6, 0, 0]
    // arms: CONTRALATERAL — the left arm opposes the left leg
    const armA = amp * (run ? 0.8 : 0.55)
    T.upperArmL = [-L * armA, 0, 0.07]
    T.upperArmR = [-R * armA, 0, -0.07]
    // elbows always flexed forward, more as the arm swings forward; a runner
    // carries them near 90°
    const elbow = run ? 1.05 : 0.25
    const flex = run ? 0.35 : 0.25
    T.forearmL = [elbow + Math.max(0, -L) * flex, 0, 0.02]
    T.forearmR = [elbow + Math.max(0, -R) * flex, 0, -0.02]
    T.handL = [0.08, 0, 0]
    T.handR = [0.08, 0, 0]
  }

  /** Right-hand diagonal slash — KEYFRAMED so the arm is ALWAYS bent into a
   *  gripped guard, never a straight hanging extension. guard → coil over the
   *  right shoulder → whip diagonally down-and-across → settle to guard. */
  private poseSword(T: PoseTargets, p: number): void {
    this.poseIdle(T)
    const w = ss(p, 0, 0.34) // to windup
    const s = ss(p, 0.4, 0.54) // the cut — fast
    const r = ss(p, 0.66, 1) // recover to guard
    // sequence a keyframe through guard→wind→cut→guard (each smoothstep saturates)
    const seq = (g: V3, wi: V3, c: V3): V3 => blend3(blend3(blend3(g, wi, w), c, s), g, r)
    // guard: sword up by the right shoulder, elbow ~90°, blade high & forward
    T.upperArmR = seq([0.55, 0.1, -0.5], [-0.55, 0.15, -0.5], [1.2, -0.15, 0.5])
    T.forearmR = seq([1.7, -0.2, 0], [1.75, -0.1, 0], [0.55, 0, -0.05])
    T.handR = seq([-0.95, 0, 0.2], [-0.85, 0, 0.35], [0.55, 0, -0.15]) // wrist cocks the blade off the arm line
    // off arm counterbalances across the chest
    T.upperArmL = seq([0.35, 0, 0.28], [0.5, 0, 0.32], [0.15, 0, 0.1])
    T.forearmL = seq([0.9, 0.1, 0.03], [1.0, 0.1, 0.03], [0.5, 0, 0.03])
    // torso coil → whip → settle
    const twist = 0.45 * w - 0.9 * s + 0.42 * r
    T.spine = [0.05 * s, twist * 0.5, 0]
    T.chest = [-0.05 * w + 0.22 * s - 0.1 * r, twist, 0]
    T.head = [0.03, -twist * 0.7, 0]
    // footwork: settle onto the front foot through the cut
    T.thighL = [0.45 * s - 0.32 * r, 0, 0.02]
    T.shinL = [-(0.08 + 0.28 * s * (1 - r)), 0, 0]
    T.thighR = [-0.32 * s + 0.26 * r, 0, -0.02]
    T.shinR = [-(0.08 + 0.42 * s * (1 - r)), 0, 0]
    T.footR = [0.32 * s * (1 - r), 0, 0]
  }

  /** Two-handed overhead chop — KEYFRAMED. Starts in a READY grip (axe held
   *  across the body, both fists on the haft, arms bent), heaves overhead,
   *  chops forward-down with the edge leading, settles back to ready. Both
   *  arms stay together on the haft throughout, so it never crosses the body
   *  or hangs as a straight extension. */
  private poseAxe(T: PoseTargets, p: number): void {
    this.poseIdle(T)
    const up = ss(p, 0, 0.44) // heave overhead
    const dn = ss(p, 0.48, 0.6) // the chop — fast
    const re = ss(p, 0.82, 1) // settle to ready
    const seq = (rd: V3, hi: V3, ch: V3): V3 => blend3(blend3(blend3(rd, hi, up), ch, dn), rd, re)
    // right (upper) hand on the haft; left (lower) hand reaches in beside it.
    // the chop keyframe drives the arms DOWN-forward (not a forward thrust) so
    // the head drives toward the target — the edge leads into the wood.
    T.upperArmR = seq([0.6, -0.1, 0.22], [2.5, 0, 0.32], [0.72, 0, 0.16])
    T.forearmR = seq([1.25, 0, -0.03], [0.35, 0, -0.03], [0.42, 0, -0.03])
    T.handR = seq([0.1, 0, 0], [0.3, 0, 0], [-0.1, 0, 0])
    T.upperArmL = seq([0.75, 0.15, -0.28], [2.5, 0, -0.34], [0.78, 0, -0.16])
    T.forearmL = seq([1.45, -0.35, 0], [0.45, -0.1, 0], [0.46, -0.1, 0])
    T.handL = seq([0.1, 0, 0], [0.3, 0, 0], [-0.1, 0, 0])
    // spine arches back under the heave, then crunches hard forward through impact
    T.spine = [-0.18 * up + 0.72 * dn - 0.36 * re, 0, 0]
    T.chest = [-0.14 * up + 0.5 * dn - 0.24 * re, 0, 0]
    T.neck = [0.08 * up - 0.28 * dn + 0.14 * re, 0, 0]
    T.head = [0.08 * up - 0.24 * dn + 0.1 * re, 0, 0]
    // staggered stance; the knees give as the blow lands
    T.thighL = [0.3 * up + 0.18 * dn - 0.42 * re, 0, 0.03]
    T.shinL = [-(0.1 + 0.42 * dn * (1 - re)), 0, 0]
    T.thighR = [-0.28 * up + 0.14 * dn + 0.2 * re, 0, -0.03]
    T.shinR = [-(0.1 + 0.52 * dn * (1 - re)), 0, 0]
    T.footR = [0.22 * up * (1 - re), 0, 0]
  }

  /** Archery: blade the body sideways, punch the bow arm at the target, haul
   *  the string to the jaw, hold — then the string slips and the draw hand
   *  flies open before everything lowers. */
  private poseBow(T: PoseTargets, p: number): void {
    this.poseIdle(T)
    const up = ss(p, 0, 0.28) // raise + settle sideways
    const dr = ss(p, 0.3, 0.6) // the draw
    const lsRaw = ss(p, 0.72, 0.78) // the loose — a snap
    const dn = ss(p, 0.84, 1) // lower
    const hold = up * (1 - dn)
    const ls = lsRaw * (1 - dn)
    // archer's stance: torso bladed toward the target, head turned hard onto it
    T.spine = [0, 0.3 * hold, 0]
    T.chest = [0.02 - 0.06 * ls, 0.25 * hold, 0]
    T.neck = [0, -0.15 * hold, 0]
    T.head = [0.02, -0.5 * hold, 0]
    // bow arm (left): punched straight at the target, rock still through the shot
    T.upperArmL = [1.45 * hold, -0.5 * hold, 0.1 * hold]
    T.forearmL = [0.06, 0, 0.02]
    T.handL = [0, 0, 0]
    // draw arm (right): first REACHES forward to the nock alongside the bow
    // arm, then HAULS the string back — the elbow lifts to shoulder height and
    // flares out behind while the forearm folds the fist to the cheek anchor —
    // and on the loose the fist snaps back off the string.
    const reach = up * (1 - dr) // extended toward the bow, pre-draw
    const anchor = dr * (1 - lsRaw) // fully drawn, fist at the cheek
    T.upperArmR = [(1.4 * reach + 0.62 * anchor) * hold, (-0.35 * anchor) * hold, (0.05 * reach - 0.55 * anchor - 0.25 * lsRaw) * hold]
    T.forearmR = [(0.1 + 2.0 * anchor) * hold + 0.05 * lsRaw, 0, -0.05]
    T.handR = [0.12 * anchor * hold, 0, 0]
    // feet planted wide, weight settling back through the draw
    T.thighL = [0.12 * hold, 0, 0.05]
    T.thighR = [-0.1 * hold, 0, -0.05]
    T.shinL = [-0.1, 0, 0]
    T.shinR = [-0.1, 0, 0]
  }

  /** Kneel + work: left knee to the ground (shin folded flat, toes down),
   *  right leg in a deep squat, hands busy at the object, then rise. */
  private poseInteract(T: PoseTargets, p: number): void {
    const down = ss(p, 0, 0.4) - ss(p, 0.75, 1)
    const work = p > 0.4 && p < 0.75 ? Math.sin(this.t * 9) * 0.08 : 0
    T.spine = [0.45 * down, 0, 0]
    T.chest = [0.4 * down, 0, 0]
    T.neck = [-0.3 * down, 0, 0]
    T.head = [-0.25 * down, 0, 0] // looking at the hands
    // kneeling (left) leg: thigh near vertical, knee max-flexed, toes tucked
    T.thighL = [0.15 * down, 0, 0.03]
    T.shinL = [-1.7 * down - 0.06, 0, 0]
    T.footL = [0.9 * down, 0, 0]
    // front (right) leg: deep squat, foot flat
    T.thighR = [1.15 * down, 0, -0.03]
    T.shinR = [-1.35 * down - 0.06, 0, 0]
    T.footR = [0.35 * down, 0, 0]
    // hands reach in and work
    T.upperArmR = [0.85 * down + work, 0, -0.1]
    T.forearmR = [0.45 * down + Math.max(0, work) * 0.5, 0, -0.03]
    T.upperArmL = [0.5 * down, 0, 0.12]
    T.forearmL = [0.35 * down, 0, 0.04]
  }

  /** How far the ROOT sinks for the current state — kneels and impact dips.
   *  The instance subtracts this from the group's y so feet stay planted. */
  crouchDrop(): number {
    const p = this.oneShotP()
    if (this.state === 'interact') {
      const down = ss(p, 0, 0.4) - ss(p, 0.75, 1)
      return down * 0.42
    }
    if (this.state === 'axe') return ss(p, 0.46, 0.58) * (1 - ss(p, 0.8, 1)) * 0.12
    if (this.state === 'sword') return ss(p, 0.38, 0.52) * (1 - ss(p, 0.64, 1)) * 0.05
    return 0
  }
}
