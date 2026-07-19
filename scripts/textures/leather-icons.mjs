/**
 * LEATHER-CHAIN ITEM ICONS — 16*S cutout icons for the skinning → tanning →
 * hardening → armour-crafting loop.
 * Contract ids: `item-skin`, `item-hardened-leather`,
 * `item-armor-leather-light`, `item-armor-leather-medium`,
 * `item-armor-leather-heavy`.
 *
 * These are CUTOUTS: `wrap = false`, so `saveLod` runs no `finishTile` and the
 * Scale2x clamps instead of wrapping. Every draw fn ends with `img.outline()`,
 * the signature dark contour that makes an icon read in the inventory grid.
 *
 * ── THE FAMILY READ (why each icon looks the way it does) ───────────────────
 * These five must sit beside three icons the monolith already ships, and the
 * material chain must be legible AT 16px, where a viewer gets a silhouette and
 * about three colours. So each stage is separated on BOTH axes at once:
 *
 *   item-leather   (existing) — flat TAN rectangle, stitch dots.   soft, tanned
 *   item-fell      (existing) — round FURRY disc, muted grey-brown. a pelt
 *   item-armor-leather (existing) — plain mid-brown tunic, arm stubs, seam
 *
 *   item-skin      (new) — RAW: pink flesh-side up, four leg flaps (a stretched
 *                   pelt star), brown fur fringe only at the rim. The pink is
 *                   the whole point — it is the only pink icon in the chain, so
 *                   raw skin can never be confused with tanned `leather`, and
 *                   the angular star silhouette separates it from round `fell`.
 *   item-hardened-leather (new) — BOILED: near-black-brown DOMED plate, rounded
 *                   corners, brass rivets, hard lacquer specular. Darkest and
 *                   glossiest link in the chain; `leather` is flat and matte, so
 *                   dome-shading + gloss carries the "stiffened" read.
 *
 * ── THE ARMOUR PROGRESSION ─────────────────────────────────────────────────
 * The three armours share one torso family but must never be a palette swap —
 * at 16px a hue step alone is invisible in an inventory grid. Each tier changes
 * the SILHOUETTE first and the tone second (each tier darker than the last):
 *
 *   light  — sleeveless jerkin. NARROW shoulders, NO arm stubs, tan, an X-laced
 *            open front. Reads flimsy. (Also: the missing arm stubs are what
 *            separates it from the existing `item-armor-leather`, which has them.)
 *   medium — capped sleeves + shoulder pads, a chest strap, four studs, mid brown.
 *   heavy  — BROAD pauldrons, three layered horizontal lames, studs along every
 *            lame, a high collar, near-black brown. Reads bulky and armoured.
 *
 * So the outline alone ranks them: narrow → normal → wide + banded.
 */
import { Img, hex, shade, mix, mulberry32 } from '../lib/spritegen.mjs'

/**
 * `Img.set` rounds its coordinates but `Img.get` does NOT — it indexes the
 * buffer directly, so a fractional x/y reads `undefined` and every alpha guard
 * built on it silently fails closed (the detail just never draws). Every
 * S-scaled coordinate here is potentially fractional at S=1, so all reads go
 * through this rounding wrapper.
 */
const at = (img, x, y) => img.get(Math.round(x), Math.round(y))

// Hues stay in the leather family the monolith already uses (`p.leather`
// 0x7a5230 and the `item-leather` tan ramp) — no new colour family, so no
// `src/dream/palette.ts` ramp is needed.
const p = {
  // raw skin — flesh side
  flesh: hex('#bf8b74'), fleshD: hex('#96604d'), fleshL: hex('#dcab93'), fleshDD: hex('#6d4234'),
  fur: hex('#6a5140'), furD: hex('#453527'),
  // tanned leather — the SAME ramp as the seamless `leather` tile (leather.mjs),
  // so the finished-good icon reads as a cut of that hide
  leat: hex('#9a663a'), leatD: hex('#6d4526'), leatL: hex('#c08a55'), leatDD: hex('#4e3018'),
  crease: hex('#5c3a1f'), thread: hex('#e4d3a8'),
  // hardened / boiled leather
  hard: hex('#4e3118'), hardD: hex('#2b1a0b'), hardL: hex('#7a4f26'), hardLL: hex('#a06e37'),
  brass: hex('#b08830'), brassL: hex('#e8c463'), brassD: hex('#6f5216'),
  // armour tiers (each darker than the last)
  tan: hex('#8f6538'), tanD: hex('#5f4120'), tanL: hex('#b98a51'),
  mid: hex('#6d4a28'), midD: hex('#432c14'), midL: hex('#94693c'),
  // Heavy stays the darkest tier, but not so dark that the outline swallows it —
  // #4a3018 under the contour read as a black hole in the inventory grid.
  dark: hex('#573923'), darkD: hex('#33200e'), darkL: hex('#7a5330'),
  steel: hex('#c8d0dc'), steelD: hex('#8a94a4'),
  gap: [12, 10, 14, 255] // the neck hole — matches the monolith's torsoIcon
}

