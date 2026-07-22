/**
 * ARMOURER-JOB ARMOUR ICONS — 16*S cutout icons for Dorn's six forge patterns
 * beyond the leather line: the ADVENTURER line (light / normal / professional)
 * and the three HERO masterworks (mage robe / ranger leather / knight plate).
 * Contract ids: `item-armor-advent-light`, `item-armor-advent`,
 * `item-armor-advent-pro`, `item-armor-hero-robe`, `item-armor-hero-leather`,
 * `item-armor-hero-knight`.
 *
 * ── THE FAMILY READ ─────────────────────────────────────────────────────────
 * These six sit in the same inventory grid as the three leather armours
 * (leather-icons.mjs: tan/brown torsos ranked by width). Separation strategy:
 *
 *   ADVENTURER line — the leather-armour torso language, but a COOLER
 *   umber-green hide with STEEL EDGING (the steel frame is the line's whole
 *   fiction). Ranked, like leather, by silhouette: narrow sleeveless → capped
 *   sleeves + breastplate → broad steel pauldrons + gorget. The steel marks
 *   are what keep even the light piece from reading as a fourth brown armour.
 *
 *   HERO line — three DIFFERENT SILHOUETTES entirely, one per calling:
 *     robe    — the only floor-length garment in the game: narrow shoulders,
 *               flaring violet skirt, gold hem, a gem at the collarbone.
 *     leather — ranger cuirass in deep forest green, fur collar, a diagonal
 *               baldric (the bow-man's strap) — the only diagonal in the set.
 *     knight  — the only SILVER icon: full plate with gorget, riveted
 *               plackart bands and gold trim.
 */
import { Img, hex, shade, mix, mulberry32 } from '../lib/spritegen.mjs'

// `Img.get` does not round (fractional reads fail closed) — see leather-icons.
const at = (img, x, y) => img.get(Math.round(x), Math.round(y))

const p = {
  // adventurer hide — umber with a green cast (cooler than every leather brown)
  adv: hex('#6f5c33'), advD: hex('#493b1d'), advL: hex('#98814c'),
  advPro: hex('#5a4a2a'), advProD: hex('#382d16'), advProL: hex('#7f6a3e'),
  // steel edging / plate
  steel: hex('#9aa3ad'), steelD: hex('#5d656e'), steelL: hex('#cdd4dc'), steelDD: hex('#3a4046'),
  // gold trim + buckles
  gold: hex('#c9a227'), goldL: hex('#efd469'), goldD: hex('#8a6d15'),
  // hero robe — deep arcane violet
  robe: hex('#5b3a78'), robeD: hex('#3a2350'), robeL: hex('#8259a4'), gem: hex('#67d8e8'), gemL: hex('#c8f4fa'),
  // hero ranger leather — forest green over black
  rgr: hex('#3f5230'), rgrD: hex('#26331b'), rgrL: hex('#5f7a47'), fur: hex('#6a5140'), furL: hex('#8a6f58'),
  gap: hex('#17100a')
}

// ─── the shared torso frame (advent line + knight reuse it) ─────────────────
const torso = (img, cx, top, bot, halfW, base, baseD) => {
  img.rect(cx - halfW, top + 1.4 * (bot - top) / 9, halfW * 2, bot - top - 1.4 * (bot - top) / 9, base)
  img.rect(cx - halfW, bot - (bot - top) / 9, halfW * 2, (bot - top) / 9, baseD)
}

