/**
 * PROFESSION FLAG BANNERS — ultra-high-fidelity pixel-art heraldic cloth banners
 * for the Dreamion town houses. Each is an OPAQUE vertical banner texture
 * (W=22 × H=36) UV-mapped straight onto a flat banner plane: a coloured cloth
 * field with vertical fold shading + a woven speckle texture + gold/iron bands
 * and a hemmed border, bearing a large, bold, high-contrast trade emblem.
 *
 * Standalone. Run from the project root:
 *   node scripts/gen-flags.mjs            # all 13 flags
 *   node scripts/gen-flags.mjs smithy     # only names matching a substring
 *
 * Writes name.png / name.2x.png / name.4x.png into public/images/dream/.
 *
 * Because the whole canvas is opaque, `Img.outline()` can't contour the emblem
 * against the cloth, so every emblem is drawn on its OWN transparent layer,
 * outlined there, then composited onto the cloth — that dark cutout contour is
 * what makes each emblem read at a glance from across the town square.
 */
import { Img, hex, shade, mix, mulberry32, saveSprite } from './lib/spritegen.mjs'

// ─── Banner canvas (vertical / portrait) ────────────────────────────────────
const W = 22, H = 36

// ─── Shared emblem palette ──────────────────────────────────────────────────
const SILVER = hex('#c6ccd4'), SILVER_L = hex('#eef2f7'), SILVER_D = hex('#828a94')
const IRON = hex('#a2a8b0'), IRON_L = hex('#d8dde3'), IRON_D = hex('#666c74')
const GOLD = hex('#e0bb4c'), GOLD_L = hex('#f7e590'), GOLD_D = hex('#9c7822')
const WHITE = hex('#f4f1e8'), CREAM = hex('#d8d2c2')
const WOOD = hex('#8a5a2c'), WOOD_D = hex('#5e3c18'), WOOD_L = hex('#a5713a')
const RED = hex('#b23a34'), RED_L = hex('#d9615a'), RED_D = hex('#7e2822')
const GEM_R = hex('#d84a4a'), GEM_B = hex('#4a8ad8'), GEM_G = hex('#4ad88a')
const OUTLINE = [24, 18, 14, 255]

// ─── Metallic band / hem trims (per flag) ───────────────────────────────────
const trims = {
  gold: { m: hex('#cfa63f'), l: hex('#f2dd86'), d: hex('#7d5e1c') },
  iron: { m: hex('#aeb4bc'), l: hex('#e4e8ee'), d: hex('#565c65') },
  dark: { m: hex('#3a3026'), l: hex('#5a4c3a'), d: hex('#1a140f') },
}

// ─── Scaled drawing helpers bound to an Img + scale S ───────────────────────
const gfx = (im, S) => {
  const px = (n) => Math.max(1, Math.round(n * S))
  return {
    R: (x, y, w, h, c) => im.rect(Math.round(x * S), Math.round(y * S), px(w), px(h), c),
    P: (x, y, c) => im.rect(Math.round(x * S), Math.round(y * S), Math.max(1, Math.round(S)), Math.max(1, Math.round(S)), c),
    E: (x, y, rx, ry, c) => im.ellipse(x * S, y * S, rx * S, ry * S, c),
    T: (ax, ay, bx, by, cx, cy, c) => im.tri(ax * S, ay * S, bx * S, by * S, cx * S, cy * S, c),
    L: (x0, y0, x1, y1, c, t = 1) => im.line(x0 * S, y0 * S, x1 * S, y1 * S, c, Math.max(1, Math.round(t * S))),
  }
}

// A four-point sparkle star, for gems and polished metal.
const sparkle = (g, x, y, sc = 1) => {
  g.R(x - 0.4 * sc, y - 1.6 * sc, 0.8 * sc, 3.2 * sc, WHITE)
  g.R(x - 1.6 * sc, y - 0.4 * sc, 3.2 * sc, 0.8 * sc, WHITE)
  g.R(x + 1 * sc, y - 1 * sc, 0.7 * sc, 0.7 * sc, WHITE)
  g.R(x - 1.6 * sc, y + 1 * sc, 0.6 * sc, 0.6 * sc, WHITE)
}

