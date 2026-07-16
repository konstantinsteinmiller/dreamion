/**
 * BOOK SPINES — a row of leather book spines on a shelf board. 64*S, tiling.
 *
 * Fills a real gap: bookshelves currently build their books as bare `flat()`
 * colour boxes, which kit.ts:11-13 explicitly forbids ("no bare flat-colour
 * blocks for the main body of a prop").
 *
 * SEAMLESSNESS:
 *   • Horizontal — book widths are packed to sum to EXACTLY W, so the row meets
 *     itself with a book boundary (a natural hard edge), never a sliced spine.
 *   • Vertical — the tile is one shelf board (top) + the books standing on it.
 *     Stacking the tile therefore reads as a multi-shelf bookcase, and the seam
 *     falls on the board/book-foot boundary, which is a real edge anyway.
 */
import { Img, hex, shade, mix, mulberry32 } from '../lib/spritegen.mjs'

// Leather spine palette — worn, warm, varied enough that a tiled wall of them
// never reads as a repeat.
const LEATHERS = [
  '#6e2b24', '#7a4a1e', '#3f5230', '#2f4358', '#5a2f4e', '#8a5a2c',
  '#4a3018', '#7e3a2a', '#35503f', '#2a3a5e', '#63321f', '#503a5c'
]

const drawBookSpines = (S) => {
  const rnd = mulberry32(6101)
  const W = 64 * S
  const img = new Img(W, W)

  // ── shelf board across the top (STRUCTURAL) ──
  const boardH = 4 * S
  const board = hex('#4a3520')
  img.rect(0, 0, W, boardH, board)
  img.rect(0, 0, W, Math.max(1, S), shade(board, 1.35)) // lit front lip
  img.rect(0, boardH - Math.max(1, S), W, Math.max(1, S), shade(board, 0.5)) // shadow under board
  for (let i = 0; i < W * 0.5; i++) { // wood grain — texel-sized at every S
    const x = Math.floor(rnd() * W), y = Math.floor(rnd() * boardH)
    img.setWrap(x, y, shade(img.get(x, y), rnd() < 0.5 ? 0.86 : 1.14))
  }

  const y0 = boardH
  const bookH = W - boardH

  // ── pack book widths so they sum to EXACTLY W (the tiling guarantee) ──
  const minW = 3 * S
  const books = []
  for (let x = 0; x < W;) {
    let bw = (3 + Math.floor(rnd() * 5)) * S
    if (W - x - bw < minW) bw = W - x // absorb the remainder into the last book
    books.push([x, bw])
    x += bw
  }

  for (const [bx, bw] of books) {
    const base = hex(LEATHERS[Math.floor(rnd() * LEATHERS.length)])
    // each book leans/sits at a slightly different height (STRUCTURAL)
    const top = y0 + Math.floor(rnd() * 2) * S
    const h = W - top

    // spine body with a barrel-curved shade: lit on the left, falling to shadow
    // on the right, so a row of them reads as round spines not flat stripes
    for (let x = 0; x < bw; x++) {
      const t = bw <= 1 ? 0 : x / (bw - 1)
      const curve = 1 + Math.cos(t * Math.PI) * 0.22 // +lit left → −shade right
      for (let y = top; y < W; y++) {
        const vGrad = 1 - ((y - top) / h) * 0.14 // gentle top-down falloff
        img.setWrap(bx + x, y, shade(base, curve * vGrad))
      }
    }
    // hard shadow gap between books — this is what separates the spines
    img.rect(bx, top, Math.max(1, Math.round(S * 0.5)), h, shade(base, 0.34))

    // head & tail bands (the cloth/leather caps at top and bottom of a spine)
    const bandC = rnd() < 0.5 ? hex('#c8a03a') : shade(base, 0.55)
    img.rect(bx + S, top + 2 * S, bw - 2 * S, Math.max(1, Math.round(S * 0.8)), bandC)
    img.rect(bx + S, W - 4 * S, bw - 2 * S, Math.max(1, Math.round(S * 0.8)), bandC)

    // gilt title block — the bright accent that makes a bookshelf read
    if (bw >= 4 * S && rnd() < 0.75) {
      const gold = hex('#c8a03a')
      img.rect(bx + Math.round(bw * 0.28), top + Math.round(h * 0.3), Math.max(1, bw - Math.round(bw * 0.56)), Math.max(1, Math.round(S * 1.2)), gold)
      if (S >= 2) img.rect(bx + Math.round(bw * 0.28), top + Math.round(h * 0.3), Math.max(1, bw - Math.round(bw * 0.56)), 1, hex('#f2dd86'))
    }

    // S>=2: raised binding cords across the spine + a lit left edge
    if (S >= 2) {
      for (let c = 0; c < 3; c++) {
        const cy = top + Math.round(h * (0.46 + c * 0.14))
        img.rect(bx + Math.max(1, Math.round(S * 0.5)), cy, bw - Math.max(1, Math.round(S * 0.5)), 1, shade(base, 1.4)) // cord lit top
        img.rect(bx + Math.max(1, Math.round(S * 0.5)), cy + 1, bw - Math.max(1, Math.round(S * 0.5)), 1, shade(base, 0.62)) // cord shadow
      }
      img.rect(bx + Math.max(1, Math.round(S * 0.5)), top, 1, h, shade(base, 1.5)) // lit spine edge
      img.rect(bx, top, bw, 1, shade(base, 0.4)) // top-of-spine AO
    }

    // S>=4: leather grain, title lettering ticks, and page-block hints
    if (S >= 4) {
      for (let i = 0; i < bw * 6; i++) { // fine pebbled leather grain
        const x = bx + Math.floor(rnd() * bw), y = top + Math.floor(rnd() * h)
        img.setWrap(x, y, shade(img.get(x, y), rnd() < 0.5 ? 0.9 : 1.1))
      }
      // faux embossed lettering inside the gilt block
      const ty = top + Math.round(h * 0.3)
      for (let x = bx + Math.round(bw * 0.32); x < bx + bw - Math.round(bw * 0.32); x += 2)
        if (rnd() < 0.6) img.setWrap(x, ty, hex('#8a6a18'))
      // scuffed, lighter wear along the very top edge of the spine
      for (let x = 0; x < bw; x++) if (rnd() < 0.3) img.setWrap(bx + x, top + 1, shade(base, 1.55))
    }
  }

  // ── deep ambient occlusion where the books meet the board below ──
  for (let x = 0; x < W; x++) {
    img.setWrap(x, W - 1, shade(img.get(x, W - 1), 0.55))
    if (S >= 2) img.setWrap(x, W - 2, shade(img.get(x, W - 2), 0.75))
  }

  // a few books lean into their neighbour's shadow — breaks up the rhythm
  for (let i = 0; i < 3 * S; i++) {
    const x = Math.floor(rnd() * W)
    for (let y = y0; y < W; y++) img.setWrap(x, y, shade(img.get(x, y), 0.8))
  }
  return img
}

export const textures = [{ name: 'book-spines', wrap: true, draw: drawBookSpines, authored4x: true }]
