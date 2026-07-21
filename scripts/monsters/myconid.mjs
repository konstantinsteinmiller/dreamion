/**
 * MYCONID BRUTE — the Mycelium Deeps' walking mushroom: a squat, broad fungus-
 * man under one huge tilted toadstool cap (rust-red with cream warts), a pale
 * fibrous stem body with a gilled "collar", club-like arms and rooty stump
 * feet. Spore motes drift off the cap rim. Faces LEFT, feet on the bottom
 * edge. Walk frame sways; back frame is the cap dome + stem from behind —
 * no gill collar face, no eye-slits.
 */
import { Img, hex, shade, mix, mulberry32 } from '../lib/spritegen.mjs'

const CAP = hex('#a04a34')       // rust-red toadstool cap
const CAP_D = hex('#6e2e22')
const CAP_L = hex('#c8735a')
const WART = hex('#e8dcc0')      // cream cap warts
const STEM = hex('#c2b896')      // fibrous stem flesh
const STEM_D = hex('#8f8464')
const STEM_DD = shade(hex('#8f8464'), 0.66)
const STEM_L = hex('#e2d8b4')
const GILL = hex('#d4c294')      // gill collar
const GILL_D = hex('#9c8858')
const ROOT = hex('#7a6a4a')      // rooty feet
const SPORE = hex('#d8c8a8')
const EYE = hex('#68d8a8')       // glowing slit eyes in the stem
const OUT = [20, 14, 10, 255]

const draw = (walk, back) => (S) => {
  const W = 36 * S, H = 40 * S
  const img = new Img(W, H)
  const rnd = mulberry32(walk ? 5111 : back ? 5112 : 5110)
  const P = (x, y) => [x * S, y * S]
  const sh = walk ? 1.8 * S : 0

  // ── rooty stump legs ──
  const leg = (hx, c, swing) => {
    img.rect(hx + swing, 30 * S, 4.4 * S, 8 * S, c)
    img.rect(hx + swing, 30 * S, 1.4 * S, 7.6 * S, shade(c, 1.18))
    // splayed root toes gripping the ground
    for (let k = -1; k <= 1; k++) {
      img.line(hx + 2.2 * S + swing, 37.6 * S, hx + 2.2 * S + k * 3 * S + swing, 39.6 * S, ROOT, Math.max(1, Math.round(1.4 * S)))
    }
  }
  leg(18 * S, STEM_DD, -sh)
  leg(9 * S, STEM_D, sh)

  // ── squat fibrous stem torso ──
  img.ellipse(...P(16, 24), 9 * S, 8 * S, STEM)
  img.ellipse(...P(16, 28.5), 8 * S, 3.6 * S, STEM_D)      // shadowed base
  img.ellipse(...P(16, 19.5), 7.5 * S, 3 * S, STEM_L)      // lit upper stem
  // vertical fibre striations
  for (let k = 0; k < 6; k++) {
    img.line(...P(10.5 + k * 2.2, 19.5), ...P(10 + k * 2.4, 30), mix(STEM_D, STEM, 0.5), 1)
  }
  img.speckle(rnd, STEM_D, 0.1, 8 * S, 18 * S, 25 * S, 31 * S)

  // ── club arms (fungal, thick, no hands — rounded pounding knobs) ──
  const armSw = walk ? 1.6 * S : 0
  img.line(...P(22, 20), 26 * S, 28 * S + armSw, STEM_D, Math.max(3, Math.round(4 * S)))
  img.ellipse(26 * S, 29.5 * S + armSw, 3 * S, 2.8 * S, STEM_D)      // far club fist
  if (!back) {
    img.line(...P(10, 20), 6 * S, 28 * S - armSw, STEM, Math.max(3, Math.round(4.4 * S)))
    img.ellipse(6 * S, 29.5 * S - armSw, 3.4 * S, 3 * S, STEM)
    img.ellipse(5 * S, 28.4 * S - armSw, 1.8 * S, 1.2 * S, STEM_L)   // lit knuckle
    if (S >= 2) img.speckle(rnd, CAP_D, 0.1, 3 * S, (27 - armSw / S) * S, 9 * S, (32 - armSw / S) * S) // spore stains on the fist
  } else {
    img.line(...P(10, 20), 6 * S, 28 * S - armSw, STEM_D, Math.max(3, Math.round(4.4 * S)))
    img.ellipse(6 * S, 29.5 * S - armSw, 3.4 * S, 3 * S, STEM_D)
  }

  // ── the gilled COLLAR where cap meets stem ──
  if (!back) {
    img.ellipse(...P(15, 15.5), 9.5 * S, 3 * S, GILL)
    for (let k = 0; k < 9; k++) {
      img.line(...P(7 + k * 2, 17.2), ...P(15, 13.6), GILL_D, 1) // radial lamellae
    }
    // glowing slit eyes peering from between stem and collar
    img.rect(10.2 * S, 17.6 * S, 1.8 * S, 0.8 * S, EYE)
    img.rect(15.4 * S, 17.9 * S, 1.6 * S, 0.7 * S, EYE)
    if (S >= 2) { img.set(...P(10.6, 17.7), [225, 255, 235, 255]); img.set(...P(9.2, 18.3), shade(EYE, 0.5)) }
  } else {
    img.ellipse(...P(16, 15.5), 9 * S, 2.6 * S, GILL_D) // collar seen from behind — dark underside only
  }

  // ── the huge tilted toadstool CAP ──
  img.ellipse(...P(15, 9.5), 13 * S, 6.4 * S, CAP)
  img.ellipse(...P(13, 6.8), 10 * S, 3.4 * S, CAP_L)       // lit dome
  img.ellipse(...P(20, 12.5), 7 * S, 2.4 * S, CAP_D)       // rim shadow
  // cream warts scattered over the cap
  for (const [wx, wy, r] of [[6, 8.5, 1.3], [11, 5.6, 1.1], [17, 6.4, 1.4], [23, 9, 1], [9, 11, 0.8], [20, 4.9, 0.8], [14, 10.8, 0.7]]) {
    img.ellipse(...P(wx, wy), r * S, r * 0.75 * S, WART)
    if (S >= 2) img.set(...P(wx + r * 0.4, wy + r * 0.5), shade(WART, 0.7))
  }
  img.speckle(rnd, CAP_D, 0.08, 4 * S, 5 * S, 27 * S, 13 * S)
  // spore motes drifting off the rim
  for (let i = 0; i < 6; i++) {
    const mx = 3 + rnd() * 28, my = 12 + rnd() * 4
    if (rnd() < 0.7) img.set(...P(mx, my + 2), SPORE)
  }

  img.outline(OUT)
  return img
}

export const sprites = [
  { name: 'monster-myconid', draw: draw(false, false) },
  { name: 'monster-myconid-walk', draw: draw(true, false) },
  { name: 'monster-myconid-back', draw: draw(false, true) }
]
