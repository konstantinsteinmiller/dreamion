/**
 * BONE REVENANT — a risen crypt-champion: a tall skeletal warrior in the
 * rusted remains of ancient armour — a cracked horned helm, a corroded
 * breastplate over bare ribs, one spiked pauldron — lit by baleful green
 * grave-fire in the sockets and ribcage. Faces LEFT, feet on the bottom edge.
 * Walk frame strides; back frame shows the helm-back, backplate straps and
 * spine — no face, no rib-fire, no raised claw.
 */
import { Img, hex, shade, mix, mulberry32 } from '../lib/spritegen.mjs'

const BONE = hex('#cfc6a8')      // old bone
const BONE_D = hex('#968c6c')
const BONE_DD = shade(hex('#968c6c'), 0.66)
const IRON = hex('#5a5248')      // corroded iron
const IRON_D = hex('#3a352e')
const IRON_L = hex('#847a6a')    // worn iron highlight
const RUST = hex('#8a5a34')      // rust bloom
const HORN = hex('#b0a284')      // helm horns
const GLOW = hex('#66e07a')      // baleful green grave-fire
const GLOW_C = hex('#d8ffd8')
const VOID = hex('#0e120e')
const OUT = [16, 16, 12, 255]

const draw = (walk, back) => (S) => {
  const W = 32 * S, H = 44 * S
  const img = new Img(W, H)
  const rnd = mulberry32(walk ? 4911 : back ? 4912 : 4910)
  const P = (x, y) => [x * S, y * S]
  const sh = walk ? 2.2 * S : 0

  // ── skeletal legs with rusted greaves ──
  const leg = (hx, c, swing) => {
    img.line(hx, 28 * S, hx - 0.6 * S + swing, 35 * S, c, Math.max(2, Math.round(2.2 * S)))       // femur
    img.rect(hx - 1.6 * S + swing, 35 * S, 3 * S, 6.5 * S, IRON)                                   // greave
    img.rect(hx - 1.6 * S + swing, 35 * S, 1 * S, 6 * S, IRON_L)
    img.rect(hx - 2.2 * S + swing, 41.4 * S, 4.6 * S, 1.4 * S, shade(c, 0.85))                     // bone foot
    if (S >= 2) img.set(hx - 0.2 * S + swing, 37 * S, RUST)                                        // rust bloom
  }
  leg(19 * S, BONE_D, -sh)
  leg(11 * S, BONE, sh)

  // ── pelvis + exposed spine ──
  img.ellipse(...P(15, 27), 5 * S, 3 * S, BONE_D)
  img.line(...P(15, 24), ...P(15, 27.5), BONE, Math.max(1, Math.round(1.6 * S)))

  // ── ribcage with grave-fire behind the corroded breastplate ──
  img.ellipse(...P(14.5, 17.5), 7.5 * S, 7 * S, BONE_D)     // ribcage mass
  if (!back) {
    img.ellipse(...P(14, 18), 4.5 * S, 4.5 * S, VOID)       // chest hollow
    img.ellipse(...P(14, 18), 2.6 * S, 2.8 * S, GLOW)       // grave-fire heart
    img.set(...P(14, 17.6), GLOW_C)
    for (let k = 0; k < 4; k++) { // ribs over the glow
      img.line(...P(9.5, 14.5 + k * 2), ...P(19, 15.3 + k * 2), BONE, Math.max(1, Math.round(S * 0.9)))
    }
  } else {
    for (let k = 0; k < 4; k++) { // bare back ribs, no glow
      img.line(...P(10, 14.5 + k * 2), ...P(19.5, 15 + k * 2), BONE_D, Math.max(1, Math.round(S * 0.9)))
    }
    img.line(...P(15, 12), ...P(15, 26), BONE, Math.max(1, Math.round(1.4 * S))) // spine ridge
  }
  // corroded breastplate (front) / backplate straps (back)
  if (!back) {
    img.tri(...P(9, 13.5), ...P(20, 13.5), ...P(18, 21), IRON)
    img.tri(...P(9, 13.5), ...P(18, 21), ...P(10, 21.5), IRON_D)
    img.line(...P(9.6, 14.2), ...P(19, 14.2), IRON_L, Math.max(1, Math.round(S * 0.8)))
    if (S >= 2) { img.set(...P(11, 17), RUST); img.set(...P(16, 19), RUST); img.set(...P(13, 15.5), RUST) }
    // the plate is TORN open over the heart — the glow spills through
    img.ellipse(...P(14, 18), 1.8 * S, 2 * S, GLOW)
  } else {
    img.line(...P(10, 14), ...P(19, 20), IRON, Math.max(1, Math.round(1.3 * S)))
    img.line(...P(10, 20), ...P(19, 14), IRON, Math.max(1, Math.round(1.3 * S)))
    if (S >= 2) img.set(...P(14.5, 17), IRON_L) // strap buckle
  }

  // ── spiked pauldron on the sword-side shoulder ──
  img.ellipse(...P(19.5, 12.5), 3.4 * S, 2.6 * S, IRON)
  img.ellipse(...P(19, 11.6), 2.4 * S, 1.2 * S, IRON_L)
  img.tri(...P(21, 10.8), ...P(23.4, 7.6), ...P(22.6, 11.6), HORN) // pauldron spike
  if (S >= 2) img.set(...P(20, 13.5), RUST)

  if (!back) {
    // ── horned helm over a bare skull ──
    img.ellipse(...P(9.5, 8), 4.6 * S, 4.2 * S, BONE)       // skull
    img.tri(...P(5.5, 6.5), ...P(13.5, 5.4), ...P(13.5, 9), IRON)  // helm brow band
    img.ellipse(...P(10.5, 5.4), 4.2 * S, 2.2 * S, IRON)    // helm dome
    img.line(...P(6, 6.8), ...P(13.4, 6), IRON_L, Math.max(1, Math.round(S * 0.8)))
    // curved helm horns
    img.tri(...P(12.6, 4.8), ...P(16.4, 1.2), ...P(14.4, 5.6), HORN)
    img.tri(...P(7.6, 4.6), ...P(4.8, 1.6), ...P(9.2, 5), HORN)
    if (S >= 2) { img.line(...P(13.2, 4.6), ...P(15.6, 2.2), shade(HORN, 0.8), 1); img.set(...P(9, 5.2), IRON_L) }
    // skull face: nasal void + green socket fire
    img.ellipse(...P(7.8, 9.8), 2.6 * S, 1.8 * S, BONE)     // jaw
    img.line(...P(5.4, 10), ...P(10.2, 10.2), BONE_DD, 1)   // teeth line
    if (S >= 2) for (let k = 0; k < 4; k++) img.set(...P(6 + k * 1.1, 9.7), BONE_D)
    img.ellipse(...P(7, 7.8), 1.2 * S, 1.1 * S, VOID)
    img.ellipse(...P(10, 7.6), 1.1 * S, 1 * S, VOID)
    img.set(...P(7, 7.8), GLOW); img.set(...P(10, 7.6), GLOW)
    if (S >= 2) { img.set(...P(7, 7.4), GLOW_C); img.set(...P(6, 8.4), shade(GLOW, 0.5)) }
    // ── raised claw arm (near side, forward) ──
    img.line(...P(11, 14), ...P(5.5, 17.5), BONE_D, Math.max(1, Math.round(1.8 * S)))
    img.line(...P(5.5, 17.5), ...P(2.6, 15 - sh / S), BONE, Math.max(1, Math.round(1.5 * S)))
    for (let k = 0; k < 3; k++) {
      img.line(...P(2.6, 15 - sh / S), ...P(0.8 + k * 0.8, 12.6 + k * 0.8 - sh / S), BONE, Math.max(1, Math.round(S * 0.8)))
    }
    // far arm hangs with a rusted vambrace
    img.line(...P(18.5, 15), ...P(21, 21.5), BONE_DD, Math.max(1, Math.round(1.8 * S)))
    img.rect(19.6 * S, 18.5 * S, 2.2 * S, 3 * S, IRON_D)
  } else {
    // ── back view: helm-back dome + horn silhouettes, both arms at the sides ──
    img.ellipse(...P(10.5, 8), 4.4 * S, 4 * S, IRON_D)      // helm back
    img.ellipse(...P(10.5, 5.6), 4 * S, 2 * S, IRON)
    img.tri(...P(13.4, 4.8), ...P(16.8, 1.4), ...P(15, 5.6), HORN)
    img.tri(...P(7.6, 4.6), ...P(4.6, 1.8), ...P(9, 5), HORN)
    if (S >= 2) img.set(...P(10.5, 4.8), IRON_L) // helm ridge glint
    img.line(...P(7.5, 14.5), ...P(5, 20.5), BONE_D, Math.max(1, Math.round(1.8 * S)))
    img.line(...P(19, 15), ...P(21.5, 21.5), BONE_DD, Math.max(1, Math.round(1.8 * S)))
  }

  img.outline(OUT)
  return img
}

export const sprites = [
  { name: 'monster-revenant', draw: draw(false, false) },
  { name: 'monster-revenant-walk', draw: draw(true, false) },
  { name: 'monster-revenant-back', draw: draw(false, true) }
]
