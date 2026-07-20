/**
 * CYCLOPS — the floor-10 arena BOSS. A mountain of a one-eyed giant: weathered
 * tan hide over slab muscle, a single huge amber eye under a heavy scarred brow,
 * an underbit jaw with cracked tusks, a dark topknot, a boar-hide kilt with a
 * knotted rope belt and bone tokens, wrapped forearms and knuckles like river
 * stones. Boss-scale, bipedal, hunched forward. Faces LEFT (eye/jaw low-front).
 * The walk frame strides + swings the arms; the back frame is a cliff of
 * back muscle with a spine groove, old lash scars and the braid — no face.
 * (The tree club + thrown boulder are 3D rig meshes — see dream/cyclopsRig.ts —
 * so the sprite keeps its hands free for the scene-driven attack animations.)
 */
import { Img, hex, shade, mix, mulberry32 } from '../lib/spritegen.mjs'

const SKIN = hex('#8f7150')       // weathered tan hide
const SKIN_D = hex('#6b5138')     // shadowed hide
const SKIN_DD = hex('#4a3826')    // deep crease / underside void
const SKIN_L = hex('#b39168')     // sunlit hide
const SKIN_LL = hex('#cfae7f')    // hot highlight (brow, shoulder, knuckle)
const SCAR = hex('#c7a488')       // pale old scar tissue
const SCAR_D = hex('#7d5f47')     // scar rim
const HAIR = hex('#2e2419')       // topknot / braid
const HAIR_L = hex('#4c3b27')
const FUR = hex('#5c4526')        // boar-hide kilt
const FUR_D = hex('#3d2d18')
const FUR_L = hex('#7d6136')
const ROPE = hex('#a08a54')       // knotted rope belt
const ROPE_D = hex('#6f5f38')
const BONE = hex('#d8cfb4')       // bone tokens on the belt
const BONE_D = hex('#9a916f')
const WRAP = hex('#75603f')       // hide wraps on forearms/shins
const WRAP_D = hex('#514230')
const TUSK = hex('#e2d6b6')       // cracked jaw tusks
const TUSK_D = hex('#a89a74')
const EYE_W = hex('#e8ddc2')      // sclera
const IRIS = hex('#e8a02c')       // burning amber iris
const IRIS_D = hex('#a86414')
const IRIS_L = hex('#ffd76a')     // hot iris ring
const PUPIL = [16, 10, 5, 255]
const LID = hex('#7a5c3e')        // heavy eyelid fold
const MAW = hex('#241510')        // mouth void
const GUM = hex('#6e3a30')
const NAIL = hex('#b7a582')       // toe/finger nails
const OUT = [24, 17, 11, 255]     // dark leather-brown outline

