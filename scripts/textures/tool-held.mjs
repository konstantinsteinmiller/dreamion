/**
 * HELD TOOL SPRITES for the third-person avatar's hand — `tool-pickaxe` and
 * `tool-axe`. These are the mining/chopping counterparts of the monolith's
 * `weapon-sword` (generate-dream-assets.mjs:3551): the avatar's swing rig
 * (engine.ts `applyAvatarWeapon` / `setAvatarTool`) drops one of these into the
 * SAME blade slot while a vein is mined or a tree is chopped, so the hero swings
 * the correct tool instead of the sword.
 *
 * GEOMETRY CONTRACT (must match the sword's, or the tool sits wrong in-hand):
 * the rig blade plane is 0.34 × 0.92 (aspect ≈ 0.37) and the rig applies the
 * MELEE V-flip, which puts the IMAGE-TOP at the far/leading end of the swing and
 * the IMAGE-BOTTOM at the fist. So — exactly like `weapon-sword` (tip up, grip at
 * the image bottom) — these are authored HEAD-UP: the iron head at the TOP of the
 * canvas, the wooden haft running down to a wrapped grip at the BOTTOM. A 24 × 64
 * base (aspect 0.375) matches the plane and gives room for detail.
 *
 * Palette is lifted verbatim from the mining/lumber tools (`mining-fp.mjs`,
 * `lumber-icons.mjs`) so a held tool reads as the same object the player owns:
 * wood haft + steel head, leather grip. Silhouette carries the read — the pickaxe
 * is a two-sided bar CROSSING the haft (pick point + blunt adze), the axe is a
 * single wedge flaring to a wide arced bit. A head drawn along the haft axis reads
 * as a sword, which is the exact bug these replace.
 *
 * `wrap: false` cutouts, `authored4x` (the `if (S >= 4)` work-worn passes are the
 * whole point of the high LOD).
 */
import { Img, hex, shade, mulberry32 } from '../lib/spritegen.mjs'

// haft in the item wood, head in steel (shared with mining-fp / lumber-fp)
const wood = hex('#8a5a30'), woodD = hex('#5a3a1c'), woodL = hex('#a5713a')
const iron = hex('#8a94a4'), ironL = hex('#c8d0dc'), ironD = hex('#5a6474')
const grip = hex('#5a3a20'), gripL = hex('#7a5230') // leather grip wrap

/** `Img.get` does NOT round its args — a fractional index yields undefined and
 *  every alpha guard silently fails closed. Always read back through this. */
const at = (img, x, y) => img.get(Math.round(x), Math.round(y))

/**
 * Stamp a thick round-capped line by walking discs along it — the exact helper
 * `mining-fp.mjs` / `lumber-fp.mjs` use, kept identical so the held tools share a
 * silhouette language with their first-person arms. Coords are in 24×64 base
 * space, scaled by S at draw time.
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

/** The wooden haft + wrapped grip shared by both tools: eye near the top, grip at
 *  the bottom (the fist end after the rig's V-flip). */
const drawHaft = (img, S, stamp, eyeY) => {
  stamp(12, eyeY, 12, 61, 1.7, woodD)        // core shadow
  stamp(12, eyeY, 11.7, 61, 1.05, wood)
  stamp(11.2, eyeY + 1, 11.2, 60, 0.4, woodL) // lit edge down the left
  // leather grip wrap at the hand end
  for (let yy = Math.round(48 * S); yy <= Math.round(60 * S); yy++) {
    const x = Math.round(11.6 * S)
    for (let k = -1; k <= 1; k++) img.set(x + k, yy, grip)
    if (yy % Math.max(1, Math.round(2 * S)) === 0) img.set(x + 1, yy, gripL)
  }
}

// ─── PICKAXE — a two-sided head CROSSING the haft: sharp pick point up-right,
//     blunt adze up-left. The crossing bar is the silhouette cue that says
//     "pickaxe" rather than "sword". ────────────────────────────────────────────
const drawPickaxe = (S) => {
  const img = new Img(24 * S, 64 * S)
  const rnd = mulberry32(8821)
  const stamp = stamper(img, S)
  const E = [12, 13] // the eye, where the haft passes through the head

  drawHaft(img, S, stamp, E[1])

  // pick POINT — right arm, tapering to a sharp tip up toward the top-right corner
  stamp(E[0], E[1], 18, 9, 1.9, ironD)
  stamp(18, 9, 21.5, 6.5, 1.0, ironD)
  stamp(E[0], E[1], 18, 9, 1.2, iron)
  stamp(18, 9, 21, 7, 0.5, iron)
  stamp(13, 11.5, 19, 8, 0.5, ironL) // glint along the head's upper face
  // ADZE — left arm, blunt and wider than the point
  stamp(E[0], E[1], 7, 9, 2.0, ironD)
  stamp(7, 9, 4, 8, 2.1, ironD)
  stamp(E[0], E[1], 7, 9, 1.2, iron)
  stamp(7, 9, 4.5, 8, 1.3, iron)
  // eye collar where the haft passes the head
  stamp(11.5, 12.5, 12.5, 14, 1.0, woodD)

  if (S >= 2) {
    stamp(4, 8, 4.6, 9.2, 0.5, ironL)     // adze bevel — a real edge, not a smudge
    stamp(20.6, 7, 21.5, 6.5, 0.4, ironL) // pick-tip glint
  }
  if (S >= 4) {
    // authored 4x only: a work-worn head — nicks in the steel, forge dimples
    for (const [x, y] of [[15, 10.5], [9, 10], [17, 8.6]]) stamp(x, y, x + 0.5, y + 0.5, 0.3, ironD)
    for (let i = 0; i < 34 * S; i++) {
      const x = Math.floor(rnd() * 24 * S), y = Math.floor(rnd() * 64 * S)
      const u = at(img, x, y)
      if (u[3] === 0) continue
      img.set(x, y, shade(u, rnd() < 0.5 ? 0.9 : 1.1))
    }
    stamp(11.6, 40, 11.9, 43, 0.3, woodL) // grip wear where the hand sits
  }

  img.outline([16, 12, 10, 255])
  return img
}

