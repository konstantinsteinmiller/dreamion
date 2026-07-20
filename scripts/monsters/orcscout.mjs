/**
 * ORC SCOUT — a leaner, faster orc built for hit-and-run flanking, not a
 * tank: the same Gothic-2-style silhouette family as the base orc (broad
 * hunched shoulders, tusks, red eyes, black war-topknot with side braids),
 * but ~10% thinner through the torso and limbs, NO iron breastplate and NO
 * fur pauldrons — just crossed leather straps over a bare muscled chest —
 * and BOTH fists raised in a ready stance gripping a short curved hand-blade
 * apiece (leather-wrapped grips) instead of one shared two-handed great-axe.
 * UPRIGHT + FRONT-FACING, same canvas ~36×48 and pose as `orc.mjs`.
 *
 * The BACK frame stays mandatory: same brutish occiput over a bull neck and
 * spine/shoulder-blade back musculature as the base orc, with the leather
 * straps crossing his back the same way they cross his chest.
 */
import { Img, hex, shade, mix, mulberry32 } from '../lib/spritegen.mjs'

const SKIN = hex('#647256')       // leaner, more olive orc hide
const SKIN_D = shade(SKIN, 0.7)   // shadowed muscle
const SKIN_DD = shade(SKIN_D, 0.78)
const SKIN_L = shade(SKIN, 1.32)  // lit muscle
const TUSK = hex('#e6e0c8')       // ivory tusk / lower teeth
const TUSK_D = hex('#b8b090')
const EYE = hex('#e2321c')        // angry red eye
const EYE_G = hex('#ff8a5a')
const HAIR = hex('#16161a')       // black war-braids
const HAIR_L = hex('#2c2c34')
const LEATH = hex('#3a2614')      // leather straps / bracers / grips
const LEATH_L = shade(LEATH, 1.4)
const LEATH_D = shade(LEATH, 0.7)
const RIVET = hex('#6a6a74')
const STEEL = hex('#8a929c')      // hand-blade steel
const STEEL_L = hex('#c4ccd4')
const STEEL_D = hex('#565c66')
const SCAR = hex('#93a186')
const OUT = [12, 16, 12, 255]

