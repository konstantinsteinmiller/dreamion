/**
 * CRYPT WIGHT — the bone crypt's shrouded dead: a gaunt biped wrapped in a
 * rotting grave-shroud, hunched forward, one skeletal claw reaching out.
 * Cold blue corpse-light glows from the sunken eye sockets and seeps between
 * the wrappings. Faces LEFT, feet on the bottom edge. Walk frame shuffles;
 * back frame is the shroud hood + knotted wrappings from behind — no face,
 * no eye-light, no reaching claw.
 */
import { Img, hex, shade, mix, mulberry32 } from '../lib/spritegen.mjs'

const SHROUD = hex('#8a8474')    // rotting linen shroud
const SHROUD_D = hex('#5c5749')  // shadowed folds
const SHROUD_DD = shade(hex('#5c5749'), 0.62)
const SHROUD_L = hex('#b5ae98')  // lit folds
const WRAP = hex('#6e6753')      // bandage wrappings
const BONE = hex('#d8d0b8')      // exposed bone
const BONE_D = hex('#a89e82')
const GLOW = hex('#6ad2e8')      // cold corpse-light
const GLOW_C = hex('#d8f6ff')    // glow core
const VOID = hex('#10141a')      // hood/eye void
const OUT = [18, 18, 16, 255]

