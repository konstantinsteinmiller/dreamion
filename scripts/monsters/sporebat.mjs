/**
 * SPORE BAT — a fast, erratic flying fungal bat-hybrid: a small bat
 * silhouette (body + membrane wings) but with a shriveled fungal-cap "head"
 * in place of a normal bat face, and thin trailing spore-wisps off the
 * wingtips. Sickly pale-violet/grey hide with faint bioluminescent glints.
 * Agile and small. Faces LEFT. The walk frame drops the wings into a
 * downstroke; the back frame folds the wings and hides the cap-face.
 */
import { Img, hex, shade, mix, mulberry32 } from '../lib/spritegen.mjs'

const MEMB = hex('#6a5a78')       // pale-violet wing membrane
const MEMB_D = hex('#463a52')     // shadowed membrane
const MEMB_L = hex('#8f7c9e')     // lit membrane
const BONE = hex('#9a8ca8')       // wing-finger bone struts
const HIDE = hex('#8a8290')       // sickly pale-grey body hide
const HIDE_D = hex('#5c5563')     // shadowed hide
const HIDE_L = hex('#aca4b6')     // lit hide
const CAP = hex('#c9a8d8')        // shriveled fungal-cap "head"
const CAP_D = hex('#8f6ea0')      // cap shadow / withered gills
const GLOW = hex('#9a4aff')       // bioluminescent violet glint
const GLOW_T = hex('#5affd0')     // faint teal glint
const WISP = hex('#5affd0')       // trailing spore-wisp
const OUT = [16, 12, 20, 255]     // dark violet-black outline

// One membrane wing: a fan of thin bone struts webbed with membrane,
// plus a couple of trailing spore-wisps off the tip.
const wing = (img, S, rx, ry, dir, span, wisps) => {
  const spread = 46
  const n = 4
  const tips = []
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1)
    const a = ((dir - spread / 2 + spread * t) * Math.PI) / 180
    const len = span * (0.7 + 0.3 * Math.sin(Math.PI * t)) * S
    const tx = rx + Math.cos(a) * len, ty = ry + Math.sin(a) * len
    tips.push([tx, ty])
  }
  // membrane panels between adjacent struts
  for (let i = 0; i < n - 1; i++) {
    img.tri(rx, ry, tips[i][0], tips[i][1], tips[i + 1][0], tips[i + 1][1], i % 2 ? MEMB : MEMB_D)
  }
  // bone struts + rim light on the leading edge
  for (let i = 0; i < n; i++) img.line(rx, ry, tips[i][0], tips[i][1], BONE, Math.max(1, Math.round(S)))
  img.line(rx, ry, tips[0][0], tips[0][1], MEMB_L, 1)
  if (wisps) {
    for (const [tx, ty] of [tips[0], tips[n - 1]]) {
      for (let k = 1; k <= 3; k++) img.set(tx + k * 0.8 * S, ty - k * 0.5 * S, k % 2 ? WISP : shade(WISP, 0.7))
    }
  }
}

const foldedWing = (img, S, rx, ry, dir) => {
  const spread = 20
  for (let i = 0; i < 3; i++) {
    const t = i / 2
    const a = ((dir - spread / 2 + spread * t) * Math.PI) / 180
    const len = 8 * (0.8 + 0.2 * Math.sin(Math.PI * t)) * S
    const tx = rx + Math.cos(a) * len, ty = ry + Math.sin(a) * len
    img.line(rx, ry, tx, ty, i % 2 ? MEMB : MEMB_D, Math.max(1, Math.round(S)))
  }
}

const draw = (walk, back) => (S) => {
  const W = 44 * S, H = 30 * S
  const img = new Img(W, H)
  const rnd = mulberry32(walk ? 5512 : back ? 5513 : 5511)
  const P = (x, y) => [x * S, y * S]

  const lRoot = P(19, 13), rRoot = P(23, 13)

  if (!back) {
    const lDir = walk ? 172 : 205
    const rDir = walk ? 8 : 335
    wing(img, S, ...rRoot, rDir, 15, true)
    wing(img, S, ...lRoot, lDir, 15, true)
  } else {
    foldedWing(img, S, ...rRoot, 96)
    foldedWing(img, S, ...lRoot, 84)
  }

  // ── small dangling clawed feet ──
  const sw = walk ? 1 * S : 0
  img.line(...P(20, 17), 19 * S - sw, 21 * S, HIDE_D, Math.max(1, Math.round(S)))
  img.line(...P(22, 17), 23 * S + sw, 21 * S, HIDE_D, Math.max(1, Math.round(S)))
  img.set(19 * S - sw, 21 * S, shade(BONE, 0.8))
  img.set(23 * S + sw, 21 * S, shade(BONE, 0.8))

  // ── small compact body ──
  img.ellipse(...P(21, 14), 5.5 * S, 5 * S, HIDE)
  img.ellipse(...P(21, 16.4), 4.4 * S, 2.6 * S, HIDE_D)   // belly-ish shadow
  img.ellipse(...P(20, 11.6), 4 * S, 2 * S, HIDE_L)       // lit back
  img.speckle(rnd, HIDE_D, 0.1, 16 * S, 11 * S, 26 * S, 18 * S)
  if (S >= 2) { img.set(...P(23.5, 13), GLOW); img.set(...P(19, 16), GLOW_T) } // faint bioluminescent glints

  if (!back) {
    // ── shriveled fungal-cap "head" instead of a bat face ──
    img.ellipse(...P(13.5, 12.5), 4.6 * S, 3.6 * S, CAP)
    img.ellipse(...P(13, 14), 4 * S, 1.8 * S, CAP_D)           // withered gill shadow underneath
    img.ellipse(...P(14, 10.6), 3.6 * S, 1.4 * S, mix(CAP, [255, 255, 255, 255], 0.2)) // lit cap crown
    // withered gill lines under the cap
    for (let i = 0; i < 4; i++) img.line(...P(10.5 + i * 1.4, 12.8), ...P(10.8 + i * 1.4, 14.2), CAP_D, 1)
    // small dark shriveled eye-pits (no true eyes)
    img.set(...P(12, 12), shade(CAP_D, 0.6))
    img.set(...P(15, 11.8), shade(CAP_D, 0.6))
    if (S >= 2) { img.set(...P(13.5, 10), GLOW); img.set(...P(11.4, 13.2), GLOW_T) }
    // small ears
    img.tri(...P(11, 10.2), ...P(11.6, 7.6), ...P(12.6, 10), CAP_D)
    img.tri(...P(15.4, 10), ...P(16.2, 7.8), ...P(16.6, 10.2), CAP_D)
  } else {
    // ── back view: rounded shriveled cap-back, no face ──
    img.ellipse(...P(15, 12.5), 4.6 * S, 4 * S, CAP_D)
    img.ellipse(...P(15, 10.4), 3.8 * S, 2 * S, CAP)
    img.speckle(rnd, CAP_D, 0.12, 11 * S, 9 * S, 19 * S, 16 * S)
    if (S >= 2) img.set(...P(15, 9.4), GLOW_T)
    img.line(...P(21, 16), ...P(21, 20), HIDE_D, 1) // spine hint
  }

  img.outline(OUT)
  return img
}

export const sprites = [
  { name: 'monster-sporebat', draw: draw(false, false) },
  { name: 'monster-sporebat-walk', draw: draw(true, false) },
  { name: 'monster-sporebat-back', draw: draw(false, true) }
]
