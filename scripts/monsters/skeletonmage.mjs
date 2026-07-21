/**
 * SKELETON MAGE — a crypt necromancer (floor 4/5): a tall gaunt skeleton wrapped
 * in a tattered hooded robe of grave-cloth, its skull sunk in the hood's shadow
 * with two cold violet deathfire sockets, one bony claw clutching a gnarled black
 * staff crowned with a floating arcane crystal that spits motes of purple magic.
 * Faces LEFT (hooded skull low-front, staff forward). The walk frame sways the
 * hem + bobs the orb; the back frame is the hood's crown and robe spine, no face.
 */
import { Img, hex, shade, mix, mulberry32 } from '../lib/spritegen.mjs'

const ROBE = hex('#3a2f46')      // deep violet-black grave robe
const ROBE_D = hex('#231b2c')    // shadowed robe
const ROBE_DD = shade(hex('#231b2c'), 0.6) // hood void
const ROBE_L = hex('#584a68')    // lit robe fold
const ROBE_LL = hex('#7a6a8e')   // hot fold rim
const TRIM = hex('#6a5a2e')      // frayed tarnished-gold hem trim
const TRIM_L = hex('#a89154')
const BONE = hex('#d8d0b6')      // bone hand / jaw
const BONE_D = hex('#a49a7c')
const BONE_L = hex('#f0ead2')
const VOID = hex('#0c0a12')      // socket / hood dark
const GLOW = hex('#b070ff')      // violet deathfire
const GLOW_C = hex('#efe0ff')    // hot core
const STAFF = hex('#2a2018')     // gnarled black staff
const STAFF_L = hex('#4c3c2a')
const ORB = hex('#8a3cff')       // arcane crystal
const ORB_L = hex('#d8b0ff')
const ORB_C = hex('#ffffff')
const MOTE = hex('#c89cff')      // drifting magic motes
const OUT = [14, 11, 20, 255]    // dark violet outline

