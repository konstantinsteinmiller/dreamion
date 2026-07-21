/**
 * MARSH SAURIAN — a great armored swamp reptile (floor 9, the rotting mire): a
 * long, low-slung alligator-kin built like a battering ram, its olive-green hide
 * plated with rows of bony osteoderm scutes running crest-to-tail, a broad toothy
 * snout, one amber slit eye, a pale ridged underbelly, four squat clawed legs and
 * a thick sculling tail. Faces LEFT (snout/eye/jaws low-front). The walk frame
 * paddles the legs + sweeps the tail; the back frame is the scute-armored back
 * and tail seen from above-behind, no snout, no eye, no belly.
 */
import { Img, hex, shade, mix, mulberry32 } from '../lib/spritegen.mjs'

const HIDE = hex('#4c5e3a')      // olive swamp hide
const HIDE_D = hex('#33422a')    // shadowed hide
const HIDE_DD = shade(hex('#33422a'), 0.68) // deep crease
const HIDE_L = hex('#6a7e4a')    // lit hide
const HIDE_LL = hex('#8ea262')   // sunlit ridge
const SCUTE = hex('#5a5238')     // bony scute plate
const SCUTE_L = hex('#8a7e56')   // lit scute crest
const SCUTE_D = hex('#3a3524')   // scute shadow
const BELLY = hex('#b0b076')     // pale ridged underbelly
const BELLY_D = hex('#7f8052')
const MOSS = hex('#516b30')      // algae/moss on the back
const EYE = hex('#e8b83a')       // amber eye
const PUPIL = [18, 22, 12, 255]
const MOUTH = hex('#1a120c')     // maw void
const TOOTH = hex('#ece2c2')     // ivory teeth
const CLAW = hex('#cabf9c')      // pale claws
const SHEEN = hex('#a6c884')     // wet sheen
const OUT = [16, 22, 12, 255]    // dark green outline

