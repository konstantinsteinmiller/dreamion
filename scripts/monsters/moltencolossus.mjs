/**
 * MOLTEN COLOSSUS — the Caldera's boss: a volcano given legs. Black basalt
 * crust plates float on a body of LIVE MAGMA — every seam, joint and fracture
 * blazes orange-white, lava drools from the fists and its throat, and the
 * crown of its head is an open caldera venting flame. Boss-scale biped.
 * Faces LEFT. Walk frame swings the fists + leans the vent flames; back frame
 * is crust plates over a glowing spine-seam — no face, no furnace maw.
 */
import { Img, hex, shade, mix, mulberry32 } from '../lib/spritegen.mjs'

const CRUST = hex('#332a2c')     // basalt crust
const CRUST_D = hex('#201a1c')
const CRUST_DD = shade(hex('#201a1c'), 0.6)
const CRUST_L = hex('#544648')   // lit crust edge
const MAGMA = hex('#ff7a1a')     // live magma
const MAGMA_D = hex('#b83a12')   // cooling magma
const MAGMA_H = hex('#ffcf3a')   // hot magma
const WHITE = hex('#fff0c2')     // white-hot core
const OUT = [12, 6, 6, 255]

// a glowing fracture seam between crust plates
const seam = (img, S, pts, hot) => {
  const P = (x, y) => [x * S, y * S]
  for (let i = 0; i < pts.length - 1; i++) {
    img.line(...P(...pts[i]), ...P(...pts[i + 1]), MAGMA_D, Math.max(1, Math.round(1.6 * S)))
    img.line(...P(...pts[i]), ...P(...pts[i + 1]), hot ? MAGMA_H : MAGMA, Math.max(1, Math.round(S * 0.8)))
  }
}

