/**
 * DRAGONFLY — a HUGE iridescent dragonfly: a long segmented tubular abdomen
 * (teal-green with darker banding and bright highlights), a fuzzy thorax, a big
 * head of two glassy compound eyes, short tucked legs, and FOUR large
 * translucent wings fanned upward with fine dark veins. Faces left. The walk
 * frame lowers the wings for a mid-flap downstroke. Reads BIG and beautiful.
 *
 * The BACK frame shows the occiput: same silhouette and palette, but the glassy
 * compound eyes only wrap round as a dull rim seen edge-on — no catch-light, no
 * glint, no antennae. (DungeonScene's MONSTER_SPRITE has always declared
 * `monster-dragonfly-back`; before this frame existed the texture 404'd and the
 * back plane rendered untextured.)
 */
import { Img, hex, shade, mix, mulberry32 } from '../lib/spritegen.mjs'

const BODY = hex('#2fbf9a')      // iridescent teal-green
const BAND = hex('#1a7a62')      // darker segment band
const BODY_L = hex('#6affd0')    // bright highlight
const THORAX = hex('#27a487')    // thorax base
const THORAX_D = hex('#166a55')
const EYE = hex('#3fd0ff')       // compound-eye cyan
const EYE_D = hex('#1c86c0')
const MEMB = [207, 239, 251, 118] // translucent wing membrane (~46%)
const MEMB_HI = [230, 255, 255, 150]
const VEIN = [40, 92, 82, 205]   // wing veins
const VEIN_HI = [120, 220, 200, 150]
const LEG = hex('#124038')
const OUT = [16, 40, 40, 255]    // dark teal outline

// One long tapering translucent wing with a leading-edge + trailing + cross veins.
const wing = (img, S, bx, by, deg, len, wid) => {
  const a = (deg * Math.PI) / 180
  const dx = Math.cos(a), dy = Math.sin(a)
  const px = -dy, py = dx // unit perpendicular
  const steps = Math.round(len * S * 2)
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * len * S
    const f = i / steps
    // narrow at root, broad body, rounded tip
    const hw = wid * S * Math.pow(Math.sin(Math.PI * Math.min(1, f * 0.92 + 0.04)), 0.62)
    for (let s = -hw; s <= hw; s += 0.5) {
      const x = bx + dx * t + px * s, y = by + dy * t + py * s
      img.set(x, y, Math.abs(s) > hw - 0.9 ? MEMB_HI : MEMB)
    }
  }
  // veins
  const tip = [bx + dx * len * S, by + dy * len * S]
  img.line(bx, by, tip[0], tip[1], VEIN, 1)                                   // central spar
  img.line(bx + px * wid * 0.5 * S, by + py * wid * 0.5 * S, tip[0], tip[1], VEIN, 1) // leading edge
  img.line(bx - px * wid * 0.5 * S, by - py * wid * 0.5 * S, tip[0], tip[1], VEIN, 1) // trailing edge
  for (let i = 1; i < 6; i++) {
    const t = (i / 6) * len * S
    const f = i / 6
    const hw = wid * S * Math.pow(Math.sin(Math.PI * Math.min(1, f * 0.92 + 0.04)), 0.62)
    const cx = bx + dx * t, cy = by + dy * t
    img.line(cx + px * hw, cy + py * hw, cx - px * hw, cy - py * hw, i % 2 ? VEIN : VEIN_HI, 1)
  }
}

