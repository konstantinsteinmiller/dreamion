import { getState, setState } from '@/use/useEpicState'
import { G2_DUNGEON_KILLS_KEY } from '@/keys'
import { clockDay } from '../clock'

/**
 * Dungeon monster respawn — the anti-farming rule.
 *
 * Historically every descent repopulated a floor fully, so a player could grind
 * the same easy monsters indefinitely by walking out and back in. Now a slain
 * monster STAYS dead for the rest of the in-game day, and EVERY floor
 * repopulates to its default monster count at midnight — i.e. once the world
 * clock rolls to a new day, all recorded kills are wiped. So you can clear a
 * floor and it stays cleared until the next midnight, but you can never farm the
 * same monsters twice in one day. Same `clockDay`-based timing `forageState.ts`
 * (herb regrow) and `mining.ts` (ore replenish) use.
 *
 * BOSSES are deliberately NOT tracked here (see DungeonScene) — they gate
 * progression and their arena doors/FSMs assume a fresh spawn each descent.
 */

interface KillSave {
  /** Set of `f${floor}:${monsterId}` slain SO FAR TODAY. */
  kills: Record<string, true>
  /** The in-game day these kills belong to; a newer `clockDay` wipes them. */
  day: number
}

const keyFor = (floor: number, id: string): string => `f${floor}:${id}`

const load = (): KillSave => {
  const raw = getState<Partial<KillSave> | null>(G2_DUNGEON_KILLS_KEY, null)
  if (raw && typeof raw === 'object' && raw.kills && typeof raw.day === 'number') {
    return { kills: { ...raw.kills }, day: raw.day }
  }
  return { kills: {}, day: clockDay.value }
}

let save: KillSave = load()
const persist = (): void => setState(G2_DUNGEON_KILLS_KEY, save)

/** Midnight repopulates EVERYTHING: the first read/write on a new day clears all
 *  kills so every floor comes back to its default count. Cheap + idempotent. */
const syncDay = (): void => {
  if (clockDay.value <= save.day) return
  save = { kills: {}, day: clockDay.value }
  persist()
}

/** Record a monster killed on `floor` — it stays dead until the next midnight. */
export const markMonsterKilled = (floor: number, id: string): void => {
  syncDay()
  save.kills[keyFor(floor, id)] = true
  persist()
}

/** True if this monster has already been slain today (so it must NOT respawn
 *  until midnight rolls the day over). */
export const isMonsterKilled = (floor: number, id: string): boolean => {
  syncDay()
  return keyFor(floor, id) in save.kills
}

/** Re-read after a quick-load / cloud hydrate (mirrors reloadForage). */
export const reloadDungeonKills = (): void => { save = load() }

/** Test/debug reset. */
export const __resetDungeonKills = (): void => { save = { kills: {}, day: clockDay.value }; persist() }
