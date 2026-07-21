/**
 * SKELETON WOLF — a risen bone-hound (floor 4/5): the stripped skeleton of a
 * great wolf, an arched vertebral spine, a bared ribcage over a dark void,
 * long bony legs, a whip of tail vertebrae, tatters of dried grey hide still
 * clinging to the haunches, an elongated skull with a fanged maw and hollow
 * sockets lit by cold green deathfire. Faces LEFT (skull/fangs low-front). The
 * walk frame gallops the legs; the back frame is the arched spine, rib arcs and
 * hindquarters seen from behind, no skull-face.
 */
import { Img, hex, shade, mix, mulberry32 } from '../lib/spritegen.mjs'

const BONE = hex('#d4ccb2')      // bleached bone
const BONE_D = hex('#a0967a')    // shadowed bone
const BONE_DD = hex('#6e6650')   // deep crevice
const BONE_L = hex('#eee8ce')    // lit bone
const VOID = hex('#0b0d0a')      // ribcage / socket dark
const GLOW = hex('#7cff9a')      // cold green deathfire
const GLOW_C = hex('#e8ffe4')    // hot core
const HIDE = hex('#5a5347')      // dried grey clinging hide
const HIDE_D = hex('#3b362d')
const HIDE_L = hex('#7c735f')
const FANG = hex('#f2ecd2')      // fang ivory
const OUT = [14, 18, 13, 255]    // cold dark-green outline

