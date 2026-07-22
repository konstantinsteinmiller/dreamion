/**
 * DREAD KNIGHT — a grave-cursed champion in blackened plate (dungeon floor 5 abyss
 * + the boss of the guild's labyrinth/warlord trials). The heaviest of the three
 * human raiders: cold steel-blue full plate, a horned great-helm with a single
 * burning cyan visor-slit for a face, spiked pauldrons, a tattered dark tabard
 * bearing a pale bone sigil, and a heavy war-cloak. Empty-handed — `species:'human'`
 * composites the swinging `weapon-sword` rig on separately, so the sprite carries
 * only the BODY. Faces LEFT (helm/visor low-front). Walk strides the greaves; the
 * back frame is the helm's horns from behind and the full cloak, no visor.
 */
import { Img, hex, shade, mix, mulberry32 } from '../lib/spritegen.mjs'

const PLATE = hex('#3b434f')     // cold blackened steel
const PLATE_D = hex('#232830')
const PLATE_DD = hex('#14171d')
const PLATE_L = hex('#6a7688')   // lit steel edge
const PLATE_HL = hex('#9aa8bc')  // hot rim highlight
const TAB = hex('#1c2331')       // tattered dark tabard
const TAB_D = hex('#12161f')
const TAB_L = hex('#2e3a50')
const SIGIL = hex('#b8c0cc')     // pale bone sigil
const CLOAK = hex('#15171e')     // near-black war-cloak
const CLOAK_L = hex('#262b36')
const GLOW = hex('#7fe6ff')      // cold visor deathfire
const GLOW_C = hex('#e6faff')
const GOLD = hex('#8a7430')      // tarnished brass trim
const OUT = [10, 12, 16, 255]    // cold near-black outline

