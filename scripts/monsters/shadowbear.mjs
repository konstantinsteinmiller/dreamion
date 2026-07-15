/**
 * SHADOW BEAR — a void bear of near-black fur, its silhouette fraying into wispy
 * shadow tendrils, glowing magenta-violet eyes and a faint violet aura crowning
 * the back. Menacing. Faces left (head/snout low-front, rump high-rear). Stocky
 * quadruped — mirror of the icebear build, re-skinned in shadow.
 */
import { Img, hex, shade, mix, mulberry32 } from '../lib/spritegen.mjs'

const FUR = hex('#1a1720')      // near-black fur
const FUR_D = hex('#0c0a12')    // deep shadow / underbelly
const FUR_L = hex('#2e2a3a')    // faint cool highlight
const RIM = hex('#413a54')      // violet-lit rim
const AURA = hex('#5a2a86')     // violet aura crest
const AURA_L = hex('#8a4fd6')   // bright aura glow
const GLOW = hex('#c060ff')     // magenta-violet eye glow
const GLOW_C = hex('#ffffff')   // eye hot core
const OUT = [16, 8, 26, 255]    // very dark violet outline

// A wispy shadow tendril: a thin tapering spike with a faint violet tip.
const tendril = (img, S, bx, by, len, t, w = 1.2) => {
  img.tri(bx * S - w * S, by * S, (bx + t) * S, (by - len) * S, bx * S + w * S, by * S, FUR)
  img.set((bx + t) * S, (by - len) * S, AURA)
  if (S >= 2) img.set((bx + t) * S, (by - len + 1) * S, RIM)
}

const draw = (walk, back) => (S) => {
  const W = 52 * S, H = 36 * S
  const img = new Img(W, H)
  const rnd = mulberry32(walk ? 9102 : back ? 9103 : 9101)
  const P = (x, y) => [x * S, y * S]

  // ── legs first (behind the body): thick, dissolving into shadow at the feet ──
  const legY = 22 * S, legH = 14 * S, sh = walk ? 1.6 * S : 0
  const leg = (x, c) => {
    img.rect(x, legY, 5 * S, legH, c)
    img.rect(x, legY, 1 * S, legH - 2 * S, RIM)             // violet-lit front edge
    img.rect(x + 3.5 * S, legY, 1.5 * S, legH, FUR_D)       // inner shadow
    img.rect(x - 0.5 * S, legY + legH - 3 * S, 6 * S, 3 * S, FUR_D) // broad paw
    if (S >= 2) for (let k = 0; k < 3; k++) img.set((x + 0.5 + k * 2) * S, legY + legH - 1, AURA) // claw glints
  }
  leg(35 * S + sh, FUR_D)   // back-far
  leg(41 * S - sh, FUR)     // back-near
  leg(8 * S - sh, FUR_D)    // front-far
  leg(15 * S + sh, FUR)     // front-near

  // ── trailing shadow tendrils off the rump (behind the body) ──
  if (!back) {
    tendril(img, S, 46, 14, 8, 4, 1.4)
    tendril(img, S, 49, 17, 6, 3.5, 1.1)
  }

  // ── torso: big rounded barrel + heavy shoulder hump toward the front ──
  img.ellipse(...P(29, 15), 17 * S, 9.5 * S, FUR)
  img.ellipse(...P(18, 11), 9 * S, 7 * S, FUR)              // shoulder hump
  img.ellipse(...P(30, 20), 14 * S, 5 * S, FUR_D)           // shadowed underbelly
  img.ellipse(...P(27, 8), 15 * S, 2.6 * S, FUR_L)          // cool-lit back
  img.ellipse(...P(17, 6), 7 * S, 2.2 * S, FUR_L)           // lit hump crest
  img.speckle(rnd, FUR_D, 0.12, 6 * S, 12 * S, 48 * S, 22 * S)
  img.speckle(rnd, FUR_L, 0.06, 8 * S, 5 * S, 44 * S, 12 * S)
  img.speckle(rnd, RIM, 0.03, 10 * S, 5 * S, 42 * S, 10 * S) // faint violet shimmer

  // ── faint violet aura crest along the spine ──
  for (let i = 0; i < 9; i++) {
    const ax = 14 + i * 3.4
    if (rnd() < 0.75) img.set(...P(ax, 5.5 - (i % 2) * 0.5), i % 3 === 0 ? AURA_L : AURA)
  }

  // ── rising shadow tendrils along the back ──
  tendril(img, S, 20, 6.5, 6, -1, 1.2)
  tendril(img, S, 26, 6, 7, 0, 1.3)
  tendril(img, S, 32, 6.5, 6, 1, 1.2)
  tendril(img, S, 16, 5, 5, -1.4, 1.1) // over the hump

  // ── stubby tail (rear, high x) ──
  img.ellipse(...P(46, 15), 2.6 * S, 2.6 * S, FUR)

  if (!back) {
    // ── head carried LOW at the front-left, long snout ──
    img.ellipse(...P(10, 20), 6.5 * S, 5.5 * S, FUR)
    img.ellipse(...P(9, 22.5), 5.5 * S, 3 * S, FUR_D)       // lower-jaw shadow
    img.rect(1 * S, 18 * S, 6 * S, 5 * S, FUR)              // snout
    img.rect(1 * S, 18 * S, 6 * S, 1 * S, FUR_L)            // muzzle top rim
    img.ellipse(...P(1.5, 20), 1.8 * S, 1.4 * S, FUR_D)     // nose (void)
    // small ears
    img.ellipse(...P(7, 13.5), 2.2 * S, 2 * S, FUR)
    img.ellipse(...P(13, 13), 2.2 * S, 2 * S, FUR_D)
    img.set(...P(7, 13.5), AURA) ; img.set(...P(13, 13), AURA)
    // glowing magenta-violet eye
    img.rect(6 * S, 17 * S, 2 * S, 1.8 * S, GLOW)
    img.set(...P(6, 17), GLOW_C)
    if (S >= 2) { img.set(...P(7, 18), AURA_L); img.rect(5 * S, 16 * S, 1, 1, GLOW) /* glow bleed */ }
  } else {
    // back view: fuller nape crowned with tendrils, no face
    img.ellipse(...P(11, 15), 6.5 * S, 6 * S, FUR_D)
    img.ellipse(...P(11, 12), 6 * S, 3 * S, FUR)
    img.ellipse(...P(11, 10.5), 5 * S, 1.6 * S, FUR_L)
    tendril(img, S, 8, 10, 4, -1.4, 1.1)
    tendril(img, S, 11, 8.5, 5, 0, 1.2)
    tendril(img, S, 14, 10, 4, 1.4, 1.1)
    img.set(...P(9, 11), AURA) ; img.set(...P(13, 11), AURA)
  }

  img.outline(OUT)
  return img
}

export const sprites = [
  { name: 'monster-shadowbear', draw: draw(false, false) },
  { name: 'monster-shadowbear-walk', draw: draw(true, false) },
  { name: 'monster-shadowbear-back', draw: draw(false, true) }
]
