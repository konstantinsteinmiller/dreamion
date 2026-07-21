/**
 * HELLHOUND — a coal-black abyssal hound wreathed in fire: charcoal hide over
 * glowing ember seams, a burning mane of flame licking off the neck and spine,
 * furnace-orange eyes and a maw lit from inside. Faces LEFT, feet on the
 * bottom edge. Walk frame strides + flames lean back; back frame shows the
 * flame ridge, ember seams and haunches — no face, no glowing maw.
 */
import { Img, hex, shade, mix, mulberry32 } from '../lib/spritegen.mjs'

const COAL = hex('#26221f')      // coal-black hide
const COAL_D = shade(hex('#26221f'), 0.62)
const COAL_L = hex('#453d38')    // lit charcoal
const EMBER = hex('#ff7a22')     // ember seam glow
const EMBER_D = hex('#b8481a')   // deep ember
const FLAME = hex('#ffb23a')     // flame body
const FLAME_C = hex('#ffe89a')   // hot flame core
const EYE = hex('#ffcf4a')
const TEETH = hex('#f2e6c8')
const MAW = hex('#ff5a1a')       // maw lit from inside
const OUT = [12, 8, 6, 255]

const draw = (walk, back) => (S) => {
  const W = 42 * S, H = 30 * S
  const img = new Img(W, H)
  const rnd = mulberry32(walk ? 4411 : back ? 4412 : 4410)
  const P = (x, y) => [x * S, y * S]
  const sh = walk ? 2.2 * S : 0
  const lean = walk ? 0.8 : 0 // flames trail back on the run

  // ── burning tail: a flame trail rather than fur ──
  img.line(...P(32, 13), ...P(38, 10), COAL, Math.max(2, Math.round(2.6 * S)))
  img.tri(...P(36, 11.5), ...P(41 + lean, 7), ...P(38, 12.5), FLAME)
  img.tri(...P(37, 11), ...P(40 + lean, 8.5), ...P(38.5, 12), FLAME_C)

  // ── far-side legs (near-black) ──
  const leg = (hx, c, swing) => {
    img.line(hx, 18 * S, hx - 0.8 * S + swing, 24 * S, c, Math.max(2, Math.round(3 * S)))
    img.line(hx - 0.8 * S + swing, 24 * S, hx - 1.4 * S + swing, 29 * S, c, Math.max(2, Math.round(2.2 * S)))
    img.ellipse(hx - 1.4 * S + swing, 29.2 * S, 2 * S, 0.9 * S, shade(c, 0.8))
    if (S >= 2) img.set(hx - 1.4 * S + swing, 28.2 * S, EMBER_D) // ember-lit fetlock
  }
  leg(30 * S, COAL_D, -sh)
  leg(13 * S, COAL_D, sh)

  // ── torso: lean, wolfish, coal-black ──
  img.ellipse(...P(22, 15), 12 * S, 6.4 * S, COAL)
  img.ellipse(...P(14, 12.5), 7.5 * S, 6 * S, COAL)       // chest
  img.ellipse(...P(28, 12.5), 7 * S, 5 * S, COAL)         // haunch
  img.ellipse(...P(21, 9.4), 9 * S, 2 * S, COAL_L)        // lit spine
  img.ellipse(...P(21, 19.5), 9 * S, 2.6 * S, COAL_D)     // sooty underside
  img.speckle(rnd, COAL_D, 0.14, 8 * S, 8 * S, 36 * S, 22 * S)
  img.speckle(rnd, COAL_L, 0.07, 9 * S, 8 * S, 34 * S, 16 * S)

  // ── EMBER SEAMS: cracks of inner fire across the flank ──
  const seams = back
    ? [[[24, 11], [27, 14], [26, 17]], [[18, 12], [20, 16]], [[30, 12], [32, 15]]]
    : [[[17, 12], [20, 15], [19, 18]], [[24, 11], [27, 14], [26, 17]], [[29, 12], [31, 15]]]
  for (const seam of seams) {
    for (let i = 0; i < seam.length - 1; i++) {
      img.line(...P(...seam[i]), ...P(...seam[i + 1]), EMBER_D, Math.max(1, Math.round(S * 0.9)))
      if (S >= 2) img.line(...P(seam[i][0] + 0.3, seam[i][1]), ...P(seam[i + 1][0] + 0.3, seam[i + 1][1]), EMBER, 1)
    }
  }

  // ── the BURNING MANE: flames off the crown, neck and shoulders ──
  for (let i = 0; i < 8; i++) {
    const bx = 9 + i * 2.6
    const h = 5.4 - i * 0.45 + (rnd() - 0.5)
    const fl = 8.2 + i * 0.5
    img.tri(...P(bx, fl), ...P(bx + 1 + lean, fl - h), ...P(bx + 2, fl), i % 2 ? FLAME : EMBER)
    img.tri(...P(bx + 0.5, fl), ...P(bx + 1 + lean * 0.7, fl - h * 0.55), ...P(bx + 1.5, fl), FLAME_C)
  }

  // ── near-side legs ──
  leg(28 * S, COAL, sh)
  leg(11 * S, COAL, -sh)

  if (!back) {
    // ── head: lean muzzle, furnace eyes, maw lit from inside ──
    img.ellipse(...P(8, 10.5), 5 * S, 4.2 * S, COAL)
    img.ellipse(...P(4.2, 12.5), 3.8 * S, 2.4 * S, COAL)   // muzzle
    img.ellipse(...P(8, 8.6), 4 * S, 1.8 * S, COAL_L)      // lit brow
    // swept-back horn-like ears
    img.tri(...P(10.4, 7), ...P(14, 4.6), ...P(12.4, 8.4), COAL_D)
    img.tri(...P(8, 6.6), ...P(10.6, 3.6), ...P(10.2, 7.6), COAL)
    // maw: fire inside the open jaw
    img.tri(...P(1, 13), ...P(8.5, 12.2), ...P(8.5, 14.6), MAW)
    img.line(...P(1.5, 13.2), ...P(8, 13.2), EMBER_D, Math.max(1, Math.round(S * 0.8)))
    for (let k = 0; k < 4; k++) {
      const tx = 2 + k * 1.6
      img.tri(...P(tx, 12.4), ...P(tx + 0.5, 13.4), ...P(tx + 1, 12.4), TEETH)
      img.tri(...P(tx + 0.6, 14.4), ...P(tx + 1.1, 13.5), ...P(tx + 1.6, 14.4), TEETH)
    }
    // furnace eye
    img.ellipse(...P(8.6, 9.6), 1.4 * S, 1.1 * S, EMBER_D)
    img.ellipse(...P(8.6, 9.6), 0.8 * S, 0.6 * S, EYE)
    if (S >= 2) {
      img.set(...P(8.3, 9.3), FLAME_C)
      img.set(...P(2, 12), EMBER) // muzzle ember glint
      img.set(...P(10.8, 9.2), shade(EMBER, 0.8)) // glow bleed past the socket
    }
  } else {
    // ── back view: skull-back silhouette between the ear-horns, mane fire ──
    img.ellipse(...P(9, 9.5), 4.6 * S, 4 * S, COAL_D)
    img.tri(...P(11, 6.6), ...P(13.8, 4.2), ...P(12.6, 8), COAL_D)
    img.tri(...P(6.8, 6.2), ...P(9, 3.4), ...P(9.4, 7), COAL)
    img.ellipse(...P(9, 7.4), 3.6 * S, 1.6 * S, COAL_L)
    img.speckle(rnd, COAL_D, 0.12, 5 * S, 6 * S, 14 * S, 13 * S)
    if (S >= 2) { img.set(...P(7.5, 11), EMBER_D); img.set(...P(10.5, 12), EMBER_D) } // nape ember pricks
  }

  img.outline(OUT)
  return img
}

export const sprites = [
  { name: 'monster-hellhound', draw: draw(false, false) },
  { name: 'monster-hellhound-walk', draw: draw(true, false) },
  { name: 'monster-hellhound-back', draw: draw(false, true) }
]
