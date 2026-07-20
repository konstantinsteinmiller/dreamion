/**
 * ARCADE MACHINE textures — the cabinet the mini-games are launched from.
 *   • arcade-cabinet — deep neon-retro side art (tiling body panel).
 *   • arcade-screen  — a glowing CRT game display (scanlines + a bright tile grid).
 *   • arcade-marquee — a lit title banner with a joystick emblem.
 * Ultra-high-fidelity: `authored4x`, 3-LOD ladder, structural sizes × S, fine
 * detail (scanlines, stars, rivets) texel-sized, unique mulberry32 seeds (79xx).
 */
import { Img, hex, shade, mix, mulberry32 } from '../lib/spritegen.mjs'

// ── arcade-cabinet — a dark violet cabinet panel with neon pin-stripes, a star
//    field and corner rivets. Seamless tile for the body sides. ──
const drawCabinet = (S) => {
  const W = 32 * S
  const img = new Img(W, W)
  const rnd = mulberry32(7901)
  const base = hex('#241a3a'), baseHi = hex('#33265a')
  const neon1 = hex('#ff3aa8'), neon2 = hex('#2fd8ff')
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    // subtle vertical brushed gradient per column
    const t = 0.9 + ((x % (8 * S)) / (8 * S)) * 0.14
    img.set(x, y, shade(mix(base, baseHi, (y / W) * 0.4), t + (rnd() - 0.5) * 0.05))
  }
  // neon pin-stripe pair running down the panel (structural → scales with S)
  const stripeX = 8 * S
  for (let y = 0; y < W; y++) {
    img.set(stripeX, y, neon1); img.set(stripeX + 1, y, shade(neon1, 0.6))
    img.set(W - stripeX, y, neon2); img.set(W - stripeX - 1, y, shade(neon2, 0.6))
  }
  if (S >= 2) {
    // starfield speckle between the stripes
    for (let i = 0; i < 30 * S; i++) {
      const x = Math.floor(rnd() * W), y = Math.floor(rnd() * W)
      if (Math.abs(x - stripeX) < 3 || Math.abs(x - (W - stripeX)) < 3) continue
      img.set(x, y, shade(hex('#c8b8ff'), 0.7 + rnd() * 0.6))
    }
  }
  if (S >= 4) {
    // corner rivets + a faint second stripe glow
    for (const cx of [3 * S, W - 3 * S]) for (const cy of [3 * S, W - 3 * S]) {
      img.set(cx, cy, hex('#8a7ab0')); img.set(cx, cy + 1, hex('#4a3f66'))
    }
    for (let y = 0; y < W; y++) { img.set(stripeX + 2, y, mix(img.get(stripeX + 2, y), neon1, 0.25)); img.set(W - stripeX + 2, y, mix(img.get(W - stripeX + 2, y), neon2, 0.25)) }
  }
  return img
}

// ── arcade-screen — a glowing game display: dark navy field, a bright tile grid
//    (hinting the mini-games), a scanline overlay and a bezel glow. One-off. ──
const drawScreen = (S) => {
  const W = 32 * S
  const img = new Img(W, W)
  const rnd = mulberry32(7902)
  const bg = hex('#0a1030')
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) img.set(x, y, shade(bg, 1 + (rnd() - 0.5) * 0.1))
  // a 3×3 grid of bright "game" tiles (candy/monster/stone colours)
  const cols = [hex('#ff5d73'), hex('#57d1ff'), hex('#7CFC6b'), hex('#ffd34e'), hex('#c07bff'), hex('#ff9a3c'), hex('#6ac8ff'), hex('#ff6ec7'), hex('#b6ff5a')]
  const pad = 5 * S, cell = Math.floor((W - pad * 2) / 3), gap = Math.max(1, Math.round(S))
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
    const col = cols[(r * 3 + c) % cols.length]
    const x0 = pad + c * cell, y0 = pad + r * cell
    for (let y = 0; y < cell - gap; y++) for (let x = 0; x < cell - gap; x++) {
      const edge = x < S || y < S || x > cell - gap - 1 - S || y > cell - gap - 1 - S
      img.set(x0 + x, y0 + y, edge ? shade(col, 0.7) : shade(col, 1 + (rnd() - 0.5) * 0.06))
    }
    if (S >= 2) img.set(x0 + 2 * S, y0 + 2 * S, shade(col, 1.4)) // catch-light pip
  }
  // CRT scanlines (fine, texel-sized → every other row dimmed)
  for (let y = 0; y < W; y += 2) for (let x = 0; x < W; x++) img.set(x, y, shade(img.get(x, y), 0.82))
  // bezel glow ring
  for (let x = 0; x < W; x++) { img.set(x, 0, hex('#2a3a7a')); img.set(x, W - 1, hex('#2a3a7a')) }
  for (let y = 0; y < W; y++) { img.set(0, y, hex('#2a3a7a')); img.set(W - 1, y, hex('#2a3a7a')) }
  if (S >= 4) for (let i = 0; i < 60; i++) { const x = Math.floor(rnd() * W), y = Math.floor(rnd() * W); img.set(x, y, shade(img.get(x, y), 1.15)) } // phosphor sparkle
  return img
}

// ── arcade-marquee — a warm-lit title banner with a diamond/joystick emblem. ──
const drawMarquee = (S) => {
  const W = 32 * S, H = 12 * S
  const img = new Img(W, H)
  const rnd = mulberry32(7903)
  const a = hex('#ffcf5a'), b = hex('#ff5da8'), c = hex('#7b5dff')
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const u = x / W
    const col = u < 0.5 ? mix(a, b, u * 2) : mix(b, c, (u - 0.5) * 2)
    img.set(x, y, shade(col, 0.92 + (y / H) * 0.2 + (rnd() - 0.5) * 0.05))
  }
  // a bright emblem: a diamond outline in the centre
  const cx = W / 2, cy = H / 2, r = 4 * S
  for (let t = 0; t <= r; t++) {
    const k = t / r
    img.set(Math.round(cx), Math.round(cy - r + t), hex('#fffbe6'))
    img.set(Math.round(cx - t), Math.round(cy - r + t), shade(hex('#fffbe6'), 0.9))
    img.set(Math.round(cx + t), Math.round(cy - r + t), shade(hex('#fffbe6'), 0.9))
    img.set(Math.round(cx - t), Math.round(cy + r - t), shade(hex('#fffbe6'), 0.9))
    img.set(Math.round(cx + t), Math.round(cy + r - t), shade(hex('#fffbe6'), 0.9))
    void k
  }
  // top + bottom bulb strips
  for (let x = 2 * S; x < W; x += 4 * S) { img.set(x, 1, hex('#fffbe6')); img.set(x, H - 2, hex('#fffbe6')) }
  if (S >= 4) for (let i = 0; i < 40; i++) { const x = Math.floor(rnd() * W), y = Math.floor(rnd() * H); img.set(x, y, shade(img.get(x, y), 1.15)) }
  return img
}

export const textures = [
  { name: 'arcade-cabinet', wrap: true, authored4x: true, draw: drawCabinet },
  { name: 'arcade-screen', wrap: false, authored4x: true, draw: drawScreen },
  { name: 'arcade-marquee', wrap: false, authored4x: true, draw: drawMarquee }
]
