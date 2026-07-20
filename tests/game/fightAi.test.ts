// @vitest-environment jsdom
import { describe, it, expect } from 'vitest'
import {
  decideMove,
  TACTIC_ROOKIE,
  TACTIC_MASTER,
  TACTIC_WOLF,
  moveDamageMult,
  type FightMove
} from '@/game/ai/fightAi'

/** P9 acceptance: the priority matrix and tactic weighting behave per the
 *  design doc (counter first, close-range tactic pick, group circling,
 *  mid/far closing, rookie-vs-master aggression gap). */

const base = { reach: 1.7, targetAttacking: false, allyAttacking: false, rng: Math.random }

describe('decision matrix priorities', () => {
  it('P1: counters when the target is attacking in reach', () => {
    const m = decideMove({ ...base, dist: 1, tactic: TACTIC_ROOKIE, targetAttacking: true, rng: () => 0 })
    expect(['parry', 'strafe']).toContain(m)
    // rookie always parries the counter
    expect(decideMove({ ...base, dist: 1, tactic: TACTIC_ROOKIE, targetAttacking: true, rng: () => 0.9 })).toBe('parry')
  })

  it('P2: picks from the tactic pool when in reach', () => {
    const m = decideMove({ ...base, dist: 1.2, tactic: TACTIC_MASTER, rng: () => 0 })
    expect(TACTIC_MASTER.moves).toContain(m)
  })

  it('P2: strafes to avoid crowding when an ally holds the attack token', () => {
    const m = decideMove({ ...base, dist: 1, tactic: TACTIC_MASTER, allyAttacking: true, rng: () => 0.1 })
    expect(m).toBe('strafe')
  })

  it('P3/P4: closes the gap when out of reach', () => {
    expect(decideMove({ ...base, dist: 5, tactic: TACTIC_MASTER })).toBe('close')
    expect(decideMove({ ...base, dist: 30, tactic: TACTIC_WOLF })).toBe('close')
  })

  it('P3: heavy-lunges instead of walking when a lunge is armed', () => {
    // same mid-range distance — armed → lunge, disarmed → plain close
    expect(decideMove({ ...base, dist: 5, tactic: TACTIC_WOLF, canLunge: true })).toBe('lunge')
    expect(decideMove({ ...base, dist: 5, tactic: TACTIC_WOLF, canLunge: false })).toBe('close')
  })
})

describe('tactic aggression gap (rookie vs master)', () => {
  const tally = (tacticMoves: FightMove[]): number => {
    // simulate 2000 in-reach decisions and count attacks
    let attacks = 0
    for (let i = 0; i < 2000; i++) {
      const m = decideMove({ ...base, dist: 1, tactic: { id: 'x', moves: tacticMoves }, rng: Math.random })
      if (m === 'attack' || m === 'whirl') attacks++
    }
    return attacks
  }

  it('master attacks far more often than rookie', () => {
    const rookieAttacks = tally(TACTIC_ROOKIE.moves)
    const masterAttacks = tally(TACTIC_MASTER.moves)
    expect(masterAttacks).toBeGreaterThan(rookieAttacks * 1.8)
  })
})

describe('move damage', () => {
  it('whirl hits harder than a normal attack', () => {
    expect(moveDamageMult('whirl')).toBeGreaterThan(moveDamageMult('attack'))
  })
  it('a heavy lunge deals +50% over a normal attack', () => {
    expect(moveDamageMult('lunge')).toBeCloseTo(moveDamageMult('attack') * 1.5)
  })
})
