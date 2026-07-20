/**
 * GOBLIN WARRIOR — a tougher, war-band goblin: the same hunched green
 * silhouette as the base goblin, but darker, battle-worn skin, a leather
 * X-strap harness across the chest (front and back) marking him as armed and
 * organized, a short sword in the right fist in place of the rusty dagger,
 * and a small round wooden shield strapped to the left forearm where the
 * base goblin's free hand used to dangle. UPRIGHT + FRONT-FACING, same
 * canvas ~26×34 and pose as `goblin.mjs`.
 *
 * The BACK frame stays mandatory: same ears-from-behind / spine / shoulder
 * blades as the base goblin, with the harness straps carrying on across his
 * back so the slab reads consistently from every angle.
 */
import { Img, hex, shade, mix, mulberry32 } from '../lib/spritegen.mjs'

const SKIN = hex('#5a7a2e')       // darker, battle-worn green skin base
const SKIN_D = shade(SKIN, 0.7)   // shadowed skin
const SKIN_DD = shade(SKIN_D, 0.8)
const SKIN_L = shade(SKIN, 1.3)   // sunlit skin
const EYE = hex('#e8d24a')        // sickly yellow eye (unchanged — still goblin)
const EYE_D = hex('#8a6a10')
const TOOTH = hex('#e6e2cc')
const RAG = hex('#6a4a2a')        // leather rag / loincloth / harness / shield face
const RAG_D = shade(RAG, 0.68)
const RAG_L = shade(RAG, 1.28)
const BLADE = hex('#9a9488')      // rusty iron blade
const BLADE_L = hex('#c4c0b2')
const RUST = hex('#7a4a2a')
const GRIP = hex('#3a2412')
const OUT = [12, 18, 6, 255]      // green-black outline, a touch darker

