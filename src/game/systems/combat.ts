import { ref } from 'vue'

/**
 * Damage formulas — verbatim ports from `Gothic 2 game design.md`
 * ("Damage Calculation Formulas and Attribute Scaling").
 *
 * NotR (default): the weapon mastery % is the CRITICAL HIT chance.
 *   crit:    dmg = STR + WeaponDamage − Resist
 *   normal:  dmg = (STR + WeaponDamage − Resist) / 10   (integer division)
 *   fist:    dmg = STR − Resist  (no crit, no /10)
 *   ranged:  dmg = DEX + WeaponDamage − Resist  (always full; accuracy = skill, P4)
 *   Physical damage below 1 becomes the hard-coded floor of 5.
 *
 * Classic: melee always deals full STR + WeaponDamage − Resist (skills gate
 * movesets, not damage) — toggleable for testing both paradigms.
 *
 * Spells (P4): SpellDamage − Resist, NO floor (0 is possible).
 *
 * `Resist` here is whatever the CALLER resolved for the attack's damage type
 * (blunt/strike/pierce/magic) — see `resistOf` in `combat/targets.ts` and
 * `totalResist` in `systems/equipment.ts`. These 4 functions stay type-agnostic
 * on purpose: they only ever see one already-resolved number.
 */

export type CombatRuleset = 'notr' | 'classic'

/** Runtime-toggleable ruleset (gauntlet debug panel). */
export const combatRuleset = ref<CombatRuleset>('notr')

const FLOOR = 5

const applyPhysicalFloor = (dmg: number): number => (dmg < 1 ? FLOOR : dmg)

export interface MeleeInput {
  strength: number
  weaponDamage: number
  /** Weapon mastery percentage 0-100 (oneHand/twoHand). */
  skill: number
  /** FLAT extra crit chance from the weapon itself (dex blades' `critBonus`),
   *  added to `skill` for the crit roll only. Defaults to 0. */
  critBonus?: number
  /** The target's protection against THIS weapon's damage type (resolved by
   *  the caller — see `resistOf`). */
  resist: number
  ruleset?: CombatRuleset
  rng?: () => number
}

export interface DamageResult {
  damage: number
  crit: boolean
}

export const meleeDamage = (input: MeleeInput): DamageResult => {
  const ruleset = input.ruleset ?? combatRuleset.value
  const base = input.strength + input.weaponDamage
  const raw = base - input.resist
  if (ruleset === 'classic') {
    return { damage: applyPhysicalFloor(raw), crit: false }
  }
  const roll = Math.floor((input.rng ?? Math.random)() * 100) + 1
  // 1H/2H mastery % is the crit chance (+ the weapon's own critBonus for finesse
  // blades); a CRITICAL blow IGNORES the enemy's resist entirely (full STR +
  // weapon), a normal blow deals a tenth of the resist-reduced damage
  const crit = roll <= Math.max(0, Math.min(100, input.skill + (input.critBonus ?? 0)))
  const damage = crit ? base : Math.trunc(raw / 10)
  return { damage: applyPhysicalFloor(damage), crit }
}

/** Unarmed: full STR − resist, never crits, bypasses the /10 divisor.
 *  Fists are BLUNT damage — see call sites. */
export const fistDamage = (strength: number, resist: number): DamageResult => ({
  damage: applyPhysicalFloor(strength - resist),
  crit: false
})

/** Bows/crossbows: DEX-scaled, always full damage on a hit (P4 turns the
 *  skill % into projectile accuracy instead). Arrows/bolts are PIERCE damage. */
export const rangedDamage = (dexterity: number, weaponDamage: number, resist: number): DamageResult => ({
  damage: applyPhysicalFloor(dexterity + weaponDamage - resist),
  crit: false
})

/** A PIERCE resist reduced by a projectile's armour-penetration fraction — 0 for
 *  a plain arrow, 0.25 for a crossbow bolt (bolts shrug off a quarter of the
 *  target's pierce armour, so they bite deeper into armoured NPCs and bosses).
 *  Feed the result into `rangedDamage`'s `resist` at each arrow hit site. */
export const piercedResist = (resist: number, armorPierce = 0): number =>
  Math.round(resist * (1 - Math.max(0, Math.min(1, armorPierce))))

/** Spells: fixed base vs magic resist — NO physical floor, an equally-warded
 *  target takes exactly 0. Every element (fire/ice/lightning/…) resolves as
 *  MAGIC damage — there is no per-element resist, only one `magic` number. */
export const spellDamage = (spellBase: number, resist: number): DamageResult => ({
  damage: Math.max(0, spellBase - resist),
  crit: false
})
