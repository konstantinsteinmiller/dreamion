/**
 * CAVE GUARDIAN — the deep caves' armoured brute: a low, massively built
 * quadruped sheathed in overlapping horn plates like a pangolin, with a bony
 * head-shield, a single nose horn, a club tail and stumpy pillar legs. Slate
 * grey-brown with pale plate edges. Faces LEFT, feet on the bottom edge.
 * Walk frame plods; back frame is plate rows, head-shield rim and club tail —
 * no face, no horn tip.
 */
import { Img, hex, shade, mix, mulberry32 } from '../lib/spritegen.mjs'

const PLATE = hex('#6e6252')     // horn plate
const PLATE_D = hex('#4a4136')   // plate shadow
const PLATE_DD = shade(hex('#4a4136'), 0.64)
const PLATE_L = hex('#998a70')   // lit plate
const EDGE = hex('#c2b492')      // pale plate rim
const HIDE = hex('#54483c')      // soft under-hide
const HORN = hex('#d8ccae')      // nose horn / claws
const HORN_D = hex('#9a8c6a')
const EYE = hex('#d86a2a')       // deep-set orange eye
const MOUTH = hex('#170f0a')
const OUT = [16, 13, 10, 255]

const draw = (walk, back) => (S) => {
  const W = 42 * S, H = 30 * S
  const img = new Img(W, H)
  const rnd = mulberry32(walk ? 4711 : back ? 4712 : 4710)
  const P = (x, y) => [x * S, y * S]
  const sh = walk ? 1.8 * S : 0

  // ── club tail: plated, ending in a bony knob ──
  img.line(...P(33, 14), ...P(39, 12), PLATE_D, Math.max(2, Math.round(3.4 * S)))
  img.ellipse(...P(39.5, 11.5), 2.4 * S, 2 * S, PLATE)
  img.ellipse(...P(39, 10.6), 1.4 * S, 0.9 * S, PLATE_L)
  if (S >= 2) for (const [kx, ky] of [[38.4, 12.6], [40.4, 12.4]]) img.set(...P(kx, ky), HORN_D) // knob studs

  // ── stumpy pillar legs (far pair) ──
  const leg = (hx, c, swing) => {
    img.rect(hx + swing, 19 * S, 4 * S, 9.6 * S, c)
    img.rect(hx + swing, 19 * S, 1.2 * S, 9 * S, shade(c, 1.2)) // lit front edge
    img.rect(hx - 0.4 * S + swing, 27.4 * S, 4.8 * S, 1.4 * S, shade(c, 0.8)) // broad foot
    for (let k = 0; k < 3; k++) img.tri(...P((hx / S) - 0.3 + k * 1.6 + swing / S, 28.8), ...P((hx / S) + 0.3 + k * 1.6 + swing / S, 29.8), ...P((hx / S) + 0.9 + k * 1.6 + swing / S, 28.8), HORN) // claws
  }
  leg(27 * S, PLATE_DD, -sh)
  leg(12.5 * S, PLATE_DD, sh)

  // ── low armoured hull of a body ──
  img.ellipse(...P(21, 15), 13 * S, 8 * S, HIDE)
  img.ellipse(...P(20, 20), 11 * S, 3 * S, shade(HIDE, 0.75)) // belly shadow
  // OVERLAPPING PLATE ROWS across the back — the guardian's signature
  for (let row = 0; row < 3; row++) {
    const ry = 9.5 + row * 3.4
    for (let i = 0; i < 6 - row; i++) {
      const rx = 11 + i * 4.4 + row * 2
      img.ellipse(...P(rx, ry), 2.9 * S, 2.1 * S, (i + row) % 2 ? PLATE : PLATE_L)
      img.ellipse(...P(rx, ry - 0.9), 2.6 * S, 0.8 * S, EDGE) // pale rim of each scute
      if (S >= 2) img.set(...P(rx + 1, ry + 0.8), PLATE_D)    // under-shadow
    }
  }
  img.speckle(rnd, PLATE_D, 0.1, 9 * S, 8 * S, 34 * S, 20 * S)
  // short defensive spikes off the shoulder + hip plates
  img.tri(...P(13, 8.6), ...P(12, 5.8), ...P(15, 8.4), HORN)
  img.tri(...P(27, 8.8), ...P(27.6, 6.2), ...P(29.4, 9), HORN_D)

  // ── near-side pillar legs ──
  leg(25 * S, PLATE_D, sh)
  leg(10.5 * S, PLATE_D, -sh)

  if (!back) {
    // ── head: bony head-shield + nose horn + tiny deep-set eye ──
    img.ellipse(...P(7.5, 12), 5.6 * S, 4.6 * S, PLATE)
    // the head-shield crest sweeping back over the neck
    img.tri(...P(4, 9), ...P(12.5, 6.6), ...P(13, 11), PLATE_L)
    img.line(...P(4.5, 9.2), ...P(12.5, 7.2), EDGE, Math.max(1, Math.round(S * 0.8)))
    // heavy beak-jaw
    img.ellipse(...P(4.2, 14), 3.8 * S, 2.6 * S, PLATE_D)
    img.line(...P(1, 14.6), ...P(7, 14.4), MOUTH, Math.max(1, Math.round(S)))
    // NOSE HORN curving up-forward
    img.tri(...P(2.2, 12), ...P(0.6, 7.6), ...P(4.4, 11.4), HORN)
    img.line(...P(2.2, 11.6), ...P(1.2, 8.4), HORN_D, 1)
    // deep-set eye under the shield rim
    img.ellipse(...P(8.6, 10.8), 1.2 * S, 1 * S, MOUTH)
    img.ellipse(...P(8.6, 10.8), 0.7 * S, 0.5 * S, EYE)
    if (S >= 2) {
      img.set(...P(8.3, 10.5), [255, 220, 170, 255])
      img.rect(6.8 * S, 9.7 * S, 3.4 * S, 0.8 * S, PLATE_DD) // shield brow shadow
      img.set(...P(3, 13), PLATE_L) // jaw sheen
    }
  } else {
    // ── back view: the head-shield RIM from behind — a bony crescent, no face ──
    img.ellipse(...P(8.5, 11), 5 * S, 4.4 * S, PLATE_D)
    img.tri(...P(4.5, 9.5), ...P(13, 7), ...P(13.4, 11.4), PLATE)
    img.line(...P(5, 9.6), ...P(13, 7.6), EDGE, Math.max(1, Math.round(S * 0.8)))
    img.speckle(rnd, PLATE_DD, 0.12, 4 * S, 8 * S, 13 * S, 15 * S)
  }

  img.outline(OUT)
  return img
}

export const sprites = [
  { name: 'monster-guardian', draw: draw(false, false) },
  { name: 'monster-guardian-walk', draw: draw(true, false) },
  { name: 'monster-guardian-back', draw: draw(false, true) }
]