// ════════════════════════════════════════════════════════════════════════════
//  EMBLEMS — each draws onto a transparent layer; centred near x=11, upper 2/3
// ════════════════════════════════════════════════════════════════════════════

// TAVERN — foaming pewter tankard
const emTavern = (g, S) => {
  // handle (behind, right)
  g.R(15, 13, 2, 2, SILVER_D); g.R(16.4, 13.5, 1.7, 6.6, SILVER_D); g.R(15, 18.5, 2, 2, SILVER_D)
  // mug body
  g.R(5.5, 12, 9, 11, SILVER)
  g.R(5.5, 12, 2.4, 11, SILVER_L)
  g.R(12.1, 12, 2.4, 11, SILVER_D)
  g.R(5.5, 12, 9, 1, SILVER_L)              // top rim
  g.R(5.5, 16, 9, 1, SILVER_D); g.R(5.5, 20, 9, 1, SILVER_D)  // rings
  g.R(6.4, 13, 7.2, 1.6, hex('#dd9e34'))    // ale under foam
  // foam overflowing the top
  g.E(7.5, 11.2, 2.3, 1.9, WHITE); g.E(10.6, 10.3, 2.8, 2.2, WHITE); g.E(13.2, 11.1, 2.2, 1.8, WHITE)
  g.E(6.1, 12.4, 1.5, 1.4, WHITE); g.E(14.3, 12.6, 1.4, 1.3, WHITE)
  g.E(10.6, 9.8, 2.2, 1, WHITE); g.E(10.6, 12, 2.4, 0.8, CREAM)
  g.R(6.1, 14, 0.9, 2, WHITE); g.R(13.6, 15, 0.9, 1.6, WHITE)   // foam drips
  if (S >= 2) {
    for (const rx of [6.5, 9, 11.5, 13.5]) { g.R(rx, 16, 0.7, 0.7, SILVER_L); g.R(rx, 20, 0.7, 0.7, SILVER_L) }
    g.R(7, 13.4, 0.7, 0.7, hex('#ffcf6a'))                       // ale sparkle
    g.E(9, 9.5, 0.8, 0.7, WHITE); g.E(12.4, 9.7, 0.7, 0.6, WHITE) // foam bubbles
  }
}

// SMITHY — crossed hammers over an anvil
const emSmithy = (g, S) => {
  // anvil
  g.R(4, 17, 12, 2.4, IRON); g.R(4, 17, 12, 1, IRON_L)          // top face
  g.T(4, 17, 1.4, 18, 4, 20, IRON)                              // horn
  g.R(6.5, 19.4, 9, 1.6, IRON_D)                                // step
  g.R(7.5, 20.5, 7, 2, IRON_D)                                  // waist
  g.R(5, 22.5, 10, 2.4, IRON); g.R(5, 24.4, 10, 0.8, IRON_D)    // foot
  // crossed hammers
  g.L(14.5, 16.5, 6.5, 8, WOOD, 1.6)                            // handle A
  g.R(4.3, 6.2, 4, 3, IRON); g.R(4.3, 6.2, 4, 1, IRON_L); g.R(4.3, 8.2, 4, 1, IRON_D)
  g.L(7.5, 16.5, 15.5, 8, WOOD, 1.6)                            // handle B
  g.R(13.7, 6.2, 4, 3, IRON); g.R(13.7, 6.2, 4, 1, IRON_L); g.R(13.7, 8.2, 4, 1, IRON_D)
  if (S >= 2) {
    g.R(10.8, 12, 0.9, 0.9, WOOD_D)                             // cross rivet
    g.R(5.4, 7, 0.7, 0.7, IRON_L); g.R(14.8, 7, 0.7, 0.7, IRON_L)
    g.R(5, 17.5, 10, 0.6, IRON_L)                               // face shine
  }
}

