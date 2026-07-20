import { countOf } from './inventory'
import { useItem } from './useItem'

/**
 * Consumable quick-hotbar (F1-F4). Each slot holds a preference list of item
 * ids; pressing its key consumes the first one the player actually carries,
 * so a single key always uses "the best food / a healing potion / a mana
 * potion" without opening the inventory.
 */

/**
 * Order matters: the FIRST id the player carries is the one consumed, so each
 * list runs cheap/expendable → valuable. That is also why the two percentual
 * dishes (`heartyRoast`, `arcaneBroth`) are deliberately absent: they are rare
 * boss-scroll cooking, and a quick-key that silently burns your best item is a
 * trap. Those stay deliberate inventory choices.
 */
export const HOTBAR_SLOTS: ReadonlyArray<ReadonlyArray<string>> = [
  ['itfo_apple', 'itfo_berry', 'itfo_bread', 'itfo_mushroom', 'itfo_meat', 'itfo_riceBread', 'itfo_grilledMeat', 'itfo_stew'], // F1 — food
  ['itpo_potionHp'], // F2 — healing potion
  ['itpo_potionMana', 'itfo_fruitSalad', 'itfo_mushroomStew'], // F3 — mana: potion first, then the mana dishes
  ['itfo_meatHangover', 'itfo_stew', 'itfo_meat', 'itpo_potionHp'], // F4 — hearty heal (meatHangover is the biggest flat heal)
  // F5-F8: four more slots. Kept to non-"trap" consumables (never the rare
  // permanent elixirs) so a stray keypress can't burn an irreplaceable item.
  ['itpo_potionMana'], // F5 — dedicated mana potion (F3 mixes in dishes)
  ['itfo_grilledMeat', 'itfo_stew', 'itfo_meat', 'itfo_bread'], // F6 — cooked-meal heal
  ['itfo_fruitSalad', 'itfo_mushroomStew', 'itfo_berry'], // F7 — mana snack
  ['itpo_potionHp', 'itfo_meatHangover'] // F8 — spare healing
]

/** The item id the slot would consume right now (first one in stock), or the
 *  slot's default for the HUD icon when the player has none. */
export const hotbarItem = (slot: number): string | null => {
  const list = HOTBAR_SLOTS[slot]
  if (!list) return null
  return list.find((id) => countOf(id) > 0) ?? list[0] ?? null
}

export const hotbarCount = (slot: number): number => {
  const list = HOTBAR_SLOTS[slot]
  if (!list) return 0
  return list.reduce((sum, id) => sum + countOf(id), 0)
}

export interface HotbarUse { ok: boolean; itemId: string | null }

/** Consume the slot's first-available item. */
export const useHotbarSlot = (slot: number): HotbarUse => {
  const list = HOTBAR_SLOTS[slot]
  if (!list) return { ok: false, itemId: null }
  const id = list.find((x) => countOf(x) > 0)
  if (!id) return { ok: false, itemId: null }
  const res = useItem(id)
  return { ok: res.ok, itemId: id }
}
