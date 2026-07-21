/**
 * ICE GOLEM — the Frozen Waste's boss: a giant assembled from raw glacier
 * blocks — translucent blue-white ice slabs with visible internal fracture
 * planes, hoarfrost dusting every edge, icicles hanging from the arms and
 * jaw, and a freezing CYAN CORE shining out of the chest. Boss-scale biped.
 * Faces LEFT. Walk frame swings the block fists; back frame is stacked ice
 * slabs + icicle fringe over a spine of frost — no eyes, no core window.
 */
import { Img, hex, shade, mix, mulberry32 } from '../lib/spritegen.mjs'

const ICE = hex('#9cc2dd')       // glacier ice
const ICE_D = hex('#5f89ad')     // shadowed ice
const ICE_DD = hex('#3c5c7e')    // deep ice shadow
const ICE_L = hex('#cfe6f4')     // lit facet
const FROST = hex('#f0f8ff')     // hoarfrost dust
const CRACK = hex('#7fb2d8')     // internal fracture plane
const CORE = hex('#3ae0e8')      // freezing core
const CORE_C = hex('#d8ffff')    // core centre
const OUT = [30, 48, 68, 255]

// an icicle hanging from (x,y)
const icicle = (img, S, x, y, len) => {
  const P = (a, b) => [a * S, b * S]
  img.tri(...P(x - 0.7, y), ...P(x, y + len), ...P(x + 0.7, y), ICE_L)
  if (S >= 2) img.line(...P(x - 0.2, y), ...P(x - 0.1, y + len * 0.7), FROST, 1)
}

