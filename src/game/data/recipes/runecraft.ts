import type { RecipeDef } from './types'

/**
 * Rune-crafting domain — binding a spell permanently into a blank rune stone at
 * the RUNE SHRINE (station kind 'runeShrine'; its prop body is the brass
 * ORRERY — see `STATION_PROP_KINDS` in systems/levelEditor.ts).
 *
 * Unlike scroll-writing there is NO base-talent gate ("you are a scribe now"):
 * a rune is a mage's work, so the craft is gated by
 *   • the per-recipe `learned` flag — every recipe here is TAUGHT by a mage
 *     trainer (`kind: 'recipe'` offers → cookbook, exactly Vera's alchemy
 *     path), and
 *   • the `circle` field — the player's `magicCircle` stat must reach the
 *     spell's circle before the shrine will bind it (enforced in
 *     systems/crafting.ts; CraftPanel shows "Requires Circle N").
 *
 * Every recipe consumes one `runeBlank` plus reagents that carry the spell's
 * element, all pre-existing items in data/items.ts:
 *   fire      → the Fire Nettle/Herb/Root line (as scrollcraft)
 *   ice       → a flask of water to freeze + generic herbs to bind it
 *   lightning → conductive ore (iron, then gold) + storm-quick Swiftleaf
 *   summon    → beast trophies (monster horn, fell) and, for the golem, stone
 *   heal      → the Healing Plant/Herb/Root line, King's Sorrel at the top
 * Reagent worth scales with the circle: a circle-1 rune is grazing-money, a
 * circle-5 rune costs a King's Sorrel.
 */
export const RUNECRAFT_RECIPES: RecipeDef[] = [
  // ── fire ──────────────────────────────────────────────────────────────────
  {
    id: 'runecraftFireBolt',
    nameKey: 'runecraftFireBolt',
    station: 'runeShrine',
    inputs: [{ id: 'itmi_runeBlank', count: 1 }, { id: 'itfo_manaNettle', count: 2 }, { id: 'itfo_manaHerb', count: 1 }],
    output: { id: 'itru_runeFire', count: 1 },
    learned: true,
    circle: 1
  },
  {
    id: 'runecraftFireball',
    nameKey: 'runecraftFireball',
    station: 'runeShrine',
    inputs: [{ id: 'itmi_runeBlank', count: 1 }, { id: 'itfo_manaHerb', count: 3 }, { id: 'itfo_manaRoot', count: 2 }],
    output: { id: 'itru_runeFireball', count: 1 },
    learned: true,
    circle: 3
  },
  {
    id: 'runecraftFireStorm',
    nameKey: 'runecraftFireStorm',
    station: 'runeShrine',
    inputs: [{ id: 'itmi_runeBlank', count: 1 }, { id: 'itfo_manaRoot', count: 4 }, { id: 'itfo_manaHerb', count: 2 }],
    output: { id: 'itru_runeFireStorm', count: 1 },
    learned: true,
    circle: 4
  },
  // ── ice ───────────────────────────────────────────────────────────────────
  {
    id: 'runecraftIceBolt',
    nameKey: 'runecraftIceBolt',
    station: 'runeShrine',
    inputs: [{ id: 'itmi_runeBlank', count: 1 }, { id: 'itmi_flask', count: 1 }, { id: 'itfo_herb', count: 2 }],
    output: { id: 'itru_runeIce', count: 1 },
    learned: true,
    circle: 2
  },
  {
    id: 'runecraftIceLance',
    nameKey: 'runecraftIceLance',
    station: 'runeShrine',
    inputs: [{ id: 'itmi_runeBlank', count: 1 }, { id: 'itmi_flask', count: 2 }, { id: 'itfo_herb', count: 4 }],
    output: { id: 'itru_runeIceLance', count: 1 },
    learned: true,
    circle: 3
  },
  // ── lightning ─────────────────────────────────────────────────────────────
  {
    id: 'runecraftZap',
    nameKey: 'runecraftZap',
    station: 'runeShrine',
    inputs: [{ id: 'itmi_runeBlank', count: 1 }, { id: 'itmi_ironOre', count: 2 }, { id: 'itfo_manaNettle', count: 1 }],
    output: { id: 'itru_runeZap', count: 1 },
    learned: true,
    circle: 1
  },
  {
    id: 'runecraftThunderbolt',
    nameKey: 'runecraftThunderbolt',
    station: 'runeShrine',
    inputs: [{ id: 'itmi_runeBlank', count: 1 }, { id: 'itmi_goldOre', count: 2 }, { id: 'itfo_swiftLeaf', count: 1 }],
    output: { id: 'itru_runeThunderbolt', count: 1 },
    learned: true,
    circle: 4
  },
  // ── summoning ─────────────────────────────────────────────────────────────
  {
    id: 'runecraftSummonWolf',
    nameKey: 'runecraftSummonWolf',
    station: 'runeShrine',
    inputs: [{ id: 'itmi_runeBlank', count: 1 }, { id: 'ittr_horn', count: 1 }, { id: 'ittr_fur', count: 2 }],
    output: { id: 'itru_runeSummonWolf', count: 1 },
    learned: true,
    circle: 2
  },
  {
    id: 'runecraftSummonIceGolem',
    nameKey: 'runecraftSummonIceGolem',
    station: 'runeShrine',
    inputs: [{ id: 'itmi_runeBlank', count: 1 }, { id: 'itmi_stoneChunk', count: 8 }, { id: 'ittr_horn', count: 2 }, { id: 'itfo_kingsSorrel', count: 1 }],
    output: { id: 'itru_runeSummonIceGolem', count: 1 },
    learned: true,
    circle: 5
  },
  // ── healing ───────────────────────────────────────────────────────────────
  {
    id: 'runecraftHealLight',
    nameKey: 'runecraftHealLight',
    station: 'runeShrine',
    inputs: [{ id: 'itmi_runeBlank', count: 1 }, { id: 'itfo_healPlant', count: 2 }, { id: 'itfo_healHerb', count: 1 }],
    output: { id: 'itru_runeHealLight', count: 1 },
    learned: true,
    circle: 1
  },
  {
    id: 'runecraftHeal',
    nameKey: 'runecraftHeal',
    station: 'runeShrine',
    inputs: [{ id: 'itmi_runeBlank', count: 1 }, { id: 'itfo_healRoot', count: 3 }, { id: 'itfo_kingsSorrel', count: 1 }],
    output: { id: 'itru_runeHeal', count: 1 },
    learned: true,
    circle: 4
  }
]

/** Ordered rune-recipe id list (cheap circles first) — the mage trainers'
 *  `kind: 'recipe'` offers consume this exactly as Vera's table consumes
 *  `alchemyRecipeIds`, so data/trainers.ts need not hard-code the ids. */
export const runecraftRecipeIds = (): string[] => RUNECRAFT_RECIPES
  .slice()
  .sort((a, b) => (a.circle ?? 0) - (b.circle ?? 0))
  .map((r) => r.id)
