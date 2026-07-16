import { ref } from 'vue'
import { getState, setState } from '@/use/useEpicState'
import { G2_MINING_KEY } from '@/keys'
import { countOf } from './inventory'

/**
 * MINING state layer — Gothic-2's ore veins: you walk up to an exposed seam
 * with a pickaxe and swing at it. Every `HITS_PER_YIELD` swings breaks an ore
 * out of the rock; the seam runs dry after a fixed number of yields.
 *
 * Pure logic module (mirrors `lockpicking.ts`) — the swing animation, sounds,
 * toasts and mesh teardown all live above in the scene. A PARALLEL registry to
 * `mobsi.ts` rather than a widened `MobsiDef.kind`: veins have their own
 * hits/remaining state machine and nothing in the chest/door consumers wants
 * to know about them.
 *
 * Persistence: one `g2_mining` record — id → { hits, remaining }. A vein that
 * ran dry stays dry across reloads, and a half-worked one keeps its progress.
 */

export type OreKind = 'iron' | 'gold' | 'stone'

export interface VeinDef {
  id: string
  kind: OreKind
  /** How many ores the seam holds before it is exhausted. */
  yields: number
}

export type MineStepResult =
  /** The swing landed but no ore broke loose yet. */
  | { kind: 'progress'; hits: number; needed: number }
  /** An ore broke out. `remaining` = yields left in the seam afterwards. */
  | { kind: 'yield'; itemId: string; remaining: number }
  /** The seam is already exhausted (or ran dry on this very swing). */
  | { kind: 'depleted' }
  /** No pickaxe in the inventory — the swing never happens. */
  | { kind: 'noPick' }

/** Swings needed to break one ore out of the rock. */
export const HITS_PER_YIELD = 3

/**
 * Chance that a yielding strike is RICH — the ore breaks free without using up
 * one of the seam's yields, so the vein lasts a little longer than its nominal
 * depth. Keeps mining from being perfectly countable (the design's "ore per
 * ~N hits") while leaving the cadence itself fixed and readable.
 */
export const RICH_STRIKE_CHANCE = 0.15

export const ORE_ITEM: Record<OreKind, string> = {
  iron: 'ironOre',
  gold: 'goldOre',
  stone: 'stoneChunk'
}

/** The tool the player must carry to mine at all (a TOOL, not a weapon — it is
 *  never equipped, only owned; same shape as `lockpick` / `torch`). */
export const PICKAXE_ITEM = 'pickaxe'

interface VeinState {
  /** Swings landed since the last ore broke loose (0 .. HITS_PER_YIELD-1). */
  hits: number
  /** Ores still in the seam; 0 = exhausted. */
  remaining: number
}

type MiningStore = Record<string, VeinState>

const defs = new Map<string, VeinDef>()

const load = (): MiningStore => {
  const raw = getState<MiningStore>(G2_MINING_KEY, {})
  return raw && typeof raw === 'object' ? raw : {}
}

export const miningStore = ref<MiningStore>(load())

const persist = (): void => {
  setState(G2_MINING_KEY, miningStore.value)
}

/** Register (or re-register on scene mount) an ore vein. Existing persisted
 *  state wins, so a seam you already worked stays worked; otherwise the initial
 *  state comes from the def. Pass `fresh` for EPHEMERAL veins whose id is reused
 *  across visits (e.g. a regenerated challenge floor) — they must reset to a
 *  full seam each time rather than inherit a mined-out state. */
export const defineVein = (def: VeinDef, fresh = false): void => {
  defs.set(def.id, def)
  if (fresh || !miningStore.value[def.id]) {
    miningStore.value = {
      ...miningStore.value,
      [def.id]: { hits: 0, remaining: Math.max(0, def.yields) }
    }
    persist()
  }
}

export const veinState = (id: string): VeinState | undefined => miningStore.value[id]
export const veinDef = (id: string): VeinDef | undefined => defs.get(id)

const patch = (id: string, p: Partial<VeinState>): void => {
  const cur = miningStore.value[id]
  if (!cur) return
  miningStore.value = { ...miningStore.value, [id]: { ...cur, ...p } }
  persist()
}

/**
 * ONE pickaxe swing at a vein. Returns what the player sees this swing:
 * `noPick` (no tool), `depleted` (nothing left), `progress` (chipping away) or
 * `yield` (an ore broke out). The caller plays the swing + sound regardless of
 * `progress`/`yield` and only adds the item on `yield`.
 */
export const mineStep = (id: string, rng: () => number = Math.random): MineStepResult => {
  const def = defs.get(id)
  const st = miningStore.value[id]
  if (!def || !st) return { kind: 'depleted' }
  if (countOf(PICKAXE_ITEM) <= 0) return { kind: 'noPick' }
  if (st.remaining <= 0) return { kind: 'depleted' }

  const hits = st.hits + 1
  if (hits < HITS_PER_YIELD) {
    patch(id, { hits })
    return { kind: 'progress', hits, needed: HITS_PER_YIELD }
  }
  // an ore breaks loose — a RICH strike spares the seam one of its yields
  const rich = rng() < RICH_STRIKE_CHANCE
  const remaining = rich ? st.remaining : st.remaining - 1
  patch(id, { hits: 0, remaining })
  return { kind: 'yield', itemId: ORE_ITEM[def.kind], remaining }
}

export const reloadMining = (): void => {
  miningStore.value = load()
}

/** Test/debug helper. */
export const __resetMining = (): void => {
  miningStore.value = {}
  defs.clear()
  persist()
}
