import { ref } from 'vue'
import { SPELLS } from '../data/spells'

/**
 * Shared spell-selection bridge between the (per-scene) combat controller and
 * the (shared) inventory UI. The inventory can't reach into `usePlayerCombat`
 * directly, so runes/scrolls are "equipped" by asking the registered handler
 * to select the mapped spell, and the currently-active spell is published here
 * for the inventory to highlight.
 */

/** The spell currently readied (mirrors combat's selected spell). */
export const activeSpellId = ref<string | null>(null)

/** Map a rune/scroll item id → the spell it casts. */
export const spellForItem = (itemId: string): string | null => {
  for (const s of Object.values(SPELLS)) {
    if (s.runeItem === itemId || s.scrollItem === itemId) return s.id
  }
  return null
}

/** All item ids (rune + scroll) that cast a given spell. */
export const itemsForSpell = (spellId: string): string[] => {
  const s = SPELLS[spellId]
  if (!s) return []
  return [s.runeItem, s.scrollItem].filter((x): x is string => !!x)
}

export const isSpellItem = (itemId: string): boolean => spellForItem(itemId) !== null

/** True when this rune/scroll casts the spell that is currently readied. */
export const isItemActiveSpell = (itemId: string): boolean =>
  activeSpellId.value !== null && spellForItem(itemId) === activeSpellId.value

// ─── select handler (registered by the scene's combat controller) ───────────
type SelectHandler = (spellId: string) => boolean
let selectHandler: SelectHandler | null = null

export const registerSpellSelectHandler = (fn: SelectHandler | null): void => {
  selectHandler = fn
}

/**
 * Ask the active combat controller to ready the spell for this item.
 * Returns false when no combat is mounted (e.g. a scene without ranged/magic)
 * or the spell isn't castable.
 */
export const requestSpellSelect = (itemId: string): boolean => {
  const spellId = spellForItem(itemId)
  if (!spellId || !selectHandler) return false
  return selectHandler(spellId)
}
