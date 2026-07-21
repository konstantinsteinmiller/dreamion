/**
 * ABYSSAL TITAN — the floor-5 boss: a mountain of black abyssal stone in a
 * vaguely human hunch, seamed with glowing VIOLET void-runes, crystalline
 * purple spikes jutting from its shoulders and knuckles, and two burning
 * violet eyes deep in a craggy head. Boss-scale biped. Faces LEFT. Walk frame
 * swings the huge fists; back frame shows the rune-carved back, crystal ridge
 * and shoulder mass — no eyes, no maw.
 */
import { Img, hex, shade, mix, mulberry32 } from '../lib/spritegen.mjs'

const STONE = hex('#38323e')     // black abyssal stone
const STONE_D = hex('#241f2a')
const STONE_DD = shade(hex('#241f2a'), 0.6)
const STONE_L = hex('#575064')   // lit crag
const CRYS = hex('#7a4ab8')      // violet crystal
const CRYS_L = hex('#b48ae8')    // crystal light facet
const RUNE = hex('#9a5aff')      // void-rune glow
const RUNE_C = hex('#e0ccff')    // rune hot core
const VOID = hex('#0c0a12')
const OUT = [10, 8, 14, 255]

// carved glowing rune: a short angular zig of 2-3 strokes
const rune = (img, S, x, y, kind) => {
  const p = (a, b) => [a * S, b * S]
  const w = Math.max(1, Math.round(S * 0.8))
  if (kind === 0) { img.line(...p(x, y), ...p(x + 1.4, y - 1.2), RUNE, w); img.line(...p(x + 1.4, y - 1.2), ...p(x + 2.4, y + 0.6), RUNE, w) }
  else if (kind === 1) { img.line(...p(x, y - 1), ...p(x, y + 1), RUNE, w); img.line(...p(x, y), ...p(x + 1.6, y - 0.8), RUNE, w) }
  else { img.line(...p(x - 0.8, y), ...p(x + 1, y), RUNE, w); img.line(...p(x + 1, y), ...p(x + 1.8, y - 1.4), RUNE, w) }
  if (S >= 2) img.set(...p(x + 0.8, y - 0.6), RUNE_C)
}

