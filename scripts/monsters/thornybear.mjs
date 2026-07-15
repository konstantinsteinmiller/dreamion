/**
 * THORNY BEAR — a bramble bear of the deep woods: dark brown pelt bristling with
 * sharp thorns and quills along the back, shoulders and flanks. Amber-red eyes,
 * a thorny brow. Faces left (head/snout low-front, rump high-rear). A stocky,
 * dangerous quadruped — mirror of the icebear build, re-skinned + armoured.
 */
import { Img, hex, shade, mix, mulberry32 } from '../lib/spritegen.mjs'

const FUR = hex('#5a4632')      // dark brown fur
const FUR_D = hex('#42311f')    // shadowed fur
const FUR_DD = hex('#3a2c1e')   // deep shadow / underbelly
const FUR_L = hex('#7a6248')    // dusty highlight
const THORN = hex('#2b2016')    // thorn body (near-black bark)
const THORN_T = hex('#7a3b2a')  // reddish-brown thorn tip
const EYE = hex('#ffb340')      // amber eye
const EYE_C = hex('#e0431f')    // red eye core
const NOSE = hex('#241a12')     // dark nose
const OUT = [26, 18, 12, 255]   // dark brown outline

// A single thorn/quill: dark spike with a reddish tip, tilted by `t`.
const thorn = (img, S, bx, by, len, t, w = 1.5) => {
  img.tri(bx * S - w * S, by * S, (bx + t) * S, (by - len) * S, bx * S + w * S, by * S, THORN)
  img.tri((bx + t * 0.55) * S - 0.9 * S, (by - len * 0.45) * S, (bx + t) * S, (by - len) * S, (bx + t * 0.55) * S + 0.9 * S, (by - len * 0.45) * S, THORN_T)
}

const draw = (walk, back) => (S) => {
  const W = 52 * S, H = 38 * S
  const img = new Img(W, H)
  const rnd = mulberry32(walk ? 8102 : back ? 8103 : 8101)
  const P = (x, y) => [x * S, y * S]

  // ── legs first (behind the body): thick, planted on the bottom edge ──
  const legY = 24 * S, legH = 14 * S, sh = walk ? 1.6 * S : 0
  const leg = (x, c) => {
    img.rect(x, legY, 5 * S, legH, c)
    img.rect(x + 3.5 * S, legY, 1.5 * S, legH, shade(c, 0.8)) // inner shadow
    img.rect(x - 0.5 * S, legY + legH - 3 * S, 6 * S, 3 * S, shade(c, 0.85)) // broad paw
    if (S >= 2) for (let k = 0; k < 3; k++) img.tri((x - 0.3 + k * 2) * S, legY + legH - 1.5 * S, (x + 0.2 + k * 2) * S, legY + legH, (x + 0.7 + k * 2) * S, legY + legH - 1.5 * S, THORN_T) // claws
  }
  leg(35 * S + sh, FUR_D)   // back-far
  leg(41 * S - sh, FUR_DD)  // back-near
  leg(8 * S - sh, FUR_D)    // front-far
  leg(15 * S + sh, FUR_DD)  // front-near

  // ── flank thorns (behind body, jutting out low & rearward) ──
  if (!back) {
    thorn(img, S, 40, 21, 6, 3, 1.6)
    thorn(img, S, 44, 19, 5, 3.5, 1.4)
  }

  // ── torso: big rounded barrel + heavy shoulder hump toward the front ──
  img.ellipse(...P(29, 16), 17 * S, 9.5 * S, FUR)
  img.ellipse(...P(18, 12), 9 * S, 7 * S, FUR)              // shoulder hump
  img.ellipse(...P(30, 21), 14 * S, 5 * S, FUR_DD)          // shadowed underbelly
  img.ellipse(...P(27, 9), 15 * S, 3 * S, FUR_L)            // top-lit back
  img.ellipse(...P(17, 7.5), 7 * S, 2.4 * S, FUR_L)         // lit hump crest
  img.speckle(rnd, FUR_D, 0.13, 6 * S, 12 * S, 48 * S, 24 * S)
  img.speckle(rnd, FUR_DD, 0.08, 8 * S, 18 * S, 46 * S, 24 * S)
  img.speckle(rnd, FUR_L, 0.06, 8 * S, 7 * S, 44 * S, 13 * S)

  // ── stubby tail (rear, high x) ──
  img.ellipse(...P(47, 17), 3 * S, 3 * S, FUR)
  img.ellipse(...P(48, 18), 2 * S, 2 * S, FUR_DD)

  // ── ridge of thorns along the spine + shoulder hump (drawn over the back) ──
  const spine = [
    [14, 9.5, 7, 2.2], [17, 7, 8, 1.4], [20, 8, 7, 1.0],
    [23.5, 9, 6.5, 0.6], [27, 9.5, 6, 0.2], [30.5, 10, 5.5, -0.4],
    [34, 10.5, 5, -0.8], [37.5, 11.5, 4.5, -1.2], [41, 13, 4, -1.6]
  ]
  for (const [bx, by, len, t] of spine) thorn(img, S, bx, by, len, t, 1.6)
  // shoulder-cluster thorns, jutting up-forward
  thorn(img, S, 12, 12, 5, -1.6, 1.4)
  thorn(img, S, 15, 13.5, 4.5, -1.2, 1.3)

  if (!back) {
    // ── head carried LOW at the front-left, with a long snout ──
    img.ellipse(...P(10, 21), 6.5 * S, 5.5 * S, FUR)
    img.ellipse(...P(9, 23.5), 5.5 * S, 3 * S, FUR_D)        // lower-jaw shadow
    img.rect(1 * S, 19 * S, 6 * S, 5 * S, FUR)               // snout
    img.rect(1 * S, 18 * S, 6 * S, 1.5 * S, FUR_L)           // muzzle top light
    img.ellipse(...P(1.5, 20.5), 2 * S, 1.6 * S, NOSE)       // nose
    // small ears + thorny brow
    img.ellipse(...P(7, 14.5), 2.2 * S, 2 * S, FUR)
    img.ellipse(...P(13, 14), 2.2 * S, 2 * S, FUR_D)
    thorn(img, S, 8, 16.5, 3.5, -1.4, 1.1) // brow spike
    thorn(img, S, 12, 16, 3, -0.8, 1.0)
    // amber-red eye
    img.rect(6 * S, 18 * S, 2 * S, 1.6 * S, EYE)
    img.set(...P(6, 18.5), EYE_C)
    if (S >= 2) { img.set(...P(7, 18), FUR_L); img.set(...P(2, 22), FUR_L) /* fang glint */ }
  } else {
    // back view: fuller thorn-crested nape, no face
    img.ellipse(...P(11, 16), 6.5 * S, 6 * S, FUR_D)
    img.ellipse(...P(11, 13), 6 * S, 3 * S, FUR)
    thorn(img, S, 8, 14, 4, -1.4, 1.2)
    thorn(img, S, 11, 12.5, 4.5, 0, 1.3)
    thorn(img, S, 14, 14, 4, 1.4, 1.2)
  }

  img.outline(OUT)
  return img
}

export const sprites = [
  { name: 'monster-thornybear', draw: draw(false, false) },
  { name: 'monster-thornybear-walk', draw: draw(true, false) },
  { name: 'monster-thornybear-back', draw: draw(false, true) }
]