const draw = (walk, back) => (S) => {
  const W = 56 * S, H = 48 * S
  const img = new Img(W, H)
  const rnd = mulberry32(walk ? 5411 : back ? 5412 : 5410)
  const P = (x, y) => [x * S, y * S]
  const sh = walk ? 1.8 * S : 0

  // ── magma-jointed basalt legs ──
  const leg = (x, c, swing) => {
    img.rect(x + swing, 32 * S, 9.5 * S, 14 * S, c)
    img.rect(x + swing, 32 * S, 2.4 * S, 13.4 * S, shade(c, 1.25))
    img.rect(x + 7 * S + swing, 32 * S, 2.5 * S, 14 * S, shade(c, 0.7))
    // the knee is a glowing magma joint between crust plates
    img.line(x + 0.5 * S + swing, 38.5 * S, x + 9 * S + swing, 39.2 * S, MAGMA, Math.max(1, Math.round(1.2 * S)))
    if (S >= 2) img.line(x + 2 * S + swing, 38.7 * S, x + 7 * S + swing, 39 * S, MAGMA_H, 1)
    img.rect(x - 1 * S + swing, 44.8 * S, 11.5 * S, 2.4 * S, CRUST_DD) // slab foot
    // lava squeezing out under the footfall
    img.ellipse(x + 4.5 * S + swing, 47.2 * S, 5 * S, 0.9 * S, MAGMA_D)
    if (S >= 2) img.set(x + 3 * S + swing, 47 * S, MAGMA)
  }
  leg(31 * S, CRUST_D, -sh)
  leg(15 * S, CRUST, sh)

  // ── mountainous crusted torso over a magma heart ──
  img.ellipse(...P(29, 25), 16 * S, 13 * S, CRUST)
  img.ellipse(...P(20, 16), 10 * S, 9 * S, CRUST)
  img.ellipse(...P(38, 17), 9 * S, 8 * S, CRUST)
  img.ellipse(...P(29, 32), 13 * S, 5 * S, CRUST_D)
  img.ellipse(...P(27, 12.6), 12 * S, 3.2 * S, CRUST_L)
  img.speckle(rnd, CRUST_D, 0.14, 12 * S, 11 * S, 48 * S, 38 * S)
  img.speckle(rnd, CRUST_L, 0.06, 13 * S, 11 * S, 46 * S, 22 * S)

  // ── the MAGMA SEAM NETWORK — crust plates outlined in fire ──
  seam(img, S, [[19, 14], [23, 19], [21, 25], [24, 30]], false)
  seam(img, S, [[29, 13], [31, 19], [29, 25]], true)
  seam(img, S, [[37, 15], [39, 21], [37, 27]], false)
  seam(img, S, [[23, 19], [30, 21], [37, 21]], false)
  seam(img, S, [[24, 30], [30, 29], [36, 30]], true)
  // the exposed MAGMA HEART where three plates fail to meet
  if (!back) {
    img.ellipse(...P(27, 23), 3.4 * S, 3 * S, MAGMA)
    img.ellipse(...P(26.6, 22.6), 1.8 * S, 1.6 * S, WHITE)
    if (S >= 2) img.ellipse(...P(27, 25), 2.6 * S, 0.8 * S, MAGMA_H)
  } else {
    // back: the spine is one long white-hot master seam
    seam(img, S, [[28, 12], [30, 20], [28, 28], [30, 33]], true)
    if (S >= 2) img.line(...P(29, 15), ...P(29.5, 25), WHITE, 1)
  }

  // ── far arm: crusted pillar, magma elbow, dripping fist ──
  const armSw = walk ? 2.4 * S : 0
  img.line(...P(42, 19), 48 * S, 32 * S + armSw, CRUST_D, Math.max(4, Math.round(6 * S)))
  img.line(...P(44, 24), 46 * S, 26 * S + armSw / S, MAGMA, Math.max(1, Math.round(S * 0.9))) // elbow seam
  img.ellipse(48 * S, 34.5 * S + armSw, 5.5 * S, 5 * S, CRUST_D)
  img.line(48 * S, 38 * S + armSw, 48 * S, 41 * S + armSw, MAGMA, Math.max(1, Math.round(1.2 * S))) // lava drip
  img.set(48 * S, 41.6 * S + armSw, MAGMA_H)

  // ── the CALDERA CROWN: the head vents flame from an open crater ──
  const crownX = back ? 17 : 16
  img.ellipse(...P(crownX, 13.5), 6.5 * S, 5.6 * S, CRUST)
  img.ellipse(...P(crownX + 0.5, 16.5), 5 * S, 2.6 * S, CRUST_D)
  // crater rim + venting flames (lean back on the walk)
  const lean = walk ? 1 : 0
  img.ellipse(...P(crownX, 9.6), 4.6 * S, 1.6 * S, CRUST_L)      // crater rim
  img.ellipse(...P(crownX, 9.8), 3.2 * S, 1 * S, MAGMA)          // lava pool in the crater
  for (let i = 0; i < 3; i++) {
    const fx = crownX - 2.4 + i * 2.2
    const h = 5.5 - Math.abs(1 - i) * 1.6
    img.tri(...P(fx, 9.2), ...P(fx + 1 + lean, 9.2 - h), ...P(fx + 2, 9.2), i === 1 ? MAGMA : MAGMA_D)
    img.tri(...P(fx + 0.5, 9.2), ...P(fx + 1 + lean * 0.7, 9.2 - h * 0.55), ...P(fx + 1.5, 9.2), i === 1 ? WHITE : MAGMA_H)
  }
  if (S >= 4) { img.set(...P(crownX + 4, 5), MAGMA_H); img.set(...P(crownX - 3.4, 6), MAGMA_D) } // flying sparks

  if (!back) {
    // ── the face: a heavy brow ledge over a FURNACE MAW ──
    img.rect((crownX - 5.5) * S, 12 * S, 9 * S, 1.4 * S, CRUST_DD) // brow ledge
    img.ellipse(...P(crownX - 3.4, 13.6), 1.5 * S, 1.2 * S, CRUST_DD)
    img.ellipse(...P(crownX - 3.4, 13.6), 0.9 * S, 0.7 * S, MAGMA_H) // eye
    img.ellipse(...P(crownX + 0.6, 13.4), 1.3 * S, 1.1 * S, CRUST_DD)
    img.ellipse(...P(crownX + 0.6, 13.4), 0.8 * S, 0.6 * S, MAGMA_H)
    if (S >= 2) { img.set(...P(crownX - 3.4, 13.3), WHITE); img.set(...P(crownX + 0.6, 13.1), WHITE) }
    // the furnace maw: a wide glowing rift with crust teeth
    img.tri(...P(crownX - 6, 16.4), ...P(crownX + 2.5, 15.8), ...P(crownX + 2.5, 18.2), MAGMA)
    img.line(...P(crownX - 5, 16.6), ...P(crownX + 2, 16.9), MAGMA_H, Math.max(1, Math.round(S * 0.8)))
    for (let k = 0; k < 4; k++) {
      const tx = crownX - 4.6 + k * 1.8
      img.tri(...P(tx, 15.9), ...P(tx + 0.5, 17.1), ...P(tx + 1, 15.9), CRUST_D) // crust teeth against the glow
    }
    // lava drooling off the chin
    img.line(...P(crownX - 3, 18.3), ...P(crownX - 3, 20.6), MAGMA, Math.max(1, Math.round(S * 0.9)))
    img.set(...P(crownX - 3, 21.2), MAGMA_H)
    // ── near arm: raised crusted fist, knuckle seams aglow, dripping ──
    img.line(...P(22, 19), 8 * S - armSw, 33 * S, CRUST, Math.max(4, Math.round(7 * S)))
    img.ellipse(7.5 * S - armSw, 35.5 * S, 6.5 * S, 5.6 * S, CRUST)
    img.ellipse(6 * S - armSw, 33 * S, 3.4 * S, 2.2 * S, CRUST_L)
    img.line(3.5 * S - armSw, 34.5 * S, 10.5 * S - armSw, 35 * S, MAGMA, Math.max(1, Math.round(S * 0.8))) // knuckle seam
    img.line(6.5 * S - armSw, 40.5 * S, 6.5 * S - armSw, 43 * S, MAGMA_D, Math.max(1, Math.round(S)))
    img.set(6.5 * S - armSw, 43.6 * S, MAGMA)
  } else {
    // ── back view: crusted skull-back, crater rim from behind, no face ──
    img.speckle(rnd, CRUST_DD, 0.12, 12 * S, 10 * S, 23 * S, 18 * S)
    // near arm from behind
    img.line(...P(22, 19), 9 * S - armSw, 33 * S, CRUST_D, Math.max(4, Math.round(7 * S)))
    img.ellipse(8.5 * S - armSw, 35.5 * S, 6.5 * S, 5.6 * S, CRUST_D)
    seam(img, S, [[7 - armSw / S, 33], [10 - armSw / S, 36]], false)
  }

  img.outline(OUT)
  return img
}

export const sprites = [
  { name: 'monster-moltencolossus', draw: draw(false, false) },
  { name: 'monster-moltencolossus-walk', draw: draw(true, false) },
  { name: 'monster-moltencolossus-back', draw: draw(false, true) }
]
