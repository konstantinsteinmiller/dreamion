/**
 * SLIME KING — a gelatinous BOSS: a colossal wobbling dome of translucent green
 * ooze, a lopsided golden crown sunk into its crown, a bright pulsing core, and
 * the swallowed spoils of a hundred victims suspended in the jelly — bones, a
 * grinning skull, gold coins, a lost sword. A wide grinning maw with a lighter
 * translucent interior and two glossy black eyes, dribbling ooze and glossy
 * surface highlights. Faces LEFT (grin + eyes + crown tilt left). The walk frame
 * squashes the dome + jiggles the debris; the back frame is the dome from behind
 * — crown-back, suspended debris in silhouette, glossy sheen, no face/maw.
 */
import { Img, hex, shade, mix, mulberry32 } from '../lib/spritegen.mjs'

const JELLY = hex('#4a9a52')     // translucent green ooze
const JELLY_D = hex('#2f6e3a')   // shadowed ooze
const JELLY_DD = shade(hex('#2f6e3a'), 0.7) // deep interior
const JELLY_L = hex('#7ac06a')   // lit ooze
const JELLY_LL = hex('#b6e89a')  // bright rim / sheen
const INNER = hex('#8fd67e')     // lighter translucent interior (maw / body core light)
const CORE = hex('#d8ffa0')      // glowing pulsing core
const CORE_C = hex('#ffffff')
const GOLD = hex('#e6b93a')      // crown / coins
const GOLD_L = hex('#ffe27a')
const GOLD_D = hex('#9c7a1e')
const BONE = hex('#d8cfae')      // suspended bones/skull
const BONE_D = hex('#9a9070')
const STEEL = hex('#8f969c')     // suspended sword blade
const STEEL_D = hex('#4c5157')
const EYE = hex('#0e1a10')       // glossy black eye
const EYE_L = hex('#cfeeb0')     // eye catch-light
const MOUTH = hex('#173d1e')     // maw interior (dark translucent)
const OUT = [14, 40, 20, 255]    // dark green outline

