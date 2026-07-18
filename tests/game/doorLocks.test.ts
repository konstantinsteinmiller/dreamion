import { describe, it, expect, beforeEach } from 'vitest'
import {
  DOOR_LOCK_START,
  DOOR_LOCK_END,
  GUILD_DOOR_LABEL,
  inLockWindow,
  isDoorLocked,
  markDoorPicked,
  resetPickedDoors,
  tickLockWindow,
  doorLockSequence
} from '@/game/systems/doorLocks'

/**
 * The night curfew (Gothic 2): 22:00–08:00 every town door locks for the
 * player and only lockpicking opens it — except the Adventurers' Guild hall,
 * which never closes. A picked door stays open until morning and relocks on
 * the NEXT 22:00 edge. These tests pin the pure window/exemption/reseed
 * logic; the scene wires it to doorRuntime + LockpickPanel.
 */
describe('night door locks', () => {
  beforeEach(() => {
    resetPickedDoors()
    tickLockWindow(12) // start each test outside the window with a known edge state
  })

  it('locks exactly at the 22:00 boundary and not a game-minute before', () => {
    // 21:xx (incl. 21:59 — the hour is what gates) → open as usual
    expect(isDoorLocked(21, 'door-3', 'Trader')).toBe(false)
    // 22:00 sharp → locked
    expect(isDoorLocked(DOOR_LOCK_START, 'door-3', 'Trader')).toBe(true)
  })

  it('unlocks exactly at the 08:00 boundary and not before', () => {
    // 07:xx (incl. 07:59) → still the night window
    expect(isDoorLocked(7, 'door-3', 'Trader')).toBe(true)
    // 08:00 sharp → daytime, free
    expect(isDoorLocked(DOOR_LOCK_END, 'door-3', 'Trader')).toBe(false)
  })

  it('spans midnight (23:00 and 03:00 are both inside the window)', () => {
    expect(inLockWindow(23)).toBe(true)
    expect(inLockWindow(0)).toBe(true)
    expect(inLockWindow(3)).toBe(true)
    expect(inLockWindow(12)).toBe(false)
  })

  it('never locks the Adventurers\' Guild hall door', () => {
    expect(isDoorLocked(23, 'door-14', GUILD_DOOR_LABEL)).toBe(false)
    expect(isDoorLocked(0, 'door-14', GUILD_DOOR_LABEL)).toBe(false)
    expect(isDoorLocked(7, 'door-14', GUILD_DOOR_LABEL)).toBe(false)
  })

  it('a picked door stays unlocked for the rest of the night', () => {
    expect(isDoorLocked(23, 'door-5', 'Tavern')).toBe(true)
    markDoorPicked('door-5')
    expect(isDoorLocked(23, 'door-5', 'Tavern')).toBe(false)
    expect(isDoorLocked(3, 'door-5', 'Tavern')).toBe(false) // past midnight too
    expect(isDoorLocked(23, 'door-6', 'Smithy')).toBe(true) // only THAT door
  })

  it('relocks picked doors on the next 22:00 edge (even across clock jumps)', () => {
    tickLockWindow(23) // night one
    markDoorPicked('door-5')
    expect(isDoorLocked(23, 'door-5', 'Tavern')).toBe(false)
    tickLockWindow(9) // morning — window over
    tickLockWindow(23) // night two (a sleep/debug jump straight to 23:00 counts)
    expect(isDoorLocked(23, 'door-5', 'Tavern')).toBe(true)
  })

  it('generates a deterministic per-door L/R sequence of 4–6 steps', () => {
    const a = doorLockSequence('door-3')
    expect(doorLockSequence('door-3')).toBe(a) // same door → same lock, forever
    expect(a).toMatch(/^[LR]{4,6}$/)
    // different doors overwhelmingly differ — check a spread of ids yields >1 pattern
    const all = new Set(Array.from({ length: 12 }, (_, i) => doorLockSequence(`door-${i}`)))
    expect(all.size).toBeGreaterThan(1)
  })
})
