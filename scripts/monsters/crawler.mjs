/**
 * CAVE CRAWLER — the floor-1 vermin (G2 minecrawler reinterpreted): a giant
 * cave insect with a glossy segmented chitin shell, six angular legs, snapping
 * mandible pincers and a cluster of beady eyes. Low, wide, skittering. Faces
 * LEFT (mandibles at low x), feet on the bottom edge. The walk frame shifts
 * alternate legs; the back frame shows the rear shell plates + spiracles, no
 * eyes and no mandibles.
 */
import { Img, hex, shade, mix, mulberry32 } from '../lib/spritegen.mjs'

const CHIT = hex('#7a5a30')      // amber-brown chitin
const CHIT_D = hex('#54390f')    // shadowed chitin
const CHIT_DD = shade(hex('#54390f'), 0.65)
const CHIT_L = hex('#a8813d')    // lit shell
const SHEEN = hex('#d8bc7a')     // glossy catch-light band
const PLATE = hex('#8f6a2e')     // plate mid-tone
const LEG = hex('#4c3a1c')       // leg chitin
const LEG_L = hex('#6e5628')
const MAND = hex('#3c2a10')      // mandible dark horn
const MAND_L = hex('#907040')
const EYE = hex('#d8382a')       // beady red eyes
const OUT = [22, 15, 6, 255]

const draw = (walk, back) => (S) => {
  const W = 38 * S, H = 24 * S
  const img = new Img(W, H)
  const rnd = mulberry32(walk ? 4111 : back ? 4112 : 4110)
  const P = (x, y) => [x * S, y * S]
  const sh = walk ? 1.6 * S : 0

  // ── six angular insect legs (three per side; far side darker) ──
  const leg = (hx, hy, dir, c, swing) => {
    const kx = hx + dir * 3, ky = hy - 3.5 // knee spikes UP above the shell line
    const fx = hx + dir * 6 + swing / S
    img.line(...P(hx, hy), ...P(kx, ky), c, Math.max(1, Math.round(1.6 * S)))
    img.line(...P(kx, ky), ...P(fx, 23), c, Math.max(1, Math.round(1.3 * S)))
    img.set(...P(fx, 23.4), shade(c, 0.7)) // foot tip
  }
  // far-side legs (dark)
  leg(12, 15, -1, shade(LEG, 0.72), -sh)
  leg(19, 15, -0.4, shade(LEG, 0.72), sh)
  leg(26, 15, 1, shade(LEG, 0.72), -sh)

  // ── segmented shell: three overlapping plates, rear high, head low-left ──
  img.ellipse(...P(27, 12), 9 * S, 7.5 * S, CHIT)     // rear segment (biggest)
  img.ellipse(...P(18, 12.5), 8 * S, 6.8 * S, PLATE)  // mid segment
  img.ellipse(...P(10, 13.5), 6.5 * S, 5.6 * S, CHIT) // head segment
  // plate part-lines (each segment overlaps the next)
  img.line(...P(22.5, 6.5), ...P(21, 18.5), CHIT_D, Math.max(1, Math.round(1.2 * S)))
  img.line(...P(14.5, 8), ...P(13.5, 18.5), CHIT_D, Math.max(1, Math.round(1.2 * S)))
  // lit crown band + glossy sheen
  img.ellipse(...P(26, 7.5), 7 * S, 2.6 * S, CHIT_L)
  img.ellipse(...P(17, 8.5), 6 * S, 2.2 * S, CHIT_L)
  if (S >= 2) {
    img.ellipse(...P(28, 6.6), 4 * S, 1.1 * S, SHEEN) // wet gloss streak
    img.ellipse(...P(17, 7.8), 3 * S, 0.9 * S, mix(SHEEN, CHIT_L, 0.4))
  }
  // shadowed underside
  img.ellipse(...P(22, 17.5), 12 * S, 3 * S, CHIT_D)
  img.speckle(rnd, CHIT_D, 0.1, 6 * S, 8 * S, 34 * S, 17 * S)  // chitin pitting
  img.speckle(rnd, CHIT_L, 0.05, 8 * S, 7 * S, 33 * S, 13 * S)
  // dorsal spikelets along the plate crowns
  for (let i = 0; i < 6; i++) {
    const bx = 12 + i * 4.2
    img.tri(...P(bx, 6.6), ...P(bx + 0.7, 4.6), ...P(bx + 1.4, 6.6), i % 2 ? CHIT_D : MAND)
  }

  // ── near-side legs (lit) ──
  leg(11, 16, -1, LEG, sh)
  leg(18, 16, -0.4, LEG, -sh)
  leg(25, 16, 1, LEG, sh)
  if (S >= 2) for (const [lx, ly] of [[8, 12.5], [15, 12], [23, 11.5]]) img.set(...P(lx, ly), LEG_L) // leg-joint glints

  if (!back) {
    // ── head front: mandible pincers, eye cluster, antennae ──
    // snapping pincers reaching forward-left
    img.line(...P(6, 13), ...P(1.5, 10.5), MAND, Math.max(1, Math.round(1.8 * S)))
    img.line(...P(1.5, 10.5), ...P(2.5, 8.6), MAND, Math.max(1, Math.round(1.2 * S)))
    img.line(...P(6, 15.5), ...P(1.2, 17), MAND, Math.max(1, Math.round(1.8 * S)))
    img.line(...P(1.2, 17), ...P(2.4, 18.6), MAND, Math.max(1, Math.round(1.2 * S)))
    if (S >= 2) { img.set(...P(2, 9.6), MAND_L); img.set(...P(1.8, 17.6), MAND_L) } // horn glints
    // beady red eye cluster on the head plate
    img.ellipse(...P(7.5, 11), 1.4 * S, 1.3 * S, CHIT_DD)
    img.ellipse(...P(7.5, 11), 0.9 * S, 0.8 * S, EYE)
    img.ellipse(...P(9.6, 9.6), 0.8 * S, 0.8 * S, EYE)
    if (S >= 2) {
      img.ellipse(...P(6, 9.4), 0.6 * S, 0.6 * S, EYE)
      img.set(...P(7.2, 10.6), [255, 220, 200, 255]) // catch-light
    }
    // antennae sweeping back
    img.line(...P(7, 8.5), ...P(3, 3.5), LEG, Math.max(1, Math.round(S)))
    img.line(...P(9, 8), ...P(6.5, 2.5), LEG, Math.max(1, Math.round(S)))
    img.set(...P(3, 3.5), CHIT_L); img.set(...P(6.5, 2.5), CHIT_L)
  } else {
    // ── back view: rear shell plate, spiracle dots, folded pincer tips only ──
    img.ellipse(...P(8.5, 13), 5.6 * S, 5 * S, PLATE)     // head segment from behind
    img.ellipse(...P(8.5, 10.5), 4.6 * S, 2 * S, CHIT_L)  // lit crown, featureless
    img.speckle(rnd, CHIT_D, 0.12, 4 * S, 9 * S, 13 * S, 17 * S)
    // spiracle breathing pores along the flank
    for (let i = 0; i < 4; i++) img.set(...P(12 + i * 5.4, 15.5), CHIT_DD)
  }

  img.outline(OUT)
  return img
}

export const sprites = [
  { name: 'monster-crawler', draw: draw(false, false) },
  { name: 'monster-crawler-walk', draw: draw(true, false) },
  { name: 'monster-crawler-back', draw: draw(false, true) }
]
