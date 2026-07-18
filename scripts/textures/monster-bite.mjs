/**
 * MONSTER-BITE — the attack VFX that flashes at a creature's HEAD when a
 * weapon-less beast (wolf / beast) commits a bite. Rendered as a small cutout
 * plane pinned in front of the monster's face; the renderer (`agentSprites.ts`)
 * CLENCHES it (quick scale-up then a hard snap-down) with a bright opacity
 * flash, so the still art only has to read — unmistakably — as an animal maw
 * snapping shut.
 *
 * A head-on predator MAW: an upper jaw arc of fangs pointing DOWN-inward and a
 * lower jaw arc pointing UP-inward (side commissures left open, like real jaws),
 * their tips nearly meeting over a dark CRIMSON gullet, with a hot impact spark
 * at the throat and a faint warm bloom ring so it POPS against dark monster
 * bodies. Bright ivory fangs vs crimson throat = maximum contrast on a dark
 * beast. 64 × S square, `wrap:false` cutout, `authored4x`.
 *
 * Fidelity contract: structural sizes (rim radii, fang length/base) scale with
 * S; fine catch-lights / serrations / bloom flecks stay texel-sized behind
 * `if (S >= 2)` / `if (S >= 4)`. All `img.get` reads go through a rounding
 * wrapper (the fractional-index → undefined trap).
 */
import { Img, hex, mulberry32 } from '../lib/spritegen.mjs'

// ── palette ──────────────────────────────────────────────────────────────
// ivory fang: lit crown → base → shadowed flank → deep root
const fangHot = hex('#fffdf3')
const fangLit = hex('#f4ecd6')
const fang = hex('#e2d3ad')
const fangSh = hex('#b39a68')
const fangDeep = hex('#7f6a40')
// crimson gullet: bright inner-mouth ring → body → near-black throat
const gumRed = hex('#c62b2a')
const mawRed = hex('#8a1418')
const mawDeep = hex('#490a0d')
const throat = hex('#26060a')
const tongue = hex('#c24a54')
const tongueSh = hex('#8f2f3c')
// bloom / spark
const spark = hex('#fff7e0')
const glow = hex('#ff9a52')
const CONTOUR = [20, 8, 8, 255]

const mix3 = (a, b, t) => [
  Math.round(a[0] + (b[0] - a[0]) * t),
  Math.round(a[1] + (b[1] - a[1]) * t),
  Math.round(a[2] + (b[2] - a[2]) * t),
  255
]

