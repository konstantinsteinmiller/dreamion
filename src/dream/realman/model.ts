import * as THREE from 'three'
import { paintRealManTexture } from './texture'

/**
 * REAL MAN — the realistic-NPC experiment (fully isolated in this folder;
 * delete `src/dream/realman/` + the marked GauntletScene blocks to remove it).
 *
 * A procedurally BUILT low-poly human: realistic 7.6-head proportions,
 * ~1.78 m tall, one skinned mesh under 2000 triangles, an 18-bone skeleton
 * (including a JAW bone for voice-over lip-sync), and a hand-painted 512²
 * canvas atlas under the model's own Lambert lights.
 *
 * SECOND PASS (polish): every closed box/prism is wound CCW-outward (the
 * first pass had inverted faces — hands and boots rendered shredded), the
 * shoulders are now a sloped TRAPEZIUS taper capped by rounded deltoid domes
 * (no clavicle slab), the neck is a full organic column that flows into both
 * the skull and the shoulder slope, hands are lofted and tapered with an
 * angled thumb, and each boot is a single sculpted prism — heel to boxed
 * toe — that cannot split from the shin.
 */

export interface RealManBones {
  root: THREE.Bone
  pelvis: THREE.Bone
  spine: THREE.Bone
  chest: THREE.Bone
  neck: THREE.Bone
  head: THREE.Bone
  jaw: THREE.Bone
  upperArmL: THREE.Bone
  forearmL: THREE.Bone
  handL: THREE.Bone
  upperArmR: THREE.Bone
  forearmR: THREE.Bone
  handR: THREE.Bone
  thighL: THREE.Bone
  shinL: THREE.Bone
  footL: THREE.Bone
  thighR: THREE.Bone
  shinR: THREE.Bone
  footR: THREE.Bone
}

export interface RealManProps {
  sword: THREE.Group
  axe: THREE.Group
  bow: THREE.Group
}

export interface RealMan {
  group: THREE.Group
  mesh: THREE.SkinnedMesh
  bones: RealManBones
  /** Hand-bone weapon props (hidden by default; the animator shows one per action). */
  props: RealManProps
  triangles: number
  dispose: () => void
}

// ── joint heights (metres) — realistic male, 1.78 m, 7.6 heads ──────────────
const HIP_Y = 0.94
const WAIST_Y = 1.1
const CHEST_Y = 1.32
const SHOULDER_Y = 1.47
const NECK_Y = 1.52
const HEAD_Y = 1.585
const ELBOW_Y = 1.16
const WRIST_Y = 0.9
const KNEE_Y = 0.5
const ANKLE_Y = 0.09
const ARM_X = 0.225
const LEG_X = 0.099

interface Ring {
  y: number
  rx: number
  rz: number
  cx?: number
  cz?: number
  bone: number
  bone2?: number
  v: number
  u0: number
  u1: number
}

