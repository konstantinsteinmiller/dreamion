/**
 * MOUNTAIN WARG — a burly mountain wolf, far heavier than the common wolf:
 * ragged storm-grey fur, a thick shoulder hump with a bristling mane, a scarred
 * flank, heavy paws and a big blunt muzzle with bared fangs. Faces LEFT, feet
 * on the bottom edge. Walk frame swings the legs; back frame is all haunch,
 * mane and tail — no face, no fangs.
 */
import { Img, hex, shade, mix, mulberry32 } from '../lib/spritegen.mjs'

const FUR = hex('#5d5a54')       // storm-grey fur
const FUR_D = hex('#3c3a36')     // shadowed fur
const FUR_DD = shade(hex('#3c3a36'), 0.65)
const FUR_L = hex('#84817a')     // lit guard hairs
const MANE = hex('#2e2c29')      // dark bristling mane
const MANE_L = hex('#4e4b46')
const BELLY = hex('#8f8b80')     // paler underfur
const SCAR = hex('#a08578')      // old scar tissue
const EYE = hex('#e8b23a')       // amber eye
const TEETH = hex('#e8e0c8')
const MOUTH = hex('#1c120c')
const NOSE = hex('#171310')
const OUT = [16, 14, 12, 255]

const draw = (walk, back) => (S) => {
  const W = 42 * S, H = 28 * S
  const img = new Img(W, H)
  const rnd = mulberry32(walk ? 4211 : back ? 4212 : 4210)
  const P = (x, y) => [x * S, y * S]
  const sh = walk ? 2.2 * S : 0

  // ── bushy tail, low and heavy ──
  img.line(...P(33, 12), ...P(39, 8), FUR_D, Math.max(2, Math.round(3.4 * S)))
  img.ellipse(...P(38.5, 7.5), 2.6 * S, 2 * S, FUR_D)
  if (S >= 2) img.line(...P(34, 11), ...P(38.5, 8), FUR_L, 1)

  // ── far-side legs (dark) ──
  const leg = (hx, c, swing, thick) => {
    img.line(hx, 17 * S, hx - 1 * S + swing, 23 * S, c, Math.max(2, Math.round(thick * S)))
    img.line(hx - 1 * S + swing, 23 * S, hx - 1.5 * S + swing, 27 * S, c, Math.max(2, Math.round((thick - 0.8) * S)))
    img.ellipse(hx - 1.5 * S + swing, 27.2 * S, 2.2 * S, 1 * S, shade(c, 0.85)) // heavy paw
  }
  leg(30 * S, FUR_DD, -sh, 3.6)
  leg(13 * S, FUR_DD, sh, 3.4)

  // ── torso: barrel chest + massive shoulder hump ──
  img.ellipse(...P(22, 14), 12 * S, 6.8 * S, FUR)
  img.ellipse(...P(15, 11.5), 8 * S, 6.4 * S, FUR)        // shoulder hump
  if (!back) img.ellipse(...P(20, 18.5), 9 * S, 3 * S, BELLY) // paler underfur
  else img.ellipse(...P(23, 17.5), 9 * S, 3.4 * S, FUR_D)     // shadowed rump
  img.ellipse(...P(16, 7.8), 7 * S, 2.6 * S, FUR_L)       // lit hump crown
  img.speckle(rnd, FUR_D, 0.16, 8 * S, 7 * S, 36 * S, 21 * S)   // ragged coat
  img.speckle(rnd, FUR_L, 0.08, 9 * S, 6.5 * S, 34 * S, 15 * S)

  // ── bristling mane: jagged tufts from crown down the spine ──
  for (let i = 0; i < 9; i++) {
    const bx = 10 + i * 2.9
    const h = 3.4 - i * 0.22
    img.tri(...P(bx, 6.8 + i * 0.5), ...P(bx + 0.9, 6.8 + i * 0.5 - h), ...P(bx + 1.8, 6.8 + i * 0.5), i % 2 ? MANE : MANE_L)
  }
  img.ellipse(...P(14, 9.5), 6.5 * S, 2.6 * S, MANE)      // mane bulk over the shoulders
  img.speckle(rnd, MANE_L, 0.14, 8 * S, 7.5 * S, 21 * S, 12 * S)

  // ── scarred flank (three old claw lines) ──
  if (!back) for (let k = 0; k < 3; k++) {
    img.line(...P(24 + k * 1.4, 11), ...P(26 + k * 1.4, 16), SCAR, Math.max(1, Math.round(S * 0.8)))
  }

  // ── near-side legs (lit) ──
  leg(28 * S, FUR, sh, 3.8)
  leg(11 * S, FUR, -sh, 3.6)

  if (!back) {
    // ── head: big blunt muzzle, bared fangs, flat ears ──
    img.ellipse(...P(8, 9), 5.4 * S, 4.6 * S, FUR)
    img.ellipse(...P(4.5, 11), 4.2 * S, 2.8 * S, FUR)     // heavy muzzle
    img.ellipse(...P(8, 7), 4.2 * S, 2 * S, FUR_L)        // lit brow
    // flattened aggressive ears
    img.tri(...P(10, 5.6), ...P(13, 4), ...P(12.4, 7), MANE)
    img.tri(...P(7.6, 5.2), ...P(9.6, 3.4), ...P(9.8, 6.4), FUR_D)
    // snarling maw
    img.tri(...P(1, 12.2), ...P(8.5, 11.6), ...P(8.5, 13.6), MOUTH)
    for (let k = 0; k < 4; k++) {
      const tx = 2 + k * 1.6
      img.tri(...P(tx, 11.8), ...P(tx + 0.5, 12.9), ...P(tx + 1, 11.8), TEETH)
      img.tri(...P(tx + 0.6, 13.5), ...P(tx + 1.1, 12.5), ...P(tx + 1.6, 13.5), TEETH)
    }
    img.ellipse(...P(1.6, 10.8), 1.1 * S, 0.9 * S, NOSE)  // nose
    // amber eye under a heavy brow
    img.ellipse(...P(8.6, 8.4), 1.4 * S, 1.2 * S, MOUTH)
    img.ellipse(...P(8.6, 8.4), 0.9 * S, 0.7 * S, EYE)
    if (S >= 2) {
      img.set(...P(8.2, 8), [255, 245, 210, 255])          // catch-light
      img.rect(6.6 * S, 6.9 * S, 3.4 * S, 0.8 * S, FUR_DD) // scowling brow
      img.set(...P(3.5, 10.2), FUR_L)                      // muzzle sheen
    }
  } else {
    // ── back view: broad skull-back between the ears, mane centre-parting ──
    img.ellipse(...P(9, 8.5), 5 * S, 4.4 * S, FUR_D)
    img.ellipse(...P(9, 6.8), 4.2 * S, 2 * S, MANE)
    img.tri(...P(11, 5.4), ...P(13.6, 3.8), ...P(12.8, 6.8), MANE)   // ear silhouettes
    img.tri(...P(6.6, 5), ...P(8.4, 3.2), ...P(8.8, 6.2), FUR_DD)
    img.speckle(rnd, FUR_DD, 0.14, 4 * S, 5 * S, 14 * S, 12 * S)
  }

  img.outline(OUT)
  return img
}

export const sprites = [
  { name: 'monster-warg', draw: draw(false, false) },
  { name: 'monster-warg-walk', draw: draw(true, false) },
  { name: 'monster-warg-back', draw: draw(false, true) }
]
