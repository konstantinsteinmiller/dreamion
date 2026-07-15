/**
 * HARPY — a menacing winged bird-woman: a gaunt sickly grey-green humanoid
 * torso, taloned bird legs, clawed hands, wild hair and a screeching open beak.
 * Two large spread wings of layered flight + covert feathers with a pale rim
 * light and a few sickly-green accent feathers. Glowing pale eyes. Airborne /
 * hovering — tall and wide. Head + beak point LEFT. The walk frame drops the
 * wings into a downstroke flap; the back frame folds the wings and hides the
 * face.
 */
import { Img, hex, shade, mix, mulberry32 } from '../lib/spritegen.mjs'

const PLUME = hex('#5a6658')     // grey-green plumage
const PLUME_D = hex('#3a4438')   // shadowed feather
const PLUME_DD = shade(hex('#3a4438'), 0.7) // deep feather void / bone
const PLUME_L = hex('#7e8a76')   // lit feather
const RIM = hex('#aeba9e')       // pale rim light on the leading edge
const ACCENT = hex('#7aa84a')    // sickly-green accent feather
const SKIN = hex('#8a9484')      // gaunt sickly grey-green skin
const SKIN_D = hex('#5e6858')    // shadowed skin
const SKIN_L = hex('#a8b29a')    // lit skin
const HAIR = hex('#2a332b')      // dark wild hair
const HAIR_L = hex('#4c5648')
const BEAK = hex('#c8b24a')      // yellow-grey beak
const BEAK_D = hex('#8a7a2a')
const MOUTH = hex('#160f0a')     // open screeching maw
const EYE = hex('#e2f6e4')       // glowing pale eye
const EYE_C = hex('#ffffff')
const TALON = hex('#d8cca8')     // pale talons / claws
const OUT = [14, 18, 12, 255]    // dark green-black outline

// One spread wing: a fan of long flight feathers with a shorter covert layer
// over the root, a bone-lit leading edge with rim light, and one accent feather.
const wing = (img, S, rx, ry, dir, span) => {
  const spread = 62
  const fan = (n, spanL, wbaseF, cB, cD, tPow) => {
    for (let i = 0; i < n; i++) {
      const t = n === 1 ? 0.5 : i / (n - 1)
      const a = ((dir - spread / 2 + spread * t) * Math.PI) / 180
      const len = spanL * (0.7 + 0.3 * Math.sin(Math.PI * t)) * S
      const tx = rx + Math.cos(a) * len, ty = ry + Math.sin(a) * len
      const perp = a + Math.PI / 2, wb = wbaseF * S
      img.tri(rx + Math.cos(perp) * wb, ry + Math.sin(perp) * wb, tx, ty, rx - Math.cos(perp) * wb, ry - Math.sin(perp) * wb, i % 2 ? cB : cD)
      if (S >= 2) img.set(tx, ty, shade(i % 2 ? cB : cD, 1.2)) // feather-tip glint
    }
  }
  fan(7, span, 2.0, PLUME, PLUME_D)          // long flight feathers
  fan(5, span * 0.52, 2.6, PLUME_L, PLUME)   // covert feathers over the root
  // leading-edge bone + rim light (topmost feather, t = 0)
  const aTop = ((dir - spread / 2) * Math.PI) / 180
  const ltx = rx + Math.cos(aTop) * span * 0.72 * S, lty = ry + Math.sin(aTop) * span * 0.72 * S
  img.line(rx, ry, ltx, lty, PLUME_DD, Math.max(1, Math.round(1.4 * S)))
  img.line(rx, ry, ltx, lty, RIM, 1)
  // one sickly-green accent feather, outer
  const aAcc = ((dir - spread / 2 + spread * 0.72) * Math.PI) / 180
  const atx = rx + Math.cos(aAcc) * span * 0.96 * S, aty = ry + Math.sin(aAcc) * span * 0.96 * S
  const perpA = aAcc + Math.PI / 2
  img.tri(rx + Math.cos(perpA) * 1.6 * S, ry + Math.sin(perpA) * 1.6 * S, atx, aty, rx - Math.cos(perpA) * 1.6 * S, ry - Math.sin(perpA) * 1.6 * S, ACCENT)
}

