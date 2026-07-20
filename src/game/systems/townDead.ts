import { getState, setState } from '@/use/useEpicState'
import { DREAM_NPC_DEAD_KEY } from '@/keys'

/**
 * Town NPC death registry. When the player kills a townsperson the id is
 * recorded here and PERSISTED, so a reload (or hot-reload during testing) finds
 * the slain NPC still dead — the scene skips spawning it as a living agent
 * rather than resurrecting it. Previously death was live-only state on the
 * combat target, so every refresh brought murdered NPCs back to life (and, with
 * an unpaid fine on the books, straight back to attacking the player).
 *
 * Keyed by the NPC's stable spawn id (NpcSpot.id). Monsters use their own
 * per-visit spawn and are intentionally NOT tracked here — the dungeon
 * repopulates each descent.
 */

const load = (): Set<string> => {
  const raw = getState<string[]>(DREAM_NPC_DEAD_KEY, [])
  return new Set(Array.isArray(raw) ? raw : [])
}

let dead = load()

/** Re-read from storage (after a save load / debug reset). */
export const reloadTownDead = (): void => { dead = load() }

/** True if this town NPC was killed in a previous life of the scene. */
export const isTownNpcDead = (id: string): boolean => dead.has(id)

/** Record a town NPC as dead-for-good and persist it. */
export const markTownNpcDead = (id: string): void => {
  if (dead.has(id)) return
  dead.add(id)
  setState(DREAM_NPC_DEAD_KEY, [...dead])
}

/** All persisted dead ids (scene reads this to place corpses on load). */
export const deadTownNpcs = (): string[] => [...dead]

/** Test/debug helper — clear the graveyard. */
export const __resetTownDead = (): void => {
  dead = new Set()
  setState(DREAM_NPC_DEAD_KEY, [])
}
