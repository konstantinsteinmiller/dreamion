/**
 * FIRST-PERSON PICKAXE ARM — `fp-arm-pickaxe`, the mining twin of the monolith's
 * `fp-arm-sword` (generate-dream-assets.mjs:3601).
 *
 * The scene swaps `fp-arm-sword` → `fp-arm-pickaxe` in the SAME `.dg-fpweapon`
 * slot while a vein is being worked, so this MUST match its sibling exactly or
 * the hand jumps on the swap: 48*S canvas, cutout (`wrap: false`), the forearm
 * entering from the bottom-right and the tool head reaching to the upper-left,
 * the fist at roughly (31,34), and the same dark `outline()` contour.
 *
 * The sword's palette is reused verbatim for the sleeve/skin so it reads as the
 * same arm; only the held tool changes — a wooden haft and a two-sided iron head
 * (pick point one way, flat adze the other), which is what makes it legible as a
 * pickaxe rather than a sword at a glance.
 */
import { Img, hex } from '../lib/spritegen.mjs'

// sleeve + skin lifted from drawFpArmSword so the two arms are the same arm
const sleeve = hex('#8a2f2f'), sleeveD = hex('#5f2020'), sleeveL = hex('#a84545')
const skin = hex('#c88f6a'), skinD = hex('#9c6a4c')
// tool: haft in the item-pickaxe wood, head in its steel (mining-icons.mjs)
const wood = hex('#8a5a30'), woodD = hex('#5a3a1c'), woodL = hex('#a5713a')
const iron = hex('#8a94a4'), ironL = hex('#c8d0dc'), ironD = hex('#5a6474')

/**
 * Stamp a thick line by walking discs along it — the exact helper
 * `drawFpArmSword` uses, kept identical so both arms share a silhouette
 * language. Coordinates are in 48-space and scaled by S at draw time.
 */
const stamper = (img, S) => (x0, y0, x1, y1, r, c) => {
  const dx = x1 - x0, dy = y1 - y0
  const n = Math.max(1, Math.round(Math.max(Math.abs(dx), Math.abs(dy))))
  for (let i = 0; i <= n; i++) {
    const t = i / n, cx = x0 + dx * t, cy = y0 + dy * t
    img.rect(
      Math.round((cx - r) * S), Math.round((cy - r) * S),
      Math.max(1, Math.round(2 * r * S)), Math.max(1, Math.round(2 * r * S)), c
    )
  }
}

const drawFpArmPickaxe = (S) => {
  const img = new Img(48 * S, 48 * S)
  const stamp = stamper(img, S)

  // ── the arm: identical geometry to drawFpArmSword ──
  stamp(48, 49, 31, 35, 6, sleeveD) // forearm sleeve (shadow)
  stamp(47, 48, 31, 34, 4.6, sleeve)
  stamp(46, 46, 32, 34, 1.8, sleeveL) // sleeve highlight
  stamp(33, 37, 30, 33, 3.2, sleeveL) // cuff
  stamp(33, 36, 29, 32, 3.1, skinD) // fist
  stamp(32, 35, 29, 32, 2.1, skin)

  // ── the haft: from below the fist up-left to the head's eye at (16,17) ──
  //    direction ≈ (-0.64,-0.76); everything below is expressed against that.
  stamp(37, 43, 16, 17, 2.2, woodD) // haft core (shadow pass)
  stamp(36, 42, 16, 17, 1.4, wood)
  stamp(35, 41, 17, 18, 0.6, woodL) // lit edge along the haft
  stamp(38, 44, 36, 42, 1.9, woodD) // butt end below the fist

  // ── the head: a bar ACROSS the haft, i.e. PERPENDICULAR to it ──
  //    A head drawn along the haft axis just reads as a sword blade — the
  //    crossing bar is the entire silhouette cue that says "pickaxe". The
  //    perpendicular of (-0.64,-0.76) is (0.76,-0.64), so from the eye at
  //    (16,17) the two arms land at ≈(24,10) and ≈(8,24).
  stamp(8, 24, 24, 10, 2.3, ironD) // solid dark pass — the outline can't punch the join
  stamp(9, 23, 23, 11, 1.5, iron)
  stamp(10, 22, 21, 12, 0.6, ironL) // glint along the head's upper face
  // the pick point: tapers past the bar's end, up and to the right
  stamp(24, 10, 28, 7, 1.2, ironD)
  stamp(24, 10, 27, 8, 0.6, iron)
  // the adze: a blunt flat blade on the opposite arm, wider than the point
  stamp(8, 24, 5, 27, 2.0, ironD)
  stamp(8, 24, 6, 26, 1.2, iron)
  if (S >= 2) {
    stamp(5, 27, 6, 26, 0.5, ironL) // adze bevel — a real edge, not a smudge
    stamp(16, 17, 17, 18, 0.9, woodD) // eye collar where the haft passes the head
  }
  if (S >= 4) {
    // authored 4x only: a scuffed, work-worn head rather than a clean casting
    stamp(12, 20, 14, 18, 0.3, ironD)
    stamp(19, 14, 21, 12, 0.3, ironD)
    stamp(31, 36, 33, 38, 0.3, woodL) // grip wear where the hand sits
  }

  img.outline([16, 12, 10, 255])
  return img
}

export const textures = [
  { name: 'fp-arm-pickaxe', wrap: false, authored4x: true, draw: drawFpArmPickaxe }
]
