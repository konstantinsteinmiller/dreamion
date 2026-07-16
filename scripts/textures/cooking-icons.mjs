/**
 * COOKING ITEM ICONS — 16*S cutout icons for the cooking / cookbook loop, plus
 * the one world forage sprite the loop needs.
 * Contract ids: `item-rice`, `item-berry`, `item-rice-bread`, `item-fruit-salad`,
 * `item-meat-hangover`, `item-mushroom-stew`, `item-hearty-roast`,
 * `item-arcane-broth`, `item-recipe`, and the forage cutout `berry-bush`.
 *
 * These are CUTOUTS: `wrap = false`, so `saveLod` runs no `finishTile` and the
 * Scale2x clamps instead of wrapping. Every draw fn ends with `img.outline()`,
 * the signature dark contour that makes an icon read in the inventory grid.
 *
 * ── THE FAMILY READ (why each icon looks the way it does) ───────────────────
 * These nine icons must sit beside six the monolith already ships, in a grid
 * where the viewer gets a SILHOUETTE and about three colours:
 *
 *   item-apple        (existing) — one big RED sphere, stem + green leaf
 *   item-bread        (existing) — WIDE golden oval, diagonal slashes
 *   item-meat         (existing) — small brown chunk + a bone to the right
 *   item-meat-grilled (existing) — flat wide steak, three diagonal grill marks
 *   item-mushroom     (existing) — brown domed cap + cream stalk
 *   item-stew         (existing) — WIDE, FLAT, brown WOODEN BOWL, brown contents
 *
 * Five of the new icons are "a portion of food", which is exactly the trap: five
 * bowls would be five identical icons. So every one gets a DIFFERENT VESSEL, and
 * the vessel silhouette — not the hue — is what ranks them at 16px:
 *
 *   fruit-salad   — pale CLAY BOWL, fruit heaped in a mound ABOVE the rim
 *   mushroom-stew — round black IRON POT with side lugs, caps poking out
 *   meat-hangover — tall wooden TANKARD with a handle, a bone poking out
 *   hearty-roast  — a joint on a wide grey PEWTER PLATTER
 *   arcane-broth  — a footed GOBLET (stem + foot), fiercely blue
 *
 * `item-stew` is a wide flat wooden bowl; `item-mushroom-stew` is a round black
 * iron cauldron with two lugs and mushroom caps breaking the surface. Different
 * vessel, different value (pale wood vs near-black iron), different outline. They
 * cannot collide.
 *
 * ── THE MANA HINT ──────────────────────────────────────────────────────────
 * `arcane-broth` restores mana percentually, `fruit-salad` and `mushroom-stew`
 * restore mana as well as health. All three carry `p.mana` — the EXACT hue of
 * the existing `item-potion-mana` (#3050c8) — so the player reads "mana" from a
 * cue the potion already taught them. It is the whole liquid in the goblet, a
 * violet sheen on the stew's surface, and the berry chunks in the salad.
 *
 * ── THE SIX-WAY SHARED RECIPE SCROLL ───────────────────────────────────────
 * `item-recipe` is ONE icon behind six different scroll items, so it must say
 * "a written recipe" generically while never being mistaken for the four paper
 * icons already in the game:
 *   item-scroll-fire / -fireball / -return — cream sheet rolled at TOP+BOTTOM
 *                                            (vertical rolls), a WAX SEAL
 *   item-map                               — a big flat cream rect, fold lines,
 *                                            blue/red terrain marks, no rolls
 * So the recipe is rolled on the LEFT and RIGHT (horizontal roll axis — the
 * opposite orientation), is warm TAN parchment rather than cream, carries NO wax
 * seal, and has a GREEN HERB SPRIG laid across it. The sprig is the food signal:
 * at 16px hue is the strongest cue available, and green-on-parchment is the only
 * place green meets paper anywhere in the item set.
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

/**
 * `Img.rect` does not round either: a fractional `w` truncates to fewer texels
 * than intended, and any sub-texel size (`0.4 * S` at S=1) collapses to ZERO and
 * silently draws nothing. Fine detail must survive at S=1, so every rect goes
 * through this rounding wrapper with a 1-texel floor.
 */
const R = (img, x, y, w, h, c) =>
  img.rect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h)), c)

/**
 * A lit dome — the shared light rig for this whole file (top-left key light,
 * radial ambient occlusion), identical to the one the ore chunks and the raw
 * skin use, so every item in the game is lit from the same direction.
 */
const dome = (img, cx, cy, rx, ry, col, k = 0.42, ao = 0.18) => {
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++)
    for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      const dx = (x - cx) / rx, dy = (y - cy) / ry
      const d2 = dx * dx + dy * dy
      if (d2 > 1) continue
      const lit = (-dx - dy) * 0.7071
      img.set(x, y, shade(col, 1 + lit * k - d2 * ao))
    }
}

/** Speckle `col` over opaque texels only — never into open space. */
const grain = (img, rnd, S, n, f) => {
  for (let i = 0; i < n * S; i++) {
    const x = Math.floor(rnd() * img.w), y = Math.floor(rnd() * img.h)
    const u = img.get(x, y)
    if (u[3] === 0) continue
    img.set(x, y, shade(u, f(rnd)))
  }
}

const p = {
  // rice — pale, warm-cast grain. The only near-white food in the set.
  rice: hex('#ece4cc'), riceL: hex('#fbf6e6'), riceD: hex('#c2b598'), riceDD: hex('#9a8d70'),
  sack: hex('#a8895a'), sackD: hex('#755c33'), sackL: hex('#c6a878'),
  // berry — a blue-violet fruit. Deliberately NOT the red of `item-apple` or of
  // `herb-plant`'s berry cluster: `berry` must never read as either.
  // The base is kept BRIGHT (luma ~120): the first pass used #5548a8 (luma 87),
  // which sat so close to the #12100c contour that the fruit read as one murky
  // blob with no internal form. `berryDD` stays dark — it is the separating rim.
  berry: hex('#6a5ac8'), berryL: hex('#a898f0'), berryD: hex('#3d3080'), berryDD: hex('#1e1744'),
  bloom: hex('#a9a0d8'), // the dusty wax bloom on a fresh berry
  // greens — `leaf` matches the monolith's `herb-plant` front leaves exactly
  leaf: hex('#4f9a4a'), leafD: hex('#2f6b30'), leafL: hex('#77c46a'), stem: hex('#3f7a2a'),
  twig: hex('#5a4028'), twigD: hex('#3a2a18'),
  // rice bread — PALE crust. `item-bread` is golden #c89858; this is deliberately
  // a full tone lighter so the two loaves never share a value at 16px.
  crust: hex('#d8c69a'), crustL: hex('#f0e4c0'), crustD: hex('#a8926a'), crumb: hex('#f6f1e0'),
  crustDD: hex('#7e6a44'), // the shadow INSIDE a score cut — see `drawRiceBread`
  // meats — rich red-brown. `item-meat-grilled` is mid-brown #7a3f1e; the roast
  // is redder and darker, which is what "rich" has to mean at this size.
  meat: hex('#8a3a2a'), meatL: hex('#b4553a'), meatD: hex('#5a2216'), meatDD: hex('#3a1410'),
  glaze: hex('#c66a34'),
  bone: hex('#ddd2b8'), boneD: hex('#a89768'), boneL: hex('#f2ecd8'),
  // vessels
  wood: hex('#8a5a30'), woodD: hex('#5a3a1c'), woodL: hex('#a5713a'),
  // Cast iron. Kept a step off black: at #4a4d54 the pot's own form was swallowed
  // by the #12100c contour and it read as a flat silhouette. It still sits far
  // below `item-stew`'s pale wood, which is the separation that matters.
  iron: hex('#585c66'), ironD: hex('#2e3138'), ironL: hex('#848a96'),
  clay: hex('#d8cbb0'), clayD: hex('#a4967a'), clayL: hex('#efe6cf'),
  pewter: hex('#9aa0aa'), pewterD: hex('#6a707a'), pewterL: hex('#c6ccd6'),
  // MANA — the exact `item-potion-mana` liquid hue (#3050c8 / #1e3488). Reused on
  // purpose: it is the cue the game already spent a potion icon teaching.
  mana: hex('#3050c8'), manaD: hex('#1e3488'), manaL: hex('#7ea2ff'), manaLL: hex('#d4e4ff'),
  // parchment — warmer/tanner than the monolith's `p.cream` (#e8e2d0) spell scrolls
  parch: hex('#ddd0a8'), parchL: hex('#f0e7c8'), parchD: hex('#b3a47c'), parchDD: hex('#8a7c58'),
  ink: hex('#4a4030'),
  // mushroom cap — the EXACT `item-mushroom` palette, so the caps in the stew are
  // unmistakably the same mushroom the player forages
  cap: hex('#8a5a34'), capL: hex('#a8763f'), capD: hex('#6a4426'),
  cream: hex('#e8e2d0'), creamD: hex('#b9b09a'),
  apple: hex('#c03030'), appleL: hex('#e05a4a'), // matches `item-apple`
  broth: hex('#6a4020'), brothD: hex('#432612'), brothL: hex('#9a6634')
}

