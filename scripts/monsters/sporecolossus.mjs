/**
 * SPORE COLOSSUS — the Mycelium Deeps' boss: a towering fungal giant — a
 * shaggy mycelium body under a CLUSTER of toadstool caps (one huge violet
 * crown cap + smaller side caps), bloated glowing spore sacs at the waist,
 * hyphae-rope arms and rooted stump legs. Green-glow spores stream off it.
 * Boss-scale biped. Faces LEFT. Walk frame sways; back frame is cap-backs,
 * sac cluster and rooty back — no gills, no eyes.
 */
import { Img, hex, shade, mix, mulberry32 } from '../lib/spritegen.mjs'

const CAP = hex('#6a4a8e')       // violet crown cap
const CAP_D = hex('#46306a')
const CAP_L = hex('#9a74c2')
const WART = hex('#ddd2ea')      // pale cap warts
const FLESH = hex('#b0a882')     // mycelium body
const FLESH_D = hex('#7c7458')
const FLESH_DD = shade(hex('#7c7458'), 0.64)
const FLESH_L = hex('#d6ccA2'.toLowerCase())
const GILL = hex('#c9b788')
const GILL_D = hex('#8f7c50')
const SAC = hex('#8fce5a')       // glowing spore sac
const SAC_C = hex('#d8ffb0')     // sac hot core
const SPORE = hex('#b5e284')
const EYE = hex('#7ef0c0')
const OUT = [18, 14, 16, 255]

