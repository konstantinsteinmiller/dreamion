/**
 * GNOME — a tiny, stout garden-gnome of a creature: a tall pointed red hat, a
 * big round bulbous nose, a fluffy white beard, an earthy tunic and little
 * boots. Mischievous. UPRIGHT + FRONT-FACING like the villager sprite, but the
 * SMALLEST of the set. Canvas ~22×32.
 *
 * The BACK frame is mandatory for an upright front-facing creature: reusing the
 * front (mirrored) shows his face and nose while he walks away. Same silhouette
 * and palette — the hat and brim from behind, a shadowed nape, and the white
 * beard reduced to the fluff that spills round the sides of his head.
 */
import { Img, hex, shade, mix, mulberry32 } from '../lib/spritegen.mjs'

const HAT = hex('#b03030')        // red pointed cap
const HAT_D = shade(HAT, 0.68)
const HAT_L = shade(HAT, 1.22)
const SKIN = hex('#d8a878')       // ruddy skin / round nose
const SKIN_D = shade(SKIN, 0.78)
const SKIN_L = shade(SKIN, 1.14)
const BEARD = hex('#eceef2')      // fluffy white beard
const BEARD_D = hex('#b6bcc6')
const TUNIC = hex('#5a6a3a')      // earthy green tunic
const TUNIC_D = shade(TUNIC, 0.7)
const TUNIC_L = shade(TUNIC, 1.24)
const BELT = hex('#3a2412')
const BUCKLE = hex('#c8a24a')
const BOOT = hex('#432a15')
const BOOT_L = shade(BOOT, 1.3)
const OUT = [22, 16, 12, 255]

