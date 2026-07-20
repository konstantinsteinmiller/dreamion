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
      { id: 'swordShort', count: 2 },
      { id: 'swordWar', count: 1 },
      { id: 'bowShort', count: 1 },
      { id: 'arrow', count: 80 },
      { id: 'armorLeather', count: 1 },
      { id: 'potionHp', count: 5 },
      { id: 'potionMana', count: 3 },
      { id: 'bread', count: 6 },
      { id: 'apple', count: 10 },
      { id: 'lockpick', count: 8 },
      { id: 'torch', count: 4 },
      // the fine-goods half of the COOKBOOK: a herbalist's dish, so it belongs
      // here (Isolde and the Furrier trade from this stock) rather than with
      // Bartok's everyday provisions. Alchemist Vera carries it too — she is the
      // herbalist. The other three cooking scrolls are dungeon finds; see
      // `rollDungeonLoot`.
      { id: 'recipeMushroomStew', count: 1 }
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
   * alchemy-job.md §1, "the gate"). Stock only refills on chapter advance.
   */
  alchemist: {
    id: 'alchemist',
    nameKey: 'alchemist',
    gold: 600,
    wontBuy: ['melee', 'ranged', 'ammo', 'armor'],
    stock: [
      { id: 'flask', count: 12 }, // the enabler — every brew needs one
      { id: 'potionHp', count: 4 },
      { id: 'potionMana', count: 4 },
      // one of every plant: the two ladders, the sprinter, the gate, the filler
      { id: 'healPlant', count: 1 }, { id: 'healHerb', count: 1 }, { id: 'healRoot', count: 1 },
      { id: 'manaNettle', count: 1 }, { id: 'manaHerb', count: 1 }, { id: 'manaRoot', count: 1 },
      { id: 'swiftLeaf', count: 1 }, { id: 'kingsSorrel', count: 1 },
      { id: 'herb', count: 8 }, // the generic filler brewHealing takes — sold in bulk
      // one of every permanent elixir, at full price (800/800/1000/1000)
      { id: 'elixirStr', count: 1 }, { id: 'elixirDex', count: 1 },
      { id: 'elixirHp', count: 1 }, { id: 'elixirMana', count: 1 },
      { id: 'recipeMushroomStew', count: 1 }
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
      { id: 'scrollBlank', count: 20 },
      // the Fireball-scroll recipe, for a delver who'd rather buy the knowing
      // than spend Learning Points on it (he also teaches it — see trainers.ts)
      { id: 'recipeScrollFireball', count: 1 },
      // the reagents his scrollcraft recipes take (Fire Herb / Fire Root)
      { id: 'manaHerb', count: 30 },
      { id: 'manaRoot', count: 20 },
      // a spare Scroll of Return for a delver heading back down
      { id: 'scrollReturn', count: 2 }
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
      { id: 'swordShort', count: 2 },
      { id: 'swordWar', count: 1 },
      { id: 'dagger', count: 2 },
      { id: 'axeBattle', count: 1 },
      { id: 'pickaxe', count: 2 },
      // the woodcutter's axe — a smith forges tools as well as blades
      { id: 'lumberAxe', count: 2 },
      { id: 'armorLeather', count: 1 }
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
      { id: 'potionHp', count: 5 },
      { id: 'potionMana', count: 3 },
      { id: 'bread', count: 6 },
      { id: 'apple', count: 10 },
      { id: 'lockpick', count: 8 },
      { id: 'torch', count: 4 },
      { id: 'arrow', count: 80 },
      { id: 'pickaxe', count: 1 },
      { id: 'lumberAxe', count: 1 },
      // cooking ingredients: rice is farmed (shop-only), berries only top up
      // what you gather in the outskirts
      { id: 'rice', count: 12 },
      { id: 'berry', count: 8 },
      { id: 'recipeRiceBread', count: 1 },
      { id: 'recipeFruitSalad', count: 1 },
      // the cartographer's shelf: the town map + a survey of every dungeon floor.
      // Bartok is the general-goods trader, so charts of the realm belong here.
      { id: 'map', count: 1 },
      { id: 'mapFloor1', count: 1 }, { id: 'mapFloor2', count: 1 }, { id: 'mapFloor3', count: 1 },
      { id: 'mapFloor4', count: 1 }, { id: 'mapFloor5', count: 1 }, { id: 'mapFloor6', count: 1 },
      { id: 'mapFloor7', count: 1 }, { id: 'mapFloor8', count: 1 }, { id: 'mapFloor9', count: 1 },
      // a few readables on the shelf — town lore + the militia's standing notice
      { id: 'bookFounding', count: 1 }, { id: 'bookDescents', count: 1 }, { id: 'noticeBounty', count: 1 }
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
      { id: 'recipeMeatHangover', count: 1 },
      { id: 'recipeHeartyRoast', count: 1 },
      { id: 'recipeArcaneBroth', count: 1 },
      { id: 'stew', count: 2 },
      { id: 'bread', count: 4 },
      { id: 'herb', count: 6 }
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
      // strike — the full sword ladder
      { id: 'dagger', count: 3 },
      { id: 'swordShort', count: 2 },
      { id: 'swordLong', count: 2 },
      { id: 'swordWar', count: 1 },
      // strike — axes
      { id: 'axeHand', count: 2 },
      { id: 'axeBattle', count: 1 },
      { id: 'axeWar', count: 1 },
      // blunt — clubs/maces/hammers
      { id: 'clubWood', count: 3 },
      { id: 'mace', count: 2 },
      { id: 'morningStar', count: 1 },
      { id: 'hammerWar', count: 1 },
      // pierce — lances, the new reach family (+ the one legendary)
      { id: 'lanceIron', count: 1 },
      { id: 'lanceDragonslayer', count: 1 },
      // pierce — bows/crossbows + ammo
      { id: 'bowShort', count: 2 },
      { id: 'bowLong', count: 1 },
      { id: 'crossbowLight', count: 1 },
      { id: 'crossbowHeavy', count: 1 },
      { id: 'arrow', count: 120 },
      { id: 'bolt', count: 80 }
    ]
  }
}

export const merchantDef = (id: string): MerchantDef | undefined => MERCHANTS[id]
