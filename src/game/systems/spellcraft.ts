import { ref } from 'vue'
import { getState, setState } from '@/use/useEpicState'
import { registerDynamicMessage, unregisterDynamicMessage } from '@/i18n'
import {
  registerDynamicSpell,
  unregisterDynamicSpell,
  type SpellDef,
  type SpellCategory,
  type SpellElement
} from '../data/spells'
import { registerDynamicItem, unregisterDynamicItem } from '../data/items'
import { registerDynamicRecipe, unregisterDynamicRecipe } from '../data/recipes'
import { addItem, removeItem, countOf, reloadInventory } from './inventory'
import { learnRecipe } from './cookbook'
import { effectiveStat } from './equipment'

/**
 * OBLIVION-STYLE SPELL CREATION (feature-flagged experiment).
 *
 * The player composes a CUSTOM SPELL out of 1..3 EFFECT RUNES (duplicates
 * stack), a range slider and a duration slider. The spell's POWER TIER comes
 * from the caster's CURRENT max mana at composition time — a bigger mana pool
 * forges stronger spells. A composed spell is saved either as a permanent
 * RUNE or a one-use SCROLL; saving as a rune also unlocks a scroll-writing
 * recipe for it at the scroll desk.
 *
 * Everything here is data + persistence + dynamic-registry glue: the actual
 * casting lives in usePlayerCombat (custom cast path) and the UI/visuals are
 * built on top (SpellCraftPanel / scene light orb via `spellcraft:lightorb`).
 *
 * Custom spells IGNORE magic circles — they are gated by the `spellcraft`
 * talent (skills.spellcraft >= 1) instead, for both composing and casting.
 *
 * ALL hooks no-op while the `VITE_OBLIVION_SPELL_CREATION` flag is off.
 */

// ─── feature flag ───────────────────────────────────────────────────────────

let forcedEnabled: boolean | null = null

/** Test hook — force the flag on/off (null = read the env). */
export const __forceSpellcraftEnabled = (v: boolean | null): void => {
  forcedEnabled = v
}

export const spellcraftEnabled = (): boolean =>
  forcedEnabled ?? import.meta.env.VITE_OBLIVION_SPELL_CREATION === 'true'

// ─── effect-rune catalog ────────────────────────────────────────────────────

export type EffectKind = 'damage' | 'heal' | 'mana' | 'light'

export interface EffectRune {
  id: string
  kind: EffectKind
  /** Damage typing (damage runes only) — matches the elemental-armor tables. */
  element?: SpellElement
  /** Base amount: damage per bolt / HP healed / mana restored / seconds lit. */
  base: number
  color: number
  tooltipKey: string
}

const rune = (id: string, kind: EffectKind, base: number, color: number, element?: SpellElement): EffectRune => ({
  id, kind, base, color, ...(element ? { element } : {}), tooltipKey: `dream.spellcraft.tip.${id}`
})

export const EFFECT_RUNES: Readonly<Record<string, EffectRune>> = {
  effectFire: rune('effectFire', 'damage', 22, 0xff8a2c, 'fire'),
  effectIce: rune('effectIce', 'damage', 20, 0x6ac8ff, 'ice'),
  effectLightning: rune('effectLightning', 'damage', 24, 0xf6f06a, 'magic'),
  effectHeal: rune('effectHeal', 'heal', 30, 0x8aff9a),
  effectMana: rune('effectMana', 'mana', 15, 0x9a8aff),
  effectLight: rune('effectLight', 'light', 60, 0xfff2c8)
}

export const effectRuneById = (id: string): EffectRune | undefined => EFFECT_RUNES[id]

/** Mana-cost weight per rune kind (summed, then tier/slider-scaled). */
const RUNE_MANA_COST: Record<EffectKind, number> = { damage: 7, heal: 8, mana: 6, light: 4 }

// ─── power tiers ────────────────────────────────────────────────────────────