const draw = (walk, back) => (S) => {
  const W = 26 * S, H = 34 * S
  const img = new Img(W, H)
  const rnd = mulberry32(walk ? 7112 : back ? 7113 : 7111)
  const R = (x, y, w, h, c) => img.rect(x * S, y * S, w * S, h * S, c)
  const P = (x, y, c) => img.rect(x * S, y * S, S, S, c)

  // ── legs: thin, slightly bandy; splayed feet on the ground ──
  const sw = walk ? 1.5 : 0
  // left leg (forward on walk)
  R(8 - sw, 22, 3, 9, SKIN_D)
  R(8 - sw, 22, 1, 9, SKIN_DD)
  R(6.5 - sw, 30, 5, 3, SKIN_D)          // splayed foot
  R(6.5 - sw, 32, 5, 1, SKIN_DD)
  // right leg (back on walk)
  R(15 + sw, 22, 3, 9, SKIN)
  R(17 + sw, 22, 1, 9, SKIN_D)
  R(15 + sw, 30, 5, 3, SKIN)
  R(15 + sw, 32, 5, 1, SKIN_DD)
  // toe claws
  if (S >= 2) {
    for (const fx of [6.5 - sw, 8 - sw, 9.5 - sw]) img.rect((fx) * S, 33 * S - 1, S, 1, hex('#d8d0b0'))
    for (const fx of [15 + sw, 16.5 + sw, 18 + sw]) img.rect((fx) * S, 33 * S - 1, S, 1, hex('#d8d0b0'))
  }

  // ── loincloth / hip rags over the crotch ──
  R(8, 19, 10, 5, RAG)
  R(8, 19, 10, 1, RAG_L)
  R(11, 22, 4, 3, RAG_D)                 // hanging flap
  R(7, 20, 2, 4, RAG_D)                  // side tatters
  R(17, 20, 2, 3, RAG_D)
  if (S >= 2) { img.speckle(rnd, RAG_D, 0.18, 8 * S, 19 * S, 18 * S, 24 * S); P(9, 21, RAG_L); P(16, 20, RAG_L) }

  // ── torso: hunched, narrow, pot-bellied ──
  R(8, 11, 10, 9, SKIN)
  R(8, 11, 2, 9, SKIN_D)                 // left flank shadow
  R(16, 11, 2, 9, SKIN_D)                // right flank shadow
  img.ellipse(13 * S, 17 * S, 5 * S, 3.5 * S, SKIN)   // rounded belly / back mass
  R(9, 11, 8, 2, SKIN_L)                 // hunched-shoulder highlight (reads either way)
  if (!back) {
    img.ellipse(13 * S, 16 * S, 4 * S, 2 * S, SKIN_L)   // belly highlight
    // ribs / collarbone shading
    P(11, 13, SKIN_D); P(14, 13, SKIN_D); P(13, 15, SKIN_D)
    img.speckle(rnd, SKIN_D, 0.08, 8 * S, 12 * S, 18 * S, 19 * S)
    // crude leather X-strap harness across the chest (armed & organized)
    for (let i = 0; i < 8; i++) P(9 + i, 12 + i * 0.5, i % 2 ? RAG : RAG_D)      // strap ↘
    for (let i = 0; i < 8; i++) P(16 - i, 12 + i * 0.5, i % 2 ? RAG_D : RAG)     // strap ↙ crosses it
  } else {
    // knobbly spine + jutting shoulder blades instead of belly/ribs
    for (let i = 0; i < 8; i++) P(13, 12 + i, i % 2 ? SKIN_D : SKIN_DD)
    img.ellipse(10.5 * S, 14 * S, 2 * S, 1.8 * S, SKIN_D)  // left shoulder blade
    img.ellipse(15.5 * S, 14 * S, 2 * S, 1.8 * S, SKIN_D)  // right shoulder blade
    img.ellipse(13 * S, 18 * S, 3.5 * S, 1.6 * S, SKIN_D)  // small of the back
    img.speckle(rnd, SKIN_D, 0.08, 8 * S, 12 * S, 18 * S, 19 * S)
    // the same harness X, carrying on across his back
    for (let i = 0; i < 8; i++) P(9 + i, 15 - i * 0.5, i % 2 ? RAG : RAG_D)
    for (let i = 0; i < 8; i++) P(16 - i, 15 - i * 0.5, i % 2 ? RAG_D : RAG)
  }

  // ── arms: thin, long (goblins hunch with low shoulders) ──
  // left arm braces a small shield, right arm holds the sword up
  const asw = walk ? 1.2 : 0
  // left (viewer) arm
  R(5 - asw * 0.5, 12, 2, 6, SKIN_D)
  R(5 - asw * 0.5, 17, 2, 3, SKIN)       // forearm
  R(4.5 - asw * 0.5, 19, 3, 2, SKIN_L)   // gripping fist (behind the shield boss)

  // ── small round wooden shield strapped to the left forearm ──
  const shieldX = (4 - asw * 0.5) * S
  img.ellipse(shieldX, 18 * S, 3.2 * S, 4 * S, RAG)         // wooden face
  img.ellipse(shieldX, 18 * S, 2.4 * S, 3.2 * S, RAG_L)     // inner panel highlight
  img.ellipse(shieldX, 18 * S, 1 * S, 1 * S, BLADE)         // iron boss
  if (S >= 2) { img.set(shieldX - 2 * S, 15 * S, RAG_D); img.set(shieldX - 2 * S, 21 * S, RAG_D) }

  // right (viewer) arm — bent, brandishing the sword
  R(18, 12, 2, 5, SKIN)
  R(18 + asw, 14, 2, 4, SKIN_D)          // forearm angling out
  R(18.5 + asw, 16, 3, 2, SKIN_L)        // fist

  // ── short sword in the right fist (longer blade than a mere dagger) ──
  R(20 + asw, 5, 1, 11, BLADE)           // blade (extended)
  R(20 + asw, 5, 1, 6, BLADE_L)          // blade glint (upper)
  P(20 + asw, 12, RUST); P(20 + asw, 14, RUST)
  R(19 + asw, 16, 3, 1, GRIP)            // crossguard
  R(20 + asw, 17, 1, 2, GRIP)            // grip
  if (S >= 2) { img.set((20 + asw) * S, 5 * S, [240, 240, 230, 255]); P(21 + asw, 15, RUST) }

  // ── head: big, sunk low between the shoulders (hunched) ──
  img.ellipse(13 * S, 7 * S, 5 * S, 4.5 * S, SKIN)
  if (!back) {
    img.ellipse(13 * S, 8.5 * S, 4.5 * S, 3 * S, SKIN_D)   // heavy jaw/cheek shadow
    img.ellipse(13 * S, 5.5 * S, 4 * S, 2.2 * S, SKIN_L)   // brow highlight
    R(11, 10, 5, 2, SKIN_D)                                 // under-chin
  } else {
    // rounded back of the skull: lit on the crown, shadowed into the nape
    img.ellipse(13 * S, 5.5 * S, 4 * S, 2.2 * S, SKIN_L)    // crown catch-light
    img.ellipse(13 * S, 8.5 * S, 4.5 * S, 3 * S, SKIN_D)    // nape shadow
    img.ellipse(13 * S, 7.5 * S, 2.6 * S, 2.2 * S, mix(SKIN, SKIN_D, 0.5)) // occipital bulge
    R(11, 10, 5, 2, SKIN_DD)                                // deep neck shadow
  }
  R(11, 3, 5, 1, SKIN_L)

  // ── big pointed ears sticking out sideways (silhouette — both views) ──
  img.tri(8 * S, 4 * S, 1 * S, 2 * S, 8 * S, 9 * S, SKIN)          // left ear
  img.tri(18 * S, 4 * S, 25 * S, 2 * S, 18 * S, 9 * S, SKIN)       // right ear
  if (!back) {
    img.tri(7 * S, 5 * S, 2.5 * S, 3.5 * S, 7 * S, 8 * S, SKIN_D)    // left inner
    img.tri(19 * S, 5 * S, 23.5 * S, 3.5 * S, 19 * S, 8 * S, SKIN_L) // right inner (lit)
    if (S >= 2) { img.set(3 * S, 3 * S, SKIN_L); img.set(23 * S, 3 * S, SKIN_D) }
  } else {
    // the BACKS of the ears: no pink hollow, just taut skin over cartilage
    img.tri(7.5 * S, 4.5 * S, 2 * S, 2.8 * S, 7.5 * S, 8.5 * S, SKIN_D)
    img.tri(18.5 * S, 4.5 * S, 24 * S, 2.8 * S, 18.5 * S, 8.5 * S, SKIN_D)
    if (S >= 2) {
      img.line(6.5 * S, 4 * S, 2.5 * S, 3 * S, SKIN_DD, 1)   // cartilage ridge
      img.line(19.5 * S, 4 * S, 23.5 * S, 3 * S, SKIN_DD, 1)
    }
  }

  if (!back) {
    // ── large hooked nose (signature) ──
    R(12, 6, 2, 4, SKIN)                   // bridge
    R(12, 6, 1, 4, SKIN_L)                 // lit side of nose
    R(13, 6, 1, 4, SKIN_D)
    R(12, 9, 3, 2, SKIN_D)                 // bulbous hooked tip curling down
    P(14, 10, SKIN_DD)                     // hook underside
    P(11, 9, SKIN_D)                       // nostril shadow

    // ── glinting yellow eyes, deep-set under a heavy brow ──
    R(9, 6, 2, 2, EYE); R(15, 6, 2, 2, EYE)
    P(9, 6, EYE_D); P(16, 6, EYE_D)        // pupils / outer
    R(9, 5, 2, 1, SKIN_D); R(15, 5, 2, 1, SKIN_D)   // brow ridge
    if (S >= 2) { img.set(10 * S, 6 * S, [255, 250, 200, 255]); img.set(16 * S, 6 * S, [255, 250, 200, 255]) }

    // ── sharp fanged grin ──
    R(10, 11, 6, 1, hex('#2a1810'))        // mouth line
    for (const tx of [10, 12, 14, 15]) P(tx, 11, TOOTH)   // teeth
    if (S >= 2) { P(11, 11, hex('#c8c2a8')); P(13, 11, hex('#c8c2a8')) }
  } else {
    // ── nape: a few lank strands over the neck. NO nose, eyes or grin. ──
    if (S >= 2) {
      for (let i = 0; i < 5; i++) img.set((10.5 + i * 1.2) * S, (9.5 + (i % 2) * 0.8) * S, SKIN_DD)
      img.set(13 * S, 10 * S, shade(SKIN_DD, 0.85))  // top of the spine
    }
  }

  img.outline(OUT)
  return img
}

export const sprites = [
  { name: 'monster-goblinwarrior', draw: draw(false, false) },
  { name: 'monster-goblinwarrior-walk', draw: draw(true, false) },
  { name: 'monster-goblinwarrior-back', draw: draw(false, true) }
]
