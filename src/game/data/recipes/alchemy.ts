import type { RecipeDef } from './types'

/**
 * Alchemy domain — herbs + flask → potions, and the King's-Sorrel-gated
 * PERMANENT stat-boost elixirs. See alchemy-job.md.
 *
 * EVERY alchemy recipe is `learned: true` and comes from Alchemist Vera.
 * The two essence brews are FREE — she hands them over when the player asks
 * for basic alchemy knowledge (DIA_ALCHEMIST_BASICS grants both, no LP).
 * Everything past that costs Learning Points at her teach menu ("What can you
 * teach me?" → trainer modal). CraftPanel hides a `learned` recipe until
 * `knowsRecipe(id)`, so a brew stays off the bench until Vera taught it.
 */
export const ALCHEMY_RECIPES: RecipeDef[] = [
  // ── the two ESSENCE brews — free, granted by Vera's basic-knowledge talk ──
  {
    id: 'brewHealing',
    nameKey: 'brewHealing',
    station: 'alchemy',
    inputs: [{ id: 'itfo_herb', count: 2 }, { id: 'itmi_flask', count: 1 }],
    output: { id: 'itpo_potionHp', count: 1 },
    learned: true
  },
  // ── alchemy: the PLANT chain. Tiered plants concentrate into potions that
  //    beat eating them raw (3x healPlant = 30 HP grazed vs 50 in a flask), and
  //    King's Sorrel — worthless eaten, 5 HP for 500g — is the irreplaceable
  //    base of every PERMANENT elixir. That is the whole point of the plant: it
  //    is the gate, which is why it only grows deep. See alchemy-job.md.
  {
    id: 'brewMana',
    nameKey: 'brewMana',
    station: 'alchemy',
    inputs: [{ id: 'itfo_manaNettle', count: 2 }, { id: 'itmi_flask', count: 1 }],
    output: { id: 'itpo_potionMana', count: 1 },
    learned: true
  },
  // ── the EXTRACT tier (1 LP each): tier-2 herbs concentrate to double the
  //    essence. Slim marked vials, brewed never bought.
  {
    id: 'brewExtractHp',
    nameKey: 'brewExtractHp',
    station: 'alchemy',
    inputs: [{ id: 'itfo_healHerb', count: 2 }, { id: 'itfo_healPlant', count: 1 }, { id: 'itmi_flask', count: 1 }],
    output: { id: 'itpo_extractHp', count: 1 },
    learned: true
  },
  {
    id: 'brewExtractMana',
    nameKey: 'brewExtractMana',
    station: 'alchemy',
    inputs: [{ id: 'itfo_manaHerb', count: 2 }, { id: 'itfo_manaNettle', count: 1 }, { id: 'itmi_flask', count: 1 }],
    output: { id: 'itpo_extractMana', count: 1 },
    learned: true
  },
  // ── the BIG tier (2 LP each): root-tier plants → the round field flask ──
  {
    id: 'brewBigHealing',
    nameKey: 'brewBigHealing',
    station: 'alchemy',
    inputs: [{ id: 'itfo_healRoot', count: 2 }, { id: 'itfo_healHerb', count: 1 }, { id: 'itmi_flask', count: 1 }],
    output: { id: 'itpo_potionHpBig', count: 1 },
    learned: true
  },
  {
    id: 'brewBigMana',
    nameKey: 'brewBigMana',
    station: 'alchemy',
    inputs: [{ id: 'itfo_manaRoot', count: 2 }, { id: 'itfo_manaHerb', count: 1 }, { id: 'itmi_flask', count: 1 }],
    output: { id: 'itpo_potionManaBig', count: 1 },
    learned: true
  },
  // ── the BATTLE draughts (2 LP each): timed +damage / +armor (buffs.ts).
  //    Swift leaf drives the attack draught (the same plant that quickens the
  //    legs quickens the arm); tough mushroom flesh + root thicken the skin.
  {
    id: 'brewAttack',
    nameKey: 'brewAttack',
    station: 'alchemy',
    inputs: [{ id: 'itfo_swiftLeaf', count: 1 }, { id: 'itfo_healRoot', count: 1 }, { id: 'itfo_herb', count: 2 }, { id: 'itmi_flask', count: 1 }],
    output: { id: 'itpo_potionAttack', count: 1 },
    learned: true
  },
  {
    id: 'brewDefense',
    nameKey: 'brewDefense',
    station: 'alchemy',
    inputs: [{ id: 'itfo_mushroom', count: 2 }, { id: 'itfo_manaRoot', count: 1 }, { id: 'itfo_herb', count: 2 }, { id: 'itmi_flask', count: 1 }],
    output: { id: 'itpo_potionDefense', count: 1 },
    learned: true
  },
  {
    id: 'brewStrongHealing',
    nameKey: 'brewStrongHealing',
    station: 'alchemy',
    inputs: [{ id: 'itfo_healHerb', count: 2 }, { id: 'itfo_healPlant', count: 2 }, { id: 'itmi_flask', count: 1 }],
    output: { id: 'itpo_potionHp', count: 2 },
    learned: true
  },
  // The four permanent elixirs. Each takes ONE King's Sorrel plus the tier-3
  // plant of its own school, so the two lines the player has been grazing all
  // game turn out to have a second, better use. `flask` keeps them on the same
  // economy as every other brew.
  {
    id: 'brewElixirStr',
    nameKey: 'brewElixirStr',
    station: 'alchemy',
    inputs: [{ id: 'itfo_kingsSorrel', count: 1 }, { id: 'itfo_healRoot', count: 2 }, { id: 'itmi_flask', count: 1 }],
    output: { id: 'itpo_elixirStr', count: 1 },
    learned: true
  },
  {
    id: 'brewElixirDex',
    nameKey: 'brewElixirDex',
    station: 'alchemy',
    inputs: [{ id: 'itfo_kingsSorrel', count: 1 }, { id: 'itfo_swiftLeaf', count: 2 }, { id: 'itmi_flask', count: 1 }],
    output: { id: 'itpo_elixirDex', count: 1 },
    learned: true
  },
  {
    id: 'brewElixirHp',
    nameKey: 'brewElixirHp',
    station: 'alchemy',
    inputs: [{ id: 'itfo_kingsSorrel', count: 1 }, { id: 'itfo_healRoot', count: 3 }, { id: 'itfo_healHerb', count: 2 }, { id: 'itmi_flask', count: 1 }],
    output: { id: 'itpo_elixirHp', count: 1 },
    learned: true
  },
  {
    id: 'brewElixirMana',
    nameKey: 'brewElixirMana',
    station: 'alchemy',
    inputs: [{ id: 'itfo_kingsSorrel', count: 1 }, { id: 'itfo_manaRoot', count: 3 }, { id: 'itfo_manaHerb', count: 2 }, { id: 'itmi_flask', count: 1 }],
    output: { id: 'itpo_elixirMana', count: 1 },
    learned: true
  },
  // ── the TWO apprentice-only master elixirs Vera teaches ONLY her own
  //    apprentice (data/trainers.ts gates the offers with `apprenticeOnly`).
  //    Both cost TWO King's Sorrel — double the everyday elixir gate — plus a
  //    heavy draw of the school's own tier-3 plants, so they are unmistakably
  //    dearer to source than any brew she sells to a stranger.
  {
    // Elixir of the Arcane Well — a PERCENTAGE permanent max-mana raise (+10%).
    id: 'brewElixirArcaneWell',
    nameKey: 'brewElixirArcaneWell',
    station: 'alchemy',
    inputs: [{ id: 'itfo_kingsSorrel', count: 2 }, { id: 'itfo_manaRoot', count: 3 }, { id: 'itfo_manaHerb', count: 3 }, { id: 'itmi_flask', count: 1 }],
    output: { id: 'itpo_elixirArcaneWell', count: 1 },
    learned: true
  },
  {
    // Elixir of Mastery — +5 points to every weapon skill (capped at 100).
    id: 'brewElixirWarMastery',
    nameKey: 'brewElixirWarMastery',
    station: 'alchemy',
    inputs: [{ id: 'itfo_kingsSorrel', count: 2 }, { id: 'itfo_healRoot', count: 3 }, { id: 'itfo_swiftLeaf', count: 2 }, { id: 'itmi_flask', count: 1 }],
    output: { id: 'itpo_elixirWarMastery', count: 1 },
    learned: true
  }
]

/**
 * The LP-learnable alchemy recipe ids, in the order Alchemist Vera teaches
 * them (cheap brews first, permanent stat elixirs last). Consumed by the
 * trainer table (`data/trainers.ts`) so it need not hard-code the id list.
 * `brewHealing` and `brewMana` are deliberately absent — Vera grants both
 * FREE in the basic-alchemy-knowledge talk (DIA_ALCHEMIST_BASICS).
 */
export const alchemyRecipeIds = (): string[] => [
  'brewExtractHp',
  'brewExtractMana',
  'brewStrongHealing',
  'brewBigHealing',
  'brewBigMana',
  'brewAttack',
  'brewDefense',
  'brewElixirStr',
  'brewElixirDex',
  'brewElixirHp',
  'brewElixirMana'
]
