/**
 * MINING ORE VEINS — the three mineable rock faces (contract: `ore-vein-iron`,
 * `ore-vein-gold`, `ore-vein-stone`). 64*S tiling, seamless on both axes.
 *
 * The pre-existing `ore-vein` (cyan crystal seam) in `generate-dream-assets.mjs`
 * is deliberately NOT touched — it stays for back-compat.
 *
 * All three opt into `authored4x`: the 4x LOD is a real `draw(4)` pass at 256px,
 * not an EPX upscale, so the `S >= 4` micro-pitting / micro-facet detail in
 * `_rock.mjs` actually lands.
 */
import { hex, shade, mulberry32 } from '../lib/spritegen.mjs'
import { craggyRock, oreSeam, nugget, getWrap } from './_rock.mjs'

// ─── IRON — dark craggy rock, rusty-brown/steel seam, metallic flecks ────────
const drawOreVeinIron = (S) => {
  const img = craggyRock(S, {
    seed: 5301,
    bases: ['#2f2b26', '#38332b', '#26221c', '#3d382f', '#211e19', '#332e27'],
    crevice: '#100e0a', bands: 3, strataAmp: 0.16, crackN: 8, speckle: 0.045,
    glints: ['#4e4a40', '#5a5444']
  })
  const rnd = mulberry32(53011)
  const W = img.w

  // The iron seam: a MUTED steel core with a warm oxidised edge where it meets
  // the rock. Deliberately far darker than the gold seam — a bright core here
  // reads as chalk or bone, not iron, and gold must stay the valuable-looking one.
  const path = oreSeam(img, rnd, S, ['#9aa3af', '#727c8a', '#5a4638', '#33261e'], { veins: 2, channel: '#0d0b08' })

  // rust bloom hugging the seam — warm oxide bleeding into the surrounding rock
  const rust = ['#8a4a24', '#a35c2c', '#6e3a1c', '#b06a34']
  for (let i = 0; i < 130 * S; i++) {
    const [px, py] = path[Math.floor(rnd() * path.length)]
    const r = (3 + rnd() * 5) * S, a = rnd() * Math.PI * 2
    const x = Math.round(px + Math.cos(a) * r), y = Math.round(py + Math.sin(a) * r)
    const under = getWrap(img, x, y)
    if (0.299 * under[0] + 0.587 * under[1] + 0.114 * under[2] > 150) continue // not on the ore
    img.setWrap(x, y, shade(hex(rust[Math.floor(rnd() * rust.length)]), 0.8 + rnd() * 0.4))
  }

  // metallic iron flecks — sparse, cold, mostly near the vein
  const metal = ['#98a1ad', '#7f8894', '#6a727e', '#a8b1bd']
  for (let i = 0; i < 34 * S; i++) {
    const near = rnd() < 0.6
    const [px, py] = path[Math.floor(rnd() * path.length)]
    const a = rnd() * Math.PI * 2, r = (2 + rnd() * 7) * S
    const x = near ? Math.round(px + Math.cos(a) * r) : Math.floor(rnd() * W)
    const y = near ? Math.round(py + Math.sin(a) * r) : Math.floor(rnd() * W)
    const m = hex(metal[Math.floor(rnd() * metal.length)])
    img.setWrap(x, y, m)
    if (rnd() < 0.3) img.setWrap(x, y - 1, hex('#e8eef6')) // specular glint
    if (rnd() < 0.4) img.setWrap(x + 1, y + 1, shade(m, 0.4)) // contact shadow
  }

  // raw iron nodules — small, low-contrast, and ON the seam (not scattered)
  for (let i = 0; i < 2 * S; i++) {
    const [px, py] = path[Math.floor(rnd() * path.length)]
    nugget(img, rnd, px + Math.round((rnd() - 0.5) * 3 * S), py + Math.round((rnd() - 0.5) * 3 * S),
      Math.max(1, Math.round((0.8 + rnd() * 0.6) * S)), hex('#6f7883'), hex('#a8b1bd'))
  }

  // S>=2: hairline oxide runs bleeding downward out of the nodules
  if (S >= 2) {
    for (let i = 0; i < 18 * S; i++) {
      let x = Math.floor(rnd() * W), y = Math.floor(rnd() * W)
      for (let s = 0, len = 3 + Math.floor(rnd() * 7); s < len; s++) {
        img.setWrap(x, y, shade(hex('#8a4a24'), 0.8 + rnd() * 0.5))
        y++
        if (rnd() < 0.3) x += rnd() < 0.5 ? 1 : -1
      }
    }
  }

  // S>=4: pitted corrosion craters — a dark bite with a bright rim
  if (S >= 4) {
    for (let i = 0; i < 26 * S; i++) {
      const x = Math.floor(rnd() * W), y = Math.floor(rnd() * W)
      img.setWrap(x, y, hex('#3a2418'))
      img.setWrap(x - 1, y - 1, hex('#c98a4e'))
      img.setWrap(x + 1, y + 1, hex('#2a1a10'))
    }
  }
  return img
}