const draw = (walk, back) => (S) => {
  const W = 46 * S, H = 26 * S
  const img = new Img(W, H)
  const rnd = mulberry32(walk ? 8802 : back ? 8803 : 8801)
  const P = (x, y) => [x * S, y * S]
  const TH = Math.max(1, Math.round(S))
  const sw = walk ? 1.6 * S : 0

  // ═══ THICK SCULLING TAIL (trailing to high x, tapering) ═══
  const tail = [[30, 14], [36, 13], [40, 15], [44, 18]]
  for (let i = 0; i < tail.length - 1; i++) {
    const th = 6 - i * 1.5
    img.line(...P(...tail[i]), ...P(...tail[i + 1]), HIDE, Math.max(2, Math.round(th * S)))
    img.line(...P(tail[i][0], tail[i][1] - th * 0.3), ...P(tail[i + 1][0], tail[i + 1][1] - th * 0.3), HIDE_L, 1)
  }
  // tail scute ridge (dorsal serrations)
  for (let i = 0; i < 6; i++) {
    const t = i / 6, tx = 30 + t * 13, ty = 14 - t * 0.5 - (5 - i * 0.7)
    img.tri(...P(tx - 1, ty + 1.5), ...P(tx, ty), ...P(tx + 1, ty + 1.5), i % 2 ? SCUTE : SCUTE_L)
  }

  // ═══ HIND LEGS (squat, clawed) ═══
  const leg = (lx, s, c) => {
    img.rect(lx + s, 17 * S, 3 * S, 6 * S, c)                     // upper
    img.rect(lx - 1 * S + s, 22 * S, 5 * S, 2 * S, shade(c, 0.9)) // splayed foot
    for (let k = 0; k < 3; k++) img.line((lx - 1 + k * 1.6) * S + s, 23.6 * S, (lx - 1.6 + k * 1.6) * S + s, 24.8 * S, CLAW, TH)
  }
  leg(27 * S, -sw, HIDE_D)  // far hind
  leg(24 * S, sw, HIDE)     // near hind

  // ═══ LONG LOW BODY ═══
  img.ellipse(...P(20, 13), 13 * S, 6 * S, HIDE)                  // torso barrel
  img.ellipse(...P(24, 11), 10 * S, 3.4 * S, HIDE_L)            // lit upper back
  if (!back) img.ellipse(...P(16, 16), 9 * S, 3 * S, BELLY)      // pale underbelly
  else img.ellipse(...P(20, 15.5), 10 * S, 2.6 * S, HIDE_D)     // shadowed lower back
  img.speckle(rnd, HIDE_D, 0.14, 8 * S, 9 * S, 32 * S, 19 * S)   // scale texture
  img.speckle(rnd, HIDE_LL, 0.06, 12 * S, 9 * S, 30 * S, 13 * S) // scale highlights
  img.speckle(rnd, MOSS, 0.07, 14 * S, 8 * S, 30 * S, 12 * S)    // algae on the back
  if (!back) img.speckle(rnd, BELLY_D, 0.12, 9 * S, 14 * S, 24 * S, 19 * S) // belly ridges

  // ═══ DORSAL SCUTE ARMOR — twin rows of bony plates crest to hip ═══
  const ridge = [[9, 8.5], [13, 7.5], [17, 7], [21, 7], [25, 7.5], [29, 9]]
  for (let i = 0; i < ridge.length; i++) {
    const [rx, ry] = ridge[i]
    // plate
    img.ellipse(rx * S, ry * S, 2 * S, 1.4 * S, SCUTE)
    img.ellipse((rx - 0.4) * S, (ry - 0.4) * S, 1 * S, 0.7 * S, SCUTE_L)
    // keel spike
    img.tri(...P(rx - 1, ry), ...P(rx, ry - 2.4 + (i % 2) * 0.4), ...P(rx + 1, ry), i % 2 ? SCUTE : SCUTE_L)
    if (S >= 2) img.set((rx + 0.6) * S, (ry + 0.5) * S, SCUTE_D)
  }
  // a second, lower row of side scutes
  if (S >= 2) for (let i = 0; i < 5; i++) { const rx = 12 + i * 3.6; img.ellipse(rx * S, 10.6 * S, 1.4 * S, 0.9 * S, SCUTE); img.set((rx - 0.3) * S, 10.3 * S, SCUTE_L) }

  // ═══ FRONT LEGS ═══
  leg(14 * S, -sw, HIDE_D)  // far fore
  leg(11 * S, sw, HIDE)     // near fore

  if (!back) {
    // ═══ HEAD — long armored snout, faces LEFT ═══
    img.ellipse(...P(8, 11), 5 * S, 3.6 * S, HIDE)               // skull mass
    img.ellipse(...P(9, 9.2), 4 * S, 1.8 * S, HIDE_L)          // lit brow
    img.ellipse(...P(3.5, 12), 5 * S, 2.4 * S, HIDE)          // long broad snout
    img.ellipse(...P(3.5, 11), 4.4 * S, 1.2 * S, HIDE_L)     // lit snout top
    // long toothy maw (upper + lower jaw line)
    img.tri(...P(0.5, 12.6), ...P(10, 11.8), ...P(10, 14.2), MOUTH)
    img.line(...P(0.8, 12.7), ...P(10, 13), MOUTH, TH)
    for (let k = 0; k < 7; k++) {
      const tx = 1.4 + k * 1.2
      img.tri(...P(tx, 12), ...P(tx + 0.4, 12.9), ...P(tx + 0.8, 12), TOOTH)       // upper teeth
      img.tri(...P(tx + 0.4, 13.9), ...P(tx + 0.8, 13), ...P(tx + 1.2, 13.9), TOOTH) // lower teeth
    }
    // nostril bump at the snout tip
    img.ellipse(...P(1.4, 11), 1.1 * S, 0.9 * S, HIDE_L)
    img.set(...P(1.2, 11), HIDE_DD)
    // ═══ amber slit EYE set high on the skull, hooded by a scute brow ═══
    img.rect(6 * S, 8.4 * S, 4.2 * S, 1 * S, SCUTE)             // brow scute
    img.ellipse(...P(8, 9.8), 1.9 * S, 1.7 * S, MOUTH)
    img.ellipse(...P(8, 9.8), 1.4 * S, 1.3 * S, EYE)
    img.rect(7.7 * S, 8.8 * S, 0.7 * S, 2 * S, PUPIL)          // vertical slit pupil
    if (S >= 2) {
      img.set(...P(7.3, 9.2), [255, 250, 220, 255])            // catch-light
      img.set(...P(0.6, 12.2), SHEEN)                          // wet snout tip
      img.line(...P(4, 10.6), ...P(9, 10.8), HIDE_DD, 1)       // jaw line crease
    }
  } else {
    // ═══ BACK VIEW — broad scute-armored nape + back, no face ═══
    img.ellipse(...P(9, 10), 5 * S, 3.6 * S, HIDE)              // broad nape
    img.ellipse(...P(9, 8.6), 4.2 * S, 1.8 * S, HIDE_L)
    // extra crest scutes on the nape
    for (let i = 0; i < 3; i++) { const rx = 5.5 + i * 2; img.tri(...P(rx - 1, 8.6), ...P(rx, 6.6), ...P(rx + 1, 8.6), i % 2 ? SCUTE : SCUTE_L) }
    img.speckle(rnd, HIDE_D, 0.12, 5 * S, 8 * S, 14 * S, 13 * S)
    img.speckle(rnd, MOSS, 0.08, 5 * S, 8 * S, 14 * S, 12 * S)
    img.line(...P(9, 8.5), ...P(29, 9), HIDE_DD, 1)            // spine centerline
  }

  img.outline(OUT)
  return img
}

export const sprites = [
  { name: 'monster-saurian', draw: draw(false, false) },
  { name: 'monster-saurian-walk', draw: draw(true, false) },
  { name: 'monster-saurian-back', draw: draw(false, true) }
]
