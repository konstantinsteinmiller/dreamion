import type { InvEntry } from '../systems/inventory'
import { SPELLS } from './spells'

/**
 * TESTING stock for Haynold: one of every spell RUNE and a handful of every
 * SCROLL, across all four trees — derived from the SPELLS table so it stays
 * complete as spells are added. (Requested "add them all to Haynold for
 * testing"; the bag cheat gives the full set outright.)
 */
const HAYNOLD_SPELL_STOCK: InvEntry[] = Object.values(SPELLS).flatMap((s) => {
  const rows: InvEntry[] = []
  if (s.runeItem) rows.push({ id: s.runeItem, count: 1 })
  if (s.scrollItem) rows.push({ id: s.scrollItem, count: 5 })
  return rows
})

/**
 * Merchant stock definitions — the TS stand-in for G2's
 * `B_GiveTradeInv_<npc>` (which fills a merchant's trade inventory and is
 * re-run on chapter changes after `B_ClearJunkTradeInv`). Each merchant's
 * live stock is materialized from here on first trade and restocked on
 * chapter/time advance (`restockMerchant`).
 */

export interface MerchantDef {
  id: string
  nameKey: string
  /** What the merchant offers, with quantities (gold not listed — it's
   *  settled automatically from the value balance). */
  stock: InvEntry[]
  /** Categories this merchant refuses to buy (G2 blacksmiths won't buy
   *  potions, etc.). Empty = buys anything of value. */
  wontBuy?: string[]
  /** Gold the merchant can pay out for the player's goods (chapter 1). A
   *  real NPC can't conjure coin — the pool grows each chapter on restock. */
  gold: number
}

