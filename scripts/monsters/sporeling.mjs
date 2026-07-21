/**
 * SPORELING — the Mycelium Deeps' skittering fungal pup: a small four-legged
 * fungus-beast, its head one big lavender mushroom cap with gills beneath,
 * pale mycelium-fuzz body, thin stalk legs and little puffball growths along
 * the back that leak spore motes. Faces LEFT, feet on the bottom edge. Walk
 * frame scurries; back frame is cap-back + puffballs, no gills, no eyes.
 */
import { Img, hex, shade, mix, mulberry32 } from '../lib/spritegen.mjs'

const CAP = hex('#8a6a9e')       // lavender mushroom cap
const CAP_D = hex('#5c4470')     // cap shadow
const CAP_L = hex('#b492c6')     // lit cap
const CAP_SPOT = hex('#e8ddf0')  // pale cap spots
const BODY = hex('#c9c2a8')      // pale mycelium body
const BODY_D = hex('#948e74')
const BODY_L = hex('#e8e2c8')
const GILL = hex('#d8c8a0')      // gill lamellae
const GILL_D = hex('#a08c62')
const STALK = hex('#b0a684')     // stalk legs
const SPORE = hex('#cdb2e0')     // drifting spore motes
const EYE = hex('#54e0b0')       // eerie teal pinprick eyes
const OUT = [24, 18, 26, 255]

const draw = (walk, back) => (S) => {
  const W = 32 * S, H = 26 * S
  const img = new Img(W, H)
  const rnd = mulberry32(walk ? 4611 : back ? 4612 : 4610)
  const P = (x, y) => [x * S, y * S]
  const sh = walk ? 1.8 * S : 0

  // ── thin stalk legs (far pair) ──
  const leg = (hx, c, swing) => {
    img.line(hx, 17 * S, hx - 0.6 * S + swing, 21.5 * S, c, Math.max(1, Math.round(1.6 * S)))
    img.line(hx - 0.6 * S + swing, 21.5 * S, hx - 1 * S + swing, 25.2 * S, c, Math.max(1, Math.round(1.3 * S)))
    img.ellipse(hx - 1 * S + swing, 25.4 * S, 1.4 * S, 0.6 * S, shade(c, 0.8)) // splayed root-toes
  }
  leg(23 * S, shade(STALK, 0.72), -sh)
  leg(13 * S, shade(STALK, 0.72), sh)

  // ── fuzzy mycelium body ──
  img.ellipse(...P(18, 14.5), 9 * S, 5.6 * S, BODY)
  img.ellipse(...P(18, 17.8), 7.5 * S, 2.6 * S, BODY_D)   // shadowed underside
  img.ellipse(...P(18, 11.6), 7 * S, 2.2 * S, BODY_L)     // lit back
  img.speckle(rnd, BODY_D, 0.16, 10 * S, 9 * S, 27 * S, 19 * S) // fuzz
  img.speckle(rnd, BODY_L, 0.1, 11 * S, 9 * S, 26 * S, 14 * S)
  // mycelium threads trailing off the belly
  for (let i = 0; i < 4; i++) {
    const tx = 13 + i * 3
    img.line(...P(tx, 19.4), ...P(tx - 0.8, 21.4 + (i % 2)), mix(BODY, BODY_L, 0.4), 1)
  }

  // ── puffball growths along the spine, leaking spores ──
  for (let i = 0; i < 4; i++) {
    const bx = 13.5 + i * 3.4
    const r = 1.5 - i * 0.15
    img.ellipse(...P(bx, 10.4 - r * 0.4), r * S, r * 0.9 * S, i % 2 ? CAP : CAP_D)
    if (S >= 2) img.set(...P(bx - 0.4, 9.8 - r * 0.4), CAP_L)
  }
  // drifting spore motes above the back
  for (let i = 0; i < 6; i++) {
    const mx = 12 + rnd() * 14, my = 4.5 + rnd() * 4
    img.set(...P(mx, my), SPORE)
    if (S >= 2 && rnd() < 0.5) img.set(...P(mx + 0.6, my - 0.6), mix(SPORE, [255, 255, 255, 255], 0.4))
  }

  // ── near stalk legs ──
  leg(22 * S, STALK, sh)
  leg(11.5 * S, STALK, -sh)

  // ── the HEAD: one big tilted mushroom cap ──
  if (!back) {
    // gill underside first (visible below the cap rim)
    img.ellipse(...P(7.5, 10.6), 5.4 * S, 2.4 * S, GILL)
    for (let k = 0; k < 6; k++) {
      img.line(...P(3.4 + k * 1.5, 11.6), ...P(7.5, 9.6), GILL_D, 1) // radial gill lamellae
    }
    // cap dome over it, tilted forward-left
    img.ellipse(...P(7.5, 7.6), 6.4 * S, 4.2 * S, CAP)
    img.ellipse(...P(6.5, 5.8), 5 * S, 2.2 * S, CAP_L)
    img.ellipse(...P(10, 9), 3 * S, 1.6 * S, CAP_D)
    // pale cap spots
    for (const [sx2, sy2, r] of [[4.5, 6.5, 1.1], [8.5, 5.4, 0.9], [10.6, 7, 0.7], [6.2, 8.4, 0.6]]) {
      img.ellipse(...P(sx2, sy2), r * S, r * 0.8 * S, CAP_SPOT)
    }
    // eerie teal pinprick eyes glowing in the gill shadow
    img.set(...P(5.2, 10.6), EYE)
    img.set(...P(7.6, 10.9), EYE)
    if (S >= 2) {
      img.ellipse(...P(5.2, 10.6), 0.5 * S, 0.4 * S, EYE)
      img.ellipse(...P(7.6, 10.9), 0.5 * S, 0.4 * S, EYE)
      img.set(...P(5, 10.4), [220, 255, 240, 255])
    }
  } else {
    // ── back view: the cap from behind — dome + spots, NO gills, NO eyes ──
    img.ellipse(...P(8, 8.6), 6.2 * S, 4.6 * S, CAP)
    img.ellipse(...P(8, 6.6), 5 * S, 2.2 * S, CAP_L)
    img.ellipse(...P(8, 11), 5 * S, 1.8 * S, CAP_D)
    for (const [sx2, sy2, r] of [[5.5, 7.5, 1], [9.5, 6.2, 0.8], [10.8, 8.6, 0.6]]) {
      img.ellipse(...P(sx2, sy2), r * S, r * 0.8 * S, CAP_SPOT)
    }
    img.speckle(rnd, CAP_D, 0.1, 3 * S, 5 * S, 13 * S, 12 * S)
  }

  img.outline(OUT)
  return img
}

export const sprites = [
  { name: 'monster-sporeling', draw: draw(false, false) },
  { name: 'monster-sporeling-walk', draw: draw(true, false) },
  { name: 'monster-sporeling-back', draw: draw(false, true) }
]