const draw = (walk, back) => (S) => {
  const W = 46 * S, H = 60 * S
  const img = new Img(W, H)
  const rnd = mulberry32(walk ? 9102 : back ? 9103 : 9101)
  const P = (x, y) => [x * S, y * S]
  const TH = Math.max(1, Math.round(S)) // 1px-ish line at this LOD

  // stride: legs scissor + arms counter-swing on the walk frame
  const st = walk ? 2 * S : 0

  // ═══ LEGS — twin tree-trunks, planted on the bottom edge ═══
  const leg = (x, sw, c) => {
    const cD = shade(c, 0.78), cL = shade(c, 1.18)
    img.rect(x + sw, 42 * S, 9 * S, 14 * S, c)                      // shin mass
    img.ellipse(x + 4.5 * S + sw, 42 * S, 5.5 * S, 4 * S, c)        // thigh/knee bulge
    img.rect(x + sw, 42 * S, 2 * S, 12 * S, cL)                     // lit front edge
    img.rect(x + 6.8 * S + sw, 42 * S, 2.2 * S, 14 * S, cD)         // inner shadow
    img.ellipse(x + 4.5 * S + sw, 40.5 * S, 4 * S, 1.6 * S, cL)     // lit knee cap
    // shin wrap (hide straps)
    img.rect(x + sw, 49 * S, 9 * S, 2.2 * S, WRAP)
    img.line(x + sw, 49.4 * S, x + 9 * S + sw, 50 * S, WRAP_D, TH)
    img.line(x + sw, 50.6 * S, x + 9 * S + sw, 50 * S, WRAP_D, TH)
    // broad four-toed foot, nails forward (facing left)
    img.ellipse(x + 4 * S + sw, 57.5 * S, 6.5 * S, 2.5 * S, cD)
    img.rect(x - 2.5 * S + sw, 56.5 * S, 5 * S, 3.5 * S, c)         // toes block
    for (let k = 0; k < 3; k++) {
      img.ellipse(x + (-2 + k * 2) * S + sw, 58.6 * S, 1.1 * S, 1.2 * S, mix(c, SKIN_L, 0.3))
      img.set(x + (-2.6 + k * 2) * S + sw, 58.4 * S, NAIL)          // nail glint
      if (S >= 2) img.set(x + (-2.6 + k * 2) * S + sw, 59 * S, shade(NAIL, 0.8))
    }
    if (S >= 2) { // knee crease + muscle striation
      img.line(x + 1.5 * S + sw, 43.5 * S, x + 7 * S + sw, 43.2 * S, cD, 1)
      img.line(x + 2 * S + sw, 46 * S, x + 2.5 * S + sw, 52 * S, shade(c, 0.9), 1)
    }
  }
  leg(26 * S, -st, SKIN_D)  // far leg (steps back)
  leg(12 * S, st, SKIN)     // near leg (strides forward)

  // ═══ BOAR-HIDE KILT + rope belt (over the hips, above the legs) ═══
  img.ellipse(...P(23, 39.5), 13.5 * S, 5.5 * S, FUR)
  img.ellipse(...P(23, 37.5), 13 * S, 3 * S, FUR_L)                 // lit upper folds
  img.ellipse(...P(25, 42), 11 * S, 3 * S, FUR_D)                   // shadowed hem
  // ragged hem strands
  for (let i = 0; i < 9; i++) {
    const hx = 12.5 + i * 2.6
    img.tri(...P(hx, 43), ...P(hx + 1, 46.4 + (i % 3) * 0.9), ...P(hx + 2, 43), i % 2 ? FUR_D : FUR)
  }
  img.speckle(rnd, FUR_D, 0.16, 10 * S, 35 * S, 37 * S, 45 * S)     // matted fur grain
  img.speckle(rnd, FUR_L, 0.07, 11 * S, 35 * S, 36 * S, 41 * S)
  // knotted rope belt with bone tokens
  img.rect(10 * S, 34.5 * S, 27 * S, 2.2 * S, ROPE)
  img.line(...P(10, 35.6), ...P(37, 35.2), ROPE_D, TH)
  img.ellipse(...P(14, 35.6), 1.6 * S, 1.4 * S, ROPE)               // the knot
  img.ellipse(...P(14, 35.6), 0.8 * S, 0.7 * S, ROPE_D)
  const token = (tx) => {
    img.rect(tx * S, 36.5 * S, 1.4 * S, 3.2 * S, BONE)
    img.set((tx + 0.4) * S, 39.2 * S, BONE_D)
    if (S >= 2) img.line((tx + 0.7) * S, 36.5 * S, (tx + 0.7) * S, 39.4 * S, BONE_D, 1)
  }
  token(19); token(24.5); token(30)

  // ═══ TORSO — a barrel of slab muscle, hunched forward (to the LEFT) ═══
  img.ellipse(...P(24, 25), 15 * S, 11.5 * S, SKIN)                 // main barrel
  img.ellipse(...P(19, 15.5), 11 * S, 7.5 * S, SKIN)                // hunched shoulder hump
  img.ellipse(...P(33, 17), 8 * S, 6.5 * S, SKIN)                   // far shoulder ball
  img.ellipse(...P(26, 31.5), 12.5 * S, 4.5 * S, SKIN_D)            // gut underside shadow
  img.ellipse(...P(21, 11.5), 9.5 * S, 2.8 * S, SKIN_L)             // sunlit trapezius crest
  img.ellipse(...P(17, 10.6), 5 * S, 1.6 * S, SKIN_LL)              // hot rim light
  if (!back) {
    // pectoral slabs + gut rolls (front-lit anatomy)
    img.ellipse(...P(16, 21), 6.5 * S, 4.5 * S, SKIN_L)             // near pec
    img.ellipse(...P(16.5, 23.5), 6 * S, 1.6 * S, SKIN_D)           // pec underline
    img.ellipse(...P(25, 22), 5.5 * S, 4 * S, mix(SKIN, SKIN_L, 0.5))
    img.line(...P(21.5, 19), ...P(21.5, 25.5), SKIN_D, TH)          // sternum split
    img.ellipse(...P(20, 28.5), 8 * S, 2.4 * S, mix(SKIN, SKIN_L, 0.35)) // upper ab roll
    img.line(...P(13, 30.6), ...P(28, 30.2), SKIN_D, TH)            // ab crease
    img.ellipse(...P(21, 32.5), 8.5 * S, 2.2 * S, SKIN)             // lower roll
    // navel + old gash scar across the ribs
    img.set(...P(20, 33.4), SKIN_DD)
    img.line(...P(26, 24.5), ...P(31.5, 28.5), SCAR, TH)
    if (S >= 2) { img.line(...P(26.4, 25.2), ...P(31.2, 29), SCAR_D, 1)
      for (let k = 0; k < 3; k++) img.line(...P(27 + k * 1.6, 25.2 + k * 1.2), ...P(27.6 + k * 1.6, 26.2 + k * 1.2), SCAR_D, 1) } // stitch marks
  }
  img.speckle(rnd, SKIN_D, 0.1, 10 * S, 12 * S, 40 * S, 34 * S)     // hide grain
  img.speckle(rnd, SKIN_L, 0.05, 12 * S, 11 * S, 38 * S, 24 * S)
  if (S >= 2) img.speckle(rnd, SKIN_DD, 0.03, 10 * S, 14 * S, 40 * S, 34 * S) // pores

  // ═══ FAR ARM (behind the body) — counter-swings on the stride ═══
  const farSw = walk ? -2.4 * S : 0
  img.line(...P(36, 18), 40 * S, 30 * S + farSw, SKIN_D, Math.max(3, Math.round(5.5 * S)))
  img.rect(37 * S, 26 * S + farSw, 5.5 * S, 2.4 * S, WRAP_D)        // far wrist wrap
  img.ellipse(40 * S, 32.5 * S + farSw, 4.6 * S, 4.2 * S, SKIN_D)   // far fist
  img.ellipse(39 * S, 30.8 * S + farSw, 2.6 * S, 1.8 * S, shade(SKIN_D, 1.25))

  if (!back) {
    // ═══ HEAD — sunk into the shoulders, facing LEFT ═══
    img.ellipse(...P(13.5, 9.5), 7.5 * S, 6.8 * S, SKIN)            // skull
    img.ellipse(...P(12, 13.2), 6.8 * S, 3.6 * S, SKIN_D)           // jaw mass in shadow
    img.ellipse(...P(14, 5.6), 6 * S, 2.2 * S, SKIN_L)              // lit crown
    // cauliflower ear (right side of the head) with a bone ring
    img.ellipse(...P(20.5, 9.5), 2.2 * S, 2.8 * S, SKIN)
    img.ellipse(...P(20.5, 9.5), 1.1 * S, 1.6 * S, SKIN_D)
    img.set(...P(20.8, 12), BONE)
    // topknot: shaved sides, a bound knot of dark hair
    img.ellipse(...P(15, 3.2), 3.4 * S, 1.8 * S, HAIR)
    img.ellipse(...P(16.5, 1.8), 1.8 * S, 1.4 * S, HAIR)
    img.ellipse(...P(15, 2.6), 2.2 * S, 0.9 * S, HAIR_L)
    img.rect(14.2 * S, 3.6 * S, 2.4 * S, 0.9 * S, ROPE)             // hair tie
    // ═══ THE EYE — one huge amber orb under a scarred brow ═══
    img.rect(7.5 * S, 5.8 * S, 11.5 * S, 1.6 * S, SKIN_DD)          // heavy brow ridge shadow
    img.ellipse(...P(12.5, 5.4), 6 * S, 1.4 * S, SKIN_LL)           // lit brow crest
    img.ellipse(...P(11.5, 8.9), 4.6 * S, 3.8 * S, EYE_W)           // sclera
    img.ellipse(...P(10.8, 8.9), 3.1 * S, 3.1 * S, IRIS)            // amber iris (looking left)
    img.ellipse(...P(10.8, 8.9), 2.4 * S, 2.4 * S, IRIS_D)
    img.ellipse(...P(10.8, 8.9), 1.6 * S, 1.6 * S, IRIS)
    img.ellipse(...P(10.5, 8.9), 1.1 * S, 1.3 * S, PUPIL)           // slit pupil
    img.set(...P(9.6, 7.6), [255, 244, 210, 255])                   // wet glint
    if (S >= 2) img.ellipse(...P(9.7, 7.7), 0.5 * S, 0.4 * S, [255, 244, 210, 255])
    if (S >= 2) {
      img.set(...P(11.8, 9.8), IRIS_L)                              // lower iris ring
      img.set(...P(9.4, 9.6), IRIS_L)
      img.ellipse(...P(11.5, 10.9), 3.4 * S, 0.7 * S, LID)          // lower lid fold
      img.ellipse(...P(11.5, 6.9), 3.6 * S, 0.6 * S, LID)           // upper lid
      // crow's-feet creases at the eye corner
      img.line(...P(15.2, 8.2), ...P(16.6, 7.6), SKIN_D, 1)
      img.line(...P(15.2, 9.4), ...P(16.6, 9.8), SKIN_D, 1)
    }
    // old brow scar cutting down through the ridge
    img.line(...P(13.5, 4.4), ...P(14.6, 7), SCAR, TH)
    if (S >= 2) img.line(...P(13.9, 4.6), ...P(15, 7), SCAR_D, 1)
    // broad flat nose + nostril
    img.ellipse(...P(8.5, 11.3), 2.6 * S, 1.8 * S, SKIN)
    img.ellipse(...P(8, 11), 1.6 * S, 0.9 * S, SKIN_L)
    img.set(...P(7, 12.2), SKIN_DD)
    // ═══ underbit MAW with tusks ═══
    img.ellipse(...P(11, 15), 5.8 * S, 2.2 * S, SKIN_D)             // jutting lower jaw
    img.rect(6 * S, 13.2 * S, 9.5 * S, 1.7 * S, MAW)                // mouth gash
    img.line(...P(6, 13.2), ...P(15.5, 13.5), GUM, TH)
    // two cracked tusks rising from the underbite
    img.tri(...P(7.2, 14.6), ...P(8.2, 10.4), ...P(9.4, 14.6), TUSK)
    img.tri(...P(12, 14.8), ...P(13, 11.2), ...P(14, 14.8), TUSK)
    if (S >= 2) {
      img.line(...P(8.5, 12), ...P(8.9, 13.6), TUSK_D, 1)           // tusk crack
      img.line(...P(13.2, 12.4), ...P(13.4, 13.8), TUSK_D, 1)
      img.set(...P(8.1, 11.2), [255, 250, 235, 255])                // tusk tip shine
    }
    // jaw stubble
    img.speckle(rnd, SKIN_DD, 0.18, 6 * S, 14 * S, 16 * S, 17 * S)

    // ═══ NEAR ARM — swings past the kilt with a boulder-cracking fist ═══
    img.line(...P(14, 17.5), 7.5 * S - st, 31 * S, SKIN, Math.max(3, Math.round(6.5 * S)))
    img.ellipse(...P(13.5, 17), 4.6 * S, 3.6 * S, SKIN_L)           // deltoid ball
    img.rect(5.5 * S - st, 25.5 * S, 6.5 * S, 2.6 * S, WRAP)        // forearm wrap
    img.line(5.5 * S - st, 26 * S, 12 * S - st, 26.8 * S, WRAP_D, TH)
    img.line(5.5 * S - st, 27.6 * S, 12 * S - st, 26.8 * S, WRAP_D, TH)
    img.ellipse(6.5 * S - st, 33.5 * S, 5.6 * S, 5 * S, SKIN)       // the great fist
    img.ellipse(5 * S - st, 31.6 * S, 3.2 * S, 2.2 * S, SKIN_L)     // lit knuckle ridge
    img.ellipse(6.5 * S - st, 36.4 * S, 4.4 * S, 2 * S, SKIN_D)     // underside
    for (let k = 0; k < 4; k++) {                                   // knuckle stones
      img.ellipse((3.4 + k * 1.9) * S - st, 30.9 * S, 0.9 * S, 0.8 * S, SKIN_LL)
      if (S >= 2) img.set((3.4 + k * 1.9) * S - st, 31.6 * S, SKIN_DD)
    }
    if (S >= 2) { // forearm veins
      img.line(9 * S - st, 24 * S, 10.5 * S - st, 20 * S, shade(SKIN, 0.88), 1)
      img.line(8 * S - st, 24.4 * S, 9 * S - st, 21 * S, shade(SKIN, 0.88), 1)
    }
  } else {
    // ═══ BACK VIEW — a cliff of muscle, braid, lash scars, no face ═══
    img.ellipse(...P(16, 9.5), 7 * S, 6.4 * S, SKIN)                // back of the skull
    img.ellipse(...P(16, 6), 5.5 * S, 2.4 * S, SKIN_L)
    img.ellipse(...P(16, 3.4), 3.2 * S, 1.8 * S, HAIR)              // topknot from behind
    img.rect(15 * S, 4.2 * S, 2.2 * S, 0.9 * S, ROPE)
    img.line(...P(16, 5), ...P(18, 14), HAIR, Math.max(2, Math.round(1.6 * S))) // the braid
    img.line(...P(16.4, 6), ...P(18.2, 13), HAIR_L, 1)
    img.set(...P(18.2, 14.6), BONE)                                 // braid-end bone bead
    // trapezius mountains + shoulder blades
    img.ellipse(...P(20, 14), 12 * S, 4.5 * S, SKIN_L)
    img.ellipse(...P(14.5, 20), 6 * S, 5 * S, mix(SKIN, SKIN_L, 0.4)) // near scapula
    img.ellipse(...P(27, 20), 6 * S, 5 * S, mix(SKIN, SKIN_L, 0.25))
    img.line(...P(21, 16), ...P(21, 33), SKIN_DD, TH)               // spine groove
    img.line(...P(20.2, 17), ...P(20.2, 31), SKIN_D, 1)
    img.line(...P(14.5, 24.6), ...P(19.5, 25.6), SKIN_D, TH)        // lat underline
    img.line(...P(22.5, 25.6), ...P(28, 24.6), SKIN_D, TH)
    // old lash scars raking across the back
    for (const [ax, ay, bx, by] of [[13, 18, 22, 22], [24, 17, 31, 21.5], [15, 27, 25, 30]]) {
      img.line(...P(ax, ay), ...P(bx, by), SCAR, TH)
      if (S >= 2) img.line(...P(ax + 0.4, ay + 0.5), ...P(bx + 0.4, by + 0.5), SCAR_D, 1)
    }
    // near arm from behind
    img.line(...P(15, 17.5), 8.5 * S - st, 31 * S, SKIN_D, Math.max(3, Math.round(6.5 * S)))
    img.rect(6.5 * S - st, 25.5 * S, 6 * S, 2.4 * S, WRAP_D)
    img.ellipse(7.5 * S - st, 33.5 * S, 5.4 * S, 4.8 * S, SKIN_D)
    img.ellipse(6.5 * S - st, 31.8 * S, 3 * S, 2 * S, SKIN)
  }

  img.outline(OUT)
  return img
}

export const sprites = [
  { name: 'monster-cyclops', draw: draw(false, false) },
  { name: 'monster-cyclops-walk', draw: draw(true, false) },
  { name: 'monster-cyclops-back', draw: draw(false, true) }
]
