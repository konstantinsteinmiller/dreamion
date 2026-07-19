import { ref, computed } from 'vue'
import type { DreamEngine } from '@/dream/engine'
import { itemDef } from './data/items'
import { spellDef, scrollManaCost, SPELL_HOTBAR, type SpellDef } from './data/spells'
import { equipped, effectiveStat, totalProtection } from './systems/equipment'
import { playerStats, setAttribute } from './stats'
import { meleeDamage, fistDamage } from './systems/combat'
import { countOf, removeItem } from './systems/inventory'
import { applyHit, findTargetsInArc, type HitOutcome } from './combat/targets'
import { segmentBlocked } from '@/dream/worldKit'
import { activeSpellId, registerSpellSelectHandler } from './systems/spellbook'
import { gameEvents } from './events'
import { BOW_MS, BOW_RELEASE } from '@/dream/bowAnim'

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
  /** Per-target reaction so the scene can animate the specific enemy that
   *  was hit / blocked / downed (hit flash + knockback, block pose). */
  onTargetReact?: (targetId: string, outcome: HitOutcome) => void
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
  // 0..1 wind-up ring fill; reaches 1 at CHARGE_MIN_MS (the cast-ready point)
  const chargeProgress = ref(0)
  let chargeRaf = 0
  // published to the shared spellbook so the inventory can display/select it
  const selectedSpellId = activeSpellId
  // true only during the active swing window (windup→cooldown); the fight AI
  // reads this for its P1 counter check, so it MUST fall back to false between
  // swings (swingTick is a monotonic counter and can't be used for that).
  const swinging = ref(false)
  let lastSwingAt = 0
  let lastShotAt = 0
  let chargeStartedAt = 0
  let looseTimer = 0 // pending arrow-loose (fired at the bow's release beat)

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

  /**
   * A spell is usable when an item grants it. SCROLLS bypass the magic-circle
   * requirement entirely (that is the whole point of a scroll — a non-mage can
   * read one); only RUNE casting is gated behind the learned circle.
   */
  const spellAvailability = (spell: SpellDef): 'ok' | 'unknown' | 'circle' => {
    const hasRune = !!spell.runeItem && countOf(spell.runeItem) > 0
    const hasScroll = !!spell.scrollItem && countOf(spell.scrollItem) > 0
    if (!hasRune && !hasScroll) return 'unknown'
    if (hasScroll) return 'ok' // scroll path: no circle needed
    if (playerStats.value.magicCircle < spell.circle) return 'circle'
    return 'ok'
  }

  /** True when THIS cast would come off a scroll — the same "granting source"
   *  rule the consumption below uses: the scroll is spent (and its reduced
   *  mana price applies) only when no rune is owned to cast from instead. */
  const isScrollCast = (spell: SpellDef): boolean =>
    !!spell.scrollItem && (!spell.runeItem || countOf(spell.runeItem) < 1)

  /** What the pending cast will cost: scrolls burn a one-use sheet, so they
   *  cost only a fraction of the rune's mana (see `scrollManaCost`). */
  const castManaCost = (spell: SpellDef): number =>
    isScrollCast(spell) ? scrollManaCost(spell) : spell.manaCost

  const setMode = (next: CombatMode): void => {
    const wasArmed = mode.value !== 'none'
    mode.value = mode.value === next ? 'none' : next
    if (mode.value !== 'melee') blocking.value = false
    if (mode.value !== 'magic') charging.value = false
    opts.playSound?.('clash-3', 0.02, mode.value === 'none' ? 0.9 : 1.2)
    const armed = mode.value !== 'none'
    if (armed !== wasArmed) opts.onWeaponModeChange?.(armed)
  }

  const selectSpell = (id: string): boolean => {
    const spell = spellDef(id)
    if (!spell) return false
    const avail = spellAvailability(spell)
    if (avail === 'unknown') {
      opts.onFeedback?.('spellUnknown')
      return false
    }
    if (avail === 'circle') {
      opts.onFeedback?.('circleTooLow')
      return false
    }
    selectedSpellId.value = id
    if (mode.value !== 'magic') setMode('magic')
    return true
  }

  // ─── melee (P3) ────────────────────────────────────────────────────────
  const attack = (): void => {
    const engine = opts.engine()
    if (mode.value !== 'melee' || swinging.value || blocking.value || !engine || engine.isPaused()) return
    const now = performance.now()
    comboStep.value = now - lastSwingAt < COMBO_WINDOW_MS ? (comboStep.value % 3) + 1 : 1
    lastSwingAt = now
    swinging.value = true
    swingTick.value++
    engine.lockControls(160)

    window.setTimeout(() => {
      const def = meleeDef.value
      const reach = (def?.range ?? 40) / 100 + 1.1
      const p = engine.player
      const cols = engine.getWorld()?.colliders ?? []
      // can't swing through a wall — drop any target behind solid geometry
      const targets = findTargetsInArc(p.x, p.z, p.yaw, reach).filter((tg) => !segmentBlocked(p.x, p.z, tg.x, tg.z, cols))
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
        opts.onTargetReact?.(target.id, outcome)
        opts.onOutcome?.(outcome, result.damage, result.crit)
      }
    }, SWING_HIT_MS)

    window.setTimeout(() => {
      swinging.value = false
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
    removeItem(ammoId, 1) // the shot is committed on the press; the arrow LEAVES at the loose
    swingTick.value++ // kicks off the bow draw animation (and the viewmodel flash)
    const weaponDamage = def.damage ?? 0
    const isBolt = def.usesAmmo === 'bolt'
    // accuracy: the ranged mastery % shrinks the spread cone (design doc:
    // "mastery represents the physical accuracy of the projectile")
    const skill = playerStats.value.skills[isBolt ? 'crossbow' : 'bow']

    // The arrow is loosed at the RELEASE beat of the draw, not on the press — a
    // real draw has weight, so the shot flies when the string lets go. Crossbows
    // are pre-spanned (no draw), so they fire near-instantly. Aim is sampled at
    // the loose so the arrow follows where the player is looking THEN.
    const loose = (): void => {
      const eng = opts.engine()
      if (!eng) return
      const spread = MAX_SPREAD_RAD * (1 - Math.min(100, skill) / 100)
      const p = eng.player
      const yaw = p.yaw + (Math.random() * 2 - 1) * spread
      const pitch = p.pitch + (Math.random() * 2 - 1) * spread
      const cosP = Math.cos(pitch)
      opts.spawnProjectile?.({
        kind: 'arrow',
        color: 0xc8a868,
        speed: isBolt ? 34 : 26,
        gravity: isBolt ? 4 : 9,
        dir: { x: -Math.sin(yaw) * cosP, y: Math.sin(pitch), z: -Math.cos(yaw) * cosP },
        payload: { type: 'arrow', weaponDamage }
      })
      opts.playSound?.('clash-2', 0.025, 1.6)
    }
    const delay = isBolt ? 60 : BOW_MS * BOW_RELEASE
    looseTimer = window.setTimeout(loose, delay)
  }

  // ─── magic (P4) ────────────────────────────────────────────────────────
  const beginCharge = (): void => {
    const engine = opts.engine()
    const spell = selectedSpell.value
    if (mode.value !== 'magic' || !engine || engine.isPaused() || !spell || charging.value) return
    if (spellAvailability(spell) !== 'ok') return
    if (playerStats.value.mana < castManaCost(spell)) {
      opts.onFeedback?.('noMana')
      return
    }
    charging.value = true
    chargeStartedAt = performance.now()
    chargeProgress.value = 0
    cancelAnimationFrame(chargeRaf)
    const tick = (): void => {
      if (!charging.value) { chargeProgress.value = 0; return }
      chargeProgress.value = Math.min(1, (performance.now() - chargeStartedAt) / CHARGE_MIN_MS)
      chargeRaf = requestAnimationFrame(tick)
    }
    chargeRaf = requestAnimationFrame(tick)
  }

  const releaseCast = (): void => {
    if (!charging.value) return
    charging.value = false
    cancelAnimationFrame(chargeRaf)
    chargeProgress.value = 0
    const engine = opts.engine()
    const spell = selectedSpell.value
    if (!engine || !spell) return
    if (performance.now() - chargeStartedAt < CHARGE_MIN_MS) return // fizzle
    if (playerStats.value.mana < castManaCost(spell)) {
      opts.onFeedback?.('noMana')
      return
    }
    setAttribute('mana', playerStats.value.mana - castManaCost(spell))
    // scroll is consumed when it is the granting source (no rune owned) — the
    // reduced `castManaCost` above matches this same "is a scroll cast" rule
    if (isScrollCast(spell)) {
      removeItem(spell.scrollItem!, 1)
    }
    swingTick.value++
    const p = engine.player
    // ── non-projectile kinds: heal self / conjure an ally ──────────────────
    if (spell.kind === 'heal') {
      const healed = Math.min(playerStats.value.hpMax, playerStats.value.hp + (spell.heal ?? 0)) - playerStats.value.hp
      setAttribute('hp', playerStats.value.hp + healed)
      gameEvents.emit('toast', { text: `+${healed} HP` })
      opts.playSound?.('clash-3', 0.03, 2.2)
      return
    }
    if (spell.kind === 'summon') {
      // conjure the ally a couple of metres ahead of the caster
      gameEvents.emit('spell:summon', {
        summonId: spell.summonId ?? 'wolf',
        duration: spell.summonDuration ?? 60,
        x: p.x - Math.sin(p.yaw) * 2,
        z: p.z - Math.cos(p.yaw) * 2
      })
      opts.playSound?.('clash-3', 0.03, 1.2)
      return
    }
    const cosP = Math.cos(p.pitch)
    // homing spells lock onto the nearest target; normal bolts fly straight
    // along the crosshair and must be aimed
    const track = spell.homing ? (opts.findSpellTarget?.() ?? undefined) : undefined
    const bolts = Math.max(1, spell.bolts ?? 1)
    const baseDir = { x: -Math.sin(p.yaw) * cosP, y: Math.sin(p.pitch), z: -Math.cos(p.yaw) * cosP }
    for (let i = 0; i < bolts; i++) {
      // spread a volley slightly so the bolts fan out before homing in
      const spread = bolts > 1 ? 0.16 : 0
      const ox = (Math.random() - 0.5) * spread
      const oy = (Math.random() - 0.5) * spread
      opts.spawnProjectile?.({
        kind: 'spell',
        color: spell.color,
        speed: spell.speed,
        gravity: 0,
        dir: { x: baseDir.x + ox, y: baseDir.y + oy, z: baseDir.z + ox },
        trackTargetId: track,
        payload: { type: 'spell', spellId: spell.id }
      })
    }
    opts.playSound?.('clash-3', 0.03, spell.homing ? 1.4 : 1.8)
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
    } else if (['Digit4', 'Digit5', 'Digit6', 'Digit7'].includes(e.code)) {
      const idx = Number(e.code.slice(-1)) - 4
      const id = SPELL_HOTBAR[idx]
      if (id) selectSpell(id)
    }
  }
  window.addEventListener('mousedown', onMouseDown)
  window.addEventListener('mouseup', onMouseUp)
  window.addEventListener('keydown', onKeyDown)
  // let the shared inventory "equip" a rune/scroll by readying its spell
  registerSpellSelectHandler((spellId) => selectSpell(spellId))

  const dispose = (): void => {
    window.removeEventListener('mousedown', onMouseDown)
    window.removeEventListener('mouseup', onMouseUp)
    window.removeEventListener('keydown', onKeyDown)
    registerSpellSelectHandler(null)
    activeSpellId.value = null
    cancelAnimationFrame(chargeRaf)
    if (looseTimer) clearTimeout(looseTimer)
  }

  return {
    mode,
    blocking,
    swingTick,
    // true only mid-swing — the fight AI's counter window reads this
    attacking: computed(() => swinging.value && mode.value === 'melee'),
    comboStep,
    charging,
    chargeProgress,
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
