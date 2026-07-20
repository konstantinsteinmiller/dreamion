import { ref } from 'vue'
import { getState, setState } from '@/use/useEpicState'
import { G2_FORAGE_KEY } from '@/keys'
import { clockDay } from '../clock'

/**
 * Forage persistence — a picked herb/mushroom stays gone across reloads
 * instead of respawning every time the world rebuilds, and regrows on its
 * own after `FORAGE_REGROW_DAYS` in-game days. Keyed off the persisted world
 * clock (`clockDay`, itself already reload-proof — see `clock.ts`), the same
 * "id → state" idiom `lumber.ts`/`mining.ts` use for felled trees/worked
 * seams, just with a `pickedDay` timer instead of a hits/remaining counter.
 */

/** In-game days after picking before a forage spot regrows. */
export const FORAGE_REGROW_DAYS = 5

interface ForageState { pickedDay: number }
type ForageStore = Record<string, ForageState>

const load = (): ForageStore => {
  const raw = getState<ForageStore>(G2_FORAGE_KEY, {})
  return raw && typeof raw === 'object' ? raw : {}
}

export const forageStore = ref<ForageStore>(load())

const persist = (): void => {
  setState(G2_FORAGE_KEY, forageStore.value)
}

/** True if the forage spot at `id` is available to spawn/pick right now —
 *  never picked, or picked long enough ago to have regrown. */
export const isForageAvailable = (id: string): boolean => {
  const st = forageStore.value[id]
  if (!st) return true
  return clockDay.value >= st.pickedDay + FORAGE_REGROW_DAYS
}

/** Record that `id` was just picked, starting its regrow timer. */
export const pickForage = (id: string): void => {
  forageStore.value = { ...forageStore.value, [id]: { pickedDay: clockDay.value } }
  persist()
}

/** Re-read forage state from the (current) blob — quick-load / cloud hydrate. */
export const reloadForage = (): void => {
  forageStore.value = load()
}

/** Test/debug helper. */
export const __resetForage = (): void => {
  forageStore.value = {}
  persist()
}
