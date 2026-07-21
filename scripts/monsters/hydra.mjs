/**
 * HYDRA — the mire's apex BOSS: a colossal three-necked swamp serpent heaving up
 * out of black bog water. A coiled boulder of dark blue-green scaled muscle,
 * three long sinuous necks each crowned by a fanged reptilian head with a spined
 * frill, burning venom-green eyes and dripping green venom, a dorsal ridge of
 * black spines. Faces LEFT (the three heads sweep forward-left, staggered high /
 * mid / low). The walk frame sways the necks + drips venom; the back frame is the
 * coiled mound and the backs of the three necks/skulls + dorsal spines, no faces.
 */
import { Img, hex, shade, mix, mulberry32 } from '../lib/spritegen.mjs'

const HIDE = hex('#284a44')      // dark blue-green scaled hide
const HIDE_D = hex('#183330')    // shadowed hide
const HIDE_DD = shade(hex('#183330'), 0.6) // deep coil shadow
const HIDE_L = hex('#3f6e62')    // lit hide
const HIDE_LL = hex('#5c9284')   // sunlit scale ridge
const SCALE = hex('#356a5a')     // teal scale sheen
const BELLY = hex('#7fa06a')     // sickly pale throat
const FRILL = hex('#5a2e4a')     // dark magenta neck frill membrane
const FRILL_L = hex('#8a4a70')
const SPINE = hex('#12100e')     // black dorsal / crown spines
const SPINE_L = hex('#3a3630')
const EYE = hex('#9dff4a')       // burning venom-green eye
const EYE_C = hex('#eaffce')     // hot eye core
const MOUTH = hex('#140f0a')     // maw void
const FANG = hex('#eaf0d2')      // ivory fangs
const VENOM = hex('#a6ff5c')     // dripping venom
const VENOM_D = hex('#5f9a2e')
const WATER = hex('#12201c')     // black bog water
const WATER_L = hex('#2f5348')   // water sheen
const OUT = [8, 18, 15, 255]     // near-black green outline