export type TierId = 'weak' | 'normal' | 'strong' | 'exceptional' | 'godlike'

/** Tier ladder: a spell composed with `manaMax <= max` (first row that fits)
 *  gets that row's multiplier. ≤30 weak ×0.6 · 31–60 normal ×1.0 · 61–100
 *  strong ×1.4 · 101–150 exceptional ×1.9 · ≥151 godlike ×2.5. */
export const TIER_TABLE: ReadonlyArray<{ id: TierId; max: number; mult: number }> = [
  { id: 'weak', max: 30, mult: 0.6 },
  { id: 'normal', max: 60, mult: 1.0 },
  { id: 'strong', max: 100, mult: 1.4 },
  { id: 'exceptional', max: 150, mult: 1.9 },
  { id: 'godlike', max: Infinity, mult: 2.5 }
]

/** The tier the player's CURRENT (effective) max mana composes at. */
export const powerTier = (): { id: TierId; mult: number } => {
  const manaMax = effectiveStat('manaMax')
  const row = TIER_TABLE.find((t) => manaMax <= t.max) ?? TIER_TABLE[TIER_TABLE.length - 1]!
  return { id: row.id, mult: row.mult }
}

// ─── the composed spell ─────────────────────────────────────────────────────

export interface CustomSpellEffect {
  runeId: string
  kind: EffectKind
  element?: SpellElement
  color: number
  /** damage per bolt / HP healed / mana restored (over 10 s). */
  amount: number
  /** light orb only: how long the orb follows the caster, seconds. */
  durationSec?: number
}

export interface CustomSpell {
  id: string
  name: string
  /** The EFFECT_RUNES ids it was composed from (1..3, duplicates = stacking). */
  runes: string[]
  /** Slider values 0..1 as composed. */
  range: number
  duration: number
  tier: TierId
  manaCost: number
  effects: CustomSpellEffect[]
  /** Blend (channel average) of the rune colors. */
  color: number
  createdAt: number
}

/** Persisted record — the spell plus which physical forms it was saved as. */
export interface StoredCustomSpell extends CustomSpell {
  savedAs: Array<'rune' | 'scroll'>
}

export const MAX_RUNES = 3

export const runeItemIdFor = (spellId: string): string => `itru_rune_${spellId}`
export const scrollItemIdFor = (spellId: string): string => `itsc_scroll_${spellId}`
export const writeRecipeIdFor = (spellId: string): string => `writeScroll_${spellId}`
/** Per-damage-effect projectile pseudo-spell id (scene impact resolution). */
export const effectSpellIdFor = (spellId: string, index: number): string => `${spellId}__fx${index}`

/** RANGE slider → projectile speed (the scene derives lifetime from speed). */
export const projectileSpeed = (range: number): number => Math.round(14 + clamp01(range) * 16)

const clamp01 = (v: number): number => Math.min(1, Math.max(0, v))

const slug = (name: string): string => {
  const s = name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '')
  return s || 'spell'
}

const blendColors = (colors: number[]): number => {
  if (colors.length === 0) return 0xffffff
  let r = 0, g = 0, b = 0
  for (const c of colors) {
    r += (c >> 16) & 0xff
    g += (c >> 8) & 0xff
    b += c & 0xff
  }
  const n = colors.length
  return (Math.round(r / n) << 16) | (Math.round(g / n) << 8) | Math.round(b / n)
}

export interface ComposeOpts {
  name: string
  /** 1..3 EFFECT_RUNES ids; duplicates allowed (stacking). */
  runes: string[]
  /** 0..1 — projectile speed/lifetime. */
  range: number
  /** 0..1 — scales over-time effects; > 0.5 adds burn bonus to damage. */
  duration: number
}