const drawBite = (S) => {
  const W = 64 * S, H = 64 * S
  const img = new Img(W, H)
  const rnd = mulberry32(70413)
  const cx = 32 * S, cy = 32 * S
  const at = (x, y) => img.get(Math.round(x), Math.round(y)) // rounding read-back

  // rim the fang bases sit on, and the throat behind them
  const RX = 25 * S, RY = 23 * S
  const gRx = 15.5 * S, gRy = 14.5 * S

  // ── the CRIMSON gullet (drawn first; fangs overlap it) ───────────────────
  for (let y = Math.floor(cy - gRy); y <= cy + gRy; y++) {
    for (let x = Math.floor(cx - gRx); x <= cx + gRx; x++) {
      const nx = (x - cx) / gRx, ny = (y - cy) / gRy
      const d = Math.sqrt(nx * nx + ny * ny)
      if (d > 1) continue
      // bright inflamed gum at the rim → dark throat sinking to near-black centre
      let c
      if (d > 0.82) c = mix3(mawRed, gumRed, (d - 0.82) / 0.18)
      else if (d > 0.42) c = mix3(mawDeep, mawRed, (d - 0.42) / 0.4)
      else c = mix3(throat, mawDeep, d / 0.42)
      img.set(x, y, c)
    }
  }
  // a short forked TONGUE lolling from the lower throat
  for (let y = cy + 2 * S; y <= cy + 11 * S; y++) {
    const t = (y - (cy + 2 * S)) / (9 * S)
    const hw = (3.4 - 2.2 * t) * S
    for (let x = Math.round(cx - hw); x <= cx + hw; x++) {
      if (t > 0.62 && Math.abs(x - cx) < 0.9 * S) continue // fork the tip
      const nx = (x - cx) / (hw || 1)
      img.set(x, y, nx < -0.1 ? tongue : tongueSh)
    }
  }

  // ── the FANGS: an upper arc (down-inward) + a lower arc (up-inward) ───────
  // side commissures (a≈0°,180°) left open so it reads as hinged jaws, not a
  // radial sunburst. `a` in degrees, y-UP convention (a=90° top, 270° bottom).
  const drawFang = (baseX, baseY, tipX, tipY, halfBase, big) => {
    // radial (base→tip) and its tangent
    let dx = tipX - baseX, dy = tipY - baseY
    const len = Math.hypot(dx, dy) || 1
    dx /= len; dy /= len
    const tx = -dy, ty = dx
    const cAx = baseX + tx * halfBase, cAy = baseY + ty * halfBase
    const cBx = baseX - tx * halfBase, cBy = baseY - ty * halfBase
    img.tri(cAx, cAy, cBx, cBy, tipX, tipY, fang)
    // lit crown near the base, shadowed toward the tip → rounded enamel
    img.tri(cAx, cAy, cBx, cBy, baseX + dx * len * 0.34, baseY + dy * len * 0.34, fangLit)
    img.line(baseX, baseY, tipX, tipY, fangSh, big ? 2 : 1) // shadow spine to the tip
    // a bright leading rim down one edge → the fang catches light against the dark body
    img.line(cAx, cAy, tipX, tipY, fangHot, 1)
    if (S >= 2) {
      img.line(cBx, cBy, tipX, tipY, fangDeep, 1) // deepen the trailing edge
      img.set(tipX, tipY, fangHot) // hot point at the very tip
      img.set(baseX, baseY, fangLit) // crown catch-light
    }
  }

  const fangAt = (a, reach, halfBase, big) => {
    const rad = (a * Math.PI) / 180
    const bx = cx + Math.cos(rad) * RX, by = cy - Math.sin(rad) * RY
    // tip travels toward the mouth centre; `reach` = how far in (clenched)
    const tx = cx + (bx - cx) * (1 - reach), ty = cy + (by - cy) * (1 - reach)
    drawFang(bx, by, tx, ty, halfBase, big)
  }

  // upper jaw fangs across the top arc, centre fangs longest (vertical bite);
  // the lower jaw is STAGGERED half a step so its tips interlock BETWEEN the
  // upper tips — the signature clenched-bite bite pattern.
  const upper = [55, 71, 88, 105, 122, 139]
  const lower = [213, 230, 247, 264, 281, 297]
  for (const arc of [upper, lower]) {
    for (const a of arc) {
      const vert = Math.abs(Math.sin((a * Math.PI) / 180)) // 1 at top/bottom, 0 at sides
      const reach = 0.48 + 0.24 * vert // clench: ~0.72 at top/bottom, 0.48 at corners
      const halfBase = (3.7 + 1.5 * vert) * S // chunky tooth bases (nearly touching)
      fangAt(a, reach, halfBase, vert > 0.7)
    }
  }

  // ── impact SPARK at the throat — the contact flash ───────────────────────
  const star = (r, c, thick) => {
    img.line(cx - r, cy, cx + r, cy, c, thick)
    img.line(cx, cy - r, cx, cy + r, c, thick)
    if (S >= 2) { img.line(cx - r * 0.6, cy - r * 0.6, cx + r * 0.6, cy + r * 0.6, c, 1); img.line(cx - r * 0.6, cy + r * 0.6, cx + r * 0.6, cy - r * 0.6, c, 1) }
  }
  star(6.5 * S, mix3(glow, spark, 0.45), Math.max(1, Math.round(1.2 * S)))
  star(3.6 * S, spark, Math.max(1, Math.round(1.6 * S)))
  img.ellipse(cx, cy, 2.4 * S, 2.4 * S, spark) // hot core
  if (S >= 4) {
    // extra glints on the biggest fang tips + a couple of throat sparks
    for (const a of [88, 90, 272, 255]) {
      const rad = (a * Math.PI) / 180
      const vert = Math.abs(Math.sin(rad))
      const reach = 0.5 + 0.24 * vert
      const bx = cx + Math.cos(rad) * RX, by = cy - Math.sin(rad) * RY
      img.set(cx + (bx - cx) * (1 - reach), cy + (by - cy) * (1 - reach), fangHot)
    }
    for (let i = 0; i < 10; i++) {
      const rr = rnd() * 6 * S, th = rnd() * Math.PI * 2
      img.set(cx + Math.cos(th) * rr, cy + Math.sin(th) * rr, mix3(spark, glow, rnd()))
    }
  }

  // dark cutout contour around the solid maw (teeth + throat) only
  img.outline(CONTOUR)

  // ── faint warm BLOOM ring, added AFTER the outline so it isn't contoured;
  //    only painted onto still-transparent texels so it never muddies a fang.
  //    Low alpha (the mesh material lowers alphaTest so this survives). ───────
  const bloomR = 30.5 * S, bloomInner = 25.5 * S
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (at(x, y)[3] > 0) continue
    const d = Math.hypot((x - cx) / bloomR, (y - cy) / (bloomR * 0.96))
    if (d > 1) continue
    const inner = Math.hypot((x - cx) / bloomInner, (y - cy) / (bloomInner * 0.96))
    if (inner < 0.62) continue
    // brightest just outside the fang bases, fading out to the rim
    const t = 1 - Math.max(0, (d - 0.62) / 0.38)
    const a = Math.round(70 * t * t)
    if (a < 8) continue
    const c = mix3(glow, spark, 0.25 * t)
    img.set(x, y, [c[0], c[1], c[2], a])
  }

  return img
}

export const textures = [{ name: 'monster-bite', wrap: false, authored4x: true, draw: drawBite }]
