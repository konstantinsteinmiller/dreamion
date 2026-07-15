/**
 * SWAMP GOLEM — a hulking bog golem: a massive lumbering body of packed mud,
 * moss, tangled roots and dripping water, with grey stones embedded in its hide,
 * glowing sickly-green eyes, big heavy fists and a maw of muck. Boss-scale,
 * bipedal, hunched forward. Faces LEFT (head/maw low-front). The walk frame
 * swings the heavy arms; the back frame is a mound of moss + roots, no face.
 */
import { Img, hex, shade, mix, mulberry32 } from '../lib/spritegen.mjs'

const MUD = hex('#463824')       // packed mud brown
const MUD_D = hex('#2e2416')     // shadowed mud
const MUD_DD = shade(hex('#2e2416'), 0.62) // deep void / crevice
const MUD_L = hex('#66533a')     // lit mud / dried crust
const MOSS = hex('#4a6a2e')      // moss green
const MOSS_D = hex('#31481f')    // moss shadow
const MOSS_L = hex('#72963f')    // lit moss
const ROOT = hex('#5a4a30')      // tangled root / vine
const ROOT_L = hex('#8f7852')    // pale root highlight
const STONE = hex('#6b6b64')     // embedded grey stone
const STONE_L = hex('#9c9c92')
const STONE_D = hex('#43433e')
const EYE = hex('#8aff5a')       // glowing sickly-green eye
const EYE_C = hex('#eaffd6')     // hot eye core
const WATER = hex('#7fa88a')     // dripping bog water sheen
const VOID = hex('#100d07')      // maw of muck
const OUT = [12, 15, 8, 255]     // dark green-black outline

// A short embedded grey stone with a lit facet and a shadow side.
const stone = (img, S, x, y, r) => {
  img.ellipse(x * S, y * S, r * S, r * 0.82 * S, STONE)
  img.ellipse((x - r * 0.3) * S, (y - r * 0.3) * S, r * 0.5 * S, r * 0.4 * S, STONE_L)
  img.ellipse((x + r * 0.3) * S, (y + r * 0.4) * S, r * 0.5 * S, r * 0.35 * S, STONE_D)
}

// A dangling dripping vine/root with a water droplet at the tip.
const drip = (img, S, x, y, len) => {
  img.line(x * S, y * S, x * S, (y + len) * S, ROOT, Math.max(1, Math.round(S)))
  img.set(x * S, (y + len) * S, WATER)
  if (S >= 2) img.set(x * S, (y + len + 1) * S, mix(WATER, [255, 255, 255, 255], 0.4))
}

