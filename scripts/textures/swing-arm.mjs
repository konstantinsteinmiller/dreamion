/**
 * SWING-ARM — the side-view sword arm for the 2.5D swing rig (third-person
 * avatar + AI sprites). Built to hang DOWN from a shoulder pivot at the top:
 * the red tunic sleeve / upper arm at the TOP, a bare skin forearm in the
 * middle, and a fist gripping at the BOTTOM, so the rig's shoulder rotation
 * sweeps the whole arm through the cut.
 *
 * GEOMETRY CONTRACT (do not change — the rig plane is 0.2 × 0.62): a TALL
 * vertical cutout at a 24 × 64 base (S=1), shoulder at top, fist centred at the
 * bottom. Structural silhouette scales with S; fine detail (seams, folds,
 * knuckle creases, stitches) stays texel-sized and is gated behind
 * `if (S >= 2)` / `if (S >= 4)`.
 *
 * Palette matches the `npc` body sprite: the default villager wears the red
 * coat (V_CLOTHS[3] = #7c2c2c / #571b1b) over skin V_SKINS[0] (#eab98c /
 * #d19a6b), so the sleeve red and forearm skin read as the same character.
 * `wrap:false` cutout, `authored4x`.
 */
import { Img, hex, mulberry32 } from '../lib/spritegen.mjs'

// npc tunic red (coat) — sleeve; + a lit maroon for form light
const sleeve = hex('#7c2c2c'), sleeveD = hex('#571b1b'), sleeveL = hex('#a5433f')
// npc skin (V_SKINS[0]) — forearm + fist; + a lifted highlight
const skin = hex('#eab98c'), skinD = hex('#d19a6b'), skinL = hex('#f7d3ac')
const skinDD = hex('#b07f52') // deep crease between fingers
const CONTOUR = [16, 12, 10, 255]

// Region boundaries in BASE (S=1) texels. Everything below multiplies by S.
const HEM = 29 // sleeve red ends / forearm begins
const WRIST = 48 // forearm ends / fist begins
const CX = 12 // silhouette centre column (grip stays centred for the rig)

// Half-width of the limb silhouette as a function of base-y. A rounded shoulder
// cap at the top, a gently tapering sleeve, a slimmer forearm pinching to the
// wrist, then a rounded fist. Structural → returned in base texels, scaled by S.
const hwBase = (y) => {
  if (y < 3 || y > 60) return 0
  if (y < 8) { const t = (y - 3) / 5; return 6.1 * Math.sqrt(Math.max(0, 1 - (1 - t) * (1 - t))) } // shoulder cap
  if (y < 27) { const t = (y - 8) / 19; return 6.0 - 1.1 * t } // sleeve taper 6.0→4.9
  if (y < HEM) return 5.3 // cuff/hem flare
  if (y < 46) { const t = (y - HEM) / (46 - HEM); return 4.4 - 1.3 * t } // forearm 4.4→3.1
  if (y < WRIST) return 3.0 // wrist pinch
  const dy = (y - 54) / 6.2; return 5.7 * Math.sqrt(Math.max(0, 1 - dy * dy)) // fist ellipse
}