const draw = (walk, back) => (S) => {
  const W = 32 * S, H = 46 * S
  const img = new Img(W, H)
  const rnd = mulberry32(walk ? 6602 : back ? 6603 : 6601)
  const P = (x, y) => [x * S, y * S]
  const TH = Math.max(1, Math.round(S))
  const sway = walk ? 1.4 * S : 0
  const bob = walk ? -1.2 * S : 0

  // ═══ ROBE — a tall bell from shoulders to a ragged hem on the floor ═══
  // hem (widens to the ground), swaying on the walk frame
  img.tri(...P(6, 44), ...P(15, 20), ...P(24, 44), ROBE)          // main robe cone
  img.tri(...P(15, 20), ...P(24, 44), ...P(26 + sway / S, 43), ROBE_D) // trailing far edge
  img.tri(...P(6 - sway / S, 43), ...P(15, 20), ...P(8, 44), ROBE_L)   // near lit edge
  img.ellipse(...P(15, 41), 9.5 * S, 3.5 * S, ROBE_D)             // hem shadow pool
  // vertical fold lines
  for (const [fx0, fx1, c] of [[12, 10, ROBE_D], [15, 15, ROBE_LL], [18, 20, ROBE_D], [13.5, 12.5, ROBE_L]]) {
    img.line(fx0 * S, 22 * S, (fx1 + sway / S) * S, 43 * S, c, TH)
  }
  img.speckle(rnd, ROBE_D, 0.1, 7 * S, 22 * S, 24 * S, 43 * S)
  img.speckle(rnd, ROBE_L, 0.05, 8 * S, 22 * S, 23 * S, 38 * S)
  // ragged hem teeth + frayed gold trim
  for (let i = 0; i < 9; i++) {
    const hx = 6.5 + i * 2
    img.tri(...P(hx + sway / S * (i / 9), 43), ...P(hx + 1 + sway / S * (i / 9), 45 + (i % 3) * 0.8), ...P(hx + 2 + sway / S * (i / 9), 43), i % 2 ? ROBE_DD : ROBE_D)
    img.set((hx + 1) * S, 43 * S, i % 2 ? TRIM : TRIM_L)
  }

  // ═══ SHOULDERS + HOOD ═══
  img.ellipse(...P(15, 19), 8.5 * S, 4.5 * S, ROBE)               // shoulder mantle
  img.ellipse(...P(15, 16.5), 7.5 * S, 2.6 * S, ROBE_L)          // lit mantle crest
  img.ellipse(...P(19, 18.5), 4 * S, 3 * S, ROBE_D)             // far shoulder
  img.line(...P(8, 18), ...P(22, 18), TRIM, TH)                  // mantle trim
  if (S >= 2) img.line(...P(8, 17.4), ...P(22, 17.4), TRIM_L, 1)

  if (!back) {
    // hood cowl framing the skull (faces LEFT)
    img.ellipse(...P(11, 11), 6.5 * S, 6 * S, ROBE)               // hood outer
    img.ellipse(...P(12, 7.5), 5.5 * S, 3 * S, ROBE_L)          // lit hood crown
    img.ellipse(...P(9.5, 12), 5 * S, 4.5 * S, ROBE_DD)         // hood interior shadow
    // ═══ SKULL sunk in the hood ═══
    img.ellipse(...P(9, 11), 3.6 * S, 3.4 * S, BONE_D)           // skull in shadow
    img.ellipse(...P(8.5, 10), 2.8 * S, 2.2 * S, BONE)          // lit part of the skull
    img.ellipse(...P(7, 12.4), 2.2 * S, 1.6 * S, BONE)          // jaw/muzzle
    // cold violet sockets
    for (const [ex, ey] of [[7.6, 10.6], [10, 10.2]]) {
      img.ellipse(ex * S, ey * S, 1.5 * S, 1.5 * S, VOID)
      img.ellipse(ex * S, ey * S, 0.8 * S, 0.8 * S, GLOW)
      img.set(ex * S, ey * S, GLOW_C)
      if (S >= 2) { img.set((ex - 0.8) * S, ey * S, shade(GLOW, 0.7)); img.set(ex * S, (ey + 0.9) * S, shade(GLOW, 0.7)) }
    }
    img.tri(...P(6.2, 12), ...P(6.8, 13), ...P(7.4, 12), VOID)   // nasal
    // teeth
    img.rect(5.5 * S, 12.9 * S, 4 * S, 1.2 * S, BONE_L)
    for (let k = 0; k < 4; k++) img.line((6 + k) * S, 12.9 * S, (6 + k) * S, 14.1 * S, BONE_D, TH)

    // ═══ NEAR bony CLAW clutching the STAFF (reaches forward) ═══
    img.line(...P(13, 20), ...P(8, 26), ROBE_D, Math.max(2, Math.round(3 * S))) // sleeve
    img.ellipse(...P(7.5, 26.5), 2 * S, 1.8 * S, BONE)            // skeletal hand
    for (let k = 0; k < 3; k++) img.line((7.5 - 0.5) * S, 26.5 * S, (5.6 + k * 0.8) * S, (25 + k * 0.9) * S, BONE_D, TH) // finger bones
  } else {
    // ═══ BACK VIEW — hood crown + robe spine, no face ═══
    img.ellipse(...P(13, 11), 6.5 * S, 6 * S, ROBE)              // hood from behind
    img.ellipse(...P(13, 7.5), 5.5 * S, 3 * S, ROBE_L)
    img.ellipse(...P(13, 12.5), 4.5 * S, 3.5 * S, ROBE_D)       // nape fold
    img.line(...P(13, 13), ...P(13, 22), ROBE_DD, Math.max(2, Math.round(1.4 * S))) // spine seam
    img.line(...P(12.4, 14), ...P(12.4, 21), ROBE_D, 1)
    img.speckle(rnd, ROBE_D, 0.08, 8 * S, 8 * S, 18 * S, 20 * S)
    // far sleeve visible holding the staff behind
    img.line(...P(17, 20), ...P(20, 26), ROBE_D, Math.max(2, Math.round(3 * S)))
  }

  // ═══ THE STAFF + floating arcane ORB (drawn last so the orb glows on top) ═══
  const ox = back ? 20 : 6, sx = back ? 20 : 8
  const oy = 8 + bob / S
  // gnarled staff shaft from the hand up past the head
  img.line(sx * S, 27 * S, (sx - 1) * S, 11 * S, STAFF, Math.max(2, Math.round(2 * S)))
  img.line(sx * S, 27 * S, (sx - 1) * S, 11 * S, STAFF_L, TH)
  // a couple of gnarls
  img.ellipse((sx - 0.5) * S, 19 * S, 1.4 * S, 1 * S, STAFF)
  img.ellipse((sx - 0.8) * S, 14 * S, 1.2 * S, 0.9 * S, STAFF_L)
  // the floating crystal orb at the crown
  img.ellipse(ox * S, oy * S, 3 * S, 3.4 * S, shade(ORB, 0.6))    // outer glow halo
  img.ellipse(ox * S, oy * S, 2.1 * S, 2.4 * S, ORB)
  img.ellipse(ox * S, (oy - 0.4) * S, 1.2 * S, 1.4 * S, ORB_L)
  img.set(ox * S, (oy - 0.5) * S, ORB_C)
  // faceted crystal edges
  img.tri((ox) * S, (oy - 2.6) * S, (ox - 1.6) * S, oy * S, (ox + 1.6) * S, oy * S, mix(ORB, ORB_L, 0.3))
  img.tri((ox) * S, (oy + 2.6) * S, (ox - 1.6) * S, oy * S, (ox + 1.6) * S, oy * S, shade(ORB, 0.75))
  // drifting magic motes around the orb (VFX)
  const motes = [[ox + 3.2, oy - 1], [ox - 3, oy + 1.5], [ox + 2, oy + 3], [ox - 2.4, oy - 2.6], [ox + 4, oy + 1.5]]
  for (let i = 0; i < motes.length; i++) {
    if (walk && i % 2) continue // motes drift/flicker between frames
    img.set(motes[i][0] * S, motes[i][1] * S, MOTE)
    if (S >= 2) img.set((motes[i][0] + 0.3) * S, (motes[i][1] + 0.3) * S, shade(MOTE, 0.7))
  }

  img.outline(OUT)
  return img
}

export const sprites = [
  { name: 'monster-skeletonmage', draw: draw(false, false) },
  { name: 'monster-skeletonmage-walk', draw: draw(true, false) },
  { name: 'monster-skeletonmage-back', draw: draw(false, true) }
]
