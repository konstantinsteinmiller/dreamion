import { ref } from 'vue'
import { getState, setState } from '@/use/useEpicState'
import { DREAM_DUNGEON_KEY } from '@/keys'

/** How many dungeon floors exist. */
export const MAX_FLOOR = 11

const load = (): number => {
  const raw = getState<number>(DREAM_DUNGEON_KEY, 1)
  return typeof raw === 'number' && raw >= 1 ? Math.min(raw, MAX_FLOOR) : 1
}

/** The deepest floor the player has reached — where the Scroll of Return
 *  drops them so they don't have to re-clear shallower floors. */
export const deepestFloor = ref<number>(load())

export const recordFloor = (floor: number): void => {
  if (floor > deepestFloor.value) {
    deepestFloor.value = floor
    setState(DREAM_DUNGEON_KEY, floor)
  }
}

export const reloadDungeonProgress = (): void => { deepestFloor.value = load() }