const drawArm = (S) => {
  const W = 24 * S, H = 64 * S
  const img = new Img(W, H)
  const rnd = mulberry32(74213)
  const cx = CX * S

  // ── base body with cylindrical form shading ─────────────────────────────
  // light comes from the upper-LEFT: left rim lit, centre base, right rim in
  // shadow, so the round limb reads as a tube rather than a flat strip.
  for (let y = 0; y < H; y++) {
    const yb = y / S
    const hw = hwBase(yb) * S
    if (hw <= 0) continue
    let base, lite, dark
    if (yb < HEM) { base = sleeve; lite = sleeveL; dark = sleeveD }
    else { base = skin; lite = skinL; dark = skinD }
    for (let x = Math.round(cx - hw); x <= Math.round(cx + hw); x++) {
      const nx = (x - cx) / hw // -1 (left) .. 1 (right)
      let c = base
      if (nx < -0.42) c = lite
      else if (nx > 0.5) c = dark
      img.set(x, y, c)
    }
  }

  // sleeve/skin junction — a 1px darker cuff line where the red hem overlaps
  {
    const y = Math.round((HEM - 1) * S)
    for (let x = Math.round(cx - 5.3 * S); x <= Math.round(cx + 5.3 * S); x++) img.set(x, y, sleeveD)
  }

  // ── fist knuckles: a row of four gripping knuckles across the top of the
  //    fist with dark creases between the fingers, reading as a hand wrapped
  //    around a vertical hilt. Structural bumps × S; creases texel-thin. ──
  const knuckY = 51 * S
  const knuckX = [8.6, 10.5, 12.4, 14.3]
  for (const kx of knuckX) {
    img.ellipse(kx * S, knuckY, 1.15 * S, 1.15 * S, skin)
    img.ellipse((kx - 0.4) * S, (knuckY - 0.5 * S), 0.55 * S, 0.55 * S, skinL) // knuckle glint
  }
  // thumb wrapping on the near (left) side
  img.ellipse(7.4 * S, 55 * S, 1.7 * S, 2.2 * S, skin)
  img.ellipse(6.9 * S, 54 * S, 0.8 * S, 1.0 * S, skinL)

  if (S >= 2) {
    // sleeve: shoulder seam + two fold shadows + a faint centre crease light
    for (let x = Math.round(cx - 4.6 * S); x <= Math.round(cx + 4.6 * S); x++) img.set(x, 7 * S, sleeveD) // shoulder seam
    for (let y = 12 * S; y < 26 * S; y += 4 * S) { // vertical fold shadow, left of centre
      img.set(cx - 2.4 * S, y, sleeveD); img.set(cx - 2.4 * S, y + 1, sleeveD)
    }
    for (let y = 13 * S; y < 25 * S; y += 5 * S) img.set(cx + 1.4 * S, y, sleeveL) // centre crease highlight
    // hem tuck shadow just above the forearm
    for (let x = Math.round(cx - 4.4 * S); x <= Math.round(cx + 2 * S); x++) img.set(x, (HEM - 3) * S, sleeveD)
    // forearm: a tendon highlight + a soft wrist shadow
    for (let y = 31 * S; y < 45 * S; y++) img.set(cx - 0.8 * S, y, skinL)
    for (let x = Math.round(cx - 2.6 * S); x <= Math.round(cx + 2.6 * S); x++) img.set(x, 46 * S, skinD) // wrist shade
    // fist: finger-separation creases dropping from between the knuckles
    for (const gx of [7.6, 9.5, 11.4, 13.3, 15.2]) {
      img.set(gx * S, 52 * S, skinDD); img.set(gx * S, 53 * S, skinDD)
    }
    // subtle woven-cloth speckle on the sleeve (texel noise, deterministic)
    for (let y = 5 * S; y < HEM * S; y++) for (let x = Math.round(cx - 5 * S); x <= Math.round(cx + 5 * S); x++) {
      if (img.get(x, y)[3] > 0 && rnd() < 0.06) img.set(x, y, sleeveD)
    }
  }

  if (S >= 4) {
    // dotted stitch line down the sleeve seam side, individual finger tips, a
    // brighter nail glint, and micro fold-shadows — marks absent at S<4.
    for (let y = 9 * S; y < 26 * S; y += 3) img.set(cx - 4.4 * S, y, sleeveL) // stitched seam
    for (const gx of [7.6, 9.5, 11.4, 13.3, 15.2]) img.set(gx * S, 54 * S, skinDD) // deeper finger gaps
    for (const kx of knuckX) img.set((kx - 0.6) * S, (knuckY - 1) * S, skinL) // nail glints
    img.set(6.6 * S, 53.5 * S, skinL) // thumbnail glint
    for (let y = 33 * S; y < 44 * S; y += 3) img.set(cx + 2.3 * S, y, skinD) // forearm shadow micro-dashes
  }

  img.outline(CONTOUR)
  return img
}

export const textures = [{ name: 'swing-arm', wrap: false, authored4x: true, draw: drawArm }]
