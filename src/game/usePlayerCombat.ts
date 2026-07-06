import { ref, computed } from 'vue'
import type { DreamEngine } from '@/dream/engine'
import { itemDef } from './data/items'
import { spellDef, SPELL_HOTBAR, type SpellDef } from './data/spells'
import { equipped, effectiveStat, totalProtection } from './systems/equipment'
import { playerStats, setAttribute } from './stats'
import { meleeDamage, fistDamage } from './systems/combat'
import { countOf, removeItem } from './systems/inventory'
import { applyHit, findTargetsInArc, type HitOutcome } from './combat/targets'

/**
 * First-person combat controller — Gothic's weapon-mode state machine:
 *
 *   FMODE_NONE  ─1→ FMODE_MELEE (equipped melee weapon, or FIST)
 *               ─2→ FMODE_FAR   (equipped bow/crossbow; LMB fires, ammo
 *                    consumed; ACCURACY = ranged skill % → shot spread)
 *               ─4/5/6→ FMODE_MAGIC (rune hotbar; LMB press charges, release
 *                    casts; mana gated; rune permanent / scroll single-use;
 *                    magic-circle requirement)
 *
 * Melee resolution stays from P3. Ranged/spell projectiles are HANDED OFF
 * to the scene (`spawnProjectile`) which owns the meshes/physics; damage
 * resolves on impact (ranged: DEX + weapon − armor; spells: fixed vs
 * elemental armor, no floor).
 */

export type CombatMode = 'none' | 'melee' | 'ranged' | 'magic'

export interface ProjectileSpawn {
  kind: 'arrow' | 'spell'
  color: number
  speed: number
  gravity: number
  /** Direction unit vector (world space). */
  dir: { x: number; y: number; z: number }
  /** Homing target id (spells lock on — design doc: 100% tracking). */
  trackTargetId?: string
  payload:
    | { type: 'arrow'; weaponDamage: number }
    | { type: 'spell'; spellId: string }
}

export interface PlayerCombatOpts {
  engine: () => DreamEngine | null
  spawnProjectile?: (spawn: ProjectileSpawn) => void
  /** Nearest lockable target for spell tracking (id) or null. */
  findSpellTarget?: () => string | null
  onOutcome?: (outcome: HitOutcome, damage: number, crit: boolean) => void
  onPlayerDamaged?: (amount: number) => void
  onPlayerDeath?: () => void
  onFeedback?: (key: 'noAmmo' | 'noMana' | 'circleTooLow' | 'spellUnknown') => void
  /** Broadcast whenever a weapon is drawn/sheathed (PERC_DRAWWEAPON) — the
   *  scene turns a draw into nearby-NPC SVM barks (P6) and, later, the crime
   *  countdown (P10). `armed` is true when a weapon/spell is now in hand. */
  onWeaponModeChange?: (armed: boolean) => void
  playSound?: (name: string, ratio?: number, pitch?: number) => void
}

const SWING_HIT_MS = 200
const SWING_COOLDOWN_MS = 430
const COMBO_WINDOW_MS = 900
const RANGED_COOLDOWN_MS = 900
const MAX_SPREAD_RAD = 0.09 // ~5.2° at skill 0 → 0 at skill 100
const CHARGE_MIN_MS = 350

