/**
 * CRAG OGRE — a brutish mountain giant (floor 2): a pot-bellied, warty grey-green
 * hulk of slab muscle and fat, a small sloped head sunk between huge shoulders,
 * two beady sunken eyes over a jutting underbite with a pair of yellow tusks,
 * matted black hair, a mangy hide loincloth, and a knobbly bone-studded stone
 * club dragged in the near fist. Faces LEFT (head/eyes/tusks low-front). The walk
 * frame strides + drags the club; the back frame is a warty humped back with a
 * spine groove and the far club, no face.
 */
import { Img, hex, shade, mix, mulberry32 } from '../lib/spritegen.mjs'

const HIDE = hex('#7c8a58')      // warty grey-green ogre hide
const HIDE_D = hex('#566139')    // shadowed hide
const HIDE_DD = shade(hex('#566139'), 0.66) // deep crease void
const HIDE_L = hex('#9aa974')    // sunlit hide
const HIDE_LL = hex('#bccb96')   // hot rim light
const WART = hex('#66743f')      // knobbly warts / grime
const BELLY = hex('#a8ac82')     // pale sagging belly
const SCAR = hex('#c4b58c')      // old pale scar
const HAIR = hex('#241d15')      // matted black hair
const HAIR_L = hex('#443626')
const LOIN = hex('#6a5236')      // mangy hide loincloth
const LOIN_D = hex('#463620')
const LOIN_L = hex('#8f7148')
const TUSK = hex('#e0d29a')      // yellowed tusks / nails
const TUSK_D = hex('#a99560')
const EYE_W = hex('#c8cba0')     // sickly sclera
const IRIS = hex('#c23a24')      // small angry red-brown iris
const PUPIL = [18, 10, 8, 255]
const MAW = hex('#20140f')       // mouth void
const CLUB = hex('#7d766a')      // grey stone club
const CLUB_L = hex('#a8a294')
const CLUB_D = hex('#4f4a42')
const BONE = hex('#d8cfb2')      // bone studs in the club
const OUT = [20, 22, 12, 255]    // dark green-black outline

