import { ref } from 'vue'
import { getState, setState } from '@/use/useEpicState'
import { G2_MOBSI_KEY } from '@/keys'
import type { InvEntry } from './inventory'
import { addItem, countOf } from './inventory'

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

const load = (): MobsiStore => {
  const raw = getState<MobsiStore>(G2_MOBSI_KEY, {})
  return raw && typeof raw === 'object' ? raw : {}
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

/** Take one loot stack out of a chest into the inventory. */
export const takeLoot = (id: string, itemId: string): boolean => {
  const st = mobsiStore.value[id]
  const entry = st?.loot.find((e) => e.id === itemId)
  if (!st || !entry) return false
  addItem(entry.id, entry.count)
  patch(id, { loot: st.loot.filter((e) => e.id !== itemId) })
  return true
}

export const takeAllLoot = (id: string): number => {
  const st = mobsiStore.value[id]
  if (!st) return 0
  let taken = 0
  for (const entry of st.loot) {
    addItem(entry.id, entry.count)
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
