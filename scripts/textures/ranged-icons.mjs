/**
 * RANGED-WEAPON PROGRESSION ICONS — the 6 new BOWS and 6 new CROSSBOWS that
 * extend the ranged ladder to floor-100 tiers (see items.ts). 16×16 cutout icons
 * authored at all three LODs (`authored4x`), sharing two parameterised drawers so
 * each family reads as ONE coherent line that grows fancier/darker with tier.
 *
 * Contract ids (loaded as `item-<icon>`):
 *   bows:      item-bow-hunter · -recurve · -war · -horn · -elven · -dragon
 *   crossbows: item-crossbow-siege · -arbalest · -windlass · -steel · -ballista · -dread
 *
 * Cutouts → `wrap:false` (Scale2x clamps, no finishTile), each ends in
 * `img.outline()`. The existing bow-short/-long + crossbow-light/-heavy stay in
 * the monolith; these NEW tiers live here per the no-touch-the-monolith rule.
 */
import { Img, hex, shade, mulberry32 } from '../lib/spritegen.mjs'

const at = (img, x, y) => img.get(Math.round(x), Math.round(y))

// ─── BOW (vertical: limb arc bulging LEFT, string down the RIGHT) ────────────
// `o`: wood/woodD/woodL body, tip (nock accent), string, grip; `thick` limb
// width (texels @S=1); flags reinforced (iron bands), recurve (flared tips),
// ornate (rune/gem sparkle @S>=2/4).
const bowIcon = (seed, o) => (S) => {
  const img = new Img(16 * S, 16 * S)
  const rnd = mulberry32(seed)
  const wide = (o.thick ?? 1.4) >= 1.8 // heavy limbs (war/horn/dragon) get an extra column
  const stringX = 12
  const N = 11 // limb sampled over y = 2 .. 12
  // the limb: a parabola bulging left (min x at the grip), curling back toward
  // the string at the very tips when `recurve`. Each arc POINT fills its full S
  // sub-rows (like the monolith bows) so the limb reads as one smooth curve, not
  // a ladder of dashes.
  for (let i = 0; i < N; i++) {
    const t = Math.abs(i - 5) / 5 // 0 centre → 1 tips
    let ax = 3 + Math.round(Math.pow(t, 1.3) * 3) // 3 at grip → 6 at tips
    if (o.recurve && (i <= 1 || i >= N - 2)) ax += 1 // tips flare back toward the string
    const bx = ax * S
    for (let sy = 0; sy < S; sy++) {
      const y = (2 + i) * S + sy
      if (wide) img.rect(bx - S, y, S, 1, o.woodD) // outer dark cheek on heavy limbs
      img.rect(bx, y, S, 1, o.wood)
      img.rect(bx + S, y, S, 1, o.woodD)
      if (S >= 2) img.set(bx - (wide ? S : 0) - 1, y, o.woodL) // lit outer edge
    }
    if (o.reinforced && S >= 2 && (i === 3 || i === 7)) img.rect(bx - 1, (2 + i) * S, S + 2, S, o.iron ?? hex('#8a8f98')) // sinew/iron binding band
  }
  // NOCKS (accent) at the two limb tips
  img.set(6 * S, 2 * S, o.tip); img.set(6 * S, 12 * S + S - 1, o.tip)
  // the STRING down the right
  for (let y = 2 * S; y <= 12 * S + S - 1; y++) img.set(stringX * S, y, o.string)
  img.set(stringX * S, 2 * S, o.woodD); img.set(stringX * S, 12 * S + S - 1, o.woodD)
  // GRIP wrap at the belly (centre-left)
  img.rect(3 * S, 7 * S, Math.max(1, Math.round(1.4 * S)), 2 * S, o.grip)
  if (S >= 2) { img.set(3 * S, 6 * S + 1, shade(o.grip, 1.3)); img.set(3 * S, 8 * S, shade(o.grip, 0.75)) }
  // ORNATE: a small gem/rune at the grip + faint tip glints
  if (o.ornate && S >= 2) {
    img.set(3 * S + 1, 7 * S, o.tip)
    img.set(6 * S, 3 * S, shade(o.tip, 1.3)); img.set(6 * S, 11 * S, shade(o.tip, 1.3))
  }
  if (S >= 4) {
    // wood grain / bone striations down the limb, alpha-guarded to the body
    for (let n = 0; n < 40 * S; n++) {
      const x = Math.floor(rnd() * 16 * S), y = Math.floor(rnd() * 16 * S)
      const u = at(img, x, y)
      if (u[3] === 0 || x > 9 * S) continue
      img.set(x, y, shade(u, rnd() < 0.5 ? 0.9 : 1.08))
    }
    if (o.ornate) img.set(3 * S + 1, 7 * S + 1, shade(o.tip, 1.5))
  }
  img.outline()
  return img
}