// A folded wing (back view): a short drooping fan of feathers along the back.
const foldedWing = (img, S, rx, ry, dir) => {
  const spread = 26
  for (let i = 0; i < 5; i++) {
    const t = i / 4
    const a = ((dir - spread / 2 + spread * t) * Math.PI) / 180
    const len = 11 * (0.8 + 0.2 * Math.sin(Math.PI * t)) * S
    const tx = rx + Math.cos(a) * len, ty = ry + Math.sin(a) * len
    const perp = a + Math.PI / 2, wb = 1.8 * S
    img.tri(rx + Math.cos(perp) * wb, ry + Math.sin(perp) * wb, tx, ty, rx - Math.cos(perp) * wb, ry - Math.sin(perp) * wb, i % 2 ? PLUME : PLUME_D)
  }
  img.line(rx, ry, rx, ry + 11 * S, RIM, 1)
}

const draw = (walk, back) => (S) => {
  const W = 50 * S, H = 46 * S
  const img = new Img(W, H)
  const rnd = mulberry32(walk ? 6612 : back ? 6613 : 6611)
  const P = (x, y) => [x * S, y * S]

  const lRoot = P(22, 19), rRoot = P(26, 19)

  if (!back) {
    // ── two spread wings (behind the body) ── idle up-and-out / walk downstroke
    const lDir = walk ? 162 : 208   // left wing (sweeps up-left)
    const rDir = walk ? 18 : 332    // right wing (sweeps up-right)
    wing(img, S, ...rRoot, rDir, 23)
    wing(img, S, ...lRoot, lDir, 23)
  } else {
    foldedWing(img, S, ...rRoot, 104)
    foldedWing(img, S, ...lRoot, 76)
  }

  // ── taloned bird legs dangling below the pelvis ──
  const legSwing = walk ? 1.4 * S : 0
  const birdLeg = (hx, swing) => {
    img.line(hx, 29 * S, hx - 0.6 * S, 35 * S, SKIN_D, Math.max(2, Math.round(2.4 * S))) // feathered thigh
    img.line(hx - 0.6 * S, 35 * S, hx - 1.2 * S + swing, 41 * S, SKIN, Math.max(1, Math.round(1.6 * S))) // scaly shank
    const fx = hx - 1.2 * S + swing, fy = 41 * S
    for (let k = 0; k < 3; k++) { // three grasping talons
      const dx = (k - 1) * 2.2 * S
      img.line(fx, fy, fx + dx, fy + 3 * S, SKIN, Math.max(1, Math.round(S)))
      img.line(fx + dx, fy + 3 * S, fx + dx - 0.8 * S, fy + 4.2 * S, TALON, Math.max(1, Math.round(S)))
    }
    img.line(fx, fy, fx + 1.6 * S, fy + 3.4 * S, TALON, Math.max(1, Math.round(S))) // rear talon
  }
  birdLeg(22 * S, -legSwing)  // far leg
  birdLeg(26 * S, legSwing)   // near leg

  // ── thin arms with clawed hands (near arm reaches down-forward-left) ──
  const armSwing = walk ? 1.2 * S : 0
  // far arm (to the right)
  img.line(...P(27, 20), ...P(33, 27 + (armSwing ? 1 : 0) / S), SKIN_D, Math.max(1, Math.round(1.6 * S)))
  img.line(...P(33, 27), ...P(35, 30), SKIN_D, Math.max(1, Math.round(1.4 * S)))
  for (let k = 0; k < 3; k++) img.line(...P(35, 30), 35 * S + (k - 1) * 1.4 * S, 32.4 * S, TALON, Math.max(1, Math.round(S)))
  // near arm (to the left)
  img.line(...P(21, 20), ...P(15, 27 - armSwing / S), SKIN, Math.max(1, Math.round(1.8 * S)))
  img.line(15 * S, 27 * S - armSwing, ...P(13, 30), SKIN, Math.max(1, Math.round(1.5 * S)))
  for (let k = 0; k < 3; k++) img.line(...P(13, 30), 13 * S + (k - 1) * 1.4 * S, 32.6 * S, TALON, Math.max(1, Math.round(S))) // clawed fingers

  // ── gaunt humanoid torso ──
  img.ellipse(...P(24, 24), 5.6 * S, 7 * S, SKIN)
  img.ellipse(...P(24.5, 27.5), 4.6 * S, 4 * S, SKIN_D)   // hollow shadowed belly
  img.ellipse(...P(23, 20), 4.2 * S, 2.4 * S, SKIN_L)     // lit breast/collar
  // gaunt ribs
  for (let i = 0; i < 3; i++) img.line(...P(20.5, 22 + i * 1.8), ...P(27.5, 22 + i * 1.8), SKIN_D, 1)
  img.speckle(rnd, SKIN_D, 0.08, 19 * S, 20 * S, 30 * S, 31 * S)
  // ragged feather ruff at the shoulders
  for (let i = 0; i < 5; i++) {
    const rx = 20 + i * 2.2
    img.tri(...P(rx, 19.5), ...P(rx + 0.8, 22.5), ...P(rx + 1.6, 19.5), i % 2 ? PLUME_D : PLUME)
  }

  if (!back) {
    // ── neck + head (upper-left) ──
    img.line(...P(23, 19.5), ...P(20.5, 14), SKIN, Math.max(2, Math.round(2.2 * S)))
    img.ellipse(...P(20, 12), 4 * S, 3.8 * S, SKIN)
    img.ellipse(...P(19.5, 13.6), 3.2 * S, 2 * S, SKIN_D)  // gaunt jaw shadow
    img.ellipse(...P(20.5, 10.2), 3 * S, 1.8 * S, SKIN_L)  // brow highlight

    // wild hair streaming up and back
    for (let i = 0; i < 7; i++) {
      const hx = 19 + i * 1.5, hy = 9 - Math.sin(i) * 0.6
      img.tri(...P(hx, hy), ...P(hx + 2.4, hy - 4 - (i % 2) * 1.5), ...P(hx + 1.2, hy), i % 2 ? HAIR_L : HAIR)
    }
    img.ellipse(...P(20.5, 9), 3.4 * S, 2 * S, HAIR) // hairline cap

    // screeching open beak pointing left
    img.tri(...P(12.5, 11), ...P(19, 10), ...P(19, 12), BEAK)      // upper mandible
    img.tri(...P(14, 14), ...P(19, 12.6), ...P(19, 14.4), BEAK_D)  // lower mandible dropped open
    img.tri(...P(15, 12.4), ...P(19, 11.6), ...P(19, 13), MOUTH)   // dark open maw
    img.set(...P(13, 11), shade(BEAK, 0.75)) // beak tip

    // glowing pale eyes, deep-set under the brow
    img.ellipse(...P(18.6, 11), 1.2 * S, 1.1 * S, EYE)
    img.set(...P(18.6, 11), EYE_C)
    img.rect(17.6 * S, 9.6 * S, 2.2 * S, 0.8 * S, SKIN_D) // heavy brow ridge
    if (S >= 2) {
      img.set(...P(21, 11), EYE) // hint of the far eye
      img.set(...P(18.2, 10.6), EYE_C)
    }
  } else {
    // ── back view: back of the head + streaming hair, no face ──
    img.line(...P(24, 19.5), ...P(22, 14), SKIN_D, Math.max(2, Math.round(2.2 * S)))
    img.ellipse(...P(22, 11.5), 4 * S, 4 * S, HAIR)
    img.ellipse(...P(22, 10), 3.4 * S, 2.2 * S, HAIR_L)
    for (let i = 0; i < 8; i++) {
      const hx = 18.5 + i * 1.1
      img.tri(...P(hx, 12.5), ...P(hx + 0.6, 15.5 + (i % 3)), ...P(hx + 1.2, 12.5), i % 2 ? HAIR : HAIR_L)
    }
    img.line(...P(24, 20), ...P(24, 31), SKIN_D, 1) // spine shadow
  }

  img.outline(OUT)
  return img
}

export const sprites = [
  { name: 'monster-harpy', draw: draw(false, false) },
  { name: 'monster-harpy-walk', draw: draw(true, false) },
  { name: 'monster-harpy-back', draw: draw(false, true) }
]
