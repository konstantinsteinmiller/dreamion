/**
 * COLOSSEUM textures — the arena's own masonry language: big warm travertine
 * ashlar blocks (Roman amphitheatre stone), sun-bleached with pitted faces,
 * fine chisel striations and ochre weather-staining bleeding from the joints.
 * Distinct from `wall-stone` (cold grey rubble) and the castle's granite —
 * this reads sandy, ancient and civic.
 *
 * Seamless (`wrap: true`), `authored4x` with real extra detail at S=2 (chisel
 * striations, corner spalls) and S=4 (travertine pitting, joint staining).
 * Unique mulberry32 seeds (915x block) — re-runs byte-identical.
 */
import { Img, hex, shade, mix, mulberry32 } from '../lib/spritegen.mjs'

/** Stable per-cell hash in [0,1) — same value at every S (see castle.mjs). */
const h2 = (seed, a, b) => mulberry32((seed ^ ((a + 1) * 73856093) ^ ((b + 1) * 19349663)) | 0)()

const BASE = '#b3a184' // warm travertine
const drawColosseumStone = (S) => {
  const seed = 9151
  const rnd = mulberry32(seed)
  const W = 32 * S
  const img = new Img(W, W)
  const base = hex(BASE)
  const joint = shade(base, 0.5)
  const CH = 8 * S, BW = 16 * S // grand ashlar courses, running bond
  for (let y = 0; y < W; y++) {
    const c = Math.floor(y / CH)
    const off = (c % 2) * 8 * S
    for (let x = 0; x < W; x++) {
      const lx = (((x - off) % W) + W) % W
      const bi = Math.floor(lx / BW)
      const isJv = lx % BW === 0
      const isJh = y % CH === 0
      if (isJv || isJh) { img.set(x, y, shade(joint, 0.88 + h2(seed + 2, x, y) * 0.24)); continue }
      // sun-bleached per-block tone; slightly warmer/cooler alternation so the
      // bond pattern reads at distance
      const tone = 0.9 + h2(seed + 3, c, bi + c * 37) * 0.22
      let col = shade(base, tone * (1 + (rnd() - 0.5) * 0.07))
      if ((bi + c) % 2 === 0) col = mix(col, hex('#c2ab82'), 0.18) // warmer block
      if (y % CH === 1) col = shade(col, 1.14) // sun-caught top arris
      if (y % CH === CH - 1) col = shade(col, 0.78) // under-shadow of the course above
      img.set(x, y, col)
    }
  }
  if (S >= 2) {
    // fine horizontal chisel striations across each block face
    for (let c = 0; c < W / CH; c++) {
      for (let i = 0; i < 10; i++) {
        const y = c * CH + 2 + Math.floor(h2(seed + 4, c, i) * (CH / S - 3)) * S
        const x0 = Math.floor(h2(seed + 5, c, i) * W)
        const len = (3 + Math.floor(h2(seed + 6, c, i) * 6)) * S
        for (let x = x0; x < x0 + len; x++) img.setWrap(x, y, shade(img.get(((x % W) + W) % W, y), 0.9))
      }
    }
    // spalled block corners
    for (let i = 0; i < 10; i++) {
      const x = Math.floor(h2(seed + 7, i, 1) * W), y = Math.floor(h2(seed + 7, i, 2) * W)
      img.setWrap(x, y, shade(base, 0.62)); img.setWrap(x + 1, y, shade(base, 1.18))
    }
  }
  if (S >= 4) {
    // travertine PITTING — the stone's signature little voids, in drifted bands
    for (let i = 0; i < 170; i++) {
      const x = Math.floor(rnd() * W), y = Math.floor(rnd() * W)
      if (h2(seed + 8, Math.floor(y / (4 * S)), 0) < 0.55) {
        img.set(x, y, shade(img.get(x, y), 0.7))
        if (rnd() < 0.4) img.setWrap(x + 1, y, shade(img.get(x, y), 1.1))
      }
    }
    // ochre weather-staining bleeding DOWN from the horizontal joints
    for (let i = 0; i < 46; i++) {
      const jy = Math.floor(rnd() * (W / CH)) * CH
      const x = Math.floor(rnd() * W)
      const o = mix(hex('#8f6f46'), base, 0.45)
      img.setWrap(x, jy + 1, o)
      if (rnd() < 0.5) img.setWrap(x, jy + 2, mix(o, base, 0.5))
    }
  }
  return img
}

export const textures = [
  { name: 'colosseum-stone', wrap: true, draw: drawColosseumStone, authored4x: true }
]
