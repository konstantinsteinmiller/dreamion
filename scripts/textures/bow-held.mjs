/**
 * HELD BOW draw-cycle spritesheet — `bow-draw0` … `bow-draw3`.
 *
 * The ranged counterpart of the melee `weapon-sword` (generate-dream-assets.mjs)
 * and the held tools (`tool-held.mjs`). Where a sword is ONE sprite swung on a
 * shoulder rig, a bow shot reads through the STRING being pulled — so this is a
 * 4-frame draw ladder that both the hero avatar (engine.ts) and the AI sprites
 * (agentSprites.ts) step through as `bowAnim` advances the shot, then snaps back
 * to frame 0 on release. Between the frames, the rigs add a procedural bow-arm
 * raise + a release recoil, so the pull reads as fluid rather than a flip-book.
 *
 * ── ORIENTATION CONTRACT (fire-RIGHT) ──────────────────────────────────────
 * Authored with the shot pointing toward image-RIGHT: the archer stands off the
 * LEFT edge, the riser (grip) is left-of-centre, the limbs arc to the right
 * (a ")" bow), the string is the chord on the archer's side, and the arrow lies
 * horizontally pointing RIGHT. The consumers ROLL the whole sprite in the
 * billboard plane so "right" aligns with the character's aim on screen (aiming
 * away from a trailing camera → arrow rolls to point up-into-the-scene), so the
 * sprite must NOT bake in any lean of its own — arrow dead-level, limbs vertical.
 *
 * ── THE DRAW (frame → string pull) ──────────────────────────────────────────
 * frame 0 = nocked at rest (string forward, arrow pushed out);
 * frame 3 = full draw (string + arrow nock pulled back to the archer, limbs
 * flexed). `nockX` walks left as the draw deepens; the arrow slides with it.
 *
 * `wrap:false` cutouts, `authored4x` (the S>=4 grain/nock/binding passes are the
 * point of the high LOD). Base canvas 48×48 — room for the arrow at full reach
 * (rest) without touching the border, and for the pulled string at full draw.
 */
import { Img, hex, shade, mulberry32 } from '../lib/spritegen.mjs'

// bow stave in horn-backed yew; string pale linen; arrow ash shaft, steel head,
// grey-goose fletch — the same material language as item-bow-short / the arrows.
const wood = hex('#8a5a30'), woodD = hex('#5a3a1c'), woodL = hex('#a5713a')
const horn = hex('#c8b88a'), hornD = hex('#8a7a50') // limb-tip nocks + backing
const strg = hex('#d8cdb0'), strgD = hex('#a89c80') // bowstring
const shaft = hex('#b58a52'), shaftD = hex('#7a5630') // arrow shaft (ash)
const head = hex('#c8d0dc'), headD = hex('#7a8494') // steel point
const fletch = hex('#d0d4dc'), fletchD = hex('#9098a4') // goose fletching
const grip = hex('#4a3016') // leather grip wrap

/** `Img.get` does NOT round — a fractional index fails alpha guards closed. */
const at = (img, x, y) => img.get(Math.round(x), Math.round(y))

/** A thick round-capped segment (limbs, string, shaft) walked as discs, in the
 *  48×48 base space, S-scaled at draw time — same idiom as tool-held's stamper. */
const stamper = (img, S) => (x0, y0, x1, y1, r, c) => {
  const dx = x1 - x0, dy = y1 - y0
  const n = Math.max(1, Math.round(Math.max(Math.abs(dx), Math.abs(dy)) * 2))
  for (let i = 0; i <= n; i++) {
    const t = i / n, cx = x0 + dx * t, cy = y0 + dy * t
    const d = Math.max(1, Math.round(2 * r * S))
    img.rect(Math.round((cx - r) * S), Math.round((cy - r) * S), d, d, c)
  }
}

// bow geometry (base space, fire-RIGHT). The stave is ONE ")" arc: the two
// limb tips sit on the LEFT (archer side) at x=GX where the string anchors; the
// riser (grip, bow hand) is the arc's rightmost bulge toward the target.
const GX = 16 // limb-tip / string-anchor x (archer side)
const TOP = [GX, 7], BOT = [GX, 41]
const BULGE = 14 // riser bulges this far right of the tips (grip at x≈GX+BULGE)
const ARROW_LEN = 26 // long enough that at full draw the head sits at the riser

/**
 * Draw the held bow at draw amount `d` (0 rest → 1 full draw). Higher `d`:
 *  • pulls the string nock LEFT toward the archer (a deep "<"),
 *  • slides the nocked arrow back with it,
 *  • flexes the limbs back a touch (the stave loads up under tension).
 */
