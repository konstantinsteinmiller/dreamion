/**
 * GASBAG FUNGUS — a rooted mushroom "turret": a big swollen bulbous
 * gasbag/puffball body on a short thick stalk, no visible legs (it never
 * moves — a fixed spore-lobber). Teal-to-violet bioluminescent glow patches
 * across the bag, a small maw-like opening at the top it lobs spore clouds
 * from. Reads as clearly non-mobile / plant-like — round bulbous silhouette,
 * roughly as wide as tall. Faces LEFT (the maw looks slightly left). The
 * "walk" frame is a subtle idle-pulse of the bag (it never actually walks);
 * the back frame turns the maw away and shows the stalk's root mass.
 */
import { Img, hex, shade, mix, mulberry32 } from '../lib/spritegen.mjs'

const BAG = hex('#c9b48a')        // pale fungal-flesh tan
const BAG_D = hex('#8f7a56')      // shadowed bag
const BAG_DD = shade(hex('#8f7a56'), 0.68) // deep crevice
const BAG_L = hex('#e2d3ac')      // lit bag crown
const STALK = hex('#7a6a4a')      // stubby stalk
const STALK_D = hex('#4e4230')
const ROOT = hex('#5a4a34')       // root mass at the base
const GLOW_T = hex('#5affd0')     // teal bioluminescent patch
const GLOW_T_D = hex('#2f8f74')
const GLOW_V = hex('#9a4aff')     // violet bioluminescent patch
const GLOW_V_D = hex('#5a3a7c')
const MAW = hex('#241a30')        // dark opening at the top
const MAW_L = hex('#5a3a7c')
const OUT = [22, 18, 12, 255]     // dark brown outline

// A soft bioluminescent glow patch on the bag's hide.
const glowPatch = (img, S, x, y, r, core, rim) => {
  img.ellipse(x * S, y * S, r * S, r * 0.82 * S, rim)
  img.ellipse(x * S, y * S, r * 0.55 * S, r * 0.45 * S, core)
  if (S >= 2) img.set(x * S, y * S, mix(core, [255, 255, 255, 255], 0.35))
}

const draw = (walk, back) => (S) => {
  const W = 46 * S, H = 42 * S
  const img = new Img(W, H)
  const rnd = mulberry32(walk ? 6712 : back ? 6713 : 6711)
  const P = (x, y) => [x * S, y * S]
  const pulse = walk ? 0.6 * S : 0 // idle "breathing" swell, never a real stride

  // ── root mass anchoring the stalk to the ground (no legs) ──
  img.ellipse(...P(23, 36), 13 * S, 4 * S, ROOT)
  img.ellipse(...P(23, 34.5), 11 * S, 2.4 * S, shade(ROOT, 1.2))
  for (let i = 0; i < 5; i++) {
    const rx = 14 + i * 4.4
    img.line(...P(rx, 34), ...P(rx + (i % 2 ? 1.5 : -1.5), 38.5), STALK_D, Math.max(1, Math.round(S)))
  }

  // ── short thick stalk ──
  img.rect(17 * S, 27 * S, 12 * S, 9 * S, STALK)
  img.rect(17 * S, 27 * S, 2.4 * S, 9 * S, shade(STALK, 1.2))
  img.rect(26.5 * S, 27 * S, 2.5 * S, 9 * S, STALK_D)
  img.speckle(rnd, STALK_D, 0.14, 17 * S, 27 * S, 29 * S, 36 * S)

  // ── the great bulbous gasbag body (round, dominant silhouette) ──
  const bagR = 18 * S + pulse
  img.ellipse(23 * S, 20 * S, bagR, (17 * S + pulse * 0.6), BAG)
  img.ellipse(23 * S, 25 * S, (15 * S + pulse * 0.5), 7 * S, BAG_D)          // lower shadowed swell
  img.ellipse(20 * S, 10 * S, (14 * S + pulse * 0.4), 5 * S, BAG_L)          // lit crown
  img.ellipse(15 * S, 7.6 * S, 6 * S, 2.4 * S, mix(BAG_L, [255, 255, 255, 255], 0.25)) // hot highlight
  img.speckle(rnd, BAG_D, 0.1, 6 * S, 8 * S, 40 * S, 34 * S)
  img.speckle(rnd, BAG_L, 0.05, 8 * S, 6 * S, 38 * S, 18 * S)
  if (S >= 2) img.speckle(rnd, BAG_DD, 0.03, 6 * S, 10 * S, 40 * S, 34 * S) // pore texture

  // ── bioluminescent teal-to-violet glow patches across the bag ──
  glowPatch(img, S, 14, 18, 3, GLOW_T, GLOW_T_D)
  glowPatch(img, S, 30, 16, 2.6, GLOW_V, GLOW_V_D)
  glowPatch(img, S, 22, 27, 2.4, GLOW_T, GLOW_T_D)
  glowPatch(img, S, 34, 25, 2, GLOW_V, GLOW_V_D)
  if (S >= 2) glowPatch(img, S, 10, 26, 1.6, GLOW_T, GLOW_T_D)

  if (!back) {
    // ── small maw-like opening at the top it lobs spore clouds from ──
    img.ellipse(...P(16, 8), 4 * S, 2.6 * S, MAW)
    img.ellipse(...P(16, 7), 3 * S, 1 * S, MAW_L)
    if (S >= 2) { img.set(...P(14.5, 8.2), shade(MAW_L, 1.3)); img.set(...P(17.6, 8.4), shade(MAW_L, 1.3)) }
    // faint ring of spores drifting up from the opening
    if (S >= 2) {
      img.set(...P(13.5, 4.5), GLOW_T)
      img.set(...P(17, 3), GLOW_V)
      img.set(...P(15, 2), GLOW_T)
    }
  } else {
    // ── back view: bag turned away, no maw — root-knot crown instead ──
    img.ellipse(...P(28, 8), 4.4 * S, 2.4 * S, BAG_D)
    img.ellipse(...P(28, 7), 3.2 * S, 1 * S, BAG_DD)
    glowPatch(img, S, 26, 10, 1.8, GLOW_V, GLOW_V_D)
    img.speckle(rnd, BAG_DD, 0.1, 20 * S, 5 * S, 36 * S, 12 * S)
  }

  img.outline(OUT)
  return img
}

export const sprites = [
  { name: 'monster-gasbagfungus', draw: draw(false, false) },
  { name: 'monster-gasbagfungus-walk', draw: draw(true, false) },
  { name: 'monster-gasbagfungus-back', draw: draw(false, true) }
]
