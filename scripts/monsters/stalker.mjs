/**
 * FOREST STALKER — a lean, low-slung woodland predator: moss-dappled olive
 * fur, a long whip tail, tall alert ears, a narrow muzzle and pale green
 * night-eyes. Built for ambush — legs coiled, spine arched, leaf-shadow
 * dapples across the coat. Faces LEFT, feet on the bottom edge. Walk frame
 * strides; back frame shows the arched spine, dapples and tail — no face.
 */
import { Img, hex, shade, mix, mulberry32 } from '../lib/spritegen.mjs'

const FUR = hex('#6a6a44')       // olive-brown coat
const FUR_D = hex('#46482c')     // shadowed coat
const FUR_DD = shade(hex('#46482c'), 0.66)
const FUR_L = hex('#949160')     // lit coat
const DAPPLE = hex('#3c5232')    // mossy leaf-shadow dapples
const DAPPLE_L = hex('#7c9454')  // lit moss dapple
const BELLY = hex('#a8a284')     // pale underside
const EYE = hex('#b8e858')       // pale green night-eye
const TEETH = hex('#e8e0c8')
const MOUTH = hex('#181008')
const NOSE = hex('#141210')
const OUT = [16, 18, 10, 255]

const draw = (walk, back) => (S) => {
  const W = 42 * S, H = 26 * S
  const img = new Img(W, H)
  const rnd = mulberry32(walk ? 4311 : back ? 4312 : 4310)
  const P = (x, y) => [x * S, y * S]
  const sh = walk ? 2.4 * S : 0

  // ── long whip tail, curling up and back ──
  const tail = [[32, 11], [37, 9], [40, 6.5], [40.5, 4]]
  for (let i = 0; i < tail.length - 1; i++) {
    img.line(...P(...tail[i]), ...P(...tail[i + 1]), i < 2 ? FUR_D : FUR, Math.max(1, Math.round((2.4 - i * 0.5) * S)))
  }
  img.set(...P(40.5, 3.6), FUR_L) // pale tail tip

  // ── far-side legs (dark, slender but coiled) ──
  const leg = (hx, c, swing) => {
    img.line(hx, 15 * S, hx + 1.4 * S + swing * 0.4, 20 * S, c, Math.max(2, Math.round(2.6 * S)))
    img.line(hx + 1.4 * S + swing * 0.4, 20 * S, hx - 0.6 * S + swing, 25.2 * S, c, Math.max(1, Math.round(1.9 * S)))
    img.ellipse(hx - 0.6 * S + swing, 25.4 * S, 1.8 * S, 0.8 * S, shade(c, 0.85))
  }
  leg(29 * S, FUR_DD, -sh)
  leg(12 * S, FUR_DD, sh)

  // ── low-slung arched torso ──
  img.ellipse(...P(21, 12.5), 12 * S, 5.6 * S, FUR)
  img.ellipse(...P(14, 11), 7 * S, 5 * S, FUR)             // chest
  img.ellipse(...P(27, 10.5), 7 * S, 4.6 * S, FUR)         // arched haunch
  if (!back) img.ellipse(...P(19, 16.2), 9 * S, 2.4 * S, BELLY)
  else img.ellipse(...P(23, 15.5), 9 * S, 2.8 * S, FUR_D)
  img.ellipse(...P(22, 7.6), 9 * S, 2 * S, FUR_L)          // lit spine line
  img.speckle(rnd, FUR_D, 0.14, 7 * S, 6 * S, 36 * S, 19 * S)
  img.speckle(rnd, FUR_L, 0.07, 8 * S, 6 * S, 34 * S, 13 * S)

  // ── moss dapples — irregular leaf-shadow rosettes across the coat ──
  for (let i = 0; i < 9; i++) {
    const dx = 10 + rnd() * 24, dy = 8 + rnd() * 7
    img.ellipse(...P(dx, dy), (1 + rnd() * 0.9) * S, (0.8 + rnd() * 0.7) * S, DAPPLE)
    if (S >= 2 && rnd() < 0.6) img.set(...P(dx - 0.6, dy - 0.5), DAPPLE_L)
  }

  // ── near-side legs (lit) ──
  leg(27 * S, FUR, sh)
  leg(10.5 * S, FUR, -sh)

  if (!back) {
    // ── narrow wedge head, tall alert ears ──
    img.ellipse(...P(7.5, 8.5), 4.6 * S, 3.8 * S, FUR)
    img.ellipse(...P(4, 10), 3.6 * S, 2.2 * S, FUR)        // narrow muzzle
    img.ellipse(...P(7.5, 6.8), 3.6 * S, 1.7 * S, FUR_L)   // lit brow
    // tall ambush ears
    img.tri(...P(9.6, 5.8), ...P(11.4, 1.6), ...P(12.2, 6.2), FUR_D)
    img.tri(...P(6.8, 5.4), ...P(8, 1.2), ...P(9.2, 5.8), FUR)
    if (S >= 2) { img.tri(...P(7.4, 4.6), ...P(8.1, 2.2), ...P(8.7, 4.9), FUR_DD) } // inner ear
    // slim jaw with a hint of fang
    img.tri(...P(1, 10.8), ...P(7.5, 10.4), ...P(7.5, 12), MOUTH)
    img.tri(...P(2.4, 10.6), ...P(2.9, 11.6), ...P(3.4, 10.6), TEETH)
    img.tri(...P(4.4, 11.8), ...P(4.9, 10.9), ...P(5.4, 11.8), TEETH)
    img.ellipse(...P(1.4, 9.8), 0.9 * S, 0.8 * S, NOSE)
    // pale green night-eye, narrowed
    img.ellipse(...P(8.2, 7.6), 1.3 * S, 1 * S, MOUTH)
    img.ellipse(...P(8.2, 7.6), 0.8 * S, 0.6 * S, EYE)
    if (S >= 2) {
      img.set(...P(7.8, 7.3), [235, 255, 210, 255])
      img.set(...P(3, 9.4), FUR_L) // muzzle sheen
    }
  } else {
    // ── back view: narrow skull-back, ear cones, dappled nape ──
    img.ellipse(...P(8.5, 8), 4.2 * S, 3.6 * S, FUR_D)
    img.tri(...P(10, 5.6), ...P(11.6, 1.8), ...P(12.6, 6), FUR_DD)
    img.tri(...P(6.6, 5.2), ...P(7.8, 1.4), ...P(9, 5.6), FUR_D)
    img.ellipse(...P(8.5, 6.4), 3.2 * S, 1.4 * S, FUR)
    img.speckle(rnd, DAPPLE, 0.1, 5 * S, 5 * S, 13 * S, 11 * S)
  }

  img.outline(OUT)
  return img
}

export const sprites = [
  { name: 'monster-stalker', draw: draw(false, false) },
  { name: 'monster-stalker-walk', draw: draw(true, false) },
  { name: 'monster-stalker-back', draw: draw(false, true) }
]
