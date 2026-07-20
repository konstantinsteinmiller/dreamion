/**
 * MYCONITE KNIGHT — an armored, humanoid fungal warrior: the toughest regular
 * fodder on floor 11. Upright orc-like posture (two legs, two arms), but its
 * "armor" is actually grown woody fungal chitin-plate carapace, with small
 * mushroom-cap growths at the shoulders and a helm-crest instead of real
 * armor. Carries a heavy root-club. Dark earthy browns/maroons with
 * bioluminescent teal-glow accents at the joints. UPRIGHT + FRONT-FACING like
 * the orc sprite. Faces LEFT. The back frame shows the carapace back-plates
 * and cap-crest from behind, no face.
 */
import { Img, hex, shade, mix, mulberry32 } from '../lib/spritegen.mjs'

const HIDE = hex('#5a3c34')        // dark earthy-brown fungal flesh
const HIDE_D = hex('#3a2620')      // shadowed flesh
const HIDE_DD = shade(hex('#3a2620'), 0.7)
const HIDE_L = hex('#7a5648')      // lit flesh
const CHITIN = hex('#6b3f42')      // maroon woody chitin-plate
const CHITIN_D = hex('#432628')
const CHITIN_L = hex('#8f5a5c')
const CAP = hex('#c9a8d8')         // small mushroom-cap growths (helm-crest, shoulders)
const CAP_D = hex('#8f6ea0')
const GLOW = hex('#5affd0')        // teal bio-glow at the joints
const GLOW_D = hex('#2f8f74')
const ROOT = hex('#4e4230')        // root-club wood
const ROOT_L = hex('#7a6a4a')
const ROOT_D = hex('#2e2618')
const EYE = hex('#9a4aff')         // dim violet eye-glow, deep-set
const EYE_C = hex('#d7b0ff')
const OUT = [16, 10, 10, 255]      // dark maroon-black outline

