import { ref } from 'vue'
import { getState, setState } from '@/use/useEpicState'
import { G2_STATS_KEY } from '@/keys'

/**
 * Player attributes — the TS port of Gothic's hero-side `C_NPC.attribute`
 * block plus the progression wallet (see `Gothic 2 game design.md`).
 *
 * Base values follow the G2 hero start: HP 40, Mana 10, STR/DEX 10,
 * level 0, 0 LP/XP. `skills` hold the weapon-mastery percentages (NotR
 * semantics: crit chance for melee, accuracy for ranged — implemented in
 * P3/P4) and talent levels. Everything persists as ONE `g2_stats` object
 * inside the `dreamion_state` blob.
 */

export type AttributeId =
  | 'hp' | 'hpMax'
  | 'mana' | 'manaMax'
  | 'strength' | 'dexterity'

export type SkillId =
  | 'oneHand' | 'twoHand' | 'bow' | 'crossbow' // mastery % (0-100)
  | 'sneak' | 'acrobatics' | 'pickpocket' | 'lockpicking' // talents (0/1 or tiers)
  // per-trophy harvest talents — each trophy type is its own skill (split out of
  // the old single `skinning`), taught one at a time with its own how-to dialog.
  | 'teethCutting' | 'clawCutting' | 'furCutting' | 'wingCutting' | 'hideSkinning' // hide/skin covers scales too
  | 'hornCutting' | 'hearthCutting' | 'poisonMilking' // horns / construct-hearths (+gems) / venom sacs
  | 'tanning' | 'hardening' // leather-working talents (skin → leather → hardened)
  | 'mining' | 'treeCutting' // gathering talents (Gorlan): each DOUBLES its per-swing yield
  | 'armorCraft' // armour crafting, tiered 1..3 (light / medium / heavy)
  | 'scrollwriting' // the base scroll-writing SKILL (Haynold teaches it); the craft
  // gate. Individual scroll recipes are ALSO learned per-recipe (recipe scrolls /
  // Haynold) — you need the skill AND the recipe. See scrollcraft.ts.
  | 'spellcraft' // Oblivion-style CUSTOM SPELL CREATION talent (feature-flagged,
  // see systems/spellcraft.ts). Gates composing custom spells at the altar AND
  // casting any `custom_*` spell (they bypass magic circles entirely).

export interface PlayerStatsData {
  hp: number
  hpMax: number
  mana: number
  manaMax: number
  strength: number
  dexterity: number
  level: number
  xp: number
  lp: number
  gold: number
  /** Highest learned magic circle (0 = none; trainers raise it in P5). */
  magicCircle: number
  skills: Record<SkillId, number>
}

const DEFAULT_STATS: PlayerStatsData = {
  hp: 40,
  hpMax: 40,
  mana: 10,
  manaMax: 10,
  strength: 10,
  dexterity: 10,
  level: 0,
  xp: 0,
  lp: 0,
  gold: 0,
  magicCircle: 0,
  skills: {
    // weapon masteries start at 10% (G2 baseline): 1H/2H = 10% crit chance
    // (a crit ignores the enemy's armour); Bow/Crossbow = 10% aim accuracy
    oneHand: 10,
    twoHand: 10,
    bow: 10,
    crossbow: 10,
    sneak: 0,
    acrobatics: 0,
    pickpocket: 0,
    lockpicking: 0,
    teethCutting: 0,
    clawCutting: 0,
    furCutting: 0,
    wingCutting: 0,
    hideSkinning: 0,
    hornCutting: 0,
    hearthCutting: 0,
    poisonMilking: 0,
    tanning: 0,
    hardening: 0,
    mining: 0,
    treeCutting: 0,
    armorCraft: 0,
    scrollwriting: 0,
    // merged over old saves by `load` below, exactly like scrollwriting was
    spellcraft: 0
  }
}

const load = (): PlayerStatsData => {
  const raw = getState<Partial<PlayerStatsData>>(G2_STATS_KEY, undefined)
  if (!raw || typeof raw !== 'object') return structuredClone(DEFAULT_STATS)
  // merge over defaults so stats added in later phases appear for old saves
  return {
    ...structuredClone(DEFAULT_STATS),
    ...raw,
    skills: { ...DEFAULT_STATS.skills, ...(raw.skills ?? {}) }
  }
}

export const playerStats = ref<PlayerStatsData>(load())

const persist = (): void => {
  setState(G2_STATS_KEY, playerStats.value)
}

export type MutableStat = AttributeId | 'level' | 'xp' | 'lp' | 'gold' | 'magicCircle'

export const setAttribute = (attr: MutableStat, value: number): void => {
  playerStats.value = { ...playerStats.value, [attr]: Math.round(value) }
  clampVitals()
  persist()
}

export const addAttribute = (attr: MutableStat, delta: number): void => {
  setAttribute(attr, (playerStats.value[attr] as number) + delta)
}

export const setSkill = (skill: SkillId, value: number): void => {
  playerStats.value = {
    ...playerStats.value,
    skills: { ...playerStats.value.skills, [skill]: Math.round(value) }
  }
  persist()
}

/** HP/mana never drop below 0. Upper bounds are enforced at the healing /
 *  restoration sites against the EFFECTIVE maxima (base + equip bonuses,
 *  see equipment.ts) — clamping to the base max here would silently undo
 *  a mana-amulet's raised ceiling. */
const clampVitals = (): void => {
  const s = playerStats.value
  const hp = Math.max(0, s.hp)
  const mana = Math.max(0, s.mana)
  if (hp !== s.hp || mana !== s.mana) {
    playerStats.value = { ...s, hp, mana }
  }
}

/** Reload from the (possibly cloud-hydrated) blob — mirror of
 *  `reloadEpicState` semantics for the g2 layer. */
export const reloadPlayerStats = (): void => {
  playerStats.value = load()
}

/** Test/debug helper. */
export const resetPlayerStats = (): void => {
  playerStats.value = structuredClone(DEFAULT_STATS)
  persist()
}
