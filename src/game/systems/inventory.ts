import { computed, ref } from 'vue'
import { getState, setState } from '@/use/useEpicState'
import { G2_INVENTORY_KEY } from '@/keys'
import { itemDef, migrateItemId, GOLD_ID } from '../data/items'

/**
 * Player inventory — the internal item array behind Gothic's inventory
 * screen. Entries stack by item id (our items carry no per-instance state
 * yet — G2's ITEM_MULTI stacking generalized; revisit if durability lands).
 * Persisted as `g2_inventory` inside the `dreamion_state` blob.
 */

export interface InvEntry {
  id: string
  count: number
}

const load = (): InvEntry[] => {
  const raw = getState<InvEntry[]>(G2_INVENTORY_KEY, [])
  if (!Array.isArray(raw)) return []
  // migrate legacy (pre-prefix-rename) ids forward, THEN drop anything still
  // unknown, merging stacks that collapse onto the same id after migration
  const out: InvEntry[] = []
  for (const e of raw) {
    if (!e || typeof e.id !== 'string' || typeof e.count !== 'number' || e.count <= 0) continue
    const id = migrateItemId(e.id)
    if (!itemDef(id)) continue
    const existing = out.find((x) => x.id === id)
    if (existing) existing.count += e.count
    else out.push({ id, count: e.count })
  }
  return out
}

export const inventory = ref<InvEntry[]>(load())

const persist = (): void => {
  setState(G2_INVENTORY_KEY, inventory.value)
}

export const countOf = (id: string): number =>
  inventory.value.find((e) => e.id === id)?.count ?? 0

export const goldCount = computed(() => countOf(GOLD_ID))

/** Add `count` of an item. Unknown ids are rejected (returns false). */
export const addItem = (id: string, count = 1): boolean => {
  if (!itemDef(id) || count <= 0) return false
  const existing = inventory.value.find((e) => e.id === id)
  if (existing) {
    inventory.value = inventory.value.map((e) =>
      e.id === id ? { ...e, count: e.count + count } : e
    )
  } else {
    inventory.value = [...inventory.value, { id, count }]
  }
  persist()
  return true
}

/** Remove `count` of an item; fails (false) when not enough are held. */
export const removeItem = (id: string, count = 1): boolean => {
  const existing = inventory.value.find((e) => e.id === id)
  if (!existing || existing.count < count || count <= 0) return false
  inventory.value = existing.count === count
    ? inventory.value.filter((e) => e.id !== id)
    : inventory.value.map((e) => (e.id === id ? { ...e, count: e.count - count } : e))
  persist()
  return true
}

export const addGold = (amount: number): void => {
  if (amount > 0) addItem(GOLD_ID, amount)
  else if (amount < 0) removeItem(GOLD_ID, -amount)
}

/** Re-read from the (possibly cloud-hydrated) blob. */
export const reloadInventory = (): void => {
  inventory.value = load()
}

/** Test/debug helper. */
export const clearInventory = (): void => {
  inventory.value = []
  persist()
}
