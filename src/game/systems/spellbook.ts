import { ref } from 'vue'
import { getState, setState } from '@/use/useEpicState'
import { G2_SPELL_SLOTS_KEY } from '@/keys'
import { SPELLS, dynamicSpells } from '../data/spells'
import { migrateItemId } from '../data/items'

/**
 * Shared spell-selection bridge between the (per-scene) combat controller and
 * the (shared) inventory UI, plus the Gothic-2 rune/scroll HOTBAR.
 *
 * G2 model: double-clicking a rune or scroll assigns it to the next free spell
 * hotkey (number keys 4,5,6,7,8,9,0 → 7 slots) and readies it; pressing a slot's
 * key readies that spell for a quick mid-fight switch. A slot remembers the
 * SPECIFIC ITEM (rune vs scroll), so a readied SCROLL always casts off the scroll
 * (no magic-circle needed, reduced mana, sheet consumed) even when the player
 * also owns the rune — the two are never conflated.
 *
 * The inventory can't reach into `usePlayerCombat` directly, so it asks the
 * registered handler to ready an item; the readied item + spell are published
 * here for the inventory to highlight and badge.
 */

/** Number-key labels for the 7 spell slots, in order (index 0 → key "4"). */
export const SPELL_SLOT_KEYS = ['4', '5', '6', '7', '8', '9', '0'] as const
export const SPELL_SLOT_COUNT = SPELL_SLOT_KEYS.length

/** The spell (id) currently readied — mirrors combat's selected spell. */
export const activeSpellId = ref<string | null>(null)
/** The specific rune/scroll ITEM currently readied (drives rune-vs-scroll). */
export const activeSpellItem = ref<string | null>(null)

/** The hotbar: slot index → the rune/scroll item id assigned there (or null). */
const loadSlots = (): (string | null)[] => {
  const raw = getState<(string | null)[]>(G2_SPELL_SLOTS_KEY, [])
  const out: (string | null)[] = Array(SPELL_SLOT_COUNT).fill(null)
  // migrate legacy (pre-rename) rune/scroll ids forward so a saved hotbar keeps
  // working after the wholesale item-id rename
  if (Array.isArray(raw)) for (let i = 0; i < SPELL_SLOT_COUNT; i++) out[i] = typeof raw[i] === 'string' ? migrateItemId(raw[i]!) : null
  return out
}
export const spellSlots = ref<(string | null)[]>(loadSlots())
const persistSlots = (): void => setState(G2_SPELL_SLOTS_KEY, spellSlots.value)
export const reloadSpellSlots = (): void => { spellSlots.value = loadSlots() }

/** Map a rune/scroll item id → the spell it casts. Covers the static SPELLS
 *  table AND dynamically registered custom spells (`rune_custom_*` /
 *  `scroll_custom_*` — see systems/spellcraft.ts). */
export const spellForItem = (itemId: string): string | null => {
  for (const s of [...Object.values(SPELLS), ...dynamicSpells()]) {
    if (s.runeItem === itemId || s.scrollItem === itemId) return s.id
  }
  return null
}

/** All item ids (rune + scroll) that cast a given spell. */
export const itemsForSpell = (spellId: string): string[] => {
  const s = SPELLS[spellId] ?? dynamicSpells().find((d) => d.id === spellId)
  if (!s) return []
  return [s.runeItem, s.scrollItem].filter((x): x is string => !!x)
}

export const isSpellItem = (itemId: string): boolean => spellForItem(itemId) !== null

/** True when THIS exact rune/scroll item is the one currently readied (not merely
 *  a sibling that casts the same spell — a scroll and its rune are distinct). */
export const isItemActiveSpell = (itemId: string): boolean => activeSpellItem.value === itemId

/** The slot index (0-based) this item occupies on the hotbar, or -1. */
export const slotOfItem = (itemId: string): number => spellSlots.value.indexOf(itemId)

/** The hotkey label ("4".."0") this item is bound to, or null. */
export const hotkeyOfItem = (itemId: string): string | null => {
  const i = slotOfItem(itemId)
  return i >= 0 ? SPELL_SLOT_KEYS[i]! : null
}

/**
 * Drop any slot whose bound id no longer resolves to a real rune/scroll —
 * e.g. an item id from a save made before an id rename, or a custom spell
 * that was since deleted. Without this, a stale entry permanently occupies a
 * slot: `assignSpellItem` only ever fills `null` slots, so a hotbar full of
 * orphaned ids looks "full" forever and blocks every new binding, even though
 * the player owns none of what's supposedly bound. Safe to call anytime —
 * idempotent, and only ever clears entries that are already unreachable.
 */
const pruneOrphanedSlots = (): void => {
  let changed = false
  const next = spellSlots.value.map((id) => {
    if (id !== null && spellForItem(id) === null) { changed = true; return null }
    return id
  })
  if (changed) {
    spellSlots.value = next
    persistSlots()
  }
}

/**
 * Assign a rune/scroll to the hotbar: returns its (existing or new) slot index,
 * or -1 if every slot is full. Idempotent for an already-assigned item.
 */
export const assignSpellItem = (itemId: string): number => {
  pruneOrphanedSlots()
  const existing = slotOfItem(itemId)
  if (existing >= 0) return existing
  const free = spellSlots.value.indexOf(null)
  if (free < 0) return -1
  const next = [...spellSlots.value]
  next[free] = itemId
  spellSlots.value = next
  persistSlots()
  return free
}

/** Remove an item from the hotbar (e.g. when the player drops the last of it). */
export const unassignSpellItem = (itemId: string): void => {
  const i = slotOfItem(itemId)
  if (i < 0) return
  const next = [...spellSlots.value]
  next[i] = null
  spellSlots.value = next
  persistSlots()
}

// ─── select handler (registered by the scene's combat controller) ───────────
// The handler readies a SPECIFIC ITEM (rune or scroll), not just a spell id.
type SelectHandler = (itemId: string) => boolean
let selectHandler: SelectHandler | null = null

export const registerSpellSelectHandler = (fn: SelectHandler | null): void => {
  selectHandler = fn
}

/**
 * Ask the active combat controller to ready the spell cast from THIS item.
 * Returns false when no combat is mounted or the item's spell isn't castable.
 */
export const requestSpellSelect = (itemId: string): boolean => {
  if (!spellForItem(itemId) || !selectHandler) return false
  return selectHandler(itemId)
}

/** Ready whatever rune/scroll sits in hotbar slot `index` (number-key press). */
export const readySlot = (index: number): boolean => {
  const itemId = spellSlots.value[index]
  if (!itemId) return false
  return requestSpellSelect(itemId)
}