const draw = (walk, back) => (S) => {
  const W = 38 * S, H = 46 * S
  const img = new Img(W, H)
  const rnd = mulberry32(walk ? 7712 : back ? 7713 : 7711)
  const R = (x, y, w, h, c) => img.rect(x * S, y * S, w * S, h * S, c)
  const P = (x, y, c) => img.rect(x * S, y * S, S, S, c)

  // ═══ LEGS — sturdy, planted; carapace greaves ═══
  const sw = walk ? 2 : 0
  R(11 - sw, 32, 7, 9, HIDE_D)
  R(11 - sw, 32, 2, 9, HIDE_DD)
  R(12 - sw, 39, 7, 4, CHITIN)              // greave
  R(12 - sw, 39, 7, 1, CHITIN_L)
  R(10 - sw, 42, 9, 4, HIDE_DD)              // broad root-foot
  R(19 + sw, 32, 7, 9, HIDE)
  R(24 + sw, 32, 2, 9, HIDE_D)
  R(17 + sw, 39, 7, 4, CHITIN)
  R(17 + sw, 39, 7, 1, CHITIN_L)
  R(17 + sw, 42, 9, 4, HIDE_DD)
  // teal glow at the knee joints
  P(14 - sw, 38, GLOW); P(21 + sw, 38, GLOW)

  // ═══ ROOT-FIBER KILT / waist wrap ═══
  R(10, 28, 16, 6, HIDE_D)
  R(10, 28, 16, 1, HIDE_L)
  for (let i = 0; i < 5; i++) {
    const x = 11 + i * 3
    R(x, 29, 2, 5 + (i % 2), shade(HIDE_D, i % 2 ? 0.8 : 1.05))
  }

  // ═══ TORSO — grown chitin-plate carapace over a fungal-flesh body ═══
  img.ellipse(18 * S, 22 * S, 11 * S, 8 * S, HIDE)
  img.ellipse(18 * S, 18 * S, 11 * S, 4 * S, HIDE_L)
  img.ellipse(18 * S, 27 * S, 8 * S, 4 * S, HIDE_D)
  img.speckle(rnd, HIDE_D, 0.08, 8 * S, 15 * S, 28 * S, 29 * S)
  // breastplate/backplate of woody chitin
  R(11, 15, 14, 6, CHITIN)
  R(11, 15, 14, 1, CHITIN_L)
  R(11, 20, 14, 1, CHITIN_D)
  if (!back) {
    img.ellipse(18 * S, 17 * S, 6 * S, 2 * S, CHITIN_L)
    for (const [rx, ry] of [[12, 16], [24, 16], [12, 19], [24, 19], [18, 15]]) P(rx, ry, GLOW)
    // segmented plate lines
    R(17, 15, 2, 6, CHITIN_D)
  } else {
    img.ellipse(18 * S, 17 * S, 5 * S, 1.6 * S, mix(CHITIN, CHITIN_L, 0.4))
    for (let i = 0; i < 10; i++) { P(12 + i, 15.5 + i * 0.4, HIDE_D); P(24 - i, 15.5 + i * 0.4, HIDE_L) }
    R(17, 15, 2, 6, HIDE_DD) // spine groove under the back-plate
    for (const [rx, ry] of [[12, 16], [24, 16], [18, 19]]) P(rx, ry, GLOW)
  }

  // ═══ ARMS — one hangs, one grips the root-club ═══
  const asw = walk ? 1.5 : 0
  R(3 + asw, 15, 6, 9, HIDE)
  R(3 + asw, 15, 2, 9, HIDE_D)
  img.ellipse((6 + asw) * S, 18 * S, 3 * S, 3.5 * S, HIDE_L)
  R(3 + asw, 23, 6, 7, HIDE_D)
  img.ellipse((6 + asw) * S, 31 * S, 4 * S, 3 * S, HIDE)
  P((5 + asw), 25, GLOW) // elbow joint glow
  if (S >= 2) for (let i = 0; i < 3; i++) img.set((4 + asw + i * 1.6) * S, 31 * S, HIDE_DD)

  R(27 - asw, 15, 6, 8, HIDE)
  R(31 - asw, 15, 2, 8, HIDE_D)
  img.ellipse((30 - asw) * S, 18 * S, 3 * S, 3.5 * S, HIDE_L)
  R(27 - asw, 22, 6, 6, HIDE)
  P(29 - asw, 24, GLOW)

  // ═══ HEAVY ROOT-CLUB — haft down the right side, gnarled knot at the top ═══
  R(29, 4, 2, 28, ROOT)
  R(29, 4, 1, 28, ROOT_L)
  img.ellipse(30 * S, 5 * S, 5 * S, 6 * S, ROOT)          // gnarled club head
  img.ellipse(28.5 * S, 3.5 * S, 2.5 * S, 3 * S, ROOT_L)
  img.speckle(rnd, ROOT_D, 0.2, 25 * S, 1 * S, 35 * S, 11 * S)
  R(28, 3, 3, 3, ROOT_D)
  // right fist clenched over the haft
  img.ellipse((30 - asw) * S, 27 * S, 3.5 * S, 3 * S, HIDE_L)
  R(28 - asw, 26, 5, 3, HIDE)

  // ═══ MUSHROOM-CAP GROWTHS at the shoulders ═══
  const capGrowth = (cx, cy, r) => {
    img.ellipse(cx * S, cy * S, r * S, r * 0.65 * S, CAP)
    img.ellipse(cx * S, (cy - r * 0.2) * S, r * 0.55 * S, r * 0.3 * S, mix(CAP, [255, 255, 255, 255], 0.2))
    img.ellipse(cx * S, (cy + r * 0.35) * S, r * 0.7 * S, r * 0.2 * S, CAP_D)
  }
  capGrowth(6, 14.5, 3.4)
  capGrowth(30, 14.5, 3.4)

  // ═══ NECK ═══
  R(15, 11, 6, 4, HIDE)
  R(15, 11, 6, 1, HIDE_L)

  // ═══ HEAD ═══
  img.ellipse(18 * S, 7 * S, 6 * S, 5.5 * S, HIDE)
  img.ellipse(18 * S, 10 * S, 6 * S, 3.5 * S, HIDE)
  if (!back) {
    img.ellipse(18 * S, 5 * S, 5 * S, 2.5 * S, HIDE_L)
    R(14, 11, 8, 1, HIDE_D)
    // dim deep-set violet eye-glow (no true eyes — this is a fungal creature)
    R(14, 6, 2, 2, EYE); R(20, 6, 2, 2, EYE)
    P(15, 6, EYE_C); P(21, 6, EYE_C)
    R(13, 5, 10, 1, HIDE_D) // heavy brow shadow
    // ragged fungal maw-slit
    R(14, 10, 8, 1, hex('#160c0a'))
    if (S >= 2) { img.set(14 * S, 6 * S, EYE); img.set(20 * S, 6 * S, EYE) }
  } else {
    // ── back of the skull: rounded carapace occiput, no face ──
    img.ellipse(18 * S, 5.5 * S, 5 * S, 2.5 * S, HIDE_L)
    img.ellipse(18 * S, 8.5 * S, 5.5 * S, 3 * S, HIDE_D)
    img.speckle(rnd, HIDE_D, 0.1, 13 * S, 4 * S, 23 * S, 10 * S)
    R(13, 10.5, 10, 1, HIDE_DD)
  }

  // ═══ HELM-CREST — a larger mushroom-cap growth atop the head instead of a plume ═══
  capGrowth(18, 1.6, 4.2)
  if (S >= 2) img.set(18 * S, 0, GLOW_D)

  img.outline(OUT)
  return img
}

export const sprites = [
  { name: 'monster-myconiteknight', draw: draw(false, false) },
  { name: 'monster-myconiteknight-walk', draw: draw(true, false) },
  { name: 'monster-myconiteknight-back', draw: draw(false, true) }
]
