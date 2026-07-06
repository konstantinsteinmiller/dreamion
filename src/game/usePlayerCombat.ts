import { ref, computed } from 'vue'
import type { DreamEngine } from '@/dream/engine'
import { itemDef } from './data/items'
import { equipped, effectiveStat, totalProtection } from './systems/equipment'
import { playerStats, setAttribute } from './stats'
import { meleeDamage, fistDamage } from './systems/combat'
import { applyHit, findTargetsInArc, type HitOutcome } from './combat/targets'

/**
 * First-person melee controller — Gothic's FMODE_NONE ↔ FMODE_MELEE/FIST
 * loop reduced to its P3 slice:
 *   • `1` (or the mobile weapon button) draws/sheathes the equipped melee
 *     weapon — no weapon equipped = fist mode (monster-style FMODE_FIST),
 *   • LMB swings (short combo chain: consecutive swings within the window
 *     keep the chain alive; the third hit lands a bonus-speed swing),
 *   • holding RMB blocks (negates incoming frontal melee).
 *
 * Damage resolution feeds the exact `systems/combat.ts` formulas with
 * EFFECTIVE attributes and the weapon's Daedalus-derived stats. Weapon
 * reach = item `range` (cm) + body reach, matching the doc's cm semantics.
 */

export interface PlayerCombatOpts {
  engine: () => DreamEngine | null
  onOutcome?: (outcome: HitOutcome, damage: number, crit: boolean) => void
  onPlayerDamaged?: (amount: number) => void
  onPlayerDeath?: () => void
  playSound?: (name: string, ratio?: number, pitch?: number) => void
}

const SWING_HIT_MS = 200
const SWING_COOLDOWN_MS = 430
const COMBO_WINDOW_MS = 900

export const createPlayerCombat = (opts: PlayerCombatOpts) => {
  const weaponDrawn = ref(false)
  const blocking = ref(false)
  const swingTick = ref(0) // bump per swing → re-triggers the overlay anim
  const comboStep = ref(0)
  let swinging = false
  let lastSwingAt = 0

  const meleeDef = computed(() => {
    const id = equipped.value.melee
    return id ? itemDef(id) : undefined
  })
  const weaponIcon = computed(() => meleeDef.value?.icon ?? null)

  const toggleWeapon = (): void => {
    weaponDrawn.value = !weaponDrawn.value
    if (!weaponDrawn.value) blocking.value = false
    opts.playSound?.('clash-3', 0.02, weaponDrawn.value ? 1.2 : 0.9)
  }

  const attack = (): void => {
    const engine = opts.engine()
    if (!weaponDrawn.value || swinging || blocking.value || !engine || engine.isPaused()) return
    const now = performance.now()
    comboStep.value = now - lastSwingAt < COMBO_WINDOW_MS ? (comboStep.value % 3) + 1 : 1
    lastSwingAt = now
    swinging = true
    swingTick.value++
    engine.lockControls(160) // brief root like G2's swing commitment

    window.setTimeout(() => {
      const def = meleeDef.value
      const reach = (def?.range ?? 40) / 100 + 1.1
      const p = engine.player
      const targets = findTargetsInArc(p.x, p.z, p.yaw, reach)
      if (targets.length === 0) {
        opts.playSound?.('clash-2', 0.012, 0.7) // whoosh stand-in
      }
      for (const target of targets) {
        const result = def
          ? meleeDamage({
              strength: effectiveStat('strength'),
              weaponDamage: def.damage ?? 0,
              skill: playerStats.value.skills[def.twoHanded ? 'twoHand' : 'oneHand'],
              armor: target.armor
            })
          : fistDamage(effectiveStat('strength'), target.armor)
        const outcome = applyHit(target, result.damage, result.crit)
        if (outcome === 'parried') opts.playSound?.('clash-5', 0.04, 1.1)
        else if (outcome !== 'ignored') opts.playSound?.(`clash-${1 + (swingTick.value % 3)}`, 0.035, result.crit ? 0.8 : 1)
        opts.onOutcome?.(outcome, result.damage, result.crit)
      }
    }, SWING_HIT_MS)

    window.setTimeout(() => {
      swinging = false
    }, SWING_COOLDOWN_MS - (comboStep.value === 3 ? 120 : 0)) // 3rd hit chains faster
  }

  const setBlocking = (on: boolean): void => {
    if (!weaponDrawn.value) return
    blocking.value = on
  }

  /** Incoming melee vs the player: block negates, armor reduces. */
  const damagePlayer = (rawDamage: number): void => {
    if (blocking.value) {
      opts.playSound?.('clash-4', 0.04, 1.3)
      return
    }
    const dmg = Math.max(1, rawDamage - totalProtection.value)
    setAttribute('hp', playerStats.value.hp - dmg)
    opts.onPlayerDamaged?.(dmg)
    opts.playSound?.('clash-1', 0.04, 0.6)
    if (playerStats.value.hp <= 0) opts.onPlayerDeath?.()
  }

  // ── input listeners ──
  const onMouseDown = (e: MouseEvent): void => {
    if (!document.pointerLockElement) return
    if (e.button === 0) attack()
    else if (e.button === 2) setBlocking(true)
  }
  const onMouseUp = (e: MouseEvent): void => {
    if (e.button === 2) setBlocking(false)
  }
  const onKeyDown = (e: KeyboardEvent): void => {
    if (e.code !== 'Digit1' || e.repeat) return
    const tgt = e.target
    if (tgt instanceof HTMLElement && ['INPUT', 'TEXTAREA', 'SELECT'].includes(tgt.tagName)) return
    toggleWeapon()
  }
  window.addEventListener('mousedown', onMouseDown)
  window.addEventListener('mouseup', onMouseUp)
  window.addEventListener('keydown', onKeyDown)

  const dispose = (): void => {
    window.removeEventListener('mousedown', onMouseDown)
    window.removeEventListener('mouseup', onMouseUp)
    window.removeEventListener('keydown', onKeyDown)
  }

  return {
    weaponDrawn,
    blocking,
    swingTick,
    comboStep,
    weaponIcon,
    toggleWeapon,
    attack,
    setBlocking,
    damagePlayer,
    dispose
  }
}

export type PlayerCombat = ReturnType<typeof createPlayerCombat>