// ARMORY — knight's shield with crossed swords behind
const emArmory = (g, S) => {
  // crossed swords behind
  g.L(5, 22, 17, 7, SILVER, 1.4)
  g.L(17, 22, 5, 7, SILVER, 1.4)
  g.R(16.3, 6.4, 1.4, 1.4, SILVER_L); g.R(4.3, 6.4, 1.4, 1.4, SILVER_L)  // tips
  g.R(3.6, 21.6, 3, 1, GOLD); g.R(15.4, 21.6, 3, 1, GOLD)                 // guards
  g.E(4.2, 23.6, 1, 1, GOLD); g.E(17.8, 23.6, 1, 1, GOLD)                 // pommels
  // shield (front)
  g.R(6, 11, 10, 7, RED)
  g.T(6, 18, 16, 18, 11, 24, RED)
  g.R(6, 11, 2, 7, RED_L); g.T(6, 18, 8, 18, 8, 20.5, RED_L)              // lit left
  g.R(14, 11, 2, 7, RED_D); g.T(14, 18, 16, 18, 13, 21, RED_D)           // shade right
  g.R(6, 11, 10, 1, RED_L)                                                // top rim
  // heraldic cross
  g.R(10.2, 11, 1.6, 10.5, GOLD)
  g.R(6, 14, 10, 1.6, GOLD)
  if (S >= 2) {
    for (const [rx, ry] of [[6.5, 11.6], [14.5, 11.6], [6.5, 16.8]]) g.R(rx, ry, 0.7, 0.7, GOLD_L)
    g.R(10.4, 14.9, 1, 1, GOLD_L)                              // cross boss
    g.R(15.6, 8, 0.6, 3, SILVER_L)                             // blade shine
  }
}

// ALCHEMIST — bubbling round-bottom flask
const emAlchemist = (g, S) => {
  const GLASS = hex('#bfe3dd'), GLASS_L = hex('#eafaf6'), GLASS_D = hex('#7fb8b0')
  const LIQ = hex('#3fbf5a'), LIQ_L = hex('#8ef0a0'), LIQ_D = hex('#238f3e')
  // neck + lip
  g.R(9.4, 8, 3.2, 5, GLASS); g.R(9.4, 8, 1.1, 5, GLASS_L); g.R(11.5, 8, 1.1, 5, GLASS_D)
  g.R(8.8, 7.2, 4.4, 1.4, GLASS_L)
  // round bulb
  g.E(11, 18, 5.6, 5.6, GLASS)
  g.E(11, 19.4, 4.6, 3.9, LIQ)                                  // liquid
  g.E(11, 18.4, 4.6, 1, LIQ_L)                                  // surface
  g.E(12, 21, 3, 2, LIQ_D)                                      // deep shade
  g.E(8.2, 15.8, 1.2, 2.4, GLASS_L)                             // glass shine
  // bubbles
  g.E(11, 15, 0.9, 0.9, GLASS_L); g.E(10, 13, 0.8, 0.8, GLASS_L); g.E(12, 11, 0.7, 0.7, GLASS_L)
  g.E(10.5, 19.5, 0.8, 0.8, LIQ_L); g.E(12, 18, 0.6, 0.6, LIQ_L)
  if (S >= 2) {
    g.E(11.4, 9.6, 0.7, 0.6, GLASS_L); g.E(9.4, 20.5, 0.6, 0.6, LIQ_L)
    g.R(13, 22.5, 0.7, 0.7, LIQ_D)
    sparkle(g, 8, 15.5, 0.6)
  }
}

