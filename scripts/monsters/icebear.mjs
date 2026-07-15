/**
 * ICE BEAR — a huge polar / glacier bear: pale white-blue pelt, a heavy shoulder
 * hump, frost & rime crusting the back and paws, small ice-blue eyes and a dark
 * nose. Massive and powerful. Faces left (head/snout low-front, rump high-rear).
 * Structure mirrors the icewolf exemplar but bulkier — a stocky quadruped.
 */
import { Img, hex, shade, mix, mulberry32 } from '../lib/spritegen.mjs'

const FUR = hex('#dfeaf7')      // pale white-blue fur
const FUR_D = hex('#a9c6e6')    // shadowed fur
const FUR_DD = hex('#7ba2c8')   // deep shadow / underbelly
const FUR_L = hex('#ffffff')    // snow highlight
const ICE = hex('#8fd8ff')      // ice-blue eye glow
const ICE_D = hex('#4aa6dd')
const RIME = hex('#ffffff')     // frost / rime crust
const NOSE = hex('#2a2730')     // dark nose
const OUT = [40, 62, 88, 255]   // cold blue outline

const draw = (walk, back) => (S) => {
  const W = 52 * S, H = 36 * S
  const img = new Img(W, H)
  const rnd = mulberry32(walk ? 7102 : back ? 7103 : 7101)
  const P = (x, y) => [x * S, y * S]

  // ── legs first (behind the body): thick, planted on the bottom edge ──
  const legY = 22 * S, legH = 14 * S, sh = walk ? 1.6 * S : 0
  const leg = (x, c) => {
    img.rect(x, legY, 5 * S, legH, c)                       // thick limb
    img.rect(x + 3.5 * S, legY, 1.5 * S, legH, shade(c, 0.86)) // inner shadow
    img.rect(x - 0.5 * S, legY + legH - 3 * S, 6 * S, 3 * S, c) // broad paw
    img.rect(x - 0.5 * S, legY + legH - 2 * S, 6 * S, 2 * S, RIME) // rimed paw
    if (S >= 2) for (let k = 0; k < 3; k++) img.rect((x - 0.5 + k * 2) * S, legY + legH - 1, S, S, ICE_D) // claw glints
  }
  leg(35 * S + sh, FUR_D)   // back-far
  leg(41 * S - sh, FUR_DD)  // back-near (deep shade)
  leg(8 * S - sh, FUR_D)    // front-far
  leg(15 * S + sh, FUR_DD)  // front-near

  // ── torso: big rounded barrel + heavy shoulder hump toward the front ──
  img.ellipse(...P(29, 15), 17 * S, 9.5 * S, FUR)
  img.ellipse(...P(18, 11), 9 * S, 7 * S, FUR)              // shoulder hump
  img.ellipse(...P(30, 20), 14 * S, 5 * S, FUR_DD)          // shadowed underbelly
  img.ellipse(...P(27, 7), 15 * S, 3 * S, FUR_L)            // snow-lit back
  img.ellipse(...P(17, 5.5), 7 * S, 2.4 * S, FUR_L)         // lit hump crest
  img.speckle(rnd, FUR_D, 0.10, 6 * S, 11 * S, 48 * S, 22 * S)  // fur texture, lower body only
  img.speckle(rnd, FUR_DD, 0.07, 8 * S, 16 * S, 46 * S, 22 * S) // deeper belly grain
  img.speckle(rnd, FUR_L, 0.06, 8 * S, 5 * S, 44 * S, 11 * S)   // snow sparkle on the lit back

  // ── rime / frost crust along the back and hump ──
  for (let i = 0; i < 8; i++) {
    const sx = 13 + i * 4
    if (rnd() < 0.7) img.set(...P(sx, 5 + (i % 2)), RIME)
    if (S >= 2 && rnd() < 0.5) img.set(...P(sx + 1, 6), ICE)
  }

  // ── stubby tail (rear, high x) ──
  img.ellipse(...P(47, 15), 3 * S, 3 * S, FUR)
  img.ellipse(...P(48, 16), 2 * S, 2 * S, FUR_D)

  if (!back) {
    // ── head carried LOW at the front-left, with a long snout ──
    img.ellipse(...P(10, 20), 6.5 * S, 5.5 * S, FUR)
    img.ellipse(...P(9, 22.5), 5.5 * S, 3 * S, FUR_D)       // lower-jaw shadow
    img.rect(1 * S, 18 * S, 6 * S, 5 * S, FUR)              // snout
    img.rect(1 * S, 17 * S, 6 * S, 1.5 * S, FUR_L)          // frosted muzzle top
    img.ellipse(...P(1.5, 19.5), 2 * S, 1.6 * S, NOSE)      // nose
    img.set(...P(1, 19), FUR_L)                             // nose glint
    // small rounded ears
    img.ellipse(...P(7, 13.5), 2.2 * S, 2 * S, FUR)
    img.ellipse(...P(13, 13), 2.2 * S, 2 * S, FUR_D)
    img.set(...P(7, 13.5), ICE) ; img.set(...P(13, 13), ICE_D)
    // ice-blue eye
    img.rect(6 * S, 17 * S, 2 * S, 1.6 * S, ICE)
    img.set(...P(6, 17), RIME)
    if (S >= 2) { img.set(...P(7, 17.5), ICE_D); img.set(...P(2, 21), FUR_L) /* fang glint */ }
  } else {
    // back view: fuller frosted nape, no face
    img.ellipse(...P(11, 15), 6.5 * S, 6 * S, FUR_D)
    img.ellipse(...P(11, 12), 6 * S, 3 * S, FUR)
    img.ellipse(...P(11, 10), 5 * S, 1.8 * S, FUR_L)
    img.set(...P(8, 11), RIME) ; img.set(...P(14, 11), RIME)
  }

  img.outline(OUT)
  return img
}

export const sprites = [
  { name: 'monster-icebear', draw: draw(false, false) },
  { name: 'monster-icebear-walk', draw: draw(true, false) },
  { name: 'monster-icebear-back', draw: draw(false, true) }
]
