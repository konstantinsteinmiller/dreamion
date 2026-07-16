/**
 * ORC — a huge, brawny Gothic-2-style warrior: broad hunched shoulders, thick
 * grey-green muscle, a heavy jutting jaw with two upward tusks, small angry red
 * eyes, a black war-topknot with side braids, crude iron armour with fur
 * pauldrons, and a great two-handed axe. Scars. UPRIGHT + FRONT-FACING like the
 * villager sprite, but the BIGGEST of the set — top-heavy and imposing.
 * Canvas ~36×48.
 *
 * The BACK frame is mandatory for an upright front-facing creature: reusing the
 * front (mirrored) shows his face, red eyes and tusks while he walks away. Same
 * silhouette and palette — a brutish occiput over a bull neck, lats either side
 * of a spinal furrow, and the breastplate becomes a back plate on cross-straps.
 * The topknot, braids and axe read from behind unchanged, so they stay shared.
 */
import { Img, hex, shade, mix, mulberry32 } from '../lib/spritegen.mjs'

const SKIN = hex('#5a6a52')       // grey-green orc hide
const SKIN_D = hex('#3c4838')     // shadowed muscle
const SKIN_DD = shade(SKIN_D, 0.78)
const SKIN_L = hex('#7a8a70')     // lit muscle
const IRON = hex('#2e2e34')       // dark crude iron
const IRON_L = hex('#4c4c56')
const IRON_D = hex('#191920')
const RIVET = hex('#6a6a74')
const FUR = hex('#4a3a24')        // pauldron / trim fur
const FUR_L = hex('#6c5636')
const FUR_D = shade(FUR, 0.68)
const TUSK = hex('#e6e0c8')       // ivory tusk / lower teeth
const TUSK_D = hex('#b8b090')
const EYE = hex('#e2321c')        // angry red eye
const EYE_G = hex('#ff8a5a')
const HAIR = hex('#16161a')       // black war-braids
const HAIR_L = hex('#2c2c34')
const LEATH = hex('#3a2614')      // leather straps / kilt
const LEATH_L = shade(LEATH, 1.4)
const STEEL = hex('#8a929c')      // axe blade
const STEEL_L = hex('#c4ccd4')
const STEEL_D = hex('#565c66')
const HAFT = hex('#4a3218')       // axe haft wood
const HAFT_L = shade(HAFT, 1.4)
const SCAR = hex('#93a186')
const OUT = [12, 16, 12, 255]

