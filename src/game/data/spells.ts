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
  /** When true, the bolt(s) lock onto and CHASE the nearest target — the
   *  auto-aim is reserved for the special multi-bolt Fire Shower so normal
   *  bolts must be manually aimed and are not overpowered. */
  homing?: boolean
  /** Number of projectiles emitted per cast (default 1). */
  bolts?: number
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
  },
  // Feuerschnuppe / Fire Shower — the ONE auto-aiming spell: a volley of
  // fire bolts that each lock onto and chase the nearest target, so it hits
  // without aiming (the trade-off for its high mana cost + rune rarity).
  fireStorm: {
    id: 'fireStorm',
    nameKey: 'fireStorm',
    manaCost: 30,
    damage: 20,
    element: 'fire',
    circle: 4,
    runeItem: 'runeFireStorm',
    scrollItem: 'scrollFireStorm',
    color: 0xffb03a,
    speed: 19,
    homing: true,
    bolts: 4
  }
}

/** Hotkey order (Digit4..Digit7 — G2's rune hotbar). */
export const SPELL_HOTBAR: ReadonlyArray<string> = ['fireBolt', 'iceBolt', 'fireball', 'fireStorm']

export const spellDef = (id: string): SpellDef | undefined => SPELLS[id]

/**
 * Mana cost of casting a spell FROM A SCROLL — a fraction of the rune cost,
 * because the sheet burns up on use (one cast per scroll is the balance).
 *
 * Formula: `clamp(round(manaCost / 2), 5, 15)`. Sanity-checked against the
 * actual SPELLS table:
 *   fireBolt  5 → 3 → clamped to  5   (small spells floor at 5)
 *   iceBolt  10 → 5 →             5
 *   fireball 15 → 8 →             8
 *   fireStorm 30 → 15 →          15   (the largest spell hits the 15 ceiling)
 * So every scroll lands in the designed 5–15 band, ordered by spell power.
 * A divisor of 3 was considered but leaves fireStorm at 10 — half-cost with a
 * 5/15 clamp is what actually spans the band with the current table.
 */
export const scrollManaCost = (spell: SpellDef): number =>
  Math.min(15, Math.max(5, Math.round(spell.manaCost / 2)))