// ─── RICE — raw grain, in an open burlap sack ───────────────────────────────
// LAYOUT: every mark stays inside x/y ∈ [1*S, 13.4*S] of the 16*S canvas.
// `outline()` needs a free texel on all four sides — art that touches the border
// gets its contour clipped and reads as cut off in the grid.
//
// Why a sack and not a bowl: four other icons in this file are already a portion
// in a vessel. Rice is a RAW INGREDIENT and must not look cooked — a sack is the
// only container in the item set that says "store cupboard" rather than "dinner",
// and the white mound on brown is legible at 16px in a way loose grains are not.
const drawRice = (S) => {
  const rnd = mulberry32(8201)
  const img = new Img(16 * S, 16 * S)
  const cx = 8 * S
  const top = 7 * S, bot = 13.2 * S

  // Rice mound FIRST — the sack's cuff is drawn over it, so the grain sits down
  // inside the opening instead of floating on top of it.
  dome(img, cx - 0.2 * S, 5.2 * S, 3.0 * S, 2.6 * S, p.rice, 0.3, 0.3)

  // Sack body: a trapezoid, narrow at the neck, widest low, with a rounded foot.
  // STRUCTURAL, so every coordinate scales with S.
  for (let y = Math.round(top); y <= bot; y++) {
    const t = (y - top) / (bot - top)
    const hw = (2.9 + t * 1.7) * S * (t > 0.88 ? 1 - (t - 0.88) * 2.6 : 1)
    for (let x = Math.round(cx - hw); x <= cx + hw; x++) {
      const u = (x - cx) / hw
      img.set(x, y, shade(p.sack, 1 + (-u * 0.5 - (t - 0.5)) * 0.34))
    }
  }

  // Rolled-down cuff — the lip of the open sack, in front of the grain. It is
  // WIDER (half 3.8*S) than the neck below it (half 2.9*S) so it visibly juts out
  // on both sides: that overhang is what says "open sack" instead of "lumpy bag".
  //
  // The highlight is S>=2 ONLY. `R` rounds its height, so at S=1 the 1.2*S cuff
  // and the 0.4*S highlight both became a single row and the highlight painted
  // clean over the dark band — the cuff simply did not exist, and the white grain
  // ran straight into the sack with nothing between them.
  R(img, cx - 3.8 * S, top - 0.6 * S, 7.6 * S, 1.2 * S, p.sackD)
  if (S >= 2) R(img, cx - 3.8 * S, top - 0.6 * S, 7.6 * S, 0.4 * S, p.sackL)

  // A few grain shadows so the mound reads as GRAINS, not a snowball, at S=1.
  // Guarded to RICE texels only (r >= 190; sack is 168, sackD 117): these are
  // drawn after the cuff, and an unguarded one was punching a pale hole straight
  // through the middle of it.
  for (const [gx, gy] of [[6.6, 4.4], [8.4, 5.2], [7.2, 5.6], [9.2, 4.2]]) {
    const u = at(img, gx * S, gy * S)
    if (u[3] === 0 || u[0] < 190) continue
    img.set(gx * S, gy * S, p.riceD)
  }

  // S>=2: individual grains (2-texel dashes), burlap weave, a lit cuff edge
  if (S >= 2) {
    for (let i = 0; i < 14 * S; i++) {
      const x = Math.round(cx - 2.6 * S + rnd() * 5.2 * S), y = Math.round(3.2 * S + rnd() * 3.2 * S)
      if (at(img, x, y)[3] === 0) continue
      const c = rnd() < 0.5 ? p.riceL : p.riceD
      img.set(x, y, c)
      if (at(img, x + 1, y)[3] > 0) img.set(x + 1, y, c) // grains are oblong
    }
    // burlap weave — ALPHA-GUARDED so it can never hatch into open space
    for (let y = Math.round(top); y <= bot; y += 2) for (let x = 2 * S; x < 14 * S; x += 2) {
      if (at(img, x, y)[3] === 0) continue
      const u = img.get(x, y)
      if (u[0] === p.sackL[0] && u[1] === p.sackL[1]) continue // keep the cuff highlight clean
      img.set(x, y, shade(u, 0.86))
    }
  }

  // S>=4: hessian fibre grain, spilled-grain sparkle, a worn cuff
  if (S >= 4) {
    grain(img, rnd, S, 150, (r) => (r() < 0.5 ? 0.93 : 1.07))
    for (let i = 0; i < 22 * S; i++) { // hot specular on the topmost grains
      const x = Math.round(cx - 2.2 * S + rnd() * 4.4 * S), y = Math.round(3.0 * S + rnd() * 2.0 * S)
      const u = at(img, x, y)
      if (u[3] === 0 || u[0] < 180) continue // only ever on rice, never on sackcloth
      img.set(x, y, p.riceL)
    }
    for (let i = 0; i < 30 * S; i++) { // slub threads in the hessian
      const x = Math.floor(rnd() * 16 * S), y = Math.round(top + rnd() * (bot - top))
      const u = at(img, x, y)
      if (u[3] === 0 || u[0] > 180) continue
      img.set(x, y, shade(u, 1.14))
    }
  }
  img.outline()
  return img
}

