/**
 * FUNGAL MATRIARCH — the floor-11 (Hollow Bloom) arena BOSS. A huge, ancient
 * fungal queen: a towering, hunched matriarchal mushroom-humanoid hybrid — a
 * massive flared cap/hood looming over a gaunt elongated torso, trailing
 * gnarled root-tendrils in place of legs, glowing spore-sacs along her sides,
 * a deep violet/maroon cap laced with sickly bioluminescent teal veins.
 * Boss-scale, unmistakably bigger and more dramatic than the regular fodder
 * (myconiteKnight). Faces LEFT (hood/face low-front). The walk frame ripples
 * the root-tendrils and sways the cap; the back frame is the hood's flared
 * underside from behind, a spine of root-tendrils, no face.
 */
import { Img, hex, shade, mix, mulberry32 } from '../lib/spritegen.mjs'

const CAP = hex('#5a2a4a')        // deep violet-maroon cap
const CAP_D = hex('#381a30')      // shadowed cap underside
const CAP_DD = shade(hex('#381a30'), 0.65)
const CAP_L = hex('#7e3f68')      // lit cap crown
const VEIN = hex('#5affd0')       // bioluminescent teal vein
const VEIN_D = hex('#2f8f74')
const FLESH = hex('#8a7658')      // gaunt fungal-flesh torso
const FLESH_D = hex('#5a4a38')
const FLESH_DD = shade(hex('#5a4a38'), 0.68)
const FLESH_L = hex('#ac9878')
const ROOT = hex('#4e4230')       // gnarled root-tendrils
const ROOT_D = hex('#2e2618')
const ROOT_L = hex('#7a6a4a')
const SAC = hex('#9a4aff')        // glowing violet spore-sac
const SAC_D = hex('#5a3a7c')
const SAC_T = hex('#5affd0')      // teal spore-sac (alternating)
const EYE = hex('#9a4aff')        // deep-set violet glowing eyes
const EYE_C = hex('#e0c6ff')
const MAW = hex('#1a0e18')        // dark maw void
const OUT = [16, 8, 14, 255]      // deep violet-black outline

// A glowing spore-sac hanging off the flank, teal or violet.
const sporeSac = (img, S, x, y, r, core, rim) => {
  img.ellipse(x * S, y * S, r * S, r * 1.2 * S, rim)
  img.ellipse(x * S, (y - r * 0.15) * S, r * 0.55 * S, r * 0.7 * S, core)
  if (S >= 2) img.set(x * S, (y - r * 0.4) * S, mix(core, [255, 255, 255, 255], 0.4))
}

// A gnarled root-tendril trailing down from the hem, with a teal-vein glint.
const tendril = (img, S, x0, y0, dx, len, sway) => {
  const segs = 6
  let px = x0 * S, py = y0 * S
  for (let i = 1; i <= segs; i++) {
    const t = i / segs
    const nx = (x0 + dx * t + Math.sin(t * Math.PI * 2 + sway) * 1.2) * S
    const ny = (y0 + len * t) * S
    img.line(px, py, nx, ny, i % 2 ? ROOT : ROOT_D, Math.max(2, Math.round((3 - t * 1.4) * S)))
    if (i % 2 === 0) img.set(nx, ny, VEIN_D)
    px = nx; py = ny
  }
  img.set(px, py, shade(ROOT_L, 1.1))
}