const draw = (walk, back) => (S) => {
  const W = 56 * S, H = 48 * S
  const img = new Img(W, H)
  const rnd = mulberry32(walk ? 5311 : back ? 5312 : 5310)
  const P = (x, y) => [x * S, y * S]
  const sh = walk ? 1.8 * S : 0

  // ── rooted stump legs with splayed root toes ──
  const leg = (x, c, swing) => {
    img.rect(x + swing, 33 * S, 9 * S, 13 * S, c)
    img.rect(x + swing, 33 * S, 2.2 * S, 12.4 * S, shade(c, 1.2))
    for (let k = -1; k <= 1; k++) {
      img.line(x + 4.5 * S + swing, 44.6 * S, x + 4.5 * S + k * 6 * S + swing, 47.4 * S, FLESH_DD, Math.max(2, Math.round(2 * S)))
    }
    img.ellipse((x + 4.5 * S + swing), 34 * S, 4 * S, 2 * S, mix(c, SAC, 0.15)) // mossy knee tint
  }
  leg(30 * S, FLESH_D, -sh)
  leg(15 * S, FLESH, sh)

  // ── shaggy mycelium torso ──
  img.ellipse(...P(28, 26), 15 * S, 12 * S, FLESH)
  img.ellipse(...P(28, 33), 12 * S, 4.6 * S, FLESH_D)
  img.ellipse(...P(27, 17), 12 * S, 5 * S, FLESH_L)
  img.speckle(rnd, FLESH_D, 0.15, 12 * S, 14 * S, 46 * S, 37 * S)
  img.speckle(rnd, FLESH_L, 0.08, 13 * S, 14 * S, 44 * S, 26 * S)
  // hanging hyphae shag along the flanks
  for (let i = 0; i < 7; i++) {
    const hx = 16 + i * 4
    img.line(...P(hx, 33 + (i % 2)), ...P(hx - 1, 37 + (i % 3)), mix(FLESH_D, FLESH, 0.5), Math.max(1, Math.round(S)))
  }

  // ── bloated GLOWING SPORE SACS clustered at the waist ──
  const sacs = back ? [[20, 30, 3.2], [26, 32.5, 2.6], [37, 30.5, 3]] : [[18, 30, 3.4], [24, 32.5, 2.8], [38, 31, 2.6]]
  for (const [sx2, sy2, r] of sacs) {
    img.ellipse(...P(sx2, sy2), r * S, r * 0.9 * S, SAC)
    img.ellipse(...P(sx2 - r * 0.3, sy2 - r * 0.3), r * 0.45 * S, r * 0.4 * S, SAC_C)
    if (S >= 2) img.set(...P(sx2 + r * 0.5, sy2 + r * 0.5), shade(SAC, 0.7)) // ripe under-shadow
  }

  // ── hyphae-rope arms ──
  const armSw = walk ? 2.2 * S : 0
  // far arm
  img.line(...P(40, 20), 47 * S, 33 * S + armSw, FLESH_D, Math.max(3, Math.round(5 * S)))
  img.ellipse(47 * S, 35 * S + armSw, 5 * S, 4.4 * S, FLESH_D)
  if (!back) {
    // near arm: braided ropes ending in a knotted club hand
    img.line(...P(18, 20), 7 * S - armSw, 33 * S, FLESH, Math.max(3, Math.round(5.5 * S)))
    img.line(...P(17, 21), 6.4 * S - armSw, 32 * S, FLESH_L, Math.max(1, Math.round(1.2 * S))) // rope strand
    img.ellipse(6.5 * S - armSw, 35 * S, 5.5 * S, 4.8 * S, FLESH)
    img.ellipse(5 * S - armSw, 33 * S, 3 * S, 2 * S, FLESH_L)
    if (S >= 2) img.ellipse(8 * S - armSw, 36.5 * S, 1.6 * S, 1.3 * S, SAC) // a budding sac on the knuckle
  } else {
    img.line(...P(18, 20), 8 * S - armSw, 33 * S, FLESH_D, Math.max(3, Math.round(5.5 * S)))
    img.ellipse(7.5 * S - armSw, 35 * S, 5.5 * S, 4.8 * S, FLESH_D)
  }

  // ── the CAP CLUSTER crown ──
  // small side caps first (tucked behind the crown)
  img.ellipse(...P(36, 11), 7 * S, 3.6 * S, CAP_D)
  img.ellipse(...P(35, 9.6), 5.4 * S, 2 * S, mix(CAP, CAP_L, 0.4))
  img.ellipse(...P(42, 14), 5 * S, 2.6 * S, CAP)
  // the huge tilted crown cap
  img.ellipse(...P(22, 9), 14 * S, 7 * S, CAP)
  img.ellipse(...P(19.5, 6), 10.5 * S, 3.6 * S, CAP_L)
  img.ellipse(...P(28, 12.5), 7.5 * S, 2.6 * S, CAP_D)
  for (const [wx, wy, r] of [[12, 8, 1.4], [18, 4.8, 1.2], [25, 5.8, 1.5], [31, 8.6, 1], [15, 11, 0.9], [22, 10.6, 0.8], [37, 10, 0.9]]) {
    img.ellipse(...P(wx, wy), r * S, r * 0.75 * S, WART)
    if (S >= 2) img.set(...P(wx + r * 0.4, wy + r * 0.5), shade(WART, 0.72))
  }
  img.speckle(rnd, CAP_D, 0.07, 9 * S, 4 * S, 35 * S, 13 * S)

  if (!back) {
    // ── gilled underside of the crown + glowing eyes in the dark beneath ──
    img.ellipse(...P(17, 14), 9.5 * S, 3 * S, GILL)
    for (let k = 0; k < 9; k++) img.line(...P(9 + k * 2, 16), ...P(17, 12.4), GILL_D, 1)
    img.ellipse(...P(15, 16.8), 6 * S, 2 * S, shade(FLESH_DD, 0.8)) // shadow band under the gills
    img.rect(11.5 * S, 16.4 * S, 2 * S, 0.9 * S, EYE)
    img.rect(17 * S, 16.7 * S, 1.8 * S, 0.8 * S, EYE)
    if (S >= 2) { img.set(...P(12, 16.5), [230, 255, 245, 255]); img.set(...P(10.4, 17.2), shade(EYE, 0.5)) }
  }

  // ── spore motes streaming off everything ──
  for (let i = 0; i < 12; i++) {
    const mx = 6 + rnd() * 44, my = 2 + rnd() * 18
    img.set(...P(mx, my), rnd() < 0.6 ? SPORE : mix(SPORE, [255, 255, 255, 255], 0.4))
  }

  img.outline(OUT)
  return img
}

export const sprites = [
  { name: 'monster-sporecolossus', draw: draw(false, false) },
  { name: 'monster-sporecolossus-walk', draw: draw(true, false) },
  { name: 'monster-sporecolossus-back', draw: draw(false, true) }
]
