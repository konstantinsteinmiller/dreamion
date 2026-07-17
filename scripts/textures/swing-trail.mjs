/**
 * SWING-TRAIL — the motion "swoosh" that flashes along a sword's path at the
 * moment of the strike. This is the single biggest thing that makes a swing read
 * as a fast, weighty CUT rather than a limb moving: the eye reads the arc the
 * blade carved, not just the blade's current position.
 *
 * A crescent that hugs a circle centred off the LEFT edge, so it reads as the
 * arc a blade tip traces. Bright HOT-WHITE leading (outer) edge along the head,
 * fading to a cool STEEL-BLUE tail that tapers to a point as the band pinches
 * shut toward the tail. Crisp, binary-ish alpha falloff so it reads as a clean
 * flash of light when additively blended by the rig (NOT a muddy smear).
 *
 * 64 × S square, `wrap:false` cutout, `authored4x`. Additive-blended, so alpha
 * carries intensity — a hard cutoff keeps the edges sharp.
 */
import { Img } from '../lib/spritegen.mjs'

const WHITE = [255, 255, 255]
const HOT = [226, 240, 255]
const STEEL = [96, 156, 226]
const DEEP = [58, 104, 188]

const mix3 = (a, b, t) => [
  Math.round(a[0] + (b[0] - a[0]) * t),
  Math.round(a[1] + (b[1] - a[1]) * t),
  Math.round(a[2] + (b[2] - a[2]) * t)
]

const drawTrail = (S) => {
  const W = 64 * S, H = 64 * S
  const img = new Img(W, H)
  // arc centre off the left edge; the band lives between rInner..rOuter
  const cx = -5 * S, cy = 33 * S
  const rOuter = 63 * S, rInnerBase = 43 * S
  // angular sweep: head at the TOP (high angle), tail toward the lower-left
  const AH = 0.62 // head angle
  const AT = -1.12 // tail angle
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const dx = x - cx, dy = y - cy
    const r = Math.hypot(dx, dy)
    if (r > rOuter) continue
    const ang = Math.atan2(dy, dx)
    if (ang < AT || ang > AH) continue
    const head = (ang - AT) / (AH - AT) // 0 tail .. 1 head
    // the band pinches shut toward the tail so the crescent tapers to a point
    const rInner = rInnerBase + (1 - head) * 17 * S
    if (r < rInner) continue
    const rt = (r - rInner) / (rOuter - rInner) // 0 inner .. 1 outer(leading)
    // brightness: brightest at the leading (outer) edge and near the head;
    // powered so the falloff is crisp rather than a soft haze.
    const band = 0.32 + 0.68 * rt
    const along = 0.14 + 0.86 * Math.pow(head, 1.35)
    let a = band * along
    if (a < 0.14) continue // hard cutoff → clean binary-ish alpha
    // colour: hot white at the leading edge / head, cooling to steel-blue at
    // the inner body and deep blue in the tail.
    const warmth = Math.min(1, 0.55 * rt + 0.6 * head)
    const cold = mix3(DEEP, STEEL, Math.min(1, head + rt * 0.4))
    let c = mix3(cold, WHITE, Math.pow(warmth, 1.3))
    if (rt > 0.8) c = mix3(c, HOT, (rt - 0.8) / 0.2) // hot leading rim
    const alpha = Math.min(255, Math.round(a * 240))
    img.set(x, y, [c[0], c[1], c[2], alpha])
    // a thin pure-white incandescent line right on the leading edge at the head
    if (S >= 2 && rt > 0.9 && head > 0.45) img.set(x, y, [255, 255, 255, Math.min(255, alpha + 24)])
    // S=4: sharpen the leading rim one texel further + a couple of spark flecks
    if (S >= 4 && rt > 0.95 && head > 0.3) img.set(x, y, [255, 255, 255, 255])
  }
  return img
}

export const textures = [{ name: 'swing-trail', wrap: false, authored4x: true, draw: drawTrail }]
