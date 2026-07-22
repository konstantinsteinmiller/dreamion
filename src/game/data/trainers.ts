import type { SkillId } from '../stats'
import type { TrainableAttribute } from '../systems/progression'
import { alchemyRecipeIds, ARMOR_RECIPE_OFFERS, SMITH_RECIPE_OFFERS } from './recipes'

/**
 * Teachers — the people who train the player for Learning Points.
 *
 * Gothic 2 never had a "trainer" interactable: you *talked* to a person, asked
 * "Can you teach me something?", they answered, and only then did the learning
 * menu open. So these tables are pure data (no Vue, no component import) and are
 * shared by three consumers:
 *
 *   • the `DIA_*` teaching topics, which emit `trainer:open` with the id below,
 *   • `WorldScene.vue` / `GauntletScene.vue`, which listen and show `TrainerPanel`,
 *   • `TrainerPanel.vue`, which renders the offers.
 *
 * The panel used to own these types and the scenes declared the tables inline —
 * which meant a DIA file could not name a trainer. Hence this module.
 */

export interface TrainerOffer {
  kind: 'attribute' | 'skill' | 'talent' | 'circle' | 'recipe'
  what?: TrainableAttribute | SkillId
  /** Trainer-side ceiling for `attribute`/`skill` offers (G2 teachers only teach
   *  up to their own mastery). */
  cap?: number
  /** Flat LP price for `talent`/`circle`/`recipe` offers. */
  cost?: number
  /** How often a talent can be learned — 1 = a simple on/off talent, >1 = tiers
   *  (e.g. `armorCraft` 1..3 = light → medium → heavy armour). */
  maxTier?: number
  maxCircle?: number
  /** For `recipe` offers — the `RecipeDef.id` taught (added to the cookbook), a
   *  once-only purchase gated by `knowsRecipe`. Its LP price is `cost`. */
  recipeId?: string
  /** Minimum magic circle before this offer can be bought — rune-mage teachers
   *  only hand out a spell's craft once the pupil can actually cast it. A
   *  locked offer renders greyed with "Circle N required" (TrainerPanel). */
  minCircle?: number
  /** Master's-secret offer — only shown once the player has COMMITTED to this
   *  trainer's apprenticeship (`isApprenticeOf(trainer.id)`). Used for the unique
   *  recipes a master teaches no one but their own apprentice. Absent = always
   *  available (the ordinary case). See `TrainerPanel.vue`. */
  apprenticeOnly?: boolean
}

export interface TrainerInfo {
  id: string
  name: string
  offers: TrainerOffer[]
}

/** LP price per alchemy recipe Vera teaches. The essence brews are FREE (her
 *  basic-knowledge talk) and thus absent here; extracts are the cheap entry,
 *  the big flasks and battle draughts sit mid-scale, and the four permanent
 *  stat elixirs top it — a lifelong +5 is worth a training session. */
const ALCHEMY_RECIPE_COST: Record<string, number> = {
  brewExtractHp: 1,
  brewExtractMana: 1,
  brewStrongHealing: 1,
  brewBigHealing: 2,
  brewBigMana: 2,
  brewAttack: 2,
  brewDefense: 2,
  brewElixirStr: 5,
  brewElixirDex: 5,
  brewElixirHp: 5,
  brewElixirMana: 5
}

/** The 8 per-trophy harvest talents — one skill per trophy type, each 1 LP and
 *  one-shot. Taught by BOTH the Armourer and Tropher (shared so they stay in
 *  sync). Each has its own how-to teach dialog (see trophyTeachShared.ts). */
