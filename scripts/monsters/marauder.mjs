/**
 * MARAUDER — a raid-hardened wasteland veteran (dungeon floor 3 + the guild's
 * bandit-camp trials, boss of the rank-D/C camps). Bigger and burlier than the
 * common bandit: bare sun-bronzed muscle streaked with red warpaint, a studded
 * leather chest-harness, a shaggy fur pauldron on the near shoulder, a red war-sash
 * at the waist and a bristling black mohawk. Empty-handed — `species:'human'` gets
 * the swinging `weapon-sword` rig composited on, so the sprite carries only the
 * BODY. Faces LEFT. Walk strides the legs; the back frame is the fur pauldron,
 * the mohawk's back and a scarred spine, no face.
 */
import { Img, hex, shade, mix, mulberry32 } from '../lib/spritegen.mjs'

const SKIN = hex('#b87a40')     // sun-bronzed hide
const SKIN_D = hex('#8c5828')
const SKIN_L = hex('#d89a55')
const HARN = hex('#5a3c22')     // studded leather harness
const HARN_D = hex('#3a2614')
const HARN_L = hex('#7c5630')
const STUD = hex('#c69a44')     // bronze studs
const STUD_L = hex('#f0d488')
const FUR = hex('#6b5a3a')      // shaggy pauldron fur
const FUR_D = hex('#463a24')
const FUR_L = hex('#8f7c54')
const SASH = hex('#9a2f24')     // red war-sash
const SASH_L = hex('#c14634')
const HAIR = hex('#241c14')     // black mohawk
const HAIR_L = hex('#443626')
const TROUS = hex('#463a2a')    // hide breeches
const BOOT = hex('#3a2a1c')
const WAR = hex('#8a2f24')      // warpaint red
const OUT = [20, 15, 9, 255]

