/**
 * GOBLIN — a small, hunched green humanoid: big pointed ears, a large hooked
 * nose, glinting yellow eyes, sharp teeth, crude leather rags/loincloth and a
 * little rusty dagger. UPRIGHT + FRONT-FACING (head top, two arms, two legs,
 * feet on the bottom edge) like the town villager sprite. Canvas ~26×34.
 */
import { Img, hex, shade, mix, mulberry32 } from '../lib/spritegen.mjs'

const SKIN = hex('#6a8a3a')       // green skin base
const SKIN_D = hex('#4a6a24')     // shadowed skin
const SKIN_DD = shade(SKIN_D, 0.8)
const SKIN_L = hex('#8aa858')     // sunlit skin
const EYE = hex('#e8d24a')        // sickly yellow eye
const EYE_D = hex('#8a6a10')
const TOOTH = hex('#e6e2cc')
const RAG = hex('#6a4a2a')        // leather rag / loincloth
const RAG_D = shade(RAG, 0.68)
const RAG_L = shade(RAG, 1.28)
const BLADE = hex('#9a9488')      // rusty iron blade
const BLADE_L = hex('#c4c0b2')
const RUST = hex('#7a4a2a')
const GRIP = hex('#3a2412')
const OUT = [16, 22, 10, 255]     // green-black outline

const draw = (walk) => (S) => {
  const W = 26 * S, H = 34 * S
  const img = new Img(W, H)
  const rnd = mulberry32(walk ? 7102 : 7101)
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
  img.ellipse(13 * S, 17 * S, 5 * S, 3.5 * S, SKIN)   // rounded belly
  img.ellipse(13 * S, 16 * S, 4 * S, 2 * S, SKIN_L)   // belly highlight
  R(9, 11, 8, 2, SKIN_L)                 // hunched-shoulder highlight
  // ribs / collarbone shading
  P(11, 13, SKIN_D); P(14, 13, SKIN_D); P(13, 15, SKIN_D)
  img.speckle(rnd, SKIN_D, 0.08, 8 * S, 12 * S, 18 * S, 19 * S)
  // a crude strap across the chest
  for (let i = 0; i < 8; i++) P(9 + i, 12 + i * 0.5, i % 2 ? RAG : RAG_D)

  // ── arms: thin, long, dangling (goblins hunch with low shoulders) ──
  // left arm hangs, right arm holds the dagger up
  const asw = walk ? 1.2 : 0
  // left (viewer) arm
  R(5 - asw * 0.5, 12, 2, 6, SKIN_D)
  R(5 - asw * 0.5, 17, 2, 3, SKIN)       // forearm
  R(4.5 - asw * 0.5, 19, 3, 2, SKIN_L)   // three-clawed hand
  if (S >= 2) { P(4.5 - asw * 0.5, 20, SKIN_D); P(6.5 - asw * 0.5, 20, SKIN_D) }
  // right (viewer) arm — bent, brandishing dagger
  R(18, 12, 2, 5, SKIN)
  R(18 + asw, 14, 2, 4, SKIN_D)          // forearm angling out
  R(18.5 + asw, 16, 3, 2, SKIN_L)        // fist

  // ── rusty dagger in the right fist ──
  R(20 + asw, 8, 1, 8, BLADE)            // blade
  R(20 + asw, 8, 1, 4, BLADE_L)          // blade glint (upper)
  P(20 + asw, 12, RUST); P(20 + asw, 14, RUST)
  R(19 + asw, 16, 3, 1, GRIP)            // crossguard
  R(20 + asw, 17, 1, 2, GRIP)            // grip
  if (S >= 2) { img.set((20 + asw) * S, 8 * S, [240, 240, 230, 255]); P(21 + asw, 15, RUST) }

  // ── head: big, sunk low between the shoulders (hunched) ──
  img.ellipse(13 * S, 7 * S, 5 * S, 4.5 * S, SKIN)
  img.ellipse(13 * S, 8.5 * S, 4.5 * S, 3 * S, SKIN_D)   // heavy jaw/cheek shadow
  img.ellipse(13 * S, 5.5 * S, 4 * S, 2.2 * S, SKIN_L)   // brow highlight
  R(11, 10, 5, 2, SKIN_D)                                 // under-chin
  R(11, 3, 5, 1, SKIN_L)

  // ── big pointed ears sticking out sideways ──
  img.tri(8 * S, 4 * S, 1 * S, 2 * S, 8 * S, 9 * S, SKIN)          // left ear
  img.tri(7 * S, 5 * S, 2.5 * S, 3.5 * S, 7 * S, 8 * S, SKIN_D)    // left inner
  img.tri(18 * S, 4 * S, 25 * S, 2 * S, 18 * S, 9 * S, SKIN)       // right ear
  img.tri(19 * S, 5 * S, 23.5 * S, 3.5 * S, 19 * S, 8 * S, SKIN_L) // right inner (lit)
  if (S >= 2) { img.set(3 * S, 3 * S, SKIN_L); img.set(23 * S, 3 * S, SKIN_D) }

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

  img.outline(OUT)
  return img
}

export const sprites = [
  { name: 'monster-goblin', draw: draw(false) },
  { name: 'monster-goblin-walk', draw: draw(true) }
]
