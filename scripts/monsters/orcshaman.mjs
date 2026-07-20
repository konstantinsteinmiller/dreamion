/**
 * ORC SHAMAN — the war-band's caster: same Gothic-2-style silhouette family
 * as the base orc (broad shoulders, tusks, red eyes) at NORMAL (not thinned)
 * bulk, since it is hidden under a dark, hooded, ragged robe that replaces
 * the iron breastplate, fur pauldrons, leather kilt/tassets and the great-
 * axe entirely — only the feet peek out at the hem. A gnarled wooden staff,
 * topped with a small glowing ember-orange orb, rises from the right fist
 * well above the head. The war-topknot stays for family recognizability,
 * with the robe's collar rising behind the neck like a hood. UPRIGHT +
 * FRONT-FACING, same canvas ~36×48 and pose as `orc.mjs`.
 *
 * The BACK frame stays mandatory: same brutish occiput/bull-neck and back
 * musculature as the base orc, the robe wrapping around behind him the same
 * way it drapes in front, and the staff still rising past his shoulder.
 */
import { Img, hex, shade, mix, mulberry32 } from '../lib/spritegen.mjs'

const SKIN = hex('#565e50')       // sicklier grey orc hide
const SKIN_D = shade(SKIN, 0.7)   // shadowed muscle
const SKIN_DD = shade(SKIN_D, 0.78)
const SKIN_L = shade(SKIN, 1.32)  // lit muscle
const TUSK = hex('#e6e0c8')       // ivory tusk / lower teeth
const TUSK_D = hex('#b8b090')
const EYE = hex('#e2321c')        // angry red eye
const EYE_G = hex('#ff8a5a')
const HAIR = hex('#16161a')       // black war-braids / topknot
const HAIR_L = hex('#2c2c34')
const LEATH = hex('#3a2614')      // leather bracer wraps
const RIVET = hex('#6a6a74')
const ROBE = hex('#332d3a')       // dark ragged robe cloth
const ROBE_D = shade(ROBE, 0.7)
const ROBE_L = shade(ROBE, 1.3)
const HAFT = hex('#4a3218')       // gnarled staff wood
const HAFT_L = shade(HAFT, 1.4)
const GLOW = hex('#ff8a3a')       // orb core — ember fire
const GLOW_L = hex('#ffcf9a')     // orb hot centre
const SCAR = hex('#93a186')
const OUT = [12, 16, 12, 255]