const draw = (walk, back) => (S) => {
  const W = 56 * S, H = 46 * S
  const img = new Img(W, H)
  const rnd = mulberry32(walk ? 8812 : back ? 8813 : 8811)
  const P = (x, y) => [x * S, y * S]

  // ── heavy stumpy legs (behind the body), planted on the bottom edge ──
  const legY = 30 * S, legH = 16 * S, sh = walk ? 1.8 * S : 0
  const leg = (x, c) => {
    img.rect(x, legY, 9 * S, legH, c)
    img.rect(x, legY, 2 * S, legH - 2 * S, shade(c, 1.2))       // lit front edge
    img.rect(x + 6.5 * S, legY, 2.5 * S, legH, shade(c, 0.72))  // inner shadow
    img.rect(x - 0.5 * S, legY + legH - 3 * S, 10 * S, 3 * S, MUD_D) // broad muddy foot
    img.ellipse((x + 4.5) * S, (legY + 1) * S, 3.5 * S, 2 * S, MOSS) // moss cap on the knee
  }
  leg(30 * S + sh, MUD_D)   // far leg
  leg(16 * S - sh, MUD)     // near leg

  // ── massive boulder torso ──
  img.ellipse(...P(30, 25), 16 * S, 13 * S, MUD)
  img.ellipse(...P(20, 17), 9 * S, 8 * S, MUD)              // hunched shoulder
  img.ellipse(...P(31, 31), 13 * S, 5 * S, MUD_D)           // shadowed underbelly
  img.ellipse(...P(28, 14), 13 * S, 3.4 * S, MUD_L)         // sun-baked lit crust
  img.ellipse(...P(19, 11), 7 * S, 2.6 * S, MUD_L)          // lit shoulder crust
  img.speckle(rnd, MUD_D, 0.12, 10 * S, 13 * S, 48 * S, 36 * S) // packed-mud grain
  img.speckle(rnd, MUD_L, 0.06, 12 * S, 12 * S, 46 * S, 22 * S)

  // ── mossy overgrowth across the shoulders + back ──
  img.ellipse(...P(24, 12), 12 * S, 3.4 * S, MOSS)
  img.ellipse(...P(34, 15), 9 * S, 3 * S, MOSS_D)
  img.speckle(rnd, MOSS, 0.16, 12 * S, 9 * S, 46 * S, 20 * S)
  img.speckle(rnd, MOSS_L, 0.09, 13 * S, 9 * S, 44 * S, 17 * S)
  img.speckle(rnd, MOSS_D, 0.08, 12 * S, 12 * S, 46 * S, 24 * S)
  // spiky moss tufts along the back ridge
  for (let i = 0; i < 8; i++) {
    const bx = 15 + i * 3.6
    if (rnd() < 0.8) img.tri(...P(bx, 10.5), ...P(bx + 0.7, 7.4), ...P(bx + 1.4, 10.5), i % 2 ? MOSS : MOSS_L)
  }

  // ── embedded grey stones in the hide ──
  stone(img, S, 34, 26, 3)
  stone(img, S, 26, 30, 2.4)
  stone(img, S, 40, 22, 2)
  if (!back) stone(img, S, 22, 24, 1.8)

  // ── tangled roots / vines snaking down the body, dripping ──
  const vine = [[16, 20], [20, 26], [24, 30], [22, 36], [26, 40]]
  for (let i = 0; i < vine.length - 1; i++) {
    img.line(...P(...vine[i]), ...P(...vine[i + 1]), ROOT, Math.max(1, Math.round(1.6 * S)))
    img.line(...P(vine[i][0], vine[i][1] - 0.5), ...P(vine[i + 1][0], vine[i + 1][1] - 0.5), ROOT_L, 1)
  }
  drip(img, S, 42, 33, 4)
  drip(img, S, 12, 28, 3)
  drip(img, S, 48, 26, 3.5)

  // ── far heavy arm (behind, to the rear-right) ──
  const armSw = walk ? 2.2 * S : 0
  img.line(...P(38, 18), 44 * S, 30 * S + armSw, MUD_D, Math.max(3, Math.round(5 * S)))
  img.ellipse(44 * S, 32 * S + armSw, 5 * S, 4.4 * S, MUD_D)      // far fist
  img.ellipse(43 * S, 30 * S + armSw, 3 * S, 2 * S, shade(MUD_D, 1.25))

  if (!back) {
    // ── head sunk into the shoulders (front-left) ──
    img.ellipse(...P(15.5, 14), 6.5 * S, 5.6 * S, MUD)
    img.ellipse(...P(14.5, 16.5), 5.4 * S, 2.8 * S, MUD_D)  // heavy jaw shadow
    img.ellipse(...P(16, 11), 5 * S, 2.2 * S, MUD_L)        // lit brow crust
    img.ellipse(...P(15, 9.4), 5 * S, 2 * S, MOSS)          // moss over the crown
    img.speckle(rnd, MOSS_L, 0.12, 11 * S, 8 * S, 20 * S, 11 * S)

    // maw of muck (dark ragged gash with drips)
    img.tri(...P(9, 16), ...P(19, 15), ...P(19, 17.6), VOID)
    img.line(...P(9.5, 16), ...P(18.5, 16.2), MUD_DD, Math.max(1, Math.round(S)))
    if (S >= 2) { img.set(...P(11, 17), WATER); img.set(...P(14, 17.4), WATER) } // muck drool

    // glowing sickly-green eyes, deep-set
    img.ellipse(...P(13.5, 12), 1.7 * S, 1.5 * S, EYE)
    img.set(...P(13.5, 12), EYE_C)
    img.ellipse(...P(17.5, 11.6), 1.4 * S, 1.3 * S, EYE)
    img.set(...P(17.5, 11.6), EYE_C)
    img.rect(11.5 * S, 9.6 * S, 7 * S, 1 * S, MUD_DD)       // heavy brow ridge
    if (S >= 2) { // green glow bleed around the sockets
      img.set(...P(12, 12), shade(EYE, 0.7)); img.set(...P(15, 12), shade(EYE, 0.7))
      img.set(...P(19, 11.6), shade(EYE, 0.7))
    }

    // ── near heavy arm reaching down-forward with a big fist ──
    img.line(...P(21, 18), 10 * S - armSw, 32 * S, MUD, Math.max(3, Math.round(6 * S)))
    img.ellipse(9 * S - armSw, 35 * S, 6 * S, 5.2 * S, MUD)   // big fist
    img.ellipse(7.5 * S - armSw, 33 * S, 3.4 * S, 2.4 * S, MUD_L) // lit knuckle crust
    img.ellipse(9 * S - armSw, 37.5 * S, 4.5 * S, 2 * S, MUD_D)   // underside shadow
    img.speckle(rnd, MOSS, 0.14, (5 - armSw / S) * S, 31 * S, (13 - armSw / S) * S, 39 * S) // moss on the fist
    stone(img, S, 10 - armSw / S, 35, 1.6)
    // knuckle stubs
    if (S >= 2) for (let k = 0; k < 3; k++) img.set((6 + k * 1.6) * S - armSw, 32.4 * S, MUD_DD)
  } else {
    // ── back view: mound of moss, roots and stones, spine of roots, no face ──
    img.ellipse(...P(17, 13.5), 6.5 * S, 6 * S, MUD_D)
    img.ellipse(...P(17, 10.5), 6 * S, 3 * S, MOSS)
    img.ellipse(...P(17, 9), 5 * S, 2 * S, MOSS_L)
    img.speckle(rnd, MOSS, 0.2, 10 * S, 8 * S, 46 * S, 22 * S)
    img.speckle(rnd, MOSS_L, 0.1, 11 * S, 8 * S, 44 * S, 18 * S)
    img.speckle(rnd, MUD_DD, 0.08, 12 * S, 12 * S, 46 * S, 30 * S)
    // knotted root spine down the back
    const spine = [[18, 11], [24, 18], [28, 26], [26, 34]]
    for (let i = 0; i < spine.length - 1; i++) {
      img.line(...P(...spine[i]), ...P(...spine[i + 1]), ROOT, Math.max(2, Math.round(2.4 * S)))
      img.line(...P(spine[i][0], spine[i][1] - 0.6), ...P(spine[i + 1][0], spine[i + 1][1] - 0.6), ROOT_L, 1)
    }
    stone(img, S, 32, 22, 2.6)
    stone(img, S, 22, 28, 2)
    // near arm from behind
    img.line(...P(23, 18), 12 * S, 32 * S, MUD_D, Math.max(3, Math.round(6 * S)))
    img.ellipse(11 * S, 35 * S, 6 * S, 5.2 * S, MUD_D)
    drip(img, S, 30, 30, 4)
  }

  img.outline(OUT)
  return img
}

export const sprites = [
  { name: 'monster-swampgolem', draw: draw(false, false) },
  { name: 'monster-swampgolem-walk', draw: draw(true, false) },
  { name: 'monster-swampgolem-back', draw: draw(false, true) }
]
