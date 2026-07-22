import type { RecipeDef } from './types'

/**
 * Leather domain — the tanning-rack chain (raw skins → leather → hardened
 * leather) and the ARMOUR PATTERNS that consume it. Every armour is a
 * `learned: true` recipe taught by Armourer Dorn for LP (the Vera/Isolde
 * model: hidden from the CraftPanel until bought — `TRAINERS.armorer` sells
 * them via `learnRecipeForLp` → cookbook). Assembly happens at a FORGE (the
 * riveting and steel framing need the fire; Dorn keeps one outside his door),
 * in three lines of three: leather → adventurer → the hero masterworks, the
 * hero pieces demanding trophies off the beasts that earn them the name.
 * See armorer-job.md.
 */
export const LEATHER_RECIPES: RecipeDef[] = [
  // ── leather-working: raw skins → leather → hardened leather at the rack ──
  {
    id: 'tanSkin',
    nameKey: 'tanSkin',
    station: 'tanningRack',
    inputs: [{ id: 'itmi_skin', count: 3 }],
    output: { id: 'itmi_leather', count: 1 },
    talent: { id: 'tanning', min: 1 }
  },
  {
    id: 'hardenLeather',
    nameKey: 'hardenLeather',
    station: 'tanningRack',
    inputs: [{ id: 'itmi_leather', count: 2 }],
    output: { id: 'itmi_hardenedLeather', count: 1 },
    talent: { id: 'hardening', min: 1 }
  },
  // ── the LEATHER line — Dorn's first three patterns (1 LP each) ──
  {
    id: 'craftArmorLight',
    nameKey: 'craftArmorLight',
    station: 'forge',
    inputs: [{ id: 'itmi_leather', count: 4 }],
    output: { id: 'itar_armorLeatherLight', count: 1 },
    learned: true
  },
  {
    id: 'craftArmorMedium',
    nameKey: 'craftArmorMedium',
    station: 'forge',
    inputs: [{ id: 'itmi_leather', count: 6 }, { id: 'itmi_ironOre', count: 10 }],
    output: { id: 'itar_armorLeatherMedium', count: 1 },
    learned: true
  },
  {
    id: 'craftArmorHeavy',
    nameKey: 'craftArmorHeavy',
    station: 'forge',
    inputs: [{ id: 'itmi_hardenedLeather', count: 6 }, { id: 'itmi_ironOre', count: 30 }],
    output: { id: 'itar_armorLeatherHeavy', count: 1 },
    learned: true
  },
  // ── the ADVENTURER line — hardened leather on a steel frame (1 LP each).
  //    Steel comes off the smithing chain (smeltIron → heatSteel), furs and
  //    claws off the trophy table — the armourer's trade feeding on itself.
  {
    id: 'craftArmorAdventLight',
    nameKey: 'craftArmorAdventLight',
    station: 'forge',
    inputs: [
      { id: 'itmi_leather', count: 8 }, { id: 'itmi_hardenedLeather', count: 2 },
      { id: 'itmi_rawSteel', count: 1 }, { id: 'ittr_fur', count: 2 }
    ],
    output: { id: 'itar_armorAdventLight', count: 1 },
    learned: true
  },
  {
    id: 'craftArmorAdvent',
    nameKey: 'craftArmorAdvent',
    station: 'forge',
    inputs: [
      { id: 'itmi_hardenedLeather', count: 6 }, { id: 'itmi_rawSteel', count: 2 },
      { id: 'itmi_ironOre', count: 20 }, { id: 'ittr_fur', count: 4 }
    ],
    output: { id: 'itar_armorAdvent', count: 1 },
    learned: true
  },
  {
    id: 'craftArmorAdventPro',
    nameKey: 'craftArmorAdventPro',
    station: 'forge',
    inputs: [
      { id: 'itmi_hardenedLeather', count: 10 }, { id: 'itmi_rawSteel', count: 4 },
      { id: 'itmi_heatedSteel', count: 1 }, { id: 'ittr_claw', count: 2 }
    ],
    output: { id: 'itar_armorAdventPro', count: 1 },
    learned: true
  },
  // ── the HERO masterworks — apprentice-only teaching; one tier, three
  //    callings (mage / archer / knight). Each wants trophies only the deep
  //    floors give up — wings, claws, and boss scales (Hydra / Dragon).
  {
    id: 'craftArmorHeroRobe',
    nameKey: 'craftArmorHeroRobe',
    station: 'forge',
    inputs: [
      { id: 'itmi_leather', count: 6 }, { id: 'ittr_wing', count: 6 },
      { id: 'itmi_gem', count: 4 }, { id: 'itmi_goldOre', count: 20 }
    ],
    output: { id: 'itar_armorHeroRobe', count: 1 },
    learned: true
  },
  {
    id: 'craftArmorHeroLeather',
    nameKey: 'craftArmorHeroLeather',
    station: 'forge',
    inputs: [
      { id: 'itmi_hardenedLeather', count: 14 }, { id: 'ittr_fur', count: 8 },
      { id: 'ittr_claw', count: 4 }, { id: 'itmi_heatedSteel', count: 2 }
    ],
    output: { id: 'itar_armorHeroLeather', count: 1 },
    learned: true
  },
  {
    id: 'craftArmorHeroKnight',
    nameKey: 'craftArmorHeroKnight',
    station: 'forge',
    inputs: [
      { id: 'itmi_heatedSteel', count: 8 }, { id: 'ittr_scale', count: 8 },
      { id: 'itmi_hardenedLeather', count: 6 }, { id: 'itmi_ironOre', count: 30 },
      { id: 'itmi_goldOre', count: 10 }
    ],
    output: { id: 'itar_armorHeroKnight', count: 1 },
    learned: true
  }
]

/** Dorn's teaching order + LP prices, consumed by `TRAINERS.armorer`: seven
 *  patterns at 1 LP, the second-strongest at 2, the masterwork plate at 3.
 *  The hero pieces are reserved for his committed apprentice. */
export const ARMOR_RECIPE_OFFERS: Array<{ recipeId: string; cost: number; apprenticeOnly?: boolean }> = [
  { recipeId: 'craftArmorLight', cost: 1 },
  { recipeId: 'craftArmorMedium', cost: 1 },
  { recipeId: 'craftArmorHeavy', cost: 1 },
  { recipeId: 'craftArmorAdventLight', cost: 1 },
  { recipeId: 'craftArmorAdvent', cost: 1 },
  { recipeId: 'craftArmorAdventPro', cost: 1 },
  { recipeId: 'craftArmorHeroRobe', cost: 1, apprenticeOnly: true },
  { recipeId: 'craftArmorHeroLeather', cost: 2, apprenticeOnly: true },
  { recipeId: 'craftArmorHeroKnight', cost: 3, apprenticeOnly: true }
]