// JEWELER — faceted diamond, sparkling
const emJeweler = (g, S) => {
  const GEM = hex('#57cfe0'), GEML = hex('#c9fbff'), GEMD = hex('#2f8ea8'), GEMR = hex('#8fe6f2')
  g.R(7, 10, 8, 3.2, GEM)                                       // crown block
  g.T(7, 10, 5, 13.2, 7, 13.2, GEM); g.T(15, 10, 17, 13.2, 15, 13.2, GEM)
  g.T(5, 13.2, 17, 13.2, 11, 24, GEM)                          // pavilion
  g.R(7, 10, 8, 1.4, GEML)                                      // table (lit)
  g.T(5, 13.2, 11, 13.2, 11, 24, GEML)                         // lit left pavilion
  g.T(11, 13.2, 17, 13.2, 11, 24, GEMD)                        // shaded right pavilion
  // facet ridge lines
  g.L(5, 13.2, 11, 24, GEMD); g.L(17, 13.2, 11, 24, GEMD); g.L(11, 13.2, 11, 24, GEMR)
  g.L(8, 13.2, 10.2, 24, GEMD); g.L(14, 13.2, 11.8, 24, GEMD)
  g.L(7, 10, 5, 13.2, GEMD); g.L(15, 10, 17, 13.2, GEML)
  g.L(9, 10, 8, 13.2, GEMD); g.L(13, 10, 14, 13.2, GEMD)
  g.R(5, 13, 12, 0.8, GEML)                                     // girdle
  sparkle(g, 8.5, 9)
  if (S >= 2) { sparkle(g, 13.5, 15, 0.7); g.R(9, 11, 0.7, 0.7, WHITE) }
}

// TRADER — coin purse with a stack of coins
const emTrader = (g, S) => {
  const LEA = hex('#8a5a2c'), LEAD = hex('#5e3c18'), LEAL = hex('#b07d3e'), STR = hex('#caa25a')
  g.E(10, 18, 5, 5.2, LEA)                                      // bag
  g.E(10, 20, 4.6, 3.4, LEAD)                                   // bottom shade
  g.E(8.8, 16.4, 3, 2, LEAL)                                    // lit upper-left
  g.E(10, 14.5, 3, 1.6, LEAD)                                   // neck gather
  g.R(7.5, 13, 5, 1.4, STR)                                     // drawstring
  g.R(7.2, 12, 1, 2.3, STR); g.R(12.8, 12, 1, 2.3, STR)
  g.E(10, 18.5, 2.3, 2.3, GOLD); g.E(10, 18.1, 2, 1, GOLD_L)    // coin emblem
  // coin stack (front)
  for (const cy of [23, 21.7, 20.4]) { g.E(14.5, cy, 3, 1.3, GOLD); g.E(14.5, cy - 0.35, 3, 0.6, GOLD_L) }
  if (S >= 2) {
    g.R(9.4, 17.8, 0.8, 0.8, GOLD_L)
    g.R(8.6, 15.4, 0.7, 0.7, LEAL)
    for (const cy of [20.4, 21.7, 23]) g.R(13.4, cy - 0.3, 0.6, 0.6, GOLD_D)
  }
}

// COURTHOUSE — balanced scales of justice
const emCourthouse = (g, S) => {
  const M = GOLD, ML = GOLD_L, MD = GOLD_D
  g.R(10.4, 7.5, 1.4, 13, M); g.R(10.4, 7.5, 0.7, 13, ML)      // post
  g.E(11, 6.8, 1.6, 1.6, M); g.E(11, 6.5, 1.2, 0.9, ML)        // knob
  g.R(4, 10, 14, 1.3, M); g.R(4, 10, 14, 0.6, ML)              // beam
  g.E(4, 10.6, 0.9, 0.9, MD); g.E(18, 10.6, 0.9, 0.9, MD)      // beam ends
  g.R(8, 20.5, 6, 1.4, M); g.R(9, 21.9, 4, 1.2, M); g.R(8, 20.5, 6, 0.6, ML)  // base
  // chains + pans
  g.L(4.4, 11, 3, 14.6, MD); g.L(4.4, 11, 5.8, 14.6, MD)
  g.L(17.6, 11, 16.2, 14.6, MD); g.L(17.6, 11, 19, 14.6, MD)
  g.E(4.4, 15.2, 2.8, 1.2, M); g.E(4.4, 14.9, 2.8, 0.6, ML)
  g.E(17.6, 15.2, 2.8, 1.2, M); g.E(17.6, 14.9, 2.8, 0.6, ML)
  if (S >= 2) {
    for (const t of [0.4, 0.75]) {
      g.E(4.4 + (3 - 4.4) * t, 11 + 3.6 * t, 0.55, 0.55, ML)
      g.E(4.4 + (5.8 - 4.4) * t, 11 + 3.6 * t, 0.55, 0.55, ML)
    }
    g.R(10.7, 12.5, 0.7, 0.7, ML)
  }
}