const draw = (walk, back) => (S) => {
  const W = 52 * S, H = 36 * S
  const img = new Img(W, H)
  const rnd = mulberry32(walk ? 9902 : back ? 9903 : 9901)
  const P = (x, y) => [x * S, y * S]

  const tx = 17 * S, ty = 22 * S // thorax anchor

  // ── FOUR wings fanned up (idle) / lowered for the downstroke (walk) ──
  // angles: up = 270. idle fans 214..326 around vertical; flap flattens them.
  const angles = walk
    ? [198, 224, 316, 342]
    : [214, 248, 292, 326]
  wing(img, S, tx - 1 * S, ty - 3 * S, angles[1], 19, 3.4) // hind-left (behind)
  wing(img, S, tx + 1 * S, ty - 3 * S, angles[2], 19, 3.4) // hind-right (behind)
  wing(img, S, tx - 1 * S, ty - 3 * S, angles[0], 21, 3.8) // fore-left
  wing(img, S, tx + 1 * S, ty - 3 * S, angles[3], 21, 3.8) // fore-right

  // ── long segmented abdomen trailing to the right, gently drooping ──
  const seg = [[22, 22], [27, 22.5], [32, 23.5], [37, 25], [42, 26.5], [46, 28], [49, 29.5]]
  for (let i = 0; i < seg.length - 1; i++) {
    const [x0, y0] = seg[i], [x1, y1] = seg[i + 1]
    const r = (4.4 - i * 0.5) * S
    img.line(x0 * S, y0 * S, x1 * S, y1 * S, BODY, Math.max(2, Math.round(r)))
    img.line(x0 * S, (y0 - r / (2 * S) - 0.4) * S, x1 * S, (y1 - r / (2 * S) - 0.4) * S, BODY_L, 1) // top highlight
    // dark band at each joint
    img.line(x1 * S, (y1 - r / (2 * S)) * S, x1 * S, (y1 + r / (2 * S)) * S, BAND, Math.max(1, Math.round(S)))
  }
  // pointed tail claspers
  img.line(...P(49, 29.5), ...P(51, 30.5), BAND, Math.max(1, Math.round(S)))

  // ── thorax: bulky, slightly fuzzy ──
  img.ellipse(tx, ty, 5.2 * S, 5 * S, THORAX)
  img.ellipse(tx - 1 * S, ty - 2 * S, 4 * S, 2.6 * S, mix(THORAX, BODY_L, 0.4)) // lit top
  img.ellipse(tx + 1 * S, ty + 2.4 * S, 4 * S, 2.4 * S, THORAX_D)               // shadow underside
  img.speckle(rnd, THORAX_D, 0.16, 13 * S, 18 * S, 22 * S, 27 * S)
  img.speckle(rnd, BODY_L, 0.08, 13 * S, 18 * S, 21 * S, 22 * S)

  if (!back) {
    // ── head + two big glassy compound eyes (front-left) ──
    img.ellipse(...P(9.5, 21.5), 4 * S, 4.2 * S, THORAX_D) // head base
    img.ellipse(...P(8.5, 20), 3 * S, 3 * S, EYE)          // upper compound eye
    img.ellipse(...P(9, 23.5), 2.6 * S, 2.6 * S, EYE)      // lower compound eye
    img.ellipse(...P(7.8, 19.2), 1.4 * S, 1.4 * S, mix(EYE, [255, 255, 255, 255], 0.5)) // catch-light
    img.speckle(rnd, EYE_D, 0.22, 6 * S, 17 * S, 12 * S, 26 * S) // faceted stipple
    if (S >= 2) {
      img.set(...P(6.6, 18.6), [255, 255, 255, 255]) // glint
      img.line(...P(7, 17.5), ...P(6, 15.5), BAND, 1) // short antenna
      img.line(...P(8, 17.5), ...P(7.5, 15.2), BAND, 1)
    }
  } else {
    // ── back view: the OCCIPUT. Same head mass (silhouette must match), but the
    //    glassy compound eyes only wrap round as a dull rim seen edge-on — no
    //    catch-light, no glint, no antennae (all of those live on the face). ──
    img.ellipse(...P(9.5, 21.5), 4 * S, 4.2 * S, THORAX_D)                  // head base
    img.ellipse(...P(10.2, 21.5), 3.2 * S, 3.6 * S, shade(THORAX_D, 0.8))   // shadowed nape
    img.ellipse(...P(8.6, 19.8), 2.2 * S, 2 * S, EYE_D)                     // upper eye, edge-on
    img.ellipse(...P(9, 23.4), 1.9 * S, 1.8 * S, EYE_D)                     // lower eye rim
    img.ellipse(...P(9.4, 21.4), 1.6 * S, 1.6 * S, shade(THORAX_D, 0.72))   // occipital hollow
    img.speckle(rnd, shade(EYE_D, 0.78), 0.18, 6.5 * S, 18 * S, 11.5 * S, 25.5 * S)
    if (S >= 2) {
      img.line(...P(12, 19), ...P(12, 24), shade(THORAX_D, 0.7), 1) // head/thorax seam
      img.set(...P(8.2, 20), mix(EYE_D, BODY_L, 0.35))              // faint rim light
    }
  }

  // ── short legs tucked under the thorax ──
  const legs = [[13, 26], [16, 27], [19, 27]]
  for (const [lx, ly] of legs) {
    img.line(...P(lx, 26), ...P(lx - 1.5, ly + 2), LEG, Math.max(1, Math.round(S)))
    img.line(...P(lx - 1.5, ly + 2), ...P(lx - 3, ly + 3), LEG, Math.max(1, Math.round(S)))
  }

  img.outline(OUT)
  return img
}

export const sprites = [
  { name: 'monster-dragonfly', draw: draw(false, false) },
  { name: 'monster-dragonfly-walk', draw: draw(true, false) },
  { name: 'monster-dragonfly-back', draw: draw(false, true) }
]