/** Paint the 1-texel rim of the silhouette — a fur fringe / worn edge. */
const rim = (img, col) => {
  const copy = Buffer.from(img.data)
  const solid = (x, y) => x >= 0 && y >= 0 && x < img.w && y < img.h && copy[(y * img.w + x) * 4 + 3] > 0
  for (let y = 0; y < img.h; y++) for (let x = 0; x < img.w; x++) {
    if (!solid(x, y)) continue
    if (!solid(x - 1, y) || !solid(x + 1, y) || !solid(x, y - 1) || !solid(x, y + 1)) img.set(x, y, col)
  }
}

// ─── LEATHER — a cut of finished tanned hide (the tanning-rack output) ──────
// Reads as a soft, flexible sheet: a rounded rectangle in the `leather` tile's
// tan ramp, a turned-over ("dog-eared") top-right corner that sells flexibility
// (vs. the rigid hardened plate), a stitched edge, and grain/sheen so it is
// unmistakably tanned leather — not the raw pink `skin` nor the dark `hardened`.
const drawLeather = (S) => {
  const rnd = mulberry32(7106)
  const img = new Img(16 * S, 16 * S)
  const x0 = 2 * S, y0 = 2.4 * S, x1 = 14 * S, y1 = 13.2 * S
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2

  // rounded-corner sheet via a superellipse, dome-free (leather lies flat/soft)
  const rx = (x1 - x0) / 2, ry = (y1 - y0) / 2
  for (let y = Math.floor(y0); y <= y1; y++) for (let x = Math.floor(x0); x <= x1; x++) {
    const dx = (x - cx) / rx, dy = (y - cy) / ry
    if (Math.pow(Math.abs(dx), 5) + Math.pow(Math.abs(dy), 5) > 1) continue
    // gentle top-left key light across a near-flat sheet
    const lit = (-dx - dy) * 0.7071
    img.set(x, y, shade(p.leat, 1 + lit * 0.16))
  }

  // turned-over top-right corner: the outer wedge shows the UNDERSIDE (darker),
  // with a bright fold line — the tell that this is a limp sheet, not a rigid plate
  const fx = 10.6 * S
  for (let y = Math.floor(y0); y <= y0 + 3.4 * S; y++) for (let x = Math.floor(fx); x <= x1; x++) {
    if ((x - fx) + (y - y0) < 3.4 * S) continue // outer wedge only (above the fold diagonal)
    if (img.get(x, y)[3] === 0) continue
    img.set(x, y, shade(p.leatDD, 1 + ((x - fx) / (4 * S)) * 0.25)) // underside, lighter toward the tip
  }
  // the fold crease itself (bright leather edge catching light)
  for (let t = 0; t <= 3.4 * S; t++) {
    const x = Math.round(fx + t), y = Math.round(y0 + 3.4 * S - t)
    if (img.get(x, y)[3] > 0) img.set(x, y, p.leatL)
  }

  // grain: subtle tonal mottle so the sheet isn't a flat swatch — STRUCTURAL-ish,
  // sparse at S=1 so it doesn't turn to noise
  for (let i = 0; i < 10 * S * S; i++) {
    const x = Math.floor(x0 + rnd() * (x1 - x0)), y = Math.floor(y0 + rnd() * (y1 - y0))
    const u = img.get(x, y)
    if (u[3] === 0) continue
    img.set(x, y, shade(u, rnd() < 0.5 ? 0.92 : 1.07))
  }

  // stitched edge: dashed thread just inside the rim
  if (S >= 2) {
    let k = 0
    for (let a = 0; a < 72; a++) {
      const t = (a / 72) * Math.PI * 2
      const sx = Math.round(cx + Math.cos(t) * rx * 0.86), sy = Math.round(cy + Math.sin(t) * ry * 0.86)
      if (img.get(sx, sy)[3] === 0) continue
      if (k++ % 2 === 0) img.set(sx, sy, p.thread)
    }
    // two soft horizontal creases across the belly
    for (const cyf of [0.42, 0.66]) {
      const yy = Math.round(y0 + (y1 - y0) * cyf)
      for (let x = Math.round(x0 + 2 * S); x < x1 - 1.5 * S; x++) {
        if (img.get(x, yy)[3] > 0) img.set(x, yy, shade(img.get(x, yy), 0.82))
      }
    }
  }

  // S>=4: pore stipple, a broad sheen band, brighter thread crowns
  if (S >= 4) {
    for (let i = 0; i < 120 * S; i++) {
      const x = Math.floor(rnd() * 16 * S), y = Math.floor(rnd() * 16 * S)
      const u = img.get(x, y)
      if (u[3] === 0) continue
      img.set(x, y, shade(u, rnd() < 0.5 ? 0.95 : 1.05))
    }
    for (let i = 0; i < 5 * S; i++) {
      const x = Math.round(cx - 3 * S + i * 0.5), y = Math.round(cy - 2.6 * S + i)
      if (img.get(x, y)[3] > 0) img.set(x, y, mix(img.get(x, y), p.leatL, 0.5))
    }
  }
  img.outline()
  return img
}

