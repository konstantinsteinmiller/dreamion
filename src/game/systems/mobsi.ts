import { ref } from 'vue'
import { getState, setState } from '@/use/useEpicState'
import { G2_MOBSI_KEY } from '@/keys'
import type { InvEntry } from './inventory'
import { addItem, countOf, removeItem } from './inventory'
import { itemDef, migrateItemId } from '../data/items'
import { partyShareGold } from './party'
import { partyRaidLootActive } from './partyScene'

/**
 * MOBSI state layer — Gothic's interactive-object state machines reduced to
 * their S0 (closed/locked) / S1 (open) gameplay states (design doc
 * "Interactive World Objects"). Covers chests and doors in P2; later phases
 * add usable stations (beds, anvils…) on the same registry.
 *
 * Persistence: one `g2_mobsi` record — id → { unlocked, open, loot }. Loot
 * is materialized from the def on first access so already-looted chests
 * stay empty across reloads.
 */

export interface LockDef {
  /** LR pattern for lockpicking (e.g. "LRRL"); omit = not pickable. */
  sequence?: string
  /** Item id of the matching key; omit = no keyhole. */
  keyId?: string
}

export interface MobsiDef {
  id: string
  kind: 'chest' | 'door'
  lock?: LockDef
  loot?: InvEntry[]
}

interface MobsiState {
  unlocked: boolean
  open: boolean
  loot: InvEntry[]
}

type MobsiStore = Record<string, MobsiState>

const defs = new Map<string, MobsiDef>()

/** Migrate legacy (pre-prefix-rename) ids inside a persisted loot array
 *  forward, dropping anything still unresolvable and merging stacks that
 *  collapse onto the same id after migration (mirrors inventory.ts#load). */
const migrateLoot = (loot: InvEntry[]): InvEntry[] => {
  const out: InvEntry[] = []
  for (const e of loot) {
    if (!e || typeof e.id !== 'string' || typeof e.count !== 'number' || e.count <= 0) continue
    const id = migrateItemId(e.id)
    if (!itemDef(id)) continue
    const existing = out.find((x) => x.id === id)
    if (existing) existing.count += e.count
    else out.push({ id, count: e.count })
  }
  return out
}

const load = (): MobsiStore => {
  const raw = getState<MobsiStore>(G2_MOBSI_KEY, {})
  if (!raw || typeof raw !== 'object') return {}
  const out: MobsiStore = {}
  for (const [id, st] of Object.entries(raw)) {
    out[id] = st && Array.isArray(st.loot) ? { ...st, loot: migrateLoot(st.loot) } : st
  }
  return out
}

export const mobsiStore = ref<MobsiStore>(load())

const persist = (): void => {
  setState(G2_MOBSI_KEY, mobsiStore.value)
}

/** Register (or re-register on scene mount) a MOBSI definition. Existing
 *  persisted state wins; otherwise the initial state comes from the def.
 *  Pass `fresh` for EPHEMERAL mobsis (e.g. monster corpses) whose id is reused
 *  across visits — they must reset their loot each time rather than inherit a
 *  previously-looted empty state. */
export const defineMobsi = (def: MobsiDef, fresh = false): void => {
  defs.set(def.id, def)
  if (fresh || !mobsiStore.value[def.id]) {
    mobsiStore.value = {
      ...mobsiStore.value,
      [def.id]: {
        unlocked: !def.lock,
        open: false,
        loot: (def.loot ?? []).map((e) => ({ ...e }))
      }
    }
    persist()
  }
}

export const mobsiState = (id: string): MobsiState | undefined => mobsiStore.value[id]
export const mobsiDef = (id: string): MobsiDef | undefined => defs.get(id)

const patch = (id: string, p: Partial<MobsiState>): void => {
  const cur = mobsiStore.value[id]
  if (!cur) return
  mobsiStore.value = { ...mobsiStore.value, [id]: { ...cur, ...p } }
  persist()
}

export type OpenAttempt =
  | { kind: 'opened' }
  | { kind: 'closed' } // toggled shut (doors)
  | { kind: 'lockedNeedsKey' }
  | { kind: 'lockedPickable' }
  | { kind: 'unlockedWithKey' }

/** Try to use a MOBSI: unlocked ones toggle open/closed; locked ones try
 *  the matching key from the inventory first, else report how they can be
 *  opened (pickable → the UI starts the lockpick minigame). */