/**
 * Compose a custom spell — pure and deterministic given `playerStats` (the
 * tier multiplier) and the already-saved spell list (the unique-id counter).
 *
 * Formulas (mult = tier multiplier, d = duration slider, r = range slider):
 *   damage  = round(base × mult × (d > 0.5 ? 1 + d × 0.5 : 1))   (burn folded in)
 *   heal    = round(base × mult)
 *   mana    = round(base × mult × (1 + d))                        (over 10 s)
 *   light   = round(base × mult × (0.5 + d)) seconds
 *   cost    = ceil(Σ kind-costs × mult × (0.8 + 0.4 r + 0.4 d))
 */
export const composeSpell = (opts: ComposeOpts): CustomSpell => {
  const runes = opts.runes ?? []
  if (runes.length < 1 || runes.length > MAX_RUNES) {
    throw new Error(`composeSpell: 1..${MAX_RUNES} runes required, got ${runes.length}`)
  }
  const defs = runes.map((id) => {
    const def = effectRuneById(id)
    if (!def) throw new Error(`composeSpell: unknown effect rune "${id}"`)
    return def
  })
  const range = clamp01(opts.range)
  const duration = clamp01(opts.duration)
  const tier = powerTier()
  const burn = duration > 0.5 ? 1 + duration * 0.5 : 1

  const effects: CustomSpellEffect[] = defs.map((d) => {
    const eff: CustomSpellEffect = { runeId: d.id, kind: d.kind, color: d.color, amount: 0 }
    if (d.element) eff.element = d.element
    if (d.kind === 'damage') eff.amount = Math.round(d.base * tier.mult * burn)
    else if (d.kind === 'heal') eff.amount = Math.round(d.base * tier.mult)
    else if (d.kind === 'mana') eff.amount = Math.round(d.base * tier.mult * (1 + duration))
    else {
      // light — base is a duration in seconds, not a amount
      eff.durationSec = Math.round(d.base * tier.mult * (0.5 + duration))
    }
    return eff
  })

  const baseCost = defs.reduce((sum, d) => sum + RUNE_MANA_COST[d.kind], 0)
  const manaCost = Math.ceil(baseCost * tier.mult * (0.8 + 0.4 * range + 0.4 * duration))

  const name = (opts.name ?? '').trim() || 'Spell'
  const base = slug(name)
  let n = 1
  while (customSpells.value.some((s) => s.id === `custom_${base}_${n}`)) n++

  return {
    id: `custom_${base}_${n}`,
    name,
    runes: [...runes],
    range,
    duration,
    tier: tier.id,
    manaCost,
    effects,
    color: blendColors(defs.map((d) => d.color)),
    createdAt: Date.now()
  }
}

// ─── dynamic-registry glue ──────────────────────────────────────────────────

const REAGENT_BY_ELEMENT: Record<SpellElement, string> = {
  // no dedicated frost/storm herbs exist — the arcane plant line stands in,
  // graded by potency (fire herb / mana nettle / mana root all ship today)
  fire: 'itfo_manaHerb',
  ice: 'itfo_manaNettle',
  magic: 'itfo_manaRoot'
}

const dominantElement = (spell: CustomSpell): SpellElement | null => {
  const counts = new Map<SpellElement, number>()
  for (const e of spell.effects) {
    if (e.kind === 'damage' && e.element) counts.set(e.element, (counts.get(e.element) ?? 0) + 1)
  }
  let best: SpellElement | null = null
  let bestN = 0
  for (const [el, n] of counts) {
    if (n > bestN) { best = el; bestN = n }
  }
  return best
}

const categoryFor = (spell: CustomSpell): SpellCategory => {
  const el = dominantElement(spell)
  if (el === 'fire') return 'fire'
  if (el === 'ice') return 'ice'
  if (el === 'magic') return 'lightning'
  return 'light'
}

/**
 * Register the dynamic SpellDefs a custom spell needs to flow through every
 * EXISTING lookup path (selection, scene projectile-impact damage, spellVfx):
 * one AGGREGATE def under the spell's own id, plus one per-damage-effect
 * pseudo-def (`<id>__fx<i>`) so each bolt of a multi-rune spell carries its
 * own element/damage/color. Idempotent — also used by the [Test spell] path
 * for not-yet-saved spells.
 */
