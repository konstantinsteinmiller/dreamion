/**
 * MAGE TOWER — dedicated wall masonry for `buildMageTower` (contract:
 * `mage-tower-wall`, plus a heavier `mage-tower-base` for the battered footing
 * course). Previously the tower just reused the generic `wall-stone` texture
 * shared by every house/castle/town-wall in the game; this gives the tower its
 * own identity while staying in the same "dressed ashlar" masonry language so
 * it doesn't clash with the rest of the world.
 *
 * Coursing matches `wall-stone`/`portal-arch` exactly (32*S wide, 16*S tall
 * blocks, running-bond offset every other row) so the block SCALE reads as the
 * same masonry family. What changes is the palette (a cool slate/blue-violet
 * stone instead of plain warm grey — "old stone steeped in latent magic") and
 * an arcane detail pass: a few blocks per tile carry a small carved rune groove
 * with a faint cold glow, and the mortar seams get sparse frost-glint motes.
 * Both are kept deliberately RARE and small — this tiles across a 40-sided,
 * ~0.96 m-wide wall segment many times, so anything too large or too regular
 * would create an obvious repeat when tiled. Reads as STONE first, arcane
 * second, exactly as briefed.
 *
 * 64*S tiling, seamless via `setWrap`/wrapped rune stamps. `authored4x: true`
 * on both — the S>=4 pass adds genuine micro-frost sparkle in the mortar, not
 * just an EPX upscale.
 */
import { Img, hex, shade, mix, mulberry32 } from '../lib/spritegen.mjs'

const getWrap = (img, x, y) => img.get(((x % img.w) + img.w) % img.w, ((y % img.h) + img.h) % img.h)

// seamless soft additive stamp — wraps both axes, used for the rune's frost glow
const halo = (img, W, px, py, rad, col, frac) => {
  const r2 = rad * rad
  for (let dy = -rad; dy <= rad; dy++)
    for (let dx = -rad; dx <= rad; dx++) {
      if (dx * dx + dy * dy > r2) continue
      const X = ((Math.round(px + dx) % W) + W) % W
      const Y = ((Math.round(py + dy) % W) + W) % W
      img.set(X, Y, mix(img.get(X, Y), col, frac))
    }
}

// A handful of angular rune glyphs on a 6x6 grid, distinct from `portal-arch`'s
// set (this is a different accent language: sparse & carved, not a bright gate).
const GLYPHS = [
  [[3, 0, 3, 6], [1, 2, 5, 2], [1, 4, 5, 4]],
  [[1, 1, 5, 1], [3, 1, 3, 5], [1, 5, 5, 5]],
  [[2, 0, 4, 3], [4, 3, 2, 6], [2, 3, 4, 3]],
  [[1, 3, 5, 1], [1, 3, 5, 5]],
  [[3, 0, 1, 3], [1, 3, 3, 6], [3, 3, 5, 3]]
]

/** Carve one small rune into the block, centred at (ox, oy), scaled by `sc` px
 *  per grid unit. Cold blue-violet glow — visually distinct from the cyan
 *  `portal-arch` runes so the two accent languages never read as duplicates. */
const carveRune = (img, W, S, ox, oy, glyph, cold, coldHi, groove) => {
  const sc = 1.1 * S
  const pts = []
  for (const [ax, ay, bx, by] of glyph) {
    const steps = Math.max(Math.abs(bx - ax), Math.abs(by - ay)) * 3 * S + 1
    for (let i = 0; i <= steps; i++) {
      const t = i / steps
      pts.push([ox + (ax + (bx - ax) * t - 3) * sc, oy + (ay + (by - ay) * t - 3) * sc])
    }
  }
  for (const [px, py] of pts) halo(img, W, px, py, Math.round(2.2 * S), cold, 0.06) // faint cold halo
  for (const [px, py] of pts) halo(img, W, px, py, Math.max(1, Math.round(1.3 * S)), groove, 0.55) // carved recess
  for (const [px, py] of pts) img.setWrap(Math.round(px), Math.round(py), groove) // crisp carved line
  // a sparse handful of glow motes along the line — NOT the whole groove lit,
  // keeps it read as "etched stone", not a neon sign
  for (let i = 0; i < pts.length; i += Math.max(3, Math.floor(pts.length / (3 * S)))) {
    const [px, py] = pts[i]
    img.setWrap(Math.round(px), Math.round(py), coldHi)
  }
}

/**
 * Shared draw routine for both the main wall and the heavier base course.
 * `o.heavy` darkens/desaturates the palette and drops rune density to near
 * zero (a footing course is not where the arcane detail lives).
 */