const draw = (walk, back) => (S) => {
  const W = 36 * S, H = 48 * S
  const img = new Img(W, H)
  const rnd = mulberry32(walk ? 9922 : back ? 9923 : 9921)
  const R = (x, y, w, h, c) => img.rect(x * S, y * S, w * S, h * S, c)
  const P = (x, y, c) => img.rect(x * S, y * S, S, S, c)

  // ═══ FEET — the only part of the legs peeking out from under the robe hem ═══
  const sw = walk ? 2 : 0
  R(11 - sw, 44, 8, 4, SKIN_D)
  R(11 - sw, 47, 8, 1, SKIN_DD)
  R(17 + sw, 44, 8, 4, SKIN)
  R(17 + sw, 47, 8, 1, SKIN_D)

  // ═══ HOODED ROBE — replaces armour, kilt and bare legs entirely ═══
  // a wide silhouette tapering from the shoulders down to just above the feet
  for (let y = 15; y < 44; y++) {
    const t = (y - 15) / (44 - 15)
    const halfW = 8 + t * 7.5
    const shade1 = Math.floor(y) % 4 === 0 ? ROBE_D : ROBE
    R(18 - halfW, y, halfW * 2, 1, shade1)
  }
  R(11, 15, 14, 3, ROBE_L)                            // shoulder yoke highlight
  for (let i = 0; i < 6; i++) {                        // vertical ragged fold lines
    const fx = 9 + i * 3.4
    img.line(fx * S, 18 * S, fx * S - 1 * S, 43 * S, ROBE_D, 1)
  }
  R(10, 42, 16, 2, ROBE_D)                              // hem shadow just above the feet
  if (S >= 2) img.speckle(rnd, ROBE_D, 0.06, 6 * S, 16 * S, 30 * S, 43 * S)

  // ═══ ARMS — normal orc bulk (hidden under the robe anyway) ═══
  const asw = walk ? 1.5 : 0
  // — viewer-left arm (hangs, clenched fist) —
  R(3 + asw, 17, 6, 9, SKIN)
  R(3 + asw, 17, 2, 9, SKIN_D)
  img.ellipse((6 + asw) * S, 20 * S, 3 * S, 3.5 * S, SKIN_L)   // bicep bulge
  R(3 + asw, 25, 6, 7, SKIN_D)                      // forearm
  R(2 + asw, 22, 2, 4, LEATH); R(2 + asw, 27, 2, 3, LEATH)     // strap wraps
  img.ellipse((6 + asw) * S, 33 * S, 4 * S, 3 * S, SKIN)       // big fist
  R(3 + asw, 32, 6, 1, SKIN_D)                      // knuckle line
  if (S >= 2) for (let i = 0; i < 3; i++) img.set((4 + asw + i * 1.6) * S, 33 * S, SKIN_DD)

  // — viewer-right arm (raised, gripping the staff) —
  R(27 - asw, 17, 6, 8, SKIN)
  R(31 - asw, 17, 2, 8, SKIN_D)
  img.ellipse((30 - asw) * S, 20 * S, 3 * S, 3.5 * S, SKIN_L)  // bicep
  R(27 - asw, 24, 6, 6, SKIN)                       // forearm angled in
  R(27 - asw, 26, 6, 2, LEATH)                      // bracer
  img.ellipse((30 - asw) * S, 29 * S, 3.5 * S, 3 * S, SKIN_L)  // fist clenched over the staff
  R(28 - asw, 28, 5, 3, SKIN)
  R(28 - asw, 30, 5, 1, SKIN_D)

  // ═══ GNARLED WOODEN STAFF, topped with a small glowing orb ═══
  R(29, 3, 2, 32, HAFT)                             // long gnarled haft, rising well above the head
  R(29, 3, 1, 32, HAFT_L)
  P(29, 14, shade(HAFT, 0.65)); P(29, 24, shade(HAFT, 0.65))   // gnarled knots
  img.ellipse(30 * S, 4 * S, 3 * S, 3 * S, GLOW)               // glowing orb core
  img.ellipse(30 * S, 4 * S, 1.6 * S, 1.6 * S, GLOW_L)         // hot centre
  if (S >= 2) { img.set(28 * S, 2 * S, GLOW_L); img.set(32 * S, 6 * S, GLOW) }

  // ═══ NECK ═══
  // robe collar rising behind the neck/shoulders like a hood (drawn first, so
  // the bare neck skin layers on top of it)
  img.ellipse(18 * S, 13.5 * S, 7.5 * S, 3.2 * S, ROBE_D)
  img.ellipse(18 * S, 12.5 * S, 6.5 * S, 2 * S, ROBE_L)
  R(15, 13, 6, 4, SKIN)
  R(15, 13, 6, 1, SKIN_L)
  R(15, 16, 6, 1, SKIN_D)

  // ═══ HEAD — heavy brutish skull, jutting jaw (family recognizable) ═══
  img.ellipse(18 * S, 8 * S, 6 * S, 5.5 * S, SKIN)
  img.ellipse(18 * S, 11 * S, 6 * S, 3.5 * S, SKIN)         // heavy square jaw
  if (!back) {
    img.ellipse(18 * S, 6 * S, 5 * S, 2.5 * S, SKIN_L)        // lit forehead
    img.ellipse(14.5 * S, 9.5 * S, 2.4 * S, 2 * S, SKIN_L)    // lit left cheek
    img.ellipse(21.5 * S, 9.5 * S, 2.4 * S, 2 * S, SKIN_L)    // lit right cheek
    R(14, 12, 8, 1, SKIN_D)                                   // jaw underside shadow
    // heavy brow ridge (thin, dark) casting over the eyes
    R(13, 7, 10, 1, SKIN_D)
    R(13, 5, 10, 1, SKIN_L)                                   // brow top catch-light
    // broad flat nose
    R(17, 9, 2, 2, SKIN_D); P(16, 10, SKIN_DD); P(19, 10, SKIN_DD)
    // small angry deep-set red eyes
    R(14, 7, 2, 2, EYE); R(20, 7, 2, 2, EYE)
    P(15, 7, EYE_G); P(21, 7, EYE_G)
    R(14, 6, 2, 1, SKIN_DD); R(20, 6, 2, 1, SKIN_DD)         // heavy scowl
    // grim mouth + LOWER TUSKS jutting upward
    R(14, 11, 8, 1, hex('#20100c'))                          // mouth line
    img.tri(14 * S, 12.5 * S, 13 * S, 8 * S, 16 * S, 12.5 * S, TUSK)   // left tusk (up)
    img.tri(22 * S, 12.5 * S, 23 * S, 8 * S, 20 * S, 12.5 * S, TUSK)   // right tusk (up)
    P(13.3, 9, TUSK_D); P(22.7, 9, TUSK_D)
    if (S >= 2) { img.set(13.2 * S, 8.5 * S, TUSK_D); img.set(22.8 * S, 8.5 * S, TUSK_D) }
    // lower teeth glint
    for (const tx of [16, 18, 20]) P(tx, 11, TUSK_D)

    // scar across the brow/cheek
    img.line(12 * S, 5 * S, 16 * S, 10 * S, SCAR, 1)
    P(13, 6, SCAR); P(14, 8, SCAR)
  } else {
    // ── back of the skull: brutish occiput running into a bull neck. No
    //    brow, no eyes, no nose, no tusks. ──
    img.ellipse(18 * S, 6.5 * S, 5 * S, 2.5 * S, SKIN_L)      // lit crown
    img.ellipse(18 * S, 9.5 * S, 5.5 * S, 3 * S, SKIN_D)      // shadowed occiput
    img.ellipse(18 * S, 8.5 * S, 3 * S, 2.2 * S, mix(SKIN, SKIN_D, 0.45)) // occipital bulge
    R(13, 11.5, 10, 1, SKIN_DD)                               // shadow into the neck
    // thick corded neck muscles running down from the skull
    R(15.5, 10, 1.5, 3, SKIN_D); R(19, 10, 1.5, 3, SKIN_D)
    P(18, 10, SKIN_DD); P(18, 12, SKIN_DD)                    // nape furrow
    // an old scar carrying on over the back of the scalp
    img.line(12.5 * S, 5.5 * S, 15 * S, 9.5 * S, SCAR, 1)
    P(13, 6, SCAR); P(14, 8, SCAR)
    if (S >= 2) { img.set(16 * S, 9 * S, SKIN_DD); img.set(20 * S, 9 * S, SKIN_DD) }
  }

  // ═══ BLACK WAR-TOPKNOT + thin side braids (kept for family recognizability) ═══
  R(14, 2, 8, 3, HAIR)                              // crown band on top of skull
  R(14, 2, 8, 1, HAIR_L)
  img.tri(16.5 * S, 2 * S, 18 * S, -1 * S, 19.5 * S, 2 * S, HAIR)   // topknot plume up
  R(17, 0, 2, 2, HAIR_L)
  // slim braids hanging beside the jaw, outside the head
  R(11.5, 5, 1.5, 7, HAIR); P(11.5, 12, RIVET)      // left braid + iron bead
  R(23, 5, 1.5, 7, HAIR); P(23, 12, RIVET)          // right braid + iron bead
  if (S >= 2) { img.set(18 * S, 0, HAIR_L); img.set(12 * S, 7 * S, HAIR_L); img.set(23 * S, 7 * S, HAIR_L) }

  img.outline(OUT)
  return img
}

export const sprites = [
  { name: 'monster-orcshaman', draw: draw(false, false) },
  { name: 'monster-orcshaman-walk', draw: draw(true, false) },
  { name: 'monster-orcshaman-back', draw: draw(false, true) }
]
