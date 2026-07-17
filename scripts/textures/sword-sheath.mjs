/**
 * SWORD-SHEATH — the scabbard worn at the hip when a melee weapon is EQUIPPED
 * but not drawn (third-person avatar). A leather scabbard with the sword's hilt
 * (pommel + grip + crossguard) protruding from the throat at the TOP, a couple of
 * metal suspension bands, and a metal chape at the tip.
 *
 * GEOMETRY CONTRACT (the rig plane hangs DOWN from a belt pivot, ~0.16 × 0.62):
 * a TALL vertical cutout at 20 × 64 base (S=1), hilt at the TOP, chape at the
 * BOTTOM. Structural silhouette scales with S; fine detail (stitches, band rivets,
 * fuller-less grip wrap) stays texel-sized behind `if (S >= 2)` / `if (S >= 4)`.
 *
 * Palette matches `weapon-sword` (steel #c8ccd6, gold #c8a050, grip #5a3a1e) so
 * the protruding hilt reads as the same sword the avatar draws, over a tan leather
 * scabbard (the `leather` family). `wrap:false` cutout, `authored4x`.
 */
import { Img, hex, mulberry32 } from '../lib/spritegen.mjs'

// sword hilt (mirror weapon-sword) — steel throat/chape, gold guard/pommel, wrapped grip
const steel = hex('#c8ccd6'), steelL = hex('#eef0f6'), steelD = hex('#8a8e9a')
const gold = hex('#c8a050'), goldL = hex('#e6c878'), goldD = hex('#98702a')
const grip = hex('#5a3a1e'), gripD = hex('#3a2412')
// leather scabbard body — tan hide with a lit flank and a shadowed edge
const hide = hex('#7a4e28'), hideD = hex('#4f3116'), hideL = hex('#9a6a38'), hideDD = hex('#3a2410')
const CONTOUR = [18, 14, 10, 255]

// Region boundaries in BASE (S=1) texels.
const POMMEL = 4 // pommel centre
const GRIP0 = 6, GRIP1 = 13 // wrapped grip
const GUARD = 14 // crossguard row
const THROAT = 17 // scabbard mouth (metal locket)
const CHAPE = 57 // leather ends / metal chape begins
const CX = 10 // silhouette centre column

// Half-width of the scabbard body as a function of base-y (gentle taper to the chape).
const hwBody = (y) => {
  if (y < THROAT) return 0
  if (y < 22) { const t = (y - THROAT) / (22 - THROAT); return 4.6 + 0.4 * t } // locket flare
  if (y < CHAPE) { const t = (y - 22) / (CHAPE - 22); return 5.0 - 1.7 * t } // taper 5.0 → 3.3
  const t = (y - CHAPE) / 6; return 3.3 * Math.max(0, 1 - t * 0.7) // chape pinch
}

const drawSheath = (S) => {
  const W = 20 * S, H = 64 * S
  const img = new Img(W, H)
  const rnd = mulberry32(51987)
  const cx = CX * S
  const R = (x, y, w, h, c) => img.rect(Math.round(x * S), Math.round(y * S), Math.max(1, Math.round(w * S)), Math.max(1, Math.round(h * S)), c)

  // ── the protruding HILT (top) ───────────────────────────────────────────
  // pommel (gold disc)
  img.ellipse(cx, POMMEL * S, 2.4 * S, 2.2 * S, gold)
  img.ellipse((CX - 0.6) * S, (POMMEL - 0.5) * S, 1.0 * S, 0.9 * S, goldL) // glint
  // wrapped grip
  R(CX - 1.4, GRIP0, 2.8, GRIP1 - GRIP0, grip)
  R(CX - 1.4, GRIP0, 1.0, GRIP1 - GRIP0, gripD) // shaded left of grip? keep near edge
  // crossguard (gold bar, wider than the scabbard mouth)
  R(CX - 4.2, GUARD, 8.4, 2.0, gold)
  R(CX - 4.2, GUARD + 1.4, 8.4, 0.8, goldD)

  // ── the leather SCABBARD body with cylindrical form shading ──────────────
  // light from the upper-left: left rim lit, right rim shadowed → reads round.
  for (let y = THROAT * S; y < H; y++) {
    const yb = y / S
    const hw = hwBody(yb) * S
    if (hw <= 0) continue
    const inChape = yb >= CHAPE
    let base = inChape ? steel : hide
    let lite = inChape ? steelL : hideL
    let dark = inChape ? steelD : hideD
    for (let x = Math.round(cx - hw); x <= Math.round(cx + hw); x++) {
      const nx = (x - cx) / hw
      let c = base
      if (nx < -0.4) c = lite
      else if (nx > 0.5) c = dark
      img.set(x, y, c)
    }
  }

  // metal LOCKET (scabbard mouth) — a steel band right under the crossguard
  for (let y = THROAT * S; y < (THROAT + 2.4) * S; y++) {
    const hw = hwBody(y / S) * S
    for (let x = Math.round(cx - hw); x <= Math.round(cx + hw); x++) {
      const nx = (x - cx) / hw
      img.set(x, y, nx < -0.4 ? steelL : nx > 0.5 ? steelD : steel)
    }
  }

  // two suspension BANDS across the leather
  for (const by of [27, 42]) {
    for (let y = by * S; y < (by + 2) * S; y++) {
      const hw = hwBody(y / S) * S
      for (let x = Math.round(cx - hw); x <= Math.round(cx + hw); x++) {
        const nx = (x - cx) / hw
        img.set(x, y, nx < -0.4 ? goldL : nx > 0.5 ? goldD : gold)
      }
    }
  }

  if (S >= 2) {
    // grip wrap cross-hatch
    for (let y = GRIP0; y < GRIP1; y += 2) { R(CX - 1.4, y, 2.8, 0.5, gripD) }
    // a seam line running down the leather (slightly right of centre)
    for (let y = (THROAT + 3) * S; y < CHAPE * S; y++) { if (hwBody(y / S) > 0) img.set(Math.round(cx + 1.2 * S), y, hideDD) }
    // rivets on each band
    for (const by of [27, 42]) { img.set(Math.round(cx - 3 * S), Math.round((by + 1) * S), goldD); img.set(Math.round(cx + 3 * S), Math.round((by + 1) * S), goldD) }
    // pommel rivet + guard bevel highlight
    img.set(cx, Math.round(POMMEL * S), goldL)
    R(CX - 4.2, GUARD, 8.4, 0.5, goldL)
  }

  if (S >= 4) {
    // stitched edge down both sides of the leather + subtle hide grain speckle
    for (let y = (THROAT + 3) * S; y < CHAPE * S; y += 2) {
      const hw = hwBody(y / S) * S
      img.set(Math.round(cx - hw + 1), y, hideL)
      img.set(Math.round(cx + hw - 1), y, hideDD)
    }
    for (let i = 0; i < 90 * S; i++) {
      const x = Math.floor(rnd() * W), y = Math.floor(rnd() * H)
      const u = img.get(x, y)
      if (!u || u[3] === 0) continue
      if (u[0] > 150) continue // leave metal/gold bright
      img.set(x, y, rnd() < 0.5 ? hideD : hideL)
    }
  }

  img.outline(CONTOUR)
  return img
}

export const textures = [{ name: 'sword-sheath', wrap: false, authored4x: true, draw: drawSheath }]
