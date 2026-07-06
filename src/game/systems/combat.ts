import { ref } from 'vue'

/**
 * Damage formulas — verbatim ports from `Gothic 2 game design.md`
 * ("Damage Calculation Formulas and Attribute Scaling").
 *
 * NotR (default): the weapon mastery % is the CRITICAL HIT chance.
 *   crit:    dmg = STR + WeaponDamage − Armor
 *   normal:  dmg = (STR + WeaponDamage − Armor) / 10   (integer division)
 *   fist:    dmg = STR − Armor  (no crit, no /10)
 *   ranged:  dmg = DEX + WeaponDamage − Armor  (always full; accuracy = skill, P4)
 *   Physical damage below 1 becomes the hard-coded floor of 5.
 *
 * Classic: melee always deals full STR + WeaponDamage − Armor (skills gate
 * movesets, not damage) — toggleable for testing both paradigms.
 *
 * Spells (P4): SpellDamage − ElementalArmor, NO floor (0 is possible).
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
  armor: number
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
  const raw = base - input.armor
  if (ruleset === 'classic') {
    return { damage: applyPhysicalFloor(raw), crit: false }
  }
  const roll = Math.floor((input.rng ?? Math.random)() * 100) + 1
  // 1H/2H mastery % is the crit chance; a CRITICAL blow IGNORES the enemy's
  // armour entirely (full STR + weapon), a normal blow deals a tenth of the
  // armour-reduced damage
  const crit = roll <= Math.max(0, Math.min(100, input.skill))
  const damage = crit ? base : Math.trunc(raw / 10)
  return { damage: applyPhysicalFloor(damage), crit }
}

/** Unarmed: full STR − armor, never crits, bypasses the /10 divisor. */
export const fistDamage = (strength: number, armor: number): DamageResult => ({
  damage: applyPhysicalFloor(strength - armor),
  crit: false
})

/** Bows/crossbows: DEX-scaled, always full damage on a hit (P4 turns the
 *  skill % into projectile accuracy instead). */
export const rangedDamage = (dexterity: number, weaponDamage: number, armor: number): DamageResult => ({
  damage: applyPhysicalFloor(dexterity + weaponDamage - armor),
  crit: false
})

/** Spells: fixed base vs elemental protection — NO physical floor, an
 *  equally-armored target takes exactly 0. */
export const spellDamage = (spellBase: number, elementalArmor: number): DamageResult => ({
  damage: Math.max(0, spellBase - elementalArmor),
  crit: false
})
