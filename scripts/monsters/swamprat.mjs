/**
 * SWAMP RAT — a large mangy swamp rat: wet matted brown-green fur, a darker
 * underbelly, pink hairless ears, a pointed snout with a wet pink nose, small
 * yellow teeth, beady red-black eyes and a long naked tail curling behind.
 * Wet sheen highlights plus a few clinging algae/mud flecks. Faces left.
 * Small-medium quadruped, low to the ground (footprint of the mole-rat).
 */
import { Img, hex, shade, mix, mulberry32 } from '../lib/spritegen.mjs'

const FUR = hex('#5c5636')      // matted brown-green fur
const FUR_D = hex('#3c3a22')    // shadow / underbelly
const FUR_DD = shade(hex('#3c3a22'), 0.72) // deep crease
const FUR_L = hex('#7e7846')    // lit back
const SHEEN = hex('#aeb088')    // wet greenish sheen highlight
const PINK = hex('#d59a92')     // hairless ears / feet
const PINK_D = hex('#a4665f')   // shadowed bare skin
const NOSE = hex('#cf6a72')     // wet pink nose
const TAIL = hex('#c08a84')     // naked scaly tail
const TAIL_D = hex('#8a5a56')
const TEETH = hex('#e0d488')    // small yellow teeth
const EYE = hex('#8a1a18')      // beady red
const EYE_C = hex('#160808')    // black core
const ALGAE = hex('#4c7a38')    // clinging algae fleck
const MUD = hex('#40301e')      // mud fleck
const OUT = [22, 20, 12, 255]   // dark outline

