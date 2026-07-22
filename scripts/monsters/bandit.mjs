/**
 * BANDIT — a lowland brigand (dungeon floor 3 ambush + the guild's rank-D bandit
 * trial). A lean, scruffy cutthroat in a patched leather jerkin, a mossy-green
 * hood pulled low, a red rag over the nose-and-mouth and dirty cloth wraps on the
 * forearms. Empty-handed here: `species:'human'` means the swinging `weapon-sword`
 * rig + hip sheath are composited on separately (agentSprites), so the sprite only
 * carries the BODY. Faces LEFT (hood/face low-front). Walk strides the legs; the
 * back frame is the hood's back + a shoulder cape, no face.
 */
import { Img, hex, shade, mix, mulberry32 } from '../lib/spritegen.mjs'

const SKIN = hex('#c99a6e')     // weathered skin
const SKIN_D = hex('#a5794f')
const SKIN_L = hex('#e0b489')
const LEATH = hex('#6b4a2e')    // patched leather jerkin
const LEATH_D = hex('#48311d')
const LEATH_L = hex('#8c6540')
const HOOD = hex('#55613f')     // mossy-green hood/cape
const HOOD_D = hex('#39442a')
const HOOD_L = hex('#737f52')
const TROUS = hex('#4c4030')    // dark tan breeches
const TROUS_D = hex('#332a20')
const BOOT = hex('#3a2a1c')
const BOOT_L = hex('#5a4330')
const WRAP = hex('#b6a884')     // dirty forearm wraps
const WRAP_D = hex('#8d8062')
const BAND = hex('#8a2f24')     // red rag over the face
const BAND_L = hex('#ab4030')
const BELT = hex('#241a12')
const BUCKLE = hex('#b9902f')
const OUT = [22, 18, 12, 255]