const draw = (walk, back) => (S) => {
  const W = 52 * S, H = 46 * S
  const img = new Img(W, H)
  const rnd = mulberry32(walk ? 5511 : back ? 5512 : 5510)
  const P = (x, y) => [x * S, y * S]
  const sh = walk ? 1.8 * S : 0

  // ── blocky glacier legs (each a stack of two slabs) ──
  const leg = (x, c, swing) => {
    img.rect(x + swing, 30 * S, 9 * S, 8 * S, c)                       // thigh slab
    img.rect(x - 0.6 * S + swing, 37.6 * S, 10 * S, 7 * S, shade(c, 0.9)) // shin slab, offset
    img.rect(x + swing, 30 * S, 2.2 * S, 7.6 * S, ICE_L)               // lit facet
    img.line(x + swing, 37.8 * S, x + 9 * S + swing, 37.8 * S, FROST, 1) // frost on the slab joint
    img.rect(x - 1.2 * S + swing, 43.2 * S, 12 * S, 2.4 * S, ICE_DD)   // foot slab
    if (S >= 2) img.line(x + 2 * S + swing, 32 * S, x + 6 * S + swing, 35 * S, CRACK, 1) // internal fracture
  }
  leg(29 * S, ICE_D, -sh)
  leg(14 * S, ICE, sh)

  // ── torso: a hunched mass of stacked, faceted slabs ──
  img.ellipse(...P(27, 23), 15 * S, 12 * S, ICE)
  img.ellipse(...P(19, 15), 9.5 * S, 8 * S, ICE)             // shoulder block
  img.ellipse(...P(36, 16), 8.5 * S, 7.5 * S, ICE_D)         // far shoulder
  img.ellipse(...P(27, 30), 12 * S, 4.6 * S, ICE_D)
  // hard facet planes (straight lit/shadow edges — it's cut ice, not flesh)
  img.tri(...P(15, 12), ...P(27, 10), ...P(24, 16), ICE_L)
  img.tri(...P(30, 12), ...P(41, 15), ...P(33, 19), mix(ICE_L, ICE, 0.5))
  img.tri(...P(18, 24), ...P(26, 21), ...P(23, 29), mix(ICE, ICE_D, 0.4))
  // internal fracture planes glinting inside the ice
  img.line(...P(20, 14), ...P(26, 20), CRACK, Math.max(1, Math.round(S * 0.8)))
  img.line(...P(31, 17), ...P(36, 24), CRACK, Math.max(1, Math.round(S * 0.8)))
  img.line(...P(24, 25), ...P(30, 30), CRACK, Math.max(1, Math.round(S * 0.7)))
  if (S >= 2) { img.line(...P(21, 15), ...P(25, 19), FROST, 1); img.line(...P(32, 18), ...P(35, 22), FROST, 1) }
  img.speckle(rnd, FROST, 0.07, 11 * S, 9 * S, 44 * S, 33 * S)   // hoarfrost dust
  img.speckle(rnd, ICE_D, 0.09, 12 * S, 12 * S, 44 * S, 34 * S)

  // ── the freezing CORE in the chest (front only) ──
  if (!back) {
    img.ellipse(...P(24, 21), 4 * S, 4.2 * S, ICE_DD)        // core well
    img.ellipse(...P(24, 21), 2.8 * S, 3 * S, CORE)
    img.ellipse(...P(23.6, 20.4), 1.4 * S, 1.5 * S, CORE_C)
    // radiating frost rays off the core
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2 + 0.5
      img.line(...P(24 + Math.cos(a) * 4.4, 21 + Math.sin(a) * 4.4), ...P(24 + Math.cos(a) * 6.4, 21 + Math.sin(a) * 6.4), CORE, 1)
    }
  } else {
    // back: a spine of rime-crusted ridge plates instead
    for (let i = 0; i < 4; i++) {
      img.tri(...P(25 + i * 2.2, 12 + i * 4), ...P(27 + i * 2.2, 9.6 + i * 4), ...P(29 + i * 2.2, 12.4 + i * 4), i % 2 ? ICE_L : FROST)
    }
  }

  // ── far arm: a hanging slab with icicles ──
  const armSw = walk ? 2.2 * S : 0
  img.line(...P(39, 18), 45 * S, 30 * S + armSw, ICE_DD, Math.max(4, Math.round(5.5 * S)))
  img.rect(41.5 * S, 30 * S + armSw, 7.5 * S, 6.5 * S, ICE_D)      // block fist
  img.rect(41.5 * S, 30 * S + armSw, 2 * S, 6 * S, mix(ICE_L, ICE_D, 0.5))
  icicle(img, S, 43, 36.5 + armSw / S, 2.6)
  icicle(img, S, 46.5, 36.5 + armSw / S, 3.4)

  if (!back) {
    // ── head: an angular ice boulder with a frozen crown ──
    img.ellipse(...P(15, 12), 6 * S, 5.2 * S, ICE)
    img.tri(...P(10, 9.5), ...P(19, 8), ...P(16, 13), ICE_L)   // crown facet
    // crown shards
    img.tri(...P(11.5, 8), ...P(10.8, 4.6), ...P(13.5, 7.8), ICE_L)
    img.tri(...P(15.5, 7.4), ...P(16.4, 3.8), ...P(17.8, 7.6), FROST)
    img.tri(...P(18.6, 8.4), ...P(20.4, 5.6), ...P(20.6, 8.8), ICE)
    // deep-set glacial eyes under a frost brow
    img.rect(9.6 * S, 10.4 * S, 8 * S, 1 * S, ICE_DD)
    img.ellipse(...P(11.8, 11.8), 1.4 * S, 1.2 * S, ICE_DD)
    img.ellipse(...P(11.8, 11.8), 0.9 * S, 0.7 * S, CORE)
    img.ellipse(...P(15.8, 11.6), 1.3 * S, 1.1 * S, ICE_DD)
    img.ellipse(...P(15.8, 11.6), 0.8 * S, 0.6 * S, CORE)
    if (S >= 2) { img.set(...P(11.8, 11.5), CORE_C); img.set(...P(15.8, 11.3), CORE_C) }
    // jaw slab with an icicle "beard"
    img.rect(9.5 * S, 14 * S, 8.5 * S, 2.2 * S, ICE_D)
    img.line(...P(9.6, 14.1), ...P(17.8, 14.1), FROST, 1)
    icicle(img, S, 10.5, 16, 2.6)
    icicle(img, S, 12.5, 16, 3.6)
    icicle(img, S, 14.5, 16, 2.2)
    icicle(img, S, 16.5, 16, 3)
    // ── near arm: raised block fist, frost-rimmed ──
    img.line(...P(21, 18), 8 * S - armSw, 30 * S, ICE, Math.max(4, Math.round(6.5 * S)))
    img.rect(3.5 * S - armSw, 29.5 * S, 9.5 * S, 8 * S, ICE)
    img.rect(3.5 * S - armSw, 29.5 * S, 2.4 * S, 7.4 * S, ICE_L)
    img.line(3.5 * S - armSw, 29.7 * S, 12.8 * S - armSw, 29.7 * S, FROST, 1)
    if (S >= 2) img.line(5.5 * S - armSw, 31 * S, 10 * S - armSw, 35 * S, CRACK, 1)
    icicle(img, S, 6 - armSw / S, 37.3, 3.2)
    icicle(img, S, 9.5 - armSw / S, 37.3, 2.4)
  } else {
    // ── back view: stacked slab skull-back + icicle fringe, no eyes ──
    img.ellipse(...P(16, 12), 5.6 * S, 5 * S, ICE_D)
    img.tri(...P(12, 9), ...P(20, 8), ...P(17, 13), mix(ICE, ICE_D, 0.5))
    img.tri(...P(12.5, 7.8), ...P(12, 4.8), ...P(14.4, 7.6), ICE)
    img.tri(...P(16.5, 7.2), ...P(17.4, 4), ...P(18.8, 7.4), ICE_L)
    img.line(...P(11, 14.5), ...P(20.5, 14.5), FROST, 1)
    icicle(img, S, 13, 14.6, 2.4)
    icicle(img, S, 17, 14.6, 3)
    img.speckle(rnd, FROST, 0.1, 11 * S, 8 * S, 22 * S, 16 * S)
    // near arm from behind
    img.line(...P(21, 18), 9 * S - armSw, 30 * S, ICE_D, Math.max(4, Math.round(6.5 * S)))
    img.rect(4.5 * S - armSw, 29.5 * S, 9.5 * S, 8 * S, ICE_D)
  }

  img.outline(OUT)
  return img
}

export const sprites = [
  { name: 'monster-icegolem', draw: draw(false, false) },
  { name: 'monster-icegolem-walk', draw: draw(true, false) },
  { name: 'monster-icegolem-back', draw: draw(false, true) }
]