const draw = (walk, back) => (S) => {
  const W = 44 * S, H = 54 * S
  const img = new Img(W, H)
  const rnd = mulberry32(walk ? 4402 : back ? 4403 : 4401)
  const P = (x, y) => [x * S, y * S]
  const TH = Math.max(1, Math.round(S))
  const st = walk ? 2 * S : 0

  // ═══ LEGS — squat tree-trunks planted on the bottom edge ═══
  const leg = (x, sw, c) => {
    const cD = shade(c, 0.76), cL = shade(c, 1.18)
    img.rect(x + sw, 40 * S, 8.5 * S, 12 * S, c)
    img.ellipse(x + 4.2 * S + sw, 40 * S, 5 * S, 3.6 * S, c)         // knee bulge
    img.rect(x + sw, 40 * S, 2 * S, 11 * S, cL)                      // lit front edge
    img.rect(x + 6.5 * S + sw, 40 * S, 2 * S, 12 * S, cD)            // inner shadow
    // broad three-toed foot, nails forward
    img.ellipse(x + 3.6 * S + sw, 51.5 * S, 6 * S, 2.4 * S, cD)
    img.rect(x - 2.5 * S + sw, 50.5 * S, 5 * S, 3.5 * S, c)
    for (let k = 0; k < 3; k++) {
      img.ellipse(x + (-2 + k * 2) * S + sw, 52.6 * S, 1.1 * S, 1.2 * S, mix(c, HIDE_L, 0.3))
      img.set(x + (-2.6 + k * 2) * S + sw, 52.4 * S, TUSK)
    }
    if (S >= 2) img.line(x + 2 * S + sw, 43 * S, x + 2.4 * S + sw, 49 * S, cD, 1) // shin crease
  }
  leg(25 * S, -st, HIDE_D)  // far leg
  leg(11 * S, st, HIDE)     // near leg

  // ═══ MANGY HIDE LOINCLOTH over the hips ═══
  img.ellipse(...P(22, 38), 12.5 * S, 5 * S, LOIN)
  img.ellipse(...P(22, 36), 12 * S, 2.6 * S, LOIN_L)
  img.ellipse(...P(24, 40), 10 * S, 2.6 * S, LOIN_D)
  for (let i = 0; i < 8; i++) {
    const hx = 12 + i * 2.6
    img.tri(...P(hx, 41), ...P(hx + 1, 44 + (i % 3) * 0.8), ...P(hx + 2, 41), i % 2 ? LOIN_D : LOIN)
  }
  img.speckle(rnd, LOIN_D, 0.16, 10 * S, 34 * S, 35 * S, 43 * S)

  // ═══ TORSO — a huge sagging barrel, hunched forward-left ═══
  img.ellipse(...P(23, 25), 14.5 * S, 11.5 * S, HIDE)               // barrel
  img.ellipse(...P(18, 15), 10 * S, 7 * S, HIDE)                    // hunched shoulder hump
  img.ellipse(...P(31, 16.5), 7.5 * S, 6 * S, HIDE)                 // far shoulder ball
  img.ellipse(...P(24, 31), 12 * S, 4.5 * S, HIDE_D)               // gut underside shadow
  img.ellipse(...P(20, 11.5), 9 * S, 2.6 * S, HIDE_L)              // sunlit trapezius
  img.ellipse(...P(16, 10.6), 4.5 * S, 1.5 * S, HIDE_LL)          // hot rim light
  if (!back) {
    img.ellipse(...P(17, 27), 8 * S, 6 * S, BELLY)                  // pale sagging belly
    img.ellipse(...P(15, 22), 5.5 * S, 4 * S, HIDE_L)              // near pec
    img.ellipse(...P(15.5, 24.5), 5 * S, 1.5 * S, HIDE_D)         // pec underline
    img.set(...P(17, 30), HIDE_DD)                                 // navel
    img.line(...P(24, 24), ...P(29, 27.5), SCAR, TH)              // rib scar
  }
  img.speckle(rnd, HIDE_D, 0.11, 9 * S, 11 * S, 39 * S, 33 * S)     // hide grain
  img.speckle(rnd, HIDE_L, 0.05, 11 * S, 10 * S, 37 * S, 22 * S)
  // knobbly warts scattered on shoulders/back
  for (const [wx, wy, wr] of [[14, 14, 1.4], [30, 14, 1.2], [26, 12, 1], [10, 18, 1.1], [33, 22, 1.2]]) {
    if (!back && wx < 12) continue
    img.ellipse(wx * S, wy * S, wr * S, wr * 0.85 * S, WART)
    img.set((wx - wr * 0.4) * S, (wy - wr * 0.4) * S, HIDE_L)
  }

  // ═══ FAR ARM (behind) — hangs / counter-swings ═══
  const farSw = walk ? -2.2 * S : 0
  img.line(...P(34, 18), 39 * S, 30 * S + farSw, HIDE_D, Math.max(3, Math.round(5 * S)))
  img.ellipse(39 * S, 32 * S + farSw, 4.4 * S, 4 * S, HIDE_D)       // far fist
  img.ellipse(38 * S, 30.4 * S + farSw, 2.4 * S, 1.6 * S, shade(HIDE_D, 1.25))

  if (!back) {
    // ═══ HEAD — small, sloped, sunk between the shoulders (faces LEFT) ═══
    img.ellipse(...P(13, 10.5), 6.8 * S, 6 * S, HIDE)               // skull
    img.ellipse(...P(11.5, 13.6), 6 * S, 3 * S, HIDE_D)            // jaw shadow
    img.ellipse(...P(14, 6.6), 5.4 * S, 2 * S, HIDE_L)            // lit sloped crown
    // matted hair flopping back off the crown
    img.ellipse(...P(16, 4.6), 4 * S, 2 * S, HAIR)
    img.ellipse(...P(18.5, 4), 2.4 * S, 1.6 * S, HAIR)
    img.ellipse(...P(15, 4), 2.6 * S, 1 * S, HAIR_L)
    // cauliflower ear
    img.ellipse(...P(18.5, 10.5), 2 * S, 2.6 * S, HIDE)
    img.ellipse(...P(18.5, 10.5), 1 * S, 1.5 * S, HIDE_D)
    // heavy brow ridge
    img.rect(7.5 * S, 7 * S, 10 * S, 1.6 * S, HIDE_DD)
    // ═══ two small beady sunken eyes ═══
    for (const [ex, ey] of [[10, 9.4], [15, 9]]) {
      img.ellipse(ex * S, ey * S, 1.9 * S, 1.6 * S, EYE_W)
      img.ellipse(ex * S, ey * S, 1.1 * S, 1.1 * S, IRIS)
      img.set(ex * S, ey * S, PUPIL)
      if (S >= 2) img.set((ex - 0.6) * S, (ey - 0.6) * S, [255, 244, 210, 255]) // glint
    }
    // broad flat nose
    img.ellipse(...P(8, 11.6), 2.4 * S, 1.7 * S, HIDE)
    img.set(...P(7, 12.4), HIDE_DD)
    // ═══ underbite MAW with two tusks ═══
    img.ellipse(...P(11, 15), 5.4 * S, 2 * S, HIDE_D)              // jutting lower jaw
    img.rect(6 * S, 13.4 * S, 9 * S, 1.6 * S, MAW)                 // mouth gash
    img.tri(...P(7, 14.6), ...P(7.8, 11), ...P(8.8, 14.6), TUSK)  // tusks rising
    img.tri(...P(11.6, 14.8), ...P(12.4, 11.4), ...P(13.4, 14.8), TUSK)
    if (S >= 2) {
      img.line(...P(8, 11.6), ...P(8.3, 13.4), TUSK_D, 1)
      img.set(...P(7.6, 11.2), [255, 250, 235, 255])
      img.set(...P(8.2, 8.6), HIDE_LL)                            // brow highlight
    }
    img.speckle(rnd, HIDE_DD, 0.14, 6 * S, 14 * S, 15 * S, 17 * S) // jaw grime

    // ═══ NEAR ARM — drags a bone-studded stone CLUB ═══
    img.line(...P(14, 18), 8 * S - st, 30 * S, HIDE, Math.max(3, Math.round(6.5 * S)))
    img.ellipse(...P(13, 17.5), 4.4 * S, 3.4 * S, HIDE_L)         // deltoid
    img.ellipse(7 * S - st, 33 * S, 5 * S, 4.4 * S, HIDE)         // fist gripping the haft
    img.ellipse(5.6 * S - st, 31.4 * S, 2.8 * S, 1.8 * S, HIDE_L)
    // the club: a thick stone haft down into a knobbly head near the ground
    img.line(9 * S - st, 30 * S, 4 * S - st, 49 * S, CLUB, Math.max(3, Math.round(3.2 * S)))
    img.line(9 * S - st, 30 * S, 4 * S - st, 49 * S, CLUB_L, TH)  // lit edge
    img.ellipse(3.5 * S - st, 50 * S, 5 * S, 4 * S, CLUB)         // club head
    img.ellipse(2.2 * S - st, 48.5 * S, 2.6 * S, 2 * S, CLUB_L)
    img.ellipse(4.5 * S - st, 52 * S, 3.4 * S, 1.8 * S, CLUB_D)
    img.speckle(rnd, CLUB_D, 0.16, (0 - st / S) * S, 46 * S, (8 - st / S) * S, 54 * S)
    for (const [bx, by] of [[2, 49], [5, 50.5], [3.4, 52]]) img.ellipse((bx) * S - st, by * S, 1 * S, 0.9 * S, BONE) // bone studs
  } else {
    // ═══ BACK VIEW — a warty humped back, spine groove, matted hair, no face ═══
    img.ellipse(...P(15, 10), 6.6 * S, 6 * S, HIDE)                // back of the sloped skull
    img.ellipse(...P(15, 6), 5 * S, 2.2 * S, HIDE_L)
    img.ellipse(...P(15, 4.4), 4 * S, 2 * S, HAIR)                 // matted hair from behind
    img.ellipse(...P(16, 3.6), 3 * S, 1.2 * S, HAIR_L)
    // trapezius mounds + shoulder blades
    img.ellipse(...P(21, 14), 11.5 * S, 4.2 * S, HIDE_L)
    img.ellipse(...P(15, 20), 5.5 * S, 4.6 * S, mix(HIDE, HIDE_L, 0.4))
    img.ellipse(...P(28, 20), 5.5 * S, 4.6 * S, mix(HIDE, HIDE_L, 0.25))
    img.line(...P(21, 16), ...P(21, 32), HIDE_DD, TH)             // spine groove
    img.line(...P(20.3, 17), ...P(20.3, 30), HIDE_D, 1)
    img.speckle(rnd, HIDE_DD, 0.05, 10 * S, 14 * S, 36 * S, 32 * S)
    // near arm from behind, dragging the far end of the club
    img.line(...P(15, 18), 9 * S - st, 30 * S, HIDE_D, Math.max(3, Math.round(6.5 * S)))
    img.ellipse(8 * S - st, 33 * S, 4.8 * S, 4.2 * S, HIDE_D)
    img.ellipse(6.8 * S - st, 31.6 * S, 2.6 * S, 1.7 * S, HIDE)
    img.line(10 * S - st, 30 * S, 5 * S - st, 49 * S, CLUB_D, Math.max(3, Math.round(3.2 * S)))
    img.ellipse(4.5 * S - st, 50 * S, 5 * S, 4 * S, CLUB_D)
    img.ellipse(3.4 * S - st, 48.6 * S, 2.4 * S, 1.7 * S, CLUB)
  }

  img.outline(OUT)
  return img
}

export const sprites = [
  { name: 'monster-ogre', draw: draw(false, false) },
  { name: 'monster-ogre-walk', draw: draw(true, false) },
  { name: 'monster-ogre-back', draw: draw(false, true) }
]