const draw = (walk, back) => (S) => {
  const W = 30 * S, H = 48 * S
  const img = new Img(W, H)
  const rnd = mulberry32(walk ? 6302 : back ? 6303 : 6301)
  const P = (x, y) => [x * S, y * S]
  const TH = Math.max(1, Math.round(S))
  const st = walk ? 1.9 * S : 0

  // ═══ LEGS — hide breeches into heavy boots ═══
  const leg = (hx, sw, front) => {
    const c = front ? TROUS : shade(TROUS, 0.82)
    img.line(hx, 29 * S, hx - 0.6 * S + sw, 38 * S, c, Math.max(4, Math.round(4 * S)))    // heavy thigh
    img.line(hx - 0.6 * S + sw, 38 * S, hx - 1.2 * S + sw, 43.5 * S, shade(c, 0.9), Math.max(3, Math.round(3 * S))) // shin
    img.rect(hx - 3.8 * S + sw, 43.5 * S, 5.2 * S, 3.4 * S, BOOT)      // boot
    img.rect(hx - 3.8 * S + sw, 43.5 * S, 5.2 * S, 1.1 * S, shade(BOOT, 1.4)) // boot cuff
    if (S >= 2) img.line((hx - 1) * S + sw, 30 * S, (hx - 1.6) * S + sw, 37 * S, shade(c, 1.15), 1) // muscle sheen
  }
  leg(18 * S, -st, false)   // far leg
  leg(12 * S, st, true)     // near leg

  // ═══ HIPS + red war-sash ═══
  img.ellipse(...P(15, 29), 7 * S, 3.4 * S, SKIN_D)
  img.rect(8 * S, 26.6 * S, 13 * S, 2.6 * S, SASH)                    // sash wrap
  img.ellipse(...P(9.2, 28.4), 2.6 * S, 2.4 * S, SASH)               // knotted tail
  img.tri(...P(8, 29), ...P(7, 34), ...P(10, 30), SASH_L)           // sash hanging down
  img.set(...P(14, 27.2), SASH_L); img.set(...P(18, 27.4), shade(SASH, 0.8))

  // ═══ TORSO — bare bronzed chest under a studded harness ═══
  img.ellipse(...P(15, 20), 7.6 * S, 8.2 * S, SKIN)                  // broad torso
  img.ellipse(...P(13, 15.5), 6 * S, 3.4 * S, SKIN_L)               // lit pecs/shoulders
  img.ellipse(...P(17, 23), 5 * S, 3.6 * S, SKIN_D)                 // shadowed flank
  if (!back) {
    img.line(...P(15, 15), ...P(15, 25), SKIN_D, TH)                // sternum groove
    img.ellipse(...P(12.6, 17), 2.4 * S, 2 * S, SKIN_L)            // near pec
    img.ellipse(...P(15.4, 22), 3 * S, 2 * S, shade(SKIN, 0.9))    // abs shadow
    // red warpaint slashes across the chest
    img.line(...P(11, 16.5), ...P(19, 18), WAR, Math.max(1, Math.round(1.4 * S)))
    img.line(...P(12, 20), ...P(18, 21.4), shade(WAR, 0.8), TH)
    if (S >= 2) { img.line(...P(11.5, 16.8), ...P(18.5, 18.2), SASH_L, 1) }
  } else {
    img.line(...P(15, 14), ...P(15, 26), SKIN_D, TH)               // spine
    img.ellipse(...P(12.4, 17), 3 * S, 3.4 * S, SKIN_L)          // near shoulder muscle
    img.ellipse(...P(17.6, 17), 3 * S, 3.4 * S, shade(SKIN, 0.86))
    img.speckle(rnd, SKIN_D, 0.06, 9 * S, 15 * S, 21 * S, 25 * S)  // scars/dirt
    img.line(...P(11, 18), ...P(13, 24), shade(SKIN, 0.7), 1)     // scar
  }

  // ═══ STUDDED HARNESS — a diagonal strap over the chest ═══
  img.line(...P(11, 14.5), ...P(19, 25), HARN, Math.max(3, Math.round(3.2 * S)))
  img.line(...P(11, 14.5), ...P(19, 25), HARN_L, TH)
  for (let i = 0; i <= 5; i++) {
    const t = i / 5
    const sx = (11 + t * 8) * S, sy = (14.5 + t * 10.5) * S
    img.ellipse(sx, sy, 1 * S, 1 * S, STUD)
    if (S >= 2) img.set(sx - 0.4 * S, sy - 0.4 * S, STUD_L)
  }

  // ═══ FAR ARM (behind) — bare bronzed, bracer, resting fist ═══
  const farSw = walk ? -1.5 * S : 0
  img.line(...P(19, 15.5), 22.5 * S + farSw, 24 * S, SKIN_D, Math.max(3, Math.round(3 * S))) // upper arm
  img.line(22.5 * S + farSw, 24 * S, 23.4 * S + farSw, 29 * S, shade(SKIN_D, 0.94), Math.max(2, Math.round(2.6 * S))) // forearm
  img.rect(21.8 * S + farSw, 24.6 * S, 3 * S, 2 * S, HARN_D)         // bracer
  img.ellipse(23.6 * S + farSw, 29.6 * S, 1.9 * S, 1.8 * S, SKIN_D)  // fist

  if (!back) {
    // ═══ FUR PAULDRON on the near shoulder ═══
    img.ellipse(...P(10.5, 14.5), 4.4 * S, 3.6 * S, FUR)
    img.ellipse(...P(9.4, 13.2), 3 * S, 2 * S, FUR_L)
    img.speckle(rnd, FUR_D, 0.22, 6.5 * S, 11 * S, 15 * S, 17 * S)  // shaggy texture
    for (let i = 0; i < 5; i++) img.line((7 + i * 1.6) * S, 16.5 * S, (7 + i * 1.6) * S, 18.5 * S, FUR_D, 1) // fringe

    // ═══ HEAD — bronzed brute face, black mohawk, warpaint ═══
    img.ellipse(...P(11, 9.5), 4.6 * S, 4.8 * S, SKIN)             // face
    img.ellipse(...P(9.6, 7.6), 3 * S, 2 * S, SKIN_L)            // lit brow
    img.ellipse(...P(9, 12), 2.6 * S, 2.2 * S, SKIN_D)          // heavy jaw shadow
    // mohawk crest
    for (let i = 0; i < 6; i++) {
      const mx = 9 + i * 0.9, mh = 3.6 - Math.abs(i - 2.5) * 0.5
      img.tri((mx - 0.5) * S, 6 * S, mx * S, (6 - mh) * S, (mx + 0.5) * S, 6 * S, HAIR)
    }
    img.rect(8.6 * S, 5.4 * S, 5 * S, 1.4 * S, HAIR)              // crest root
    img.set(...P(11, 3.4), HAIR_L)
    // brow + deep-set eyes
    img.rect(7.4 * S, 8.2 * S, 5.4 * S, 1.2 * S, SKIN_D)         // heavy brow
    for (const ex of [8.6, 11.4]) {
      img.set(ex * S, 9 * S, hex('#180f0a'))
      if (S >= 2) img.set(ex * S, 9 * S, hex('#c4341f')) // burning red eye
    }
    // warpaint stripe down one eye + snarling teeth
    img.line(...P(8.6, 7.6), ...P(8.6, 12), WAR, TH)
    img.rect(7.4 * S, 12.2 * S, 4 * S, 1 * S, hex('#e8e0cc'))     // bared teeth
    if (S >= 2) for (let k = 0; k < 4; k++) img.set((7.8 + k * 0.9) * S, 12.4 * S, SKIN_D)
    img.ellipse(...P(7.4, 10.6), 1 * S, 0.8 * S, SKIN_L)         // cheekbone

    // ═══ NEAR ARM — bare bronzed, bracer, empty ready fist ═══
    img.line(...P(11, 16), 8 * S - st, 23 * S, SKIN, Math.max(3, Math.round(3.2 * S)))  // upper arm
    img.ellipse(9.6 * S - st, 18.5 * S, 2.4 * S, 2.2 * S, SKIN_L) // bicep bulge
    img.line(8 * S - st, 23 * S, 9.2 * S - st, 29 * S, shade(SKIN, 0.94), Math.max(3, Math.round(2.8 * S))) // forearm
    img.rect(7 * S - st, 23.4 * S, 3.4 * S, 2.2 * S, HARN)        // studded bracer
    img.set(7.4 * S - st, 24 * S, STUD); img.set(9.2 * S - st, 24 * S, STUD)
    img.ellipse(9.4 * S - st, 29.6 * S, 2.2 * S, 2 * S, SKIN)     // fist
    img.set(8.8 * S - st, 29 * S, SKIN_L)
  } else {
    // ═══ BACK VIEW — fur pauldron, mohawk back, scarred nape, no face ═══
    img.ellipse(...P(10.5, 14.5), 4.4 * S, 3.6 * S, FUR)          // pauldron from behind
    img.speckle(rnd, FUR_D, 0.22, 6.5 * S, 11 * S, 15 * S, 17 * S)
    img.ellipse(...P(11.2, 9.6), 4.6 * S, 4.8 * S, SKIN)         // back of the head
    img.ellipse(...P(11.2, 11.6), 3.4 * S, 2 * S, SKIN_D)       // nape shadow
    for (let i = 0; i < 6; i++) {                                // mohawk ridge from behind
      const mx = 9.4 + i * 0.9, mh = 3.4 - Math.abs(i - 2.5) * 0.5
      img.tri((mx - 0.5) * S, 6 * S, mx * S, (6 - mh) * S, (mx + 0.5) * S, 6 * S, HAIR)
    }
    img.line(...P(11.2, 6), ...P(11.2, 13), shade(SKIN, 0.7), TH) // spine of the skull
    // near arm from behind
    img.line(...P(11, 16), 8.4 * S - st, 23 * S, SKIN_D, Math.max(3, Math.round(3.2 * S)))
    img.line(8.4 * S - st, 23 * S, 9.4 * S - st, 29 * S, shade(SKIN_D, 0.9), Math.max(3, Math.round(2.8 * S)))
    img.rect(7.4 * S - st, 23.4 * S, 3.4 * S, 2.2 * S, HARN_D)
    img.ellipse(9.6 * S - st, 29.6 * S, 2.1 * S, 1.9 * S, SKIN_D)
  }

  img.outline(OUT)
  return img
}

export const sprites = [
  { name: 'monster-marauder', draw: draw(false, false) },
  { name: 'monster-marauder-walk', draw: draw(true, false) },
  { name: 'monster-marauder-back', draw: draw(false, true) }
]