export const registerCustomSpellDefs = (spell: CustomSpell): void => {
  const speed = projectileSpeed(spell.range)
  const firstDamage = spell.effects.find((e) => e.kind === 'damage')
  const aggregate: SpellDef = {
    id: spell.id,
    nameKey: spell.id,
    manaCost: spell.manaCost,
    damage: firstDamage?.amount ?? 0,
    element: firstDamage?.element ?? 'magic',
    category: categoryFor(spell),
    circle: 0, // custom spells ignore magic circles (spellcraft talent gates them)
    kind: firstDamage ? 'bolt' : 'heal',
    runeItem: runeItemIdFor(spell.id),
    scrollItem: scrollItemIdFor(spell.id),
    color: spell.color,
    speed
  }
  registerDynamicSpell(aggregate)
  spell.effects.forEach((eff, i) => {
    if (eff.kind !== 'damage') return
    registerDynamicSpell({
      id: effectSpellIdFor(spell.id, i),
      nameKey: spell.id,
      manaCost: 0,
      damage: eff.amount,
      element: eff.element ?? 'magic',
      category: aggregate.category,
      circle: 0,
      runeItem: aggregate.runeItem,
      scrollItem: aggregate.scrollItem,
      color: eff.color,
      speed
    })
  })
}

const unregisterCustomSpellDefs = (spell: CustomSpell): void => {
  unregisterDynamicSpell(spell.id)
  spell.effects.forEach((_, i) => unregisterDynamicSpell(effectSpellIdFor(spell.id, i)))
}

/** Item value scales with the tier — cosmetic (trading), not balance-critical. */
const TIER_VALUE: Record<TierId, number> = { weak: 150, normal: 300, strong: 500, exceptional: 800, godlike: 1200 }

const registerStored = (s: StoredCustomSpell): void => {
  registerCustomSpellDefs(s)
  // both physical forms always RESOLVE (icons, stray items); ownership decides
  // castability. Icons reuse the blank rune stone / blank vellum sheet — the
  // name (via the dynamic i18n message below) identifies the spell.
  registerDynamicItem({
    id: runeItemIdFor(s.id), nameKey: s.id, category: 'rune', value: TIER_VALUE[s.tier], icon: 'rune-blank'
  })
  registerDynamicItem({
    id: scrollItemIdFor(s.id), nameKey: s.id, category: 'rune', value: Math.round(TIER_VALUE[s.tier] / 4), icon: 'scroll-blank', stackable: true
  })
  registerDynamicMessage(`dream.items.${s.id}`, s.name)
  if (s.savedAs.includes('rune')) {
    const recipeId = writeRecipeIdFor(s.id)
    const reagent = REAGENT_BY_ELEMENT[dominantElement(s) ?? 'magic']
    registerDynamicRecipe({
      id: recipeId,
      nameKey: s.id,
      station: 'scrollDesk',
      inputs: [{ id: 'itmi_scrollBlank', count: 1 }, { id: reagent, count: 2 }],
      output: { id: scrollItemIdFor(s.id), count: 1 },
      talent: { id: 'spellcraft', min: 1 },
      learned: true
    })
    // `learned: true` semantics for custom recipes: the creator ALWAYS knows
    // their own recipe — persist it into the cookbook (idempotent).
    learnRecipe(recipeId)
  }
}

const unregisterStored = (s: StoredCustomSpell): void => {
  unregisterCustomSpellDefs(s)
  unregisterDynamicItem(runeItemIdFor(s.id))
  unregisterDynamicItem(scrollItemIdFor(s.id))
  unregisterDynamicMessage(`dream.items.${s.id}`)
  unregisterDynamicRecipe(writeRecipeIdFor(s.id))
}

// ─── persistence ────────────────────────────────────────────────────────────

