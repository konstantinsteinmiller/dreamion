import { ref, computed } from 'vue'
import type { DreamEngine } from '@/dream/engine'
import { itemDef } from './data/items'
import { spellDef, scrollManaCost, type SpellDef } from './data/spells'
import { equipped, effectiveStat, totalResist } from './systems/equipment'
import { playerStats, setAttribute } from './stats'
import { meleeDamage, fistDamage } from './systems/combat'
import { countOf, removeItem, addItem } from './systems/inventory'
import { applyHit, findTargetsInArc, resistOf, isLethalType, type HitOutcome } from './combat/targets'
import type { DamageType } from './defs/ItemDef'
import { segmentBlocked } from '@/dream/worldKit'
import {
  activeSpellId,
  activeSpellItem,
  registerSpellSelectHandler,
  readySlot,
  spellForItem,
  spellSlots,
  SPELL_SLOT_COUNT
} from './systems/spellbook'
import {
  spellcraftEnabled,
  customSpellById,
  registerCustomSpellDefs,
  effectSpellIdFor,
  projectileSpeed,
  type CustomSpell
} from './systems/spellcraft'
import { gameEvents } from './events'
import { BOW_MS, BOW_RELEASE } from '@/dream/bowAnim'
import { playSvm, randomSvm } from './systems/svm'
import { showPlayerHit, showHeal } from './systems/damageNumbers'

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
    | { type: 'arrow'; weaponDamage: number; /** fraction of the target's PIERCE resist this shot IGNORES (crossbow bolts = 0.25; arrows = 0). */ armorPierce?: number }
    | { type: 'spell'; spellId: string }
}

export interface PlayerCombatOpts {
  engine: () => DreamEngine | null
  spawnProjectile?: (spawn: ProjectileSpawn) => void
  /** Nearest lockable target for spell tracking (id) or null. */
  findSpellTarget?: () => string | null
  /** `targetId` lets the scene project the struck target to screen for the
   *  floating damage number (it looks up the target's position + label height). */
  onOutcome?: (outcome: HitOutcome, damage: number, crit: boolean, targetId?: string) => void
  /** Per-target reaction so the scene can animate the specific enemy that
   *  was hit / blocked / downed (hit flash + knockback, block pose). */
  onTargetReact?: (targetId: string, outcome: HitOutcome) => void
  onPlayerDamaged?: (amount: number) => void
  /** HP hit 0. `lethal` = the finishing blow was a lethal type (pierce/magic),
   *  so the player DIES; otherwise it was a subdue blow and he's knocked out. */
  onPlayerDeath?: (lethal: boolean) => void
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
// Ranged RELOAD (the min gap between shots), per weapon class. A bow draws every
// shot but recovers fast; a crossbow looses near-instantly (it is pre-spanned)
// but then needs a LENGTHY reload — so its per-shot latency is low (great for a
// reactive snap) while its sustained fire rate is much lower. The two together
// (with the crossbow's higher per-shot damage + armour-pen) make bow = sustained
// DPS vs soft targets, crossbow = burst that shreds armour.
const BOW_COOLDOWN_MS = 1200
const CROSSBOW_COOLDOWN_MS = 2200
const MAX_SPREAD_RAD = 0.09 // ~5.2° at skill 0 → 0 at skill 100
// a crossbow is braced + pre-spanned, so it aims tighter than a hand-drawn bow:
// its spread cone is 30% narrower at any given mastery ("slightly higher accuracy").
const CROSSBOW_SPREAD_MULT = 0.7
// every crossbow bolt ignores this fraction of the target's PIERCE resist — the
// armour penetration that makes bolts the pick against armoured NPCs and bosses.
const BOLT_ARMOR_PIERCE = 0.25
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
  let pendingShotAmmo: string | null = null // ammo id nocked mid-draw (refunded if the shot is interrupted)

