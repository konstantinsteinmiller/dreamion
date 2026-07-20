/**
 * CAGE-IRON — the wrought-iron of the hostage cage's bars, door frame and lock
 * plate. A seamless VERTICAL-grain tile (`wrap:true`, `authored4x`): dark
 * hammered iron with a cold blue-grey sheen down the middle of each bar, pitted
 * and rust-flecked, so a thin cylinder reads as a forged rod rather than a flat
 * cylinder. Structural = the vertical light band (scales with S); fine detail =
 * the pitting / rust flecks / rivet dabs, kept texel-sized so 2x/4x resolve MORE
 * corrosion, not just a bigger smear.
 */
import { Img, hex, shade, mulberry32 } from '../lib/spritegen.mjs'

const DARK = hex('#17181b') // shadowed iron (bar edge)
const BODY = hex('#2b2f34') // base metalt
const SHEEN = hex('#4a525a') // cold highlight down the rod's belly
const HI = hex('#6b747d') // sharp catch-light
const RUST = hex('#5e3116') // corrosion streak
const RUST_HI = hex('#8a4a22')

const draw = (S) => {
  const W = 16 * S, H = 16 * S
  const img = new Img(W, H)
  const rnd = mulberry32(7731)
  // vertical cylindrical shade: dark at the sides, a bright belly band centred
  for (let x = 0; x < W; x++) {
    const u = x / W // 0..1 across the bar
    // two bars per tile so a thin rod shows a full round-off without stretching
    const phase = (u * 2) % 1
    const d = Math.abs(phase - 0.5) * 2 // 0 centre → 1 edge
    for (let y = 0; y < H; y++) {
      const base = d < 0.18 ? HI : d < 0.42 ? SHEEN : d < 0.78 ? BODY : DARK
      img.set(x, y, base)
    }
  }
  // forge-hammer facets: short horizontal dents catching the light (S>=2)
  if (S >= 2) {
    for (let i = 0; i < 10 * S; i++) {
      const x = Math.floor(rnd() * W), y = Math.floor(rnd() * H)
      img.set(x, y, rnd() < 0.5 ? shade(HI, 1.05) : DARK)
    }
  }
  // pitting + corrosion flecks — texel-sized, denser at higher S (real extra grain)
  const pit = S >= 4 ? 90 : S >= 2 ? 34 : 12
  for (let i = 0; i < pit; i++) {
    const x = Math.floor(rnd() * W), y = Math.floor(rnd() * H)
    const r = rnd()
    img.set(x, y, r < 0.55 ? DARK : r < 0.8 ? RUST : RUST_HI)
  }
  // a couple of vertical rust runnels weeping down a bar (S>=2)
  if (S >= 2) {
    for (let i = 0; i < 3; i++) {
      const rx = Math.floor(rnd() * W)
      const len = (4 + rnd() * 6) * S
      const y0 = Math.floor(rnd() * (H - len))
      for (let y = y0; y < y0 + len; y++) if (rnd() < 0.7) img.set(rx, y, rnd() < 0.5 ? RUST : shade(RUST, 0.8))
    }
  }
  // rivet/weld beads across the bar at intervals — the forge joins (S>=4)
  if (S >= 4) {
    for (let by = 3; by < 16; by += 5) {
      const y = by * S
      for (let x = 0; x < W; x += 2) img.set(x, y, x % 4 === 0 ? shade(HI, 1.1) : DARK)
    }
  }
  return img
}

export const textures = [
  { name: 'cage-iron', wrap: true, authored4x: true, draw }
]