// ─── BERRY — a cluster of three blue-violet berries ─────────────────────────
// `item-apple` is ONE big red sphere. `berry` is THREE small violet spheres: the
// count and the hue are both different, so the two fruits can never swap at 16px.
const drawBerry = (S) => {
  const rnd = mulberry32(8202)
  const img = new Img(16 * S, 16 * S)

  // Stem + leaf go down first so the berries hang in front of them. The stem is
  // drawn 2 texels wide at S=1: a 1-texel stem left a diagonal gap between it and
  // the leaf, and `outline()` contours EVERY hole, so a stray dark texel appeared
  // inside the art. Anything that should read as one solid mass must BE one.
  // The stem's WIDTH SCALES WITH S — it is structure, not detail. A fixed 2-texel
  // stem is a hairline at S=4, and the void it left between stem, leaf and berries
  // was enclosed, so `outline()` contoured it into black specks floating inside the
  // fruit. The leaf likewise reaches DOWN to overlap the berries: everything here
  // must be one connected mass, at every LOD.
  const th = Math.max(2, Math.round(1.1 * S))
  for (let y = 4 * S; y <= 8.6 * S; y++) {
    const sx = 8 * S + Math.round((y - 4 * S) * -0.08)
    for (let k = 0; k < th; k++) img.set(sx + k, y, k === 0 || S === 1 ? p.twig : p.twigD)
  }
  img.ellipse(9.6 * S, 4.6 * S, 2.3 * S, 1.8 * S, p.leaf)
  img.ellipse(9.4 * S, 4.2 * S, 1.4 * S, 0.7 * S, p.leafL)

  // Three berries. Each is laid down as a DARK DISC first and its lit body
  // second, so the disc of a later berry cuts a dark separating rim into the one
  // behind it. Without that rim the three merge into a single purple mass and the
  // icon reads as one big plum — i.e. as `item-apple`'s silhouette, the one read
  // this icon exists to avoid. The rim is what makes the CLUSTER legible at 16px.
  // Bounds: the lowest reaches 11.0 + 2.3 + 0.6 = 13.9*S, so `outline()` lands at
  // 14 and row 15 stays free.
  const berries = [[5.9, 9.4, 2.7], [10.1, 8.9, 2.5], [8.0, 11.0, 2.3]]
  for (const [bx, by, br] of berries) {
    dome(img, bx * S, by * S, (br + 0.45) * S, (br + 0.45) * S, p.berryDD, 0, 0)
    dome(img, bx * S, by * S, br * S, br * S, p.berry, 0.42, 0.2)
    // calyx pucker — the little dark star on top of a berry. FINE detail: one
    // texel at S=1, a real pucker above that.
    img.set(bx * S - 0.3 * S, (by - br * 0.62) * S, p.berryDD)
    if (S >= 2) {
      img.set(bx * S + 0.4 * S, (by - br * 0.62) * S, p.berryD)
      img.set(bx * S - 0.3 * S, (by - br * 0.62) * S + 1, p.berryD)
      img.set((bx - br * 0.42) * S, (by - br * 0.42) * S, p.berryL) // specular
    }
  }

  // S>=2: contact shadow where the berries touch, a leaf vein
  if (S >= 2) {
    for (const [bx, by, br] of berries) {
      for (let a = 0; a < 26; a++) { // shaded lower-right crescent
        const t = (a / 26) * Math.PI * 2
        if (t < 0.1 || t > Math.PI * 0.95) continue
        const x = Math.round(bx * S + Math.cos(t) * br * 0.86 * S)
        const y = Math.round(by * S + Math.sin(t) * br * 0.86 * S)
        if (at(img, x, y)[3] === 0) continue
        img.set(x, y, p.berryD)
      }
    }
    for (let x = 9 * S; x <= 12 * S; x++) { // leaf midrib — alpha-guarded
      if (at(img, x, 4.2 * S)[3] === 0) continue
      img.set(x, 4.2 * S, p.leafD)
    }
  }

  // S>=4: the dusty wax bloom real berries carry, plus a hot specular head
  if (S >= 4) {
    grain(img, rnd, S, 90, (r) => (r() < 0.5 ? 0.94 : 1.06))
    for (let i = 0; i < 40 * S; i++) { // bloom — only on berry violet
      const x = Math.floor(rnd() * 16 * S), y = Math.floor(rnd() * 16 * S)
      const u = at(img, x, y)
      if (u[3] === 0 || u[2] < 90 || u[1] > u[2]) continue // blue-dominant only
      img.set(x, y, mix(u, p.bloom, 0.35))
    }
    for (const [bx, by, br] of berries) {
      for (let i = 0; i < 3 * S; i++) {
        const x = Math.round((bx - br * 0.45) * S + rnd() * 1.2 * S)
        const y = Math.round((by - br * 0.45) * S + rnd() * 1.2 * S)
        if (at(img, x, y)[3] === 0) continue
        img.set(x, y, p.berryL)
      }
    }
  }
  img.outline()
  return img
}

// ─── RICE BREAD — a round, pale boule with a cross score ────────────────────
// Separated from `item-bread` on BOTH axes at once: bread is a WIDE golden oval
// (5.6 × 3.4) with diagonal slashes; this is a ROUND PALE boule (4.6 × 4.0) with
// a cross score opening onto white crumb, and rice-flour flecks on the crust.
const drawRiceBread = (S) => {
  const rnd = mulberry32(8203)
  const img = new Img(16 * S, 16 * S)
  const cx = 8 * S, cy = 9.2 * S

  img.ellipse(cx, 12.4 * S, 4.4 * S, 1.0 * S, p.crustD) // the loaf's contact shadow
  dome(img, cx, cy, 4.6 * S, 4.0 * S, p.crust, 0.34, 0.26)

  // The cross score — the signature, and the ONLY thing standing between this and
  // a featureless pale ball. A bright crumb line alone does not survive: crumb
  // (#f6f1e0) on crust (#d8c69a) is barely a value step, and at 16px the X simply
  // vanished. So each cut is a DARK-light-DARK band: `crustDD` shadow, crumb core,
  // `crustDD` shadow. The dark is what carries the read; the crumb is the garnish.
  const isCrumb = (x, y) => { const u = at(img, x, y); return u[0] === p.crumb[0] && u[1] === p.crumb[1] }
  const score = (x0, y0, x1, y1) => {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))
    for (let i = 0; i <= n; i++) {
      const x = Math.round(x0 + ((x1 - x0) * i) / n), y = Math.round(y0 + ((y1 - y0) * i) / n)
      if (at(img, x, y)[3] === 0) continue // ALPHA-GUARDED — never scores open space
      // Shadow both lips FIRST, but never over the other diagonal's crumb core,
      // or the second score would erase the first where they cross.
      for (const dy of [-1, 1])
        if (at(img, x, y + dy)[3] > 0 && !isCrumb(x, y + dy)) img.set(x, y + dy, p.crustDD)
      img.set(x, y, p.crumb)
    }
  }
  score(5.4 * S, 7.6 * S, 10.6 * S, 10.4 * S)
  score(10.6 * S, 7.6 * S, 5.4 * S, 10.4 * S)

  // Rice-flour dusting — FINE detail, one texel each at S=1.
  for (const [fx, fy] of [[6.2, 6.6], [9.6, 6.4], [7.4, 11.0], [10.8, 9.4]]) {
    if (at(img, fx * S, fy * S)[3] === 0) continue
    img.set(fx * S, fy * S, p.crumb)
  }

  // S>=2: the risen crust's lit shoulder + a scatter of whole rice grains baked
  // into the surface (this is what makes it RICE bread and not just pale bread)
  if (S >= 2) {
    for (let i = 0; i < 10 * S; i++) {
      const x = Math.round(cx - 3.6 * S + rnd() * 7.2 * S), y = Math.round(cy - 3.4 * S + rnd() * 6.4 * S)
      if (at(img, x, y)[3] === 0) continue
      img.set(x, y, p.crumb)
      if (rnd() < 0.6 && at(img, x + 1, y)[3] > 0) img.set(x + 1, y, p.crumb) // oblong grain
    }
    for (let a = 0; a < 30; a++) { // crisp lit rim on the top-left shoulder
      const t = Math.PI + (a / 30) * Math.PI * 0.7
      const x = Math.round(cx + Math.cos(t) * 4.1 * S), y = Math.round(cy + Math.sin(t) * 3.5 * S)
      if (at(img, x, y)[3] === 0) continue
      img.set(x, y, p.crustL)
    }
  }

  // S>=4: crust blisters, an oven-browned base, flour dust
  if (S >= 4) {
    grain(img, rnd, S, 170, (r) => (r() < 0.5 ? 0.93 : 1.07))
    for (let i = 0; i < 20 * S; i++) { // blisters — bright dot, dark shadow beneath
      const x = Math.round(cx - 4 * S + rnd() * 8 * S), y = Math.round(cy - 3.6 * S + rnd() * 5 * S)
      if (at(img, x, y)[3] === 0) continue
      img.set(x, y, p.crustL)
      if (at(img, x, y + 1)[3] > 0) img.set(x, y + 1, p.crustD)
    }
    for (let i = 0; i < 26 * S; i++) { // caramelised underside
      const x = Math.floor(rnd() * 16 * S), y = Math.round(11 * S + rnd() * 2 * S)
      const u = at(img, x, y)
      if (u[3] === 0) continue
      img.set(x, y, shade(u, 0.86))
    }
  }
  img.outline()
  return img
}

