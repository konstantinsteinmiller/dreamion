/**
 * Shared craggy-rock engine for the mining ore-vein tiles.
 *
 * `_`-prefixed → the `gen-textures.mjs` runner skips it; it exports helpers, not
 * textures. This is a standalone re-authoring of the rock kit rather than an
 * import from `generate-dream-assets.mjs`: that file is a self-contained script
 * with no exports, and the whole point of the plugin layout is that a new
 * texture never has to touch the 4660-line monolith.
 *
 * ULTRA-HIGH-FIDELITY CONTRACT (see spritegen.mjs `saveLod`):
 *   • STRUCTURAL sizes scale with S — plate radii, blotch sizes, seam width.
 *   • FINE detail stays TEXEL-SIZED — crack lips, speckle, grain are 1px at
 *     every S, so a higher LOD genuinely resolves more detail instead of just
 *     magnifying the same marks.
 *   • S >= 2 and S >= 4 gate authored EXTRA passes (micro-pitting, micro-facets).
 *
 * The engine is UNLIT, so all form is painted in: key light from the top-LEFT.
 * Everything draws through `setWrap` → seamlessly tileable on both axes.
 */
import { Img, hex, shade, mulberry32 } from '../lib/spritegen.mjs'

/** Toroidal filled disc. */
export const blobWrap = (img, cx, cy, r, c) => {
  for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    if (dx * dx + dy * dy > r * r) continue
    img.setWrap(cx + dx, cy + dy, c)
  }
}

/** Toroidal read — the sampling counterpart of `setWrap`. */
export const getWrap = (img, x, y) =>
  img.get(((x % img.w) + img.w) % img.w, ((y % img.h) + img.h) % img.h)

/**
 * A raised stone plate: a lumpy blob whose top-left facets catch light and whose
 * bottom-right falls into shadow, with a darkened rim (ambient occlusion). Many
 * overlapping plates build a genuinely craggy, three-dimensional rock face.
 */
export const stonePlate = (img, rnd, cx, cy, r, base, relief = 0.48) => {
  const lobes = 2 + Math.floor(rnd() * 3)
  for (let k = 0; k < lobes; k++) {
    const ox = Math.round((rnd() - 0.5) * r * 1.3)
    const oy = Math.round((rnd() - 0.5) * r * 1.3)
    const rr = Math.max(1, Math.round(r * (0.55 + rnd() * 0.6)))
    const inv = 1 / rr
    for (let dy = -rr; dy <= rr; dy++) for (let dx = -rr; dx <= rr; dx++) {
      const d2 = dx * dx + dy * dy
      if (d2 > rr * rr) continue
      const lit = (-dx * inv - dy * inv) * 0.7071 // dot(normal, top-left light)
      const edge = d2 * inv * inv // 0 centre → 1 rim
      let f = 1 + lit * relief - edge * 0.14
      if (rnd() < 0.16) f *= rnd() < 0.5 ? 0.88 : 1.12 // micro grain
      img.setWrap(cx + ox + dx, cy + oy + dy, shade(base, f))
    }
  }
}

/**
 * Horizontal sedimentary strata that WRAP both axes (warp periodic in x; band
 * period divides the tile in y). Sharpens each trough into a dark bedding seam
 * with a bright lip above it.
 */
export const strata = (img, rnd, bands, amp) => {
  const W = img.w
  const ph = rnd() * Math.PI * 2
  const warpF = 1 + Math.floor(rnd() * 2)
  const warpA = W * 0.02
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const warp = Math.sin((x / W) * Math.PI * 2 * warpF + ph) * warpA
    const v = Math.sin(((y + warp) / W) * Math.PI * 2 * bands + ph)
    let f = 1 + v * amp
    if (v < -0.88) f *= 0.84
    else if (v > 0.55 && v < 0.78) f *= 1.06
    img.setWrap(x, y, shade(img.get(x, y), f))
  }
}

/**
 * Angular crevice cracks: a dark fissure with a lit upper-left lip and a deep
 * lower-right shadow. Colours are sampled from the rock beneath, so this works
 * for any palette. The lips stay 1px at every S — that is the texel-sized fine
 * detail the fidelity contract asks for.
 */