const draw = (walk, back) => (S) => {
  const W = 40 * S, H = 28 * S
  const img = new Img(W, H)
  const rnd = mulberry32(walk ? 7702 : back ? 7703 : 7701)
  const P = (x, y) => [x * S, y * S]
  const TH = Math.max(1, Math.round(S))
  const g = walk ? 2 * S : 0 // gallop swing

  // ═══ TAIL — a whip of vertebrae trailing to high x ═══
  const tail = [[30, 13], [34, 12], [37, 14], [38.5, 17]]
  for (let i = 0; i < tail.length - 1; i++) {
    img.line(...P(...tail[i]), ...P(...tail[i + 1]), BONE_D, Math.max(1, Math.round(1.6 * S)))
    if (S >= 2) img.set(tail[i][0] * S, tail[i][1] * S, BONE) // vertebra knob
  }

  // ═══ HIND LEGS (bony, jointed) ═══
  const hindLeg = (hx, sw, c) => {
    img.line(hx, 15 * S, hx + 1.5 * S, 20 * S, c, Math.max(2, Math.round(1.8 * S)))     // thigh bone
    img.line(hx + 1.5 * S, 20 * S, hx - 1 * S + sw, 26 * S, c, Math.max(1, Math.round(1.6 * S))) // shank
    img.rect(hx - 2.6 * S + sw, 26 * S, 3.4 * S, 1.4 * S, shade(c, 0.85))               // paw bones
    if (S >= 2) img.ellipse(hx + 1.5 * S, 20 * S, 1.2 * S, 1 * S, shade(c, 1.1))        // hock knob
  }
  hindLeg(29 * S, -g, BONE_D)  // far hind
  hindLeg(27 * S, g, BONE)     // near hind

  // ═══ SPINE — arched vertebral column from nape to rump ═══
  const spine = [[9, 8], [14, 6.5], [19, 6], [24, 6.5], [29, 8], [31, 11]]
  for (let i = 0; i < spine.length - 1; i++) {
    img.line(...P(...spine[i]), ...P(...spine[i + 1]), BONE, Math.max(2, Math.round(2 * S)))
  }
  // dorsal vertebra spikes
  for (let i = 0; i < spine.length; i++) {
    const [vx, vy] = spine[i]
    img.tri(...P(vx - 0.7, vy), ...P(vx, vy - 1.8), ...P(vx + 0.7, vy), i % 2 ? BONE : BONE_L)
  }
  img.ellipse(...P(29, 11), 5 * S, 4.5 * S, BONE)                 // pelvis/haunch bulk
  img.ellipse(...P(29, 12), 4 * S, 3 * S, HIDE)                   // dried hide on the haunch
  img.ellipse(...P(29.5, 10.5), 3 * S, 1.6 * S, HIDE_L)
  img.speckle(rnd, HIDE_D, 0.16, 25 * S, 8 * S, 33 * S, 15 * S)

  // ═══ RIBCAGE ═══
  if (!back) {
    img.ellipse(...P(18, 12), 8 * S, 6 * S, VOID)                 // chest void
    for (let i = 0; i < 6; i++) {                                 // rib arcs
      const rx = 12.5 + i * 2.2
      img.line(rx * S, 7 * S, (rx - 0.6) * S, 17 * S, i % 2 ? BONE : BONE_L, TH)
    }
    img.line(...P(12.5, 15.5), ...P(24, 16), BONE_D, TH)         // sternum keel
  } else {
    img.ellipse(...P(18, 11), 8.5 * S, 6 * S, BONE)              // solid back/ribs from behind
    img.line(...P(9, 8), ...P(31, 10), BONE_DD, Math.max(2, Math.round(1.4 * S))) // spine groove
    for (let i = 0; i < 6; i++) img.line((12.5 + i * 2.2) * S, 7 * S, (12.5 + i * 2.2) * S, 15 * S, BONE_D, 1) // rib ridges wrapping
    img.speckle(rnd, BONE_D, 0.08, 11 * S, 7 * S, 26 * S, 16 * S)
    img.ellipse(...P(29, 12), 4 * S, 3 * S, HIDE_D)              // haunch hide from behind
  }

  // ═══ FRONT LEGS ═══
  const foreLeg = (hx, sw, c) => {
    img.line(hx, 13 * S, hx - 0.5 * S + sw, 20 * S, c, Math.max(2, Math.round(1.8 * S)))
    img.line(hx - 0.5 * S + sw, 20 * S, hx - 1.5 * S + sw, 26 * S, c, Math.max(1, Math.round(1.6 * S)))
    img.rect(hx - 3 * S + sw, 26 * S, 3.4 * S, 1.4 * S, shade(c, 0.85))
  }
  foreLeg(12 * S, -g, BONE_D)  // far fore
  foreLeg(10 * S, g, BONE)     // near fore

  if (!back) {
    // ═══ SKULL — elongated, faces LEFT, fanged maw, glowing sockets ═══
    img.line(...P(9, 8), ...P(6, 11), BONE, Math.max(2, Math.round(2 * S)))  // neck vertebrae
    img.ellipse(...P(6, 11), 3.6 * S, 3 * S, BONE)               // cranium
    img.ellipse(...P(6.5, 9.5), 2.8 * S, 1.4 * S, BONE_L)       // lit dome
    img.ellipse(...P(2.5, 12.5), 3.4 * S, 1.8 * S, BONE)       // long snout
    img.ellipse(...P(2.5, 12.8), 3 * S, 1 * S, BONE_D)         // snout underside
    // fanged maw
    img.tri(...P(0.5, 12.6), ...P(6, 11.8), ...P(6, 13.6), VOID)
    for (let k = 0; k < 5; k++) {
      const tx = 1.4 + k * 1
      img.tri(...P(tx, 12), ...P(tx + 0.4, 13), ...P(tx + 0.8, 12), FANG)     // upper fangs
      img.tri(...P(tx + 0.4, 13.6), ...P(tx + 0.8, 12.8), ...P(tx + 1.2, 13.6), FANG) // lower fangs
    }
    // cold green socket high on the skull
    img.ellipse(...P(6, 10.2), 1.6 * S, 1.5 * S, VOID)
    img.ellipse(...P(6, 10.2), 0.9 * S, 0.9 * S, GLOW)
    img.set(...P(6, 10.2), GLOW_C)
    if (S >= 2) {
      img.set(...P(5.1, 9.5), shade(GLOW, 0.7))                 // socket glow bleed
      img.set(...P(6.9, 10.9), shade(GLOW, 0.7))
      img.set(...P(0.8, 12.4), BONE_L)                         // snout tip glint
      img.line(...P(4, 10.4), ...P(6, 10.8), BONE_DD, 1)       // cheekbone
    }
    // a bony ear-spike
    img.tri(...P(7, 8.6), ...P(8, 6), ...P(8.4, 8.8), BONE_L)
  } else {
    // ═══ BACK VIEW — nape vertebrae + back of the cranium, no face ═══
    img.line(...P(9, 8), ...P(6.5, 10.5), BONE, Math.max(2, Math.round(2 * S)))
    img.ellipse(...P(6, 10.5), 3.4 * S, 3 * S, BONE)            // back of the skull
    img.ellipse(...P(6, 12), 2.6 * S, 1.4 * S, BONE_D)         // occiput shadow
    img.tri(...P(6.6, 8.2), ...P(7.4, 5.8), ...P(8, 8.4), BONE_L) // ear-spike from behind
    img.tri(...P(4, 8.2), ...P(4.6, 6), ...P(5.2, 8.4), BONE)
    img.line(...P(6, 8), ...P(6, 12), BONE_DD, 1)              // skull seam
  }

  img.outline(OUT)
  return img
}

export const sprites = [
  { name: 'monster-skeletonwolf', draw: draw(false, false) },
  { name: 'monster-skeletonwolf-walk', draw: draw(true, false) },
  { name: 'monster-skeletonwolf-back', draw: draw(false, true) }
]
