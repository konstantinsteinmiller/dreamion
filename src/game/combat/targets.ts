import { ref } from 'vue'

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
  armor: number
  /** Humans KO at 0 HP; non-humans (dummies, monsters) die outright. */
  isHuman?: boolean
  /** Elemental protections (design doc: spells check the matching one). */
  elementalArmor?: Partial<Record<'fire' | 'ice' | 'magic', number>>
  /** Chance [0..1] to parry an incoming hit (sparring partner). */
  parryChance?: number
  state: TargetState
  onDamaged?: (damage: number, crit: boolean, target: CombatTarget) => void
  onStateChange?: (state: TargetState, target: CombatTarget) => void
}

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

/** Apply a resolved damage number to a target (G2 KO/kill semantics). */
export const applyHit = (target: CombatTarget, damage: number, crit: boolean, rng: () => number = Math.random): HitOutcome => {
  if (target.state === 'dead') return 'ignored'
  if (target.state === 'ko') {
    // killing blow on a downed human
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
    target.state = target.isHuman ? 'ko' : 'dead'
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
