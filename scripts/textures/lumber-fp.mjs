/**
 * FIRST-PERSON LUMBER-AXE ARM — `fp-arm-lumberaxe`, the third member of the
 * `fp-arm-sword` (generate-dream-assets.mjs:3601) / `fp-arm-pickaxe`
 * (mining-fp.mjs) family.
 *
 * WorldScene swaps `fp-arm-sword` → `fp-arm-lumberaxe` in the SAME `.dg-fpweapon`
 * slot while a tree is being chopped, so this MUST match its siblings exactly or
 * the hand jumps on the swap: 48*S canvas, cutout (`wrap: false`), the forearm
 * entering from the bottom-right, the fist at roughly (31,34), the same dark
 * `outline()` contour, and the same haft axis as the pickaxe.
 *
 * The pickaxe and this axe hold their haft along the identical line on purpose —
 * they are the same grip. The HEAD is the entire difference, and it is drawn to
 * be unmistakable at a glance: where the pickaxe's head is a narrow bar crossing
 * the haft with a spike at each end, this one is a single solid wedge on ONE side
 * of the haft, flaring to a wide arced cutting edge. Silhouette, not palette,
 * carries the read.
 */
import { Img, hex } from '../lib/spritegen.mjs'

// sleeve + skin lifted from drawFpArmSword so all three arms are the same arm
const sleeve = hex('#8a2f2f'), sleeveD = hex('#5f2020'), sleeveL = hex('#a84545')
const skin = hex('#c88f6a'), skinD = hex('#9c6a4c')
// tool: haft in the item wood, head in steel (lumber-icons.mjs shares these)
const wood = hex('#8a5a30'), woodD = hex('#5a3a1c'), woodL = hex('#a5713a')
const iron = hex('#8a94a4'), ironL = hex('#c8d0dc'), ironD = hex('#5a6474')

/**
 * Stamp a thick line by walking discs along it — the exact helper
 * `drawFpArmSword` / `drawFpArmPickaxe` use, kept identical so all three arms
 * share a silhouette language. Coordinates are in 48-space, scaled by S.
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

const drawFpArmLumberAxe = (S) => {
  const img = new Img(48 * S, 48 * S)
  const stamp = stamper(img, S)

  // ── the arm: identical geometry to drawFpArmSword / drawFpArmPickaxe ──
  stamp(48, 49, 31, 35, 6, sleeveD) // forearm sleeve (shadow)
  stamp(47, 48, 31, 34, 4.6, sleeve)
  stamp(46, 46, 32, 34, 1.8, sleeveL) // sleeve highlight
  stamp(33, 37, 30, 33, 3.2, sleeveL) // cuff
  stamp(33, 36, 29, 32, 3.1, skinD) // fist
  stamp(32, 35, 29, 32, 2.1, skin)

  // ── the haft: the pickaxe's line exactly — fist up-left to the eye at (16,17).
  //    direction ≈ (-0.64,-0.76); the head below is expressed against it.
  stamp(37, 43, 16, 17, 2.2, woodD) // haft core (shadow pass)
  stamp(36, 42, 16, 17, 1.4, wood)
  stamp(35, 41, 17, 18, 0.6, woodL) // lit edge along the haft
  stamp(38, 44, 36, 42, 1.9, woodD) // butt end below the fist

  // ── the head: a FAN hung off the haft's lower-left flank — the side that
  //    faces the tree being chopped (the arm sits bottom-right, the target at
  //    the crosshair up-left, so the cutting edge must face DOWN-left; hung on
  //    the other flank the axe read as swinging with its poll).
  //    Everything is expressed against the haft so the head can never drift off
  //    it: E is the eye, D the haft's own direction, P the perpendicular the bit
  //    swings out along. The fan is narrow where it grips the haft and flares to
  //    a long cutting edge — that taper is the axe. (Drawn as a couple of
  //    free-standing strokes first, it came out reading as a mattock.)
  const E = [16, 17] // the eye, where the haft passes through the head
  const D = [-0.628, -0.778] // haft direction, fist → eye
  const P = [-0.778, 0.628] // perpendicular: the target-facing side the bit hangs on
  const L = 10 // how far the bit reaches out from the eye
  /** Fill a fan out to `reach`, widening `wBase` → `wTip` across the haft axis. */
  const fan = (reach, wBase, wTip, r, c) => {
    for (let s = 0; s <= reach; s += 0.4) {
      const t = s / reach
      const cx = E[0] + P[0] * s, cy = E[1] + P[1] * s
      const w = wBase + (wTip - wBase) * t
      stamp(cx - D[0] * w, cy - D[1] * w, cx + D[0] * w, cy + D[1] * w, r, c)
    }
  }
  fan(L, 1.6, 5.5, 1.2, ironD) // the whole head, solid — the outline can't punch the join
  fan(L - 1.7, 1.1, 4.2, 1.0, iron) // lit inset, leaving a dark rim all round
  // the cutting edge: a bright, slightly convex arc across the bit's outer end
  const tip = [E[0] + P[0] * L, E[1] + P[1] * L]
  const bulge = [tip[0] + P[0] * 0.7, tip[1] + P[1] * 0.7]
  stamp(tip[0] - D[0] * 5.2, tip[1] - D[1] * 5.2, bulge[0], bulge[1], 0.7, ironL)
  stamp(bulge[0], bulge[1], tip[0] + D[0] * 5.2, tip[1] + D[1] * 5.2, 0.7, ironL)
  // the poll: a stubby blunt hammer-back on the far side of the haft
  stamp(E[0], E[1], E[0] - P[0] * 3.4, E[1] - P[1] * 3.4, 1.9, ironD)
  stamp(E[0], E[1], E[0] - P[0] * 2.6, E[1] - P[1] * 2.6, 1.1, iron)
  if (S >= 2) {
    // the grind line: a bevel tracking just inside the edge
    const b = [tip[0] - P[0] * 1.6, tip[1] - P[1] * 1.6]
    stamp(b[0] - D[0] * 4.0, b[1] - D[1] * 4.0, b[0] + D[0] * 4.0, b[1] + D[1] * 4.0, 0.5, ironL)
    stamp(16, 17, 17, 18, 0.9, woodD) // eye collar where the haft passes the head
  }
  if (S >= 4) {
    // authored 4x only: a work-worn head — nicks in the edge, scuffs in the cheek
    const nick = (u) => {
      const c = [tip[0] + D[0] * u, tip[1] + D[1] * u]
      stamp(c[0], c[1], c[0] + 0.6, c[1] + 0.6, 0.3, ironD)
    }
    nick(2.4)
    nick(-3.1)
    stamp(E[0] + P[0] * 4, E[1] + P[1] * 4, E[0] + P[0] * 6, E[1] + P[1] * 6, 0.3, ironD) // cheek scuffing
    stamp(31, 36, 33, 38, 0.3, woodL) // grip wear where the hand sits
  }

  img.outline([16, 12, 10, 255])
  return img
}

export const textures = [
  { name: 'fp-arm-lumberaxe', wrap: false, authored4x: true, draw: drawFpArmLumberAxe }
]
