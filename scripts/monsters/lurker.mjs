/**
 * LURKER — an amphibious swamp predator (Gothic-2 flavour): a hunched,
 * semi-upright bipedal amphibian with a greenish-brown scaly hide, a wide
 * toothy maw, big dark eyes, a spiny dorsal frill running down the back and
 * tail, webbed clawed hands, powerful hind legs and a thick balancing tail.
 * Faces left, head low-forward, tail trailing back. Menacing.
 */
import { Img, hex, shade, mix, mulberry32 } from '../lib/spritegen.mjs'

const HIDE = hex('#4a6a44')     // scaly swamp hide
const HIDE_D = hex('#2e4a2c')   // shadowed hide
const HIDE_DD = shade(hex('#2e4a2c'), 0.7) // deep shadow
const HIDE_L = hex('#6a8a5a')   // lit hide
const SHEEN = hex('#9ec888')    // wet sheen highlight
const BELLY = hex('#a6a862')    // sickly pale underbelly
const FIN = hex('#3c5a38')      // dorsal frill base
const FIN_L = hex('#7fae6a')    // frill edge light
const FIN_WARM = hex('#8a5a4a') // warm membrane between spines
const EYE = hex('#e8c24a')      // amber eye
const TEETH = hex('#e8e0c8')
const MOUTH = hex('#1c140e')
const CLAW = hex('#d8ccb0')
const OUT = [18, 28, 16, 255]   // dark green-black outline

