/**
 * CLOTH-MAGE — deep indigo/violet mage cloth with a subtle star/rune weave.
 * 64*S, tiling. Used for the mage-tower banners and arcane props.
 *
 * SEAMLESSNESS: every positional term is PERIODIC over the tile — fold shading
 * is `sin(2π·k·x/W)` with integer k, the weave is `(x+y) & 3` (period 4, and 4
 * divides 64*S for every S we ship), and every star/rune is stamped through
 * `setWrap`. Nothing samples or writes outside the torus.
 */
import { Img, hex, shade, mix, mulberry32 } from '../lib/spritegen.mjs'

const drawClothMage = (S) => {
  const rnd = mulberry32(6202)
  const W = 64 * S
  const img = new Img(W, W)
  const base = hex('#2e2560') // deep indigo
  const violet = hex('#4a3a8c')
  const gold = hex('#c8a03a')
  const goldL = hex('#f2dd86')
  const star = hex('#8f7fd8')
  img.rect(0, 0, W, W, base)

  // ── vertical fold shading (STRUCTURAL, periodic → wraps) ──
  // Two beat frequencies (3 and 5, both integer → both wrap) so the drape reads
  // as irregular hanging cloth rather than a regular corrugation.
  const folds = 3
  for (let x = 0; x < W; x++) {
    const f = 1 + 0.26 * Math.sin((x / W) * Math.PI * 2 * folds) + 0.08 * Math.sin((x / W) * Math.PI * 2 * 5 + 1.1)
    for (let y = 0; y < W; y++) img.setWrap(x, y, shade(img.get(x, y), f))
  }

  // ── broad dye mottling so a large sheet never looks flat ──
  for (let i = 0; i < 5; i++) {
    const cx = Math.floor(rnd() * W), cy = Math.floor(rnd() * W), r = (8 + Math.floor(rnd() * 8)) * S
    const tint = rnd() < 0.5 ? violet : shade(base, 0.82)
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      const d2 = (dx * dx + dy * dy) / (r * r)
      if (d2 > 1) continue
      img.setWrap(cx + dx, cy + dy, mix(img.get(((cx + dx) % W + W) % W, ((cy + dy) % W + W) % W), tint, (1 - d2) * 0.35))
    }
  }

  // ── woven-cloth weave: warp/weft threads (FINE, texel-sized at every S) ──
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    if (((x + y) & 3) === 0) img.setWrap(x, y, shade(img.get(x, y), 0.93)) // weft dip
    else if (((x - y) & 7) === 0) img.setWrap(x, y, shade(img.get(x, y), 1.07)) // warp lift
  }
  // slub speckle — the irregular thickness of hand-spun thread
  for (let i = 0; i < W * W * 0.09; i++) {
    const x = Math.floor(rnd() * W), y = Math.floor(rnd() * W)
    img.setWrap(x, y, shade(img.get(x, y), rnd() < 0.5 ? 0.87 : 1.13))
  }

  // ── the star field: small 4-point stars scattered over the cloth ──
  const starAt = (x, y, c) => {
    img.setWrap(x, y, c)
    img.setWrap(x - 1, y, c); img.setWrap(x + 1, y, c)
    img.setWrap(x, y - 1, c); img.setWrap(x, y + 1, c)
  }
  for (let i = 0; i < 14 * S; i++) {
    const x = Math.floor(rnd() * W), y = Math.floor(rnd() * W)
    starAt(x, y, rnd() < 0.35 ? gold : star)
  }

  // ── S>=2: authored runes + gilt stars with long points ──
  if (S >= 2) {
    // long-point gilt stars — kept SMALL (r ~1.5S) and few; at 2S they bloomed
    // into confetti that fought the weave instead of decorating it.
    for (let i = 0; i < 3 * S; i++) {
      const x = Math.floor(rnd() * W), y = Math.floor(rnd() * W), r = Math.round(1.5 * S)
      for (let d = -r; d <= r; d++) {
        img.setWrap(x + d, y, Math.abs(d) > r - S ? gold : goldL)
        img.setWrap(x, y + d, Math.abs(d) > r - S ? gold : goldL)
      }
      img.setWrap(x, y, hex('#fff8d0')) // hot core
    }
    // simple arcane runes — a stem with two crossbars and a foot
    for (let i = 0; i < 4 * S; i++) {
      const x = Math.floor(rnd() * W), y = Math.floor(rnd() * W), h = 3 * S
      for (let d = 0; d < h; d++) img.setWrap(x, y + d, star)
      img.setWrap(x - 1, y + S, star); img.setWrap(x + 1, y + S, star)
      img.setWrap(x - 1, y + 2 * S, star); img.setWrap(x + 1, y + 2 * S, star)
      img.setWrap(x + 1, y + h - 1, star)
      if (rnd() < 0.5) img.setWrap(x - 1, y + h - 1, star)
    }
  }

  // ── S>=4: crescent moons, thread sheen, and per-texel star twinkle ──
  if (S >= 4) {
    // crescent moons — the classic mage-robe motif, only legible at 256px.
    // Sparse and small on purpose: this is a woven motif, not a print.
    for (let i = 0; i < 1 * S; i++) {
      const cx = Math.floor(rnd() * W), cy = Math.floor(rnd() * W), r = 2 * S
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        const d2 = dx * dx + dy * dy
        const o2 = (dx - S) * (dx - S) + dy * dy // the bite taken out of it
        if (d2 <= r * r && o2 > r * r) img.setWrap(cx + dx, cy + dy, gold)
      }
    }
    // diagonal thread sheen — silk catching the light
    for (let i = 0; i < W * 4; i++) {
      const x = Math.floor(rnd() * W), y = Math.floor(rnd() * W)
      if (((x - y) & 7) !== 0) continue
      img.setWrap(x, y, shade(img.get(x, y), 1.22))
    }
    // twinkle: single hot texels on top of existing bright marks
    for (let i = 0; i < 30 * S; i++) {
      const x = Math.floor(rnd() * W), y = Math.floor(rnd() * W)
      const u = img.get(x, y)
      if (0.299 * u[0] + 0.587 * u[1] + 0.114 * u[2] < 110) continue
      img.setWrap(x, y, hex('#fffbe0'))
    }
  }
  return img
}

export const textures = [{ name: 'cloth-mage', wrap: true, draw: drawClothMage, authored4x: true }]
