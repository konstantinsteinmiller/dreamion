/**
 * SPORE CRAWLER — a low, many-legged fungal swarmer: a squat woodlouse/slug
 * body studded with small cap-like fungal growths along its back, pale sickly
 * teal-olive hide with a bioluminescent seam down the spine. Weakest of the
 * Hollow Bloom roster — reads as a swarm creature, small and low to the
 * ground. Faces LEFT. The walk frame ripples the many legs; the back frame
 * shows the cap-studded rear, no face.
 */
import { Img, hex, shade, mix, mulberry32 } from '../lib/spritegen.mjs'

const HIDE = hex('#7a8f6a')       // pale sickly teal-olive hide
const HIDE_D = hex('#4e5c42')     // shadowed hide
const HIDE_DD = shade(hex('#4e5c42'), 0.7) // deep crease / underside void
const HIDE_L = hex('#a2b88c')     // lit hide
const CAP = hex('#c9b98a')        // small fungal cap growth
const CAP_D = hex('#957f52')      // cap shadow
const GLOW = hex('#5affd0')       // bioluminescent teal glow seam
const GLOW_D = hex('#2f8f74')
const EYE = hex('#9a4aff')        // small violet eye-spot
const EYE_C = hex('#d7b0ff')
const LEG = hex('#3a4632')        // dark thin legs
const OUT = [16, 20, 12, 255]     // dark olive outline

const draw = (walk, back) => (S) => {
  const W = 40 * S, H = 24 * S
  const img = new Img(W, H)
  const rnd = mulberry32(walk ? 4412 : back ? 4413 : 4411)
  const P = (x, y) => [x * S, y * S]

  // ── many thin legs skittering below the body (drawn first, behind torso) ──
  const legY = 17 * S
  const ripple = walk ? 1 : 0
  for (let i = 0; i < 7; i++) {
    const lx = (5 + i * 4.4) * S
    const phase = ripple && i % 2 === 0 ? 1.2 * S : ripple ? -1.2 * S : 0
    img.line(lx, legY, lx + phase * 0.5, legY + 4.2 * S, LEG, Math.max(1, Math.round(S)))
    img.line(lx + phase * 0.5, legY + 4.2 * S, lx + phase, legY + 6.5 * S, LEG, Math.max(1, Math.round(S)))
    img.set(lx + phase, legY + 6.5 * S, shade(LEG, 1.3))
  }

  // ── low, segmented armored body (woodlouse-like plates) ──
  img.ellipse(...P(20, 13), 17 * S, 6.5 * S, HIDE)
  img.ellipse(...P(20, 16.5), 15 * S, 3.4 * S, HIDE_D)     // underside shadow
  img.ellipse(...P(19, 9.6), 15 * S, 2.6 * S, HIDE_L)      // lit top plates
  // segment ridges across the back
  for (let i = 0; i < 6; i++) {
    const sx = 8 + i * 5
    img.line(...P(sx, 8), ...P(sx - 1.5, 17), HIDE_D, Math.max(1, Math.round(S)))
  }
  img.speckle(rnd, HIDE_D, 0.1, 6 * S, 9 * S, 34 * S, 18 * S)
  img.speckle(rnd, HIDE_L, 0.05, 7 * S, 8 * S, 33 * S, 12 * S)

  // ── bioluminescent glow seam down the spine ──
  img.line(...P(6, 9), ...P(33, 8.6), GLOW_D, Math.max(1, Math.round(S)))
  if (S >= 2) img.line(...P(6, 8.6), ...P(33, 8.2), GLOW, 1)

  // ── small cap-like fungal growths studding the back ──
  const caps = [[10, 7.4, 1.6], [16, 6.6, 2], [22, 6.8, 1.8], [28, 7.6, 1.5]]
  for (const [cx, cy, r] of caps) {
    img.ellipse(cx * S, cy * S, r * S, r * 0.65 * S, CAP)
    img.ellipse(cx * S, (cy - r * 0.2) * S, r * 0.6 * S, r * 0.3 * S, mix(CAP, [255, 255, 255, 255], 0.25))
    img.ellipse(cx * S, (cy + r * 0.3) * S, r * 0.7 * S, r * 0.2 * S, CAP_D)
    if (S >= 2) img.set(cx * S, (cy - r * 0.35) * S, [255, 250, 235, 255])
  }

  if (!back) {
    // ── low front end: blunt segmented head, small mandibles, violet eye-spots ──
    img.ellipse(...P(4.5, 13), 5 * S, 5 * S, HIDE)
    img.ellipse(...P(3.8, 15), 4.2 * S, 2.4 * S, HIDE_D)
    img.ellipse(...P(4, 10.6), 4 * S, 1.8 * S, HIDE_L)
    // small mandible nubs
    img.tri(...P(0.5, 14.5), ...P(3, 13.6), ...P(2, 16), HIDE_D)
    img.tri(...P(0.5, 16), ...P(3, 15.4), ...P(2, 18), HIDE_D)
    // twin small violet eye-spots
    img.set(...P(3, 11.6), EYE)
    img.set(...P(5.4, 11.4), EYE)
    if (S >= 2) { img.set(...P(3, 11.4), EYE_C); img.set(...P(5.4, 11.2), EYE_C) }
    img.speckle(rnd, HIDE_DD, 0.1, 1 * S, 13 * S, 8 * S, 18 * S)
  } else {
    // ── back view: rounded cap-studded rear plate, no face ──
    img.ellipse(...P(5.5, 12.5), 5 * S, 5 * S, HIDE_D)
    img.ellipse(...P(5.5, 10), 4.4 * S, 2 * S, HIDE)
    const capBack = (cx, cy, r) => {
      img.ellipse(cx * S, cy * S, r * S, r * 0.62 * S, CAP_D)
      img.ellipse(cx * S, (cy - r * 0.2) * S, r * 0.5 * S, r * 0.24 * S, CAP)
    }
    capBack(6, 8.2, 1.6)
    img.speckle(rnd, HIDE_DD, 0.12, 2 * S, 9 * S, 12 * S, 16 * S)
  }

  img.outline(OUT)
  return img
}

export const sprites = [
  { name: 'monster-sporecrawler', draw: draw(false, false) },
  { name: 'monster-sporecrawler-walk', draw: draw(true, false) },
  { name: 'monster-sporecrawler-back', draw: draw(false, true) }
]