const draw = (walk, back) => (S) => {
  const W = 36 * S, H = 48 * S
  const img = new Img(W, H)
  const rnd = mulberry32(walk ? 9902 : back ? 9903 : 9901)
  const R = (x, y, w, h, c) => img.rect(x * S, y * S, w * S, h * S, c)
  const P = (x, y, c) => img.rect(x * S, y * S, S, S, c)

  // ═══ LEGS — thick, planted wide; short vs. torso (top-heavy) ═══
  const sw = walk ? 2 : 0
  // left leg
  R(11 - sw, 33, 7, 10, SKIN_D)
  R(11 - sw, 33, 2, 10, SKIN_DD)
  R(12 - sw, 41, 7, 4, IRON)             // shin greave
  R(12 - sw, 41, 7, 1, IRON_L)
  R(10 - sw, 44, 9, 4, IRON_D)           // heavy boot
  R(10 - sw, 44, 9, 1, IRON_L)
  // right leg
  R(18 + sw, 33, 7, 10, SKIN)
  R(23 + sw, 33, 2, 10, SKIN_D)
  R(17 + sw, 41, 7, 4, IRON)
  R(17 + sw, 41, 7, 1, IRON_L)
  R(17 + sw, 44, 9, 4, IRON_D)
  R(17 + sw, 44, 9, 1, IRON_L)
  // knee muscle highlights
  P(14 - sw, 39, SKIN_L); P(21 + sw, 39, SKIN_L)

  // ═══ LEATHER KILT / TASSETS over the hips ═══
  R(10, 29, 16, 8, LEATH)
  R(10, 29, 16, 1, LEATH_L)
  for (let i = 0; i < 5; i++) {                    // hanging strap slats
    const x = 11 + i * 3
    R(x, 30, 2, 7 + (i % 2), shade(LEATH, i % 2 ? 0.8 : 1.05))
    P(x, 36 + (i % 2), IRON)                        // stud tip
  }
  R(10, 29, 16, 2, mix(LEATH, IRON, 0.4))          // belt band
  for (let bx = 12; bx < 26; bx += 4) P(bx, 29, RIVET)

  // ═══ TORSO — massive muscled chest, iron breastplate ═══
  img.ellipse(18 * S, 24 * S, 11 * S, 8 * S, SKIN)         // broad chest mass
  img.ellipse(18 * S, 20 * S, 11 * S, 4 * S, SKIN_L)       // lit upper chest
  img.ellipse(18 * S, 29 * S, 8 * S, 4 * S, SKIN_D)        // gut shadow
  if (!back) {
    // pectorals + ab definition
    img.ellipse(14 * S, 23 * S, 3.5 * S, 2.5 * S, SKIN_L)
    img.ellipse(22 * S, 23 * S, 3.5 * S, 2.5 * S, SKIN_L)
    P(18, 24, SKIN_DD); R(17, 22, 2, 8, mix(SKIN, SKIN_D, 0.5))   // sternum line
    for (const ay of [27, 29]) { P(15, ay, SKIN_D); P(21, ay, SKIN_D) }
  } else {
    // slabs of back muscle either side of a deep spinal furrow
    img.ellipse(14 * S, 23 * S, 3.8 * S, 3 * S, SKIN_L)       // left lat
    img.ellipse(22 * S, 23 * S, 3.8 * S, 3 * S, SKIN_L)       // right lat
    R(17, 22, 2, 9, SKIN_D)                                   // spinal furrow
    for (let i = 0; i < 9; i++) P(18, 22 + i, i % 2 ? SKIN_DD : SKIN_D)  // knuckled vertebrae
    img.ellipse(13 * S, 20 * S, 3 * S, 2 * S, SKIN_L)         // left shoulder blade
    img.ellipse(23 * S, 20 * S, 3 * S, 2 * S, SKIN_L)         // right shoulder blade
    for (const ay of [27, 29]) { P(14, ay, SKIN_D); P(22, ay, SKIN_D) }
  }
  img.speckle(rnd, SKIN_D, 0.07, 8 * S, 18 * S, 28 * S, 31 * S)
  // iron plate — breastplate from the front, back plate + cross-straps behind
  R(11, 17, 14, 6, IRON)
  R(11, 17, 14, 1, IRON_L)
  R(11, 22, 14, 1, IRON_D)
  if (!back) {
    img.ellipse(18 * S, 19 * S, 6 * S, 2 * S, IRON_L)         // plate sheen
    for (const [rx, ry] of [[12, 18], [24, 18], [12, 21], [24, 21], [18, 17]]) P(rx, ry, RIVET)
  } else {
    img.ellipse(18 * S, 19 * S, 5 * S, 1.6 * S, mix(IRON, IRON_L, 0.45)) // duller rear sheen
    // buckled leather cross-straps holding the plate on
    for (let i = 0; i < 12; i++) { P(12 + i, 17.5 + i * 0.4, LEATH); P(24 - i, 17.5 + i * 0.4, LEATH_L) }
    for (const [rx, ry] of [[12, 18], [24, 18], [12, 21], [24, 21]]) P(rx, ry, RIVET)
    P(18, 20, IRON_D)                                        // strap crossing boss
  }

  // ═══ ARMS — huge; left hangs in a fist, right grips the axe ═══
  const asw = walk ? 1.5 : 0
  // — viewer-left arm (hangs, clenched fist) —
  R(3 + asw, 17, 6, 9, SKIN)                        // upper arm
  R(3 + asw, 17, 2, 9, SKIN_D)
  img.ellipse((6 + asw) * S, 20 * S, 3 * S, 3.5 * S, SKIN_L)   // bicep bulge
  R(3 + asw, 25, 6, 7, SKIN_D)                      // forearm
  R(2 + asw, 22, 2, 4, LEATH); R(2 + asw, 27, 2, 3, LEATH)     // strap wraps
  img.ellipse((6 + asw) * S, 33 * S, 4 * S, 3 * S, SKIN)       // big fist
  R(3 + asw, 32, 6, 1, SKIN_D)                      // knuckle line
  if (S >= 2) for (let i = 0; i < 3; i++) img.set((4 + asw + i * 1.6) * S, 33 * S, SKIN_DD)

  // — viewer-right arm (raised, gripping haft) —
  R(27 - asw, 17, 6, 8, SKIN)
  R(31 - asw, 17, 2, 8, SKIN_D)
  img.ellipse((30 - asw) * S, 20 * S, 3 * S, 3.5 * S, SKIN_L)  // bicep
  R(27 - asw, 24, 6, 6, SKIN)                       // forearm angled in
  R(27 - asw, 26, 6, 2, LEATH)                      // bracer

  // ═══ GREAT TWO-HANDED AXE — haft down the right side, blade up high ═══
  R(29, 6, 2, 30, HAFT)                             // long haft
  R(29, 6, 1, 30, HAFT_L)
  R(29, 20, 2, 1, IRON); R(29, 12, 2, 1, IRON)      // binding rings
  // big single-bit axe head near the top
  img.tri(31 * S, 7 * S, 36 * S, 9 * S, 31 * S, 20 * S, STEEL)     // blade body
  img.tri(31 * S, 9 * S, 35 * S, 13 * S, 31 * S, 18 * S, STEEL_L)  // bevel highlight
  R(28, 7, 3, 3, IRON); R(28, 7, 3, 1, IRON_L)      // axe cheek / poll
  img.tri(28 * S, 8 * S, 25 * S, 9 * S, 28 * S, 12 * S, STEEL_D)   // rear spike
  R(35 * S - 1, 9 * S, 1, 10 * S, STEEL_L)          // blade edge glint
  // right fist clenched over the haft
  img.ellipse((30 - asw) * S, 29 * S, 3.5 * S, 3 * S, SKIN_L)
  R(28 - asw, 28, 5, 3, SKIN)
  R(28 - asw, 30, 5, 1, SKIN_D)

  // ═══ FUR PAULDRONS + iron shoulder caps (huge broad shoulders) ═══
  // left pauldron
  img.ellipse(6 * S, 16 * S, 5 * S, 4 * S, FUR)
  img.ellipse(6 * S, 15 * S, 5 * S, 2.5 * S, FUR_L)
  R(4, 15, 6, 2, IRON); P(6, 15, RIVET)
  img.speckle(rnd, FUR_D, 0.3, 1 * S, 13 * S, 11 * S, 19 * S)
  // right pauldron
  img.ellipse(30 * S, 16 * S, 5 * S, 4 * S, FUR)
  img.ellipse(30 * S, 15 * S, 5 * S, 2.5 * S, FUR_L)
  R(26, 15, 6, 2, IRON); P(30, 15, RIVET)
  img.speckle(rnd, FUR_D, 0.3, 25 * S, 13 * S, 35 * S, 19 * S)

  // ═══ NECK ═══
  R(15, 13, 6, 4, SKIN)
  R(15, 13, 6, 1, SKIN_L)
  R(15, 16, 6, 1, SKIN_D)

  // ═══ HEAD — heavy brutish skull, jutting jaw ═══
  img.ellipse(18 * S, 8 * S, 6 * S, 5.5 * S, SKIN)
  img.ellipse(18 * S, 11 * S, 6 * S, 3.5 * S, SKIN)         // heavy square jaw
  if (!back) {
    img.ellipse(18 * S, 6 * S, 5 * S, 2.5 * S, SKIN_L)        // lit forehead
    img.ellipse(14.5 * S, 9.5 * S, 2.4 * S, 2 * S, SKIN_L)    // lit left cheek
    img.ellipse(21.5 * S, 9.5 * S, 2.4 * S, 2 * S, SKIN_L)    // lit right cheek
    R(14, 12, 8, 1, SKIN_D)                                   // jaw underside shadow
    // heavy brow ridge (thin, dark) casting over the eyes
    R(13, 7, 10, 1, SKIN_D)
    R(13, 5, 10, 1, SKIN_L)                                   // brow top catch-light
    // broad flat nose
    R(17, 9, 2, 2, SKIN_D); P(16, 10, SKIN_DD); P(19, 10, SKIN_DD)
    // small angry deep-set red eyes
    R(14, 7, 2, 2, EYE); R(20, 7, 2, 2, EYE)
    P(15, 7, EYE_G); P(21, 7, EYE_G)
    R(14, 6, 2, 1, SKIN_DD); R(20, 6, 2, 1, SKIN_DD)         // heavy scowl
    // grim mouth + LOWER TUSKS jutting upward
    R(14, 11, 8, 1, hex('#20100c'))                          // mouth line
    img.tri(14 * S, 12.5 * S, 13 * S, 8 * S, 16 * S, 12.5 * S, TUSK)   // left tusk (up)
    img.tri(22 * S, 12.5 * S, 23 * S, 8 * S, 20 * S, 12.5 * S, TUSK)   // right tusk (up)
    P(13.3, 9, TUSK_D); P(22.7, 9, TUSK_D)
    if (S >= 2) { img.set(13.2 * S, 8.5 * S, TUSK_D); img.set(22.8 * S, 8.5 * S, TUSK_D) }
    // lower teeth glint
    for (const tx of [16, 18, 20]) P(tx, 11, TUSK_D)

    // scar across the brow/cheek
    img.line(12 * S, 5 * S, 16 * S, 10 * S, SCAR, 1)
    P(13, 6, SCAR); P(14, 8, SCAR)
  } else {
    // ── back of the skull: a thick brutish occiput running into a bull neck.
    //    No brow, no eyes, no nose, no tusks — the jaw mass reads as the heavy
    //    base of the skull from here. ──
    img.ellipse(18 * S, 6.5 * S, 5 * S, 2.5 * S, SKIN_L)      // lit crown
    img.ellipse(18 * S, 9.5 * S, 5.5 * S, 3 * S, SKIN_D)      // shadowed occiput
    img.ellipse(18 * S, 8.5 * S, 3 * S, 2.2 * S, mix(SKIN, SKIN_D, 0.45)) // occipital bulge
    R(13, 11.5, 10, 1, SKIN_DD)                               // shadow into the neck
    // thick corded neck muscles running down from the skull
    R(15.5, 10, 1.5, 3, SKIN_D); R(19, 10, 1.5, 3, SKIN_D)
    P(18, 10, SKIN_DD); P(18, 12, SKIN_DD)                    // nape furrow
    // an old scar carrying on over the back of the scalp
    img.line(12.5 * S, 5.5 * S, 15 * S, 9.5 * S, SCAR, 1)
    P(13, 6, SCAR); P(14, 8, SCAR)
    if (S >= 2) { img.set(16 * S, 9 * S, SKIN_DD); img.set(20 * S, 9 * S, SKIN_DD) }
  }

  // ═══ BLACK WAR-TOPKNOT + thin side braids (temples stay green) ═══
  R(14, 2, 8, 3, HAIR)                              // crown band on top of skull
  R(14, 2, 8, 1, HAIR_L)
  img.tri(16.5 * S, 2 * S, 18 * S, -1 * S, 19.5 * S, 2 * S, HAIR)   // topknot plume up
  R(17, 0, 2, 2, HAIR_L)
  // slim braids hanging beside the jaw, outside the head
  R(11.5, 5, 1.5, 7, HAIR); P(11.5, 12, IRON)      // left braid + iron bead
  R(23, 5, 1.5, 7, HAIR); P(23, 12, IRON)          // right braid + iron bead
  if (S >= 2) { img.set(18 * S, 0, HAIR_L); img.set(12 * S, 7 * S, HAIR_L); img.set(23 * S, 7 * S, HAIR_L) }

  img.outline(OUT)
  return img
}

export const sprites = [
  { name: 'monster-orc', draw: draw(false, false) },
  { name: 'monster-orc-walk', draw: draw(true, false) },
  { name: 'monster-orc-back', draw: draw(false, true) }
]