export const reliefCracks = (img, rnd, n, dark) => {
  for (let ci = 0; ci < n; ci++) {
    let cx = Math.floor(rnd() * img.w), cy = Math.floor(rnd() * img.h)
    const len = 10 + Math.floor(rnd() * 26)
    let dir = rnd() < 0.5 ? 1 : -1
    for (let s = 0; s < len; s++) {
      img.setWrap(cx - 1, cy, shade(getWrap(img, cx - 1, cy), 1.4)) // lit lip
      img.setWrap(cx, cy - 1, shade(getWrap(img, cx, cy - 1), 1.3))
      img.setWrap(cx, cy, dark) // crevice floor
      if (rnd() < 0.5) img.setWrap(cx + 1, cy, shade(dark, 1.2))
      img.setWrap(cx + 1, cy + 1, shade(getWrap(img, cx + 1, cy + 1), 0.68)) // cast shadow
      cx += rnd() < 0.5 ? dir : rnd() < 0.5 ? 0 : -dir
      cy += rnd() < 0.72 ? 1 : 0
      if (rnd() < 0.12) dir = -dir
    }
  }
}

/** Fine mineral speckle: quartz glint, dark iron pits, optional tinted flecks. */
export const mineralSpeckle = (img, rnd, density, glints) => {
  const n = Math.floor(img.w * img.h * density)
  for (let i = 0; i < n; i++) {
    const x = Math.floor(rnd() * img.w), y = Math.floor(rnd() * img.h)
    const r = rnd()
    if (r < 0.38) img.setWrap(x, y, shade(img.get(x, y), 1.5))
    else if (r < 0.7) img.setWrap(x, y, shade(img.get(x, y), 0.6))
    else if (glints && glints.length && r < 0.86) img.setWrap(x, y, glints[Math.floor(rnd() * glints.length)])
    else img.setWrap(x, y, shade(img.get(x, y), rnd() < 0.5 ? 0.85 : 1.15))
  }
}

/**
 * The craggy-rock substrate every ore tile is cut into.
 * `o`: { seed, bases[], crevice, bands, strataAmp, crackN, speckle, glints[] }
 */
export const craggyRock = (S, o) => {
  const rnd = mulberry32(o.seed)
  const W = 64 * S
  const img = new Img(W, W)
  const bases = o.bases.map(hex)
  img.rect(0, 0, W, W, bases[(bases.length / 2) | 0])

  // 1) broad tonal blotches so a tiled field never looks uniform (STRUCTURAL)
  for (let i = 0; i < 6; i++)
    stonePlate(img, rnd, Math.floor(rnd() * W), Math.floor(rnd() * W), (9 + Math.floor(rnd() * 7)) * S, bases[Math.floor(rnd() * bases.length)], 0.16)

  // 2) the craggy rock face itself — dense overlapping lit plates (STRUCTURAL)
  for (let i = 0; i < 48 * S; i++)
    stonePlate(img, rnd, Math.floor(rnd() * W), Math.floor(rnd() * W), (3 + Math.floor(rnd() * 5)) * S, bases[Math.floor(rnd() * bases.length)], 0.52)

  // 3) S>=2: a second generation of SMALLER plates. At S=1 these would be
  //    sub-texel mush; from S=2 up they resolve as real secondary cragginess.
  if (S >= 2) {
    for (let i = 0; i < 30 * S; i++)
      stonePlate(img, rnd, Math.floor(rnd() * W), Math.floor(rnd() * W), 1 + Math.floor(rnd() * 2) * S, bases[Math.floor(rnd() * bases.length)], 0.6)
  }

  strata(img, rnd, o.bands ?? 3, o.strataAmp ?? 0.12)
  reliefCracks(img, rnd, (o.crackN ?? 6) * S, hex(o.crevice))

  // 4) S>=2: hairline capillary cracks — 1px, texel-sized, purely extra detail.
  if (S >= 2) {
    const fine = shade(hex(o.crevice), 1.5)
    for (let ci = 0; ci < 14 * S; ci++) {
      let cx = Math.floor(rnd() * W), cy = Math.floor(rnd() * W)
      for (let s = 0, len = 4 + Math.floor(rnd() * 9); s < len; s++) {
        img.setWrap(cx, cy, shade(getWrap(img, cx, cy), 0.72))
        if (rnd() < 0.3) img.setWrap(cx, cy - 1, fine)
        cx += rnd() < 0.5 ? 1 : -1
        cy += rnd() < 0.6 ? 1 : 0
      }
    }
  }

  // 5) S>=4: micro-pitting + per-texel facet sparkle. Only meaningful at 256px,
  //    where one texel is a genuine sub-millimetre chip of rock.
  if (S >= 4) {
    for (let i = 0; i < W * 2; i++) { // tiny dark pits with a lit upper lip
      const x = Math.floor(rnd() * W), y = Math.floor(rnd() * W)
      img.setWrap(x, y, shade(getWrap(img, x, y), 0.58))
      img.setWrap(x, y - 1, shade(getWrap(img, x, y - 1), 1.28))
    }
    for (let i = 0; i < W * 3; i++) { // crystalline micro-facets catching light
      const x = Math.floor(rnd() * W), y = Math.floor(rnd() * W)
      img.setWrap(x, y, shade(getWrap(img, x, y), 1.35))
    }
  }

  mineralSpeckle(img, rnd, o.speckle ?? 0.05, (o.glints || []).map(hex))
  return img
}

