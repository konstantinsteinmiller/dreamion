import { ref } from 'vue'
import { getState, setState } from '@/use/useEpicState'
import { DREAM_POIS_KEY } from '@/keys'

/**
 * Player-placed points of interest — named markers dropped in the world (L)
 * to give directions, deleted by focusing them and pressing X. Stored per
 * world id so town markers don't leak into other scenes, persisted in the
 * single save blob.
 */
export interface Poi { id: string; world: string; name: string; x: number; y: number; z: number }

const load = (): Poi[] => {
  const raw = getState<Poi[]>(DREAM_POIS_KEY, [])
  return Array.isArray(raw) ? raw : []
}

export const pois = ref<Poi[]>(load())

const persist = (): void => setState(DREAM_POIS_KEY, pois.value)

let seq = 0
export const placePoi = (world: string, x: number, y: number, z: number, name: string): Poi => {
  const poi: Poi = { id: `poi_${Date.now()}_${seq++}`, world, name, x, y, z }
  pois.value = [...pois.value, poi]
  persist()
  return poi
}

export const renamePoi = (id: string, name: string): void => {
  pois.value = pois.value.map((p) => (p.id === id ? { ...p, name } : p))
  persist()
}

export const removePoi = (id: string): void => {
  pois.value = pois.value.filter((p) => p.id !== id)
  persist()
}

export const poisForWorld = (world: string): Poi[] => pois.value.filter((p) => p.world === world)

export const reloadPois = (): void => { pois.value = load() }
