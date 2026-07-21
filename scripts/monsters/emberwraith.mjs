/**
 * EMBER WRAITH — the Caldera's burning ghost: a floating, legless spirit whose
 * hooded upper body is woven from smoke and cinders, trailing away into a
 * tapering wisp of flame above the ground. Inside the hood burns a white-hot
 * void; ember flecks stream off it. Faces LEFT, hovering (the wisp tail nearly
 * touches the bottom edge). Walk frame sways the wisp + leans the flames; back
 * frame is the smoke-hood and cinder shoulders from behind — no face-fire.
 */
import { Img, hex, shade, mix, mulberry32 } from '../lib/spritegen.mjs'

const SMOKE = hex('#4a3a3c')     // charred smoke body
const SMOKE_D = hex('#2e2224')
const SMOKE_DD = shade(hex('#2e2224'), 0.6)
const SMOKE_L = hex('#6e5a58')   // lit smoke curl
const CINDER = hex('#8a4a2e')    // cinder crust
const FLAME = hex('#ff8c26')
const FLAME_D = hex('#c2481a')
const FLAME_C = hex('#ffd23a')
const HOT = hex('#fff2c8')       // white-hot face void
const OUT = [14, 8, 8, 255]

const draw = (walk, back) => (S) => {
  const W = 34 * S, H = 44 * S
  const img = new Img(W, H)
  const rnd = mulberry32(walk ? 5011 : back ? 5012 : 5010)
  const P = (x, y) => [x * S, y * S]
  const sw = walk ? 1.6 : 0 // wisp sway on the move

  // ── the tapering flame wisp (bottom half — it has NO legs) ──
  const wisp = [[17, 24], [15 + sw, 29], [18 - sw, 34], [15 + sw * 0.6, 39], [16, 42.5]]
  for (let i = 0; i < wisp.length - 1; i++) {
    const t = 7 - i * 1.6
    img.line(...P(...wisp[i]), ...P(...wisp[i + 1]), i < 2 ? SMOKE : FLAME_D, Math.max(1, Math.round(t * S)))
  }
  // inner flame core of the wisp
  for (let i = 1; i < wisp.length - 1; i++) {
    img.line(...P(...wisp[i]), ...P(...wisp[i + 1]), i < 2 ? FLAME : FLAME_C, Math.max(1, Math.round((3.4 - i * 0.8) * S)))
  }
  img.set(...P(16, 42.8), FLAME_C) // hot tail tip

  // ── flame skirts licking off the waist ──
  for (let i = 0; i < 5; i++) {
    const bx = 11 + i * 3
    img.tri(...P(bx, 25), ...P(bx + 1 - sw * 0.4, 29.5 + (i % 2) * 1.4), ...P(bx + 2, 25), i % 2 ? FLAME : FLAME_D)
    if (S >= 2) img.tri(...P(bx + 0.5, 25), ...P(bx + 1 - sw * 0.3, 27.6), ...P(bx + 1.5, 25), FLAME_C)
  }

  // ── smoke-and-cinder torso ──
  img.ellipse(...P(15, 18), 8.5 * S, 8 * S, SMOKE)
  img.ellipse(...P(16, 12), 7.5 * S, 5 * S, SMOKE)          // hooded shoulders
  img.ellipse(...P(15.5, 9.4), 6 * S, 2.2 * S, SMOKE_L)     // lit hood crown
  img.ellipse(...P(14, 23), 7 * S, 3.4 * S, SMOKE_D)
  img.speckle(rnd, SMOKE_D, 0.16, 7 * S, 8 * S, 25 * S, 26 * S)
  img.speckle(rnd, SMOKE_L, 0.07, 8 * S, 8 * S, 24 * S, 16 * S)
  // cinder crust cracks glowing on the shoulders
  const seams = back ? [[[13, 12], [16, 15]], [[19, 13], [21, 16]]] : [[[18, 12], [21, 15]], [[11, 13], [13, 16.5]]]
  for (const s2 of seams) {
    img.line(...P(...s2[0]), ...P(...s2[1]), CINDER, Math.max(1, Math.round(S * 0.9)))
    if (S >= 2) img.line(...P(s2[0][0] + 0.3, s2[0][1] + 0.3), ...P(s2[1][0] + 0.3, s2[1][1] + 0.3), FLAME_D, 1)
  }

  // ── ember flecks streaming upward off the shape ──
  for (let i = 0; i < 8; i++) {
    const ex = 6 + rnd() * 22, ey = 3 + rnd() * 16
    img.set(...P(ex, ey), rnd() < 0.5 ? FLAME : FLAME_C)
    if (S >= 4 && rnd() < 0.5) img.set(...P(ex + 0.5, ey - 0.7), FLAME_D)
  }

  if (!back) {
    // ── the HOOD FACE: a deep cowl with a white-hot burning void inside ──
    img.ellipse(...P(10.5, 10.5), 5 * S, 4.6 * S, SMOKE_D)  // cowl
    img.ellipse(...P(9.5, 11), 3.6 * S, 3.4 * S, FLAME_D)   // fire void rim
    img.ellipse(...P(9.2, 11), 2.6 * S, 2.6 * S, FLAME)
    img.ellipse(...P(9, 11), 1.6 * S, 1.7 * S, HOT)         // white-hot core
    // two darker "eye" wells INSIDE the fire (hot coals, not real eyes)
    img.set(...P(8, 10.2), FLAME_D)
    img.set(...P(10.4, 10), FLAME_D)
    if (S >= 2) {
      img.ellipse(...P(9, 12.8), 1.4 * S, 0.6 * S, FLAME_C) // mouthless heat shimmer
      img.set(...P(6.6, 11.5), FLAME)                        // spill onto the cowl rim
    }
    // ── reaching smoke arms ending in flame talons ──
    img.line(...P(12, 15.5), ...P(5.5, 19), SMOKE, Math.max(2, Math.round(2.8 * S)))
    for (let k = 0; k < 3; k++) {
      img.line(...P(5.5, 19), ...P(2.4 + k * 0.9, 21 + k * 0.9), FLAME, Math.max(1, Math.round(S * 0.8)))
      if (S >= 2) img.set(...P(2 + k * 0.9, 21.6 + k * 0.9), FLAME_C)
    }
    img.line(...P(19, 15.5), ...P(23.5, 20.5), SMOKE_DD, Math.max(2, Math.round(2.4 * S)))
    img.tri(...P(23, 20), ...P(25.6, 23), ...P(22.4, 22.4), FLAME_D) // far flame hand
  } else {
    // ── back view: the cowl from behind — layered smoke folds, NO fire void ──
    img.ellipse(...P(11.5, 10.5), 4.8 * S, 4.4 * S, SMOKE_D)
    img.ellipse(...P(11.5, 8.6), 4 * S, 2 * S, SMOKE_L)
    img.ellipse(...P(11.5, 12), 3.6 * S, 2.2 * S, SMOKE_DD) // hood back-fold
    img.speckle(rnd, SMOKE_DD, 0.12, 7 * S, 7 * S, 16 * S, 14 * S)
    // both arms trail away as smoke
    img.line(...P(8.5, 15.5), ...P(4.5, 19.5), SMOKE_D, Math.max(2, Math.round(2.6 * S)))
    img.line(...P(19, 15.5), ...P(23, 20.5), SMOKE_DD, Math.max(2, Math.round(2.4 * S)))
    if (S >= 2) { img.set(...P(4, 20.2), FLAME_D); img.set(...P(23.6, 21.2), FLAME_D) } // talon glints only
  }

  img.outline(OUT)
  return img
}

export const sprites = [
  { name: 'monster-emberwraith', draw: draw(false, false) },
  { name: 'monster-emberwraith-walk', draw: draw(true, false) },
  { name: 'monster-emberwraith-back', draw: draw(false, true) }
]