// ─── CROSSBOW (horizontal: prod across the TOP, stock beam down the centre) ──
// `o`: prod/prodD (the bow arms — wood or steel), stock/stockD, steel (fittings),
// string, size (limb reach + arc), flags crank (windlass wheel), stirrup (front
// foot-loop), glow (menace accent @S>=2/4).
const crossbowIcon = (seed, o) => (S) => {
  const img = new Img(16 * S, 16 * S)
  const rnd = mulberry32(seed)
  const reach = o.size ?? 6 // half-width of the prod
  const arc = o.arc ?? 2
  const cx = 8 * S
  // PROD (bow arms) across the top, a shallow downward curve toward the tips
  for (let x = (8 - reach) * S; x <= (8 + reach) * S + S - 1; x++) {
    const f = Math.abs(x - cx) / (reach * S)
    const y = 3 * S + Math.round(f * f * arc * S)
    const tipZone = x < (8 - reach + 1.5) * S || x > (8 + reach - 1.5) * S
    img.set(x, y, tipZone ? o.prodD : o.prod)
    if (S >= 2) img.set(x, y + 1, shade(o.prod, 0.78)) // underside of the prod
    if (S >= 2) img.set(x, y - 1, shade(o.prod, 1.2))  // lit top edge
  }
  // STRING spanning the prod tips
  for (let x = (8 - reach + 0.5) * S; x <= (8 + reach - 0.5) * S; x++) img.set(x, 5 * S + (S >= 2 ? 1 : 0), o.string)
  // STOCK beam running front→back down the centre
  for (let y = 3 * S; y <= 13 * S; y++) {
    img.rect(cx - S, y, S, 1, o.stockD)
    img.rect(cx, y, S, 1, o.stock)
    if (S >= 2 && y % 3 === 0) img.set(cx - S, y, shade(o.stockD, 0.8)) // grain band
  }
  // RAIL groove the bolt sits in (top of the stock) + a nocked BOLT stub
  if (S >= 2) img.rect(cx - S + 1, 3 * S, 2 * S - 2, 1, o.steel)
  img.set(cx - (S >= 2 ? 0 : 0), 3 * S, o.string) // bolt fletch hint
  // TRIGGER + guard below the stock
  img.rect((cx) , 10 * S, S, S, o.steel)
  if (S >= 2) img.rect(cx - S, 11 * S, 2 * S, 1, shade(o.steel, 0.7)) // trigger guard
  // STOCK BUTT
  if (S >= 2) img.rect(cx - S, 13 * S + 1, 2 * S, 1, shade(o.stockD, 0.7))
  // STIRRUP (front foot-loop) for the heavier spanners
  if (o.stirrup) { img.rect(cx - S, 14 * S, 2 * S, 1, o.steel); img.set(cx - S, 13 * S, o.steel); img.set(cx + S, 13 * S, o.steel) }
  // WINDLASS crank wheel at the back (right of the stock)
  if (o.crank && S >= 2) {
    img.set(cx + 2 * S, 12 * S, o.steel); img.set(cx + 2.5 * S, 12 * S, shade(o.steel, 1.2))
    img.set(cx + 2 * S, 11.5 * S, shade(o.steel, 0.8))
  }
  // GLOW accent (the apex "dread" tier): a hot point at the prod centre + rail
  if (o.glow && S >= 2) {
    img.set(cx, 4 * S, o.glow); img.set(cx - S + 1, 4 * S, shade(o.glow, 1.3))
    if (S >= 4) { img.set(cx, 3 * S, o.glow); img.set(cx, 8 * S, shade(o.glow, 0.9)) }
  }
  if (S >= 4) {
    for (let n = 0; n < 44 * S; n++) {
      const x = Math.floor(rnd() * 16 * S), y = Math.floor(rnd() * 16 * S)
      const u = at(img, x, y)
      if (u[3] === 0) continue
      img.set(x, y, shade(u, rnd() < 0.5 ? 0.9 : 1.09))
    }
  }
  img.outline()
  return img
}

// palettes ───────────────────────────────────────────────────────────────────
const WOOD = hex('#8a5a30'), WOOD_D = hex('#5a3a1c'), WOOD_L = hex('#a5713a')
const STEEL = hex('#c8d0dc'), STEEL_D = hex('#8a94a4'), STEEL_DD = hex('#5a6474')
const IRON = hex('#9aa0aa'), IRON_D = hex('#5f656e')
const LEATH = hex('#6b4a2e')

