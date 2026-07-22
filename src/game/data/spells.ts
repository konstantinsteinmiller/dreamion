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
 *
 * `element` is the DAMAGE typing and stays the original three-way union so
 * the existing elemental-protection tables need no rework — the lightning /
 * light / summoning spells deal (or are) plain 'magic'. `category` is the
 * TEACHING taxonomy instead: which rune-mage teaches the spell's craft.
 *
 * All four common trees are covered (fire / ice / lightning / summoning), plus
 * a small light/heal line; Beliar's necromancy/curse spells are left out. Every
 * spell has BOTH a rune (reusable) and a scroll (single-use) so it can be cast
 * either way and written at the scroll desk. Distinct on-screen appearance is
 * the scene's job (spellVfx.ts) — no two spells reuse the same visual.
 */

export type SpellElement = 'fire' | 'ice' | 'magic'

/** Teaching taxonomy — which school (rune trainer) a spell belongs to. */
export type SpellCategory = 'fire' | 'ice' | 'lightning' | 'summoning' | 'light'

/** What a cast DOES: a projectile, a self-heal, or an allied conjuration. */
export type SpellKind = 'bolt' | 'heal' | 'summon'

export interface SpellDef {
  id: string
  nameKey: string
  manaCost: number
  damage: number
  element: SpellElement
  /** Teaching school — the trainer/recipe taxonomy (never damage typing). */
  category: SpellCategory
  /** Required magic circle (player's `magicCircle` talent, P5 trainers). */
  circle: number
  /** Cast effect family (default 'bolt' — a fired projectile). */
  kind?: SpellKind
  /** kind 'heal': HP restored to the caster (clamped to hpMax). */
  heal?: number
  /** kind 'summon': the allied creature conjured ('wolf' | 'guardian' | 'golem' | 'icegolem'). */
  summonId?: string
  /** kind 'summon': seconds the ally persists before despawning. */
  summonDuration?: number
  /** Item ids that grant this spell. */
  runeItem?: string
  scrollItem?: string
  /** Projectile visual. */
  color: number
  speed: number
  /** When true, the bolt(s) lock onto and CHASE the nearest target. */
  homing?: boolean
  /** Number of projectiles emitted per cast (default 1). */
  bolts?: number
}