// ─── ADVENTURER ARMOUR — one engine, three builds (steel grows with tier) ───
const adventArmor = (seed, tier) => (S) => {
  const rnd = mulberry32(seed)
  const img = new Img(16 * S, 16 * S)
  const base = tier === 3 ? p.advPro : p.adv
  const baseD = tier === 3 ? p.advProD : p.advD
  const baseL = tier === 3 ? p.advProL : p.advL
  const halfW = [3.3, 3.8, 4.0][tier - 1] * S
  const cx = 8 * S
  const top = 4 * S, bot = 13 * S

  // shoulders — STRUCTURAL, ranks the tiers
  if (tier === 1) {
    // sleeveless: sloped bare shoulder line
    img.rect(cx - halfW, top, halfW * 2, 1.6 * S, base)
    img.tri(cx - halfW, top, cx - halfW - 0.9 * S, top + 1.8 * S, cx - halfW, top + 1.8 * S, baseD)
    img.tri(cx + halfW, top, cx + halfW + 0.9 * S, top + 1.8 * S, cx + halfW, top + 1.8 * S, baseD)
  } else if (tier === 2) {
    // capped hide sleeves
    img.rect(cx - halfW - 1.5 * S, top + 0.6 * S, 1.7 * S, 3.0 * S, baseD)
    img.rect(cx + halfW - 0.2 * S, top + 0.6 * S, 1.7 * S, 3.0 * S, baseD)
    img.ellipse(cx - halfW - 0.3 * S, top + 0.8 * S, 1.6 * S, 1.3 * S, base)
    img.ellipse(cx + halfW + 0.3 * S, top + 0.8 * S, 1.6 * S, 1.3 * S, base)
  } else {
    // broad STEEL pauldrons — the professional's shoulders are metal
    img.rect(cx - halfW - 1.6 * S, top + 0.5 * S, 1.9 * S, 4.0 * S, p.steelD)
    img.rect(cx + halfW - 0.3 * S, top + 0.5 * S, 1.9 * S, 4.0 * S, p.steelD)
    img.ellipse(cx - halfW - 0.3 * S, top + 1.0 * S, 1.6 * S, 1.3 * S, p.steel)
    img.ellipse(cx + halfW + 0.3 * S, top + 1.0 * S, 1.6 * S, 1.3 * S, p.steel)
  }

  torso(img, cx, top, bot, halfW, base, baseD)

  // neck hole (+ a steel gorget ring on the professional)
  const neckW = [1.8, 2.0, 2.2][tier - 1] * S
  img.rect(cx - neckW / 2, top, neckW, S, p.gap)
  if (tier === 3) img.rect(cx - neckW / 2 - 0.6 * S, top, neckW + 1.2 * S, 0.6 * S, p.steel)

  // the LINE's signature: steel edging down both flanks (all three tiers)
  for (let y = Math.round(top + 1.6 * S); y < bot - 0.5 * S; y++) {
    if (at(img, cx - halfW, y)[3] > 0) img.set(cx - halfW, y, p.steelD)
    if (at(img, cx + halfW - 1, y)[3] > 0) img.set(cx + halfW - 1, y, p.steelD)
  }

  // tier furniture
  if (tier === 1) {
    // single buckled belt + a steel chest V (the frame showing through)
    img.rect(cx - halfW, top + 6.6 * S, halfW * 2, 1.1 * S, baseD)
    img.rect(cx - 0.5 * S, top + 6.7 * S, 1.0 * S, 0.9 * S, p.steel)
    img.line(cx - 2.2 * S, top + 2.2 * S, cx, top + 4.4 * S, p.steelD)
    img.line(cx + 2.2 * S, top + 2.2 * S, cx, top + 4.4 * S, p.steelD)
  } else if (tier === 2) {
    // a steel BREASTPLATE panel laced onto the hide + two belts
    img.rect(cx - 1.9 * S, top + 2.2 * S, 3.8 * S, 3.4 * S, p.steel)
    img.rect(cx - 1.9 * S, top + 2.2 * S, 3.8 * S, 0.5 * S, p.steelL)
    img.rect(cx - 1.9 * S, top + 5.0 * S, 3.8 * S, 0.6 * S, p.steelD)
    img.rect(cx - halfW, top + 6.4 * S, halfW * 2, 1.0 * S, baseD)
    img.rect(cx - halfW, top + 8.0 * S, halfW * 2, 0.8 * S, baseD)
    img.rect(cx - 0.5 * S, top + 6.5 * S, 1.0 * S, 0.8 * S, p.gold)
  } else {
    // full steel chest with two plackart bands + gold buckle
    img.rect(cx - 2.4 * S, top + 1.8 * S, 4.8 * S, 4.4 * S, p.steel)
    img.rect(cx - 2.4 * S, top + 1.8 * S, 4.8 * S, 0.5 * S, p.steelL)
    for (const yy of [3.4, 4.8]) img.rect(cx - 2.4 * S, top + yy * S, 4.8 * S, 0.45 * S, p.steelD)
    img.rect(cx - halfW, top + 7.0 * S, halfW * 2, 1.0 * S, baseD)
    img.rect(cx - 0.6 * S, top + 7.0 * S, 1.2 * S, 1.0 * S, p.gold)
  }

  // S>=2: lit/shaded flanks + rivet dots along the steel edging
  if (S >= 2) {
    for (let y = Math.round(top + 1.6 * S); y < bot; y++) {
      if (at(img, cx + halfW - 2, y)[3] > 0 && y % 2 === 0) img.set(cx + halfW - 2, y, shade(base, 0.82))
      if (at(img, cx - halfW + 1, y)[3] > 0 && y % 2 === 0) img.set(cx - halfW + 1, y, shade(base, 1.14))
    }
    for (let k = 0; k < 3; k++) {
      const y = Math.round(top + (2.6 + k * 2.6) * S)
      if (at(img, cx - halfW, y)[3] > 0) img.set(cx - halfW, y, p.steelL)
      if (at(img, cx + halfW - 1, y)[3] > 0) img.set(cx + halfW - 1, y, p.steelL)
    }
  }

  // S>=4: hide grain + a brushed sheen down any steel
  if (S >= 4) {
    for (let i = 0; i < 170 * S; i++) {
      const x = Math.floor(rnd() * 16 * S), y = Math.floor(rnd() * 16 * S)
      const u = img.get(x, y)
      if (u[3] === 0) continue
      const isSteel = u[0] > 120 && u[2] > u[0] - 30 && u[1] > 110
      img.set(x, y, shade(u, isSteel ? (rnd() < 0.5 ? 0.96 : 1.05) : rnd() < 0.5 ? 0.92 : 1.08))
    }
  }
  img.outline()
  return img
}

