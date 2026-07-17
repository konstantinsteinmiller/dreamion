/**
 * BOOK ITEM ICONS — 16×S cutouts for the readable documents:
 *   `item-book`  — a leather-bound tome (lore books)
 *   `item-note`  — a rolled parchment note tied with cord (message scrolls)
 * Both read at inventory-grid size by silhouette: a fat bound block vs. a thin roll.
 * Marks stay inside x/y ∈ [1*S, 14*S] so `outline()` never clips (mining-icons' rule).
 */
import { Img, hex } from '../lib/spritegen.mjs'

const leather = hex('#7a3b24'), leatherD = hex('#4e2413'), leatherL = hex('#9c5636')
const page = hex('#e8d6a8'), pageD = hex('#c9b280'), pageL = hex('#f6ecca')
const gold = hex('#c8a050'), goldD = hex('#8f6a28')
const cord = hex('#8a6a3a'), cordD = hex('#5e4622')

// ─── BOOK — a closed leather tome seen at a slight 3/4 angle ──────────────────
const drawBook = (S) => {
  const img = new Img(16 * S, 16 * S)
  const R = (x, y, w, h, c) => img.rect(Math.round(x * S), Math.round(y * S), Math.max(1, Math.round(w * S)), Math.max(1, Math.round(h * S)), c)
  // cover
  R(2.5, 2, 10.5, 12, leather)
  R(2.5, 2, 10.5, 1.4, leatherL) // top bevel light
  R(2.5, 12.6, 10.5, 1.4, leatherD) // bottom shade
  R(11.4, 2, 1.6, 12, leatherD) // right spine-edge shade
  // the page block (fore-edge) down the right side
  R(12.6, 2.6, 1.4, 10.8, page)
  for (let y = 3; y < 13; y += 1) R(12.6, y, 1.4, 0.4, pageD) // page laminations
  // spine on the left
  R(2, 2, 1.4, 12, leatherD)
  R(2.2, 3, 0.7, 10, leatherL)
  // gold cover ornament: a border rule + a central boss
  R(4, 3.6, 7.4, 0.6, gold); R(4, 12, 7.4, 0.6, goldD)
  R(4, 3.6, 0.6, 9, gold); R(10.8, 3.6, 0.6, 9, goldD)
  img.ellipse(7.4 * S, 8 * S, 1.5 * S, 1.7 * S, gold)
  img.ellipse(7.4 * S, 8 * S, 0.7 * S, 0.9 * S, goldD)
  if (S >= 2) { R(4.6, 4.4, 5.6, 0.4, leatherL); R(4.6, 11.2, 5.6, 0.4, leatherD) } // tooled inner rules
  img.outline([26, 16, 10, 255])
  return img
}

// ─── NOTE — a rolled parchment sheet tied with a cord (message scroll) ────────
const drawNote = (S) => {
  const img = new Img(16 * S, 16 * S)
  const R = (x, y, w, h, c) => img.rect(Math.round(x * S), Math.round(y * S), Math.max(1, Math.round(w * S)), Math.max(1, Math.round(h * S)), c)
  // the rolled body (a vertical tube), lit on the left
  R(4.5, 2, 7, 12, page)
  R(4.5, 2, 1.6, 12, pageL) // left highlight
  R(9.9, 2, 1.6, 12, pageD) // right shade
  // rolled ends: darker curls top and bottom
  R(4.2, 1.6, 7.6, 1.4, pageD); R(4.2, 13, 7.6, 1.4, pageD)
  img.ellipse(8 * S, 2.2 * S, 3.7 * S, 1.1 * S, pageL)
  img.ellipse(8 * S, 13.6 * S, 3.7 * S, 1.1 * S, pageD)
  // the inner roll hole (an eye at each end)
  img.ellipse(8 * S, 2.2 * S, 1.1 * S, 0.6 * S, pageD)
  img.ellipse(8 * S, 13.6 * S, 1.1 * S, 0.6 * S, cordD)
  // a couple of faint ink lines of "writing" showing on the curl
  if (S >= 2) { R(5.6, 5.5, 4.4, 0.4, cordD); R(5.6, 7, 4, 0.4, cordD); R(5.6, 8.5, 4.6, 0.4, cordD) }
  // the tie cord wrapped around the middle
  R(4, 7.6, 8, 1.2, cord)
  R(4, 8.4, 8, 0.5, cordD)
  // dangling knot ends
  R(7.4, 8.8, 0.7, 2.2, cord); R(8.4, 8.8, 0.7, 1.6, cord)
  img.outline([26, 16, 10, 255])
  return img
}

export const textures = [
  { name: 'item-book', wrap: false, draw: drawBook, authored4x: true },
  { name: 'item-note', wrap: false, draw: drawNote, authored4x: true }
]