const draw = (walk, back) => (S) => {
  const W = 38 * S, H = 26 * S
  const img = new Img(W, H)
  const rnd = mulberry32(walk ? 5312 : back ? 5313 : 5311)
  const P = (x, y) => [x * S, y * S]

  // ── long naked tail curling behind (rear, high x) — drawn first ──
  const tail = [[30, 12.5], [33, 11], [35.5, 12], [36.5, 14.8], [34.8, 16.8], [32.2, 16.6]]
  for (let i = 0; i < tail.length - 1; i++) {
    const [x0, y0] = tail[i], [x1, y1] = tail[i + 1]
    const th = 2.4 - i * 0.32
    img.line(...P(x0, y0), ...P(x1, y1), TAIL_D, Math.max(1, Math.round(th * S)))
    img.line(...P(x0, y0 - th * 0.3), ...P(x1, y1 - th * 0.3), TAIL, 1) // lit ridge
  }
  // faint ringed scale banding on the tail
  if (S >= 2) for (let i = 0; i < 5; i++) img.set(...P(31 + i * 1.1, 11.6 + i * 0.3), TAIL_D)

  // ── stubby legs (behind the body) with little pink feet ──
  const legY = 18 * S, legH = 6.5 * S, sh = walk ? 1.4 * S : 0
  const leg = (x, c) => {
    img.rect(x, legY, 2.8 * S, legH, c)
    img.rect(x, legY, 0.9 * S, legH - 1 * S, shade(c, 1.18)) // lit front edge
    img.rect(x - 0.4 * S, legY + legH - 1.6 * S, 3.6 * S, 1.6 * S, PINK_D) // foot
    if (S >= 2) for (let k = 0; k < 3; k++) img.set((x - 0.2 + k * 1.3) * S, legY + legH - 1, PINK)
  }
  leg(24 * S + sh, FUR_D)   // back-far
  leg(28 * S - sh, FUR)     // back-near
  leg(8 * S - sh, FUR_D)    // front-far
  leg(12.5 * S + sh, FUR)   // front-near

  // ── fat, low, hunched torso ──
  img.ellipse(...P(21, 14), 12 * S, 6.4 * S, FUR)
  img.ellipse(...P(22, 17), 10 * S, 3.2 * S, FUR_D)     // slung belly shadow
  img.ellipse(...P(24, 18.4), 8 * S, 1.8 * S, FUR_DD)   // deep belly
  img.ellipse(...P(20, 9.5), 10 * S, 2.6 * S, FUR_L)    // lit back
  img.speckle(rnd, FUR_D, 0.11, 9 * S, 9 * S, 34 * S, 20 * S)  // matted mottling
  img.speckle(rnd, FUR_DD, 0.06, 12 * S, 14 * S, 32 * S, 21 * S)
  img.speckle(rnd, SHEEN, 0.05, 12 * S, 8 * S, 32 * S, 12 * S) // wet sheen on the back
  // clinging algae + mud flecks on the flank
  img.speckle(rnd, ALGAE, 0.028, 13 * S, 11 * S, 33 * S, 19 * S)
  img.speckle(rnd, MUD, 0.035, 11 * S, 14 * S, 33 * S, 20 * S)
  // a couple of matted fur clumps (dark spiky tufts along the spine)
  for (let i = 0; i < 6; i++) {
    const bx = 13 + i * 3.4
    if (rnd() < 0.7) img.tri(...P(bx, 8.6), ...P(bx + 0.6, 6.6), ...P(bx + 1.2, 8.6), FUR_D)
  }

  if (!back) {
    // ── head merging into the shoulders (front-left) ──
    img.ellipse(...P(9.5, 14.4), 5.4 * S, 4.8 * S, FUR)
    img.ellipse(...P(8.5, 16.6), 4.4 * S, 2.3 * S, FUR_D) // jowl shadow
    img.ellipse(...P(9.4, 11.8), 4 * S, 1.9 * S, FUR_L)   // brow highlight

    // pointed snout jutting forward-left
    img.tri(...P(0.8, 15.2), ...P(6, 12.6), ...P(6, 17.4), FUR)
    img.tri(...P(2.4, 15.4), ...P(6, 13.4), ...P(6, 16.6), FUR_L) // lit upper snout
    img.ellipse(...P(1.6, 15.2), 1.4 * S, 1.2 * S, NOSE)  // wet pink nose
    img.set(...P(1, 14.8), mix(NOSE, [255, 255, 255, 255], 0.5)) // nose wet glint

    // pink hairless ears (big, rounded)
    img.ellipse(...P(7, 10.4), 2.3 * S, 2.5 * S, PINK)
    img.ellipse(...P(7.2, 10.8), 1.4 * S, 1.7 * S, PINK_D)
    img.ellipse(...P(11.6, 9.8), 2.3 * S, 2.5 * S, PINK)
    img.ellipse(...P(11.8, 10.2), 1.4 * S, 1.7 * S, PINK_D)

    // small yellow teeth under the snout
    img.rect(3.2 * S, 16.4 * S, 1 * S, 1.7 * S, TEETH)
    img.rect(4.4 * S, 16.4 * S, 1 * S, 1.7 * S, TEETH)
    img.set(...P(3.2, 16.4), shade(TEETH, 0.8))

    // beady red-black eye
    img.ellipse(...P(8.2, 12.6), 1.4 * S, 1.3 * S, EYE)
    img.set(...P(8.2, 12.6), EYE_C)
    if (S >= 2) {
      img.set(...P(7.7, 12.1), [255, 210, 200, 255]) // catch-light
      img.set(...P(2, 12.6), SHEEN)                  // wet snout rim
    }
  } else {
    // ── back view: fuller rounded rump, spine, ears from behind, no face ──
    img.ellipse(...P(11, 13.6), 5.2 * S, 5.2 * S, FUR)
    img.ellipse(...P(11, 11), 4.4 * S, 2.3 * S, FUR_L)
    img.line(...P(6, 11.4), ...P(30, 11), FUR_L, 1)      // spine highlight
    img.ellipse(...P(8.4, 9.4), 2 * S, 2.2 * S, PINK_D)  // ear backs
    img.ellipse(...P(13.4, 9.2), 2 * S, 2.2 * S, PINK_D)
    img.speckle(rnd, FUR_D, 0.1, 7 * S, 10 * S, 30 * S, 18 * S)
    img.speckle(rnd, SHEEN, 0.05, 8 * S, 9 * S, 30 * S, 13 * S)
    img.speckle(rnd, ALGAE, 0.03, 8 * S, 11 * S, 30 * S, 18 * S)
  }

  img.outline(OUT)
  return img
}

export const sprites = [
  { name: 'monster-swamprat', draw: draw(false, false) },
  { name: 'monster-swamprat-walk', draw: draw(true, false) },
  { name: 'monster-swamprat-back', draw: draw(false, true) }
]