export const SPELLS: Readonly<Record<string, SpellDef>> = {
  // ── FIRE ────────────────────────────────────────────────────────────────
  fireBolt: {
    id: 'fireBolt',
    nameKey: 'fireBolt',
    manaCost: 5,
    damage: 25,
    element: 'fire',
    category: 'fire',
    circle: 1,
    runeItem: 'itru_runeFire',
    scrollItem: 'itsc_scrollFire',
    color: 0xff9a3c,
    speed: 22
  },
  fireball: {
    id: 'fireball',
    nameKey: 'fireball',
    manaCost: 15,
    damage: 75,
    element: 'fire',
    category: 'fire',
    circle: 3,
    runeItem: 'itru_runeFireball',
    scrollItem: 'itsc_scrollFireball',
    color: 0xe86a20,
    speed: 18
  },
  // Pyrokinesis — a short-range fire BURST fanning out ahead of the caster
  // (G2's channelled anti-undead flame, reworked as a forward nova of embers).
  pyrokinesis: {
    id: 'pyrokinesis',
    nameKey: 'pyrokinesis',
    manaCost: 18,
    damage: 40,
    element: 'fire',
    category: 'fire',
    circle: 3,
    runeItem: 'itru_runePyrokinesis',
    scrollItem: 'itsc_scrollPyrokinesis',
    color: 0xffb347,
    speed: 15,
    bolts: 8
  },
  // Feuerschnuppe / Fire Shower — the auto-aiming homing volley.
  fireStorm: {
    id: 'fireStorm',
    nameKey: 'fireStorm',
    manaCost: 30,
    damage: 20,
    element: 'fire',
    category: 'fire',
    circle: 4,
    runeItem: 'itru_runeFireStorm',
    scrollItem: 'itsc_scrollFireStorm',
    color: 0xffb03a,
    speed: 19,
    homing: true,
    bolts: 4
  },
  // FireRain — G2 cost 150 / dmg 500; scaled to a homing rain of falling flames.
  fireRain: {
    id: 'fireRain',
    nameKey: 'fireRain',
    manaCost: 40,
    damage: 22,
    element: 'fire',
    category: 'fire',
    circle: 5,
    runeItem: 'itru_runeFireRain',
    scrollItem: 'itsc_scrollFireRain',
    color: 0xff7a1e,
    speed: 24,
    homing: true,
    bolts: 7
  },
  // ── ICE ─────────────────────────────────────────────────────────────────
  iceBolt: {
    id: 'iceBolt',
    nameKey: 'iceBolt',
    manaCost: 10,
    damage: 50,
    element: 'ice',
    category: 'ice',
    circle: 2,
    runeItem: 'itru_runeIce',
    scrollItem: 'itsc_scrollIce',
    color: 0x6ac8ff,
    speed: 20
  },
  iceLance: {
    id: 'iceLance',
    nameKey: 'iceLance',
    manaCost: 18,
    damage: 80,
    element: 'ice',
    category: 'ice',
    circle: 3,
    runeItem: 'itru_runeIceLance',
    scrollItem: 'itsc_scrollIceLance',
    color: 0xd8f2ff, // icy blue-white
    speed: 26
  },
  // IceCube — SPL_Cost 40; a heavy, slow freezing block.
  iceCube: {
    id: 'iceCube',
    nameKey: 'iceCube',
    manaCost: 24,
    damage: 60,
    element: 'ice',
    category: 'ice',
    circle: 4,
    runeItem: 'itru_runeIceCube',
    scrollItem: 'itsc_scrollIceCube',
    color: 0xbfeaff,
    speed: 12
  },
  // IceWave — SPL_Cost 120; a sweeping frost fan of low shards.
  iceWave: {
    id: 'iceWave',
    nameKey: 'iceWave',
    manaCost: 30,
    damage: 40,
    element: 'ice',
    category: 'ice',
    circle: 5,
    runeItem: 'itru_runeIceWave',
    scrollItem: 'itsc_scrollIceWave',
    color: 0x88d8ff,
    speed: 18,
    bolts: 7
  },
  // ── LIGHTNING (damage typing 'magic' — no new protection column) ────────
  zap: {
    id: 'zap',
    nameKey: 'zap',
    manaCost: 8,
    damage: 35,
    element: 'magic',
    category: 'lightning',
    circle: 1,
    runeItem: 'itru_runeZap',
    scrollItem: 'itsc_scrollZap',
    color: 0xffe84a, // bright yellow
    speed: 30
  },
  thunderbolt: {
    id: 'thunderbolt',
    nameKey: 'thunderbolt',
    manaCost: 22,
    damage: 90,
    element: 'magic',
    category: 'lightning',
    circle: 4,
    runeItem: 'itru_runeThunderbolt',
    scrollItem: 'itsc_scrollThunderbolt',
    color: 0xe6d8ff, // white-violet
    speed: 28
  },
  // Thunderstorm — G2 cost 100 / dmg 250; scaled to a homing storm of strikes.
  thunderstorm: {
    id: 'thunderstorm',
    nameKey: 'thunderstorm',
    manaCost: 45,
    damage: 24,
    element: 'magic',
    category: 'lightning',
    circle: 5,
    runeItem: 'itru_runeThunderstorm',
    scrollItem: 'itsc_scrollThunderstorm',
    color: 0xd9e8ff,
    speed: 50,
    homing: true,
    bolts: 6
  },
  // ── LIGHT (restoration) ─────────────────────────────────────────────────
  healLight: {
    id: 'healLight',
    nameKey: 'healLight',
    manaCost: 10,
    damage: 0,
    element: 'magic',
    category: 'light',
    circle: 1,
    kind: 'heal',
    heal: 40,
    runeItem: 'itru_runeHealLight',
    scrollItem: 'itsc_scrollHealLight',
    color: 0xffe6a0,
    speed: 0
  },
  heal: {
    id: 'heal',
    nameKey: 'heal',
    manaCost: 25,
    damage: 0,
    element: 'magic',
    category: 'light',
    circle: 4,
    kind: 'heal',
    heal: 120,
    runeItem: 'itru_runeHeal',
    scrollItem: 'itsc_scrollHeal',
    color: 0xfff2c8,
    speed: 0
  },
  // ── SUMMONING (allied conjurations) ─────────────────────────────────────
  summonWolf: {
    id: 'summonWolf',
    nameKey: 'summonWolf',
    manaCost: 20,
    damage: 0,
    element: 'magic',
    category: 'summoning',
    circle: 2,
    kind: 'summon',
    summonId: 'wolf',
    summonDuration: 60,
    runeItem: 'itru_runeSummonWolf',
    scrollItem: 'itsc_scrollSummonWolf',
    color: 0x9ad0ff,
    speed: 0
  },
  summonGuardian: {
    id: 'summonGuardian',
    nameKey: 'summonGuardian',
    manaCost: 45,
    damage: 0,
    element: 'magic',
    category: 'summoning',
    circle: 4,
    kind: 'summon',
    summonId: 'guardian',
    summonDuration: 60,
    runeItem: 'itru_runeSummonGuardian',
    scrollItem: 'itsc_scrollSummonGuardian',
    color: 0xc59bff,
    speed: 0
  },
  summonGolem: {
    id: 'summonGolem',
    nameKey: 'summonGolem',
    manaCost: 70,
    damage: 0,
    element: 'magic',
    category: 'summoning',
    circle: 5,
    kind: 'summon',
    summonId: 'golem',
    summonDuration: 60,
    runeItem: 'itru_runeSummonGolem',
    scrollItem: 'itsc_scrollSummonGolem',
    color: 0xd8c090,
    speed: 0
  },
  summonIceGolem: {
    id: 'summonIceGolem',
    nameKey: 'summonIceGolem',
    manaCost: 80,
    damage: 0,
    element: 'magic',
    category: 'summoning',
    circle: 5,
    kind: 'summon',
    summonId: 'icegolem',
    summonDuration: 60,
    runeItem: 'itru_runeSummonIceGolem',
    scrollItem: 'itsc_scrollSummonIceGolem',
    color: 0x9fd8ff,
    speed: 0
  }
}