// ─── HERO MAGE ROBE — the only floor-length garment ─────────────────────────
const drawHeroRobe = (S) => {
  const rnd = mulberry32(7304)
  const img = new Img(16 * S, 16 * S)
  const cx = 8 * S
  const top = 2.6 * S, hem = 14.2 * S
  // narrow shoulders → flaring skirt: the robe is one long trapezoid
  for (let y = Math.round(top + 1.2 * S); y < hem; y++) {
    const t = (y - top) / (hem - top)
    const hw = (1.9 + t * 3.3) * S // 1.9*S at the chest → 5.2*S at the hem
    img.rect(cx - hw, y, hw * 2, 1, t > 0.86 ? p.robeD : p.robe)
  }
  // hood/shoulder mantle
  img.ellipse(cx, top + 1.1 * S, 2.6 * S, 1.4 * S, p.robeD)
  img.rect(cx - 0.9 * S, top, 1.8 * S, 0.9 * S, p.gap) // hood shadow
  // gold hem + cuff lines
  img.rect(cx - 5.2 * S, hem - 0.7 * S, 10.4 * S, 0.7 * S, p.gold)
  img.rect(cx - 2.0 * S, top + 2.6 * S, 4.0 * S, 0.45 * S, p.gold) // chest band
  // the collar gem
  img.ellipse(cx, top + 2.0 * S, 0.7 * S, 0.7 * S, p.gem)
  // centre placket — a darker fall of cloth down the front
  for (let y = Math.round(top + 3.2 * S); y < hem - S; y++) img.set(cx, y, p.robeD)

  if (S >= 2) {
    // lit left fold / shaded right fold + two skirt fold lines
    for (let y = Math.round(top + 2 * S); y < hem - 1; y++) {
      const t = (y - top) / (hem - top)
      const hw = (1.9 + t * 3.3) * S
      if (at(img, cx - hw + 1, y)[3] > 0) img.set(cx - hw + 1, y, p.robeL)
      if (at(img, cx + hw - 2, y)[3] > 0) img.set(cx + hw - 2, y, p.robeD)
    }
    for (const fx of [-2.4, 2.4]) {
      for (let y = Math.round(9 * S); y < hem - S; y++) {
        const x = Math.round(cx + fx * S)
        if (at(img, x, y)[3] > 0 && y % 2 === 0) img.set(x, y, p.robeD)
      }
    }
    img.set(cx - 0.3 * S, top + 1.7 * S, p.gemL) // gem catch-light
  }
  if (S >= 4) {
    // woven-cloth grain + faint arcane glyphs along the hem band
    for (let i = 0; i < 160 * S; i++) {
      const x = Math.floor(rnd() * 16 * S), y = Math.floor(rnd() * 16 * S)
      const u = img.get(x, y)
      if (u[3] === 0) continue
      img.set(x, y, shade(u, rnd() < 0.5 ? 0.94 : 1.06))
    }
    for (let k = 0; k < 5; k++) {
      const x = Math.round(cx - 4.2 * S + k * 2.1 * S)
      if (at(img, x, hem - 0.4 * S)[3] > 0) img.set(x, hem - 0.4 * S, p.goldD)
    }
    // a soft glow ring around the gem
    for (let a = 0; a < 10; a++) {
      const x = Math.round(cx + Math.cos(a * 0.63) * 1.1 * S), y = Math.round(top + 2.0 * S + Math.sin(a * 0.63) * 1.1 * S)
      if (img.get(x, y)[3] > 0) img.set(x, y, mix(img.get(x, y), p.gem, 0.35))
    }
  }
  img.outline()
  return img
}

