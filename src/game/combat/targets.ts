import { ref } from 'vue'
import type { DamageType } from '../defs/ItemDef'

/**
 * Combat targets — the damage-receiving side of P3 (training dummies, the
 * sparring partner; P8/P9 NPCs plug into the same registry).
 *
 * Implements G2's human knock-out rule: humans drop UNCONSCIOUS at 0 HP
 * from melee; a further strike on a downed human is the deliberate killing
 * blow (assault vs murder distinction feeds P10's crime tiers).
 */

export type TargetState = 'alive' | 'ko' | 'dead'

export interface CombatTarget {
  id: string
  x: number
  z: number
  hpMax: number
  hp: number
  /** Flat fallback protection — the single-number armor every human NPC /
   *  gauntlet dummy / summoned ally has always used. Still resolved for any
   *  damage type `resist` doesn't cover. */
  armor: number
  /** Humans KO at 0 HP; non-humans (dummies, monsters) die outright. */
  isHuman?: boolean
  /**
   * Per-damage-type protection (blunt/strike/pierce/magic) — set by
   * monsters (`DungeonScene.vue`'s `MONSTER` table derives it from each
   * kind's `family`) so a thick-hided beast shrugs off an arrow differently
   * than a hammer. Overrides `armor` for whichever type it defines; falls
   * back to `armor` for the rest — see `resistOf`. Replaces the old
   * element-keyed `elementalArmor` (fire/ice/lightning all collapse into the
   * single `magic` key now, per the 4-type schema in `defs/ItemDef.ts`).
   */
  resist?: Partial<Record<DamageType, number>>
  /** Chance [0..1] to parry an incoming hit (sparring partner). */
  parryChance?: number
  state: TargetState
  onDamaged?: (damage: number, crit: boolean, target: CombatTarget) => void
  onStateChange?: (state: TargetState, target: CombatTarget) => void
}

/** Resolve a target's protection against ONE damage type: its typed `resist`
 *  entry if set, else the flat `armor` fallback every target already has. */
export const resistOf = (target: CombatTarget, type: DamageType): number => target.resist?.[type] ?? target.armor

const registry = new Map<string, CombatTarget>()
/** Bumped on every combat mutation so HUD bars can re-read reactively. */
export const combatVersion = ref(0)

export const registerTarget = (target: CombatTarget): () => void => {
  registry.set(target.id, target)
  combatVersion.value++
  return () => registry.delete(target.id)
}

export const getTarget = (id: string): CombatTarget | undefined => registry.get(id)

export const allTargets = (): CombatTarget[] => [...registry.values()]

export const clearTargets = (): void => {
  registry.clear()
  combatVersion.value++
}

export type HitOutcome = 'parried' | 'hit' | 'ko' | 'dead' | 'ignored'

/** Damage types that KILL outright on the finishing blow instead of merely
 *  knocking a human out: a pierce wound (arrow/spear) or a magic bolt is
 *  lethal, a blunt/strike blow only downs. Feeds the "only a lethal attack can
 *  murder; everything else knocks out" rule (see `applyHit` + `damagePlayer`). */
export const isLethalType = (type?: DamageType): boolean => type === 'pierce' || type === 'magic'

/**
 * Apply a resolved damage number to a target (G2 KO/kill semantics).
 * `damageType` decides the FINISHING blow: a human dropped to 0 HP by a lethal
 * type (pierce/magic) dies outright; by a non-lethal type (blunt/strike) is
 * only knocked out and can be finished with a second hit. Non-humans always die.
 */
export const applyHit = (
  target: CombatTarget,
  damage: number,
  crit: boolean,
  rng: () => number = Math.random,
  damageType?: DamageType
): HitOutcome => {
  if (target.state === 'dead') return 'ignored'
  if (target.state === 'ko') {
    // any blow on a downed human is the killing blow
    target.state = 'dead'
    target.hp = 0
    combatVersion.value++
    target.onStateChange?.('dead', target)
    return 'dead'
  }
  if (target.parryChance && rng() < target.parryChance) {
    combatVersion.value++
    return 'parried'
  }
  target.hp = Math.max(0, target.hp - damage)
  combatVersion.value++
  target.onDamaged?.(damage, crit, target)
  if (target.hp <= 0) {
    // humans KO at 0 HP — UNLESS the finishing blow was a lethal type, which
    // kills outright (an arrow through the heart doesn't just stun)
    target.state = target.isHuman && !isLethalType(damageType) ? 'ko' : 'dead'
    target.onStateChange?.(target.state, target)
    return target.state === 'ko' ? 'ko' : 'dead'
  }
  return 'hit'
}

/** Targets inside the player's swing arc (reach in meters, cone ±~40°). */
export const findTargetsInArc = (
  px: number,
  pz: number,
  yaw: number,
  reach: number,
  coneCos = 0.75
): CombatTarget[] => {
  const fx = -Math.sin(yaw)
  const fz = -Math.cos(yaw)
  const hits: CombatTarget[] = []
  for (const t of registry.values()) {
    if (t.state === 'dead') continue
    const dx = t.x - px
    const dz = t.z - pz
    const dist = Math.hypot(dx, dz)
    if (dist > reach) continue
    if (dist > 0.3 && (dx * fx + dz * fz) / dist < coneCos) continue
    hits.push(t)
  }
  return hits
}

/** Debug/reset helper: restore a target to full health. */
export const reviveTarget = (id: string): void => {
  const t = registry.get(id)
  if (!t) return
  t.hp = t.hpMax
  t.state = 'alive'
  combatVersion.value++
  t.onStateChange?.('alive', t)
}