export const createPlayerCombat = (opts: PlayerCombatOpts) => {
  const mode = ref<CombatMode>('none')
  const blocking = ref(false)
  const swingTick = ref(0)
  const comboStep = ref(0)
  const charging = ref(false)
  const selectedSpellId = ref<string | null>(null)
  let swinging = false
  let lastSwingAt = 0
  let lastShotAt = 0
  let chargeStartedAt = 0

  const meleeDef = computed(() => {
    const id = equipped.value.melee
    return id ? itemDef(id) : undefined
  })
  const rangedDef = computed(() => {
    const id = equipped.value.ranged
    return id ? itemDef(id) : undefined
  })
  const selectedSpell = computed(() => (selectedSpellId.value ? spellDef(selectedSpellId.value) : undefined))
  const ammoCount = computed(() => {
    const ammoId = rangedDef.value?.usesAmmo
    return ammoId ? countOf(ammoId) : 0
  })
  const weaponIcon = computed(() => {
    if (mode.value === 'melee') return meleeDef.value?.icon ?? null
    if (mode.value === 'ranged') return rangedDef.value?.icon ?? null
    if (mode.value === 'magic') {
      const spell = selectedSpell.value
      if (!spell) return null
      return countOf(spell.runeItem ?? '') > 0 ? itemDef(spell.runeItem ?? '')?.icon ?? null : itemDef(spell.scrollItem ?? '')?.icon ?? null
    }
    return null
  })

  /** A spell is usable when an item grants it AND the circle is learned. */
  const spellAvailability = (spell: SpellDef): 'ok' | 'unknown' | 'circle' => {
    const owned = (spell.runeItem && countOf(spell.runeItem) > 0) || (spell.scrollItem && countOf(spell.scrollItem) > 0)
    if (!owned) return 'unknown'
    if (playerStats.value.magicCircle < spell.circle) return 'circle'
    return 'ok'
  }

  const setMode = (next: CombatMode): void => {
    const wasArmed = mode.value !== 'none'
    mode.value = mode.value === next ? 'none' : next
    if (mode.value !== 'melee') blocking.value = false
    if (mode.value !== 'magic') charging.value = false
    opts.playSound?.('clash-3', 0.02, mode.value === 'none' ? 0.9 : 1.2)
    const armed = mode.value !== 'none'
    if (armed !== wasArmed) opts.onWeaponModeChange?.(armed)
  }

  const selectSpell = (id: string): void => {
    const spell = spellDef(id)
    if (!spell) return
    const avail = spellAvailability(spell)
    if (avail === 'unknown') {
      opts.onFeedback?.('spellUnknown')
      return
    }
    if (avail === 'circle') {
      opts.onFeedback?.('circleTooLow')
      return
    }
    selectedSpellId.value = id
    if (mode.value !== 'magic') setMode('magic')
  }

  // ─── melee (P3) ────────────────────────────────────────────────────────
  const attack = (): void => {
    const engine = opts.engine()
    if (mode.value !== 'melee' || swinging || blocking.value || !engine || engine.isPaused()) return
    const now = performance.now()
    comboStep.value = now - lastSwingAt < COMBO_WINDOW_MS ? (comboStep.value % 3) + 1 : 1
    lastSwingAt = now
    swinging = true
    swingTick.value++
    engine.lockControls(160)

    window.setTimeout(() => {
      const def = meleeDef.value
      const reach = (def?.range ?? 40) / 100 + 1.1
      const p = engine.player
      const targets = findTargetsInArc(p.x, p.z, p.yaw, reach)
      if (targets.length === 0) opts.playSound?.('clash-2', 0.012, 0.7)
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
    }, SWING_COOLDOWN_MS - (comboStep.value === 3 ? 120 : 0))
  }

  // ─── ranged (P4) ───────────────────────────────────────────────────────
  const fireRanged = (): void => {
    const engine = opts.engine()
    const def = rangedDef.value
    if (mode.value !== 'ranged' || !engine || engine.isPaused() || !def) return
    const now = performance.now()
    if (now - lastShotAt < RANGED_COOLDOWN_MS) return
    const ammoId = def.usesAmmo
    if (!ammoId || countOf(ammoId) < 1) {
      opts.onFeedback?.('noAmmo')
      return
    }
    lastShotAt = now
    removeItem(ammoId, 1)
    swingTick.value++

    // accuracy: the ranged mastery % shrinks the spread cone (design doc:
    // "mastery represents the physical accuracy of the projectile")
    const skill = playerStats.value.skills[def.usesAmmo === 'bolt' ? 'crossbow' : 'bow']
    const spread = MAX_SPREAD_RAD * (1 - Math.min(100, skill) / 100)
    const dYaw = (Math.random() * 2 - 1) * spread
    const dPitch = (Math.random() * 2 - 1) * spread
    const p = engine.player
    const yaw = p.yaw + dYaw
    const pitch = p.pitch + dPitch
    const cosP = Math.cos(pitch)
    opts.spawnProjectile?.({
      kind: 'arrow',
      color: 0xc8a868,
      speed: def.usesAmmo === 'bolt' ? 34 : 26,
      gravity: def.usesAmmo === 'bolt' ? 4 : 9,
      dir: { x: -Math.sin(yaw) * cosP, y: Math.sin(pitch), z: -Math.cos(yaw) * cosP },
      payload: { type: 'arrow', weaponDamage: def.damage ?? 0 }
    })
    opts.playSound?.('clash-2', 0.025, 1.6)
  }

  // ─── magic (P4) ────────────────────────────────────────────────────────
  const beginCharge = (): void => {
    const engine = opts.engine()
    const spell = selectedSpell.value
    if (mode.value !== 'magic' || !engine || engine.isPaused() || !spell || charging.value) return
    if (spellAvailability(spell) !== 'ok') return
    if (playerStats.value.mana < spell.manaCost) {
      opts.onFeedback?.('noMana')
      return
    }
    charging.value = true
    chargeStartedAt = performance.now()
  }

  const releaseCast = (): void => {
    if (!charging.value) return
    charging.value = false
    const engine = opts.engine()
    const spell = selectedSpell.value
    if (!engine || !spell) return
    if (performance.now() - chargeStartedAt < CHARGE_MIN_MS) return // fizzle
    if (playerStats.value.mana < spell.manaCost) {
      opts.onFeedback?.('noMana')
      return
    }
    setAttribute('mana', playerStats.value.mana - spell.manaCost)
    // scroll is consumed when it is the granting source (no rune owned)
    if (spell.scrollItem && (!spell.runeItem || countOf(spell.runeItem) < 1)) {
      removeItem(spell.scrollItem, 1)
    }
    swingTick.value++
    const p = engine.player
    const cosP = Math.cos(p.pitch)
    opts.spawnProjectile?.({
      kind: 'spell',
      color: spell.color,
      speed: spell.speed,
      gravity: 0,
      dir: { x: -Math.sin(p.yaw) * cosP, y: Math.sin(p.pitch), z: -Math.cos(p.yaw) * cosP },
      trackTargetId: opts.findSpellTarget?.() ?? undefined,
      payload: { type: 'spell', spellId: spell.id }
    })
    opts.playSound?.('clash-3', 0.03, 1.8)
  }

  const setBlocking = (on: boolean): void => {
    if (mode.value !== 'melee') return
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

  // ─── input ─────────────────────────────────────────────────────────────
  const primaryDown = (): void => {
    if (mode.value === 'melee') attack()
    else if (mode.value === 'ranged') fireRanged()
    else if (mode.value === 'magic') beginCharge()
  }
  const primaryUp = (): void => {
    if (mode.value === 'magic') releaseCast()
  }

  const onMouseDown = (e: MouseEvent): void => {
    if (!document.pointerLockElement) return
    if (e.button === 0) primaryDown()
    else if (e.button === 2) setBlocking(true)
  }
  const onMouseUp = (e: MouseEvent): void => {
    if (e.button === 0) primaryUp()
    else if (e.button === 2) setBlocking(false)
  }
  const onKeyDown = (e: KeyboardEvent): void => {
    if (e.repeat) return
    const tgt = e.target
    if (tgt instanceof HTMLElement && ['INPUT', 'TEXTAREA', 'SELECT'].includes(tgt.tagName)) return
    if (e.code === 'Digit1') setMode('melee')
    else if (e.code === 'Digit2') {
      if (rangedDef.value) setMode('ranged')
    } else if (e.code === 'Digit4' || e.code === 'Digit5' || e.code === 'Digit6') {
      const idx = Number(e.code.slice(-1)) - 4
      const id = SPELL_HOTBAR[idx]
      if (id) selectSpell(id)
    }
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
    mode,
    blocking,
    swingTick,
    comboStep,
    charging,
    selectedSpellId,
    ammoCount,
    weaponIcon,
    // legacy P3 alias (weapon overlay shows in any armed mode)
    weaponDrawn: computed(() => mode.value !== 'none'),
    toggleWeapon: () => setMode('melee'),
    setMode,
    selectSpell,
    attack,
    fireRanged,
    beginCharge,
    releaseCast,
    primaryDown,
    primaryUp,
    setBlocking,
    damagePlayer,
    dispose
  }
}

export type PlayerCombat = ReturnType<typeof createPlayerCombat>
