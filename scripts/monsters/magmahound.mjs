/**
 * MAGMA HOUND — the Caldera's rock-hound: not a furred animal at all but a
 * hound-shaped mass of cooled basalt plates over a MOLTEN core. Lava glows
 * through every plate gap, drips from the jaw and pools in the paw prints;
 * obsidian shards ridge the spine. Faces LEFT, feet on the bottom edge. Walk
 * frame strides; back frame shows plate armour, spine shards and the glowing
 * core seams — no face.
 */
import { Img, hex, shade, mix, mulberry32 } from '../lib/spritegen.mjs'

const ROCK = hex('#3a3234')      // basalt plate
const ROCK_D = shade(hex('#3a3234'), 0.6)
const ROCK_L = hex('#5c5254')    // lit plate edge
const OBS = hex('#1d181c')       // obsidian shard
const OBS_L = hex('#4a3e4a')     // obsidian sheen
const LAVA = hex('#ff8c1e')      // molten core glow
const LAVA_H = hex('#ffd23a')    // hottest lava
const LAVA_D = hex('#c24312')    // cooling lava
const EYE = hex('#ffdd55')
const OUT = [14, 8, 8, 255]

const draw = (walk, back) => (S) => {
  const W = 42 * S, H = 30 * S
  const img = new Img(W, H)
  const rnd = mulberry32(walk ? 4511 : back ? 4512 : 4510)
  const P = (x, y) => [x * S, y * S]
  const sh = walk ? 2 * S : 0

  // ── stubby rock tail: cracked segments with glowing joints ──
  img.line(...P(32, 13), ...P(38, 11), ROCK, Math.max(2, Math.round(3 * S)))
  img.line(...P(34, 12.6), ...P(35, 12.2), LAVA, Math.max(1, Math.round(S * 0.9)))
  img.ellipse(...P(38.5, 10.8), 1.8 * S, 1.4 * S, ROCK_D)

  // ── far-side legs: blocky basalt columns with lava ankle joints ──
  const leg = (hx, c, swing) => {
    img.line(hx, 18 * S, hx - 0.6 * S + swing, 24 * S, c, Math.max(2, Math.round(3.4 * S)))
    img.line(hx - 0.6 * S + swing, 24 * S, hx - 1.2 * S + swing, 29 * S, c, Math.max(2, Math.round(2.6 * S)))
    img.rect(hx - 3 * S + swing, 28.6 * S, 4 * S, 1.4 * S, shade(c, 0.85)) // blocky paw
    img.line(hx - 0.7 * S + swing, 23.6 * S, hx + 0.7 * S + swing, 24.2 * S, LAVA, Math.max(1, Math.round(S * 0.8))) // glowing knee joint
  }
  leg(30 * S, ROCK_D, -sh)
  leg(13 * S, ROCK_D, sh)

  // ── torso: angular plated body (rocky, not organic) ──
  img.ellipse(...P(22, 15), 12 * S, 6.6 * S, ROCK)
  img.ellipse(...P(14, 12.5), 7.5 * S, 6 * S, ROCK)
  img.ellipse(...P(28, 12.5), 7 * S, 5 * S, ROCK)
  img.ellipse(...P(21, 20), 9 * S, 2.4 * S, ROCK_D)
  img.speckle(rnd, ROCK_D, 0.16, 8 * S, 8 * S, 36 * S, 22 * S) // rough basalt grain
  img.speckle(rnd, ROCK_L, 0.07, 9 * S, 8 * S, 34 * S, 16 * S)

  // ── MOLTEN CORE SEAMS: lava glowing through every plate gap ──
  const crack = (pts, hot) => {
    for (let i = 0; i < pts.length - 1; i++) {
      img.line(...P(...pts[i]), ...P(...pts[i + 1]), LAVA_D, Math.max(1, Math.round(1.3 * S)))
      img.line(...P(...pts[i]), ...P(...pts[i + 1]), hot ? LAVA_H : LAVA, Math.max(1, Math.round(S * 0.7)))
    }
  }
  crack([[13, 10], [16, 13], [15, 17], [17, 20]], false)
  crack([[21, 10], [23, 14], [22, 18]], true)
  crack([[27, 11], [29, 14], [28, 17.5]], false)
  crack([[17, 13], [20, 12]], false)
  // plate part-lines (cold dark fractures)
  img.line(...P(18, 9), ...P(19, 19), ROCK_D, Math.max(1, Math.round(1.1 * S)))
  img.line(...P(25, 9.5), ...P(26, 18.5), ROCK_D, Math.max(1, Math.round(1.1 * S)))

  // ── obsidian shard ridge down the spine ──
  for (let i = 0; i < 7; i++) {
    const bx = 10 + i * 3.3
    const h = 4.6 - i * 0.4
    img.tri(...P(bx, 8.6 + i * 0.5), ...P(bx + 1, 8.6 + i * 0.5 - h), ...P(bx + 2, 8.6 + i * 0.5), i % 2 ? OBS : shade(OBS, 1.4))
    if (S >= 2) img.line(...P(bx, 8.6 + i * 0.5), ...P(bx + 1, 8.6 + i * 0.5 - h), OBS_L, 1)
  }

  // ── near-side legs ──
  leg(28 * S, ROCK, sh)
  leg(11 * S, ROCK, -sh)
  // lava pooling at the near paws
  if (S >= 2) {
    img.ellipse(...P(9.5 - sh / S, 29.4), 2 * S, 0.5 * S, LAVA_D)
    img.set(...P(9.5 - sh / S, 29.2), LAVA)
  }

  if (!back) {
    // ── head: blunt anvil skull, lava drooling jaw, hot eyes ──
    img.ellipse(...P(8, 10.5), 5 * S, 4.4 * S, ROCK)
    img.ellipse(...P(4.2, 12.5), 3.8 * S, 2.6 * S, ROCK)
    img.ellipse(...P(8, 8.4), 4 * S, 1.8 * S, ROCK_L)
    // obsidian brow horns
    img.tri(...P(10.4, 7.2), ...P(13.6, 5), ...P(12.2, 8.6), OBS)
    img.tri(...P(7.8, 6.8), ...P(9.8, 4), ...P(10, 7.6), OBS)
    // molten maw with dripping lava
    img.tri(...P(1, 13), ...P(8.5, 12.2), ...P(8.5, 14.6), LAVA)
    img.line(...P(1.6, 13.1), ...P(8, 13.2), LAVA_H, Math.max(1, Math.round(S * 0.8)))
    // jagged rock teeth silhouetted against the glow
    for (let k = 0; k < 4; k++) {
      const tx = 2.2 + k * 1.6
      img.tri(...P(tx, 12.3), ...P(tx + 0.5, 13.5), ...P(tx + 1, 12.3), OBS)
    }
    // lava drips off the chin
    img.line(...P(3.4, 14.4), ...P(3.4, 16.4), LAVA, Math.max(1, Math.round(S * 0.8)))
    img.set(...P(3.4, 17), LAVA_H)
    if (S >= 2) { img.line(...P(6, 14.6), ...P(6, 15.8), LAVA_D, 1); img.set(...P(6, 16.2), LAVA) }
    // hot eye in a dark socket
    img.ellipse(...P(8.6, 9.6), 1.4 * S, 1.1 * S, OBS)
    img.ellipse(...P(8.6, 9.6), 0.8 * S, 0.6 * S, EYE)
    if (S >= 2) img.set(...P(8.3, 9.3), LAVA_H)
  } else {
    // ── back view: plated skull-back with horn stubs + core seam, no face ──
    img.ellipse(...P(9, 9.5), 4.6 * S, 4.2 * S, ROCK_D)
    img.tri(...P(11, 6.8), ...P(13.4, 4.6), ...P(12.4, 8.2), OBS)
    img.tri(...P(6.8, 6.4), ...P(8.8, 3.8), ...P(9.4, 7.2), OBS)
    img.ellipse(...P(9, 7.6), 3.6 * S, 1.6 * S, ROCK_L)
    crack([[8, 11], [10, 13.5]], false)
    img.speckle(rnd, ROCK_D, 0.12, 5 * S, 6 * S, 14 * S, 13 * S)
  }

  img.outline(OUT)
  return img
}

export const sprites = [
  { name: 'monster-magmahound', draw: draw(false, false) },
  { name: 'monster-magmahound-walk', draw: draw(true, false) },
  { name: 'monster-magmahound-back', draw: draw(false, true) }
]