// ─── HERO RANGER LEATHER — forest green, fur collar, the diagonal baldric ───
const drawHeroLeather = (S) => {
  const rnd = mulberry32(7305)
  const img = new Img(16 * S, 16 * S)
  const cx = 8 * S
  const top = 4 * S, bot = 13 * S
  const halfW = 3.7 * S
  // capped sleeves
  img.rect(cx - halfW - 1.4 * S, top + 0.6 * S, 1.6 * S, 3.0 * S, p.rgrD)
  img.rect(cx + halfW - 0.2 * S, top + 0.6 * S, 1.6 * S, 3.0 * S, p.rgrD)
  // body
  img.rect(cx - halfW, top, halfW * 2, 1.6 * S, p.rgr)
  torso(img, cx, top, bot, halfW, p.rgr, p.rgrD)
  // FUR collar — the ranger's winter edge (fur trophies are an ingredient)
  img.ellipse(cx - halfW + 0.9 * S, top + 0.5 * S, 1.2 * S, 0.9 * S, p.fur)
  img.ellipse(cx + halfW - 0.9 * S, top + 0.5 * S, 1.2 * S, 0.9 * S, p.fur)
  img.rect(cx - 1.2 * S, top, 2.4 * S, 0.8 * S, p.fur)
  img.rect(cx - 0.9 * S, top, 1.8 * S, 0.5 * S, p.gap) // neck
  // the BALDRIC — one diagonal quiver strap, shoulder to hip
  for (let y = Math.round(top + 0.8 * S); y < bot - 0.5 * S; y++) {
    const t = (y - top) / (bot - top)
    const x = Math.round(cx + halfW - 0.8 * S - t * (halfW * 2 - 1.6 * S))
    if (at(img, x, y)[3] > 0) { img.set(x, y, p.rgrD); if (at(img, x + 1, y)[3] > 0) img.set(x + 1, y, p.rgrD) }
  }
  // waist belt + gold studs down the front
  img.rect(cx - halfW, top + 6.8 * S, halfW * 2, 1.0 * S, p.rgrD)
  img.rect(cx - 0.5 * S, top + 6.9 * S, 1.0 * S, 0.8 * S, p.gold)
  for (const [sx, sy] of [[-2.2, 3.2], [2.4, 4.6], [-2.2, 8.4]])
    img.set(Math.round(cx + sx * S), Math.round(top + sy * S), p.gold)

  if (S >= 2) {
    for (let y = Math.round(top + 1.6 * S); y < bot; y++) {
      if (at(img, cx - halfW, y)[3] > 0) img.set(cx - halfW, y, p.rgrL)
      if (at(img, cx + halfW - 1, y)[3] > 0) img.set(cx + halfW - 1, y, shade(p.rgr, 0.72))
    }
    // fur gets flecks so it reads hairy, not solid
    for (let i = 0; i < 10 * S; i++) {
      const x = Math.round(cx - halfW + rnd() * halfW * 2), y = Math.round(top + rnd() * 1.2 * S)
      const u = at(img, x, y)
      if (u[3] > 0 && u[0] === p.fur[0]) img.set(x, y, rnd() < 0.5 ? p.furL : shade(p.fur, 0.8))
    }
    // stitched buckle on the baldric where it crosses the chest
    img.set(cx + 0.5 * S, Math.round(top + 4.6 * S), p.gold)
  }
  if (S >= 4) {
    for (let i = 0; i < 180 * S; i++) {
      const x = Math.floor(rnd() * 16 * S), y = Math.floor(rnd() * 16 * S)
      const u = img.get(x, y)
      if (u[3] === 0) continue
      img.set(x, y, shade(u, rnd() < 0.5 ? 0.93 : 1.07))
    }
  }
  img.outline()
  return img
}