const TROPHY_OFFERS: readonly TrainerOffer[] = [
  { kind: 'talent', what: 'teethCutting', cost: 1, maxTier: 1 },
  { kind: 'talent', what: 'clawCutting', cost: 1, maxTier: 1 },
  { kind: 'talent', what: 'furCutting', cost: 1, maxTier: 1 },
  { kind: 'talent', what: 'wingCutting', cost: 1, maxTier: 1 },
  { kind: 'talent', what: 'hideSkinning', cost: 1, maxTier: 1 },
  { kind: 'talent', what: 'hornCutting', cost: 1, maxTier: 1 },
  { kind: 'talent', what: 'hearthCutting', cost: 1, maxTier: 1 },
  { kind: 'talent', what: 'poisonMilking', cost: 1, maxTier: 1 }
]

/**
 * The town's teachers, keyed by the world spot's `trainer:` id (which is also
 * the `npcId` of their `DIA_*` file, so the teaching topic and the panel agree).
 */
export const TRAINERS: Record<string, TrainerInfo> = {
  // Tropher — the guild's trophy master: teaches every trophy-taking skill (also
  // taught by the Armourer) PLUS the two thief skills, lockpicking and pickpocket.
  tropher: {
    id: 'tropher',
    name: 'Tropher',
    offers: [
      ...TROPHY_OFFERS,
      { kind: 'talent', what: 'lockpicking', cost: 5, maxTier: 1 },
      { kind: 'talent', what: 'pickpocket', cost: 5, maxTier: 1 }
    ]
  },
  // The guild's teachers — each trains a cluster of related attributes/skills
  // for Learning Points (earned by levelling up on monster XP).
  theodor: {
    id: 'theodor',
    name: 'Theodor',
    offers: [
      { kind: 'attribute', what: 'strength', cap: 100 },
      { kind: 'skill', what: 'oneHand', cap: 60 },
      { kind: 'skill', what: 'twoHand', cap: 60 }
    ]
  },
  leoniras: {
    id: 'leoniras',
    name: 'Leoniras',
    offers: [
      { kind: 'attribute', what: 'dexterity', cap: 100 },
      { kind: 'skill', what: 'bow', cap: 60 },
      { kind: 'skill', what: 'crossbow', cap: 60 }
    ]
  },
  konstantin: {
    id: 'konstantin',
    name: 'Konstantin',
    offers: [
      { kind: 'attribute', what: 'manaMax', cap: 120 },
      { kind: 'circle', cost: 10, maxCircle: 6 }
    ]
  },
  // The Armoury's craftsman — the whole hide chain, from the beast to the plate:
  // skin it, cut the trophy, tan it, harden it, then assemble the armour.
  armorer: {
    id: 'armorer',
    name: 'Armourer',
    offers: [
      ...TROPHY_OFFERS, // the Armourer also teaches every trophy-taking skill
      { kind: 'talent', what: 'tanning', cost: 1, maxTier: 1 },
      { kind: 'talent', what: 'hardening', cost: 2, maxTier: 1 },
      // his nine armour PATTERNS (recipes → cookbook, crafted at a forge):
      // leather → adventurer → the hero masterworks. Seven at 1 LP, the
      // second-strongest at 2, the apex plate at 3; the hero pieces only for
      // his committed apprentice. Replaces the old tiered `armorCraft` talent.
      ...ARMOR_RECIPE_OFFERS.map((o) => ({ kind: 'recipe' as const, ...o }))
    ]
  },
  // Smith Gorlan — his thirteen weapon patterns (5 swords, 5 axes & mauls,
  // 3 lances; data/weaponsmith.ts). Each pattern is the ANVIL step of the
  // forge → anvil → quench → grindstone chain; buying it unlocks the whole
  // chain for that weapon (`learnedWith`). Per line the second-strongest
  // costs 2 LP and the strongest 3, both apprentice-only — the smith
  // apprentice's ladder to climb.
  smith: {
    id: 'smith',
    name: 'Smith Gorlan',
    // his weapon patterns PLUS two GATHERING talents (2 LP each): a miner's and a
    // woodsman's eye, each DOUBLING the per-swing yield of its action.
    offers: [
      ...SMITH_RECIPE_OFFERS.map((o) => ({ kind: 'recipe' as const, ...o })),
      { kind: 'talent' as const, what: 'mining', cost: 2, maxTier: 1 },
      { kind: 'talent' as const, what: 'treeCutting', cost: 2, maxTier: 1 }
    ]
  },
  // Alchemist Vera — she teaches her brews. Each recipe is a once-only `recipe`
  // offer added to the cookbook for LP; the price scales with potency (a plain
  // brew is cheap, a PERMANENT elixir is dear). `brewHealing` is the free
  // starter brew every alchemist knows, so it is not on this table.
  alchemist: {
    id: 'alchemist',
    name: 'Alchemist Vera',
    offers: [
      ...alchemyRecipeIds().map((recipeId) => ({
        kind: 'recipe' as const,
        recipeId,
        cost: ALCHEMY_RECIPE_COST[recipeId] ?? 5
      })),
      // ── the two MASTER elixirs Vera teaches only her committed apprentice
      //    (gated by `apprenticeOnly` → `isApprenticeOf('alchemist')`). Powerful
      //    lifelong perks, so they are dear in LP. See recipes/alchemy.ts.
      { kind: 'recipe' as const, recipeId: 'brewElixirArcaneWell', cost: 15, apprenticeOnly: true },
      { kind: 'recipe' as const, recipeId: 'brewElixirWarMastery', cost: 18, apprenticeOnly: true }
    ]
  },
  // Haynold — the mage-tower scribe. He teaches the base `scrollwriting` SKILL
  // (the "you are a scribe now" gate) for 3 LP. Learning it fires the immersive
  // DIA_HAYNOLD_SCROLLWRITING_LEARN dialogue, which hands over the first recipe
  // scroll and opens the "My first magic scrolls" quest. Individual recipes are
  // then learnt per-recipe by reading recipe scrolls (found / bought from him).
  haynold: {
    id: 'haynold',
    name: 'Haynold',
    offers: [
      { kind: 'talent', what: 'scrollwriting', cost: 3, maxTier: 1 }
    ]
  },
  // ── the five rune mages — each teaches the runecraft recipes of one school
  //    (recipe ids live in data/recipes/runecraft.ts). Every offer is gated by
  //    the spell's own magic circle: no learning a craft you cannot cast.
  //
  //    Every tower teacher ALSO trains manaMax (cap 120, matching Konstantin's
  //    own ceiling at the guild) — the whole circle draws on the same well, so
  //    any of them can deepen it. Haynold is the one exception: he is the
  //    tower's SCRIBE, not a rune mage, and teaches scrollwriting only.
  serpentis: {
    id: 'serpentis',
    name: 'Serpentis',
    offers: [
      { kind: 'recipe', recipeId: 'runecraftFireBolt', cost: 3, minCircle: 1 },
      { kind: 'recipe', recipeId: 'runecraftFireball', cost: 6, minCircle: 3 },
      { kind: 'recipe', recipeId: 'runecraftFireStorm', cost: 8, minCircle: 4 },
      { kind: 'attribute', what: 'manaMax', cap: 120 }
    ]
  },
  vylan: {
    id: 'vylan',
    name: 'Vylan',
    offers: [
      { kind: 'recipe', recipeId: 'runecraftIceBolt', cost: 4, minCircle: 2 },
      { kind: 'recipe', recipeId: 'runecraftIceLance', cost: 6, minCircle: 3 },
      { kind: 'attribute', what: 'manaMax', cap: 120 }
    ]
  },
  zyron: {
    id: 'zyron',
    name: 'Zyron',
    offers: [
      { kind: 'recipe', recipeId: 'runecraftZap', cost: 3, minCircle: 1 },
      { kind: 'recipe', recipeId: 'runecraftThunderbolt', cost: 7, minCircle: 4 },
      { kind: 'attribute', what: 'manaMax', cap: 120 }
    ]
  },
  aetheris: {
    id: 'aetheris',
    name: 'Aetheris',
    offers: [
      { kind: 'recipe', recipeId: 'runecraftSummonWolf', cost: 5, minCircle: 2 },
      { kind: 'recipe', recipeId: 'runecraftSummonIceGolem', cost: 8, minCircle: 5 },
      { kind: 'attribute', what: 'manaMax', cap: 120 }
    ]
  },
  fontradis: {
    id: 'fontradis',
    name: 'Fontradis',
    offers: [
      { kind: 'recipe', recipeId: 'runecraftHealLight', cost: 3, minCircle: 1 },
      { kind: 'recipe', recipeId: 'runecraftHeal', cost: 6, minCircle: 4 },
      { kind: 'attribute', what: 'manaMax', cap: 120 }
    ]
  },
  // Rykar — the tower's SPELL-SHAPER (top deck): teaches the one experimental
  // `spellcraft` talent, the gate on composing custom spells at his crystal
  // ball. His DIA teaching topics only appear when the feature flag is on
  // (VITE_OBLIVION_SPELL_CREATION — see systems/spellcraft.ts), so this offer
  // is unreachable while the experiment is off.
  rykar: {
    id: 'rykar',
    name: 'Rykar',
    offers: [
      { kind: 'talent', what: 'spellcraft', cost: 5, maxTier: 1 },
      { kind: 'attribute', what: 'manaMax', cap: 120 }
    ]
  },
  // Jeweler Isolde — the goldsmith. Keyed by the MasterId `jeweler` (NOT her
  // world-spot npcId `fine-trader`) so the panel's `isApprenticeOf(trainer.id)`
  // gate resolves; DIA_ISOLDE emits `trainer:open { id: 'jeweler' }` to match.
  // She teaches NOTHING to a passer-by — both her offers are `apprenticeOnly`,
  // the two masterwork recipes she reveals to no one but her committed
  // apprentice. Endgame recipes, priced dear in LP. See recipes/jewelry.ts.
  jeweler: {
    id: 'jeweler',
    name: 'Isolde',
    offers: [
      { kind: 'recipe', recipeId: 'craftRingSovereign', cost: 20, apprenticeOnly: true },
      { kind: 'recipe', recipeId: 'craftAmuletAbyssal', cost: 25, apprenticeOnly: true }
    ]
  }
}