const drawTowerMasonry = (S, o) => {
  const rnd = mulberry32(o.seed)
  const W = 64 * S
  const img = new Img(W, W)
  const mortar = hex(o.mortar)
  const bases = o.bases.map(hex)
  img.rect(0, 0, W, W, mortar)
  const BH = 16 * S, BW = 32 * S
  const cold = hex(o.cold), coldHi = hex(o.coldHi), groove = hex(o.groove)

  for (let row = 0; row < 4; row++) {
    const off = row % 2 ? BW / 2 : 0
    for (let col = -1; col < 3; col++) {
      const bx = col * BW + off
      const base = bases[Math.floor(rnd() * bases.length)]
      for (let y = row * BH; y < row * BH + BH - 2; y++)
        for (let x = bx; x < bx + BW - 2; x++) {
          let c = base
          const r = rnd()
          if (r < 0.1) c = shade(base, 0.8)
          else if (r < 0.16) c = shade(base, 1.16)
          if (S >= 2) {
            const f = 1 + 0.08 - ((y - row * BH) / BH) * 0.14 // soft per-stone gradient
            c = shade(c, f)
          }
          img.setWrap(x, y, c)
        }
      // bevel + AO — same lighting language as wall-stone
      for (let x = bx; x < bx + BW - 2; x++) {
        img.setWrap(x, row * BH, shade(base, 1.26))
        img.setWrap(x, row * BH + BH - 3, shade(base, 0.62))
      }
      for (let y = row * BH; y < row * BH + BH - 2; y++) img.setWrap(bx, y, shade(base, 1.12))

      // weathering cracks
      const cracks = S >= 2 ? 2 : rnd() < 0.5 ? 1 : 0
      for (let ci = 0; ci < cracks; ci++) {
        let cx = bx + 4 * S + Math.floor(rnd() * (BW - 10 * S))
        let cy = row * BH + 3 * S + Math.floor(rnd() * (BH - 8 * S))
        const len = S >= 2 ? 6 + Math.floor(rnd() * 8) : 3 + Math.floor(rnd() * 3)
        for (let s = 0; s < len; s++) {
          img.setWrap(cx, cy, shade(base, 0.56))
          if (S >= 2 && rnd() < 0.4) img.setWrap(cx + 1, cy, shade(base, 0.72))
          cx += rnd() < 0.5 ? 1 : 0
          cy += rnd() < 0.7 ? 1 : 0
        }
      }

      // ── the arcane accent: RARE carved rune, only on a minority of blocks,
      //    and only at S>=2 where a 6x6-grid glyph can resolve as a real mark
      //    instead of illegible mush. Kept sparse deliberately (see file header).
      if (S >= 2 && rnd() < o.runeChance) {
        const cx = bx + BW / 2 - S
        const cy = row * BH + BH / 2
        carveRune(img, W, S, cx, cy, GLYPHS[Math.floor(rnd() * GLYPHS.length)], cold, coldHi, groove)
      } else if (rnd() < 0.22) {
        // plain frost fleck (mineral glint, no glyph) — most blocks get this
        // instead, so the rune blocks stay a genuine minority
        const lx = bx + Math.floor(rnd() * BW)
        const ly = row * BH + Math.floor(rnd() * BH)
        img.setWrap(lx, ly, shade(cold, 0.85))
        if (S >= 2) img.setWrap(lx + 1, ly, shade(base, 1.2))
      }
    }
  }

  // sparse frost-seam motes IN the mortar lines — tiny, cold, few per tile so
  // tiling never produces a visible repeating glow pattern
  for (let i = 0; i < 5 * S; i++) {
    const x = Math.floor(rnd() * W), y = Math.floor(rnd() * W)
    if (getWrap(img, x, y).slice(0, 3).some((v, k) => v !== mortar[k])) continue // only on true mortar texels
    img.setWrap(x, y, shade(cold, 0.7))
  }

  // S>=4: micro-frost sparkle — sub-texel glints on rune grooves & mortar seams,
  // meaningful only at the 256px LOD (real authored4x detail, not an upscale)
  if (S >= 4) {
    for (let i = 0; i < W; i++) {
      const x = Math.floor(rnd() * W), y = Math.floor(rnd() * W)
      const under = getWrap(img, x, y)
      const isMortarish = under[2] > under[0] + 6 // slate/violet reads bluer than warm rock
      if (!isMortarish || rnd() < 0.6) continue
      img.setWrap(x, y, coldHi)
    }
  }
  return img
}

const drawMageTowerWall = (S) => drawTowerMasonry(S, {
  seed: 6301,
  bases: ['#3c3a52', '#453f5c', '#332f45', '#4a4362', '#383349'],
  mortar: '#100e18',
  cold: '#7ea8d8',
  coldHi: '#cfe6ff',
  groove: '#0a0916',
  runeChance: 0.16
})

const drawMageTowerBase = (S) => drawTowerMasonry(S, {
  seed: 6302,
  bases: ['#2c293b', '#332f45', '#262336', '#383350'],
  mortar: '#0a0912',
  cold: '#6a90bc',
  coldHi: '#b9d4f2',
  groove: '#07060f',
  runeChance: 0.04
})

export const textures = [
  { name: 'mage-tower-wall', wrap: true, draw: drawMageTowerWall, authored4x: true },
  { name: 'mage-tower-base', wrap: true, draw: drawMageTowerBase, authored4x: true }
]
