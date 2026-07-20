// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest'
import { __resetEpicState, reloadEpicState, flushPersist } from '@/use/useEpicState'
import {
  defineVein, mineStep, veinState, reloadMining, __resetMining, isVeinDestroyed,
  HITS_PER_YIELD, REPLENISH_DAYS, ORE_ITEM, type OreKind
} from '@/game/systems/mining'
import { addItem, countOf, clearInventory } from '@/game/systems/inventory'
import { setClock } from '@/game/clock'

/**
 * Mining acceptance: repeated pickaxe swings, an ore every HITS_PER_YIELD hits,
 * and a seam that runs dry — plus the persistence contract (a worked-out vein
 * stays worked out across a reload).
 */

const rngRich = () => 0 // always rolls a RICH strike (the seam is spared)
const rngPlain = () => 0.999 // never rolls rich — the deterministic cadence

/** Swing `n` times, returning the last result. */
const swing = (id: string, n: number, rng = rngPlain) => {
  let last = mineStep(id, rng)
  for (let i = 1; i < n; i++) last = mineStep(id, rng)
  return last
}
/** Swings needed to break `n` ores out at the plain (non-rich) cadence. */
const swingsFor = (n: number): number => HITS_PER_YIELD * n

beforeEach(() => {
  __resetEpicState()
  __resetMining()
  clearInventory()
})

describe('mining — the swing cadence', () => {
  it('refuses to swing at all without a pickaxe, and leaves the seam untouched', () => {
    defineVein({ id: 'v1', kind: 'iron', yields: 2 })
    expect(mineStep('v1', rngPlain)).toEqual({ kind: 'noPick' })
    expect(veinState('v1')).toEqual({ hits: 0, remaining: 2 })
  })

  it('chips away for HITS_PER_YIELD-1 swings, then breaks an ore loose', () => {
    addItem('itmi_pickaxe')
    defineVein({ id: 'v1', kind: 'iron', yields: 2 })
    for (let h = 1; h < HITS_PER_YIELD; h++) {
      expect(mineStep('v1', rngPlain)).toEqual({ kind: 'progress', hits: h, needed: HITS_PER_YIELD })
    }
    expect(mineStep('v1', rngPlain)).toEqual({ kind: 'yield', itemId: 'itmi_ironOre', remaining: 1 })
    // the hit counter resets for the next ore
    expect(veinState('v1')).toEqual({ hits: 0, remaining: 1 })
  })

  it('yields the ore item matching the seam kind', () => {
    addItem('itmi_pickaxe')
    const kinds: OreKind[] = ['iron', 'gold', 'stone']
    for (const kind of kinds) {
      defineVein({ id: `v-${kind}`, kind, yields: 1 })
      expect(swing(`v-${kind}`, swingsFor(1))).toMatchObject({ kind: 'yield', itemId: ORE_ITEM[kind] })
    }
  })

  it('hands the ore to the CALLER — the logic layer never touches the inventory', () => {
    addItem('itmi_pickaxe')
    defineVein({ id: 'v1', kind: 'iron', yields: 2 })
    expect(swing('v1', swingsFor(1))).toMatchObject({ kind: 'yield', itemId: 'itmi_ironOre' })
    expect(countOf('itmi_ironOre')).toBe(0) // the scene does the addItem, not mineStep
  })
})

describe('mining — depletion', () => {
  it('runs dry after exactly `yields` ores and reports depleted thereafter', () => {
    addItem('itmi_pickaxe')
    defineVein({ id: 'v1', kind: 'gold', yields: 2 })
    expect(swing('v1', swingsFor(1))).toEqual({ kind: 'yield', itemId: 'itmi_goldOre', remaining: 1 })
    // the depleting strike also reports whether the node shattered — rngPlain
    // (0.999) never rolls under DESTROY_CHANCE, so it survives (destroyed: false)
    expect(swing('v1', swingsFor(1))).toEqual({ kind: 'yield', itemId: 'itmi_goldOre', remaining: 0, destroyed: false })
    expect(veinState('v1')?.remaining).toBe(0)
    // every further swing bounces off
    expect(mineStep('v1', rngPlain)).toEqual({ kind: 'depleted' })
    expect(mineStep('v1', rngPlain)).toEqual({ kind: 'depleted' })
  })

  it('an exhausted seam refuses even before the pickaxe check is relevant', () => {
    addItem('itmi_pickaxe')
    defineVein({ id: 'v1', kind: 'stone', yields: 1 })
    swing('v1', swingsFor(1))
    expect(mineStep('v1', rngPlain)).toEqual({ kind: 'depleted' })
  })

  it('an unregistered vein id reports depleted rather than throwing', () => {
    addItem('itmi_pickaxe')
    expect(mineStep('nope', rngPlain)).toEqual({ kind: 'depleted' })
  })
})