// ─── FRUIT SALAD — a pale clay bowl heaped with bright fruit ────────────────
// Against `item-stew` (a wide FLAT brown wooden bowl with a flat brown surface):
// this bowl is pale CLAY, deeper, and its contents MOUND UP ABOVE THE RIM. The
// silhouette bulges where the stew's is flat. It is also the only multicoloured
// icon in the whole item set — red + violet + green confetti reads as "salad"
// instantly, and the violet chunks are the mana hint the contract asks for.
const drawFruitSalad = (S) => {
  const rnd = mulberry32(8204)
  const img = new Img(16 * S, 16 * S)
  const cx = 8 * S

  // The heap, drawn first — the bowl is laid over its base.
  const chunks = [
    [5.8, 8.0, 1.5, p.apple, p.appleL], [8.4, 6.5, 1.6, p.apple, p.appleL],
    [10.4, 8.0, 1.4, p.leaf, p.leafL], [6.8, 6.5, 1.2, p.berry, p.berryL],
    [9.8, 6.4, 1.2, p.berry, p.berryL], [7.6, 8.7, 1.3, p.crust, p.crustL],
    [4.9, 9.0, 1.1, p.berry, p.berryL], [11.1, 9.2, 1.1, p.apple, p.appleL]
  ]
  for (const [ux, uy, ur, col, colL] of chunks) {
    dome(img, ux * S, uy * S, ur * S, ur * S, col, 0.4, 0.3)
    if (S >= 2) img.set((ux - ur * 0.4) * S, (uy - ur * 0.4) * S, colL) // per-chunk specular
  }

  // The bowl: the LOWER half of an ellipse, widest at the rim, rounded at the
  // foot. STRUCTURAL. Bounds: 8 ± 5.0 → x 3..13, foot at 13.2*S.
  const rimY = 9.4 * S, botY = 13.2 * S
  for (let y = Math.round(rimY); y <= botY; y++) {
    const t = (y - rimY) / (botY - rimY)
    const hw = 5.0 * S * Math.sqrt(Math.max(0, 1 - (t * 0.86) ** 2))
    for (let x = Math.round(cx - hw); x <= cx + hw; x++) {
      const u = (x - cx) / (hw || 1)
      img.set(x, y, shade(p.clay, 1 + (-u * 0.5 - t * 0.5) * 0.4))
    }
  }
  R(img, cx - 5.0 * S, rimY, 10.0 * S, 0.8 * S, p.clayL) // the lit rim lip
  R(img, cx - 5.0 * S, rimY + 0.8 * S, 10.0 * S, 0.4 * S, p.clayD) // rim's under-shadow

  // S>=2: a glazed sheen on the bowl's left cheek + a fruit-juice pool at the rim
  if (S >= 2) {
    for (let i = 0; i < 4 * S; i++) {
      const x = Math.round(cx - 3.4 * S + i * 0.2), y = Math.round(rimY + 1.6 * S + i)
      if (at(img, x, y)[3] === 0) continue
      img.set(x, y, mix(at(img, x, y), p.clayL, 0.55))
    }
    for (let x = Math.round(cx - 2 * S); x < cx + 2 * S; x++) { // juice at the rim
      if (at(img, x, rimY)[3] === 0) continue
      if (rnd() < 0.4) img.set(x, rimY, mix(p.clayL, p.apple, 0.4))
    }
  }

  // S>=4: clay grain, dew on the fruit, a shadow under the heap
  if (S >= 4) {
    grain(img, rnd, S, 160, (r) => (r() < 0.5 ? 0.94 : 1.06))
    for (const [ux, uy, ur] of chunks) { // dew droplets
      for (let i = 0; i < 2 * S; i++) {
        const x = Math.round((ux - ur * 0.5) * S + rnd() * ur * S)
        const y = Math.round((uy - ur * 0.5) * S + rnd() * ur * S)
        if (at(img, x, y)[3] === 0) continue
        img.set(x, y, shade(at(img, x, y), 1.35))
      }
    }
    for (let x = Math.round(cx - 4.6 * S); x < cx + 4.6 * S; x++) { // AO under the heap
      const y = Math.round(rimY - 1)
      if (at(img, x, y)[3] === 0) continue
      img.set(x, y, shade(at(img, x, y), 0.78))
    }
  }
  img.outline()
  return img
}

// ─── MEAT HANGOVER — a tankard of thick meat broth, bone and all ────────────
// The contract calls it "the big meat cure". The other two meat icons are a
// chunk (`item-meat`) and a steak (`item-meat-grilled`), and `hearty-roast` is a
// joint — so this one is a DRINK: a tall wooden tankard with a handle, the only
// vertical vessel with a handle in the set. Nothing else has that outline.
const drawMeatHangover = (S) => {
  const rnd = mulberry32(8205)
  const img = new Img(16 * S, 16 * S)
  const cx = 8 * S
  const topY = 5.4 * S, botY = 13.2 * S

  // Handle first: a ring on the right whose inner half the body will cover.
  // Bounds: 11.8 + 1.6 = 13.4*S, so `outline()` lands at 14 and col 15 stays free.
  img.ellipse(11.8 * S, 9.2 * S, 1.6 * S, 2.6 * S, p.woodD)
  img.ellipse(11.7 * S, 9.2 * S, 0.8 * S, 1.5 * S, [0, 0, 0, 0]) // punch the grip hole

  // Bone poking out of the broth — drawn before the body so the body's rim
  // overlaps its foot and it reads as standing IN the drink, not beside it.
  img.line(9.0 * S, 6.0 * S, 10.6 * S, 3.2 * S, p.bone, Math.max(1, Math.round(1.4 * S)))
  img.ellipse(10.8 * S, 3.0 * S, 1.1 * S, 0.9 * S, p.bone)
  img.ellipse(10.5 * S, 2.8 * S, 0.5 * S, 0.4 * S, p.boneL)

  // Tankard body — a slightly tapered stave mug. STRUCTURAL.
  for (let y = Math.round(topY); y <= botY; y++) {
    const t = (y - topY) / (botY - topY)
    const hw = (3.6 - t * 0.5) * S
    for (let x = Math.round(cx - hw); x <= cx + hw; x++) {
      const u = (x - cx) / hw
      img.set(x, y, shade(p.wood, 1 + -u * 0.28))
    }
  }

  // Two iron hoops — FINE detail, one texel tall at S=1.
  for (const hy of [7.2, 11.6]) R(img, cx - 3.6 * S, hy * S, 7.2 * S, 0.6 * S, p.ironD)

  // The broth surface, sitting in the mouth of the mug. `p.broth` warmed with
  // `p.mana` is NOT the mana hint — this food is pure HP; the surface is simply
  // a dark meaty stock so it can never be read as the blue arcane broth.
  img.ellipse(cx, topY, 3.6 * S, 1.2 * S, p.woodL) // the rim / lip of the mug
  img.ellipse(cx, topY + 0.2 * S, 2.9 * S, 0.8 * S, p.brothD)
  img.ellipse(cx - 0.5 * S, topY, 1.9 * S, 0.5 * S, p.broth)
  img.set(cx - 1.6 * S, topY, p.brothL) // a glint on the stock

  // S>=2: stave seams, a herb sprig on the rim (the recipe's herb), a lit lip
  if (S >= 2) {
    for (const sx of [-2.2, -0.6, 1.0, 2.6]) { // vertical stave seams
      for (let y = Math.round(topY + 1.2 * S); y < botY; y++) {
        const x = Math.round(cx + sx * S)
        if (at(img, x, y)[3] === 0) continue
        const u = img.get(x, y)
        if (u[0] === p.ironD[0] && u[1] === p.ironD[1]) continue // don't cut the hoops
        img.set(x, y, shade(u, 0.84))
      }
    }
    img.ellipse(cx - 2.2 * S, topY - 0.4 * S, 1.0 * S, 0.5 * S, p.leaf) // herb sprig
    img.set(cx - 2.6 * S, topY - 0.4 * S, p.leafD)
    for (let x = Math.round(cx - 3.4 * S); x < cx + 3.4 * S; x++) { // lit lip
      if (at(img, x, topY - 1)[3] === 0) continue
      img.set(x, topY - 1, shade(p.woodL, 1.12))
    }
  }

  // S>=4: wood grain, hoop rivets, condensation, bone porosity
  if (S >= 4) {
    grain(img, rnd, S, 190, (r) => (r() < 0.5 ? 0.93 : 1.07))
    for (const hy of [7.2, 11.6]) for (const rx of [-2.6, 0, 2.6]) { // hoop rivets
      const x = Math.round(cx + rx * S), y = Math.round(hy * S)
      if (at(img, x, y)[3] === 0) continue
      img.set(x, y, p.ironL)
    }
    for (let i = 0; i < 24 * S; i++) { // condensation on the lit cheek
      const x = Math.round(cx - 3.4 * S + rnd() * 2.4 * S), y = Math.round(topY + rnd() * (botY - topY))
      const u = at(img, x, y)
      if (u[3] === 0 || u[0] < 100) continue
      img.set(x, y, shade(u, 1.18))
    }
    for (let i = 0; i < 6 * S; i++) { // bone pores
      const x = Math.round(9.4 * S + rnd() * 1.8 * S), y = Math.round(3 * S + rnd() * 2.4 * S)
      const u = at(img, x, y)
      if (u[3] === 0 || u[0] < 190) continue
      img.set(x, y, p.boneD)
    }
  }
  img.outline()
  return img
}