// ─── SKIN — the raw drop, straight off the carcass ──────────────────────────
// LAYOUT: every mark stays inside x/y ∈ [1*S, 14*S] of the 16*S canvas.
// `outline()` needs a free texel on all four sides — art that touches the border
// gets its contour clipped and reads as cut off in the grid.
const drawSkin = (S) => {
  const rnd = mulberry32(7101)
  const img = new Img(16 * S, 16 * S)
  const cx = 8 * S, cy = 8.6 * S

  // Torso of the pelt + four leg flaps + a neck nub = the stretched-hide star.
  // STRUCTURAL, so every coordinate scales with S.
  // The fore-legs are SHORT and BROAD on purpose. Long thin flaps reaching the
  // top corners stopped reading as legs and turned the icon into an insect with
  // antennae; stubby flaps keep the stretched-hide read.
  img.ellipse(cx, cy, 4.3 * S, 4.4 * S, p.flesh)
  img.tri(4.6 * S, 6.4 * S, 2.6 * S, 4.0 * S, 6.8 * S, 4.4 * S, p.flesh) // fore-left
  img.tri(11.4 * S, 6.4 * S, 13.4 * S, 4.0 * S, 9.2 * S, 4.4 * S, p.flesh) // fore-right
  img.tri(4.8 * S, 11.0 * S, 2.6 * S, 13.2 * S, 7.2 * S, 12.8 * S, p.flesh) // hind-left
  img.tri(11.2 * S, 11.0 * S, 13.4 * S, 13.2 * S, 8.8 * S, 12.8 * S, p.flesh) // hind-right
  img.tri(6.8 * S, 5.4 * S, 9.2 * S, 5.4 * S, 8.0 * S, 3.0 * S, p.flesh) // neck / head

  // Form: top-left key light, belly AO. Same light rig as the ore chunks, so the
  // whole item set is lit from one direction.
  for (let y = 0; y < 16 * S; y++) for (let x = 0; x < 16 * S; x++) {
    if (img.get(x, y)[3] === 0) continue
    const dx = (x - cx) / (5 * S), dy = (y - cy) / (5 * S)
    const lit = (-dx - dy) * 0.7071
    img.set(x, y, shade(p.flesh, 1 + lit * 0.3 - (dx * dx + dy * dy) * 0.12))
  }

  // Fur fringe: the hide is flesh-side-up, so fur only shows as a rim. This is
  // what says "raw skin" rather than "tanned hide" at a glance.
  rim(img, p.fur)

  // Membrane veins radiating from the spine — texel-sized FINE detail.
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.6
    for (let t = 1 * S; t < 3.6 * S; t++) {
      const x = Math.round(cx + Math.cos(a) * t), y = Math.round(cy + Math.sin(a) * t)
      if (img.get(x, y)[3] === 0) continue
      img.set(x, y, shade(img.get(x, y), 0.84))
    }
  }

  // S>=2: a wet sheen on the upper-left flesh, a darker spine line, ragged fur tufts
  if (S >= 2) {
    for (let y = -1.6 * S; y <= 1.6 * S; y++) for (let x = -2 * S; x <= 2 * S; x++) {
      const dx = x / (2 * S), dy = y / (1.6 * S)
      if (dx * dx + dy * dy > 1) continue
      const px = Math.round(cx - 1.6 * S + x), py = Math.round(cy - 2 * S + y)
      if (img.get(px, py)[3] === 0) continue
      img.set(px, py, mix(img.get(px, py), p.fleshL, 0.45 * (1 - (dx * dx + dy * dy))))
    }
    for (let y = Math.round(cy - 3.4 * S); y < cy + 3.4 * S; y++) {
      if (at(img, cx, y)[3] === 0) continue
      img.set(cx, y, shade(at(img, cx, y), 0.8))
    }
    // fur tufts poking inward from the rim — ALPHA-GUARDED, never into open space
    for (let i = 0; i < 18 * S; i++) {
      const x = Math.floor(rnd() * 16 * S), y = Math.floor(rnd() * 16 * S)
      const u = img.get(x, y)
      if (u[3] === 0) continue
      if (u[0] === p.fur[0] && u[1] === p.fur[1] && rnd() < 0.5) img.set(x, y, p.furD)
    }
  }

  // S>=4: capillary flecks, pore grain and a hot wet specular point
  if (S >= 4) {
    for (let i = 0; i < 110 * S; i++) {
      const x = Math.floor(rnd() * 16 * S), y = Math.floor(rnd() * 16 * S)
      const u = img.get(x, y)
      if (u[3] === 0) continue
      img.set(x, y, shade(u, rnd() < 0.5 ? 0.93 : 1.07)) // pore grain
    }
    for (let i = 0; i < 20 * S; i++) { // capillaries — only on flesh, never on fur
      const x = Math.floor(rnd() * 16 * S), y = Math.floor(rnd() * 16 * S)
      const u = img.get(x, y)
      if (u[3] === 0 || u[0] < 130) continue
      img.set(x, y, p.fleshD)
      if (rnd() < 0.5 && img.get(x + 1, y)[3] > 0 && img.get(x + 1, y)[0] >= 130) img.set(x + 1, y, p.fleshDD)
    }
    for (let i = 0; i < 6 * S; i++) { // wet specular sparkle inside the sheen
      const x = Math.round(cx - 2 * S + rnd() * 2.4 * S), y = Math.round(cy - 2.6 * S + rnd() * 2 * S)
      if (img.get(x, y)[3] === 0) continue
      img.set(x, y, p.fleshL)
    }
  }
  img.outline()
  return img
}