// BARRACKS — crossed swords
const emBarracks = (g, S) => {
  g.L(5, 23, 16.5, 6.5, SILVER, 2.2)
  g.L(17, 23, 5.5, 6.5, SILVER, 2.2)
  g.L(5.7, 23, 17, 6.9, SILVER_L, 1); g.L(16.3, 23, 5, 6.9, SILVER_L, 1)   // edge shine
  g.E(16.6, 6.3, 1.2, 1.2, SILVER_L); g.E(5.4, 6.3, 1.2, 1.2, SILVER_L)    // tips
  g.R(3.4, 20.6, 4, 1.2, GOLD); g.R(14.6, 20.6, 4, 1.2, GOLD)             // guards
  g.R(4.2, 21.6, 1.4, 2.6, WOOD); g.R(16.4, 21.6, 1.4, 2.6, WOOD)         // grips
  g.E(4, 24.2, 1.3, 1.3, GOLD); g.E(18, 24.2, 1.3, 1.3, GOLD)            // pommels
  if (S >= 2) {
    g.E(4, 24.2, 0.7, 0.7, GOLD_L); g.E(18, 24.2, 0.7, 0.7, GOLD_L)
    g.R(3.6, 20.8, 0.7, 0.7, GOLD_L); g.R(17.7, 20.8, 0.7, 0.7, GOLD_L)
  }
}

// MAYOR — jewelled crown
const emMayor = (g, S) => {
  g.R(5, 17, 12, 3, GOLD); g.R(5, 17, 12, 1, GOLD_L); g.R(5, 19, 12, 1, GOLD_D)  // band
  const pts = [[5, 11.5], [8.2, 10], [11, 8.6], [13.8, 10], [17, 11.5]]
  for (const [px, py] of pts) {
    g.T(px - 1.9, 17, px + 1.9, 17, px, py, GOLD)
    g.T(px - 1.9, 17, px, py, px - 0.3, py + 0.4, GOLD_L)       // lit left face
    g.T(px + 0.6, py + 0.5, px + 1.9, 17, px + 1.3, 15, GOLD_D) // right shade
  }
  const gems = [GEM_B, GEM_R, GEM_B, GEM_R, GEM_B]
  pts.forEach(([px, py], i) => g.E(px, py + 0.9, 1, 1, gems[i]))  // tip jewels
  g.E(8, 18.4, 1, 1, GEM_B); g.E(11, 18.4, 1.3, 1.3, GEM_R); g.E(14, 18.4, 1, 1, GEM_B)  // band jewels
  if (S >= 2) {
    g.R(10.5, 18, 0.7, 0.7, WHITE); g.R(7.6, 18.1, 0.5, 0.5, WHITE)
    pts.forEach(([px, py]) => g.R(px - 0.3, py + 0.5, 0.5, 0.5, WHITE))
    g.R(6, 17.4, 0.6, 0.6, GOLD_L); g.R(15, 17.4, 0.6, 0.6, GOLD_L)
  }
}

// FARM — bound wheat sheaf
const emFarm = (g, S) => {
  const WH = hex('#e2ba48'), WHL = hex('#f6dd86'), WHD = hex('#a8842a'), TIE = hex('#8a5a2c')
  const stalks = [-3, -2, -1, 0, 1, 2, 3]
  for (const k of stalks) {
    const topx = 11 + k * 1.9, topy = 7 + Math.abs(k) * 0.7
    g.L(11 + k * 0.3, 22, topx, topy, WH, 1)
    for (let s = 0; s < 4; s++) {                                // grain head
      const gy = topy + s * 1.4, gx = topx - k * 0.12 * s
      g.E(gx, gy, 1, 1.4, WH); g.E(gx - 0.4, gy, 0.5, 1, WHL); g.E(gx + 0.5, gy, 0.5, 1, WHD)
    }
  }
  // binding
  g.R(8.5, 16, 5, 2.6, TIE); g.R(8.5, 16, 5, 0.8, WOOD_L); g.R(8.5, 18, 5, 0.8, WOOD_D)
  g.R(10.5, 15.5, 1.6, 3.4, TIE); g.R(10.5, 15.5, 0.7, 3.4, WOOD_L)   // knot
  if (S >= 2) {
    for (const k of stalks) { const topx = 11 + k * 1.9, topy = 7 + Math.abs(k) * 0.7; g.R(topx, topy - 0.5, 0.6, 0.6, WHL) }
    g.R(9, 16.6, 0.7, 0.7, WOOD_L)
  }
}

