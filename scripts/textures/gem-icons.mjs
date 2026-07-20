/**
 * GEM ITEM ICON — a 16*S faceted, round-brilliant-cut precious stone.
 * Contract id: `item-gem` (the jeweller's raw material — see data/trophies.ts,
 * where it is cut from the bodies of the deep's greatest monsters).
 *
 * A CUTOUT (`wrap = false`): `saveLod` skips `finishTile`, the Scale2x clamps
 * instead of wrapping, and the authored alpha/edges survive exactly. Ends with
 * `img.outline()` so the stone reads crisply in the inventory grid.
 *
 * The stone is a table-up brilliant: eight crown facets fanned from a bright
 * central table down to an octagonal girdle, each facet shaded by its own
 * outward normal against a top-left key light, so the cut catches the light the
 * way a real gem does rather than reading as a flat coloured lozenge. Crimson —
 * a ruby — so it never blends with the golden ore beside it in a recipe row nor
 * with the blue mana glassware.
 */
import { Img, hex, shade, mulberry32 } from '../lib/spritegen.mjs'

const p = {
  gem: hex('#c0243a'), gemL: hex('#ff7a86'), gemD: hex('#6e0f1e'),
  table: hex('#e05668'), tableL: hex('#ffd0d6'), spark: hex('#fff4f5')
}

// Round the fractional S-scaled coordinates before any read-back (Img.get does
// NOT round — a fractional index yields undefined and fails an alpha guard shut).
const drawGem = (S) => {
  const rnd = mulberry32(7701)
  const img = new Img(16 * S, 16 * S)
  const cx = 8 * S, cy = 8.4 * S
  const at = (x, y) => img.get(Math.round(x), Math.round(y))

  // eight girdle vertices (octagon, a vertex at top) — the outer silhouette,
  // squashed a touch vertically so the stone sits like a set jewel. r kept
  // border-safe (max reach 8 + 5.6 = 13.6 < 15, leaving outline headroom).
  const N = 8, R = 5.6 * S, RY = 5.1 * S, TR = 2.5 * S, TRY = 2.3 * S
  const ang = (i) => -Math.PI / 2 + (i / N) * Math.PI * 2
  const gx = (i) => cx + Math.cos(ang(i)) * R
  const gy = (i) => cy + Math.sin(ang(i)) * RY
  const tx = (i) => cx + Math.cos(ang(i)) * TR
  const ty = (i) => cy + Math.sin(ang(i)) * TRY

  // top-left key light: a facet facing up-left is brightest.
  const facetLit = (a) => (Math.cos(a) * -0.55 + Math.sin(a) * -0.55) // a≈mid-angle

  // ── crown facets: one trapezoid per girdle edge (two tris), girdle→table ──
  for (let i = 0; i < N; i++) {
    const j = (i + 1) % N
    const mid = ang(i) + (Math.PI / N) // facet's outward mid-direction
    const lit = 1 + facetLit(mid) * 0.5
    const col = shade(p.gem, lit)
    img.tri(gx(i), gy(i), gx(j), gy(j), tx(j), ty(j), col)
    img.tri(gx(i), gy(i), tx(j), ty(j), tx(i), ty(i), col)
  }

  // ── the table: bright inner octagon, fanned from the centre ──
  for (let i = 0; i < N; i++) {
    const j = (i + 1) % N
    const mid = ang(i) + (Math.PI / N)
    const lit = 1 + facetLit(mid) * 0.22
    img.tri(cx, cy, tx(i), ty(i), tx(j), ty(j), shade(p.table, lit))
  }

  // upper-left table facets catch the most light — a bright wedge
  img.tri(cx, cy, tx(5), ty(5), tx(6), ty(6), p.tableL)

  // S>=2: crisp facet junctions (the dark seams that make a cut read) + a
  // hot catch-light on the top-left table corner.
  if (S >= 2) {
    for (let i = 0; i < N; i++) {
      img.line(gx(i), gy(i), tx(i), ty(i), p.gemD) // girdle vertex → table vertex
    }
    // a couple of bright girdle glints on the lit side
    img.set(tx(6), ty(6), p.spark)
    const clx = cx - 1.2 * S, cly = cy - 1.2 * S
    if (at(clx, cly)[3] > 0) img.set(clx, cly, p.spark)
    if (at(clx + 1, cly)[3] > 0) img.set(clx + 1, cly, p.tableL)
  }

  // S>=4: pavilion sparkle — scattered specular pin-points inside the stone and
  // a four-point star over the table.
  if (S >= 4) {
    for (let i = 0; i < 26 * S; i++) {
      const x = Math.floor(rnd() * 16 * S), y = Math.floor(rnd() * 16 * S)
      const u = at(x, y)
      if (u[3] === 0) continue
      img.set(x, y, shade(u, rnd() < 0.5 ? 0.86 : 1.16))
    }
    const sx = cx - 1 * S, sy = cy - 1 * S
    for (let d = -2 * S; d <= 2 * S; d++) {
      if (at(sx + d, sy)[3] > 0 && Math.abs(d) > 0) img.set(sx + d, sy, p.tableL)
      if (at(sx, sy + d)[3] > 0 && Math.abs(d) > 0) img.set(sx, sy + d, p.tableL)
    }
    img.set(sx, sy, p.spark)
  }

  img.outline()
  return img
}

export const textures = [
  { name: 'item-gem', wrap: false, draw: drawGem, authored4x: true }
]