export const textures = [
  // ── BOWS (DEX ladder) — brown hunter → recurve → dark war → pale horn →
  //    silver-green elven → bone-white dragon ──
  { name: 'item-bow-hunter', wrap: false, authored4x: true,
    draw: bowIcon(7501, { wood: WOOD, woodD: WOOD_D, woodL: WOOD_L, tip: hex('#3d6a3c'), string: hex('#d8cbaa'), grip: hex('#3d6a3c'), thick: 1.4 }) },
  { name: 'item-bow-recurve', wrap: false, authored4x: true,
    draw: bowIcon(7502, { wood: hex('#9a4b2a'), woodD: hex('#5f2c17'), woodL: hex('#bf6a3e'), tip: hex('#e8c060'), string: hex('#e6d8b6'), grip: hex('#3a2a1c'), thick: 1.5, recurve: true }) },
  { name: 'item-bow-war', wrap: false, authored4x: true,
    draw: bowIcon(7503, { wood: hex('#4c4038'), woodD: hex('#2c2420'), woodL: hex('#6a5c50'), tip: IRON, iron: IRON, string: hex('#c9c1ad'), grip: LEATH, thick: 1.9, reinforced: true }) },
  { name: 'item-bow-horn', wrap: false, authored4x: true,
    draw: bowIcon(7504, { wood: hex('#d8cba0'), woodD: hex('#9a8a5c'), woodL: hex('#efe6c2'), tip: hex('#7a3a2a'), string: hex('#e8ddc0'), grip: hex('#5a3a24'), thick: 1.7, recurve: true, reinforced: true }) },
  { name: 'item-bow-elven', wrap: false, authored4x: true,
    draw: bowIcon(7505, { wood: hex('#9fbfb0'), woodD: hex('#5f8072'), woodL: hex('#cfe6db'), tip: hex('#7fe0c8'), string: hex('#eafff8'), grip: hex('#3a6a5a'), thick: 1.3, recurve: true, ornate: true }) },
  { name: 'item-bow-dragon', wrap: false, authored4x: true,
    draw: bowIcon(7506, { wood: hex('#e6ddc8'), woodD: hex('#9a8f76'), woodL: hex('#fbf5e6'), tip: hex('#d83a2a'), iron: hex('#c8422e'), string: hex('#ffd8c8'), grip: hex('#7a1f16'), thick: 1.8, recurve: true, reinforced: true, ornate: true }) },

  // ── CROSSBOWS (STR ladder) — big siege wood → compact steel arbalest →
  //    windlass-cranked → sleek all-steel → massive ballista → dark dread ──
  { name: 'item-crossbow-siege', wrap: false, authored4x: true,
    draw: crossbowIcon(7601, { prod: WOOD, prodD: WOOD_D, stock: WOOD, stockD: WOOD_D, steel: STEEL_D, string: hex('#d8cbaa'), size: 6.5, arc: 2.2, stirrup: true }) },
  { name: 'item-crossbow-arbalest', wrap: false, authored4x: true,
    draw: crossbowIcon(7602, { prod: IRON, prodD: IRON_D, stock: hex('#6a4a30'), stockD: hex('#43301c'), steel: STEEL, string: hex('#c9c1ad'), size: 5.5, arc: 1.6 }) },
  { name: 'item-crossbow-windlass', wrap: false, authored4x: true,
    draw: crossbowIcon(7603, { prod: hex('#4c4038'), prodD: hex('#2c2420'), stock: WOOD, stockD: WOOD_D, steel: STEEL, string: hex('#c9c1ad'), size: 6, arc: 2, crank: true, stirrup: true }) },
  { name: 'item-crossbow-steel', wrap: false, authored4x: true,
    draw: crossbowIcon(7604, { prod: STEEL, prodD: STEEL_DD, stock: hex('#5a6068'), stockD: hex('#363b42'), steel: hex('#e2e8f0'), string: hex('#dfe6ee'), size: 5.5, arc: 1.4 }) },
  { name: 'item-crossbow-ballista', wrap: false, authored4x: true,
    draw: crossbowIcon(7605, { prod: hex('#7a8390'), prodD: hex('#464e58'), stock: hex('#5a3a1c'), stockD: hex('#3a2512'), steel: STEEL, string: hex('#cfc7b3'), size: 7, arc: 2.4, crank: true, stirrup: true }) },
  { name: 'item-crossbow-dread', wrap: false, authored4x: true,
    draw: crossbowIcon(7606, { prod: hex('#3b3138'), prodD: hex('#211a20'), stock: hex('#2a2230'), stockD: hex('#15111a'), steel: hex('#8a7a9a'), string: hex('#c8a0d8'), size: 6.5, arc: 2.1, crank: true, stirrup: true, glow: hex('#d83a5a') }) }
]