const draw = (walk, back) => (S) => {
  const W = 56 * S, H = 48 * S
  const img = new Img(W, H)
  const rnd = mulberry32(walk ? 5211 : back ? 5212 : 5210)
  const P = (x, y) => [x * S, y * S]
  const sh = walk ? 1.8 * S : 0

  // ── colossal stone legs ──
  const leg = (x, c, swing) => {
    img.rect(x + swing, 31 * S, 9.5 * S, 15 * S, c)
    img.rect(x + swing, 31 * S, 2.4 * S, 14.4 * S, shade(c, 1.22))
    img.rect(x + 7 * S + swing, 31 * S, 2.5 * S, 15 * S, shade(c, 0.72))
    img.rect(x - 0.8 * S + swing, 44.6 * S, 11 * S, 2.6 * S, STONE_DD) // slab foot
    // fracture line across the knee, faintly glowing
    img.line(x + 1 * S + swing, 37 * S, x + 8 * S + swing, 38 * S, shade(RUNE, 0.55), Math.max(1, Math.round(S * 0.7)))
  }
  leg(31 * S, STONE_D, -sh)
  leg(16 * S, STONE, sh)

  // ── mountainous hunched torso ──
  img.ellipse(...P(30, 25), 16 * S, 13 * S, STONE)
  img.ellipse(...P(21, 16), 10 * S, 9 * S, STONE)           // hunched shoulder mass
  img.ellipse(...P(38, 17), 9 * S, 8 * S, STONE)            // far shoulder
  img.ellipse(...P(30, 32), 13 * S, 5 * S, STONE_D)
  img.ellipse(...P(28, 13), 13 * S, 3.4 * S, STONE_L)       // lit crag line
  img.speckle(rnd, STONE_D, 0.13, 12 * S, 12 * S, 48 * S, 38 * S)
  img.speckle(rnd, STONE_L, 0.06, 13 * S, 11 * S, 46 * S, 24 * S)
  // deep fracture crevices
  img.line(...P(24, 18), ...P(27, 27), STONE_DD, Math.max(1, Math.round(1.4 * S)))
  img.line(...P(35, 15), ...P(38, 24), STONE_DD, Math.max(1, Math.round(1.4 * S)))

  // ── VOID-RUNES seamed across the body (the titan's signature) ──
  const runes = back
    ? [[26, 18, 0], [33, 22, 1], [24, 27, 2], [38, 28, 0], [30, 33, 1], [42, 20, 2]]
    : [[25, 20, 1], [32, 17, 0], [38, 23, 2], [27, 29, 0], [35, 31, 1], [43, 26, 2]]
  for (const [rx, ry, k] of runes) rune(img, S, rx, ry, k)
  // a glowing seam connecting them
  img.line(...P(26, 21), ...P(33, 24), shade(RUNE, 0.5), Math.max(1, Math.round(S * 0.6)))
  img.line(...P(33, 24), ...P(37, 29), shade(RUNE, 0.45), Math.max(1, Math.round(S * 0.6)))

  // ── crystalline SPIKES off the shoulders + spine ──
  const spike = (x, y, dx, dy, len, c) => {
    img.tri(...P(x - 1.2, y), ...P(x + dx * len, y + dy * len), ...P(x + 1.2, y), c)
    img.line(...P(x - 0.8, y - 0.4), ...P(x + dx * len * 0.9, y + dy * len * 0.9), CRYS_L, 1)
  }
  spike(19, 10, -0.35, -1, 6.5, CRYS)
  spike(24, 8.6, 0.05, -1, 7.5, CRYS_L)
  spike(29, 9, 0.4, -0.95, 6, CRYS)
  spike(40, 11, 0.55, -0.9, 5, CRYS)
  if (S >= 2) spike(35, 9.6, 0.2, -1, 4.4, mix(CRYS, CRYS_L, 0.5))

  // ── far arm: a stone pillar ending in a crystal-knuckled fist ──
  const armSw = walk ? 2.4 * S : 0
  img.line(...P(42, 19), 48 * S, 32 * S + armSw, STONE_D, Math.max(4, Math.round(6 * S)))
  img.ellipse(48 * S, 34.5 * S + armSw, 5.5 * S, 5 * S, STONE_D)
  img.tri(48 * S, 30 * S + armSw, 51 * S, 26 * S + armSw, 51.5 * S, 31 * S + armSw, CRYS)

  if (!back) {
    // ── craggy head sunk between the shoulders ──
    img.ellipse(...P(16, 13.5), 6.5 * S, 5.6 * S, STONE)
    img.ellipse(...P(16.5, 10.8), 5.4 * S, 2.4 * S, STONE_L) // lit crown crag
    img.ellipse(...P(14.5, 16.5), 5 * S, 2.6 * S, STONE_D)   // heavy jaw shadow
    // jagged crown spikes
    img.tri(...P(13, 9), ...P(12, 5.6), ...P(15, 8.8), CRYS)
    img.tri(...P(17.5, 8.6), ...P(18.4, 5.2), ...P(19.8, 8.8), CRYS_L)
    // burning violet eyes deep under a ledge brow
    img.rect(10.5 * S, 11.5 * S, 8 * S, 1.2 * S, STONE_DD)   // brow ledge
    img.ellipse(...P(12.8, 13), 1.6 * S, 1.3 * S, VOID)
    img.ellipse(...P(12.8, 13), 1 * S, 0.8 * S, RUNE)
    img.ellipse(...P(17, 12.8), 1.4 * S, 1.2 * S, VOID)
    img.ellipse(...P(17, 12.8), 0.9 * S, 0.7 * S, RUNE)
    if (S >= 2) {
      img.set(...P(12.8, 12.7), RUNE_C); img.set(...P(17, 12.5), RUNE_C)
      img.set(...P(11.2, 13.8), shade(RUNE, 0.5)) // glow bleed down the cheek crag
    }
    // a thin rune-lit fissure for a mouth
    img.line(...P(11, 16.2), ...P(18, 16.6), VOID, Math.max(1, Math.round(S)))
    if (S >= 2) img.line(...P(12, 16.3), ...P(16, 16.5), shade(RUNE, 0.45), 1)
    // ── near arm: raised pillar fist with crystal knuckles ──
    img.line(...P(23, 19), 9 * S - armSw, 33 * S, STONE, Math.max(4, Math.round(7 * S)))
    img.ellipse(8.5 * S - armSw, 35.5 * S, 6.5 * S, 5.6 * S, STONE)
    img.ellipse(7 * S - armSw, 33 * S, 3.6 * S, 2.4 * S, STONE_L)
    for (let k = 0; k < 3; k++) {
      img.tri((4.5 + k * 3) * S - armSw, 33.5 * S, (5.5 + k * 3) * S - armSw, 30.5 * S, (6.5 + k * 3) * S - armSw, 33.8 * S, k % 2 ? CRYS : CRYS_L)
    }
    rune(img, S, 8 - armSw / S, 37, 1)
  } else {
    // ── back view: rune-carved skull-back + crystal ridge down the spine ──
    img.ellipse(...P(17, 13), 6 * S, 5.2 * S, STONE_D)
    img.ellipse(...P(17, 10.6), 5 * S, 2.2 * S, STONE_L)
    img.tri(...P(14, 8.8), ...P(13.2, 5.6), ...P(16, 8.6), CRYS)
    img.tri(...P(19, 8.4), ...P(20, 5), ...P(21.4, 8.6), CRYS_L)
    img.speckle(rnd, STONE_DD, 0.12, 11 * S, 9 * S, 23 * S, 17 * S)
    // crystal ridge down the spine
    spike(27, 12, 0.1, -1, 5, CRYS)
    spike(32, 14.5, 0.2, -1, 4.2, CRYS_L)
    spike(37, 18, 0.3, -0.95, 3.6, CRYS)
    // near arm from behind
    img.line(...P(23, 19), 10 * S - armSw, 33 * S, STONE_D, Math.max(4, Math.round(7 * S)))
    img.ellipse(9.5 * S - armSw, 35.5 * S, 6.5 * S, 5.6 * S, STONE_D)
  }

  img.outline(OUT)
  return img
}

export const sprites = [
  { name: 'monster-abyssaltitan', draw: draw(false, false) },
  { name: 'monster-abyssaltitan-walk', draw: draw(true, false) },
  { name: 'monster-abyssaltitan-back', draw: draw(false, true) }
]
