/**
 * Night door locks — Gothic 2's town curfew. Between 22:00 and 08:00 every
 * town building door is LOCKED for the player and can only be opened by
 * lockpicking (the existing G2 L/R minigame). The Adventurers' Guild hall
 * is the one exception — the guild never closes.
 *
 * Scope: the PLAYER only. NPC routines pass doors via the scene's auto-open
 * proximity tick, which never consults this module — townsfolk keep walking
 * to the tavern and their homes at 22:00 exactly as before.
 *
 * A successfully picked door stays unlocked for the REST of that night; the
 * picked set is cleared on the next entry into the lock window (the following
 * 22:00), so every door relocks each night. Pure logic — testable without a
 * scene.
 */

/** Locks engage at 22:00 town time… */
export const DOOR_LOCK_START = 22
/** …and release at 08:00 (also the boundary where picked doors reset). */
export const DOOR_LOCK_END = 8

/** The guild hall door's builder label — the guild never closes. Labels are
 *  stable across world rebuilds (door ids are order-dependent). */
export const GUILD_DOOR_LABEL = 'Adventurers Guild'

/** True while the curfew window is active (22:00 ≤ t < 08:00, spanning midnight). */
export const inLockWindow = (hour: number): boolean => hour >= DOOR_LOCK_START || hour < DOOR_LOCK_END

// doors the player picked open THIS night — they stay unlocked until morning
const picked = new Set<string>()
let wasInWindow: boolean | null = null

/** Mark a door as picked — it stays unlockable/openable until 08:00. */
export const markDoorPicked = (doorId: string): void => { picked.add(doorId) }

/** Forget all picked doors (used by tests and the nightly relock edge). */
export const resetPickedDoors = (): void => { picked.clear() }

/** Call every sim tick with the current hour: on the EDGE into the lock
 *  window (22:00, however the clock got there — ticking, sleeping, debug
 *  jumps) all previously picked doors relock. */
export const tickLockWindow = (hour: number): void => {
  const now = inLockWindow(hour)
  if (now && wasInWindow === false) picked.clear()
  wasInWindow = now
}

/** Is this door locked for the player right now? (Guild door: never. A door
 *  picked earlier tonight: no. Daytime: no.) */
export const isDoorLocked = (hour: number, doorId: string, label: string): boolean =>
  inLockWindow(hour) && label !== GUILD_DOOR_LABEL && !picked.has(doorId)

/**
 * Deterministic per-door lock pattern — 4–6 L/R steps seeded from the door
 * id (FNV-1a hash → mulberry32 stream), mirroring how dungeon chests get a
 * seeded sequence from the floor rng. Same door → same pattern, forever.
 */
export const doorLockSequence = (doorId: string): string => {
  let h = 2166136261 >>> 0
  for (let i = 0; i < doorId.length; i++) {
    h ^= doorId.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  let s = h >>> 0
  const rnd = (): number => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  const len = 4 + Math.floor(rnd() * 3) // 4..6 steps — house doors, not vault chests
  return Array.from({ length: len }, () => (rnd() < 0.5 ? 'L' : 'R')).join('')
}
