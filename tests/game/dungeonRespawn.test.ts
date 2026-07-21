// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest'
import { __resetEpicState } from '@/use/useEpicState'
import {
  markMonsterKilled, isMonsterKilled, reloadDungeonKills, __resetDungeonKills
} from '@/game/systems/dungeonRespawn'
import { setClock } from '@/game/clock'

/**
 * Anti-farming respawn contract: a slain dungeon monster stays dead for the
 * rest of the in-game day; at midnight EVERY floor repopulates to its default
 * count (all kills wiped). Persisted, so it survives a reload within the day.
 */

beforeEach(() => {
  __resetEpicState()
  setClock(12, 0, 1) // a known start day
  __resetDungeonKills()
})

describe('dungeonRespawn — stay-dead within a day, all floors respawn at midnight', () => {
  it('a killed monster is recorded dead and does not respawn the same day', () => {
    expect(isMonsterKilled(3, 'm1')).toBe(false)
    markMonsterKilled(3, 'm1')
    expect(isMonsterKilled(3, 'm1')).toBe(true)
    expect(isMonsterKilled(3, 'm1')).toBe(true) // still the same day → stays dead
  })

  it('keys kills by floor AND id — same id on another floor is independent', () => {
    markMonsterKilled(3, 'm1')
    expect(isMonsterKilled(3, 'm1')).toBe(true)
    expect(isMonsterKilled(5, 'm1')).toBe(false)
  })

  it('at midnight EVERY floor repopulates — all kills clear', () => {
    // clear several monsters across many floors on day 1
    for (let f = 1; f <= 11; f++) { markMonsterKilled(f, 'm1'); markMonsterKilled(f, 'm2') }
    for (let f = 1; f <= 11; f++) expect(isMonsterKilled(f, 'm1')).toBe(true)
    // midnight → day 2: ALL floors back to default (nothing dead)
    setClock(12, 0, 2)
    for (let f = 1; f <= 11; f++) {
      expect(isMonsterKilled(f, 'm1')).toBe(false)
      expect(isMonsterKilled(f, 'm2')).toBe(false)
    }
  })

  it('multiple skipped days still just reset to default', () => {
    markMonsterKilled(3, 'm1')
    setClock(12, 0, 9) // jumped ahead a week
    expect(isMonsterKilled(3, 'm1')).toBe(false)
    // and a fresh kill on the new day stays dead through that day
    markMonsterKilled(3, 'm1')
    expect(isMonsterKilled(3, 'm1')).toBe(true)
  })

  it('persists across a reload within the same day', () => {
    markMonsterKilled(3, 'm7')
    reloadDungeonKills()
    expect(isMonsterKilled(3, 'm7')).toBe(true)
  })
})