// ESTATE — fleur-de-lis
const emEstate = (g, S) => {
  // central petal
  g.T(11, 6, 8.9, 14, 13.1, 14, GOLD)
  g.R(10.2, 12, 1.6, 8, GOLD)
  // side petals
  g.E(8, 13, 2.3, 3.6, GOLD); g.T(8.6, 10.4, 10.6, 14, 8.6, 15.6, GOLD)
  g.E(14, 13, 2.3, 3.6, GOLD); g.T(13.4, 10.4, 11.4, 14, 13.4, 15.6, GOLD)
  g.E(6.6, 14.6, 1.1, 1.7, GOLD_D); g.E(15.4, 14.6, 1.1, 1.7, GOLD_D)  // curl tips
  // crossbar band
  g.R(7.4, 15.2, 7.2, 1.9, GOLD); g.R(7.4, 15.2, 7.2, 0.7, GOLD_L); g.R(7.4, 16.4, 7.2, 0.6, GOLD_D)
  // footed base
  g.R(9.6, 19, 2.8, 1.4, GOLD)
  g.T(11, 22, 8.8, 18.2, 13.2, 18.2, GOLD)
  // shading (light UL)
  g.R(10.2, 12, 0.8, 8, GOLD_L); g.T(11, 6, 9.6, 12, 11, 12, GOLD_L)
  g.R(12, 12.5, 1, 6.5, GOLD_D)
  if (S >= 2) {
    g.R(10.6, 7.5, 0.6, 3, GOLD_L)
    g.R(10.9, 19.3, 0.6, 0.6, GOLD_L)
    g.E(8, 12.4, 0.6, 0.9, GOLD_L); g.E(14, 12.4, 0.5, 0.8, GOLD_D)
  }
}

// PRISON — padlock and chain
const emPrison = (g, S) => {
  const IR = hex('#9aa0a8'), IRL = hex('#cfd4da'), IRD = hex('#666c74'), K = hex('#1c2026')
  // shackle arc (upper semicircle stroke)
  const cx = 11, cy = 12, r = 2.9
  for (let a = Math.PI; a <= 2 * Math.PI + 0.01; a += 0.1) {
    const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r
    g.E(x, y, 1, 1, a < 1.5 * Math.PI ? IRL : IR)              // left half lit
  }
  g.R(8.5, 12, 1.7, 3, IR); g.R(13, 12, 1.7, 3, IR)            // shackle legs
  g.R(8.5, 12, 0.7, 3, IRL)
  // lock body
  g.R(6.5, 14.5, 9, 8, IR)
  g.R(6.5, 14.5, 9, 1.4, IRL)
  g.R(6.5, 20.6, 9, 1.9, IRD)
  g.R(13.5, 14.5, 2, 8, IRD)
  // keyhole
  g.E(11, 17.4, 1.2, 1.4, K); g.R(10.4, 18, 1.2, 3, K)
  // chain draped across the bottom
  for (let i = 0; i < 4; i++) {
    const lx = 4.6 + i * 4.3
    g.E(lx, 24.8, 1.3, 1, IR); g.E(lx, 24.8, 0.7, 0.5, IRD)
  }
  if (S >= 2) {
    g.R(7.2, 15.2, 0.9, 0.9, IRL); g.R(11.5, 12.3, 0.7, 2.5, IRL)
    for (let i = 0; i < 4; i++) g.R(4.6 + i * 4.3 - 0.3, 24.1, 0.6, 0.6, IRL)
  }
}