export const tryOpenMobsi = (id: string): OpenAttempt => {
  const def = defs.get(id)
  const st = mobsiStore.value[id]
  if (!def || !st) return { kind: 'lockedNeedsKey' }
  if (st.unlocked) {
    const open = !st.open
    patch(id, { open })
    return { kind: open ? 'opened' : 'closed' }
  }
  if (def.lock?.keyId && countOf(def.lock.keyId) > 0) {
    patch(id, { unlocked: true, open: true })
    return { kind: 'unlockedWithKey' }
  }
  if (def.lock?.sequence) return { kind: 'lockedPickable' }
  return { kind: 'lockedNeedsKey' }
}

/** Called by the lockpick minigame on success. */
export const unlockMobsi = (id: string): void => {
  patch(id, { unlocked: true, open: true })
}

/**
 * Stable MOBSI id for a PLACED chest, keyed by prop + rounded position. A
 * placement's runtime interactable id (`edit-7`, `house-furn-3`) is minted
 * fresh every reload, so a chest's STORED contents must hang off something
 * position-stable instead — this is that key. Two chests can't share a spot
 * (their colliders would overlap), so it's unique.
 */
export const chestMobsiId = (propId: string, x: number, z: number): string =>
  `chest@${propId}@${Math.round(x * 100) / 100}@${Math.round(z * 100) / 100}`

/** Overwrite a chest's contents outright (the LevelEditor fill tool). Registers
 *  the mobsi if new; always resets its runtime loot to `loot`. */
export const setChestContents = (id: string, loot: InvEntry[]): void => {
  defineMobsi({ id, kind: 'chest', loot }, true)
}

/** Take one loot stack out of a chest into the inventory. */
export const takeLoot = (id: string, itemId: string): boolean => {
  const st = mobsiStore.value[id]
  const entry = st?.loot.find((e) => e.id === itemId)
  if (!st || !entry) return false
  addItem(entry.id, entry.count)
  patch(id, { loot: st.loot.filter((e) => e.id !== itemId) })
  return true
}

/** Withdraw up to `count` of one chest stack into the inventory (partial take
 *  for the deposit/withdraw storage UI). */
export const withdrawLoot = (id: string, itemId: string, count = 1): boolean => {
  const st = mobsiStore.value[id]
  const entry = st?.loot.find((e) => e.id === itemId)
  if (!st || !entry || count <= 0) return false
  const n = Math.min(count, entry.count)
  if (n <= 0) return false
  // RAID gold splits across the party: the full stack leaves the chest, the
  // player pockets his share — the companions "carry" the rest. Dungeon-only
  // (partyRaidLootActive), so town storage chests are never tithed.
  const credited = itemId === 'itmi_gold' && partyRaidLootActive() ? partyShareGold(n) : n
  addItem(itemId, credited)
  const loot = st.loot
    .map((e) => (e.id === itemId ? { ...e, count: e.count - n } : e))
    .filter((e) => e.count > 0)
  patch(id, { loot })
  return true
}

/** Move up to `count` of an owned item from the inventory INTO the chest. Only
 *  relocates items the player already holds — never conjures anything (that is
 *  the LevelEditor's `setChestContents`, an owner-only tool). */
export const depositLoot = (id: string, itemId: string, count = 1): boolean => {
  const st = mobsiStore.value[id]
  if (!st || count <= 0) return false
  const n = Math.min(count, countOf(itemId))
  if (n <= 0 || !removeItem(itemId, n)) return false
  const has = st.loot.some((e) => e.id === itemId)
  const loot = has
    ? st.loot.map((e) => (e.id === itemId ? { ...e, count: e.count + n } : e))
    : [...st.loot, { id: itemId, count: n }]
  patch(id, { loot })
  return true
}

export const takeAllLoot = (id: string): number => {
  const st = mobsiStore.value[id]
  if (!st) return 0
  let taken = 0
  for (const entry of st.loot) {
    // same raid-gold tithe as withdrawLoot — the party splits found coin
    const credited = entry.id === 'itmi_gold' && partyRaidLootActive() ? partyShareGold(entry.count) : entry.count
    addItem(entry.id, credited)
    taken += 1
  }
  patch(id, { loot: [] })
  return taken
}

export const reloadMobsi = (): void => {
  mobsiStore.value = load()
}

/** Test/debug helper. */
export const __resetMobsi = (): void => {
  mobsiStore.value = {}
  defs.clear()
  persist()
}