// ─── GOLD — dark craggy rock, warm gold seam, bright nuggets ─────────────────
const drawOreVeinGold = (S) => {
  const img = craggyRock(S, {
    seed: 5302,
    bases: ['#2b2823', '#322e27', '#232019', '#38342b', '#1d1a15', '#2f2b24'],
    crevice: '#0f0d09', bands: 3, strataAmp: 0.17, crackN: 8, speckle: 0.045,
    glints: ['#4a463c', '#565040']
  })
  const rnd = mulberry32(53021)
  const W = img.w

  // the gold seam — warm, saturated, with a hot lit lip
  const path = oreSeam(img, rnd, S, ['#ffeba0', '#e8b23a', '#b8811f', '#6e4e12'], { veins: 2, channel: '#0c0a07' })

  // gold flecks — sparse, and concentrated around the vein where ore belongs
  const metal = ['#e8b23a', '#d09a2e', '#b8821e', '#f0c447']
  for (let i = 0; i < 40 * S; i++) {
    const near = rnd() < 0.65
    const [px, py] = path[Math.floor(rnd() * path.length)]
    const a = rnd() * Math.PI * 2, r = (2 + rnd() * 7) * S
    const x = near ? Math.round(px + Math.cos(a) * r) : Math.floor(rnd() * W)
    const y = near ? Math.round(py + Math.sin(a) * r) : Math.floor(rnd() * W)
    const m = hex(metal[Math.floor(rnd() * metal.length)])
    img.setWrap(x, y, m)
    if (rnd() < 0.3) img.setWrap(x, y - 1, hex('#ffeba0')) // bright glint
    if (rnd() < 0.4) img.setWrap(x + 1, y + 1, shade(m, 0.45)) // shadow
  }

  // gold nuggets clustered ON the seam — small, so they read as ore not beads
  for (let i = 0; i < 3 * S; i++) {
    const [px, py] = path[Math.floor(rnd() * path.length)]
    nugget(img, rnd, px + Math.round((rnd() - 0.5) * 3 * S), py + Math.round((rnd() - 0.5) * 3 * S),
      Math.max(1, Math.round((0.8 + rnd() * 0.7) * S)), hex('#cf9a2e'), hex('#ffeba0'))
  }

  // S>=2: fine dendritic gold threads creeping out of the main seam
  if (S >= 2) {
    for (let i = 0; i < 22 * S; i++) {
      let x = Math.floor(rnd() * W), y = Math.floor(rnd() * W)
      let dir = rnd() < 0.5 ? 1 : -1
      for (let s = 0, len = 4 + Math.floor(rnd() * 8); s < len; s++) {
        img.setWrap(x, y, hex('#e8b23a'))
        if (rnd() < 0.4) img.setWrap(x, y - 1, hex('#fff0b0'))
        x += rnd() < 0.6 ? dir : 0
        y += rnd() < 0.5 ? 1 : 0
      }
    }
  }

  // S>=4: sub-texel sparkle — single hot specular points on the nugget crowns
  if (S >= 4) {
    for (let i = 0; i < 40 * S; i++) {
      const x = Math.floor(rnd() * W), y = Math.floor(rnd() * W)
      const under = getWrap(img, x, y)
      if (under[0] < 150 || under[1] < 110) continue // only on already-gold texels
      img.setWrap(x, y, hex('#fffbe0'))
    }
  }
  return img
}

// ─── STONE — plain grey quarry stone, faint quartz banding ───────────────────
const drawOreVeinStone = (S) => {
  const img = craggyRock(S, {
    seed: 5303,
    bases: ['#6f6c64', '#7a7770', '#635f58', '#84806f', '#585550', '#767268'],
    crevice: '#2e2c28', bands: 4, strataAmp: 0.13, crackN: 7, speckle: 0.055,
    glints: ['#9a968a', '#a8a496', '#8a8678']
  })
  const rnd = mulberry32(53031)
  const W = img.w

  // faint quartz banding — pale, low-contrast, NOT a hero seam (this is the
  // "worthless rock" tile; it must read as plain quarry stone at a glance)
  const ph = rnd() * Math.PI * 2
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const warp = Math.sin((x / W) * Math.PI * 2 + ph) * W * 0.03
    const v = Math.sin(((y + warp) / W) * Math.PI * 2 * 2 + ph)
    if (v > 0.86) img.setWrap(x, y, shade(getWrap(img, x, y), 1.16)) // pale quartz band
  }

  // scattered quartz grains
  for (let i = 0; i < 60 * S; i++) {
    const x = Math.floor(rnd() * W), y = Math.floor(rnd() * W)
    img.setWrap(x, y, hex(rnd() < 0.5 ? '#c8c4b6' : '#b0ac9e'))
    if (rnd() < 0.3) img.setWrap(x, y - 1, hex('#e0dccc'))
  }

  // embedded pale cobbles
  for (let i = 0; i < 6 * S; i++)
    nugget(img, rnd, Math.floor(rnd() * W), Math.floor(rnd() * W), (1 + Math.floor(rnd() * 2)) * S, hex('#8e8a7e'), hex('#d8d4c4'))

  // S>=2: chisel/tool marks — this is a QUARRY face, it has been worked
  if (S >= 2) {
    for (let i = 0; i < 16 * S; i++) {
      const x = Math.floor(rnd() * W), y = Math.floor(rnd() * W), len = 2 + Math.floor(rnd() * 4) * S
      for (let s = 0; s < len; s++) {
        img.setWrap(x + s, y + s, shade(getWrap(img, x + s, y + s), 0.74)) // gouge
        img.setWrap(x + s, y + s - 1, shade(getWrap(img, x + s, y + s - 1), 1.22)) // lit lip
      }
    }
  }

  // S>=4: fine crystalline glitter within the quartz bands
  if (S >= 4) {
    for (let i = 0; i < 50 * S; i++) {
      const x = Math.floor(rnd() * W), y = Math.floor(rnd() * W)
      const under = getWrap(img, x, y)
      if (0.299 * under[0] + 0.587 * under[1] + 0.114 * under[2] < 140) continue
      img.setWrap(x, y, hex('#f0ece0'))
    }
  }
  return img
}

export const textures = [
  { name: 'ore-vein-iron', wrap: true, draw: drawOreVeinIron, authored4x: true },
  { name: 'ore-vein-gold', wrap: true, draw: drawOreVeinGold, authored4x: true },
  { name: 'ore-vein-stone', wrap: true, draw: drawOreVeinStone, authored4x: true }
]