// MAGE — arcane sigil: a pentagram star inside a runed circle, gem at its heart
const emMage = (g, S) => {
  const ARC = hex('#8f7fd8'), ARC_L = hex('#c9bdff'), ARC_D = hex('#57489c')
  const cx = 11, cy = 15.5, R = 6.6
  const pt = (i) => {
    const a = (-90 + i * 72) * (Math.PI / 180)
    return [cx + Math.cos(a) * R, cy + Math.sin(a) * R]
  }
  // runed circle — a gold ring of discrete rune ticks rather than a smooth line,
  // so it still reads as "arcane" and not just "a hoop" at 22px wide
  for (let a = 0; a < Math.PI * 2 - 0.01; a += 0.13) {
    const x = cx + Math.cos(a) * (R + 1.5), y = cy + Math.sin(a) * (R + 1.5)
    g.E(x, y, 0.55, 0.55, a > Math.PI * 0.5 && a < Math.PI * 1.5 ? GOLD_D : GOLD)
  }
  for (let i = 0; i < 8; i++) { // rune ticks radiating off the ring
    const a = (i / 8) * Math.PI * 2 + 0.39
    g.R(cx + Math.cos(a) * (R + 2.4) - 0.35, cy + Math.sin(a) * (R + 2.4) - 0.35, 0.7, 0.7, GOLD_L)
  }
  // pentagram — connect every 2nd vertex (0→2→4→1→3→0)
  const order = [0, 2, 4, 1, 3, 0]
  for (let i = 0; i < 5; i++) {
    const [ax, ay] = pt(order[i]), [bx, by] = pt(order[i + 1])
    g.L(ax, ay, bx, by, ARC, 1.4)
  }
  // lit upper-left limbs / shaded lower-right limbs (baked light, top-LEFT key)
  {
    const [ax, ay] = pt(0), [bx, by] = pt(3)
    g.L(ax, ay, bx, by, ARC_L, 1.2)
    const [dx0, dy0] = pt(2), [dx1, dy1] = pt(4)
    g.L(dx0, dy0, dx1, dy1, ARC_D, 1.2)
  }
  // star tips picked out in gold so the silhouette punches
  for (let i = 0; i < 5; i++) {
    const [x, y] = pt(i)
    g.E(x, y, 0.95, 0.95, GOLD)
    g.E(x - 0.25, y - 0.25, 0.45, 0.45, GOLD_L)
  }
  // gem at the heart of the sigil
  g.E(cx, cy, 1.7, 1.7, GEM_B)
  g.E(cx - 0.4, cy - 0.5, 0.8, 0.8, hex('#bcd8ff'))
  g.E(cx + 0.7, cy + 0.8, 0.7, 0.7, hex('#2f5e9e'))
  if (S >= 2) {
    sparkle(g, cx, 6.2, 0.75)                                  // apex flare
    sparkle(g, 5.4, 21.6, 0.5); sparkle(g, 16.6, 21.6, 0.5)    // lower motes
    g.E(cx - 0.6, cy - 0.9, 0.4, 0.4, WHITE)                   // gem specular
    for (let i = 0; i < 5; i++) { const [x, y] = pt(i); g.R(x - 0.25, y - 1.5, 0.5, 0.7, GOLD_L) }
  }
}

