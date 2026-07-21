/**
 * SKELETON WARRIOR — a risen crypt soldier (floor 4): bleached, cracked bone
 * strung with grave-rags and a rusted iron helm, hollow eye-sockets lit by a cold
 * blue deathfire, an exposed ribcage over a dark void, a notched rusty sword in
 * the near fist and a battered round shield on the far arm. Faces LEFT (skull/jaw
 * low-front). The walk frame strides + swings the sword; the back frame is a
 * spine + shoulder-blades + the shield's back and helm rim, no face.
 */
import { Img, hex, shade, mix, mulberry32 } from '../lib/spritegen.mjs'

const BONE = hex('#d8d0b6')      // bleached bone
const BONE_D = hex('#a49a7c')    // shadowed bone
const BONE_DD = hex('#726a52')   // deep crevice
const BONE_L = hex('#f0ead2')    // lit bone
const VOID = hex('#0c0d12')      // the dark interior of the ribcage/skull
const GLOW = hex('#6fd4ff')      // cold deathfire eye-glow
const GLOW_C = hex('#e6faff')    // hot glow core
const RAG = hex('#4a4436')       // grave-rag cloth
const RAG_D = hex('#2f2b21')
const RAG_L = hex('#6c644e')
const IRON = hex('#5a5e64')      // rusted iron helm / sword
const IRON_L = hex('#8f949a')
const IRON_D = hex('#33363b')
const RUST = hex('#7a4a2c')      // rust bloom
const SHIELD = hex('#6b5333')    // battered wood shield
const SHIELD_L = hex('#927449')
const SHIELD_D = hex('#443019')
const OUT = [16, 16, 20, 255]    // cold dark outline

