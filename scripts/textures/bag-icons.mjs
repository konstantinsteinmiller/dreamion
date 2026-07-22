/**
 * Bag item icons — `bag` (a plain drawstring pouch) and `bag-spells` (the same
 * pouch bound with a glowing arcane cord, for the testing spell bag). 16×16
 * cutout icons, authored at all three LODs (`authored4x`); the S>=2 / S>=4
 * passes add stitching, cord twist and a rune glow that only resolve at the
 * higher detail levels. Unique mulberry32 seeds; additive to the PNG set.
 */
import { Img, hex, shade, mulberry32 } from '../lib/spritegen.mjs'

const leather = hex('#7a4a24'), leatherD = hex('#4e2f16'), leatherL = hex('#9a6636')
const cord = hex('#caa25a'), cordD = hex('#8a6a30')
const arcane = hex('#8fd0ff'), arcaneL = hex('#dff2ff')

const at = (img, x, y) => img.get(Math.round(x), Math.round(y))

/** The shared pouch body: a rounded sack that bulges at the bottom, cinched at
 *  a neck near the top. `accent` tints the cinch cord (gold, or arcane blue). */
const drawBag = (S, accent, accentL, glow) => {
  const img = new Img(16 * S, 16 * S)
  const rnd = mulberry32(glow ? 7731 : 7730)
  // body: a fat sack, widest at ~y11, narrowing to the cinched neck at ~y5
  const cx = 8
  for (let y = 5; y <= 14; y++) {
    const t = (y - 5) / 9
    const halfW = 1.6 + Math.sin(t * Math.PI * 0.85) * 4.2 // bulge low, pinch at the neck
    for (let x = Math.round(cx - halfW); x <= Math.round(cx + halfW); x++) {
      const edge = x <= cx - halfW + 0.9 || x >= cx + halfW - 0.9
      const lit = x < cx - halfW * 0.4 && y < 11
      img.rect(x * S, y * S, S, S, edge ? leatherD : lit ? leatherL : leather)
    }
  }
  // the cinched neck + flared mouth above it
  for (let x = 6; x <= 10; x++) img.rect(x * S, 4 * S, S, S, leatherD)
  img.rect(5 * S, 3 * S, S, S, leatherD); img.rect(10 * S, 3 * S, S, S, leatherD)
  // drawstring cord across the neck, tied with two dangling ends
  for (let x = 5; x <= 11; x++) img.rect(x * S, 5 * S, S, Math.max(1, Math.round(0.7 * S)), accent)
  img.rect(5 * S, 6 * S, S, 2 * S, accentL); img.rect(11 * S, 6 * S, S, 2 * S, accentL)
  if (S >= 2) {
    // stitching seam down the belly + a couple of stress folds
    for (let y = 6 * S; y <= 13 * S; y += 2) img.set(cx * S, y, shade(leatherD, 1.15))
    img.set(Math.round(5.5 * S), Math.round(11 * S), leatherL)
    for (let x = 5; x <= 11; x++) if (x % 2 === 0) img.set(x * S, Math.round(5 * S) - 1, shade(accent, 1.2)) // cord twist
    if (glow) { // the arcane bag: a rune spark on the belly
      img.set(Math.round(8 * S), Math.round(10 * S), arcaneL)
      img.set(Math.round(7.5 * S), Math.round(10.5 * S), arcane)
      img.set(Math.round(8.5 * S), Math.round(10.5 * S), arcane)
    }
  }
  if (S >= 4) {
    // grain speckle + a soft arcane bloom halo on the spell bag
    for (let i = 0; i < 40 * S; i++) {
      const x = Math.floor(rnd() * 16 * S), y = Math.floor(rnd() * 16 * S)
      const u = at(img, x, y)
      if (u[3] === 0) continue
      img.set(x, y, shade(u, rnd() < 0.5 ? 0.92 : 1.08))
    }
    if (glow) for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) img.set(Math.round(8 * S) + dx, Math.round(10 * S) + dy, shade(arcane, 1.1))
  }
  img.outline([16, 12, 10, 255])
  return img
}

// NOTE: item icons load as `item-<icon>.png` (InventoryPanel/ContainerPanel/…),
// and the item defs use `icon: 'bag'` / `icon: 'bag-spells'`. The texture NAME
// must therefore carry the `item-` prefix — without it these emitted `bag.png` /
// `bag-spells.png`, which nothing ever loaded, so both bag items showed a broken
// icon in the inventory.
export const textures = [
  { name: 'item-bag', wrap: false, authored4x: true, draw: (S) => drawBag(S, cord, cordD, false) },
  { name: 'item-bag-spells', wrap: false, authored4x: true, draw: (S) => drawBag(S, arcane, arcaneL, true) }
]