const draw = (walk, back) => (S) => {
  const W = 36 * S, H = 48 * S
  const img = new Img(W, H)
  const rnd = mulberry32(walk ? 9912 : back ? 9913 : 9911)
  const R = (x, y, w, h, c) => img.rect(x * S, y * S, w * S, h * S, c)
  const P = (x, y, c) => img.rect(x * S, y * S, S, S, c)

  // ═══ LEGS — thinned ~10%; light leather greaves in place of iron ═══
  const sw = walk ? 2 : 0
  // left leg
  R(11 - sw, 33, 6, 10, SKIN_D)
  R(11 - sw, 33, 2, 10, SKIN_DD)
  R(12 - sw, 41, 6, 3, LEATH)             // leather shin wrap
  R(12 - sw, 41, 6, 1, LEATH_L)
  R(10 - sw, 44, 8, 3, LEATH_D)           // light boot
  R(10 - sw, 44, 8, 1, LEATH_L)
  // right leg
  R(18 + sw, 33, 6, 10, SKIN)
  R(22 + sw, 33, 2, 10, SKIN_D)
  R(17 + sw, 41, 6, 3, LEATH)
  R(17 + sw, 41, 6, 1, LEATH_L)
  R(17 + sw, 44, 8, 3, LEATH_D)
  R(17 + sw, 44, 8, 1, LEATH_L)
  // knee muscle highlights
  P(14 - sw, 39, SKIN_L); P(20 + sw, 39, SKIN_L)

  // ═══ LEATHER KILT / TASSETS over the hips (lighter than the base orc's) ═══
  R(11, 29, 14, 7, LEATH)
  R(11, 29, 14, 1, LEATH_L)
  for (let i = 0; i < 4; i++) {                    // hanging strap slats
    const x = 12 + i * 3.3
    R(x, 30, 2, 6 + (i % 2), shade(LEATH, i % 2 ? 0.8 : 1.05))
  }
  R(11, 29, 14, 2, shade(LEATH, 0.85))              // belt band
  for (let bx = 13; bx < 25; bx += 4) P(bx, 29, RIVET)

  // ═══ TORSO — lean, muscled chest, no breastplate ═══
  img.ellipse(18 * S, 24 * S, 10 * S, 7 * S, SKIN)          // lean chest mass
  img.ellipse(18 * S, 20 * S, 10 * S, 3.6 * S, SKIN_L)      // lit upper chest
  img.ellipse(18 * S, 29 * S, 7 * S, 3.6 * S, SKIN_D)       // gut shadow
  if (!back) {
    img.ellipse(14 * S, 23 * S, 3 * S, 2.2 * S, SKIN_L)
    img.ellipse(22 * S, 23 * S, 3 * S, 2.2 * S, SKIN_L)
    P(18, 24, SKIN_DD); R(17, 22, 2, 8, mix(SKIN, SKIN_D, 0.5))   // sternum line
    for (const ay of [27, 29]) { P(15, ay, SKIN_D); P(21, ay, SKIN_D) }
  } else {
    img.ellipse(14 * S, 23 * S, 3.2 * S, 2.6 * S, SKIN_L)     // left lat
    img.ellipse(22 * S, 23 * S, 3.2 * S, 2.6 * S, SKIN_L)     // right lat
    R(17, 22, 2, 9, SKIN_D)                                   // spinal furrow
    for (let i = 0; i < 9; i++) P(18, 22 + i, i % 2 ? SKIN_DD : SKIN_D)
    img.ellipse(13 * S, 20 * S, 2.6 * S, 1.8 * S, SKIN_L)     // left shoulder blade
    img.ellipse(23 * S, 20 * S, 2.6 * S, 1.8 * S, SKIN_L)     // right shoulder blade
    for (const ay of [27, 29]) { P(14, ay, SKIN_D); P(22, ay, SKIN_D) }
  }
  img.speckle(rnd, SKIN_D, 0.07, 8 * S, 18 * S, 28 * S, 31 * S)

  // ═══ crossed leather straps over the bare chest — no plate, no pauldrons ═══
  for (let i = 0; i < 12; i++) { P(12 + i, 17.5 + i * 0.35, LEATH); P(24 - i, 17.5 + i * 0.35, LEATH_L) }
  P(18, 20, LEATH_D)                                        // strap crossing boss
  for (const [rx, ry] of [[12, 18], [24, 18]]) P(rx, ry, RIVET)

  // ═══ ARMS — thinned; BOTH fists raised in a ready stance ═══
  const asw = walk ? 1.5 : 0

  // — viewer-right arm (bent, raised, gripping a short blade) —
  R(27 - asw, 17, 5, 7, SKIN)
  R(31 - asw, 17, 2, 7, SKIN_D)
  img.ellipse((29 - asw) * S, 20 * S, 2.7 * S, 3 * S, SKIN_L)   // bicep
  R(27 - asw, 12, 5, 6, SKIN_D)                       // forearm raised toward the shoulder
  img.ellipse((29 - asw) * S, 11 * S, 2.8 * S, 2.4 * S, SKIN_L) // fist
  R(27 - asw, 10, 2, 3, LEATH)                        // wrapped grip in the fist
  R(27 - asw, 10, 1, 3, LEATH_L)

  // short curved blade rising from the right fist
  img.tri((28 - asw) * S, 2 * S, (33 - asw) * S, 4 * S, (28 - asw) * S, 11 * S, STEEL)
  img.tri((28 - asw) * S, 3 * S, (32 - asw) * S, 5.5 * S, (28 - asw) * S, 9 * S, STEEL_L)
  img.tri((26 - asw) * S, 4 * S, (24 - asw) * S, 5 * S, (26 - asw) * S, 8 * S, STEEL_D)  // rear spur
  if (S >= 2) img.set((32 - asw) * S, 4 * S, STEEL_L)

  // — viewer-left arm (bent, raised, gripping a short blade — mirrors the right) —
  R(4 + asw, 17, 5, 7, SKIN_D)
  R(3 + asw, 17, 2, 7, SKIN_DD)
  img.ellipse((7 + asw) * S, 20 * S, 2.7 * S, 3 * S, SKIN_L)
  R(4 + asw, 12, 5, 6, SKIN)
  img.ellipse((7 + asw) * S, 11 * S, 2.8 * S, 2.4 * S, SKIN_L)
  R(7 + asw, 10, 2, 3, LEATH)
  R(8 + asw, 10, 1, 3, LEATH_L)

  // short curved blade rising from the left fist (mirrored)
  img.tri((8 + asw) * S, 2 * S, (3 + asw) * S, 4 * S, (8 + asw) * S, 11 * S, STEEL)
  img.tri((8 + asw) * S, 3 * S, (4 + asw) * S, 5.5 * S, (8 + asw) * S, 9 * S, STEEL_L)
  img.tri((10 + asw) * S, 4 * S, (12 + asw) * S, 5 * S, (10 + asw) * S, 8 * S, STEEL_D)
  if (S >= 2) img.set((4 + asw) * S, 4 * S, STEEL_L)

  // ═══ NECK ═══
  R(15, 13, 6, 4, SKIN)
  R(15, 13, 6, 1, SKIN_L)
  R(15, 16, 6, 1, SKIN_D)

  // ═══ HEAD — heavy brutish skull, jutting jaw (family recognizable) ═══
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
    // ── back of the skull: brutish occiput running into a bull neck. No
    //    brow, no eyes, no nose, no tusks. ──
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

  // ═══ BLACK WAR-TOPKNOT + thin side braids (unchanged — still orc-family) ═══
  R(14, 2, 8, 3, HAIR)                              // crown band on top of skull
  R(14, 2, 8, 1, HAIR_L)
  img.tri(16.5 * S, 2 * S, 18 * S, -1 * S, 19.5 * S, 2 * S, HAIR)   // topknot plume up
  R(17, 0, 2, 2, HAIR_L)
  // slim braids hanging beside the jaw, outside the head
  R(11.5, 5, 1.5, 7, HAIR); P(11.5, 12, RIVET)      // left braid + iron bead
  R(23, 5, 1.5, 7, HAIR); P(23, 12, RIVET)          // right braid + iron bead
  if (S >= 2) { img.set(18 * S, 0, HAIR_L); img.set(12 * S, 7 * S, HAIR_L); img.set(23 * S, 7 * S, HAIR_L) }

  img.outline(OUT)
  return img
}

export const sprites = [
  { name: 'monster-orcscout', draw: draw(false, false) },
  { name: 'monster-orcscout-walk', draw: draw(true, false) },
  { name: 'monster-orcscout-back', draw: draw(false, true) }
]