/** Field inside the `dreamion_state` blob (same machinery as `g2_stats` etc). */
export const G2_CUSTOM_SPELLS_KEY = 'g2_custom_spells'

const sanitize = (raw: unknown): StoredCustomSpell[] => {
  if (!Array.isArray(raw)) return []
  return raw.filter((s): s is StoredCustomSpell =>
    !!s && typeof s === 'object'
    && typeof (s as StoredCustomSpell).id === 'string'
    && typeof (s as StoredCustomSpell).name === 'string'
    && Array.isArray((s as StoredCustomSpell).runes)
    && Array.isArray((s as StoredCustomSpell).effects)
    && Array.isArray((s as StoredCustomSpell).savedAs)
  )
}

const load = (): StoredCustomSpell[] => sanitize(getState<unknown>(G2_CUSTOM_SPELLS_KEY, []))

/** Every saved custom spell (reactive; persisted). */
export const customSpells = ref<StoredCustomSpell[]>([])

const persist = (): void => {
  setState(G2_CUSTOM_SPELLS_KEY, customSpells.value)
}

export const customSpellById = (id: string): StoredCustomSpell | undefined =>
  customSpells.value.find((s) => s.id === id)

/**
 * Save a composed spell as a permanent RUNE or a one-use SCROLL. Grants the
 * matching item (`rune_<id>` / `scroll_<id>` ×1) and registers every dynamic
 * def; saving as a rune also injects (and auto-learns) the scroll-writing
 * recipe. Saving an already-saved spell in the OTHER form merges. Returns the
 * granted item id, or null when the feature flag is off.
 */
export const saveCustomSpell = (spell: CustomSpell, as: 'scroll' | 'rune'): string | null => {
  if (!spellcraftEnabled()) return null
  const existing = customSpellById(spell.id)
  let stored: StoredCustomSpell
  if (existing) {
    stored = { ...existing, savedAs: existing.savedAs.includes(as) ? existing.savedAs : [...existing.savedAs, as] }
    customSpells.value = customSpells.value.map((s) => (s.id === stored.id ? stored : s))
  } else {
    stored = { ...spell, savedAs: [as] }
    customSpells.value = [...customSpells.value, stored]
  }
  persist()
  registerStored(stored)
  const itemId = as === 'rune' ? runeItemIdFor(stored.id) : scrollItemIdFor(stored.id)
  addItem(itemId, 1)
  return itemId
}

/** Delete a custom spell: unregisters everything and removes its items. */
export const deleteCustomSpell = (id: string): boolean => {
  const stored = customSpellById(id)
  if (!stored) return false
  unregisterStored(stored)
  const runeId = runeItemIdFor(id)
  const scrollId = scrollItemIdFor(id)
  const runes = countOf(runeId)
  const scrolls = countOf(scrollId)
  if (runes > 0) removeItem(runeId, runes)
  if (scrolls > 0) removeItem(scrollId, scrolls)
  customSpells.value = customSpells.value.filter((s) => s.id !== id)
  persist()
  return true
}

/** Re-read from the (possibly cloud-hydrated / quick-loaded) blob and
 *  re-register every dynamic item/spell/recipe. */
export const reloadCustomSpells = (): void => {
  for (const s of customSpells.value) unregisterStored(s)
  customSpells.value = []
  if (!spellcraftEnabled()) return
  customSpells.value = load()
  for (const s of customSpells.value) registerStored(s)
  // the inventory module loads BEFORE we register the dynamic items and drops
  // unknown ids from its in-memory list — re-read now that they resolve
  reloadInventory()
}

/** Test/debug helper. */
export const __resetCustomSpells = (): void => {
  for (const s of customSpells.value) unregisterStored(s)
  customSpells.value = []
  persist()
}

// module init: re-register everything from the persisted list so a saved
// game's custom runes/scrolls/recipes survive a page reload
reloadCustomSpells()
