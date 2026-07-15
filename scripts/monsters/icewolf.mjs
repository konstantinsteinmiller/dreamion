/**
 * ICE WOLF — a lean frost-furred wolf: pale blue-white pelt, ice-blue glowing
 * eyes, a ridge of frost crystals along the spine, rime on the muzzle and paws.
 * Faces left. (Exemplar monster — mirror its structure for new monsters.)
 */
import { Img, hex, shade, mix, mulberry32 } from '../lib/spritegen.mjs'

const FUR = hex('#c2d6e8')      // pale frost-grey fur
const FUR_D = hex('#8aa2ba')    // shadowed fur
const FUR_DD = hex('#647d96')   // deep shadow / underbelly
const FUR_L = hex('#eef6ff')    // snow highlight
const ICE = hex('#7fd4ff')      // ice crystal / eye glow
const ICE_D = hex('#3f9fd8')
const RIME = hex('#ffffff')
const OUT = [26, 40, 56, 255]   // cold blue-black outline

const draw = (walk, back) => (S) => {
  const W = 42 * S, H = 27 * S
  const img = new Img(W, H)
  const rnd = mulberry32(walk ? 5202 : back ? 5203 : 5201)
  const P = (x, y) => [x * S, y * S]

  // ── body: elongated, athletic torso ──
  img.ellipse(...P(22, 13), 13 * S, 5.5 * S, FUR)
  img.ellipse(...P(22, 16), 11 * S, 3 * S, FUR_DD) // shadowed belly
  img.ellipse(...P(22, 9), 12 * S, 2.4 * S, FUR_L) // snow-lit back
  img.speckle(rnd, FUR_D, 0.14, 10 * S, 8 * S, 34 * S, 17 * S)
  img.speckle(rnd, FUR_L, 0.06, 11 * S, 8 * S, 33 * S, 12 * S)

  // ── ridge of frost crystals along the spine ──
  for (let i = 0; i < 5; i++) {
    const sx = (14 + i * 4)
    img.tri(...P(sx, 8), ...P(sx + 1.6, 4.5 - (i % 2) * 0.6), ...P(sx + 3, 8), i % 2 ? ICE : mix(ICE, RIME, 0.5))
    img.set(...P(sx + 1.5, 5.5), RIME)
  }

  if (!back) {
    // ── head (front-left), lean and angular ──
    img.ellipse(...P(9, 12), 4.6 * S, 3.6 * S, FUR)
    img.ellipse(...P(9, 13.4), 4 * S, 2 * S, FUR_D)
    img.rect(2 * S, 11 * S, 4 * S, 3 * S, FUR) // snout
    img.rect(1 * S, 12 * S, 2 * S, 2 * S, FUR_L) // frosted nose
    img.set(...P(2, 12), ICE_D)
    // ears — tall, alert
    img.tri(...P(7, 8), ...P(8.4, 3.5), ...P(10, 8), FUR)
    img.tri(...P(10, 8), ...P(11.4, 4), ...P(12.8, 8), FUR_D)
    img.set(...P(8.4, 5.5), ICE) ; img.set(...P(11.4, 6), ICE)
    // glowing ice eye
    img.rect(6 * S, 10 * S, 2 * S, 1.6 * S, ICE)
    img.set(...P(6, 10), RIME)
    if (S >= 2) { img.set(...P(7, 10), ICE_D); img.set(...P(3, 12), RIME) /* fang glint */ }
  } else {
    // back view: fuller nape, no face
    img.ellipse(...P(9, 11), 4.4 * S, 3.4 * S, FUR_D)
    img.ellipse(...P(9, 9), 4 * S, 2 * S, FUR)
  }

  // ── bushy frost tail (rear, high x) ──
  for (let i = 0; i < 7 * S; i++) {
    const tx = 34 * S + i * 0.7, ty = 11 * S - i * 0.55
    img.set(tx, ty, i % 3 === 0 ? FUR_L : FUR)
    img.set(tx, ty + S, FUR_D)
  }
  img.tri(...P(38.5, 7.5), ...P(40, 5), ...P(40, 8.5), FUR_L) // frost tip

  // ── legs: front pair + back pair; walk swings the outer legs ──
  const legY = 17 * S, legH = 10 * S, sh = walk ? 1.4 * S : 0
  const leg = (x, c) => { img.rect(x, legY, 2 * S, legH, c); img.rect(x, legY + legH - 2 * S, 2 * S, 2 * S, FUR_L) /* rimed paw */ }
  leg(11 * S - sh, FUR_D)      // front-left
  leg(15 * S + sh, FUR)        // front-right
  leg(26 * S + sh, FUR_D)      // back-left
  leg(30 * S - sh, FUR)        // back-right

  img.outline(OUT)
  return img
}

export const sprites = [
  { name: 'monster-icewolf', draw: draw(false, false) },
  { name: 'monster-icewolf-walk', draw: draw(true, false) },
  { name: 'monster-icewolf-back', draw: draw(false, true) }
]
