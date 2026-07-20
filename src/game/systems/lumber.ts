import { ref } from 'vue'
import { getState, setState } from '@/use/useEpicState'
import { G2_LUMBER_KEY } from '@/keys'
import { countOf } from './inventory'

/**
 * LUMBER state layer — the woodcutter's half of `mining.ts`. You walk up to a
 * tree with a lumber axe and swing at it. Every `HITS_PER_STEM` strikes cuts one
 * stem piece out of the trunk; once the trunk's stems are spent the tree is
 * FELLED and all that is left is a stump.
 *
 * Deliberately a PARALLEL registry to `mining.ts` rather than a generalized
 * "resource node" abstraction: the two share a shape but nothing else, and the
 * one thing that would actually be shared (the hits/remaining machine) is four
 * lines. Copying it keeps each system readable on its own and lets the tuning
 * (`HITS_PER_STEM` vs `HITS_PER_YIELD`) diverge, which it already has — a tree
 * takes more work per piece than a seam.
 *
 * Pure logic module: the swing animation, sounds, toasts, the sprite→stump swap
 * and the prompt all live above in the scene.
 *
 * Persistence: one `g2_lumber` record — id → { hits, remaining }. A felled tree
 * stays felled across reloads, and a half-cut one keeps its progress.
 */

export type TreeKind = 'pine' | 'oak'

export interface TreeDef {
  id: string
  kind: TreeKind
  /** How many stem pieces the trunk holds before the tree comes down. */
  stems: number
}

export type ChopStepResult =
  /** The strike landed but no stem came free yet. */
  | { kind: 'progress'; hits: number; needed: number }
  /**
   * A stem piece came loose. `remaining` = stems left in the trunk afterwards;
   * `felled` is true on the strike that takes the LAST one — that is the strike
   * the scene turns the tree into a stump on.
   */
  | { kind: 'yield'; itemId: string; remaining: number; felled: boolean }
  /** The tree is already felled (or came down on this very strike). */
  | { kind: 'felled' }
  /** No lumber axe in the inventory — the strike never happens. */
  | { kind: 'noAxe' }

/**
 * Strikes needed to cut one stem piece out of a trunk. One more than mining's
 * HITS_PER_YIELD: a tree is a bigger job than chipping ore out of an exposed
 * seam, and the extra beat keeps a whole tree from falling in a few seconds.
 */
export const HITS_PER_STEM = 4

/**
 * Chance a strike hits SOUND wood — a clean split that frees a stem without
 * spending one of the trunk's stems, so a good tree gives a little more than its
 * nominal depth. Mining's RICH_STRIKE_CHANCE by another name; kept lower because
 * a tree holds more stems than a seam holds ores, so the same rate would stretch
 * a felling noticeably.
 */
export const SOUND_WOOD_CHANCE = 0.12

/** Every tree kind gives the same stem item — a stem is a stem. The kind drives
 *  the label and the trunk depth, not the drop. */
export const STEM_ITEM = 'itmi_woodStem'

/** The tool the player must carry to chop at all (a TOOL, not a weapon — it is
 *  never equipped, only owned; same shape as `pickaxe` / `lockpick` / `torch`). */
export const LUMBER_AXE_ITEM = 'itmi_lumberAxe'

interface TreeState {
  /** Strikes landed since the last stem came free (0 .. HITS_PER_STEM-1). */
  hits: number
  /** Stem pieces still in the trunk; 0 = felled. */
  remaining: number
}

type LumberStore = Record<string, TreeState>

const defs = new Map<string, TreeDef>()

const load = (): LumberStore => {
  const raw = getState<LumberStore>(G2_LUMBER_KEY, {})
  return raw && typeof raw === 'object' ? raw : {}
}

export const lumberStore = ref<LumberStore>(load())

const persist = (): void => {
  setState(G2_LUMBER_KEY, lumberStore.value)
}

/** Register (or re-register on scene mount) a choppable tree. Existing persisted
 *  state wins, so a tree you already worked stays worked; otherwise the initial
 *  state comes from the def. Pass `fresh` for EPHEMERAL trees whose id is reused
 *  across visits — they must reset to a whole tree each time rather than inherit
 *  a felled state. */
export const defineTree = (def: TreeDef, fresh = false): void => {
  defs.set(def.id, def)
  if (fresh || !lumberStore.value[def.id]) {
    lumberStore.value = {
      ...lumberStore.value,
      [def.id]: { hits: 0, remaining: Math.max(0, def.stems) }
    }
    persist()
  }
}

export const treeState = (id: string): TreeState | undefined => lumberStore.value[id]
export const treeDef = (id: string): TreeDef | undefined => defs.get(id)

const patch = (id: string, p: Partial<TreeState>): void => {
  const cur = lumberStore.value[id]
  if (!cur) return
  lumberStore.value = { ...lumberStore.value, [id]: { ...cur, ...p } }
  persist()
}

/**
 * ONE axe strike at a tree. Returns what the player sees this strike: `noAxe`
 * (no tool), `felled` (nothing left standing), `progress` (biting into the
 * trunk) or `yield` (a stem piece came loose). The caller plays the swing +
 * sound regardless of `progress`/`yield`, only adds the item on `yield`, and
 * swaps the tree for a stump when `yield.felled` (or on `felled`).
 */
export const chopStep = (id: string, rng: () => number = Math.random): ChopStepResult => {
  const def = defs.get(id)
  const st = lumberStore.value[id]
  if (!def || !st) return { kind: 'felled' }
  if (countOf(LUMBER_AXE_ITEM) <= 0) return { kind: 'noAxe' }
  if (st.remaining <= 0) return { kind: 'felled' }

  const hits = st.hits + 1
  if (hits < HITS_PER_STEM) {
    patch(id, { hits })
    return { kind: 'progress', hits, needed: HITS_PER_STEM }
  }
  // a stem splits off — a SOUND-WOOD strike spares the trunk one of its stems
  const sound = rng() < SOUND_WOOD_CHANCE
  const remaining = sound ? st.remaining : st.remaining - 1
  patch(id, { hits: 0, remaining })
  return { kind: 'yield', itemId: STEM_ITEM, remaining, felled: remaining <= 0 }
}

export const reloadLumber = (): void => {
  lumberStore.value = load()
}

/** Test/debug helper. */
export const __resetLumber = (): void => {
  lumberStore.value = {}
  defs.clear()
  persist()
}