const draw = (walk, back) => (S) => {
  const W = 32 * S, H = 52 * S
  const img = new Img(W, H)
  const rnd = mulberry32(walk ? 6402 : back ? 6403 : 6401)
  const P = (x, y) => [x * S, y * S]
  const TH = Math.max(1, Math.round(S))
  const st = walk ? 1.8 * S : 0

  // ═══ CLOAK (drawn FIRST, behind everything) ═══
  if (back) {
    img.ellipse(...P(16, 30), 10 * S, 15 * S, CLOAK)               // full cloak drape
    img.ellipse(...P(13.5, 22), 6 * S, 8 * S, CLOAK_L)            // lit near fold
    for (let i = 0; i < 6; i++) img.line((9 + i * 2.6) * S, 15 * S, (8 + i * 2.6) * S, 44 * S, CLOAK, 1) // deep folds
    img.line(...P(16, 14), ...P(16, 44), PLATE_DD, TH)           // centre seam
  } else {
    img.tri(...P(9, 15), ...P(6.5, 40), ...P(13, 38), CLOAK)      // cloak edge past the near side
    img.tri(...P(22, 15), ...P(25.5, 40), ...P(19, 38), CLOAK)    // and the far side
    img.line(...P(7, 20), ...P(8, 38), CLOAK_L, 1)
  }

  // ═══ GREAVES — plated legs into sabatons, on the bottom edge ═══
  const leg = (hx, sw, front) => {
    const c = front ? PLATE : PLATE_D
    img.line(hx, 31 * S, hx - 0.6 * S + sw, 41 * S, c, Math.max(4, Math.round(4.4 * S)))  // cuisse+greave
    img.ellipse(hx - 0.4 * S + sw, 36 * S, 2.6 * S, 2 * S, shade(c, 1.18))                // knee cop
    img.set(hx - 0.4 * S + sw, 35.4 * S, PLATE_HL)
    img.rect(hx - 4 * S + sw, 46.5 * S, 5.6 * S, 3.6 * S, shade(c, 0.85))                 // sabaton
    img.rect(hx - 4 * S + sw, 46.5 * S, 5.6 * S, 1.1 * S, PLATE_L)
    if (S >= 2) img.line((hx - 1.4) * S + sw, 32 * S, (hx - 2) * S + sw, 40 * S, PLATE_L, 1) // greave edge light
  }
  leg(19 * S, -st, false)   // far leg
  leg(13 * S, st, true)     // near leg

  // ═══ FAULD + belt over the hips ═══
  img.ellipse(...P(16, 31), 8 * S, 3.6 * S, PLATE_D)
  for (let i = 0; i < 5; i++) img.rect((9 + i * 2.8) * S, 29.5 * S, 2.4 * S, 3.2 * S, i % 2 ? PLATE : PLATE_D) // fauld lames
  img.rect(8 * S, 28.4 * S, 16 * S, 1.8 * S, PLATE_DD)          // belt
  img.rect(14.6 * S, 28 * S, 3 * S, 2.6 * S, GOLD)             // buckle
  img.set(...P(15.6, 28.8), shade(GOLD, 1.5))

  // ═══ TABARD over the breastplate ═══
  img.rect(11.5 * S, 14 * S, 9 * S, 15 * S, TAB)
  img.rect(11.5 * S, 14 * S, 1.4 * S, 15 * S, TAB_L)           // lit inner edge
  // ragged hem
  for (let i = 0; i < 5; i++) img.tri((11.5 + i * 1.9) * S, 28 * S, (12.4 + i * 1.9) * S, (30.5 + (i % 2) * 1) * S, (13.3 + i * 1.9) * S, 28 * S, TAB_D)

  // ═══ BREASTPLATE ═══
  img.ellipse(...P(16, 20), 7.4 * S, 8 * S, PLATE)
  img.ellipse(...P(13.6, 15.5), 5 * S, 3.2 * S, PLATE_L)       // lit upper cuirass
  img.ellipse(...P(18, 23), 4.6 * S, 3.8 * S, PLATE_D)         // shadowed lower
  if (!back) {
    img.line(...P(16, 14.5), ...P(16, 27), PLATE_DD, TH)       // central ridge
    // bone sigil on the tabard
    img.ellipse(...P(16, 20), 2.2 * S, 2.2 * S, SIGIL)         // skull sigil
    img.set(...P(15.2, 19.6), hex('#1a1e26')); img.set(...P(16.8, 19.6), hex('#1a1e26')) // eye holes
    img.rect(15.2 * S, 21 * S, 1.8 * S, 1.4 * S, SIGIL)        // jaw
    if (S >= 2) { img.set(...P(15.4, 22), TAB_D); img.set(...P(16.2, 22), TAB_D) }
    img.line(...P(12, 15.5), ...P(13, 25), PLATE_HL, 1)        // cuirass edge glint
  } else {
    img.line(...P(16, 14), ...P(16, 28), PLATE_DD, TH)         // backplate ridge
    img.ellipse(...P(13.2, 17), 3 * S, 3.4 * S, PLATE_L)      // near shoulder plate
    img.ellipse(...P(18.8, 17), 3 * S, 3.4 * S, PLATE_D)
  }

  // ═══ SPIKED PAULDRONS + FAR ARM ═══
  const farSw = walk ? -1.5 * S : 0
  // far pauldron + arm
  img.ellipse(...P(20.5, 15), 3.8 * S, 3.2 * S, PLATE_D)
  img.tri(...P(22.5, 13.5), ...P(24.5, 11), ...P(23.5, 15), PLATE_D)   // shoulder spike
  img.line(...P(20.5, 16), 23.5 * S + farSw, 25 * S, PLATE_D, Math.max(3, Math.round(3.2 * S))) // arm
  img.ellipse(24 * S + farSw, 26.5 * S, 2.2 * S, 2 * S, PLATE_DD)      // gauntlet fist

  // near pauldron (big, spiked)
  img.ellipse(...P(11.5, 14.5), 4.6 * S, 3.8 * S, PLATE)
  img.ellipse(...P(10.2, 13), 3 * S, 2 * S, PLATE_L)
  img.tri(...P(9, 13), ...P(6.5, 10), ...P(8, 15), PLATE_D)          // shoulder spike
  img.tri(...P(10.5, 12), ...P(9, 9), ...P(11.5, 13), PLATE_D)       // second spike
  if (S >= 2) { img.set(...P(7.2, 10.6), PLATE_L); img.set(...P(9.6, 9.6), PLATE_L) } // spike tips glint

  if (!back) {
    // ═══ GREAT-HELM — horned, single burning visor slit ═══
    img.ellipse(...P(12, 9), 4.8 * S, 5.2 * S, PLATE)               // helm dome
    img.ellipse(...P(10.6, 6.6), 3.4 * S, 2.4 * S, PLATE_L)        // lit crown
    img.ellipse(...P(11, 11.5), 3.6 * S, 2.4 * S, PLATE_D)         // lower faceplate
    // horns sweeping up-and-back from the temples (broad root → curved tip)
    img.tri(...P(13.6, 7), ...P(19.5, 3.5), ...P(15.4, 8.2), PLATE_D)   // far horn root
    img.tri(...P(19.5, 3.5), ...P(21, 2), ...P(18.2, 4.4), PLATE_D)     // far horn tip
    img.line(...P(14.4, 6.6), ...P(20.6, 2.4), PLATE_L, TH)
    img.tri(...P(9.6, 7), ...P(4.2, 4), ...P(8, 8.2), PLATE)            // near horn root
    img.tri(...P(4.2, 4), ...P(2.8, 2.6), ...P(5.6, 5), PLATE)         // near horn tip
    img.line(...P(9, 6.6), ...P(3.4, 3), PLATE_L, TH)
    // the burning visor slit (the "face")
    img.rect(7.2 * S, 9.4 * S, 6.4 * S, 1.4 * S, PLATE_DD)          // slit recess
    img.rect(7.4 * S, 9.6 * S, 6 * S, 0.9 * S, GLOW)
    img.set(...P(9, 9.9), GLOW_C); img.set(...P(11.4, 9.9), GLOW_C)
    if (S >= 2) { img.rect(7.4 * S, 9 * S, 6 * S, 0.5 * S, shade(GLOW, 0.55)); img.set(...P(8, 9.9), GLOW_C) } // glow bleed above the slit
    // helm ridge + rivets
    img.line(...P(12, 4.5), ...P(12, 12), PLATE_DD, TH)
    if (S >= 2) for (const [rx, ry] of [[8.4, 8], [15.4, 8], [12, 12.6]]) img.set(rx * S, ry * S, PLATE_HL)

    // ═══ NEAR ARM — plated, gauntlet fist (rig blade goes here) ═══
    img.line(...P(11.5, 16), 8.5 * S - st, 24 * S, PLATE, Math.max(3, Math.round(3.4 * S))) // rerebrace
    img.ellipse(9.8 * S - st, 20 * S, 2.4 * S, 2 * S, shade(PLATE, 1.16))  // elbow cop
    img.line(8.5 * S - st, 24 * S, 9.6 * S - st, 30 * S, PLATE_D, Math.max(3, Math.round(2.8 * S))) // vambrace
    img.ellipse(9.8 * S - st, 30.5 * S, 2.4 * S, 2.2 * S, PLATE)     // gauntlet fist
    img.set(9.2 * S - st, 30 * S, PLATE_L)
    if (S >= 2) img.line((8.6) * S - st, 17 * S, (9.4) * S - st, 23 * S, PLATE_L, 1)  // arm edge light
  } else {
    // ═══ BACK VIEW — helm + horns from behind, no visor ═══
    img.ellipse(...P(12.5, 9), 4.8 * S, 5.2 * S, PLATE)             // helm back
    img.ellipse(...P(12.5, 6.6), 3.4 * S, 2 * S, PLATE_L)
    img.ellipse(...P(12.5, 11.4), 3.4 * S, 2.2 * S, PLATE_D)       // nape guard
    img.tri(...P(14.6, 7), ...P(20, 3.4), ...P(16.2, 8.2), PLATE_D) // horns from behind, swept up-back
    img.tri(...P(20, 3.4), ...P(21.4, 2), ...P(18.7, 4.3), PLATE_D)
    img.tri(...P(10.4, 7), ...P(5, 3.4), ...P(8.8, 8.2), PLATE_D)
    img.tri(...P(5, 3.4), ...P(3.6, 2), ...P(6.3, 4.3), PLATE_D)
    img.line(...P(15.4, 6.6), ...P(21, 2.4), PLATE_L, TH)
    img.line(...P(9.6, 6.6), ...P(4, 2.4), PLATE_L, TH)
    img.line(...P(12.5, 5), ...P(12.5, 12), PLATE_DD, TH)          // helm seam
    // near arm from behind
    img.line(...P(11.5, 16), 8.8 * S - st, 24 * S, PLATE_D, Math.max(3, Math.round(3.4 * S)))
    img.line(8.8 * S - st, 24 * S, 9.8 * S - st, 30 * S, PLATE_DD, Math.max(3, Math.round(2.8 * S)))
    img.ellipse(9.9 * S - st, 30.5 * S, 2.3 * S, 2.1 * S, PLATE_D)
  }

  img.outline(OUT)
  return img
}

export const sprites = [
  { name: 'monster-dreadknight', draw: draw(false, false) },
  { name: 'monster-dreadknight-walk', draw: draw(true, false) },
  { name: 'monster-dreadknight-back', draw: draw(false, true) }
]