// ════════════════════════════════════════════════════════════════════════════
//  BANNER — the cloth field (fold shading + weave + bands + hem) + emblem
// ════════════════════════════════════════════════════════════════════════════
const banner = (cfg) => (S) => {
  const w = W * S, h = H * S
  const img = new Img(w, h)
  const rnd = mulberry32(cfg.seed)
  const base = hex(cfg.cloth)
  const one = Math.max(1, Math.round(S))

  // solid cloth field
  img.rect(0, 0, w, h, base)

  // vertical cloth-fold shading + gentle upper-left light gradient
  const folds = cfg.folds ?? 4
  for (let x = 0; x < w; x++) {
    const f = 1 + 0.16 * Math.sin((x / (w - 1)) * Math.PI * folds - 0.4) - 0.05
    for (let y = 0; y < h; y++) {
      const grad = 1 - (y / (h - 1)) * 0.08
      img.set(x, y, shade(img.get(x, y), f * grad))
    }
  }

  // woven-cloth speckle texture
  img.speckle(rnd, shade(base, 0.86), 0.12)
  img.speckle(rnd, mix(base, [255, 255, 255, 255], 0.16), 0.07)
  // subtle horizontal weave threads
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (((x + y) & 3) === 0) img.set(x, y, shade(img.get(x, y), 0.96))

  // top & bottom metallic bands
  const T = trims[cfg.trim]
  const bandH = Math.round(3 * S)
  const drawBand = (yTop) => {
    img.rect(0, yTop, w, bandH, T.m)
    img.rect(0, yTop, w, one, T.l)
    img.rect(0, yTop + bandH - one, w, one, T.d)
    for (let x = Math.round(2 * S); x < w - 2 * S; x += Math.round(4 * S)) img.rect(x, yTop + one, one, one, T.l)  // studs
  }
  drawBand(Math.round(2 * S))
  drawBand(h - Math.round(2 * S) - bandH)

  // hemmed border (dark edge all round + thin metallic inset frame)
  img.rect(0, 0, w, one, T.d); img.rect(0, h - one, w, one, T.d)
  img.rect(0, 0, one, h, T.d); img.rect(w - one, 0, one, h, T.d)
  const ins = one
  img.rect(ins, ins, w - 2 * ins, one, T.m); img.rect(ins, h - ins - one, w - 2 * ins, one, T.m)
  img.rect(ins, ins, one, h - 2 * ins, T.m); img.rect(w - ins - one, ins, one, h - 2 * ins, T.m)

  // emblem on its own transparent layer → dark cutout contour → composite
  const em = new Img(w, h)
  cfg.emblem(gfx(em, S), S)
  em.outline(OUTLINE)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const c = em.get(x, y)
    if (c[3] > 0) img.set(x, y, c)
  }
  return img
}

// ─── The thirteen flags ─────────────────────────────────────────────────────
const FLAGS = [
  { name: 'flag-tavern', cloth: '#b0762c', trim: 'gold', seed: 4101, emblem: emTavern },
  { name: 'flag-smithy', cloth: '#33475e', trim: 'iron', seed: 4102, emblem: emSmithy },
  { name: 'flag-armory', cloth: '#565b62', trim: 'iron', seed: 4103, emblem: emArmory },
  { name: 'flag-alchemist', cloth: '#1f6b5e', trim: 'gold', seed: 4104, emblem: emAlchemist },
  { name: 'flag-jeweler', cloth: '#55308a', trim: 'gold', seed: 4105, emblem: emJeweler },
  { name: 'flag-trader', cloth: '#2f6b34', trim: 'gold', seed: 4106, emblem: emTrader },
  { name: 'flag-courthouse', cloth: '#26407a', trim: 'gold', seed: 4107, emblem: emCourthouse },
  { name: 'flag-barracks', cloth: '#9e2630', trim: 'gold', seed: 4108, emblem: emBarracks },
  { name: 'flag-mayor', cloth: '#7a2a3a', trim: 'gold', seed: 4109, emblem: emMayor },
  { name: 'flag-farm', cloth: '#5a7a2e', trim: 'gold', seed: 4110, emblem: emFarm },
  { name: 'flag-estate', cloth: '#6e2436', trim: 'gold', seed: 4111, emblem: emEstate },
  { name: 'flag-prison', cloth: '#4a5560', trim: 'dark', seed: 4112, emblem: emPrison },
  { name: 'flag-mage', cloth: '#2e2560', trim: 'gold', seed: 4113, emblem: emMage },
]

// ─── Runner ─────────────────────────────────────────────────────────────────
const filter = process.argv[2]
const chosen = FLAGS.filter((f) => !filter || f.name.includes(filter))
let total = 0
for (const f of chosen) {
  saveSprite(f.name, banner(f))
  total++
}
console.log(`\n${total} flag banner(s) generated.`)
