import { ref } from 'vue'
import { getState, setState } from '@/use/useEpicState'
import { G2_MINING_KEY } from '@/keys'
import { countOf } from './inventory'
import { clockDay } from '../clock'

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
  /** An ore broke out. `remaining` = yields left in the seam afterwards.
   *  When `remaining` hits 0 the seam has just run dry — `destroyed` then tells
   *  the scene whether the node SHATTERS into rubble (true) or is left as a spent
   *  seam that may replenish once after {@link REPLENISH_DAYS} (false). */
  | { kind: 'yield'; itemId: string; remaining: number; destroyed?: boolean }
  /** The seam is already exhausted (or ran dry on this very swing). */
  | { kind: 'depleted' }
  /** No pickaxe in the inventory — the swing never happens. */
  | { kind: 'noPick' }

/** Swings needed to break one ore out of the rock. */
export const HITS_PER_YIELD = 3

/** In-game days a spent-but-not-destroyed seam takes to replenish (once). */
export const REPLENISH_DAYS = 10
/** Chance a seam SHATTERS (destroyed → rubble) the FIRST time it runs dry. If it
 *  survives, it replenishes once after {@link REPLENISH_DAYS}; the SECOND time it
 *  runs dry it is always destroyed. This caps how much a single node can ever
 *  yield, so ore can't be farmed indefinitely for gold. */
export const DESTROY_CHANCE = 0.5

/**
 * Chance that a yielding strike is RICH — the ore breaks free without using up
 * one of the seam's yields, so the vein lasts a little longer than its nominal
 * depth. Keeps mining from being perfectly countable (the design's "ore per
 * ~N hits") while leaving the cadence itself fixed and readable.
 */
export const RICH_STRIKE_CHANCE = 0.15

export const ORE_ITEM: Record<OreKind, string> = {
  iron: 'itmi_ironOre',
  gold: 'itmi_goldOre',
  stone: 'itmi_stoneChunk'
}

/** The tool the player must carry to mine at all (a TOOL, not a weapon — it is
 *  never equipped, only owned; same shape as `lockpick` / `torch`). */
export const PICKAXE_ITEM = 'itmi_pickaxe'

interface VeinState {
  /** Swings landed since the last ore broke loose (0 .. HITS_PER_YIELD-1). */
  hits: number
  /** Ores still in the seam; 0 = exhausted. */
  remaining: number
  /** Day the seam last ran dry (starts the replenish timer). Undefined while it
   *  still has ore or once it has been destroyed/replenished-and-cleared. */
  depletedDay?: number
  /** True once the seam has already come back for its ONE extra round — after
   *  which the next depletion always destroys it. */
  replenished?: boolean
  /** The node shattered into rubble: no more ore, ever, and no interactable. */
  destroyed?: boolean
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
  const cur = miningStore.value[def.id]
  if (fresh || !cur) {
    miningStore.value = {
      ...miningStore.value,
      [def.id]: { hits: 0, remaining: Math.max(0, def.yields) }
    }
    persist()
    return
  }
  // REPLENISH: a spent-but-not-destroyed seam that has never come back before
  // refills ONCE, {@link REPLENISH_DAYS} in-game days after it ran dry. Checked
  // on (re)register so it "grows back" between visits without a live timer.
  if (!cur.destroyed && !cur.replenished && cur.remaining <= 0 &&
      cur.depletedDay != null && clockDay.value >= cur.depletedDay + REPLENISH_DAYS) {
    patch(def.id, { hits: 0, remaining: Math.max(0, def.yields), replenished: true, depletedDay: undefined })
  }
}

export const veinState = (id: string): VeinState | undefined => miningStore.value[id]
export const veinDef = (id: string): VeinDef | undefined => defs.get(id)
/** The node has shattered — the scene draws rubble and registers no interactable. */
export const isVeinDestroyed = (id: string): boolean => !!miningStore.value[id]?.destroyed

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
  if (remaining <= 0) {
    // the seam just ran dry. First time: 50% shatter, else leave it to replenish
    // once. If it had ALREADY replenished, this second death always shatters.
    const destroyed = st.replenished ? true : rng() < DESTROY_CHANCE
    patch(id, { hits: 0, remaining: 0, destroyed, depletedDay: destroyed ? undefined : clockDay.value })
    return { kind: 'yield', itemId: ORE_ITEM[def.kind], remaining: 0, destroyed }
  }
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