  const meleeDef = computed(() => {
    const id = equipped.value.melee
    return id ? itemDef(id) : undefined
  })
  const rangedDef = computed(() => {
    const id = equipped.value.ranged
    return id ? itemDef(id) : undefined
  })
  const selectedSpell = computed(() => (selectedSpellId.value ? spellDef(selectedSpellId.value) : undefined))
  // The specific rune/scroll ITEM the player readied — this, not ownership,
  // decides whether a cast is a rune cast (circle-gated, full mana) or a scroll
  // cast (no circle, reduced mana, sheet consumed). A readied SCROLL always casts
  // off the scroll even when the rune is also owned.
  const selectedSpellItem = activeSpellItem
  // [Test spell] mode (spellcraft): a not-yet-saved custom spell readied for
  // FREE casting (no mana, no item) — see startSpellTest/stopSpellTest below.
  const testSpell = ref<CustomSpell | null>(null)
  const ammoCount = computed(() => {
    const ammoId = rangedDef.value?.usesAmmo
    return ammoId ? countOf(ammoId) : 0
  })
  const weaponIcon = computed(() => {
    if (mode.value === 'melee') return meleeDef.value?.icon ?? null
    if (mode.value === 'ranged') return rangedDef.value?.icon ?? null
    if (mode.value === 'magic') {
      // show the icon of the EXACT readied item (rune vs scroll), so a readied
      // scroll shows the scroll in hand — never silently the rune
      if (selectedSpellItem.value) return itemDef(selectedSpellItem.value)?.icon ?? null
      const spell = selectedSpell.value
      if (!spell) return null // [Test spell] with no backing item
      return itemDef(spell.runeItem ?? '')?.icon ?? itemDef(spell.scrollItem ?? '')?.icon ?? null
    }
    return null
  })

  /**
   * Whether the SPECIFIC rune/scroll `itemId` can currently be readied. A scroll
   * bypasses the magic-circle requirement (the whole point of a scroll); a rune is
   * gated behind the learned circle. Both require the player to actually hold the
   * item (a scroll is consumed; a rune is permanent).
   */
  const itemAvailability = (itemId: string): 'ok' | 'unknown' | 'circle' => {
    const spellId = spellForItem(itemId)
    const spell = spellId ? spellDef(spellId) : undefined
    if (!spell) return 'unknown'
    if (countOf(itemId) < 1) return 'unknown'
    if (spellcraftEnabled() && customSpellById(spell.id)) {
      return playerStats.value.skills.spellcraft < 1 ? 'unknown' : 'ok'
    }
    if (spell.scrollItem === itemId) return 'ok' // scroll path: no circle needed
    return playerStats.value.magicCircle < spell.circle ? 'circle' : 'ok'
  }

  /** True when the currently-readied cast comes off a SCROLL (the readied item is
   *  this spell's scroll) — drives the reduced mana price + sheet consumption. */
  const isScrollCast = (): boolean => {
    const spell = selectedSpell.value
    return !!spell && !!spell.scrollItem && selectedSpellItem.value === spell.scrollItem
  }

  /** Whether the readied cast is castable right now (item still held / circle). */
  const readiedAvailable = (): 'ok' | 'unknown' | 'circle' => {
    if (testSpell.value) return 'ok'
    return selectedSpellItem.value ? itemAvailability(selectedSpellItem.value) : 'unknown'
  }