export const MERCHANTS: Readonly<Record<string, MerchantDef>> = {
  edgar: {
    id: 'edgar',
    nameKey: 'edgar',
    gold: 800,
    stock: [
      { id: 'itmw_swordShort', count: 2 },
      { id: 'itmw_swordWar', count: 1 },
      { id: 'itrw_bowShort', count: 1 },
      { id: 'itmu_arrow', count: 80 },
      { id: 'itar_armorLeather', count: 1 },
      { id: 'itpo_potionHp', count: 5 },
      { id: 'itpo_potionMana', count: 3 },
      { id: 'itfo_bread', count: 6 },
      { id: 'itfo_apple', count: 10 },
      { id: 'itmi_lockpick', count: 8 },
      { id: 'itmi_torch', count: 4 },
      // the fine-goods half of the COOKBOOK: a herbalist's dish, so it belongs
      // here (Isolde and the Furrier trade from this stock) rather than with
      // Bartok's everyday provisions. Alchemist Vera carries it too — she is the
      // herbalist. The other three cooking scrolls are dungeon finds; see
      // `rollDungeonLoot`.
      { id: 'itwr_recipeMushroomStew', count: 1 }
    ]
  },
  /**
   * Alchemist Vera — the alchemy lab. Split off `edgar` (which she used to share
   * with Isolde and Furrier Rurik) because a furrier should not be selling
   * permanent elixirs and King's Sorrel.
   *
   * She is the ONLY source of `flask` in the game. That is a fix, not a flourish:
   * all seven alchemy recipes take a flask, and nothing in the town or the
   * dungeon has ever granted one — only `GauntletScene` (the dev scene) spawns
   * any. `brewHealing` has therefore been unbrewable in the real game since it
   * shipped, and the plant recipes inherited it.
   *
   * She stocks exactly ONE of each plant and each permanent elixir. One of a
   * thing is a SAMPLE, not a supply: it shows the player what exists and lets
   * them brew once, while quantity still means walking down. Note that one
   * `kingsSorrel` on her shelf is one permanent elixir buyable at 500g without
   * descending — deliberate, and the reason it is 1 and not 3 (see
   * alchemy-job.md §1, "the gate"). She restocks DAILY, not on chapter advance
   * (systems/trade.ts#veraRestock): herbs + brewed potions top up each new
   * in-game day, and empty flasks never fall below 20 so alchemy can't lock.
   */
  alchemist: {
    id: 'alchemist',
    nameKey: 'alchemist',
    gold: 600,
    wontBuy: ['melee', 'ranged', 'ammo', 'armor'],
    stock: [
      { id: 'itmi_flask', count: 20 }, // the enabler — every brew needs one; kept ≥20/day (veraRestock)
      { id: 'itpo_potionHp', count: 4 },
      { id: 'itpo_potionMana', count: 4 },
      // one of every plant: the two ladders, the sprinter, the gate, the filler
      { id: 'itfo_healPlant', count: 1 }, { id: 'itfo_healHerb', count: 1 }, { id: 'itfo_healRoot', count: 1 },
      { id: 'itfo_manaNettle', count: 1 }, { id: 'itfo_manaHerb', count: 1 }, { id: 'itfo_manaRoot', count: 1 },
      { id: 'itfo_swiftLeaf', count: 1 }, { id: 'itfo_kingsSorrel', count: 1 },
      { id: 'itfo_herb', count: 8 }, // the generic filler brewHealing takes — sold in bulk
      // one of every permanent elixir, at full price (800/800/1000/1000)
      { id: 'itpo_elixirStr', count: 1 }, { id: 'itpo_elixirDex', count: 1 },
      { id: 'itpo_elixirHp', count: 1 }, { id: 'itpo_elixirMana', count: 1 },
      { id: 'itwr_recipeMushroomStew', count: 1 }
    ]
  },
  /**
   * Haynold — the mage-tower scribe and scroll-writer. He deals in written
   * spell scrolls, the blank vellum they are written on, and the fire-flavoured
   * reagents his own recipes take (so a student can buy everything the scroll
   * desk needs from him). One of each finished scroll is a SAMPLE, not a supply
   * — the point of learning to write them yourself. He buys no arms or armour;
   * a scholar trades in paper and reagents.
   */
  haynold: {
    id: 'haynold',
    nameKey: 'haynold',
    gold: 500,
    wontBuy: ['melee', 'ranged', 'ammo', 'armor'],
    stock: [
      // TESTING: every rune (×1) + every scroll (×5) across all four trees
      ...HAYNOLD_SPELL_STOCK,
      { id: 'itmi_scrollBlank', count: 20 },
      // the Fireball-scroll recipe, for a delver who'd rather buy the knowing
      // than spend Learning Points on it (he also teaches it — see trainers.ts)
      { id: 'itwr_recipeScrollFireball', count: 1 },
      // the reagents his scrollcraft recipes take (Fire Herb / Fire Root)
      { id: 'itfo_manaHerb', count: 30 },
      { id: 'itfo_manaRoot', count: 20 },
      // a spare Scroll of Return for a delver heading back down
      { id: 'itmi_scrollReturn', count: 2 }
    ]
  },
  /** Smith Gorlan — blades and tools. Refuses potions/food, as G2's
   *  blacksmiths do. */
  smith: {
    id: 'smith',
    nameKey: 'smith',
    gold: 700,
    wontBuy: ['potion', 'food'],
    stock: [
      { id: 'itmw_swordShort', count: 2 },
      { id: 'itmw_swordWar', count: 1 },
      { id: 'itmw_dagger', count: 2 },
      { id: 'itmw_axeBattle', count: 1 },
      { id: 'itmi_pickaxe', count: 2 },
      // the woodcutter's axe — a smith forges tools as well as blades
      { id: 'itmi_lumberAxe', count: 2 },
      { id: 'itar_armorLeather', count: 1 }
    ]
  },
  /** Bartok — general goods: provisions, utility, ammunition. Also the town's
   *  COOKING supplier: the raw grain and berries no one forages enough of, and
   *  the two everyday recipe scrolls. The percentual recipes are deliberately
   *  NOT here — they're deep-dungeon finds (see `rollDungeonLoot`). */
  trader: {
    id: 'trader',
    nameKey: 'trader',
    gold: 900,
    stock: [
      { id: 'itpo_potionHp', count: 5 },
      { id: 'itpo_potionMana', count: 3 },
      { id: 'itfo_bread', count: 6 },
      { id: 'itfo_apple', count: 10 },
      { id: 'itmi_lockpick', count: 8 },
      { id: 'itmi_torch', count: 4 },
      { id: 'itmu_arrow', count: 80 },
      { id: 'itmi_pickaxe', count: 1 },
      { id: 'itmi_lumberAxe', count: 2 },
      // cooking ingredients: rice is farmed (shop-only), berries only top up
      // what you gather in the outskirts
      { id: 'itfo_rice', count: 12 },
      { id: 'itfo_berry', count: 8 },
      { id: 'itwr_recipeRiceBread', count: 1 },
      { id: 'itwr_recipeFruitSalad', count: 1 },
      // the cartographer's shelf: the town map + a survey of every dungeon floor.
      // Bartok is the general-goods trader, so charts of the realm belong here.
      { id: 'itwr_map', count: 1 },
      { id: 'itwr_mapFloor1', count: 1 }, { id: 'itwr_mapFloor2', count: 1 }, { id: 'itwr_mapFloor3', count: 1 },
      { id: 'itwr_mapFloor4', count: 1 }, { id: 'itwr_mapFloor5', count: 1 }, { id: 'itwr_mapFloor6', count: 1 },
      { id: 'itwr_mapFloor7', count: 1 }, { id: 'itwr_mapFloor8', count: 1 }, { id: 'itwr_mapFloor9', count: 1 },
      // a few readables on the shelf — town lore + the militia's standing notice
      { id: 'itwr_bookFounding', count: 1 }, { id: 'itwr_bookDescents', count: 1 }, { id: 'itwr_noticeBounty', count: 1 }
      // NOTE: Bartok is GENERAL GOODS — no weapons. The whole arms ladder (every
      // type + tier, incl. the new historically-correct roster) lives with the
      // weapons specialist Bjoern below.
    ]
  },
  /**
   * Isolde — the goldsmith on the rich terrace. Split off `edgar` (which she
   * used to share with the Furrier) so a jeweller trades in a jeweller's goods,
   * and so her committed apprentice's elevated 40% sell rate resolves to her
   * own window (see systems/apprentice.ts `MASTER_MERCHANT_ID`). She deals in
   * the RAW material of the craft — gold ore — and BUYS the finished work. She
   * deliberately stocks neither a GEM nor any craftable ring/amulet: gems are
   * cut only from the deep's greatest monsters (trophies.ts) and the bands are
   * the apprentice's own to make, so every one of those ids stays
   * `isSelfSourcedItem` and sells back to her at the jeweller's elevated 40%
   * (see systems/trade.ts). She has the deepest purse in town after Bjoern —
   * fine things move for fine coin. Buys no arms, armour, potions or food; bring
   * her ore, gems and jewellery, nothing else.
   */
  isolde: {
    id: 'isolde',
    nameKey: 'isolde',
    gold: 1600,
    wontBuy: ['melee', 'ranged', 'ammo', 'armor', 'potion', 'food', 'rune'],
    stock: [
      { id: 'itmi_goldOre', count: 8 }, // the raw stuff of the trade, sold in bulk
      { id: 'itmi_lockpick', count: 4 }, // a fine-goods dealer keeps a few oddments
      { id: 'itwr_recipeMushroomStew', count: 1 } // the herbalist's dish she inherited from the edgar shelf
    ]
  },
  /** Cook Hedda — the guild kitchen. She is the SAFETY NET for the deep recipe
   *  scrolls, not their intended source: `recipeMeatHangover`, `recipeHeartyRoast`
   *  and `recipeArcaneBroth` are pinned to one dungeon chest each
   *  (`RECIPE_CHESTS` in DungeonScene), and chest loot only ever materializes
   *  once — so any save that had already opened those chests before this system
   *  existed could NEVER learn those three dishes. Single-sourced content that
   *  can be permanently missed is worse than a redundant source, so Hedda sells
   *  them at full price (90/180/200g) while the boss chest stays the free find.
   *  She buys nothing but food and ingredients — she is a cook, not a fence. */
  cook: {
    id: 'cook',
    nameKey: 'cook',
    gold: 260,
    wontBuy: ['melee', 'ranged', 'ammo', 'armor', 'rune', 'magic'],
    stock: [
      { id: 'itwr_recipeMeatHangover', count: 1 },
      { id: 'itwr_recipeHeartyRoast', count: 1 },
      { id: 'itwr_recipeArcaneBroth', count: 1 },
      { id: 'itfo_stew', count: 2 },
      { id: 'itfo_bread', count: 4 },
      { id: 'itfo_herb', count: 6 }
    ]
  },
  /**
   * Bjoern — the WEAPONS specialist. Where Smith Gorlan forges the basics and
   * the Armourer covers protection, Bjoern's stall is the one-stop shop for
   * the whole melee/ranged ladder: every STR/DEX tier across every damage
   * type (strike/blunt/pierce), so the player always has a weapon to grow
   * into. He buys no armour, potions or food — arms only. `lanceDragonslayer`
   * is the one legendary item in his stock (single unit, priced accordingly —
   * a landmark purchase, not a casual one).
   */
  bjoern: {
    id: 'bjoern',
    nameKey: 'bjoern',
    gold: 2200,
    wontBuy: ['armor', 'potion', 'food', 'rune', 'magic'],
    stock: [
      // strike — the full sword ladder, str-gated (broadsword → 150-STR great sword)
      { id: 'itmw_dagger', count: 3 },
      { id: 'itmw_swordShort', count: 2 },
      { id: 'itmw_swordLong', count: 2 },
      { id: 'itmw_broadsword', count: 2 },
      { id: 'itmw_swordWar', count: 1 },
      { id: 'itmw_bastardSword', count: 1 },
      { id: 'itmw_claymore', count: 1 },
      { id: 'itmw_zweihander', count: 1 },
      { id: 'itmw_flamberge', count: 1 },
      { id: 'itmw_runeblade', count: 1 },
      // strike — axes
      { id: 'itmw_axeHand', count: 2 },
      { id: 'itmw_axeBattle', count: 1 },
      { id: 'itmw_axeWar', count: 1 },
      // a woodcutter's axe alongside the battle-axes — a tool, not a weapon
      { id: 'itmi_lumberAxe', count: 1 },
      // DEXTERITY blades — mostly-DEX, high-crit finesse weapons (+1H handling)
      { id: 'itmw_foil', count: 2 },
      { id: 'itmw_sabre', count: 2 },
      { id: 'itmw_rapier', count: 1 },
      { id: 'itmw_scimitar', count: 1 },
      { id: 'itmw_estoc', count: 1 },
      // blunt — clubs/maces/hammers/mauls (starter club → 140-STR titan maul)
      { id: 'itmw_clubWood', count: 3 },
      { id: 'itmw_spikedClub', count: 2 },
      { id: 'itmw_mace', count: 2 },
      { id: 'itmw_morningStar', count: 1 },
      { id: 'itmw_flail', count: 1 },
      { id: 'itmw_battleMace', count: 1 },
      { id: 'itmw_hammerWar', count: 1 },
      { id: 'itmw_warMaul', count: 1 },
      { id: 'itmw_greatHammer', count: 1 },
      { id: 'itmw_titanMaul', count: 1 },
      // pierce — spears, lances, polearms (+ the one legendary)
      { id: 'itmw_spear', count: 2 },
      { id: 'itmw_lanceIron', count: 1 },
      { id: 'itmw_halberd', count: 1 },
      { id: 'itmw_glaive', count: 1 },
      { id: 'itmw_warScythe', count: 1 },
      { id: 'itmw_warPike', count: 1 },
      { id: 'itmw_lanceDragonslayer', count: 1 },
      // pierce — the full bow + crossbow ladders (progression to floor 100) + ammo
      { id: 'itrw_bowShort', count: 2 },
      { id: 'itrw_bowLong', count: 1 },
      { id: 'itrw_bowHunter', count: 1 },
      { id: 'itrw_bowRecurve', count: 1 },
      { id: 'itrw_bowWar', count: 1 },
      { id: 'itrw_bowHorn', count: 1 },
      { id: 'itrw_bowElven', count: 1 },
      { id: 'itrw_bowDragon', count: 1 },
      { id: 'itrw_crossbowLight', count: 1 },
      { id: 'itrw_crossbowHeavy', count: 1 },
      { id: 'itrw_crossbowSiege', count: 1 },
      { id: 'itrw_crossbowArbalest', count: 1 },
      { id: 'itrw_crossbowWindlass', count: 1 },
      { id: 'itrw_crossbowSteel', count: 1 },
      { id: 'itrw_crossbowBallista', count: 1 },
      { id: 'itrw_crossbowDread', count: 1 },
      { id: 'itmu_arrow', count: 120 },
      { id: 'itmu_bolt', count: 80 }
    ]
  }
}

export const merchantDef = (id: string): MerchantDef | undefined => MERCHANTS[id]