/** The gauntlet dev scene's two sandbox trainers (kept out of `TRAINERS` — they
 *  are test fixtures, not townsfolk). */
export const GAUNTLET_TRAINERS: Record<string, TrainerInfo> = {
  brutus: {
    id: 'brutus',
    name: 'Brutus (Weapon Master)',
    offers: [
      { kind: 'attribute', what: 'strength', cap: 90 },
      { kind: 'skill', what: 'oneHand', cap: 60 },
      { kind: 'skill', what: 'twoHand', cap: 60 },
      { kind: 'talent', what: 'acrobatics', cost: 5, maxTier: 1 }
    ]
  },
  sylvia: {
    id: 'sylvia',
    name: 'Sylvia (Arcanist)',
    offers: [
      { kind: 'attribute', what: 'dexterity', cap: 90 },
      { kind: 'attribute', what: 'manaMax', cap: 90 },
      { kind: 'skill', what: 'bow', cap: 60 },
      { kind: 'circle', cost: 10, maxCircle: 3 },
      { kind: 'talent', what: 'sneak', cost: 5, maxTier: 1 },
      { kind: 'talent', what: 'lockpicking', cost: 5, maxTier: 1 }
    ]
  }
}

/** Look a teacher up by id across both registries (the scenes each only ever
 *  reference their own, but the DIA layer does not care which scene it is in). */
export const trainerById = (id: string): TrainerInfo | null =>
  TRAINERS[id] ?? GAUNTLET_TRAINERS[id] ?? null
