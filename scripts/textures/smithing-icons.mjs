/**
 * WEAPON-SMITHING CHAIN ICONS — currently the `item-iron-bar` cutout (the
 * forge's 3-ore ingot that feeds every anvil pattern; data/weaponsmith.ts).
 * The glowing/blunt intermediates deliberately reuse their final weapon's
 * icon, so the bar is the chain's only new art.
 *
 * The read: a CAST INGOT — keystone cross-section, cool iron grey — clearly
 * distinct from `item-raw-steel` (a rough bloom lump) and `item-heated-steel`
 * (orange-hot). Rests on a slight diagonal so it does not read as a plain
 * grey box at 16 px.
 */
import { Img, hex, shade, mulberry32 } from '../lib/spritegen.mjs'

const at = (img, x, y) => img.get(Math.round(x), Math.round(y))

const p = {
  iron: hex('#8a9099'), ironD: hex('#575c64'), ironDD: hex('#3a3e44'), ironL: hex('#b4bac2'), ironLL: hex('#dfe3e8')
}

const drawIronBar = (S) => {
  const rnd = mulberry32(7401)
  const img = new Img(16 * S, 16 * S)
  const cx = 8 * S, cy = 8.6 * S
  // keystone profile: top face narrower than the base (a cast bar pulled from
  // the mold), drawn as stacked rows so the taper is STRUCTURAL
  const H = 4.6 * S
  for (let r = 0; r < H; r++) {
    const t = r / H
    const hw = (5.6 - 1.1 * (1 - t)) * S // 4.5*S at the top → 5.6*S at the base
    const y = Math.round(cy - H / 2 + r)
    img.rect(cx - hw, y, hw * 2, 1, t < 0.28 ? p.ironL : t > 0.82 ? p.ironDD : p.iron)
  }
  // top face — a lighter parallelogram lid, offset up-left for the diagonal read
  for (let r = 0; r < 1.4 * S; r++) {
    const y = Math.round(cy - H / 2 - r)
    const off = r * 0.5
    img.rect(cx - 4.5 * S + off, y, 9 * S - r, 1, r > 1.1 * S ? p.iron : p.ironL)
  }
  // mold seam down the long side + end bevels
  const seamY = Math.round(cy - H / 2 + 0.32 * H)
  for (let x = Math.round(cx - 5.0 * S); x < cx + 5.0 * S; x++) if (at(img, x, seamY)[3] > 0) img.set(x, seamY, p.ironD)
  for (let r = 0; r < H; r++) {
    const t = r / H
    const hw = (5.6 - 1.1 * (1 - t)) * S
    const y = Math.round(cy - H / 2 + r)
    img.set(cx - hw, y, p.ironD)
    img.set(cx + hw - 1, y, p.ironDD)
  }

  if (S >= 2) {
    // cold sheen: a bright streak along the top edge + a catch-light pip
    for (let x = Math.round(cx - 3.6 * S); x < cx + 2.2 * S; x++) {
      const y = Math.round(cy - H / 2 - 1.1 * S + (x - cx) * 0.04)
      if (at(img, x, y)[3] > 0) img.set(x, y, p.ironLL)
    }
    img.set(cx - 3.2 * S, cy - H / 2 + 0.6 * S, p.ironLL)
  }
  if (S >= 4) {
    // casting grain + a few pit marks from the mold sand
    for (let i = 0; i < 130 * S; i++) {
      const x = Math.floor(rnd() * 16 * S), y = Math.floor(rnd() * 16 * S)
      const u = img.get(x, y)
      if (u[3] === 0) continue
      img.set(x, y, shade(u, rnd() < 0.5 ? 0.94 : 1.06))
    }
    for (let i = 0; i < 5; i++) {
      const x = Math.round(cx - 4 * S + rnd() * 8 * S), y = Math.round(cy - 0.5 * S + rnd() * 2 * S)
      if (at(img, x, y)[3] > 0) img.set(x, y, p.ironDD)
    }
  }
  img.outline()
  return img
}

export const textures = [
  { name: 'item-iron-bar', wrap: false, draw: drawIronBar, authored4x: true }
]