export const buildRealMan = (): RealMan => {
  // ── skeleton ───────────────────────────────────────────────────────────────
  const B = {
    root: new THREE.Bone(), pelvis: new THREE.Bone(), spine: new THREE.Bone(), chest: new THREE.Bone(),
    neck: new THREE.Bone(), head: new THREE.Bone(), jaw: new THREE.Bone(),
    upperArmL: new THREE.Bone(), forearmL: new THREE.Bone(), handL: new THREE.Bone(),
    upperArmR: new THREE.Bone(), forearmR: new THREE.Bone(), handR: new THREE.Bone(),
    thighL: new THREE.Bone(), shinL: new THREE.Bone(), footL: new THREE.Bone(),
    thighR: new THREE.Bone(), shinR: new THREE.Bone(), footR: new THREE.Bone()
  }
  const chain = (child: THREE.Bone, parent: THREE.Bone, x: number, y: number, z: number, px: number, py: number, pz: number): void => {
    parent.add(child)
    child.position.set(x - px, y - py, z - pz)
  }
  B.root.position.set(0, 0, 0)
  chain(B.pelvis, B.root, 0, HIP_Y + 0.04, 0, 0, 0, 0)
  chain(B.spine, B.pelvis, 0, WAIST_Y, 0, 0, HIP_Y + 0.04, 0)
  chain(B.chest, B.spine, 0, CHEST_Y, 0, 0, WAIST_Y, 0)
  chain(B.neck, B.chest, 0, NECK_Y, 0, 0, CHEST_Y, 0)
  chain(B.head, B.neck, 0, HEAD_Y, 0, 0, NECK_Y, 0)
  chain(B.jaw, B.head, 0, 1.6, -0.02, 0, HEAD_Y, 0)
  for (const s of [1, -1] as const) {
    const ua = s > 0 ? B.upperArmL : B.upperArmR
    const fa = s > 0 ? B.forearmL : B.forearmR
    const ha = s > 0 ? B.handL : B.handR
    chain(ua, B.chest, s * ARM_X, SHOULDER_Y, 0, 0, CHEST_Y, 0)
    chain(fa, ua, s * ARM_X, ELBOW_Y, 0, s * ARM_X, SHOULDER_Y, 0)
    chain(ha, fa, s * ARM_X, WRIST_Y, 0, s * ARM_X, ELBOW_Y, 0)
    const th = s > 0 ? B.thighL : B.thighR
    const sh = s > 0 ? B.shinL : B.shinR
    const ft = s > 0 ? B.footL : B.footR
    chain(th, B.pelvis, s * LEG_X, HIP_Y, 0, 0, HIP_Y + 0.04, 0)
    chain(sh, th, s * LEG_X, KNEE_Y, 0, s * LEG_X, HIP_Y, 0)
    chain(ft, sh, s * LEG_X, ANKLE_Y, 0, s * LEG_X, KNEE_Y, 0)
  }
  const boneList = [
    B.root, B.pelvis, B.spine, B.chest, B.neck, B.head, B.jaw,
    B.upperArmL, B.forearmL, B.handL, B.upperArmR, B.forearmR, B.handR,
    B.thighL, B.shinL, B.footL, B.thighR, B.shinR, B.footR
  ]
  const bi = (b: THREE.Bone): number => boneList.indexOf(b)

  // ── geometry accumulators ──────────────────────────────────────────────────
  const pos: number[] = []
  const uv: number[] = []
  const sIdx: number[] = []
  const sWgt: number[] = []
  const idx: number[] = []
  const vert = (x: number, y: number, z: number, u: number, v: number, b1: number, w1: number, b2 = 0, w2 = 0): number => {
    pos.push(x, y, z)
    uv.push(u, v)
    sIdx.push(b1, b2, 0, 0)
    sWgt.push(w1, w2, 0, 0)
    return pos.length / 3 - 1
  }

  /** Loft a closed tube through `rings` (bottom→top order) with `n` radial
   *  segments. Rings run counter-clockwise seen from ABOVE and start at the
   *  BACK (+z), so side faces wind CCW-outward and the atlas u-centre lands
   *  on the front (−z). */
  const loft = (rings: Ring[], n: number): void => {
    const ringStart: number[] = []
    for (const r of rings) {
      ringStart.push(pos.length / 3)
      for (let i = 0; i <= n; i++) {
        const a = Math.PI / 2 + (i / n) * Math.PI * 2 // +z, sweeping through −x at i=n/4
        const x = (r.cx ?? 0) + Math.cos(a) * r.rx
        const z = (r.cz ?? 0) + Math.sin(a) * r.rz
        const u = r.u0 + (i / n) * (r.u1 - r.u0)
        if (r.bone2 !== undefined) vert(x, r.y, z, u, r.v, r.bone, 0.5, r.bone2, 0.5)
        else vert(x, r.y, z, u, r.v, r.bone, 1)
      }
    }
    for (let r = 0; r < rings.length - 1; r++) {
      for (let i = 0; i < n; i++) {
        const a = ringStart[r]! + i
        const b = ringStart[r + 1]! + i
        // outward winding for a CCW-from-above ring sweep (verified by cross
        // product at the −z front: (top−bl)×(br−bl) must point −z)
        idx.push(a, b, a + 1, a + 1, b, b + 1)
      }
    }
  }

  /** Closed skinned box, CCW-outward on every face. */
  const skinBox = (
    x0: number, y0: number, z0: number, x1: number, y1: number, z1: number,
    u0: number, v0: number, u1: number, v1: number, b1: number, w1 = 1, b2 = 0, w2 = 0
  ): void => {
    const base = pos.length / 3
    const corners: Array<[number, number, number]> = [
      [x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0],
      [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]
    ]
    for (const [cx, cy, cz] of corners) {
      const u = u0 + ((cx - x0) / Math.max(1e-6, x1 - x0)) * (u1 - u0)
      const v = v0 + ((cy - y0) / Math.max(1e-6, y1 - y0)) * (v1 - v0)
      vert(cx, cy, cz, u, v, b1, w1, b2, w2)
    }
    const q = (a: number, b: number, c: number, d: number): void => {
      idx.push(base + a, base + b, base + c, base + a, base + c, base + d)
    }
    q(0, 3, 2, 1) // −z (front-facing out at −z)
    q(4, 5, 6, 7) // +z
    q(0, 4, 7, 3) // −x
    q(1, 2, 6, 5) // +x
    q(3, 7, 6, 2) // +y top
    q(0, 1, 5, 4) // −y bottom
  }

  /** Horizontal PRISM along z (the boots): rectangular cross-sections swept
   *  front→back, side quads + end caps, CCW-outward. Each section:
   *  { z, x0, x1, y0, y1 } in world space. */
  const prism = (
    secs: Array<{ z: number; x0: number; x1: number; y0: number; y1: number }>,
    u0: number, v0: number, u1: number, v1: number, b1: number
  ): void => {
    const starts: number[] = []
    secs.forEach((s2, si) => {
      starts.push(pos.length / 3)
      const t = si / (secs.length - 1)
      const u = u0 + t * (u1 - u0)
      // 4 corners, CCW seen from the FRONT (−z): bl, br, tr, tl
      vert(s2.x0, s2.y0, s2.z, u, v0, b1, 1)
      vert(s2.x1, s2.y0, s2.z, u, v0 + (v1 - v0) * 0.1, b1, 1)
      vert(s2.x1, s2.y1, s2.z, u, v1, b1, 1)
      vert(s2.x0, s2.y1, s2.z, u, v1 - (v1 - v0) * 0.1, b1, 1)
    })
    for (let s2 = 0; s2 < secs.length - 1; s2++) {
      const a = starts[s2]!
      const b = starts[s2 + 1]!
      // sections run FRONT (−z) → BACK (+z); corners bl,br,tr,tl. Outward
      // winding verified by cross products (bottom → −y, +x side → +x, …).
      const q = (i: number, j: number): void => {
        idx.push(a + i, b + j, b + i, a + i, a + j, b + j)
      }
      q(0, 1) // bottom
      q(1, 2) // +x side
      q(2, 3) // top
      q(3, 0) // −x side
    }
    const f = starts[0]!
    idx.push(f, f + 2, f + 1, f, f + 3, f + 2) // front cap (outward −z)
    const k = starts[starts.length - 1]!
    idx.push(k, k + 1, k + 2, k, k + 2, k + 3) // back cap (outward +z)
  }

  const N = 12

  // ── TORSO: hips → chest → sloped TRAPEZIUS taper into the neck ────────────
  const TB = { u0: 0.0, u1: 0.5 }
  loft([
    { y: HIP_Y - 0.02, rx: 0.163, rz: 0.115, bone: bi(B.pelvis), v: 0.43, ...TB },
    { y: HIP_Y + 0.06, rx: 0.168, rz: 0.12, bone: bi(B.pelvis), v: 0.47, ...TB },
    { y: WAIST_Y, rx: 0.152, rz: 0.108, bone: bi(B.pelvis), bone2: bi(B.spine), v: 0.53, ...TB },
    { y: 1.21, rx: 0.163, rz: 0.117, bone: bi(B.spine), v: 0.59, ...TB },
    { y: CHEST_Y, rx: 0.18, rz: 0.126, bone: bi(B.spine), bone2: bi(B.chest), v: 0.64, ...TB },
    { y: 1.42, rx: 0.188, rz: 0.124, bone: bi(B.chest), v: 0.69, ...TB },
    // the trapezius slope: broad at the deltoid line, drawing in to the neck
    { y: SHOULDER_Y, rx: 0.175, rz: 0.105, bone: bi(B.chest), v: 0.725, ...TB },
    { y: 1.505, rx: 0.105, rz: 0.078, bone: bi(B.chest), bone2: bi(B.neck), v: 0.745, ...TB },
    { y: NECK_Y + 0.005, rx: 0.061, rz: 0.06, bone: bi(B.neck), v: 0.755, ...TB } // meets the neck column
  ], N)

  // ── NECK: a full organic column into the skull base ───────────────────────
  loft([
    { y: NECK_Y, rx: 0.062, rz: 0.061, cz: 0.004, bone: bi(B.neck), v: 0.757, u0: 0.62, u1: 0.75 },
    { y: 1.555, rx: 0.058, rz: 0.058, cz: 0.006, bone: bi(B.neck), bone2: bi(B.head), v: 0.768, u0: 0.62, u1: 0.75 },
    { y: 1.585, rx: 0.06, rz: 0.062, cz: 0.006, bone: bi(B.head), v: 0.778, u0: 0.62, u1: 0.75 } // tucks under the skull
  ], 8)

  // ── HEAD ──────────────────────────────────────────────────────────────────
  const HB = { u0: 0.0, u1: 0.5 }
  loft([
    { y: 1.578, rx: 0.06, rz: 0.064, cz: 0.006, bone: bi(B.head), v: 0.78, ...HB },
    { y: 1.63, rx: 0.079, rz: 0.088, cz: 0.0, bone: bi(B.head), v: 0.84, ...HB },
    { y: 1.7, rx: 0.083, rz: 0.09, cz: -0.004, bone: bi(B.head), v: 0.9, ...HB },
    { y: 1.755, rx: 0.07, rz: 0.078, cz: 0.008, bone: bi(B.head), v: 0.955, ...HB },
    { y: 1.78, rx: 0.012, rz: 0.014, cz: 0.012, bone: bi(B.head), v: 0.995, ...HB }
  ], N)
  // nose wedge
  {
    const nb = pos.length / 3
    vert(-0.016, 1.672, -0.086, 0.235, 0.875, bi(B.head), 1)
    vert(0.016, 1.672, -0.086, 0.265, 0.875, bi(B.head), 1)
    vert(0, 1.648, -0.105, 0.25, 0.855, bi(B.head), 1)
    vert(0, 1.695, -0.09, 0.25, 0.895, bi(B.head), 1)
    idx.push(nb, nb + 2, nb + 1, nb, nb + 3, nb + 2, nb + 2, nb + 3, nb + 1)
  }
  // ears
  for (const s of [1, -1] as const) {
    const eb = pos.length / 3
    vert(s * 0.083, 1.635, 0.008, 0.62, 0.86, bi(B.head), 1)
    vert(s * 0.095, 1.64, 0.015, 0.64, 0.862, bi(B.head), 1)
    vert(s * 0.093, 1.668, 0.012, 0.64, 0.885, bi(B.head), 1)
    vert(s * 0.081, 1.664, 0.005, 0.62, 0.883, bi(B.head), 1)
    if (s > 0) idx.push(eb, eb + 1, eb + 2, eb, eb + 2, eb + 3)
    else idx.push(eb, eb + 2, eb + 1, eb, eb + 3, eb + 2)
  }
  // JAW SHELL (lip-sync)
  loft([
    { y: 1.555, rx: 0.048, rz: 0.05, cz: -0.028, bone: bi(B.jaw), v: 0.765, u0: 0.505, u1: 0.61 },
    { y: 1.598, rx: 0.06, rz: 0.055, cz: -0.03, bone: bi(B.jaw), v: 0.8, u0: 0.505, u1: 0.61 }
  ], 8)
  skinBox(-0.045, 1.545, -0.075, 0.045, 1.558, -0.02, 0.505, 0.762, 0.61, 0.77, bi(B.jaw))

  // ── ARMS: rounded deltoid dome → sleeve → forearm → lofted hand ───────────
  for (const s of [1, -1] as const) {
    const ua = s > 0 ? B.upperArmL : B.upperArmR
    const fa = s > 0 ? B.forearmL : B.forearmR
    const ha = s > 0 ? B.handL : B.handR
    const AU = s > 0 ? { u0: 0.55, u1: 0.66 } : { u0: 0.66, u1: 0.77 }
    loft([
      // deltoid DOME: a rounded cap that MELTS into the trapezius slope. The
      // top rings sit well INBOARD and skin mostly to the chest so the shoulder
      // flows out of the torso instead of butting against it as a second tube.
      { y: SHOULDER_Y + 0.05, rx: 0.05, rz: 0.052, cx: s * (ARM_X - 0.062), bone: bi(B.chest), v: 0.753, ...AU },
      { y: SHOULDER_Y + 0.03, rx: 0.06, rz: 0.058, cx: s * (ARM_X - 0.04), bone: bi(B.chest), v: 0.745, ...AU },
      { y: SHOULDER_Y + 0.008, rx: 0.063, rz: 0.06, cx: s * (ARM_X - 0.016), bone: bi(B.chest), bone2: bi(ua), v: 0.735, ...AU },
      { y: 1.4, rx: 0.058, rz: 0.056, cx: s * ARM_X, bone: bi(ua), v: 0.71, ...AU }, // upper biceps
      { y: 1.3, rx: 0.05, rz: 0.049, cx: s * ARM_X, bone: bi(ua), v: 0.67, ...AU },
      { y: ELBOW_Y, rx: 0.041, rz: 0.041, cx: s * ARM_X, bone: bi(ua), bone2: bi(fa), v: 0.6, ...AU },
      { y: 1.05, rx: 0.043, rz: 0.042, cx: s * ARM_X, bone: bi(fa), v: 0.55, ...AU }, // forearm swell
      { y: 0.96, rx: 0.035, rz: 0.034, cx: s * ARM_X, bone: bi(fa), v: 0.49, ...AU },
      { y: WRIST_Y, rx: 0.028, rz: 0.026, cx: s * ARM_X, bone: bi(fa), bone2: bi(ha), v: 0.45, ...AU }
    ], 8)
    // HAND: lofted palm → knuckles → tapered fingers (flattened tube)
    const HU = { u0: 0.79, u1: 0.9 }
    loft([
      { y: WRIST_Y, rx: 0.028, rz: 0.024, cx: s * ARM_X, bone: bi(ha), v: 0.72, ...HU },
      { y: 0.855, rx: 0.041, rz: 0.026, cx: s * (ARM_X + 0.004), bone: bi(ha), v: 0.68, ...HU }, // palm
      { y: 0.815, rx: 0.04, rz: 0.024, cx: s * (ARM_X + 0.006), bone: bi(ha), v: 0.65, ...HU }, // knuckles
      { y: 0.75, rx: 0.032, rz: 0.019, cx: s * (ARM_X + 0.004), bone: bi(ha), v: 0.61, ...HU }, // fingers
      { y: 0.712, rx: 0.014, rz: 0.01, cx: s * (ARM_X + 0.002), bone: bi(ha), v: 0.6, ...HU } // tips pinch closed
    ], 8)
    // thumb: a small angled loft off the palm's INNER edge, tilted forward
    const tx = s * (ARM_X - 0.038)
    loft([
      { y: 0.862, rx: 0.013, rz: 0.013, cx: tx, cz: -0.012, bone: bi(ha), v: 0.7, ...HU },
      { y: 0.815, rx: 0.011, rz: 0.011, cx: tx - s * 0.012, cz: -0.03, bone: bi(ha), v: 0.66, ...HU },
      { y: 0.79, rx: 0.005, rz: 0.005, cx: tx - s * 0.018, cz: -0.038, bone: bi(ha), v: 0.64, ...HU }
    ], 6)
  }

  // ── LEGS: trousers → boot shaft → one-piece sculpted boot ─────────────────
  for (const s of [1, -1] as const) {
    const th = s > 0 ? B.thighL : B.thighR
    const sh = s > 0 ? B.shinL : B.shinR
    const ft = s > 0 ? B.footL : B.footR
    const LU = s > 0 ? { u0: 0.0, u1: 0.24 } : { u0: 0.26, u1: 0.5 }
    loft([
      { y: HIP_Y + 0.02, rx: 0.088, rz: 0.096, cx: s * LEG_X, bone: bi(B.pelvis), bone2: bi(th), v: 0.4, ...LU },
      { y: 0.74, rx: 0.079, rz: 0.084, cx: s * LEG_X, bone: bi(th), v: 0.33, ...LU },
      { y: KNEE_Y, rx: 0.059, rz: 0.062, cx: s * LEG_X, bone: bi(th), bone2: bi(sh), v: 0.25, ...LU },
      { y: 0.36, rx: 0.062, rz: 0.066, cx: s * LEG_X, bone: bi(sh), v: 0.19, ...LU },
      { y: 0.16, rx: 0.047, rz: 0.052, cx: s * LEG_X, bone: bi(sh), v: 0.09, ...LU },
      // the shaft runs INTO the boot prism (overlap band, no gap possible)
      { y: ANKLE_Y - 0.02, rx: 0.044, rz: 0.048, cx: s * LEG_X, bone: bi(sh), bone2: bi(ft), v: 0.05, ...LU }
    ], N)
    // the BOOT: heel → instep → tapered boxed toe, one continuous prism
    prism([
      { z: -0.158, x0: s * LEG_X - 0.03, x1: s * LEG_X + 0.03, y0: 0.0, y1: 0.028 }, // toe tip
      { z: -0.115, x0: s * LEG_X - 0.041, x1: s * LEG_X + 0.041, y0: 0.0, y1: 0.05 }, // toe box
      { z: -0.05, x0: s * LEG_X - 0.046, x1: s * LEG_X + 0.046, y0: 0.0, y1: 0.085 }, // instep
      { z: 0.028, x0: s * LEG_X - 0.048, x1: s * LEG_X + 0.048, y0: 0.0, y1: 0.115 }, // ankle
      { z: 0.062, x0: s * LEG_X - 0.042, x1: s * LEG_X + 0.042, y0: 0.0, y1: 0.09 } // heel back
    ], 0.79, 0.42, 0.9, 0.5, bi(ft))
  }

  // ── assemble ───────────────────────────────────────────────────────────────
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(sIdx, 4))
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sWgt, 4))
  geo.setIndex(idx)
  geo.computeVertexNormals()

  const texture = paintRealManTexture()
  const mat = new THREE.MeshLambertMaterial({ map: texture })
  const mesh = new THREE.SkinnedMesh(geo, mat)
  mesh.frustumCulled = false
  const skeleton = new THREE.Skeleton(boneList)
  mesh.add(B.root)
  mesh.bind(skeleton)

  const group = new THREE.Group()
  group.add(mesh)
  const hemi = new THREE.HemisphereLight(0xdfeaff, 0x6b5a44, 1.15)
  const sun = new THREE.DirectionalLight(0xfff1da, 1.25)
  sun.position.set(2.5, 4, 2)
  group.add(hemi, sun)

  // ── weapon props: sword/axe hang from the RIGHT hand bone, bow+arrow from
  // the LEFT. Bone-local space: the hand bone's origin is the wrist and its
  // axes match world axes at bind, so a prop built along −y hangs "down
  // through the fist" and follows every arm rotation. All start hidden — the
  // animator shows exactly one per action state.
  const propGeos: THREE.BufferGeometry[] = []
  const propMats: THREE.Material[] = []
  const pbox = (g: THREE.Group, w: number, h: number, d: number, c: number, x: number, y: number, z: number, rx = 0): void => {
    const bg = new THREE.BoxGeometry(w, h, d)
    const bm = new THREE.MeshLambertMaterial({ color: c })
    propGeos.push(bg)
    propMats.push(bm)
    const m = new THREE.Mesh(bg, bm)
    m.position.set(x, y, z)
    if (rx) m.rotation.x = rx
    g.add(m)
  }
  // hand-local frame (right hand, bind pose): the fist wraps a grip running
  // down −y; the palm/thumb side faces −z. Seating the grip at the palm centre
  // (y≈−0.06) and shifting the whole weapon to the −z palm side means the blade
  // rides OUT of the top of the fist instead of spearing through the fingertips.
  const GY = -0.06 // palm centre in hand-local y
  const GZ = -0.028 // palm/thumb side (−z)
  const sword = new THREE.Group()
  pbox(sword, 0.028, 0.12, 0.03, 0x4a3524, 0, GY, GZ) // grip — seated IN the fist
  pbox(sword, 0.04, 0.03, 0.04, 0x8a8f96, 0, GY + 0.07, GZ) // pommel below the pinky
  pbox(sword, 0.15, 0.022, 0.032, 0x8a8f96, 0, GY - 0.075, GZ) // crossguard at the top of the fist
  pbox(sword, 0.044, 0.44, 0.014, 0xc7d0d8, 0, GY - 0.31, GZ) // blade out the top hole
  pbox(sword, 0.026, 0.07, 0.012, 0xd9e1e7, 0, GY - 0.55, GZ) // tapered point
  const axe = new THREE.Group()
  // the haft runs down −y through BOTH fists (the lower hand meets it in the
  // pose). The head sits at the far end; the cutting EDGE is wide along X and
  // faces −z (the chop/swing direction) so it can actually bite — a chop
  // travels forward-down, and this edge leads it.
  pbox(axe, 0.03, 0.72, 0.03, 0x6b4a2f, 0, GY - 0.28, GZ) // haft
  pbox(axe, 0.13, 0.11, 0.055, 0x7d838b, 0, GY - 0.5, GZ - 0.03) // head cheek (wide across X)
  pbox(axe, 0.16, 0.14, 0.028, 0xc7d0d8, 0, GY - 0.5, GZ - 0.1) // bit — edge faces −z (swing dir)
  pbox(axe, 0.06, 0.06, 0.05, 0x565b62, 0, GY - 0.5, GZ + 0.05) // poll (back weight)
  const bow = new THREE.Group()
  // stave runs along local z: when the bow arm raises forward (rotation.x≈1.4)
  // local z maps to world-vertical, local +y (string side) turns toward the
  // archer, and local −y (the nocked arrow) points down the aim. Limb tips
  // tilt toward the string for the strung-recurve silhouette.
  pbox(bow, 0.026, 0.036, 0.4, 0x5d3f28, 0, -0.01, 0) // riser (grip)
  pbox(bow, 0.02, 0.028, 0.34, 0x6b4a2f, 0, 0.02, -0.35, 0.35) // upper limb
  pbox(bow, 0.02, 0.028, 0.34, 0x6b4a2f, 0, 0.02, 0.35, -0.35) // lower limb
  pbox(bow, 0.007, 0.007, 0.9, 0xd8d2c0, 0, 0.075, 0) // string (brace height behind the riser)
  pbox(bow, 0.014, 0.58, 0.014, 0x7a5a38, 0, -0.2, 0.03) // nocked arrow
  pbox(bow, 0.04, 0.07, 0.012, 0xa8452f, 0, 0.06, 0.03) // fletching
  // pitch the sword forward in the fist so the blade is NOT colinear with the
  // forearm — that colinearity is what reads as "a claw with a blade stuck on"
  // rather than a hand gripping a hilt.
  sword.rotation.x = 0.6
  sword.visible = axe.visible = bow.visible = false
  B.handR.add(sword, axe)
  B.handL.add(bow)
  const props: RealManProps = { sword, axe, bow }

  const triangles = idx.length / 3 + propGeos.length * 12
  const dispose = (): void => {
    geo.dispose()
    mat.dispose()
    texture.dispose()
    for (const g of propGeos) g.dispose()
    for (const m of propMats) m.dispose()
  }
  return { group, mesh, bones: B, props, triangles, dispose }
}