// ─── MUSHROOM STEW — a black iron cauldron, caps breaking the surface ───────
// THE ONE THAT MUST NOT COLLIDE WITH `item-stew`. The existing stew is a wide,
// flat, PALE-WOOD bowl (rx 6, ry 3) of flat brown liquid, sitting low. This is a
// round, tall, NEAR-BLACK IRON pot with two side lugs — a completely different
// outline and a completely different value. On top of that:
//   • two mushroom caps in the EXACT `item-mushroom` palette break the surface,
//     so the ingredient is named in the icon;
//   • the surface carries `p.mana` violet, because this food restores mana —
//     and `item-stew`'s surface is plain brown.
// Silhouette, value, contents and hue all differ. They cannot be confused.
const drawMushroomStew = (S) => {
  const rnd = mulberry32(8206)
  const img = new Img(16 * S, 16 * S)
  const cx = 8 * S

  // Side lugs first — the body covers their inner ends.
  R(img, 2.6 * S, 7.4 * S, 1.6 * S, 1.2 * S, p.ironD)
  R(img, 11.8 * S, 7.4 * S, 1.6 * S, 1.2 * S, p.ironD)

  // The belly. Bounds: x 3.4..12.6, bottom 13.2*S.
  dome(img, cx, 9.6 * S, 4.6 * S, 3.6 * S, p.iron, 0.5, 0.3)

  // Mushroom caps, standing in the pot — drawn before the rim so the rim's front
  // lip crosses their stalks and they read as sitting IN the stock.
  const shroom = (sx, sy, rx) => {
    R(img, sx * S - 0.4 * S, sy * S, 0.9 * S, 2.0 * S, p.cream) // stalk
    img.ellipse(sx * S, (sy + 0.3) * S, rx * S, 0.7 * S, p.capD) // underside rim
    img.ellipse(sx * S, sy * S - 0.3 * S, rx * S, rx * 0.72 * S, p.cap) // domed cap
    img.ellipse((sx - rx * 0.35) * S, (sy - rx * 0.5) * S, rx * 0.45 * S, rx * 0.4 * S, p.capL)
  }
  // ASYMMETRIC ON PURPOSE. Two caps of similar size sitting on the shoulders of a
  // round pot read as EARS, and the pair of stock glints below them read as EYES —
  // the first pass of this icon was unmistakably a small animal's face. Breaking
  // the pair (one big cap high and left of centre, one small cap low and right)
  // kills the symmetry the pareidolia depends on.
  shroom(5.8, 4.9, 1.9)
  shroom(9.6, 6.0, 1.2)

  // The pot's mouth: an iron rim, then the stock. The stock is `p.broth` pulled
  // toward `p.mana` — a murky violet stock. It is the mana read AT 16px, not a
  // detail hidden behind an S>=2 branch.
  img.ellipse(cx, 6.4 * S, 4.6 * S, 1.3 * S, p.ironD)
  img.ellipse(cx, 6.5 * S, 3.7 * S, 0.9 * S, mix(p.broth, p.mana, 0.45))
  img.ellipse(cx - 0.6 * S, 6.4 * S, 2.2 * S, 0.5 * S, mix(p.brothL, p.mana, 0.5))
  // ONE glint, deliberately off-centre, plus a dimmer ripple at a different
  // height — a matching left/right pair of bright dots read as a pair of eyes.
  img.set(cx - 2.2 * S, 6.5 * S, p.manaL)
  img.set(cx + 0.7 * S, 6.7 * S, mix(p.brothL, p.mana, 0.75))

  // S>=2: the rim's lit crown, cast iron's pebbled belly, a violet bloom under
  // the rim (the pot glowing from what's in it) and diced chunks in the stock
  if (S >= 2) {
    for (let x = Math.round(cx - 4.4 * S); x < cx + 4.4 * S; x++) {
      if (at(img, x, 5.4 * S)[3] === 0) continue
      img.set(x, 5.4 * S, p.ironL)
    }
    for (let i = 0; i < 6 * S; i++) { // violet bounce light on the iron under the rim
      const x = Math.round(cx - 3 * S + rnd() * 6 * S), y = Math.round(7.4 * S + rnd() * 1.2 * S)
      if (at(img, x, y)[3] === 0) continue
      img.set(x, y, mix(at(img, x, y), p.mana, 0.3))
    }
    for (let i = 0; i < 5 * S; i++) { // diced mushroom in the stock
      const x = Math.round(cx - 3 * S + rnd() * 6 * S), y = Math.round(6.2 * S + rnd() * 0.8 * S)
      if (at(img, x, y)[3] === 0) continue
      img.set(x, y, p.capD)
    }
  }

  // S>=4: cast-iron pitting, soot on the belly, a hot arcane specular
  if (S >= 4) {
    grain(img, rnd, S, 180, (r) => (r() < 0.5 ? 0.9 : 1.1))
    for (let i = 0; i < 30 * S; i++) { // fire soot, heaviest low on the pot
      const x = Math.floor(rnd() * 16 * S), y = Math.round(10 * S + rnd() * 3 * S)
      const u = at(img, x, y)
      if (u[3] === 0) continue
      img.set(x, y, shade(u, 0.8))
    }
    for (let i = 0; i < 10 * S; i++) { // arcane sparkle — ONLY on the stock
      const x = Math.round(cx - 3 * S + rnd() * 6 * S), y = Math.round(6.1 * S + rnd() * 0.9 * S)
      const u = at(img, x, y)
      if (u[3] === 0 || u[2] < u[0]) continue // blue-dominant texels only
      img.set(x, y, p.manaLL)
    }
  }
  img.outline()
  return img
}

