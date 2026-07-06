import type { InvEntry } from '../systems/inventory'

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
      { id: 'torch', count: 4 }
    ]
  }
}

export const merchantDef = (id: string): MerchantDef | undefined => MERCHANTS[id]