// ─── LUMBER AXE — a single wedge fanning off the haft's right flank, narrow at
//     the eye and flaring to a wide arced cutting edge; a stubby poll on the
//     other side. The flare is what makes it an axe (an even-depth head reads as
//     a mallet, a haft-collinear one as a sword). ──────────────────────────────
const drawAxe = (S) => {
  const img = new Img(24 * S, 64 * S)
  const rnd = mulberry32(8822)
  const stamp = stamper(img, S)
  const E = [12, 14]  // the eye
  const D = [0, -1]   // haft axis (points UP toward the head at the image top)
  const P = [1, 0]    // the bit fans out to the right

  drawHaft(img, S, stamp, E[1])

  // the head fan: widen wBase → wTip across the haft axis as it reaches out
  const L = 9 // how far the bit reaches from the eye
  const fan = (reach, wBase, wTip, r, c) => {
    for (let s = 0; s <= reach; s += 0.4) {
      const t = s / reach
      const cx = E[0] + P[0] * s, cy = E[1] + P[1] * s
      const w = wBase + (wTip - wBase) * t
      stamp(cx - D[0] * w, cy - D[1] * w, cx + D[0] * w, cy + D[1] * w, r, c)
    }
  }
  fan(L, 2.2, 6.4, 1.2, ironD)      // whole head, solid — the outline can't punch the join
  fan(L - 1.7, 1.6, 4.9, 1.0, iron) // lit inset, leaving a dark rim all round
  // cutting edge: a bright, slightly convex arc across the bit's outer end
  const tip = [E[0] + P[0] * L, E[1] + P[1] * L]
  const bulge = [tip[0] + P[0] * 0.7, tip[1] + P[1] * 0.7]
  stamp(tip[0] - D[0] * 6, tip[1] - D[1] * 6, bulge[0], bulge[1], 0.7, ironL)
  stamp(bulge[0], bulge[1], tip[0] + D[0] * 6, tip[1] + D[1] * 6, 0.7, ironL)
  // the poll: a stubby blunt hammer-back on the far side of the haft
  stamp(E[0], E[1], E[0] - P[0] * 3.4, E[1] - P[1] * 3.4, 2.0, ironD)
  stamp(E[0], E[1], E[0] - P[0] * 2.6, E[1] - P[1] * 2.6, 1.1, iron)
  // eye collar where the haft passes the head
  stamp(11.5, 13, 12.5, 15, 1.0, woodD)

  if (S >= 2) {
    // the grind line: a bevel tracking just inside the edge
    const b = [tip[0] - P[0] * 1.6, tip[1] - P[1] * 1.6]
    stamp(b[0] - D[0] * 4.5, b[1] - D[1] * 4.5, b[0] + D[0] * 4.5, b[1] + D[1] * 4.5, 0.5, ironL)
  }
  if (S >= 4) {
    // authored 4x only: a work-worn bit — nicks in the edge, cheek scuffs
    const nick = (u) => { const c = [tip[0] + D[0] * u, tip[1] + D[1] * u]; stamp(c[0], c[1], c[0] + 0.5, c[1] + 0.5, 0.3, ironD) }
    nick(3); nick(-3.5)
    stamp(E[0] + P[0] * 4, E[1] + P[1] * 4, E[0] + P[0] * 6, E[1] + P[1] * 6, 0.3, ironD)
    for (let i = 0; i < 34 * S; i++) {
      const x = Math.floor(rnd() * 24 * S), y = Math.floor(rnd() * 64 * S)
      const u = at(img, x, y)
      if (u[3] === 0) continue
      img.set(x, y, shade(u, rnd() < 0.5 ? 0.9 : 1.1))
    }
    stamp(11.6, 40, 11.9, 43, 0.3, woodL) // grip wear where the hand sits
  }

  img.outline([16, 12, 10, 255])
  return img
}

export const textures = [
  { name: 'tool-pickaxe', wrap: false, authored4x: true, draw: drawPickaxe },
  { name: 'tool-axe', wrap: false, authored4x: true, draw: drawAxe }
]