/** Map a rune/scroll ITEM id back to the spell it embodies, for COMPOSING its
 *  display name from the (already-translated) spell name + a "Rune"/"Scroll"
 *  suffix — instead of hand-authoring `<spell> Rune`/`<spell> Scroll` for every
 *  spell × every locale. The i18n `missing` handler (main.ts) uses this so a
 *  rune/scroll with no explicit `dream.items.<id>` key still resolves in every
 *  language. Built once from the static SPELLS (custom-spell items use the
 *  player-content path instead — see registerDynamicMessage). */
const SPELL_ITEM_NAME_PARTS = new Map<string, { spellKey: string; kind: 'rune' | 'scroll' }>()
for (const s of Object.values(SPELLS)) {
  if (s.runeItem) SPELL_ITEM_NAME_PARTS.set(s.runeItem, { spellKey: s.nameKey, kind: 'rune' })
  if (s.scrollItem) SPELL_ITEM_NAME_PARTS.set(s.scrollItem, { spellKey: s.nameKey, kind: 'scroll' })
}
export const spellItemNameParts = (itemId: string): { spellKey: string; kind: 'rune' | 'scroll' } | null =>
  SPELL_ITEM_NAME_PARTS.get(itemId) ?? null

/** Every spell id, grouped by teaching tree (fire → ice → lightning → light →
 *  summoning). Used by the gauntlet test loadout + the trade/craft ordering. */
export const SPELL_TREES: Readonly<Record<SpellCategory, string[]>> = {
  fire: ['fireBolt', 'fireball', 'pyrokinesis', 'fireStorm', 'fireRain'],
  ice: ['iceBolt', 'iceLance', 'iceCube', 'iceWave'],
  lightning: ['zap', 'thunderbolt', 'thunderstorm'],
  light: ['healLight', 'heal'],
  summoning: ['summonWolf', 'summonGuardian', 'summonGolem', 'summonIceGolem']
}

/** Flat list of every spell id, in tree order. */
export const ALL_SPELL_IDS: ReadonlyArray<string> = [
  ...SPELL_TREES.fire, ...SPELL_TREES.ice, ...SPELL_TREES.lightning, ...SPELL_TREES.light, ...SPELL_TREES.summoning
]

// ─── Dynamic spell registry (custom spellcraft — systems/spellcraft.ts) ─────
// Player-composed spells register synthesized SpellDefs here so EVERY existing
// lookup path (combat selection, scene projectile-impact damage, spellVfx)
// resolves them without knowing they are dynamic. Static SPELLS always win on
// id collision. No-op unless something registers (feature-flagged upstream).
const DYNAMIC_SPELLS = new Map<string, SpellDef>()

export const registerDynamicSpell = (def: SpellDef): void => {
  DYNAMIC_SPELLS.set(def.id, def)
}

export const unregisterDynamicSpell = (id: string): void => {
  DYNAMIC_SPELLS.delete(id)
}

/** Every registered dynamic (custom) spell def. */
export const dynamicSpells = (): SpellDef[] => [...DYNAMIC_SPELLS.values()]

export const spellDef = (id: string): SpellDef | undefined => SPELLS[id] ?? DYNAMIC_SPELLS.get(id)

/**
 * Mana cost of casting a spell FROM A SCROLL — a fraction of the rune cost,
 * because the sheet burns up on use (one cast per scroll is the balance).
 * `clamp(round(manaCost / 2), 5, 15)`.
 */
export const scrollManaCost = (spell: SpellDef): number =>
  Math.min(15, Math.max(5, Math.round(spell.manaCost / 2)))