const drawBow = (d) => (s) => {
  // curried so `textures` can bind the draw amount `d`; `s` is the LOD scale
  const img = new Img(48 * s, 48 * s)
  const rnd = mulberry32(9310 + Math.round(d * 100))
  const stamp = stamper(img, s)

  const bulge = BULGE * (1 - d * 0.12) // limbs straighten slightly as they load
  const riserX = GX + bulge
  const nockX = GX - 1 - d * 11 // string nock walks left as it is drawn
  const nock = [nockX, 24]

  // ── the STAVE: a single ")" arc. Each limb runs from the riser bulge (t=0,
  //    x=riserX, y=24) out to its tip (t=1, x=GX, y=7/41); the bulge tapers with
  //    cos so the widest point is the riser and the two limbs read as ONE curve. ──
  const limb = (tip, dir) => {
    const steps = 14
    for (let i = 0; i <= steps; i++) {
      const t = i / steps
      const x = GX + bulge * Math.cos((t * Math.PI) / 2)
      const y = 24 + dir * (24 - tip[1]) * t
      const r = 1.9 - t * 1.0 // thick at the riser, thin at the horn nock
      stamp(x, y, x, y, r + 0.4, woodD)
      stamp(x, y, x, y, r, wood)
      stamp(x + 0.5, y, x + 0.5, y, r * 0.4, woodL) // lit back edge (target side)
    }
    stamp(tip[0], tip[1], tip[0], tip[1], 1.0, hornD) // horn nock cap
    stamp(tip[0], tip[1], tip[0], tip[1], 0.5, horn)
  }
  limb(TOP, -1)
  limb(BOT, 1)

  // riser grip wrap at the bulge (the bow hand)
  for (let yy = 20; yy <= 28; yy++) stamp(riserX, yy, riserX, yy, 1.2, grip)

  const topTip = TOP, botTip = BOT
  // ── the STRING: chord tip→nock→tip. At rest a near-straight vertical line;
  //    drawn, a deep "<" pointing at the archer. ──
  stamp(topTip[0], topTip[1], nock[0], nock[1], 0.28, strgD)
  stamp(nock[0], nock[1], botTip[0], botTip[1], 0.28, strgD)
  stamp(topTip[0], topTip[1], nock[0], nock[1], 0.16, strg)
  stamp(nock[0], nock[1], botTip[0], botTip[1], 0.16, strg)

  // ── the ARROW: nocked at the string, pointing RIGHT. Slides left with the pull. ──
  const tailX = nockX
  const tipX = nockX + ARROW_LEN
  stamp(tailX, 24, tipX - 3, 24, 0.55, shaftD) // shaft shadow
  stamp(tailX, 24, tipX - 3, 24, 0.32, shaft) // shaft
  // steel head (a little triangle at the tip)
  img.tri((tipX - 3) * s, (24 - 1.6) * s, (tipX + 1) * s, 24 * s, (tipX - 3) * s, (24 + 1.6) * s, headD)
  img.tri((tipX - 3) * s, (24 - 1.1) * s, tipX * s, 24 * s, (tipX - 3) * s, (24 + 1.1) * s, head)
  // fletching at the tail (two vanes)
  img.tri(tailX * s, 24 * s, (tailX + 3.2) * s, (24 - 2.1) * s, (tailX + 3.2) * s, (24 - 0.2) * s, fletchD)
  img.tri(tailX * s, 24 * s, (tailX + 3.2) * s, (24 + 2.1) * s, (tailX + 3.2) * s, (24 + 0.2) * s, fletchD)
  if (s >= 2) {
    img.tri((tailX + 0.4) * s, 24 * s, (tailX + 3) * s, (24 - 1.7) * s, (tailX + 3) * s, (24 - 0.4) * s, fletch)
    img.tri((tailX + 0.4) * s, 24 * s, (tailX + 3) * s, (24 + 1.7) * s, (tailX + 3) * s, (24 + 0.4) * s, fletch)
    stamp(tipX - 3, 24, tipX, 24, 0.18, shade(head, 1.2)) // head glint
    stamp(riserX, 15, riserX, 33, 0.3, woodL) // riser sheen down the back
  }
  if (s >= 4) {
    // authored 4x only: stave grain, string serving at the nock, worn binding
    const grain = (y0, y1) => { for (let y = y0; y <= y1; y += 2) img.set(Math.round(riserX * s), Math.round(y * s), shade(woodD, 0.85)) }
    grain(11, 21); grain(27, 37)
    stamp(nock[0], nock[1] - 1.2, nock[0], nock[1] + 1.2, 0.22, strgD) // centre serving
    for (let i = 0; i < 40 * s; i++) {
      const x = Math.floor(rnd() * 48 * s), y = Math.floor(rnd() * 48 * s)
      const u = at(img, x, y)
      if (u[3] === 0) continue
      img.set(x, y, shade(u, rnd() < 0.5 ? 0.9 : 1.1))
    }
  }

  img.outline([16, 12, 10, 255])
  return img
}

// four draw stages → the string-pull ladder the rigs step through (0 rest → 3 full)
export const textures = [0, 1, 2, 3].map((f) => ({
  name: `bow-draw${f}`,
  wrap: false,
  authored4x: true,
  draw: drawBow(f / 3)
}))