const draw = (walk, back) => (S) => {
  const W = 64 * S, H = 56 * S
  const img = new Img(W, H)
  const rnd = mulberry32(walk ? 9902 : back ? 9903 : 9901)
  const P = (x, y) => [x * S, y * S]
  const TH = Math.max(1, Math.round(S))

  // ═══ BLACK BOG WATER the coils rise from (bottom band) ═══
  img.ellipse(...P(34, 52), 30 * S, 6 * S, WATER)
  img.ellipse(...P(30, 50), 24 * S, 3 * S, WATER_L)
  img.speckle(rnd, WATER_L, 0.1, 6 * S, 48 * S, 62 * S, 55 * S)

  // ═══ COILED BODY MOUND — a boulder of scaled muscle ═══
  img.ellipse(...P(36, 42), 22 * S, 13 * S, HIDE)                 // main mass
  img.ellipse(...P(48, 46), 13 * S, 7 * S, HIDE_D)              // far coil in shadow
  img.ellipse(...P(30, 38), 15 * S, 8 * S, HIDE_L)             // lit near coil
  img.ellipse(...P(26, 34), 9 * S, 4 * S, HIDE_LL)            // top sheen
  // a partial coil loop reading as serpentine body
  img.ellipse(...P(44, 40), 10 * S, 5 * S, HIDE)
  img.ellipse(...P(44, 38), 8 * S, 2.6 * S, HIDE_L)
  img.speckle(rnd, HIDE_D, 0.13, 16 * S, 30 * S, 58 * S, 52 * S) // scale grain
  img.speckle(rnd, SCALE, 0.08, 18 * S, 30 * S, 52 * S, 46 * S)  // teal sheen
  img.speckle(rnd, HIDE_LL, 0.05, 20 * S, 30 * S, 44 * S, 40 * S)
  // scale-plate rows on the near coil (rows of small chevrons)
  if (S >= 2) for (let r = 0; r < 4; r++) for (let c = 0; c < 7; c++) {
    const cx = 22 + c * 3.4, cy = 36 + r * 3
    img.set(cx * S, cy * S, HIDE_D); img.set((cx + 0.6) * S, (cy - 0.4) * S, HIDE_LL)
  }
  // dorsal spine ridge running over the mound to the tail (far right)
  const backRidge = [[24, 32], [32, 30], [40, 31], [48, 35], [54, 42], [58, 48]]
  for (let i = 0; i < backRidge.length; i++) {
    const [rx, ry] = backRidge[i]
    img.tri(...P(rx - 1.6, ry), ...P(rx, ry - 4 + i * 0.3), ...P(rx + 1.6, ry), i % 2 ? SPINE : SPINE_L)
  }

  // ── a neck: base→head spine, tapering, with a frill + (front) a fanged head ──
  const neck = (pts, faceUp, seed) => {
    // taper the neck along its spine
    for (let i = 0; i < pts.length - 1; i++) {
      const th = 6.2 - i * (4.4 / pts.length)
      img.line(...P(...pts[i]), ...P(...pts[i + 1]), HIDE, Math.max(2, Math.round(th * S)))
      img.line(...P(pts[i][0], pts[i][1] - th * 0.32), ...P(pts[i + 1][0], pts[i + 1][1] - th * 0.32), HIDE_L, TH)
      if (!back && i > 0 && i < pts.length - 1) img.line(...P(pts[i][0], pts[i][1] + th * 0.3), ...P(pts[i + 1][0], pts[i + 1][1] + th * 0.3), BELLY, TH) // pale throat
    }
    // small neck spines along the top of the neck
    for (let i = 1; i < pts.length - 1; i++) {
      const [nx, ny] = pts[i]
      img.tri(...P(nx - 0.9, ny - 1.5), ...P(nx, ny - 3.5), ...P(nx + 0.9, ny - 1.5), i % 2 ? SPINE : SPINE_L)
    }
    const [hx, hy] = pts[pts.length - 1]
    if (!back) {
      // ═══ reptilian HEAD (faces LEFT) ═══
      img.ellipse((hx + 1) * S, hy * S, 4.4 * S, 3.4 * S, HIDE)   // skull
      img.ellipse((hx + 1.5) * S, (hy - 1.6) * S, 3.6 * S, 1.6 * S, HIDE_L) // lit brow
      img.ellipse((hx - 2.5) * S, (hy + 0.6) * S, 4 * S, 1.9 * S, HIDE) // snout
      img.ellipse((hx - 2.5) * S, (hy - 0.2) * S, 3.4 * S, 1 * S, HIDE_L)
      // spined frill fanning back off the skull
      for (let k = -2; k <= 2; k++) {
        img.tri((hx + 2) * S, (hy - 1 + k) * S, (hx + 7) * S, (hy - 3 + k * 2.2) * S, (hx + 2) * S, (hy + 0.5 + k) * S, k % 2 ? FRILL : FRILL_L)
      }
      // fanged maw
      img.tri((hx - 4.5) * S, (hy + 0.8) * S, (hx + 3) * S, (hy + 0.2) * S, (hx + 3) * S, (hy + 2.2) * S, MOUTH)
      for (let k = 0; k < 5; k++) {
        const tx = hx - 3.5 + k * 1.3
        img.tri(tx * S, (hy + 0.4) * S, (tx + 0.4) * S, (hy + 1.4) * S, (tx + 0.8) * S, (hy + 0.4) * S, FANG)
        img.tri((tx + 0.4) * S, (hy + 2.2) * S, (tx + 0.8) * S, (hy + 1.3) * S, (tx + 1.2) * S, (hy + 2.2) * S, FANG)
      }
      // burning venom-green eye
      img.ellipse((hx + 1) * S, (hy - 0.6) * S, 1.7 * S, 1.6 * S, MOUTH)
      img.ellipse((hx + 1) * S, (hy - 0.6) * S, 1 * S, 1 * S, EYE)
      img.set((hx + 1) * S, (hy - 0.6) * S, EYE_C)
      if (S >= 2) { img.set((hx + 0.3) * S, (hy - 1.1) * S, [255, 255, 240, 255]); img.set((hx + 1.9) * S, (hy - 0.1) * S, shade(EYE, 0.7)) }
      // venom drip from the jaw (flickers on the walk frame)
      if (!walk) { img.line((hx - 3) * S, (hy + 2.2) * S, (hx - 3) * S, (hy + 5) * S, VENOM, TH); img.set((hx - 3) * S, (hy + 5.4) * S, VENOM_D) }
      else img.set((hx - 2.5) * S, (hy + 3) * S, VENOM)
    } else {
      // ═══ back of the head/skull — broad nape, frill spines, NO face ═══
      img.ellipse((hx + 0.5) * S, hy * S, 4.2 * S, 3.4 * S, HIDE)
      img.ellipse((hx + 0.5) * S, (hy - 1.4) * S, 3.4 * S, 1.6 * S, HIDE_L)
      for (let k = -2; k <= 2; k++) img.tri((hx + 2) * S, (hy - 1 + k) * S, (hx + 6.5) * S, (hy - 3 + k * 2.2) * S, (hx + 2) * S, (hy + 0.5 + k) * S, k % 2 ? shade(FRILL, 0.8) : FRILL)
      img.tri((hx - 0.5) * S, (hy - 2) * S, (hx + 0.3) * S, (hy - 5) * S, (hx + 1.1) * S, (hy - 2) * S, SPINE) // crown spine
      img.speckle(rnd, HIDE_D, 0.12, (hx - 3) * S, (hy - 2) * S, (hx + 4) * S, (hy + 3) * S)
    }
  }

  // three staggered necks rising from the coil toward the left
  neck([[30, 40], [26, 32], [20, 24], [14, 16], [9, 11]], true, 1)   // HIGH neck
  neck([[34, 40], [30, 36], [22, 32], [15, 27], [9, 23]], true, 2)   // MID neck
  neck([[38, 42], [34, 42], [26, 42], [18, 40], [11, 37]], true, 3)  // LOW neck

  img.outline(OUT)
  return img
}

export const sprites = [
  { name: 'monster-hydra', draw: draw(false, false) },
  { name: 'monster-hydra-walk', draw: draw(true, false) },
  { name: 'monster-hydra-back', draw: draw(false, true) }
]
