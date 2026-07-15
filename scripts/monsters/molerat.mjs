/**
 * MOLE-RAT — a fat burrowing beast: low, pudgy, wrinkled pinkish-grey hairless
 * skin, a blunt snout with two big buck teeth, tiny beady eyes, huge pale
 * digging claws on stubby legs, and a thin ratty tail. Quadruped, low to the
 * ground. Faces left. Reads as small and squat.
 */
import { Img, hex, shade, mix, mulberry32 } from '../lib/spritegen.mjs'

const SKIN = hex('#b98a7a')      // pinkish-grey hide
const SKIN_D = hex('#8a6254')    // shadow / belly
const SKIN_DD = shade(hex('#8a6254'), 0.78) // deep crease
const SKIN_L = hex('#d8a898')    // sun-lit back
const TEETH = hex('#f0e8d0')     // buck teeth
const CLAW = hex('#e2d4ba')      // pale digging claws
const NOSE = hex('#6e4038')      // wet nose tip
const OUT = [36, 22, 20, 255]    // warm dark outline

const draw = (walk, back) => (S) => {
  const W = 42 * S, H = 24 * S
  const img = new Img(W, H)
  const rnd = mulberry32(walk ? 7112 : back ? 7113 : 7111)
  const P = (x, y) => [x * S, y * S]

  // ── stubby legs (drawn behind the body) with big digging claws ──
  const legY = 17 * S, legH = 6.5 * S, sh = walk ? 1.4 * S : 0
  const claws = (fx, fy, n, len) => {
    for (let k = 0; k < n; k++) {
      const ox = (k - (n - 1) / 2) * 1.7 * S
      // pale sickle claws sweeping forward-down (into the earth)
      img.line(fx + ox, fy - 2 * S, fx + ox - len * 2.4 * S, fy + 1.6 * S, CLAW, Math.max(1, Math.round(S)))
      img.set(fx + ox - len * 2.4 * S, fy + 1.6 * S, shade(CLAW, 0.8))
    }
  }
  const leg = (x, c, big) => {
    img.rect(x, legY, 3 * S, legH, c)
    img.rect(x, legY + legH - 2 * S, 3 * S, 2 * S, shade(c, 0.85)) // foot pad shadow
    claws(x + 1.5 * S, legY + legH, big ? 3 : 2, big ? 1 : 0.5)
  }
  leg(9 * S - sh, SKIN_D, true)    // front-outer (big claws, digs forward)
  leg(14 * S + sh, SKIN, false)    // front-inner
  leg(27 * S + sh, SKIN_D, false)  // back-outer
  leg(32 * S - sh, SKIN, false)    // back-inner

  // ── thin ratty tail (rear, high x) ──
  for (let i = 0; i < 9 * S; i++) {
    const tx = 34 * S + i * 0.8, ty = 13 * S - i * 0.45
    img.set(tx, ty, i % 3 === 0 ? SKIN_L : SKIN)
    img.set(tx, ty + S, SKIN_D)
  }

  // ── fat, low torso ──
  img.ellipse(...P(23, 14), 13 * S, 6.6 * S, SKIN)
  img.ellipse(...P(24, 17.4), 11 * S, 3.4 * S, SKIN_D)  // slung belly shadow
  img.ellipse(...P(22, 9.6), 11 * S, 2.7 * S, SKIN_L)   // lit back
  img.speckle(rnd, SKIN_D, 0.10, 11 * S, 9 * S, 36 * S, 20 * S) // mottled hide
  img.speckle(rnd, SKIN_L, 0.05, 12 * S, 9 * S, 34 * S, 13 * S)
  // soft wrinkled folds down the flank (subtle skin creases)
  for (let i = 0; i < 3; i++) {
    const wx = 16 + i * 6
    img.line(...P(wx, 11.5), ...P(wx + 1.4, 17), SKIN_D, 1)
    img.line(...P(wx + 1.3, 11.4), ...P(wx + 2.7, 16.8), SKIN_L, 1)
  }

  if (!back) {
    // ── head merges into the shoulders (front-left) ──
    img.ellipse(...P(9.5, 15), 5.6 * S, 5 * S, SKIN)
    img.ellipse(...P(8.5, 17.2), 4.6 * S, 2.4 * S, SKIN_D) // jowl shadow
    img.ellipse(...P(9, 12.4), 4.2 * S, 2 * S, SKIN_L)     // brow highlight
    // blunt snout jutting forward
    img.rect(2 * S, 13 * S, 4.5 * S, 4.2 * S, SKIN)
    img.ellipse(...P(3.4, 14), 2.2 * S, 1.8 * S, SKIN_L)
    img.rect(1 * S, 14 * S, 2 * S, 2.2 * S, NOSE)          // nose
    img.set(...P(1, 14), shade(NOSE, 0.7))
    // two big buck teeth under the snout
    img.rect(3 * S, 17 * S, 1.5 * S, 3.4 * S, TEETH)
    img.rect(5 * S, 17 * S, 1.5 * S, 3.4 * S, TEETH)
    img.set(...P(3, 17), shade(TEETH, 0.85))
    img.set(...P(5, 17), shade(TEETH, 0.85))
    // tiny beady eye set in a shallow socket
    img.ellipse(...P(8, 12.6), 1.6 * S, 1.3 * S, SKIN_D)
    img.rect(7.4 * S, 12.2 * S, 1.5 * S, 1.5 * S, OUT)
    if (S >= 2) {
      img.set(...P(7.6, 12.4), [235, 140, 100, 255]) // amber glint
      img.set(...P(2, 12.5), SKIN_L)                 // snout rim light
      img.set(...P(1, 15), [250, 210, 200, 255])     // nostril wet dot
    }
  } else {
    // ── back view: fuller rounded rump, spine, no face ──
    img.ellipse(...P(11, 14), 5.4 * S, 5.4 * S, SKIN)
    img.ellipse(...P(11, 11.5), 4.6 * S, 2.4 * S, SKIN_L)
    img.line(...P(6, 12), ...P(34, 11.5), SKIN_L, 1) // spine highlight
    img.speckle(rnd, SKIN_D, 0.09, 7 * S, 10 * S, 34 * S, 18 * S)
  }

  img.outline(OUT)
  return img
}

export const sprites = [
  { name: 'monster-molerat', draw: draw(false, false) },
  { name: 'monster-molerat-walk', draw: draw(true, false) },
  { name: 'monster-molerat-back', draw: draw(false, true) }
]