const draw = (walk, back) => (S) => {
  const W = 30 * S, H = 42 * S
  const img = new Img(W, H)
  const rnd = mulberry32(walk ? 5502 : back ? 5503 : 5501)
  const P = (x, y) => [x * S, y * S]
  const TH = Math.max(1, Math.round(S))
  const st = walk ? 1.6 * S : 0

  // ═══ LEG BONES — femur→tibia→bony foot, planted on the bottom edge ═══
  const leg = (hx, sw, c) => {
    img.line(hx, 27 * S, hx - 1 * S + sw, 34 * S, c, Math.max(2, Math.round(2.4 * S))) // femur
    img.ellipse(hx - 1 * S + sw, 34.5 * S, 1.6 * S, 1.4 * S, shade(c, 0.9))             // knee knob
    img.line(hx - 1 * S + sw, 35 * S, hx - 1.4 * S + sw, 40 * S, c, Math.max(2, Math.round(2 * S))) // tibia
    img.rect(hx - 3.4 * S + sw, 40 * S, 4.4 * S, 1.8 * S, shade(c, 0.85))               // bony foot
    for (let k = 0; k < 3; k++) img.set(hx - 3.2 * S + sw + k * 1.4 * S, 41.4 * S, shade(c, 0.7)) // toe bones
    if (S >= 2) img.line(hx - 0.6 * S, 28 * S, hx - 1 * S + sw, 33 * S, shade(c, 1.12), 1) // femur highlight
  }
  leg(17 * S, -st, BONE_D)  // far leg
  leg(12 * S, st, BONE)     // near leg

  // ═══ PELVIS + rag skirt over the hips ═══
  img.ellipse(...P(14, 26), 5 * S, 3 * S, BONE)
  img.ellipse(...P(14, 27.5), 4 * S, 1.6 * S, BONE_DD)             // pelvic hollow
  img.ellipse(...P(14, 27), 6 * S, 3.4 * S, RAG)                   // rag loin
  img.ellipse(...P(14, 26), 5.6 * S, 1.6 * S, RAG_L)
  for (let i = 0; i < 6; i++) {
    const hx = 9.5 + i * 1.7
    img.tri(...P(hx, 28), ...P(hx + 0.8, 31 + (i % 3) * 0.7), ...P(hx + 1.6, 28), i % 2 ? RAG_D : RAG)
  }

  // ═══ SPINE + RIBCAGE ═══
  img.line(...P(14, 24), ...P(14, 14), BONE, Math.max(2, Math.round(1.8 * S)))          // spine
  if (!back) {
    img.ellipse(...P(14, 19), 5.4 * S, 5 * S, VOID)                // chest cavity
    // curved ribs left+right of the sternum
    for (let i = 0; i < 5; i++) {
      const ry = 15.6 + i * 1.7, rw = 5.2 - i * 0.35
      img.line(...P(14, ry), ...P(14 - rw, ry + 1.1), BONE, TH)
      img.line(...P(14, ry), ...P(14 + rw, ry + 1.1), BONE_D, TH)
    }
    img.line(...P(14, 15), ...P(14, 23), BONE_L, TH)              // sternum
  } else {
    img.ellipse(...P(14, 19), 5.6 * S, 5 * S, BONE)               // solid back of the ribcage
    img.ellipse(...P(11.5, 17.5), 2.8 * S, 3 * S, mix(BONE, BONE_L, 0.4)) // near shoulder blade
    img.ellipse(...P(16.5, 17.5), 2.8 * S, 3 * S, mix(BONE, BONE_D, 0.4))
    img.line(...P(14, 14), ...P(14, 24), BONE_DD, TH)             // spine groove
    for (let i = 0; i < 5; i++) img.line(...P(11 + i * 1.5, 15 + i * 0.3), ...P(11 + i * 1.5, 23 - i * 0.3), BONE_D, 1) // vertebra ridges
    img.speckle(rnd, BONE_D, 0.08, 9 * S, 15 * S, 19 * S, 24 * S)
  }
  // collarbones + shoulder knobs
  img.ellipse(...P(10, 14.5), 2 * S, 1.6 * S, BONE)
  img.ellipse(...P(18, 14.5), 2 * S, 1.6 * S, BONE_D)

  // ═══ FAR ARM + round SHIELD ═══
  const farSw = walk ? -1.4 * S : 0
  img.line(...P(18, 15), 22 * S, 24 * S + farSw, BONE_D, Math.max(2, Math.round(2 * S)))
  img.ellipse(23 * S, 25 * S + farSw, 4.6 * S, 4.6 * S, SHIELD)    // shield
  img.ellipse(23 * S, 25 * S + farSw, 4.6 * S, 4.6 * S, SHIELD)    // (solid)
  img.ellipse(21.6 * S, 23.6 * S + farSw, 2.2 * S, 2 * S, SHIELD_L)
  img.ellipse(24 * S, 26.6 * S + farSw, 2.4 * S, 1.8 * S, SHIELD_D)
  img.ellipse(23 * S, 25 * S + farSw, 1.4 * S, 1.4 * S, IRON)      // iron boss
  img.set(22.4 * S, 24.4 * S + farSw, IRON_L)
  if (S >= 2) for (let a = 0; a < 6; a++) { const an = a / 6 * Math.PI * 2; img.set((23 + Math.cos(an) * 3.6) * S, (25 + Math.sin(an) * 3.6) * S + farSw, IRON_D) } // rivets

  if (!back) {
    // ═══ SKULL — faces LEFT, hollow glowing sockets, grinning teeth ═══
    img.ellipse(...P(10, 9.5), 5 * S, 4.6 * S, BONE)               // cranium
    img.ellipse(...P(11, 6.6), 4.2 * S, 2 * S, BONE_L)            // lit dome
    img.ellipse(...P(8, 11.5), 3.4 * S, 2.4 * S, BONE)            // muzzle/upper jaw
    // cheekbone + temple hollow
    img.ellipse(...P(11.5, 10.5), 1.8 * S, 1.4 * S, BONE_DD)
    // eye sockets with cold deathfire
    for (const [ex, ey] of [[8.6, 9], [11.6, 8.6]]) {
      img.ellipse(ex * S, ey * S, 1.7 * S, 1.6 * S, VOID)
      img.ellipse(ex * S, ey * S, 0.9 * S, 0.9 * S, GLOW)
      img.set(ex * S, ey * S, GLOW_C)
      if (S >= 2) { img.set((ex - 0.9) * S, ey * S, shade(GLOW, 0.7)); img.set((ex + 0.9) * S, ey * S, shade(GLOW, 0.7)) } // socket glow bleed
    }
    // nasal hole
    img.tri(...P(7, 11), ...P(7.6, 12.4), ...P(8.2, 11), VOID)
    // grinning teeth (jaw)
    img.rect(5.5 * S, 12.6 * S, 6 * S, 1.7 * S, BONE_L)
    for (let k = 0; k < 6; k++) img.line((6 + k * 1) * S, 12.6 * S, (6 + k * 1) * S, 14.2 * S, BONE_DD, TH)
    // rusted iron helm cap + brow band
    img.ellipse(...P(10.5, 5.4), 5 * S, 2.6 * S, IRON)
    img.ellipse(...P(11.5, 4.2), 3.6 * S, 1.4 * S, IRON_L)
    img.rect(6 * S, 7 * S, 8.5 * S, 1.3 * S, IRON_D)              // brow rim
    img.set(...P(13, 4), RUST); img.set(...P(8, 5), RUST)
    if (S >= 2) img.line(...P(10.5, 3.2), ...P(10.5, 7), IRON_L, 1) // helm ridge

    // ═══ NEAR ARM + rusty SWORD ═══
    img.line(...P(11, 15), 6 * S - st, 22 * S, BONE, Math.max(2, Math.round(2 * S)))     // upper arm
    img.line(6 * S - st, 22 * S, 9 * S - st, 26 * S, BONE_D, Math.max(2, Math.round(1.8 * S))) // forearm to grip
    img.ellipse(9 * S - st, 26.5 * S, 1.8 * S, 1.6 * S, BONE)     // bony hand
    // sword: crossguard + long notched blade angled forward-down
    img.rect(6.5 * S - st, 24.6 * S, 5 * S, 1.2 * S, IRON)        // crossguard
    img.line(4 * S - st, 24 * S, 12 * S - st, 25.2 * S, IRON, TH) // (aligns guard)
    img.line(9 * S - st, 25.6 * S, 2 * S - st, 37 * S, IRON, Math.max(2, Math.round(2 * S))) // blade
    img.line(9 * S - st, 25.6 * S, 2 * S - st, 37 * S, IRON_L, TH) // lit edge
    img.set(1.6 * S - st, 37.6 * S, IRON_L)                       // tip glint
    img.set(5 * S - st, 30 * S, RUST); img.set(6.5 * S - st, 27 * S, RUST) // rust on blade
  } else {
    // ═══ BACK VIEW — back of the helm + cranium, spine, no face ═══
    img.ellipse(...P(11, 9.5), 5 * S, 4.6 * S, BONE)              // back of the cranium
    img.ellipse(...P(11, 11.5), 4 * S, 2 * S, BONE_D)            // occiput shadow
    img.ellipse(...P(11, 5.4), 5 * S, 2.6 * S, IRON)             // helm from behind
    img.ellipse(...P(11, 4.4), 3.6 * S, 1.4 * S, IRON_L)
    img.rect(6.5 * S, 7 * S, 8.5 * S, 1.3 * S, IRON_D)
    img.set(...P(9, 5), RUST); img.set(...P(13, 6), RUST)
    img.line(...P(11, 8), ...P(11, 14), BONE_DD, TH)             // skull/spine seam
    img.speckle(rnd, BONE_D, 0.06, 7 * S, 6 * S, 15 * S, 13 * S)
    // near arm from behind (sword drops behind the hip)
    img.line(...P(11, 15), 6.5 * S - st, 22 * S, BONE_D, Math.max(2, Math.round(2 * S)))
    img.line(6.5 * S - st, 22 * S, 9 * S - st, 26 * S, BONE_DD, Math.max(2, Math.round(1.8 * S)))
    img.line(9 * S - st, 25.6 * S, 3 * S - st, 36 * S, IRON_D, Math.max(2, Math.round(2 * S)))
  }

  img.outline(OUT)
  return img
}

export const sprites = [
  { name: 'monster-skeleton', draw: draw(false, false) },
  { name: 'monster-skeleton-walk', draw: draw(true, false) },
  { name: 'monster-skeleton-back', draw: draw(false, true) }
]
