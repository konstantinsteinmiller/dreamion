// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest'
import {
  GAME_DAY_REAL_MINUTES,
  tickClock,
  setClock,
  clockHour,
  clockMinute,
  clockDay,
  isNight
} from '@/game/clock'

/**
 * The day/night cycle length. A whole game day must pass in
 * GAME_DAY_REAL_MINUTES real minutes at ×1 (24 → one real minute per game
 * hour). Routines key off `clock:hour` edges, never real-time, so this rate
 * is free to retune — these tests pin the arithmetic, not a routine.
 */
describe('clock cycle length', () => {
  beforeEach(() => setClock(0, 0, 0))

  it('is configured to 24 real minutes per game day', () => {
    expect(GAME_DAY_REAL_MINUTES).toBe(24)
  })

  it('advances one game hour per real minute', () => {
    setClock(0, 0, 0)
    tickClock(60) // 60 real seconds
    expect(clockHour.value).toBe(1)
    expect(clockMinute.value).toBe(0)
  })

  it('completes exactly one day in GAME_DAY_REAL_MINUTES real minutes', () => {
    setClock(0, 0, 0)
    tickClock(GAME_DAY_REAL_MINUTES * 60)
    expect(clockDay.value).toBe(1)
    expect(clockHour.value).toBe(0)
    expect(clockMinute.value).toBe(0)
  })

  it('flags the 22:00–06:00 night window (monster sleep / reduced perception)', () => {
    setClock(23); expect(isNight()).toBe(true)
    setClock(3); expect(isNight()).toBe(true)
    setClock(12); expect(isNight()).toBe(false)
    setClock(21); expect(isNight()).toBe(false)
    setClock(22); expect(isNight()).toBe(true)
  })
})