const draw = (walk, back) => (S) => {
  const W = 22 * S, H = 32 * S
  const img = new Img(W, H)
  const rnd = mulberry32(walk ? 3302 : back ? 3303 : 3301)
  const R = (x, y, w, h, c) => img.rect(x * S, y * S, w * S, h * S, c)
  const P = (x, y, c) => img.rect(x * S, y * S, S, S, c)

  // ── little boots + short legs ──
  const sw = walk ? 1.2 : 0
  // left leg
  R(7 - sw * 0.5, 25, 3, 4, TUNIC_D)
  R(6 - sw, 28, 5, 3, BOOT)
  R(6 - sw, 28, 5, 1, BOOT_L)
  // right leg
  R(12 + sw * 0.5, 25, 3, 4, TUNIC_D)
  R(11 + sw, 28, 5, 3, BOOT)
  R(11 + sw, 28, 5, 1, BOOT_L)

  // ── stout body: earthy tunic ──
  img.ellipse(11 * S, 21 * S, 6 * S, 5 * S, TUNIC)   // round belly
  R(5, 16, 12, 8, TUNIC)
  R(5, 16, 2, 8, TUNIC_D)
  R(15, 16, 2, 8, TUNIC_D)
  img.ellipse(11 * S, 19 * S, 4.5 * S, 3 * S, TUNIC_L)  // lit belly
  img.speckle(rnd, TUNIC_D, 0.08, 5 * S, 16 * S, 17 * S, 24 * S)
  // belt + brass buckle
  R(5, 23, 12, 2, BELT)
  R(10, 23, 2, 2, BUCKLE)
  if (S >= 2) img.set(10 * S, 23 * S, hex('#f0d888'))

  // ── stubby arms with skin hands ──
  const asw = walk ? 1 : 0
  R(3 + asw, 16, 2, 5, TUNIC); R(3 + asw, 16, 1, 5, TUNIC_D)
  R(3 + asw, 20, 2, 2, SKIN)           // left hand
  R(17 - asw, 16, 2, 5, TUNIC); R(18 - asw, 16, 1, 5, TUNIC_D)
  R(16 - asw, 20, 2, 2, SKIN_L)        // right hand

  // ── fluffy white beard covering the lower face & chest ──
  img.ellipse(11 * S, 14 * S, 6 * S, 4.5 * S, BEARD)
  img.tri(6 * S, 12 * S, 11 * S, 20 * S, 16 * S, 12 * S, BEARD)  // pointed tip
  img.ellipse(11 * S, 15 * S, 5 * S, 3.5 * S, BEARD)
  if (!back) R(6, 15, 10, 1, BEARD_D)   // shadow under the lip line — front only
  img.ellipse(11 * S, 13 * S, 5.5 * S, 2 * S, hex('#ffffff'))    // lit top of beard
  if (S >= 2) {
    for (let i = 0; i < 5; i++) img.set((7 + i * 1.6) * S, (17 + (i % 2)) * S, BEARD_D)  // strands
    P(8, 18, BEARD_D); P(13, 19, BEARD_D)
  }

  if (!back) {
    // ── face: brow strip + big round nose + squinty eyes ──
    R(7, 9, 8, 3, SKIN)                   // forehead/cheeks
    R(7, 9, 8, 1, SKIN_L)
    R(7, 11, 8, 1, SKIN_D)
    // big bulbous round nose
    img.ellipse(11 * S, 11 * S, 2.6 * S, 2.4 * S, SKIN)
    img.ellipse(11 * S, 10.5 * S, 2 * S, 1.4 * S, SKIN_L)
    P(12, 11, SKIN_D)
    // mischievous squinting eyes
    P(9, 10, hex('#2a2018')); P(13, 10, hex('#2a2018'))
    if (S >= 2) { img.set(9 * S, 10 * S, [255, 255, 255, 255]); img.set(13 * S, 10 * S, [255, 255, 255, 255]) }
    R(8, 9, 2, 1, SKIN_D); R(12, 9, 2, 1, SKIN_D)   // crow's-feet / squint
  } else {
    // ── back view: the NAPE under the hat brim. Same head block as the front
    //    (silhouette must match) but shadowed and featureless — no nose, no
    //    eyes, no squint. The beard is behind him now, so all that shows of it
    //    is the white fluff spilling round the sides of his head. ──
    R(7, 9, 8, 3, SKIN_D)                 // back of the skull, in the hat's shadow
    R(7, 9, 8, 1, shade(SKIN_D, 0.82))    // deepest right under the brim
    img.ellipse(11 * S, 11.4 * S, 3.2 * S, 2.2 * S, SKIN_D)  // rounded occiput
    img.ellipse(11 * S, 11.8 * S, 2.2 * S, 1.4 * S, SKIN)    // slight nape catch-light
    // white hair fringe escaping under the brim, feathering into the beard
    for (let i = 0; i < 6; i++) P(7 + i * 1.4, 12 + (i % 2), BEARD)
    if (S >= 2) {
      P(8, 13, BEARD_D); P(14, 13, BEARD_D)
      img.set(11 * S, 12 * S, shade(SKIN_D, 0.8))  // nape crease
    }
  }

  // ── tall pointed red hat, tip flopping a little to one side ──
  const tipX = 13.5, baseX = 11          // tip bent to the right = mischief
  for (let y = 0; y <= 7; y++) {
    const f = y / 7
    const cx = tipX + (baseX - tipX) * f
    const half = 0.5 + f * 5.6
    const x0 = Math.round(cx - half), x1 = Math.round(cx + half)
    for (let x = x0; x <= x1; x++) {
      let c = HAT
      if (x === x0) c = HAT_L                 // lit left edge
      else if (x === x1) c = HAT_D            // shaded right edge
      else if (x <= x0 + 1) c = HAT_L
      R(x, y, 1, 1, c)
    }
  }
  // curled floppy tip
  P(14, 0, HAT_L); P(15, 1, HAT); P(15, 2, HAT_D)
  // brim: darker fur-trim band
  R(4, 7, 14, 2, HAT_D)
  R(4, 7, 14, 1, mix(HAT_D, HAT, 0.5))
  R(4, 8, 14, 1, hex('#e6e0d2'))         // white fur trim under brim
  if (S >= 2) {
    for (let x = 4; x < 18; x += 2) img.set(x * S, 8 * S + 1, hex('#c8c2b0'))  // fur texture
    for (let i = 0; i < 4; i++) img.set((10 + i) * S, (3 + i) * S, HAT_L)      // cone sheen
  }

  img.outline(OUT)
  return img
}

export const sprites = [
  { name: 'monster-gnome', draw: draw(false, false) },
  { name: 'monster-gnome-walk', draw: draw(true, false) },
  { name: 'monster-gnome-back', draw: draw(false, true) }
]