// ─── HEARTY ROAST — a scored joint on a pewter platter ─────────────────────
// hpPct 40 and value 120: the feast item, and it must LOOK like the expensive
// one. `item-meat-grilled` is a flat mid-brown steak with three parallel grill
// marks and nothing under it. This is a tall, round, DARK RED joint with a full
// crosshatch glaze, sitting on a wide GREY PEWTER PLATTER with herb sprigs — the
// platter is a big grey ellipse no other icon has, and it carries the read.
const drawHeartyRoast = (S) => {
  const rnd = mulberry32(8207)
  const img = new Img(16 * S, 16 * S)
  const cx = 8 * S

  // Platter. Bounds: 8 ± 5.4 → x 2.6..13.4, bottom 12.0 + 1.5 = 13.5*S.
  img.ellipse(cx, 12.0 * S, 5.4 * S, 1.4 * S, p.pewterD)
  img.ellipse(cx, 11.6 * S, 5.0 * S, 1.2 * S, p.pewter)
  img.ellipse(cx - 0.6 * S, 11.3 * S, 3.2 * S, 0.6 * S, p.pewterL) // the lit face

  // Herb sprigs on the platter, flanking the roast — drawn before it so the
  // joint overlaps their stems. This is the recipe's herb ×2, made visible.
  for (const hx of [3.6, 12.4]) {
    img.ellipse(hx * S, 11.2 * S, 1.2 * S, 0.6 * S, p.leaf)
    img.set(hx * S, 11.2 * S, p.leafD)
  }

  // The joint.
  dome(img, cx, 8.6 * S, 4.4 * S, 3.4 * S, p.meat, 0.42, 0.28)
  img.ellipse(6.8 * S, 7.4 * S, 2.2 * S, 1.6 * S, p.meatL) // the lit, fattier shoulder

  // Crosshatch glaze scoring — BOTH diagonals, which is exactly what separates it
  // from the grilled steak's three parallel marks. ALPHA-GUARDED throughout.
  const hatch = (dir) => {
    for (let k = -4; k <= 4; k++) {
      for (let i = -4 * S; i <= 4 * S; i++) {
        const x = Math.round(cx + i), y = Math.round(8.6 * S + dir * i + k * 2.2 * S)
        if (at(img, x, y)[3] === 0) continue
        const u = img.get(x, y)
        if (u[0] < 90 && u[1] > 90) continue // never score the herb sprigs
        if (u[0] > 140 && u[2] > 140) continue // never score the pewter
        img.set(x, y, p.meatD)
      }
    }
  }
  hatch(1)
  hatch(-1)

  // S>=2: a glossy glaze on the crosshatch's peaks, the platter's rolled rim
  if (S >= 2) {
    for (let i = 0; i < 5 * S; i++) { // gloss down the lit shoulder — alpha-guarded
      const x = Math.round(cx - 2.6 * S + i * 0.3), y = Math.round(6.0 * S + i)
      if (at(img, x, y)[3] === 0) continue
      img.set(x, y, mix(at(img, x, y), p.glaze, 0.6))
    }
    for (let a = 0; a < 40; a++) { // the platter's raised rim, lit top / dark bottom
      const t = (a / 40) * Math.PI * 2
      const x = Math.round(cx + Math.cos(t) * 5.1 * S), y = Math.round(12.0 * S + Math.sin(t) * 1.25 * S)
      if (at(img, x, y)[3] === 0) continue
      img.set(x, y, Math.sin(t) < 0 ? p.pewterL : p.pewterD)
    }
  }

  // S>=4: rendered-fat speckle, charred crosshatch corners, pewter scratches
  if (S >= 4) {
    grain(img, rnd, S, 200, (r) => (r() < 0.5 ? 0.92 : 1.08))
    for (let i = 0; i < 26 * S; i++) { // fat / crackling flecks on the joint only
      const x = Math.round(cx - 4 * S + rnd() * 8 * S), y = Math.round(5.6 * S + rnd() * 5.6 * S)
      const u = at(img, x, y)
      if (u[3] === 0 || u[2] > u[0]) continue // skip anything cool-toned (platter)
      img.set(x, y, rnd() < 0.5 ? p.glaze : p.meatDD)
    }
    for (let i = 0; i < 14 * S; i++) { // brushed scratches on the pewter
      const x = Math.floor(rnd() * 16 * S), y = Math.round(11.2 * S + rnd() * 1.6 * S)
      const u = at(img, x, y)
      if (u[3] === 0 || u[0] < 120 || u[2] < u[0]) continue
      img.set(x, y, shade(u, 1.15))
    }
  }
  img.outline()
  return img
}

// ─── ARCANE BROTH — a footed goblet of glowing mana ────────────────────────
// manaPct 60, value 140. The contract says "blue/violet register — see
// item-potion-mana", so the liquid is literally that potion's #3050c8/#1e3488.
// The vessel keeps them apart: the potion is a CORKED FLASK (cork, neck, round
// bulb); this is a GOBLET (open rim, stem, foot). Nothing else in the set has a
// stem, and nothing else is this blue — a fierce blue goblet reads "arcane" from
// across the grid, which is the whole job of a mana food.
//
// NOTE — no floating sparkles. `outline()` contours EVERY opaque island, so a
// detached sparkle texel becomes a little black box hanging in space. All the
// glow is inside the silhouette.
const drawArcaneBroth = (S) => {
  const rnd = mulberry32(8208)
  const img = new Img(16 * S, 16 * S)
  const cx = 8 * S
  const rimY = 5.0 * S, cupBot = 9.8 * S

  // Foot + stem. Bounds: foot bottom 12.6 + 0.8 = 13.4*S.
  img.ellipse(cx, 12.6 * S, 2.8 * S, 0.8 * S, p.clayD)
  img.ellipse(cx - 0.4 * S, 12.4 * S, 1.8 * S, 0.4 * S, p.clayL)
  R(img, cx - 0.8 * S, 9.4 * S, 1.6 * S, 3.2 * S, p.clay)
  R(img, cx + 0.2 * S, 9.4 * S, 0.6 * S, 3.2 * S, p.clayD) // the stem's shaded side

  // The cup — widest at the rim, tapering into the stem. STRUCTURAL.
  // Bounds: 8 ± 3.8 → x 4.2..11.8.
  const halfW = (t) => (3.8 - 2.9 * t * t) * S
  for (let y = Math.round(rimY); y <= cupBot; y++) {
    const t = (y - rimY) / (cupBot - rimY)
    const hw = halfW(t)
    for (let x = Math.round(cx - hw); x <= cx + hw; x++) {
      const u = (x - cx) / hw
      img.set(x, y, shade(p.clay, 1 + -u * 0.3))
    }
  }

  // The mana broth, inset inside the cup so a rim of vessel always shows.
  for (let y = Math.round(rimY + 0.7 * S); y <= cupBot - 0.5 * S; y++) {
    const t = (y - rimY) / (cupBot - rimY)
    const hw = halfW(t) - 0.8 * S
    if (hw <= 0) continue
    for (let x = Math.round(cx - hw); x <= cx + hw; x++) {
      const u = (x - cx) / hw
      img.set(x, y, shade(t > 0.55 ? p.manaD : p.mana, 1 + -u * 0.24 - t * 0.16))
    }
  }

  // The surface: a bright meniscus. This is the icon's brightest note and the
  // reason it reads as LIT rather than merely blue.
  img.ellipse(cx, rimY + 0.8 * S, 3.0 * S, 0.7 * S, p.manaL)
  img.ellipse(cx - 0.5 * S, rimY + 0.7 * S, 1.7 * S, 0.4 * S, p.manaLL)
  R(img, cx - 3.8 * S, rimY, 7.6 * S, 0.6 * S, p.clayL) // the goblet's lit rim lip

  // S>=2: an inner glow climbing the cup wall, a herb sprig on the rim (this is
  // a BROTH, not a potion — the sprig keeps it in the food family)
  if (S >= 2) {
    for (let y = Math.round(rimY + 0.6 * S); y < cupBot; y++) {
      for (const k of [-1, 1]) { // mana bounce on the inside of the vessel wall
        const t = (y - rimY) / (cupBot - rimY)
        const x = Math.round(cx + k * (halfW(t) - 0.4 * S))
        if (at(img, x, y)[3] === 0) continue
        img.set(x, y, mix(at(img, x, y), p.manaL, 0.4))
      }
    }
    img.ellipse(cx + 2.6 * S, rimY - 0.3 * S, 0.9 * S, 0.5 * S, p.leaf)
    img.set(cx + 3.0 * S, rimY - 0.3 * S, p.leafD)
    for (let i = 0; i < 3 * S; i++) { // specular streak on the goblet's left cheek
      const x = Math.round(cx - 3.0 * S + i * 0.2), y = Math.round(rimY + 1.4 * S + i)
      if (at(img, x, y)[3] === 0) continue
      img.set(x, y, p.clayL)
    }
  }

  // S>=4: motes suspended in the broth, a hot core, glaze grain on the goblet
  if (S >= 4) {
    grain(img, rnd, S, 130, (r) => (r() < 0.5 ? 0.95 : 1.05))
    for (let i = 0; i < 26 * S; i++) { // arcane motes — ONLY inside the broth
      const x = Math.round(cx - 3 * S + rnd() * 6 * S), y = Math.round(rimY + 0.8 * S + rnd() * 4 * S)
      const u = at(img, x, y)
      if (u[3] === 0 || u[2] < 110 || u[2] < u[0] * 1.3) continue // blue-dominant only
      img.set(x, y, rnd() < 0.4 ? p.manaLL : p.manaL)
    }
    for (let i = 0; i < 8 * S; i++) { // the hot core just under the meniscus
      const x = Math.round(cx - 1.4 * S + rnd() * 2.8 * S), y = Math.round(rimY + 0.8 * S + rnd() * 1.2 * S)
      if (at(img, x, y)[3] === 0) continue
      img.set(x, y, p.manaLL)
    }
  }
  img.outline()
  return img
}

