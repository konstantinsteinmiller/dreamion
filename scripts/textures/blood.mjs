/**
 * BLOOD DECALS — shown under/atop a slain HUMANOID so a killed body reads as
 * dead-for-good (vs a knocked-out one that gets back up). Two cutouts:
 *   • `blood-pool`  — the dark spreading pool that seeps out beneath the head.
 *   • `blood-splat` — the brighter wound spatter on the chest/stomach.
 *
 * Cutouts (`wrap:false`, `authored4x`): irregular alpha edge (never a clean
 * disc), a darkened clotted centre, a wet specular fleck, and S-gated outlying
 * droplets so the 4x genuinely resolves finer spatter.
 */
import { Img, hex, shade, mulberry32 } from '../lib/spritegen.mjs'

const DARK = hex('#3a0708') // clotted, near-black centre
const MID = hex('#6e0f10')
const RED = hex('#9a1414') // fresh rim
const BRIGHT = hex('#c22626') // spatter highlight
const WET = hex('#e86a5a') // wet specular fleck

/** A blobby radial fill whose radius wobbles with angle (never a clean circle),
 *  darkening toward the centre. `rough` = edge irregularity (0..1). */
const blob = (img, S, cx, cy, r, rough, seed, palette) => {
  const rnd = mulberry32(seed)
  // per-octant radius jitter so the outline is organic + stable across S
  const oct = Array.from({ length: 16 }, () => 1 - rnd() * rough)
  const R = r * S
  for (let dy = -R; dy <= R; dy++) {
    for (let dx = -R; dx <= R; dx++) {
      const d = Math.hypot(dx, dy)
      const a = (Math.atan2(dy, dx) + Math.PI) / (Math.PI * 2)
      const k = oct[Math.floor(a * 16) % 16]
      if (d > R * k) continue
      const t = d / (R * k) // 0 centre → 1 rim
      const c = t < 0.35 ? palette.dark : t < 0.7 ? palette.mid : palette.red
      img.set(cx * S + dx, cy * S + dy, c)
    }
  }
}

const drawPool = (S) => {
  const img = new Img(16 * S, 16 * S)
  blob(img, S, 8, 8.4, 6.4, 0.34, 9101, { dark: DARK, mid: MID, red: shade(RED, 0.9) })
  // seep runnels + a couple of outlying drips
  const rnd = mulberry32(9111)
  for (let i = 0; i < (S >= 4 ? 10 : 5); i++) {
    const a = rnd() * Math.PI * 2
    const rr = (6 + rnd() * 2.4)
    img.set((8 + Math.cos(a) * rr) * S, (8.4 + Math.sin(a) * rr) * S, shade(RED, 0.85))
  }
  if (S >= 2) img.set(6.4 * S, 6.6 * S, shade(MID, 1.3)) // faint wet sheen off-centre
  return img
}

const drawSplat = (S) => {
  const img = new Img(16 * S, 16 * S)
  blob(img, S, 8, 8, 3.7, 0.5, 9202, { dark: shade(DARK, 1.15), mid: MID, red: RED })
  const rnd = mulberry32(9212)
  // radiating spatter streaks + droplets from the wound
  const streaks = S >= 4 ? 12 : 7
  for (let i = 0; i < streaks; i++) {
    const a = rnd() * Math.PI * 2
    const len = 2.6 + rnd() * 3.4
    for (let d = 3.2; d <= len; d += 0.5) {
      img.set((8 + Math.cos(a) * d) * S, (8 + Math.sin(a) * d) * S, d > len - 1 ? shade(RED, 0.8) : BRIGHT)
    }
  }
  img.set(7.2 * S, 7.2 * S, WET) // wet catch-light on the fresh wound
  if (S >= 2) img.set(8.6 * S, 8.2 * S, shade(BRIGHT, 1.15))
  return img
}

export const textures = [
  { name: 'blood-pool', wrap: false, authored4x: true, draw: drawPool },
  { name: 'blood-splat', wrap: false, authored4x: true, draw: drawSplat }
]