const draw = (walk, back) => (S) => {
  const W = 60 * S, H = 52 * S
  const img = new Img(W, H)
  const rnd = mulberry32(walk ? 2202 : back ? 2203 : 2201)
  const P = (x, y) => [x * S, y * S]
  const TH = Math.max(1, Math.round(S))
  const sq = walk ? 2 * S : 0 // squash on the walk frame (wider + shorter)

  // ═══ OOZE PUDDLE the dome sits in (bottom) ═══
  img.ellipse(...P(30, 49), 26 * S + sq, 4 * S, JELLY_D)
  img.ellipse(...P(28, 50), 20 * S, 2 * S, JELLY_DD)
  // dribbles pooling out
  for (const [dx, dl] of [[10, 2], [18, 3], [44, 2.5], [50, 2]]) { img.line(dx * S, 47 * S, dx * S, (47 + dl) * S, JELLY, TH); img.ellipse(dx * S, (48 + dl) * S, 2 * S, 1 * S, JELLY_D) }

  // ═══ THE DOME — a big wobbling translucent blob ═══
  const cy = 30 + sq / S * 0.5
  img.ellipse(30 * S, cy * S, 24 * S + sq, (19 - sq / S) * S, JELLY)         // main body
  img.ellipse(24 * S, (cy - 5) * S, 15 * S, 9 * S, JELLY_L)                  // lit upper-left bulge
  img.ellipse(20 * S, (cy - 9) * S, 8 * S, 4 * S, JELLY_LL)                 // top sheen
  img.ellipse(42 * S, (cy + 4) * S, 12 * S, 8 * S, JELLY_D)                // shadowed far side
  img.ellipse(30 * S, (cy + 10) * S, 20 * S, 6 * S, JELLY_DD)              // shadowed base
  // translucent interior lightening (so it reads as see-through jelly)
  img.ellipse(28 * S, cy * S, 16 * S, 11 * S, mix(JELLY, INNER, 0.35))
  img.speckle(rnd, JELLY_LL, 0.05, 10 * S, (cy - 16) * S, 50 * S, (cy + 6) * S) // suspended bubbles
  img.speckle(rnd, JELLY_DD, 0.05, 12 * S, (cy - 8) * S, 48 * S, (cy + 14) * S)

  // ═══ SUSPENDED SPOILS floating inside the jelly (muted = seen through ooze) ═══
  const jig = walk ? 1 * S : 0
  // a grinning swallowed skull (upper-right, muted)
  img.ellipse(40 * S, (cy - 6) * S + jig, 3.4 * S, 3.2 * S, mix(BONE, JELLY, 0.35))
  img.ellipse(38.6 * S, (cy - 6.4) * S + jig, 0.9 * S, 1 * S, JELLY_DD)     // eye socket
  img.ellipse(41.2 * S, (cy - 6.4) * S + jig, 0.9 * S, 1 * S, JELLY_DD)
  img.rect(38 * S, (cy - 4) * S + jig, 3.2 * S, 0.9 * S, mix(BONE_D, JELLY, 0.4))
  // a lost sword sunk diagonally (right side)
  img.line(46 * S, (cy - 2) * S - jig, 52 * S, (cy + 8) * S - jig, mix(STEEL, JELLY, 0.4), Math.max(1, Math.round(1.4 * S)))
  img.rect(45 * S, (cy - 2.6) * S - jig, 3 * S, 1 * S, mix(GOLD_D, JELLY, 0.4)) // crossguard
  // scattered gold coins (muted gleam)
  for (const [cxi, cyi] of [[34, cy + 8], [22, cy + 6], [44, cy + 2], [16, cy - 2]]) {
    img.ellipse(cxi * S, cyi * S + jig, 1.6 * S, 1.2 * S, mix(GOLD, JELLY, 0.3))
    img.set((cxi - 0.4) * S, (cyi - 0.3) * S + jig, mix(GOLD_L, JELLY, 0.2))
  }
  // a rib/long bone lower-left
  img.line(14 * S, (cy + 10) * S, 22 * S, (cy + 12) * S, mix(BONE, JELLY, 0.4), Math.max(1, Math.round(1.6 * S)))

  // ═══ GLOWING CORE (pulses brighter on the walk frame) ═══
  const cr = walk ? 5 : 4
  img.ellipse(28 * S, (cy + 2) * S, cr * S, (cr - 0.6) * S, shade(CORE, 0.7)) // halo
  img.ellipse(28 * S, (cy + 2) * S, (cr - 1.6) * S, (cr - 2) * S, CORE)
  img.set(28 * S, (cy + 2) * S, CORE_C)
  if (S >= 2) img.ellipse(28 * S, (cy + 2) * S, 1 * S, 0.8 * S, CORE_C)

  // ═══ CROWN — a lopsided golden crown sunk into the top ═══
  const crownY = cy - 17
  img.rect(16 * S, crownY * S, 16 * S, 2.4 * S, GOLD)              // band
  img.rect(16 * S, crownY * S, 16 * S, 1 * S, GOLD_L)            // lit band top
  img.line(16 * S, (crownY + 2) * S, 32 * S, (crownY + 2) * S, GOLD_D, TH)
  for (let k = 0; k < 5; k++) {                                   // points
    const px = 17 + k * 3.6
    img.tri(px * S, crownY * S, (px + 1.4) * S, (crownY - 3.5 - (k % 2)) * S, (px + 2.8) * S, crownY * S, k % 2 ? GOLD : GOLD_L)
    img.set((px + 1.4) * S, (crownY - 3.5 - (k % 2)) * S, k === 2 ? hex('#e24a4a') : GOLD_L) // gem tips
  }

  if (!back) {
    // ═══ FACE — grinning maw + two glossy eyes (faces LEFT) ═══
    // two glossy black eyes
    for (const [ex, ey] of [[16, cy - 4], [24, cy - 5]]) {
      img.ellipse(ex * S, ey * S, 2.4 * S, 2.6 * S, EYE)
      img.ellipse((ex - 0.7) * S, (ey - 0.8) * S, 0.9 * S, 1 * S, EYE_L) // catch-light
      if (S >= 2) img.set((ex + 0.8) * S, (ey + 0.6) * S, mix(EYE, JELLY_L, 0.4))
    }
    // wide grinning maw with a lighter translucent interior
    img.ellipse(18 * S, (cy + 6) * S, 11 * S, 5 * S, mix(MOUTH, JELLY_D, 0.3)) // maw pocket
    img.ellipse(18 * S, (cy + 5) * S, 10 * S, 3.4 * S, MOUTH)
    img.ellipse(18 * S, (cy + 4.4) * S, 8 * S, 1.8 * S, mix(INNER, MOUTH, 0.4)) // inner light
    // dribble of ooze from the grin
    img.line(12 * S, (cy + 9) * S, 12 * S, (cy + 13) * S, JELLY_L, TH)
    img.ellipse(12 * S, (cy + 13.5) * S, 1.6 * S, 1 * S, JELLY)
    // a couple of gloopy teeth (translucent nubs)
    for (let k = 0; k < 4; k++) img.tri((13 + k * 3) * S, (cy + 3.4) * S, (14 + k * 3) * S, (cy + 5.4) * S, (15 + k * 3) * S, (cy + 3.4) * S, mix(JELLY_LL, INNER, 0.5))

    // ═══ two stubby pseudopod ARMS reaching forward-down ═══
    img.ellipse(6 * S, (cy + 6) * S, 4 * S, 3 * S, JELLY)         // near arm blob
    img.ellipse(5 * S, (cy + 4.6) * S, 2 * S, 1.4 * S, JELLY_L)
    img.ellipse(4 * S, (cy + 9) * S, 2.6 * S, 2 * S, JELLY_D)    // dripping fist
  } else {
    // ═══ BACK VIEW — dome from behind: crown-back, glossy sheen, debris in
    //    silhouette, NO face/maw ═══
    img.ellipse(24 * S, (cy - 8) * S, 10 * S, 5 * S, JELLY_LL)    // big back sheen
    img.ellipse(20 * S, (cy - 10) * S, 5 * S, 2.4 * S, CORE_C)   // hot sheen spot
    img.ellipse(38 * S, (cy + 2) * S, 8 * S, 6 * S, JELLY_DD)    // shadowed back-bulge
    // crown seen from behind (points, no gems facing us)
    img.rect(16 * S, crownY * S, 16 * S, 2 * S, GOLD_D)
    for (let k = 0; k < 5; k++) img.tri((17 + k * 3.6) * S, crownY * S, (18.4 + k * 3.6) * S, (crownY - 3) * S, (19.8 + k * 3.6) * S, crownY * S, GOLD_D)
    // faint silhouettes of the suspended debris from behind
    img.ellipse(36 * S, (cy + 4) * S, 3 * S, 2.6 * S, mix(BONE_D, JELLY_D, 0.6))
    img.line(20 * S, (cy + 2) * S, 26 * S, (cy + 10) * S, mix(STEEL_D, JELLY_D, 0.6), Math.max(1, Math.round(1.4 * S)))
    img.speckle(rnd, JELLY_DD, 0.06, 12 * S, (cy - 8) * S, 48 * S, (cy + 12) * S)
  }

  img.outline(OUT)
  return img
}

export const sprites = [
  { name: 'monster-slimeking', draw: draw(false, false) },
  { name: 'monster-slimeking-walk', draw: draw(true, false) },
  { name: 'monster-slimeking-back', draw: draw(false, true) }
]
