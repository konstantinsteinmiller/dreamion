/**
 * Crowd separation — a cheap O(n²) pairwise push so agents (townsfolk, monsters,
 * fighters) never stack on the exact same spot. Without it two characters that
 * share a tile render as overlapping camera-facing planes and z-flicker; a small
 * mutual shove each frame keeps a body's worth of space between everyone.
 */

export interface SepBody {
  /** Mutated in place. */
  x: number
  z: number
}

export interface SepEntry {
  body: SepBody
  r: number
}

/** Nudge every overlapping pair apart by half their penetration. */
export const separateBodies = (items: SepEntry[]): void => {
  for (let i = 0; i < items.length; i++) {
    const A = items[i]!
    for (let j = i + 1; j < items.length; j++) {
      const B = items[j]!
      let dx = B.body.x - A.body.x
      let dz = B.body.z - A.body.z
      const min = A.r + B.r
      const d2 = dx * dx + dz * dz
      if (d2 >= min * min) continue
      let d = Math.sqrt(d2)
      if (d < 1e-4) {
        // exact overlap — shove along a deterministic axis so it's stable
        dx = i % 2 === 0 ? 0.01 : -0.01
        dz = 0.01
        d = Math.hypot(dx, dz)
      }
      const push = (min - d) / 2
      const nx = (dx / d) * push
      const nz = (dz / d) * push
      A.body.x -= nx; A.body.z -= nz
      B.body.x += nx; B.body.z += nz
    }
  }
}