  /** What the pending cast will cost: a scroll burns a one-use sheet, so it costs
   *  only a fraction of the rune's mana (see `scrollManaCost`). CUSTOM spells
   *  always cost their composed `manaCost`; a [Test spell] cast is FREE. */
  const castManaCost = (spell: SpellDef): number => {
    if (spellcraftEnabled()) {
      if (testSpell.value?.id === spell.id) return 0
      if (customSpellById(spell.id)) return spell.manaCost
    }
    return isScrollCast() ? scrollManaCost(spell) : spell.manaCost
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

  /** Ready the spell cast from a SPECIFIC rune/scroll item (the hotbar/inventory
   *  hand this an item id, not a bare spell id) so rune vs scroll stays explicit. */
  const selectSpellItem = (itemId: string): boolean => {
    const spellId = spellForItem(itemId)
    const spell = spellId ? spellDef(spellId) : undefined
    if (!spell) return false
    const avail = itemAvailability(itemId)
    if (avail === 'unknown') {
      opts.onFeedback?.('spellUnknown')
      return false
    }
    if (avail === 'circle') {
      opts.onFeedback?.('circleTooLow')
      return false
    }
    selectedSpellItem.value = itemId
    selectedSpellId.value = spell.id
    if (mode.value !== 'magic') setMode('magic')
    gameEvents.emit('spell:readied', { spellId: spell.id }) // scene flashes the name
    return true
  }

  /** Convenience: ready a spell by its ID, choosing the best owned granting item
   *  (rune if held — permanent — else the scroll). Used by the gauntlet's test
   *  buttons; the inventory/hotbar always go through `selectSpellItem` directly. */
  const selectSpell = (spellId: string): boolean => {
    const spell = spellDef(spellId)
    if (!spell) return false
    const rune = spell.runeItem
    const scroll = spell.scrollItem
    const item = rune && countOf(rune) > 0 ? rune : scroll && countOf(scroll) > 0 ? scroll : (rune ?? scroll)
    return item ? selectSpellItem(item) : false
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
        // unarmed strikes are BLUNT; an equipped weapon uses ITS OWN type
        // (dagger/sword/axe → strike; a future hammer → blunt)
        const result = def
          ? meleeDamage({
              strength: effectiveStat('strength'),
              weaponDamage: def.damage ?? 0,
              // the weapon's own 1H handling bonus lifts the mastery (dex blades)
              skill: playerStats.value.skills[def.twoHanded ? 'twoHand' : 'oneHand'] + (def.handlingBonus ?? 0),
              critBonus: def.critBonus, // flat finesse crit on top (dex blades: +10)
              resist: resistOf(target, def.damageType ?? 'strike')
            })
          : fistDamage(effectiveStat('strength'), resistOf(target, 'blunt'))
        const outcome = applyHit(target, result.damage, result.crit, undefined, def ? def.damageType : 'blunt')
        if (outcome === 'parried') opts.playSound?.('clash-5', 0.04, 1.1)
        else if (outcome !== 'ignored') opts.playSound?.(`clash-${1 + (swingTick.value % 3)}`, 0.035, result.crit ? 0.8 : 1)
        opts.onTargetReact?.(target.id, outcome)
        opts.onOutcome?.(outcome, result.damage, result.crit, target.id)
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
    const isBolt = def.usesAmmo === 'itmu_bolt'
    // the crossbow's lengthy reload vs the bow's quicker recovery
    if (now - lastShotAt < (isBolt ? CROSSBOW_COOLDOWN_MS : BOW_COOLDOWN_MS)) return
    const ammoId = def.usesAmmo
    if (!ammoId || countOf(ammoId) < 1) {
      opts.onFeedback?.('noAmmo')
      return
    }
    lastShotAt = now
    removeItem(ammoId, 1) // the shot is committed on the press; the arrow LEAVES at the loose
    swingTick.value++ // kicks off the bow draw animation (and the viewmodel flash)
    const weaponDamage = def.damage ?? 0
    // −80% move speed for the draw (bows only; a crossbow is pre-spanned) so an
    // archer can't kite at full sprint — you plant to shoot, restored after.
    engine.player.shootSlowUntil = now + (isBolt ? 150 : BOW_MS)
    // accuracy: the ranged mastery % shrinks the spread cone (design doc:
    // "mastery represents the physical accuracy of the projectile")
    const skill = playerStats.value.skills[isBolt ? 'crossbow' : 'bow']

    // The arrow is loosed at the RELEASE beat of the draw, not on the press — a
    // real draw has weight, so the shot flies when the string lets go. Crossbows
    // are pre-spanned (no draw), so they fire near-instantly. Aim is sampled at
    // the loose so the arrow follows where the player is looking THEN.
    const loose = (): void => {
      looseTimer = 0
      pendingShotAmmo = null // the arrow has left — nothing to refund now
      const eng = opts.engine()
      if (!eng) return
      const p = eng.player
      // STEADY AIM: a still shooter aims true; MOVING while loosing halves the
      // effective mastery (wider spread) — a steady breath matters (design note
      // in fight-system.md). Threshold well above the friction-decay tail.
      const moving = p.speed > 0.5
      const effSkill = moving ? skill * 0.5 : skill
      // a braced crossbow aims tighter than a hand-drawn bow at the same mastery
      const spread = MAX_SPREAD_RAD * (1 - Math.min(100, effSkill) / 100) * (isBolt ? CROSSBOW_SPREAD_MULT : 1)
      const yaw = p.yaw + (Math.random() * 2 - 1) * spread
      const pitch = p.pitch + (Math.random() * 2 - 1) * spread
      const cosP = Math.cos(pitch)
      opts.spawnProjectile?.({
        kind: 'arrow',
        color: 0xc8a868,
        speed: isBolt ? 34 : 26,
        gravity: isBolt ? 4 : 9,
        dir: { x: -Math.sin(yaw) * cosP, y: Math.sin(pitch), z: -Math.cos(yaw) * cosP },
        payload: { type: 'arrow', weaponDamage, armorPierce: isBolt ? BOLT_ARMOR_PIERCE : 0 }
      })
      opts.playSound?.('clash-2', 0.025, 1.6)
    }
    const delay = isBolt ? 60 : BOW_MS * BOW_RELEASE
    pendingShotAmmo = ammoId // a draw is now in flight — interruptible until the loose
    looseTimer = window.setTimeout(loose, delay)
  }

  // ─── magic (P4) ────────────────────────────────────────────────────────
  const beginCharge = (): void => {
    const engine = opts.engine()
    const spell = selectedSpell.value
    if (mode.value !== 'magic' || !engine || engine.isPaused() || !spell || charging.value) return
    if (readiedAvailable() !== 'ok') return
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

  /**
   * Fire every effect of a CUSTOM spell (spellcraft):
   *  • each DAMAGE rune → one projectile carrying its per-effect pseudo-spell
   *    id (`<id>__fx<i>`) so the scene's existing impact path resolves the
   *    right element/damage/color (burn bonus is folded into the damage at
   *    composition time — no DoT system exists);
   *  • HEAL applies to the caster instantly (clamped to hpMax);
   *  • MANA applies instantly at ×0.8 of the composed amount (the "over 10 s"
   *    trickle discounted — no tick infra in this module);
   *  • LIGHT emits `spellcraft:lightorb` for the scene to visualize.
   */
  const castCustomEffects = (custom: CustomSpell, p: { x: number; z: number; yaw: number; pitch: number }): void => {
    const cosP = Math.cos(p.pitch)
    const baseDir = { x: -Math.sin(p.yaw) * cosP, y: Math.sin(p.pitch), z: -Math.cos(p.yaw) * cosP }
    const speed = projectileSpeed(custom.range)
    const damageCount = custom.effects.filter((e) => e.kind === 'damage').length
    let healedTotal = 0
    let manaTotal = 0
    custom.effects.forEach((eff, i) => {
      if (eff.kind === 'damage') {
        // fan a multi-bolt cast out slightly, like the volley spells do
        const spread = damageCount > 1 ? 0.16 : 0
        const ox = (Math.random() - 0.5) * spread
        const oy = (Math.random() - 0.5) * spread
        opts.spawnProjectile?.({
          kind: 'spell',
          color: eff.color,
          speed,
          gravity: 0,
          dir: { x: baseDir.x + ox, y: baseDir.y + oy, z: baseDir.z + ox },
          payload: { type: 'spell', spellId: effectSpellIdFor(custom.id, i) }
        })
      } else if (eff.kind === 'heal') {
        const healed = Math.min(playerStats.value.hpMax, playerStats.value.hp + eff.amount) - playerStats.value.hp
        if (healed > 0) setAttribute('hp', playerStats.value.hp + healed)
        healedTotal += healed
      } else if (eff.kind === 'mana') {
        const manaMax = effectiveStat('manaMax')
        const restored = Math.min(manaMax, playerStats.value.mana + Math.round(eff.amount * 0.8)) - playerStats.value.mana
        if (restored > 0) setAttribute('mana', playerStats.value.mana + restored)
        manaTotal += restored
      } else {
        gameEvents.emit('spellcraft:lightorb', { duration: eff.durationSec ?? 60, color: custom.color })
      }
    })
    if (healedTotal > 0) showHeal(healedTotal) // green +number floats up (was a toast)
    if (manaTotal > 0) gameEvents.emit('toast', { text: `+${manaTotal} Mana` })
    opts.playSound?.('clash-3', 0.03, damageCount > 0 ? 1.8 : 2.2)
  }

  /**
   * [Test spell] (spellcraft UI): ready a not-yet-saved custom spell for FREE
   * casting — no mana, no item, nothing consumed. Registers its dynamic
   * SpellDefs so the scene's projectile/vfx paths resolve it. Returns false
   * when the feature is off. `stopSpellTest` restores the previous selection.
   */
  let preTestSpellId: string | null = null
  let preTestSpellItem: string | null = null
  const startSpellTest = (spell: CustomSpell): boolean => {
    if (!spellcraftEnabled()) return false
    registerCustomSpellDefs(spell)
    if (!testSpell.value) { preTestSpellId = selectedSpellId.value; preTestSpellItem = selectedSpellItem.value }
    testSpell.value = spell
    selectedSpellId.value = spell.id
    selectedSpellItem.value = null // a test cast is free — no backing rune/scroll
    if (mode.value !== 'magic') setMode('magic')
    return true
  }
  const stopSpellTest = (): void => {
    if (!testSpell.value) return
    testSpell.value = null
    selectedSpellId.value = preTestSpellId
    selectedSpellItem.value = preTestSpellItem
    preTestSpellId = null
    preTestSpellItem = null
    if (!selectedSpellId.value && mode.value === 'magic') setMode('magic') // toggles off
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
    const isTestCast = spellcraftEnabled() && testSpell.value?.id === spell.id
    // scroll is consumed when it is the granting source (no rune owned) — the
    // reduced `castManaCost` above matches this same "is a scroll cast" rule.
    // A [Test spell] cast consumes nothing.
    if (!isTestCast && isScrollCast()) {
      removeItem(spell.scrollItem!, 1)
    }
    swingTick.value++
    const p = engine.player
    // ── CUSTOM spells (spellcraft): fire ALL composed effects ─────────────
    const custom = spellcraftEnabled()
      ? (isTestCast ? testSpell.value : customSpellById(spell.id))
      : null
    if (custom) {
      castCustomEffects(custom, p)
      return
    }
    // ── non-projectile kinds: heal self / conjure an ally ──────────────────
    if (spell.kind === 'heal') {
      const healed = Math.min(playerStats.value.hpMax, playerStats.value.hp + (spell.heal ?? 0)) - playerStats.value.hp
      setAttribute('hp', playerStats.value.hp + healed)
      showHeal(healed) // green +number floats up (was a toast)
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

  /** Incoming attack vs the player: block negates, the player's typed resist
   *  reduces it. `damageType` defaults to `'strike'` (a bladed weapon) —
   *  every pre-existing caller (town NPCs) never set it and is unaffected;
   *  monsters (DungeonScene) pass their own kind's `dmgType` explicitly. */
  const damagePlayer = (rawDamage: number, damageType: DamageType = 'strike'): void => {
    if (blocking.value) {
      opts.playSound?.('clash-4', 0.04, 1.3)
      return
    }
    // getting hit mid-draw INTERRUPTS the shot: the arrow is never loosed and the
    // nocked ammo is handed back (you flinched, you didn't fire). A bow is no
    // longer a safe thing to stand and plink with while under fire.
    if (looseTimer) {
      clearTimeout(looseTimer)
      looseTimer = 0
      if (pendingShotAmmo) { addItem(pendingShotAmmo, 1); pendingShotAmmo = null }
    }
    const dmg = Math.max(1, rawDamage - totalResist.value[damageType])
    setAttribute('hp', playerStats.value.hp - dmg)
    showPlayerHit(dmg) // red number floats up from the bottom-left (HP-bar) corner
    // the hero grunts on every hit ("Arghh") — a random one of the pain SVMs,
    // his own voice (non-positional), throttled so a flurry doesn't machine-gun it
    playSvm(randomSvm(['SVM_HIT_01', 'SVM_HIT_02', 'SVM_HIT_03']), { throttleMs: 450 })
    opts.onPlayerDamaged?.(dmg)
    opts.playSound?.('clash-1', 0.04, 0.6)
    if (playerStats.value.hp <= 0) opts.onPlayerDeath?.(isLethalType(damageType))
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
    } else if (/^Digit[0-9]$/.test(e.code)) {
      // spell hotbar: number keys 4,5,6,7,8,9,0 → slots 0..6 (G2 rune hotbar)
      const d = Number(e.code.slice(-1))
      const slot = d === 0 ? 6 : d - 4
      if (slot >= 0 && slot < SPELL_SLOT_COUNT) {
        const item = spellSlots.value[slot]
        // pressing the ALREADY-readied slot's key again SHEATHES the spell
        if (item && item === activeSpellItem.value && mode.value === 'magic') {
          setMode('magic') // toggles magic → none
          activeSpellId.value = null
          activeSpellItem.value = null
        } else {
          readySlot(slot)
        }
      }
    }
  }
  window.addEventListener('mousedown', onMouseDown)
  window.addEventListener('mouseup', onMouseUp)
  window.addEventListener('keydown', onKeyDown)
  // the inventory/hotbar readies a SPECIFIC rune/scroll item (rune vs scroll)
  registerSpellSelectHandler((itemId) => selectSpellItem(itemId))
  // SpellCraftPanel's [Test spell] → free-cast the draft for ~20 s
  let testTimer = 0
  const offSpellTest = gameEvents.on('spellcraft:test', ({ spell }) => {
    if (!startSpellTest(spell)) return
    if (testTimer) clearTimeout(testTimer)
    testTimer = window.setTimeout(stopSpellTest, 20000)
  })

  const dispose = (): void => {
    window.removeEventListener('mousedown', onMouseDown)
    window.removeEventListener('mouseup', onMouseUp)
    window.removeEventListener('keydown', onKeyDown)
    registerSpellSelectHandler(null)
    activeSpellId.value = null
    activeSpellItem.value = null
    cancelAnimationFrame(chargeRaf)
    if (looseTimer) clearTimeout(looseTimer)
    offSpellTest()
    if (testTimer) clearTimeout(testTimer)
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
    selectSpellItem,
    startSpellTest,
    stopSpellTest,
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