// ─── HERO KNIGHT PLATE — the only silver icon: gorget, plackart, gold trim ──
const drawHeroKnight = (S) => {
  const rnd = mulberry32(7306)
  const img = new Img(16 * S, 16 * S)
  const cx = 8 * S
  const top = 3.6 * S, bot = 13.2 * S
  const halfW = 4.0 * S
  // steel pauldrons — two lames each, widest silhouette in the whole set
  for (const s of [-1, 1]) {
    img.rect(cx + s * halfW - (s > 0 ? 0.3 * S : 1.6 * S), top + 0.6 * S, 1.9 * S, 4.2 * S, p.steelDD)
    for (let k = 0; k < 2; k++) {
      const yy = top + 0.6 * S + k * 1.8 * S
      img.ellipse(cx + s * (halfW + 0.3 * S), yy + 0.6 * S, 1.5 * S, 1.2 * S, k ? p.steel : p.steelL)
    }
  }
  // breast: bright plate over a dark arming coat
  img.rect(cx - halfW, top + 0.8 * S, halfW * 2, bot - top - 0.8 * S, p.steelD)
  img.rect(cx - halfW + 0.5 * S, top + 1.2 * S, halfW * 2 - S, bot - top - 2.2 * S, p.steel)
  // gorget — high steel collar around the neck hole
  img.rect(cx - 1.6 * S, top, 3.2 * S, 1.3 * S, p.steelL)
  img.rect(cx - 1.0 * S, top, 2.0 * S, 0.6 * S, p.gap)
  // plackart — three riveted bands across the belly
  for (let l = 0; l < 3; l++) {
    const y = Math.round(top + (5.4 + l * 1.5) * S)
    img.rect(cx - halfW + 0.5 * S, y, halfW * 2 - S, 0.5 * S, p.steelD)
    if (S >= 2) for (const k of [-1, 1]) img.set(Math.round(cx + k * 2.6 * S), y, p.steelL)
  }
  // GOLD trim: collar edge, mid-line crest, hem
  img.rect(cx - 1.7 * S, top + 1.3 * S, 3.4 * S, 0.4 * S, p.gold)
  for (let y = Math.round(top + 1.8 * S); y < top + 5.2 * S; y++) img.set(cx, y, p.gold)
  img.rect(cx - halfW + 0.5 * S, bot - 1.0 * S, halfW * 2 - S, 0.5 * S, p.gold)

  if (S >= 2) {
    // plate sheen: a bright vertical catch-light left of the crest
    for (let y = Math.round(top + 1.6 * S); y < bot - 1.6 * S; y++) {
      if (at(img, cx - 2.2 * S, y)[3] > 0) img.set(cx - 2.2 * S, y, p.steelL)
      if (at(img, cx + halfW - 1.2 * S, y)[3] > 0 && y % 2 === 0) img.set(cx + halfW - 1.2 * S, y, p.steelDD)
    }
    img.set(cx - 0.4 * S, top + 0.3 * S, p.steelL) // gorget glint
  }
  if (S >= 4) {
    // brushed-metal streaks + rivet crowns + a red gem in the crest
    for (let i = 0; i < 150 * S; i++) {
      const x = Math.floor(rnd() * 16 * S), y = Math.floor(rnd() * 16 * S)
      const u = img.get(x, y)
      if (u[3] === 0) continue
      img.set(x, y, shade(u, rnd() < 0.5 ? 0.97 : 1.04))
    }
    img.ellipse(cx, top + 2.4 * S, 0.5 * S, 0.5 * S, hex('#c03434'))
    img.set(cx - 0.2 * S, top + 2.2 * S, hex('#f0a0a0'))
  }
  img.outline()
  return img
}

export const textures = [
  { name: 'item-armor-advent-light', wrap: false, authored4x: true, draw: adventArmor(7301, 1) },
  { name: 'item-armor-advent', wrap: false, authored4x: true, draw: adventArmor(7302, 2) },
  { name: 'item-armor-advent-pro', wrap: false, authored4x: true, draw: adventArmor(7303, 3) },
  { name: 'item-armor-hero-robe', wrap: false, authored4x: true, draw: drawHeroRobe },
  { name: 'item-armor-hero-leather', wrap: false, authored4x: true, draw: drawHeroLeather },
  { name: 'item-armor-hero-knight', wrap: false, authored4x: true, draw: drawHeroKnight }
]