const draw = (walk, back) => (S) => {
  const W = 36 * S, H = 40 * S
  const img = new Img(W, H)
  const rnd = mulberry32(walk ? 3312 : back ? 3313 : 3311)
  const P = (x, y) => [x * S, y * S]

  // ── thick balancing tail (behind, trailing to high x) ──
  const tail = [[22, 26], [27, 27], [31, 30], [34, 34]]
  for (let i = 0; i < tail.length - 1; i++) {
    const [x0, y0] = tail[i], [x1, y1] = tail[i + 1]
    const th = (7 - i * 1.6)
    img.line(...P(x0, y0), ...P(x1, y1), HIDE, Math.max(2, Math.round(th * S)))
    img.line(...P(x0, y0 - th * 0.35), ...P(x1, y1 - th * 0.35), HIDE_L, 1)
  }

  // ── back (far-side) hind leg — powerful, bent ──
  const sh = walk ? 2 * S : 0
  const hindLeg = (hx, c, swing) => {
    img.line(hx, 24 * S, hx + 1 * S, 31 * S, c, Math.max(3, Math.round(5 * S))) // thigh
    img.line(hx + 1 * S, 31 * S, hx - 3 * S + swing, 38 * S, c, Math.max(3, Math.round(4 * S))) // shin
    // webbed foot with claws on the ground
    const fx = hx - 3 * S + swing
    img.ellipse(fx - 1 * S, 38.5 * S, 4 * S, 1.8 * S, shade(c, 0.9))
    for (let k = 0; k < 3; k++) img.line(fx - 3 * S + k * 2 * S, 39 * S, fx - 4 * S + k * 2 * S, 39.8 * S, CLAW, Math.max(1, Math.round(S)))
  }
  hindLeg(22 * S, HIDE_D, -sh)

  // ── hunched torso (leans forward-left) ──
  img.ellipse(...P(17, 22), 8 * S, 9 * S, HIDE)          // bulky chest/belly
  if (!back) img.ellipse(...P(15, 25), 6 * S, 6.5 * S, BELLY) // pale underbelly
  else img.ellipse(...P(17, 24), 6 * S, 6 * S, HIDE_D)   // shadowed lower back
  img.ellipse(...P(19, 16), 7 * S, 6 * S, HIDE)          // shoulders/nape
  img.ellipse(...P(20, 13), 6 * S, 3.4 * S, HIDE_L)      // lit upper back
  img.speckle(rnd, HIDE_D, 0.14, 9 * S, 9 * S, 27 * S, 32 * S)   // scales
  img.speckle(rnd, HIDE_L, 0.07, 12 * S, 9 * S, 26 * S, 22 * S)  // sheen scales
  img.speckle(rnd, mix(BELLY, HIDE_L, 0.4), 0.10, 10 * S, 22 * S, 20 * S, 33 * S)

  // ── neck sweeping down-left to the head ──
  img.line(...P(14, 15), ...P(10, 11), HIDE, Math.max(4, Math.round(6 * S)))
  img.line(...P(14, 13), ...P(10, 9), HIDE_L, Math.max(1, Math.round(1.5 * S)))

  // ── dorsal frill: spines from crown down back + tail ──
  const ridge = [[9, 6.5], [12, 8], [15.5, 9.5], [19, 11], [22, 14], [24, 18], [25.5, 22], [28, 26], [31, 29.5], [34, 33.5]]
  // low membrane webbing between the spines (subtle warm-olive base)
  for (let i = 0; i < ridge.length - 1; i++) {
    const [ax, ay] = ridge[i], [bx, by] = ridge[i + 1]
    img.tri(...P(ax, ay), ...P((ax + bx) / 2, ay - 1.6), ...P(bx, by), mix(FIN, FIN_WARM, 0.35))
  }
  // tall sharp spines pointing up-and-back
  for (let i = 0; i < ridge.length - 1; i++) {
    const [ax, ay] = ridge[i], [bx, by] = ridge[i + 1]
    const mx = (ax + bx) / 2, my = (ay + by) / 2
    const h = 5.2 - i * 0.42
    img.tri(...P(mx - 1.1, my), ...P(mx + 0.8, my - h), ...P(mx + 1.1, my), i % 2 ? FIN : shade(FIN, 0.82))
    img.line(...P(mx - 1.1, my), ...P(mx + 0.8, my - h), FIN_L, 1) // lit leading edge
  }

  // ── front (near-side) hind leg ──
  hindLeg(16 * S, HIDE, sh)

  if (!back) {
    // ── head (front-left), broad flat amphibian skull ──
    img.ellipse(...P(9, 10), 6 * S, 4.6 * S, HIDE)
    img.ellipse(...P(9, 12), 5.4 * S, 2.6 * S, HIDE_L)   // lit cheek
    img.ellipse(...P(6.5, 12.5), 4.6 * S, 2.4 * S, HIDE) // blunt snout
    // wide toothy maw
    img.tri(...P(2, 12.5), ...P(11, 11.5), ...P(11, 13.5), MOUTH)
    img.line(...P(2.5, 12.6), ...P(11, 12.4), MOUTH, Math.max(1, Math.round(S)))
    for (let k = 0; k < 5; k++) {
      const tx = 3.4 + k * 1.6
      img.tri(...P(tx, 11.6), ...P(tx + 0.5, 12.7), ...P(tx + 1, 11.6), TEETH)     // upper fangs
      img.tri(...P(tx + 0.6, 13.4), ...P(tx + 1.1, 12.4), ...P(tx + 1.6, 13.4), TEETH) // lower fangs
    }
    // big dark eye with amber glow, set high on the skull
    img.ellipse(...P(10, 8), 2.4 * S, 2.2 * S, MOUTH)
    img.ellipse(...P(10, 8), 1.5 * S, 1.4 * S, EYE)
    img.set(...P(10, 8), MOUTH)            // slit pupil
    if (S >= 2) {
      img.set(...P(9.4, 7.4), [255, 250, 220, 255]) // catch-light
      img.rect(11 * S, 6.5 * S, 1.5 * S, 1 * S, HIDE_L) // brow ridge
      img.set(...P(1.5, 12.5), SHEEN)                   // wet snout tip
    }
  } else {
    // back view: broad nape, no face, spines already run down the middle
    img.ellipse(...P(11, 9), 6 * S, 5 * S, HIDE)
    img.ellipse(...P(11, 7.5), 5 * S, 2.6 * S, HIDE_L)
    img.speckle(rnd, HIDE_D, 0.12, 6 * S, 5 * S, 17 * S, 13 * S)
  }

  // ── webbed clawed hands (near arm reaching forward) ──
  if (!back) {
    img.line(...P(14, 20), ...P(9, 25), HIDE_D, Math.max(2, Math.round(3 * S))) // upper arm
    img.line(...P(9, 25), ...P(6, 27), HIDE, Math.max(2, Math.round(2.6 * S)))  // forearm
    // webbed hand: fingers with membrane
    const hx = 6 * S, hy = 27 * S
    img.tri(hx, hy, hx - 4 * S, hy - 1 * S, hx - 3.5 * S, hy + 2.5 * S, mix(HIDE, BELLY, 0.3)) // web
    for (let k = 0; k < 3; k++) {
      const a = -1 + k * 1.3
      img.line(hx, hy, hx - 4.5 * S, hy - 1.5 * S + a * 1.6 * S, CLAW, Math.max(1, Math.round(S)))
    }
  }

  img.outline(OUT)
  return img
}

export const sprites = [
  { name: 'monster-lurker', draw: draw(false, false) },
  { name: 'monster-lurker-walk', draw: draw(true, false) },
  { name: 'monster-lurker-back', draw: draw(false, true) }
]