// ─── HARDENED LEATHER — cuir bouilli: boiled, moulded, riveted ──────────────
const drawHardened = (S) => {
  const rnd = mulberry32(7102)
  const img = new Img(16 * S, 16 * S)
  const cx = 8 * S - 0.5, cy = 8 * S - 0.5, rx = 5.6 * S, ry = 5.6 * S

  // Rounded-corner plate via a superellipse (|x|^4 + |y|^4 <= 1). The DOME
  // shading is the whole read: `item-leather` is a flat matte rectangle, so a
  // plate that catches light across a curve is unmistakably the stiffened one.
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
    const dx = (x - cx) / rx, dy = (y - cy) / ry
    const d = dx * dx * dx * dx + dy * dy * dy * dy
    if (d > 1) continue
    const lit = (-dx - dy) * 0.7071
    img.set(x, y, shade(p.hard, 1 + lit * 0.55 - d * 0.22))
  }

  // Hard rim bevel: lit top/left, near-black bottom/right — sells the thickness.
  const copy = Buffer.from(img.data)
  const solid = (x, y) => x >= 0 && y >= 0 && x < img.w && y < img.h && copy[(y * img.w + x) * 4 + 3] > 0
  for (let y = 0; y < 16 * S; y++) for (let x = 0; x < 16 * S; x++) {
    if (!solid(x, y)) continue
    if (!solid(x, y - 1) || !solid(x - 1, y)) img.set(x, y, p.hardL)
    if (!solid(x, y + 1) || !solid(x + 1, y)) img.set(x, y, p.hardD)
  }

  // Four brass rivets — FINE detail, one texel at S=1, a real head above that.
  const rivets = [[4, 4], [11, 4], [4, 11], [11, 11]]
  for (const [rxp, ryp] of rivets) {
    const x = Math.round(rxp * S + (S - 1) / 2), y = Math.round(ryp * S + (S - 1) / 2)
    if (S === 1) { img.set(x, y, p.brass); continue }
    img.ellipse(x, y, S * 0.7, S * 0.7, p.brass)
    img.set(x - 1, y - 1, p.brassL) // key-lit crown
    img.set(x + 1, y + 1, p.brassD) // contact shadow
  }

  // S>=2: stitch holes around the rim + the lacquer specular streak
  if (S >= 2) {
    for (let a = 0; a < 40; a++) {
      const t = (a / 40) * Math.PI * 2
      const sx = Math.round(cx + Math.cos(t) * rx * 0.82), sy = Math.round(cy + Math.sin(t) * ry * 0.82)
      if (img.get(sx, sy)[3] === 0) continue
      if (a % 2 === 0) img.set(sx, sy, p.hardD)
    }
    // soft gloss on the lit shoulder of the dome — a compact upper-left
    // highlight patch (an ellipse, not a streak), so it reads as a curved
    // lacquered surface catching light rather than a stray scratch.
    for (let y = -1.6 * S; y <= 1.6 * S; y++) for (let x = -2 * S; x <= 2 * S; x++) {
      const dx = x / (2 * S), dy = y / (1.6 * S)
      const d2 = dx * dx + dy * dy
      if (d2 > 1) continue
      const px = Math.round(cx - 2 * S + x), py = Math.round(cy - 2.2 * S + y)
      if (img.get(px, py)[3] === 0) continue
      img.set(px, py, mix(img.get(px, py), p.hardLL, 0.5 * (1 - d2)))
    }
  }

  // S>=4: leather grain, a couple of fine hairline stress cracks and a hot head
  if (S >= 4) {
    for (let i = 0; i < 150 * S; i++) {
      const x = Math.floor(rnd() * 16 * S), y = Math.floor(rnd() * 16 * S)
      const u = img.get(x, y)
      if (u[3] === 0) continue
      img.set(x, y, shade(u, rnd() < 0.5 ? 0.9 : 1.1))
    }
    // two short hairline cracks in the lower-right (away from the gloss), subtle
    // so they read as boiled-leather stress lines, not a scribble
    for (let c = 0; c < 2; c++) {
      let x = Math.round(cx + (0.5 + rnd() * 2) * S), y = Math.round(cy + (0.5 + rnd() * 2) * S)
      for (let s = 0; s < 3.5 * S; s++) {
        if (img.get(x, y)[3] > 0) img.set(x, y, shade(img.get(x, y), 0.82))
        x += rnd() < 0.55 ? 1 : 0
        y += rnd() < 0.45 ? 1 : 0
      }
    }
    // hot specular pip inside the gloss patch
    for (let i = 0; i < 3 * S; i++) {
      const x = Math.round(cx - 2.4 * S + rnd() * 1.4 * S), y = Math.round(cy - 2.6 * S + rnd() * 1.4 * S)
      if (img.get(x, y)[3] > 0) img.set(x, y, p.hardLL)
    }
  }
  img.outline()
  return img
}