describe('mining — the rich-strike roll (injected rng)', () => {
  it('a RICH strike yields an ore without spending one of the seam’s yields', () => {
    addItem('itmi_pickaxe')
    defineVein({ id: 'v1', kind: 'iron', yields: 1 })
    expect(swing('v1', swingsFor(1), rngRich)).toEqual({ kind: 'yield', itemId: 'itmi_ironOre', remaining: 1 })
    // still full — a rich seam keeps giving
    expect(veinState('v1')?.remaining).toBe(1)
  })

  it('a PLAIN strike spends a yield — the rng is the only difference', () => {
    addItem('itmi_pickaxe')
    defineVein({ id: 'v1', kind: 'iron', yields: 1 })
    expect(swing('v1', swingsFor(1), rngPlain)).toEqual({ kind: 'yield', itemId: 'itmi_ironOre', remaining: 0, destroyed: false })
  })
})

describe('mining — persistence', () => {
  it('half-worked progress survives a reload', () => {
    addItem('itmi_pickaxe')
    defineVein({ id: 'v1', kind: 'iron', yields: 3 })
    mineStep('v1', rngPlain) // one swing in
    flushPersist()
    reloadEpicState()
    reloadMining()
    expect(veinState('v1')).toEqual({ hits: 1, remaining: 3 })
  })

  it('a mined-out seam stays mined out across a reload', () => {
    addItem('itmi_pickaxe')
    defineVein({ id: 'v1', kind: 'gold', yields: 1 })
    swing('v1', swingsFor(1))
    flushPersist()
    reloadEpicState()
    reloadMining()
    expect(veinState('v1')?.remaining).toBe(0)
    expect(mineStep('v1', rngPlain)).toEqual({ kind: 'depleted' })
  })
})

describe('mining — re-registration on scene mount', () => {
  it('re-defining a worked seam does NOT refill it (persisted state wins)', () => {
    addItem('itmi_pickaxe')
    defineVein({ id: 'v1', kind: 'iron', yields: 2 })
    swing('v1', swingsFor(2))
    expect(veinState('v1')?.remaining).toBe(0)
    // walking back into the floor re-registers every vein
    defineVein({ id: 'v1', kind: 'iron', yields: 2 })
    expect(veinState('v1')?.remaining).toBe(0)
  })

  it('`fresh` re-registration resets an EPHEMERAL seam to a full vein', () => {
    addItem('itmi_pickaxe')
    defineVein({ id: 'v1', kind: 'iron', yields: 2 })
    swing('v1', swingsFor(2))
    expect(veinState('v1')?.remaining).toBe(0)
    defineVein({ id: 'v1', kind: 'iron', yields: 2 }, true)
    expect(veinState('v1')).toEqual({ hits: 0, remaining: 2 })
    expect(mineStep('v1', rngPlain)).toEqual({ kind: 'progress', hits: 1, needed: HITS_PER_YIELD })
  })

  it('a partially-worked seam keeps its hit counter when re-registered', () => {
    addItem('itmi_pickaxe')
    defineVein({ id: 'v1', kind: 'stone', yields: 5 })
    mineStep('v1', rngPlain)
    defineVein({ id: 'v1', kind: 'stone', yields: 5 })
    expect(veinState('v1')).toEqual({ hits: 1, remaining: 5 })
  })
})

describe('mining — node lifecycle (destroy / replenish)', () => {
  // 0.3 is a PLAIN strike (>= RICH_STRIKE_CHANCE 0.15) that then rolls a DESTROY
  // (< DESTROY_CHANCE 0.5) on the depleting swing — deterministically shatters.
  const rngDestroy = () => 0.3
  beforeEach(() => { setClock(12, 0, 1) }) // a known start day

  it('a depleting seam that rolls under DESTROY_CHANCE shatters for good', () => {
    addItem('itmi_pickaxe')
    defineVein({ id: 'v1', kind: 'stone', yields: 1 })
    expect(swing('v1', swingsFor(1), rngDestroy)).toEqual({ kind: 'yield', itemId: 'itmi_stoneChunk', remaining: 0, destroyed: true })
    expect(isVeinDestroyed('v1')).toBe(true)
    // a shattered node never comes back, even after the replenish window
    setClock(12, 0, 1 + REPLENISH_DAYS + 1)
    defineVein({ id: 'v1', kind: 'stone', yields: 1 })
    expect(veinState('v1')?.remaining).toBe(0)
    expect(isVeinDestroyed('v1')).toBe(true)
  })

  it('a surviving seam replenishes ONCE after REPLENISH_DAYS, then always shatters', () => {
    addItem('itmi_pickaxe')
    defineVein({ id: 'v1', kind: 'iron', yields: 1 })
    // rngPlain (0.999) never rolls destroy → the seam survives, spent
    expect(swing('v1', swingsFor(1), rngPlain)).toMatchObject({ remaining: 0, destroyed: false })
    // too soon → re-registering does NOT refill it
    defineVein({ id: 'v1', kind: 'iron', yields: 1 })
    expect(veinState('v1')?.remaining).toBe(0)
    // REPLENISH_DAYS later → it grows back ONCE
    setClock(12, 0, 1 + REPLENISH_DAYS)
    defineVein({ id: 'v1', kind: 'iron', yields: 1 })
    expect(veinState('v1')?.remaining).toBe(1)
    expect(veinState('v1')?.replenished).toBe(true)
    // depleting the SECOND life always shatters — even on a plain (non-destroy) roll
    expect(swing('v1', swingsFor(1), rngPlain)).toMatchObject({ remaining: 0, destroyed: true })
    expect(isVeinDestroyed('v1')).toBe(true)
  })
})
