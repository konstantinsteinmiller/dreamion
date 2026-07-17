/**
 * MAP-FLOORS — the nine dungeon floor plans (`map-floor1..9`). Each is REGISTERED
 * from the floor's real wall colliders (captured into `_floordata.mjs`): every
 * wall segment is inked at its true world position through the shared `worldToPx`
 * transform, so the overlay's player arrow lands in the right corridor. The plan
 * reads like an explorer's inked survey on aged parchment.
 *
 * One generator emits all nine textures (ultra-HD, authored4x).
 */
import { Img, mulberry32, parchment, border, compass, worldToPx, PAL } from './_maplib.mjs'
import { FLOORS } from './_floordata.mjs'

// each floor gets a faint parchment hue so they don't all read identical
const HUES = {
  1: [0, 0, 0], 2: [6, 2, -6], 3: [-6, 4, -10], 4: [-8, -6, -2], 5: [-4, -8, 4],
  6: [-10, 2, 6], 7: [14, -2, -10], 8: [-6, 2, 12], 9: [-2, 6, -8]
}

const drawFloor = (floor) => (S) => {
  const W = 280 * S, H = 280 * S
  const img = new Img(W, H)
  parchment(img, S, 41000 + floor * 7)
  // subtle per-floor tint over the parchment
  const [dr, dg, db] = HUES[floor] || [0, 0, 0]
  if (dr || dg || db) for (let i = 0; i < img.data.length; i += 4) {
    if (img.data[i + 3] === 0) continue
    img.data[i] = Math.max(0, Math.min(255, img.data[i] + dr))
    img.data[i + 1] = Math.max(0, Math.min(255, img.data[i + 1] + dg))
    img.data[i + 2] = Math.max(0, Math.min(255, img.data[i + 2] + db))
  }

  const { bounds, walls } = FLOORS[floor]
  const toPx = worldToPx(bounds, W, H)
  const th = Math.max(1, Math.round(1.4 * S)) // min wall thickness in px

  // ink every wall segment as a filled rectangle (thin walls → crisp corridor lines)
  for (const [x0, z0, x1, z1] of walls) {
    const a = toPx(x0, z0), b = toPx(x1, z1)
    let px0 = Math.round(Math.min(a.px, b.px)), px1 = Math.round(Math.max(a.px, b.px))
    let py0 = Math.round(Math.min(a.py, b.py)), py1 = Math.round(Math.max(a.py, b.py))
    if (px1 - px0 < th) { const c = (px0 + px1) >> 1; px0 = c - (th >> 1); px1 = px0 + th }
    if (py1 - py0 < th) { const c = (py0 + py1) >> 1; py0 = c - (th >> 1); py1 = py0 + th }
    // solid ink core with a slightly lighter inner so the walls have body
    img.rect(px0, py0, px1 - px0, py1 - py0, PAL.ink)
    if ((px1 - px0) > 3 * S && (py1 - py0) > 3 * S) img.rect(px0 + th, py0 + th, (px1 - px0) - 2 * th, (py1 - py0) - 2 * th, PAL.inkL)
  }

  // a faint deckle/hatch just inside the wall ink at the map extremities reads as
  // "unexplored rock" beyond the surveyed corridors — a light stipple in the corners
  const rnd = mulberry32(900 + floor)
  for (let i = 0; i < W * H * 0.01; i++) {
    const x = (rnd() * W) | 0, y = (rnd() * H) | 0
    const u = img.get(x, y)
    if (u[0] > 120 && rnd() < 0.4) img.set(x, y, [u[0] - 22, u[1] - 20, u[2] - 16, 255])
  }

  compass(img, S, W - Math.round(28 * S), Math.round(30 * S))
  border(img, S)
  return img
}

export const textures = Array.from({ length: 9 }, (_, i) => ({
  name: `map-floor${i + 1}`, wrap: false, authored4x: true, draw: drawFloor(i + 1)
}))