const draw = (walk, back) => (S) => {
  const W = 26 * S, H = 44 * S
  const img = new Img(W, H)
  const rnd = mulberry32(walk ? 6202 : back ? 6203 : 6201)
  const P = (x, y) => [x * S, y * S]
  const TH = Math.max(1, Math.round(S))
  const st = walk ? 1.6 * S : 0

  // ═══ LEGS — breeches into boots, planted on the bottom edge ═══
  const leg = (hx, sw, front) => {
    const c = front ? TROUS : TROUS_D
    img.line(hx, 27 * S, hx - 0.6 * S + sw, 35 * S, c, Math.max(3, Math.round(3.2 * S)))   // thigh
    img.line(hx - 0.6 * S + sw, 35 * S, hx - 1.2 * S + sw, 40 * S, shade(c, 0.9), Math.max(2, Math.round(2.6 * S))) // shin
    img.rect(hx - 3.4 * S + sw, 40 * S, 4.6 * S, 3 * S, BOOT)          // boot
    img.rect(hx - 3.4 * S + sw, 40 * S, 4.6 * S, 1 * S, BOOT_L)        // boot cuff
    if (S >= 2) img.set(hx - 3 * S + sw, 41.4 * S, shade(BOOT, 0.7))   // toe scuff
  }
  leg(16 * S, -st, false)   // far leg
  leg(11 * S, st, true)     // near leg

  // ═══ HIPS + belt ═══
  img.ellipse(...P(13, 27), 6 * S, 3 * S, LEATH_D)
  img.rect(7.4 * S, 25.6 * S, 11 * S, 1.9 * S, BELT)
  img.rect(11.6 * S, 25.4 * S, 2 * S, 2.2 * S, BUCKLE)
  img.set(...P(12.4, 26.2), shade(BUCKLE, 1.3))

  // ═══ TORSO — patched leather jerkin ═══
  img.ellipse(...P(13, 19.5), 6.4 * S, 7.4 * S, LEATH)
  img.ellipse(...P(11.4, 15.5), 5.2 * S, 3.2 * S, LEATH_L)            // lit chest/shoulder
  img.ellipse(...P(14.4, 22), 4.4 * S, 3.4 * S, LEATH_D)             // shadowed lower side
  img.speckle(rnd, LEATH_D, 0.1, 8 * S, 14 * S, 18 * S, 25 * S)      // worn grain
  if (!back) {
    // laced front seam + a couple of stitched patches
    for (let y = 14; y < 25; y += 1.8) { img.set(...P(12.6, y), LEATH_D); img.set(...P(13.6, y), shade(LEATH_L, 1.05)) }
    img.rect(9 * S, 17 * S, 2.4 * S, 2.2 * S, shade(LEATH, 0.86))     // patch
    if (S >= 2) { img.rect(8.8 * S, 16.8 * S, 2.8 * S, 1, LEATH_D); img.rect(8.8 * S, 19 * S, 2.8 * S, 1, LEATH_D) } // patch stitches
  } else {
    img.line(...P(13, 13), ...P(13, 25), LEATH_D, TH)                // spine seam
    img.ellipse(...P(10.6, 16), 2.6 * S, 3 * S, LEATH_L)             // near shoulder blade
    img.ellipse(...P(15.4, 16), 2.6 * S, 3 * S, LEATH_D)
  }

  // ═══ FAR ARM (behind) — wrapped forearm, resting fist ═══
  const farSw = walk ? -1.3 * S : 0
  img.line(...P(16.4, 15), 19 * S + farSw, 23 * S, LEATH_D, Math.max(2, Math.round(2.4 * S))) // upper arm (sleeve)
  img.line(19 * S + farSw, 23 * S, 19.6 * S + farSw, 27.5 * S, WRAP_D, Math.max(2, Math.round(2 * S))) // wrapped forearm
  img.ellipse(19.8 * S + farSw, 28 * S, 1.7 * S, 1.6 * S, SKIN_D)     // fist
  if (S >= 2) for (let k = 0; k < 2; k++) img.line((18.6 + k * 0.9) * S + farSw, 23.4 * S, (19.2 + k * 0.9) * S + farSw, 27 * S, WRAP, 1) // wrap wind

  // ═══ HOOD SHOULDERS — a short mossy cape over the shoulders ═══
  img.ellipse(...P(13, 13.5), 7 * S, 3.4 * S, HOOD)
  img.ellipse(...P(11.6, 12.4), 5 * S, 2 * S, HOOD_L)
  img.ellipse(...P(15, 14.6), 3.6 * S, 2 * S, HOOD_D)

  if (!back) {
    // ═══ HEAD — a deep hood shadowing the face to a void, glinting eyes, red rag ═══
    // the face sits in the hood's SHADOW (dark), not lit — a hooded cutthroat, so
    // only a sliver of cheek catches light and the eyes are two cold glints.
    img.ellipse(...P(10.4, 9.4), 3.4 * S, 4 * S, hex('#2a2016'))    // shadowed face void
    img.ellipse(...P(9, 11), 1.4 * S, 1.6 * S, SKIN_D)            // near cheek/jaw catching a little light
    // the hood cowl pulled LOW — a crown plus deep side folds that overhang the brow
    img.ellipse(...P(10.6, 6.4), 4.6 * S, 3 * S, HOOD)            // crown
    img.ellipse(...P(7, 8.6), 2.2 * S, 3.6 * S, HOOD)            // near side fold, down past the cheek
    img.ellipse(...P(14, 8.4), 2.2 * S, 3.6 * S, HOOD_D)         // far side fold
    img.rect(7.4 * S, 7.4 * S, 6.4 * S, 1.6 * S, HOOD_D)         // hood brim overhanging the eyes
    img.ellipse(...P(10.8, 5.2), 3.4 * S, 1.4 * S, HOOD_L)       // lit hood crown
    if (S >= 2) { img.line(...P(8, 5.8), ...P(7, 9), HOOD_D, 1); img.line(...P(13.2, 5.8), ...P(14, 9), shade(HOOD, 0.7), 1) } // fold creases
    // two cold eye-glints in the shadow under the brim
    for (const ex of [8.8, 11]) {
      img.set(ex * S, 9.2 * S, hex('#0f0b07'))
      img.set(ex * S, 9 * S, hex('#d8c48c'))                     // glint
      if (S >= 2) img.set((ex + 0.6) * S, 9.1 * S, hex('#6a5836'))
    }
    // red rag over nose + mouth — a snug band low across the face
    img.rect(7.6 * S, 10.8 * S, 4.4 * S, 2 * S, BAND)
    img.ellipse(...P(11.6, 11.6), 1.3 * S, 1.3 * S, BAND)         // side knot
    img.set(...P(8.2, 11.1), BAND_L); img.set(...P(10.2, 11.3), BAND_L)
    if (S >= 2) { img.line(...P(7.8, 11), ...P(11.6, 11.4), BAND_L, 1); img.line(...P(7.8, 12.2), ...P(11.6, 12.4), shade(BAND, 0.7), 1) }

    // ═══ NEAR ARM — sleeve + wrapped forearm, empty ready fist (rig blade goes here) ═══
    img.line(...P(10.4, 15), 7.4 * S - st, 22 * S, LEATH, Math.max(2, Math.round(2.6 * S))) // upper arm
    img.line(7.4 * S - st, 22 * S, 8.6 * S - st, 27 * S, WRAP, Math.max(2, Math.round(2.2 * S))) // wrapped forearm
    img.ellipse(8.8 * S - st, 27.5 * S, 2 * S, 1.8 * S, SKIN)      // fist
    img.set(8.2 * S - st, 27 * S, SKIN_L)
    if (S >= 2) for (let k = 0; k < 3; k++) img.line((6.9 + k * 0.7) * S - st, 22.6 * S, (8 + k * 0.7) * S - st, 26.6 * S, WRAP_D, 1) // wrap winds
  } else {
    // ═══ BACK VIEW — back of the hood + a hanging cape, no face ═══
    img.ellipse(...P(10.6, 8), 4.8 * S, 4.6 * S, HOOD)             // back of the hood
    img.ellipse(...P(10.6, 6), 4 * S, 2 * S, HOOD_L)
    img.ellipse(...P(10.6, 10.6), 3.4 * S, 2 * S, HOOD_D)         // nape shadow
    img.line(...P(10.6, 5), ...P(10.6, 12), HOOD_D, TH)          // hood seam
    img.speckle(rnd, HOOD_D, 0.08, 7 * S, 5 * S, 15 * S, 12 * S)
    // a short cape falling down the back
    img.ellipse(...P(12, 20), 6 * S, 7 * S, HOOD_D)
    img.ellipse(...P(11, 17), 4.4 * S, 4 * S, HOOD)
    for (let i = 0; i < 4; i++) img.line((9 + i * 2) * S, 15 * S, (9 + i * 2) * S, 26 * S, HOOD_D, 1) // cape folds
    // near arm from behind
    img.line(...P(10.4, 15), 7.6 * S - st, 22 * S, HOOD_D, Math.max(2, Math.round(2.4 * S)))
    img.line(7.6 * S - st, 22 * S, 8.6 * S - st, 27 * S, WRAP_D, Math.max(2, Math.round(2 * S)))
    img.ellipse(8.8 * S - st, 27.5 * S, 1.8 * S, 1.6 * S, SKIN_D)
  }

  img.outline(OUT)
  return img
}

export const sprites = [
  { name: 'monster-bandit', draw: draw(false, false) },
  { name: 'monster-bandit-walk', draw: draw(true, false) },
  { name: 'monster-bandit-back', draw: draw(false, true) }
]