const draw = (walk, back) => (S) => {
  const W = 30 * S, H = 42 * S
  const img = new Img(W, H)
  const rnd = mulberry32(walk ? 4811 : back ? 4812 : 4810)
  const P = (x, y) => [x * S, y * S]
  const sh = walk ? 1.6 * S : 0

  // ── ragged shroud skirt to the ground (the legs are lost in it) ──
  img.tri(...P(8, 22), ...P(22, 22), ...P(24, 40.5), SHROUD_D)
  img.tri(...P(8, 22), ...P(24, 40.5), ...P(5, 40.5), SHROUD)
  // torn ragged hem
  for (let i = 0; i < 6; i++) {
    const hx = 6 + i * 3.4
    img.tri(...P(hx, 40.2), ...P(hx + 1.2 + (walk ? (i % 2) * 0.8 : 0), 37.2), ...P(hx + 2.6, 40.2), SHROUD_DD)
  }
  // one skeletal foot shuffling out from under the hem
  img.ellipse(...P(8.5 - sh / S, 41), 2.2 * S, 0.8 * S, BONE_D)
  if (S >= 2) for (let k = 0; k < 3; k++) img.set(...P(7 - sh / S + k * 1.2, 41.2), BONE)

  // ── hunched torso leaning forward-left ──
  img.ellipse(...P(14, 18), 8 * S, 8.5 * S, SHROUD)
  img.ellipse(...P(16.5, 12.5), 7 * S, 6 * S, SHROUD)      // high hunched shoulders
  img.ellipse(...P(16, 9.4), 6 * S, 2.4 * S, SHROUD_L)     // lit shoulder line
  img.ellipse(...P(13, 22.5), 6.5 * S, 4 * S, SHROUD_D)    // shadowed waist
  img.speckle(rnd, SHROUD_D, 0.14, 7 * S, 8 * S, 24 * S, 26 * S) // mould stains
  img.speckle(rnd, SHROUD_L, 0.07, 8 * S, 8 * S, 22 * S, 18 * S)

  // ── bandage wrappings criss-crossing the torso ──
  for (const [a, b] of [[[8, 14], [20, 19]], [[9, 19], [21, 14]], [[8.5, 24], [19, 27]]]) {
    img.line(...P(...a), ...P(...b), WRAP, Math.max(1, Math.round(1.4 * S)))
    if (S >= 2) img.line(...P(a[0], a[1] - 0.5), ...P(b[0], b[1] - 0.5), mix(WRAP, SHROUD_L, 0.5), 1)
  }
  // corpse-light seeping between the wrappings
  if (S >= 2) for (const [gx, gy] of back ? [[15, 17], [12, 21]] : [[11, 16.5], [16, 20], [10, 24]]) {
    img.set(...P(gx, gy), GLOW)
    img.set(...P(gx + 0.7, gy + 0.4), shade(GLOW, 0.6))
  }

  if (!back) {
    // ── hooded skull face: void hood, bone jaw, cold eye-lights ──
    img.ellipse(...P(9.5, 7.5), 5.4 * S, 5 * S, SHROUD)     // hood
    img.ellipse(...P(9.5, 5), 4.6 * S, 2 * S, SHROUD_L)     // lit hood crown
    img.ellipse(...P(8, 8.6), 3.8 * S, 3.2 * S, VOID)       // hood void
    img.ellipse(...P(7, 10.6), 2.8 * S, 1.6 * S, BONE)      // jaw emerging from the dark
    img.line(...P(4.6, 10.8), ...P(9.4, 10.9), BONE_D, 1)   // teeth line
    if (S >= 2) for (let k = 0; k < 4; k++) img.set(...P(5.2 + k * 1.1, 10.4), BONE_D) // tooth notches
    // sunken glowing eye sockets
    img.ellipse(...P(6.6, 8), 1.1 * S, 1 * S, GLOW)
    img.ellipse(...P(9.4, 7.8), 1 * S, 0.9 * S, GLOW)
    img.set(...P(6.6, 8), GLOW_C)
    img.set(...P(9.4, 7.8), GLOW_C)
    if (S >= 2) { img.set(...P(5.6, 8.6), shade(GLOW, 0.55)); img.set(...P(10.4, 8.4), shade(GLOW, 0.55)) } // glow bleed
    // ── the reaching skeletal claw (near arm, forward) ──
    img.line(...P(12, 14), ...P(6, 18.5), SHROUD_D, Math.max(2, Math.round(2.8 * S))) // sleeve
    img.line(...P(6, 18.5), ...P(3, 21.5 - sh / S), BONE_D, Math.max(1, Math.round(1.5 * S))) // bone forearm
    for (let k = 0; k < 3; k++) { // long grasping finger bones
      img.line(...P(3, 21.5 - sh / S), ...P(0.8 + k * 0.9, 23.6 + k * 0.7 - sh / S), BONE, Math.max(1, Math.round(S * 0.8)))
    }
    // far arm hangs limp
    img.line(...P(19, 14.5), ...P(21.5, 21), SHROUD_DD, Math.max(2, Math.round(2.4 * S)))
    img.ellipse(...P(21.8, 22.2), 1.3 * S, 1.6 * S, BONE_D)
  } else {
    // ── back view: hood from behind + knotted shroud tails, no face ──
    img.ellipse(...P(10.5, 7.5), 5.2 * S, 5 * S, SHROUD_D)
    img.ellipse(...P(10.5, 5.2), 4.4 * S, 2 * S, SHROUD)
    img.ellipse(...P(10.5, 9.5), 4 * S, 2.4 * S, SHROUD_DD) // hood back-fold
    // the shroud's knotted tie trailing down the spine
    img.line(...P(12, 11), ...P(14, 20), WRAP, Math.max(1, Math.round(1.4 * S)))
    img.line(...P(14, 20), ...P(13, 27), WRAP, Math.max(1, Math.round(1.2 * S)))
    img.set(...P(14, 20), SHROUD_L) // knot
    // both arms as shroud bulges
    img.line(...P(18.5, 14.5), ...P(21, 21), SHROUD_DD, Math.max(2, Math.round(2.4 * S)))
    img.line(...P(9, 14.5), ...P(6.5, 20.5), SHROUD_D, Math.max(2, Math.round(2.4 * S)))
    img.speckle(rnd, SHROUD_DD, 0.12, 6 * S, 5 * S, 16 * S, 12 * S)
  }

  img.outline(OUT)
  return img
}

export const sprites = [
  { name: 'monster-wight', draw: draw(false, false) },
  { name: 'monster-wight-walk', draw: draw(true, false) },
  { name: 'monster-wight-back', draw: draw(false, true) }
]