const draw = (walk, back) => (S) => {
  const W = 68 * S, H = 72 * S
  const img = new Img(W, H)
  const rnd = mulberry32(walk ? 9212 : back ? 9213 : 9211)
  const P = (x, y) => [x * S, y * S]
  const sway = walk ? 0.9 : 0

  // ═══ TRAILING GNARLED ROOT-TENDRILS instead of legs (drawn first, behind) ═══
  const tips = [[22, 46, -3], [28, 47, 1], [34, 47, 4], [40, 46, 7], [46, 45, -2]]
  for (let i = 0; i < tips.length; i++) {
    const [tx, ty, dx] = tips[i]
    tendril(img, S, tx, ty, dx, 18 + (i % 2) * 3, sway * (i % 2 ? 1 : -1))
  }
  img.ellipse(...P(34, 47), 20 * S, 4 * S, ROOT_D)   // root-mass skirt hem

  // ═══ GLOWING SPORE-SACS along the sides ═══
  sporeSac(img, S, 14, 36, 3.4, SAC, SAC_D)
  sporeSac(img, S, 54, 34, 3.2, SAC_T, VEIN_D)
  sporeSac(img, S, 10, 26, 2.6, SAC_T, VEIN_D)
  sporeSac(img, S, 57, 24, 2.8, SAC, SAC_D)

  // ═══ GAUNT ELONGATED TORSO, hunched forward ═══
  img.ellipse(...P(34, 30), 15 * S, 16 * S, FLESH)
  img.ellipse(...P(28, 18), 12 * S, 9 * S, FLESH)          // hunched upper-back mass
  img.ellipse(...P(35, 38), 13 * S, 6 * S, FLESH_D)        // shadowed lower gut
  img.ellipse(...P(30, 12), 11 * S, 3 * S, FLESH_L)        // lit shoulder crest
  img.speckle(rnd, FLESH_D, 0.1, 18 * S, 12 * S, 50 * S, 44 * S)
  img.speckle(rnd, FLESH_L, 0.05, 20 * S, 12 * S, 48 * S, 24 * S)
  // gaunt rib/sinew lines
  for (let i = 0; i < 4; i++) img.line(...P(23, 22 + i * 3.4), ...P(45, 20 + i * 3.4), FLESH_D, 1)

  // ═══ FAR ARM (behind) — thin, clawed, hangs low ═══
  const armSw = walk ? 2 * S : 0
  img.line(...P(48, 20), 56 * S, 34 * S + armSw, FLESH_D, Math.max(2, Math.round(3.4 * S)))
  for (let k = 0; k < 3; k++) img.line(56 * S, 34 * S + armSw, 56 * S + (k - 1) * 1.8 * S, 39 * S + armSw, ROOT, Math.max(1, Math.round(S)))

  if (!back) {
    // ═══ MASSIVE FLARED CAP/HOOD looming over the head, veined ═══
    img.ellipse(...P(24, 8), 24 * S, 11 * S, CAP)
    img.ellipse(...P(24, 4), 22 * S, 6 * S, CAP_L)           // lit crown
    img.ellipse(...P(22, 13), 20 * S, 5 * S, CAP_D)          // shadowed underside/hood-flare
    img.ellipse(...P(20, 16), 16 * S, 3 * S, CAP_DD)         // deep hood shadow over the brow
    img.speckle(rnd, CAP_D, 0.12, 3 * S, 3 * S, 48 * S, 18 * S)
    img.speckle(rnd, CAP_L, 0.06, 4 * S, 2 * S, 46 * S, 9 * S)
    // teal veins running through the cap
    for (const [ax, ay, bx, by] of [[6, 10, 20, 5], [16, 12, 30, 4], [28, 11, 42, 6]]) {
      img.line(...P(ax, ay), ...P(bx, by), VEIN_D, Math.max(1, Math.round(S)))
      if (S >= 2) img.line(...P(ax + 0.5, ay - 0.4), ...P(bx + 0.5, by - 0.4), VEIN, 1)
    }
    // ragged flared hood edge
    for (let i = 0; i < 10; i++) {
      const hx = 3 + i * 4.4
      img.tri(...P(hx, 12), ...P(hx + 1.5, 15.6 + (i % 3) * 0.8), ...P(hx + 3, 12), i % 2 ? CAP_D : CAP)
    }

    // ── gaunt face low under the hood, deep-set glowing eyes, dark maw ──
    img.ellipse(...P(14, 17), 6.5 * S, 5.6 * S, FLESH)
    img.ellipse(...P(13, 20), 5.5 * S, 2.8 * S, FLESH_D)
    img.ellipse(...P(14.5, 14), 5 * S, 2 * S, FLESH_L)
    img.ellipse(...P(11.5, 16), 1.7 * S, 1.5 * S, EYE)
    img.set(...P(11.5, 16), EYE_C)
    img.ellipse(...P(16, 15.6), 1.5 * S, 1.3 * S, EYE)
    img.set(...P(16, 15.6), EYE_C)
    if (S >= 2) { img.set(...P(12, 16.4), shade(EYE, 0.7)); img.set(...P(16.4, 16), shade(EYE, 0.7)) }
    img.tri(...P(7, 19), ...P(15, 18.4), ...P(15, 21), MAW)
    if (S >= 2) img.line(...P(7.5, 19.4), ...P(14, 19), shade(MAW, 1.6), 1)
  } else {
    // ═══ BACK VIEW: flared hood underside from behind + tendril spine, no face ═══
    img.ellipse(...P(28, 8), 24 * S, 11 * S, CAP_D)
    img.ellipse(...P(28, 5), 22 * S, 5 * S, CAP)
    img.ellipse(...P(28, 3), 18 * S, 3 * S, CAP_L)
    img.speckle(rnd, CAP_D, 0.14, 6 * S, 2 * S, 50 * S, 14 * S)
    for (const [ax, ay, bx, by] of [[10, 8, 24, 3], [22, 9, 36, 4], [34, 8, 46, 5]]) {
      img.line(...P(ax, ay), ...P(bx, by), VEIN_D, Math.max(1, Math.round(S)))
      if (S >= 2) img.line(...P(ax + 0.5, ay - 0.4), ...P(bx + 0.5, by - 0.4), VEIN, 1)
    }
    for (let i = 0; i < 10; i++) {
      const hx = 6 + i * 4.4
      img.tri(...P(hx, 12), ...P(hx + 1.5, 15.2 + (i % 3) * 0.8), ...P(hx + 3, 12), i % 2 ? CAP_DD : CAP_D)
    }
    // rounded back-of-skull mass under the hood, no face
    img.ellipse(...P(28, 17), 6.5 * S, 6 * S, FLESH_D)
    img.ellipse(...P(28, 14), 5.5 * S, 2.6 * S, FLESH)
    // spine of root-knots running down the back
    const spine = [[34, 17], [35, 25], [33, 33], [35, 40]]
    for (let i = 0; i < spine.length - 1; i++) {
      img.line(...P(...spine[i]), ...P(...spine[i + 1]), ROOT, Math.max(2, Math.round(2.6 * S)))
      if (S >= 2) img.line(...P(spine[i][0] + 0.6, spine[i][1]), ...P(spine[i + 1][0] + 0.6, spine[i + 1][1]), ROOT_L, 1)
    }
    img.speckle(rnd, FLESH_DD, 0.08, 18 * S, 12 * S, 50 * S, 44 * S)
  }

  img.outline(OUT)
  return img
}

export const sprites = [
  { name: 'monster-fungalmatriarch', draw: draw(false, false) },
  { name: 'monster-fungalmatriarch-walk', draw: draw(true, false) },
  { name: 'monster-fungalmatriarch-back', draw: draw(false, true) }
]
