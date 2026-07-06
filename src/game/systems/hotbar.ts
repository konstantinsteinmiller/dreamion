import { countOf } from './inventory'
import { useItem } from './useItem'

/**
 * Consumable quick-hotbar (F1-F4). Each slot holds a preference list of item
 * ids; pressing its key consumes the first one the player actually carries,
 * so a single key always uses "the best food / a healing potion / a mana
 * potion" without opening the inventory.
 */

export const HOTBAR_SLOTS: ReadonlyArray<ReadonlyArray<string>> = [
  ['bread', 'apple', 'meat', 'stew'], // F1 — food
  ['potionHp'], // F2 — healing potion
  ['potionMana'], // F3 — mana potion
  ['stew', 'meat', 'potionHp'] // F4 — hearty heal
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
