/**
 * Art-direction palette (improvement-plan P2) — the single source of truth for
 * material colours. `flat()` accents in the prop/world builders should pull from
 * here instead of ad-hoc hex literals, so palettes stop drifting between passes.
 *
 * Each family exposes a 4-stop ramp (light / base / dark / shadow). Textures are
 * still generated procedurally, but sharing the same base hues keeps painted
 * detail and untextured accents in the same colour world.
 */

/** Multiply a 0xRRGGBB colour by a factor (clamped). */
export const shade = (hex: number, f: number): number => {
  const r = Math.min(255, Math.max(0, Math.round(((hex >> 16) & 255) * f)))
  const g = Math.min(255, Math.max(0, Math.round(((hex >> 8) & 255) * f)))
  const b = Math.min(255, Math.max(0, Math.round((hex & 255) * f)))
  return (r << 16) | (g << 8) | b
}

export interface Ramp { light: number; base: number; dark: number; shadow: number }
const ramp = (base: number): Ramp => ({
  light: shade(base, 1.18),
  base,
  dark: shade(base, 0.78),
  shadow: shade(base, 0.58)
})

/** Named material ramps. Keep in sync with the texture generator's base hues. */
export const PAL = {
  // woods
  oak: ramp(0x8a5a2c),
  walnut: ramp(0x4a3018),
  plank: ramp(0x7a5836), // weathered outdoor timber
  // masonry
  stone: ramp(0x6f6c64), // dressed wall-stone
  cobble: ramp(0x8a8578),
  granite: ramp(0x7a7870),
  firebrick: ramp(0x8a4a30),
  // metals
  iron: ramp(0x2c2f34),
  steel: ramp(0xbcc2cc),
  gold: ramp(0xc8a03a),
  copper: ramp(0xb0703a),
  rust: ramp(0x8a4a24), // iron oxide — the bloom around an `ore-vein-iron` seam
  // cloth / organics
  clothRed: ramp(0x7a2420),
  clothMage: ramp(0x2e2560), // deep indigo mage cloth — matches `cloth-mage` / `flag-mage`
  linen: ramp(0xe8e0cc),
  leather: ramp(0x7a5230),
  // nature
  bark: ramp(0x5a4028),
  leaf: ramp(0x3d7a3c),
  hay: ramp(0xc8a848),
  bone: ramp(0xddd2b8),
  // ripe blue-violet fruit — the `berry-bush` forage sprite and the `item-berry`
  // icon. A genuinely new hue: `arcane` is a pale magic violet and `clothMage` a
  // dark indigo cloth; neither reads as fruit next to `leaf` in the world.
  berry: ramp(0x6a5ac8),
  // arcane — the star/rune violet woven into `cloth-mage` and the mage sigil
  arcane: ramp(0x8f7fd8)
} as const

// ── common single-value accents (used by flat() for tiny highlights) ──
export const ACCENT = {
  goldTrim: 0xcaa23a,
  fireGlow: 0xff7a2a,
  emberGlow: 0xffb347,
  glass: 0xaee0ff,
  potionRed: 0xb0402c,
  potionBlue: 0x2f6bb2,
  runeCyan: 0x4ad0e0,
  waterDark: 0x1c3a44,
  ink: 0x1a1a22
} as const

export type PaletteFamily = keyof typeof PAL