// ─── LEATHER ARMOUR — one torso engine, three genuinely different builds ────
/**
 * `tier` drives SILHOUETTE first, tone second:
 *   1 light  — narrow shoulders, no sleeves, X-lacing
 *   2 medium — capped sleeves, shoulder pads, chest strap, studs
 *   3 heavy  — broad pauldrons, three lames, studs per lame, high collar
 */
const leatherArmor = (seed, tier, base, baseD, baseL) => (S) => {
  const rnd = mulberry32(seed)
  const img = new Img(16 * S, 16 * S)

  // Torso half-width grows with the tier — the outline alone ranks the three.
  // BORDER BUDGET: the heavy pauldrons are the widest marks in this file and
  // must still leave `outline()` a free column. Art therefore stops at 13*S:
  // 4.0 (halfW) + 1.6 (pauldron) puts the far edge at 13.6*S → texel 13, contour
  // at 14, column 15 free. Earlier values reached texel 14 and pinned the
  // contour to the canvas edge, which read as an off-centre, cut-off icon.
  const halfW = [3.2, 3.8, 4.0][tier - 1] * S
  const cx = 8 * S
  const top = 4 * S, bot = 13 * S

  // shoulders / arms — STRUCTURAL
  if (tier === 1) {
    // sleeveless jerkin: bare, sloped shoulder line, armholes cut away
    img.rect(cx - halfW, top, halfW * 2, 1.6 * S, base)
    img.tri(cx - halfW, top, cx - halfW - 0.9 * S, top + 1.8 * S, cx - halfW, top + 1.8 * S, baseD)
    img.tri(cx + halfW, top, cx + halfW + 0.9 * S, top + 1.8 * S, cx + halfW, top + 1.8 * S, baseD)
  } else if (tier === 2) {
    // capped sleeves + rounded shoulder pads
    img.rect(cx - halfW - 1.6 * S, top + 0.6 * S, 1.8 * S, 3.2 * S, baseD)
    img.rect(cx + halfW - 0.2 * S, top + 0.6 * S, 1.8 * S, 3.2 * S, baseD)
    img.ellipse(cx - halfW - 0.4 * S, top + 0.8 * S, 1.7 * S, 1.4 * S, baseL)
    img.ellipse(cx + halfW + 0.4 * S, top + 0.8 * S, 1.7 * S, 1.4 * S, baseL)
  } else {
    // broad, layered pauldrons — the widest silhouette in the set
    img.rect(cx - halfW - 1.6 * S, top + 0.4 * S, 1.8 * S, 4.4 * S, baseD)
    img.rect(cx + halfW - 0.2 * S, top + 0.4 * S, 1.8 * S, 4.4 * S, baseD)
    for (let k = 0; k < 2; k++) { // two stacked lames per pauldron
      const yy = top + 0.4 * S + k * 1.9 * S
      img.ellipse(cx - halfW - 0.2 * S, yy + 0.6 * S, 1.4 * S, 1.1 * S, k ? base : baseL)
      img.ellipse(cx + halfW + 0.2 * S, yy + 0.6 * S, 1.4 * S, 1.1 * S, k ? base : baseL)
    }
  }

  // body
  img.rect(cx - halfW, top + 1.4 * S, halfW * 2, bot - top - 1.4 * S, base)
  img.rect(cx - halfW, bot - S, halfW * 2, S, baseD) // hem

  // neck hole — the monolith's torsoIcon uses this exact dark gap colour
  const neckW = [1.8, 2.0, 2.4][tier - 1] * S
  img.rect(cx - neckW / 2, top, neckW, tier === 3 ? 1.4 * S : S, p.gap)
  if (tier === 3) img.rect(cx - neckW / 2 - 0.7 * S, top, neckW + 1.4 * S, 0.6 * S, baseL) // high collar

  // tier furniture
  if (tier === 1) {
    // X-lacing down an open front — reads "flimsy, tied on"
    for (let i = 0; i < 5; i++) {
      const y = Math.round(top + 2.4 * S + i * 1.6 * S)
      if (y > bot - 1.5 * S) break
      img.set(cx - 1 * S, y, baseD)
      img.set(cx + 1 * S, y, baseD)
      if (S >= 2) { img.set(cx, y + 0.5 * S, baseL); img.set(cx, y - 0.5 * S, baseL) }
    }
  } else if (tier === 2) {
    img.rect(cx - halfW, top + 4.6 * S, halfW * 2, 1.4 * S, baseD) // chest strap
    img.rect(cx - halfW, top + 7.4 * S, halfW * 2, 1.0 * S, baseD) // waist belt
    for (const [sx, sy] of [[-2, 3], [2, 3], [-2, 7.6], [2, 7.6]]) // four studs
      img.set(Math.round(cx + sx * S), Math.round(top + sy * S), p.steel)
  } else {
    // Three layered lames across the chest, each with a stud PAIR. Two studs per
    // lame, not three: nine steel dots on a near-black torso stopped reading as
    // studs at 16px and turned into an anonymous polka-dot grid. The lame gap is
    // `baseD` rather than the black `p.gap` for the same reason — black gaps ate
    // the plates and the icon collapsed into a blob.
    for (let l = 0; l < 3; l++) {
      const y = Math.round(top + 2.2 * S + l * 2.4 * S)
      img.rect(cx - halfW, y, halfW * 2, 1.8 * S, l % 2 ? baseD : base)
      img.rect(cx - halfW, y + 1.8 * S - Math.max(1, 0.4 * S), halfW * 2, Math.max(1, 0.4 * S), baseD)
      for (const k of [-1, 1]) img.set(Math.round(cx + k * 2.4 * S), y + Math.round(0.6 * S), p.steel)
    }
  }

  // S>=2: lit near edge / shaded far edge down the body, stitch row on the hem
  if (S >= 2) {
    const xL = Math.round(cx - halfW), xR = Math.round(cx + halfW - 1)
    for (let y = Math.round(top + 1.4 * S); y < bot; y++) {
      if (at(img, xR, y)[3] > 0) img.set(xR, y, shade(base, 0.78))
      if (at(img, xL, y)[3] > 0) img.set(xL, y, shade(base, 1.18))
    }
    if (tier !== 1) {
      const hemY = Math.round(bot - 1.6 * S)
      for (let x = xL + 1; x < xR; x += 2) if (at(img, x, hemY)[3] > 0) img.set(x, hemY, shade(base, 0.72))
    }
  }

  // S>=4: leather grain, wear scuffs on the shoulders, stud highlights
  if (S >= 4) {
    for (let i = 0; i < 190 * S; i++) {
      const x = Math.floor(rnd() * 16 * S), y = Math.floor(rnd() * 16 * S)
      const u = img.get(x, y)
      if (u[3] === 0) continue
      img.set(x, y, shade(u, rnd() < 0.5 ? 0.94 : 1.06)) // grain
    }
    for (let i = 0; i < 26 * S; i++) { // scuffs — upper body only
      const x = Math.floor(rnd() * 16 * S), y = Math.floor(top + rnd() * 4 * S)
      const u = img.get(x, y)
      if (u[3] === 0) continue
      img.set(x, y, shade(u, 1.16))
    }
    for (let y = 0; y < 16 * S; y++) for (let x = 0; x < 16 * S; x++) { // crown every steel stud
      const u = img.get(x, y)
      if (u[3] === 0 || u[0] !== p.steel[0] || u[1] !== p.steel[1] || u[2] !== p.steel[2]) continue
      if (img.get(x - 1, y - 1)[3] > 0) img.set(x - 1, y - 1, shade(p.steel, 1.2))
      if (img.get(x + 1, y + 1)[3] > 0) img.set(x + 1, y + 1, p.steelD)
    }
  }
  img.outline()
  return img
}

export const textures = [
  // item-leather: the finished tanned-hide cut (replaces the old flat legacy
  // PNG that had no generator) — same tan ramp as the seamless `leather` tile
  { name: 'item-leather', wrap: false, draw: drawLeather, authored4x: true },
  { name: 'item-skin', wrap: false, draw: drawSkin, authored4x: true },
  { name: 'item-hardened-leather', wrap: false, draw: drawHardened, authored4x: true },
  // Light → heavy: each tier is WIDER, DARKER and more layered than the last.
  { name: 'item-armor-leather-light', wrap: false, authored4x: true, draw: leatherArmor(7103, 1, p.tan, p.tanD, p.tanL) },
  { name: 'item-armor-leather-medium', wrap: false, authored4x: true, draw: leatherArmor(7104, 2, p.mid, p.midD, p.midL) },
  { name: 'item-armor-leather-heavy', wrap: false, authored4x: true, draw: leatherArmor(7105, 3, p.dark, p.darkD, p.darkL) }
]
