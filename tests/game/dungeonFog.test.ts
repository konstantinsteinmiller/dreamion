// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest'
import {
  reveal,
  isExplored,
  exploredGrid,
  exploredFraction,
  flushFog,
  fogVersion,
  __resetFogMemory,
  FOG_KEY
} from '@/game/systems/dungeonFog'
import { __resetEpicState, getState } from '@/use/useEpicState'
import { floorMap } from '@/game/data/maps'

// floor 1 exists in the map registry with real world bounds
const FLOOR = 1
const bounds = floorMap(FLOOR)!.world
const cx = (bounds.x0 + bounds.x1) / 2
const cz = (bounds.z0 + bounds.z1) / 2

beforeEach(() => {
  __resetEpicState()
  __resetFogMemory()
})

describe('dungeonFog reveal / isExplored', () => {
  it('starts fully fogged', () => {
    expect(isExplored(FLOOR, cx, cz)).toBe(false)
    expect(exploredFraction(FLOOR)).toBe(0)
  })

  it('reveals a disc around the player and reports change', () => {
    const changed = reveal(FLOOR, cx, cz, 6)
    expect(changed).toBe(true)
    expect(isExplored(FLOOR, cx, cz)).toBe(true)
    // a point far outside the reveal radius stays hidden
    expect(isExplored(FLOOR, cx + 40, cz)).toBe(false)
  })

  it('does not report a change when re-revealing the same ground', () => {
    reveal(FLOOR, cx, cz, 6)
    const v = fogVersion()
    const changed = reveal(FLOOR, cx, cz, 6)
    expect(changed).toBe(false)
    expect(fogVersion()).toBe(v) // version only bumps on real growth
  })

  it('grows the explored fraction as the player moves', () => {
    reveal(FLOOR, cx, cz, 6)
    const before = exploredFraction(FLOOR)
    reveal(FLOOR, cx + 12, cz, 6)
    reveal(FLOOR, cx - 12, cz, 6)
    expect(exploredFraction(FLOOR)).toBeGreaterThan(before)
  })

  it('ignores unknown floors (e.g. challenge instances) without throwing', () => {
    expect(reveal(999, 0, 0, 6)).toBe(false)
    expect(isExplored(999, 0, 0)).toBe(false)
    expect(exploredGrid(999)).toBeNull()
  })
})

describe('dungeonFog persistence round-trip', () => {
  it('packs into the blob and rehydrates after memory is dropped', () => {
    reveal(FLOOR, cx, cz, 6)
    flushFog()
    // the blob now carries a base64 bitset for this floor
    const store = getState<Record<string, string>>(FOG_KEY, {})
    expect(typeof store[String(FLOOR)]).toBe('string')
    expect(store[String(FLOOR)]!.length).toBeGreaterThan(0)

    // drop the in-memory grid; a fresh load must recover the same explored cell
    __resetFogMemory()
    expect(isExplored(FLOOR, cx, cz)).toBe(true)
  })

  it('a fully wiped state is fully fogged again', () => {
    reveal(FLOOR, cx, cz, 6)
    flushFog()
    __resetEpicState()
    __resetFogMemory()
    expect(isExplored(FLOOR, cx, cz)).toBe(false)
  })
})
