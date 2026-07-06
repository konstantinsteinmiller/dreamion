/**
 * Spell definitions — values are the ORIGINAL Daedalus constants from the
 * modkit (`Content\AI\Magic\Spells\Spell_*.d`):
 *   FireBolt  SPL_Cost 5  / SPL_Damage 25
 *   IceBolt   SPL_Cost 10 / SPL_Damage 50
 *   Fireball  (Instant)   SPL_Cost 15 / SPL_Damage 75
 *
 * Design-doc semantics: spells deal FIXED damage vs the matching elemental
 * protection, never crit, never floor (0 possible); ranged spells track a
 * locked target with 100% accuracy. Runes cast forever off mana; scrolls
 * are single-use sheets. Magic circles gate what can be cast at all.
 */

export type SpellElement = 'fire' | 'ice' | 'magic'

export interface SpellDef {
  id: string
  nameKey: string
  manaCost: number
  damage: number
  element: SpellElement
  /** Required magic circle (player's `magicCircle` talent, P5 trainers). */
  circle: number
  /** Item ids that grant this spell. */
  runeItem?: string
  scrollItem?: string
  /** Projectile visual. */
  color: number
  speed: number
}

export const SPELLS: Readonly<Record<string, SpellDef>> = {
  fireBolt: {
    id: 'fireBolt',
    nameKey: 'fireBolt',
    manaCost: 5,
    damage: 25,
    element: 'fire',
    circle: 1,
    runeItem: 'runeFire',
    scrollItem: 'scrollFire',
    color: 0xff9a3c,
    speed: 22
  },
  iceBolt: {
    id: 'iceBolt',
    nameKey: 'iceBolt',
    manaCost: 10,
    damage: 50,
    element: 'ice',
    circle: 2,
    runeItem: 'runeIce',
    color: 0x6ac8ff,
    speed: 20
  },
  fireball: {
    id: 'fireball',
    nameKey: 'fireball',
    manaCost: 15,
    damage: 75,
    element: 'fire',
    circle: 3,
    scrollItem: 'scrollFireball',
    color: 0xe86a20,
    speed: 18
  }
}

/** Hotkey order (Digit4, Digit5, Digit6 — G2's rune hotbar 4-9). */
export const SPELL_HOTBAR: ReadonlyArray<string> = ['fireBolt', 'iceBolt', 'fireball']

export const spellDef = (id: string): SpellDef | undefined => SPELLS[id]
