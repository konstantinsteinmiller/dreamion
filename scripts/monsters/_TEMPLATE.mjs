/**
 * MONSTER SPRITE TEMPLATE — copy this to `scripts/monsters/<name>.mjs`.
 *
 * A monster is a CUTOUT sprite (transparent background). The renderer
 * (`agentSprites.ts`) turns three frames into a 2.5D extruded slab:
 *   • idle  — `monster-<name>`
 *   • walk  — `monster-<name>-walk`  (usually idle with the legs shifted)
 *   • back  — `monster-<name>-back`  (OPTIONAL; omit and the front is mirrored)
 *
 * Conventions (match the existing wolf/beast sprites):
 *   • The creature FACES LEFT: head/snout at LOW x, tail/rear at HIGH x.
 *   • FEET sit on the BOTTOM edge of the canvas (the renderer plants them on
 *     the ground). Leave ~1px of headroom at the top.
 *   • DO NOT fill the background — leave it transparent. Finish with
 *     `img.outline([r,g,b,255])` for the dark 1px contour.
 *   • Everything scales by `S` (1 = low LOD, 2 = medium, redraw with more
 *     detail behind `if (S >= 2)`; the 4x LOD is auto-generated from the 2x).
 *   • Base canvas W×H (in S=1 pixels) should roughly match the creature's
 *     world width:height aspect. Bigger monsters → bigger canvas.
 *
 * Img API (see scripts/lib/spritegen.mjs):
 *   img.set(x,y,c) · rect(x,y,w,h,c) · ellipse(cx,cy,rx,ry,c) ·
 *   tri(ax,ay,bx,by,cx,cy,c) · line(x0,y0,x1,y1,c,thick) · get(x,y) ·
 *   speckle(rnd,c,density[,x0,y0,x1,y1]) · outline([r,g,b,255])
 *   Colours are [r,g,b,a] arrays; use hex('#rrggbb'), shade(c,f), mix(a,b,t).
 *
 * Aim for ULTRA HIGH-FIDELITY: layered shading (base + shadow + highlight),
 * a readable silhouette, glinting eyes, texture (fur speckle / scales / rime),
 * and clear anatomy. Study drawWolf/drawBeast in generate-dream-assets.mjs.
 */
import { Img, hex, shade, mix, mulberry32 } from '../lib/spritegen.mjs'

// One creature = a base-frame factory + idle/walk/back wrappers.
const draw = (walk, back) => (S) => {
  const W = 40 * S, H = 26 * S
  const img = new Img(W, H)
  const body = hex('#7a6a58'), bodyD = shade(body, 0.7), bodyL = shade(body, 1.25)
  const rnd = mulberry32(walk ? 12 : 11)

  img.ellipse(20 * S, 13 * S, 12 * S, 6 * S, body) // torso
  img.ellipse(20 * S, 9 * S, 11 * S, 2.4 * S, bodyL) // back highlight
  img.speckle(rnd, bodyD, 0.12, 9 * S, 8 * S, 31 * S, 17 * S) // fur texture
  if (!back) {
    img.ellipse(8 * S, 12 * S, 4.5 * S, 3.5 * S, body) // head (front-left)
    img.set(6 * S, 10 * S, [30, 20, 20, 255]) // eye
    if (S >= 2) img.set(6 * S, 10 * S, [230, 60, 40, 255])
  }
  const shift = walk ? 1 * S : 0 // legs swing on the walk frame
  img.rect(12 * S, 18 * S, 2 * S, 8 * S, bodyD) // front leg
  img.rect((16 + 1) * S - shift, 18 * S, 2 * S, 8 * S, body)
  img.rect((25 - 1) * S + shift, 18 * S, 2 * S, 8 * S, bodyD) // back leg
  img.rect(28 * S, 18 * S, 2 * S, 8 * S, body)
  img.outline([18, 14, 12, 255])
  return img
}

export const sprites = [
  { name: 'monster-template', draw: draw(false, false) },
  { name: 'monster-template-walk', draw: draw(true, false) }
  // add a back frame if the creature looks wrong mirrored:
  // { name: 'monster-template-back', draw: draw(false, true) }
]