/**
 * A wandering, branching ore seam. `cols` = [lit facet, bright core, mid, shadow].
 * Returns the PATH (a list of [x, y]) so callers can cluster nuggets ALONG the
 * vein instead of scattering them at random — scattered lumps read as confetti,
 * lumps on the seam read as ore.
 *
 * Drawn in two passes, and the order matters: pass 1 gouges the recessed dark
 * channel for the WHOLE path, pass 2 lays the ore band into it. Doing both per
 * step would let each step's channel erase the previous step's ore.
 *
 * Seam WIDTH is structural (scales with S); the facet lines stay 1px.
 */
export const oreSeam = (img, rnd, S, cols, opts = {}) => {
  const W = img.w
  const veins = (opts.veins ?? 2) * S
  const channel = hex(opts.channel ?? '#0c0a07')
  const chR = Math.max(2, Math.round(2.4 * S)) // dark recess radius
  const halfW = Math.max(1, Math.round(1.1 * S)) // ore band half-width
  const paths = []

  for (let v = 0; v < veins; v++) {
    let cx = Math.floor(rnd() * W), cy = Math.floor(rnd() * W)
    const len = (26 + Math.floor(rnd() * 26)) * S
    let dir = rnd() < 0.5 ? 1 : -1
    const path = []
    for (let s = 0; s < len; s++) {
      path.push([cx, cy])
      cx += rnd() < 0.5 ? dir : 0
      cy += rnd() < 0.6 ? 1 : rnd() < 0.5 ? 0 : -1
      if (rnd() < 0.12) dir = -dir // angular jog
    }
    paths.push(path)
  }

  // pass 1 — gouge the recessed channel the ore sits in
  for (const path of paths) for (const [x, y] of path) blobWrap(img, x, y, chR, channel)

  // pass 2 — lay the ore band, faceted across its width (light from top-LEFT)
  for (const path of paths) {
    for (const [x, y] of path) {
      for (let w = -halfW; w <= halfW; w++) {
        const t = w / halfW // -1 lit edge → +1 shadow edge
        const c = hex(cols[t < -0.55 ? 0 : t < 0.25 ? 1 : t < 0.7 ? 2 : 3])
        img.setWrap(x + w, y, rnd() < 0.18 ? shade(c, 0.86) : c) // micro-variation
      }
      img.setWrap(x - halfW, y - 1, hex(cols[0])) // lit upper lip
      img.setWrap(x + halfW + 1, y + 1, shade(hex(cols[3]), 0.6)) // cast shadow
      if (rnd() < 0.2) img.setWrap(x + (rnd() < 0.5 ? halfW + 2 : -halfW - 2), y, hex(cols[2])) // stringer
      if (S >= 2 && rnd() < 0.3) img.setWrap(x - halfW + 1, y, hex(cols[0])) // facet glint
      if (S >= 4 && rnd() < 0.25) img.setWrap(x + Math.round(halfW * 0.4), y, hex(cols[1])) // core sparkle
    }
  }
  return paths.flat()
}

/** Rounded, top-lit metallic nugget embedded in the rock. */
export const nugget = (img, rnd, x, y, r, base, glint) => {
  const inv = 1 / r
  for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    const d2 = dx * dx + dy * dy
    if (d2 > r * r) continue
    img.setWrap(x + dx, y + dy, shade(base, 1 + (-dx * inv - dy * inv) * 0.7071 * 0.6 - d2 * inv * inv * 0.12))
  }
  for (let dx = -r; dx <= r; dx++) img.setWrap(x + dx, y + r + 1, shade(getWrap(img, x + dx, y + r + 1), 0.7)) // contact shadow
  img.setWrap(x - 1, y - 1, glint)
}