// ─── RECIPE — one scroll icon behind SIX recipe items ──────────────────────
// See the file header for the full differentiation argument. In short:
//   vs item-scroll-fire/-fireball/-return — those roll at TOP+BOTTOM and carry a
//     wax seal; this rolls at LEFT+RIGHT and has none.
//   vs item-map — that is a big flat rect with fold lines and terrain marks; this
//     is a narrower sheet flanked by two dark brown rolls.
//   The GREEN SPRIG is the food signal, and green-on-paper happens nowhere else.
// It must stay generic: no dish is depicted, because six different scrolls share
// this one file.
const drawRecipe = (S) => {
  const rnd = mulberry32(8209)
  const img = new Img(16 * S, 16 * S)

  // The sheet is TALL (y 3.6..12.4) on purpose: the writing and the sprig must not
  // fight for the same texels, so the sheet is tall enough to stack them.
  //
  // WIDTH IS LOAD-BEARING: the sheet must physically REACH both rolls, which
  // `R`'s rounding makes fiddly. At x 4.4 / w 7.2 it rounded to cols 4..10 while
  // the right roll rounded to cols 12..13 — leaving a 1-texel hole at col 11 that
  // `outline()` dutifully filled, hanging a black bar down the right of the icon
  // (and only the right, since the left roll happened to touch). x 4.0 / w 8.6
  // rounds to cols 4..12 and overlaps BOTH rolls at every S; the rolls are drawn
  // after, so they cover the overhang.
  R(img, 4.0 * S, 3.6 * S, 8.6 * S, 8.8 * S, p.parch)
  R(img, 4.0 * S, 3.6 * S, 8.6 * S, 0.6 * S, p.parchL) // lit top edge
  R(img, 4.0 * S, 11.6 * S, 8.6 * S, 0.6 * S, p.parchD) // shaded bottom edge

  // The two rolls. Each is a cylinder: lit column, base, dark column, so it
  // reads as ROUND at 16px rather than as a brown bar.
  // Bounds: left 2.6..4.4, right 11.6..13.4 → `outline()` lands at 14, col 15 free.
  const roll = (x0) => {
    R(img, x0, 3.0 * S, 1.8 * S, 9.9 * S, p.parchD)
    R(img, x0, 3.0 * S, 0.6 * S, 9.9 * S, p.parchL) // the cylinder's key-lit side
    R(img, x0 + 1.2 * S, 3.0 * S, 0.6 * S, 9.9 * S, p.parchDD) // its far side
    R(img, x0, 3.0 * S, 1.8 * S, 0.5 * S, p.parchDD) // the roll's end caps
    R(img, x0, 12.4 * S, 1.8 * S, 0.5 * S, p.parchDD)
  }
  roll(2.6 * S)
  roll(11.6 * S)

  // A bold heading, then the body text.
  R(img, 5.4 * S, 5.2 * S, 4.4 * S, Math.max(1, Math.round(0.5 * S)), p.ink)

  // THE WRITING. A line of text at 16px is one texel tall with one texel of gap —
  // so the PITCH must never fall below 2 texels, and it cannot simply be `n * S`.
  // The first pass used a 0.9*S pitch: at S=1 that is SUB-TEXEL, so all five lines
  // rounded onto adjacent rows, merged, and flooded the entire sheet into one
  // solid block of ink (the icon read as a dark rectangle, not as writing).
  // `Math.max(2, ...)` is the floor that makes it survive S=1; higher LODs then
  // resolve genuinely MORE lines rather than fattening the same few.
  const pitch = Math.max(2, Math.round(1.1 * S))
  const thick = Math.max(1, Math.round(0.4 * S))
  const widths = [4.6, 3.0, 4.2, 2.6, 4.4, 3.2] // ragged right — it reads as prose
  for (let i = 0, ty = Math.round(6.6 * S); ty + thick <= 10.6 * S; i++, ty += pitch)
    R(img, 5.4 * S, ty, widths[i % widths.length] * S, thick, p.ink)

  // The herb sprig, BELOW the writing — the food signal, and the only green on
  // paper in the item set. It sat on top of the text in the first pass, which cost
  // the icon both reads at once. Inside the sheet, so it is never an outlined island.
  img.line(5.4 * S, 11.0 * S, 7.6 * S, 9.6 * S, p.stem, Math.max(1, Math.round(0.7 * S)))
  for (const [lx, ly] of [[6.2, 10.2], [7.4, 10.6], [7.8, 9.4]]) {
    img.ellipse(lx * S, ly * S, 0.9 * S, 0.7 * S, p.leaf)
    if (S >= 2) img.set(lx * S, ly * S - 0.4 * S, p.leafL)
  }

  // S>=2: the sheet's curl shadow at each roll, foxed edges, a second sprig leaf
  if (S >= 2) {
    for (const sx of [4.4, 11.0]) { // AO where the sheet disappears into the roll
      for (let y = Math.round(3.6 * S); y < 12.4 * S; y++) {
        const x = Math.round(sx * S)
        if (at(img, x, y)[3] === 0) continue
        img.set(x, y, shade(at(img, x, y), 0.82))
      }
    }
    for (let i = 0; i < 12 * S; i++) { // foxing / age spots on the parchment
      const x = Math.round(4.6 * S + rnd() * 6.8 * S), y = Math.round(3.8 * S + rnd() * 8.4 * S)
      const u = at(img, x, y)
      if (u[3] === 0 || u[0] < 180) continue // never over the ink
      img.set(x, y, shade(u, 0.92))
    }
  }

  // S>=4: laid-paper grain, ink bleed, torn fibre on the rolls
  if (S >= 4) {
    grain(img, rnd, S, 140, (r) => (r() < 0.5 ? 0.96 : 1.04))
    for (let y = Math.round(3.6 * S); y < 12.4 * S; y += 2) { // laid lines
      for (let x = Math.round(4.4 * S); x < 11.6 * S; x++) {
        const u = at(img, x, y)
        if (u[3] === 0 || u[0] < 180) continue
        img.set(x, y, shade(u, 0.97))
      }
    }
    for (let i = 0; i < 30 * S; i++) { // ink bleed into the fibre
      const x = Math.floor(rnd() * 16 * S), y = Math.floor(rnd() * 16 * S)
      const u = at(img, x, y)
      if (u[3] === 0 || u[0] > 100) continue // ink texels only
      if (at(img, x, y + 1)[3] > 0 && at(img, x, y + 1)[0] > 180) img.set(x, y + 1, mix(p.parch, p.ink, 0.3))
    }
  }
  img.outline()
  return img
}

// ─── BERRY BUSH — the forage CUTOUT sprite (not an inventory icon) ──────────
/**
 * A WORLD sprite, not a 16px icon: `forage.ts` renders it through `crossSprite`/
 * `cutoutMaterial` as two crossed, DOUBLE-SIDED planes at ~0.7 × 0.6 metres, so
 * the viewer sees this same image from every compass point and from behind. It is
 * therefore built left-right SYMMETRIC — any one-sided composition would flip and
 * read as a different plant when walked around.
 *
 * It matches the monolith's forage family exactly: a 16*S × 18*S canvas (taller
 * than wide, so the plant stands on its ground shadow at the very bottom), and a
 * tinted contour rather than the icons' neutral one.
 *
 * Against `herb-plant`, which it stands beside in the same grass:
 *   herb-plant — a LOW ROSETTE: long pointed leaves radiating from ONE base
 *                point, with a RED berry cluster at the top centre.
 *   berry-bush — a DENSE ROUND MASS of small leaf clumps on woody twigs, with
 *                BLUE-VIOLET berries scattered through it.
 * Radiating vs massed, red vs violet. At forage-prompt distance that is two
 * different plants.
 */
const drawBerryBush = (S) => {
  const rnd = mulberry32(8210)
  const img = new Img(16 * S, 18 * S)
  const E = (cx, cy, rx, ry, c) => img.ellipse(cx * S, cy * S, rx * S, ry * S, c)

  // Ground shadow — the forage family's shared footing (cf. `mushroom-brown`,
  // `mushroom-red`, `herb-plant`, all of which end on exactly this).
  E(8, 16.6, 5.0, 1.2, hex('#3a2c1c'))
  E(8, 16.2, 3.6, 0.9, hex('#4a3a28'))

  // Woody twigs fanning from the base — symmetric, so the bush has structure from
  // any angle rather than being a green blob.
  for (const [tx, ty] of [[4.4, 9.0], [11.6, 9.0], [8, 5.0], [6.0, 7.0], [10.0, 7.0]])
    img.line(8 * S, 15.6 * S, tx * S, ty * S, p.twig, Math.max(1, Math.round(0.7 * S)))

  // The leaf mass: overlapping clumps, so the silhouette is lumpy and leafy
  // rather than one smooth ellipse. Back layer dark, front layer lit — the same
  // two-layer trick `herb-plant` uses. STRUCTURAL.
  // Bounds: x 2.1..13.9, so the contour clears the canvas edge.
  const clumps = [
    [8, 5.4, 2.2], [5.4, 6.6, 2.3], [10.6, 6.6, 2.3],
    [4.4, 9.2, 2.3], [11.6, 9.2, 2.3], [8, 8.6, 2.9],
    [5.6, 11.6, 2.4], [10.4, 11.6, 2.4], [8, 12.6, 2.5], [8, 10.6, 2.7]
  ]
  for (const [ux, uy, ur] of clumps) E(ux, uy, ur, ur * 0.92, p.leafD)
  for (const [ux, uy, ur] of clumps) E(ux - 0.35, uy - 0.45, ur * 0.72, ur * 0.66, p.leaf)

  // Berries, tucked into the mass — every cluster centre sits well inside the
  // leaves, so no berry is ever a detached island for `outline()` to box in.
  const clusters = [[4.9, 8.0], [11.1, 8.2], [8.0, 6.0], [6.6, 12.0], [9.4, 11.4], [8.0, 9.9]]
  for (const [bx, by] of clusters) {
    for (const [ox, oy] of [[-0.85, -0.3], [0.85, -0.3], [0, 0.75]]) {
      E(bx + ox, by + oy, 0.95, 0.95, p.berry)
      img.set((bx + ox - 0.35) * S, (by + oy - 0.35) * S, p.berryL) // specular
      img.set((bx + ox + 0.45) * S, (by + oy + 0.45) * S, p.berryD) // contact shadow
    }
  }

  // S>=2: leaf midribs, a lit crown on the bush, deeper berries
  if (S >= 2) {
    for (const [ux, uy, ur] of clumps) { // midrib through each lit clump
      for (let i = -ur * 0.6; i <= ur * 0.6; i += 0.5) {
        const x = Math.round((ux - 0.35 + i) * S), y = Math.round((uy - 0.45 + i * 0.4) * S)
        const u = at(img, x, y)
        if (u[3] === 0 || u[2] > u[1]) continue // never draw over a berry
        img.set(x, y, p.leafD)
      }
    }
    for (let i = 0; i < 30 * S; i++) { // sun on the upper leaves — alpha-guarded
      const x = Math.floor(rnd() * 16 * S), y = Math.round(3.5 * S + rnd() * 4 * S)
      const u = at(img, x, y)
      if (u[3] === 0 || u[2] > u[1]) continue
      img.set(x, y, p.leafL)
    }
  }

  // S>=4: leaf-edge serration, wax bloom on the berries, ground litter
  if (S >= 4) {
    grain(img, rnd, S, 260, (r) => (r() < 0.5 ? 0.92 : 1.08))
    for (let i = 0; i < 70 * S; i++) { // serrated leaf edges
      const x = Math.floor(rnd() * 16 * S), y = Math.floor(rnd() * 16 * S)
      const u = at(img, x, y)
      if (u[3] === 0 || u[1] < u[0] || u[1] < u[2]) continue // green texels only
      if (at(img, x + 1, y)[3] === 0 || at(img, x, y - 1)[3] === 0) img.set(x, y, p.leafD)
    }
    for (let i = 0; i < 50 * S; i++) { // the dusty bloom on ripe berries
      const x = Math.floor(rnd() * 16 * S), y = Math.floor(rnd() * 16 * S)
      const u = at(img, x, y)
      if (u[3] === 0 || u[2] < 90 || u[1] > u[2]) continue // blue-dominant only
      img.set(x, y, mix(u, p.bloom, 0.3))
    }
    for (let i = 0; i < 16 * S; i++) { // fallen leaf litter on the ground shadow
      const x = Math.round(4 * S + rnd() * 8 * S), y = Math.round(15.9 * S + rnd() * 1.2 * S)
      const u = at(img, x, y)
      if (u[3] === 0 || u[0] > 90) continue
      img.set(x, y, shade(p.leafD, 0.7))
    }
  }
  img.outline([18, 30, 16, 255]) // the herb-plant contour — a green-cast dark
  return img
}

export const textures = [
  // ingredients
  { name: 'item-rice', wrap: false, draw: drawRice, authored4x: true },
  { name: 'item-berry', wrap: false, draw: drawBerry, authored4x: true },
  // cooked foods — each in a DIFFERENT vessel, see the file header
  { name: 'item-rice-bread', wrap: false, draw: drawRiceBread, authored4x: true },
  { name: 'item-fruit-salad', wrap: false, draw: drawFruitSalad, authored4x: true },
  { name: 'item-meat-hangover', wrap: false, draw: drawMeatHangover, authored4x: true },
  { name: 'item-mushroom-stew', wrap: false, draw: drawMushroomStew, authored4x: true },
  { name: 'item-hearty-roast', wrap: false, draw: drawHeartyRoast, authored4x: true },
  { name: 'item-arcane-broth', wrap: false, draw: drawArcaneBroth, authored4x: true },
  // the one icon shared by all six recipe scrolls
  { name: 'item-recipe', wrap: false, draw: drawRecipe, authored4x: true },
  // the forage world sprite (16*S × 18*S cutout, NOT an inventory icon)
  { name: 'berry-bush', wrap: false, draw: drawBerryBush, authored4x: true }
]
