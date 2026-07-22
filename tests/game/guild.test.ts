// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest'
import * as guild from '@/game/systems/guild'
import { addItem, countOf } from '@/game/systems/inventory'
import { buildChallenge } from '@/dream/dungeonWorld'
import { clockDay } from '@/game/clock'

/** Earn guild points by clearing kill bounties across successive days until the
 *  target is met (the board refreshes daily). */
const earnPoints = (target: number): void => {
  let guard = 0
  while (guild.guildPoints.value < target && guard++ < 80) {
    clockDay.value++
    guild.refreshBoard()
    const b = guild.availableBounties.value.find((x) => x.type === 'kill' && guild.canAcceptMore.value)
    if (!b) continue
    guild.acceptBounty(b.id)
    for (let i = 0; i < b.need; i++) guild.recordKill(b.target)
    guild.turnInBounty(b.id)
  }
}

describe('adventurers guild', () => {
  beforeEach(() => guild.__resetGuild())

  it('starts at rank F with no points', () => {
    expect(guild.guildRank.value).toBe('F')
    expect(guild.guildPoints.value).toBe(0)
    expect(guild.canRankUp.value).toBe(false)
  })

  it('rolls a daily board of bounties', () => {
    guild.refreshBoard()
    expect(guild.availableBounties.value.length).toBeGreaterThan(0)
  })

  it('accepts a kill bounty, tracks kills and turns it in for points', () => {
    guild.refreshBoard()
    const kill = guild.availableBounties.value.find((b) => b.type === 'kill')!
    expect(kill).toBeTruthy()
    guild.acceptBounty(kill.id)
    expect(guild.activeBounties.value.some((b) => b.id === kill.id)).toBe(true)
    expect(guild.turnInBounty(kill.id)).toBeNull() // not complete yet
    for (let i = 0; i < kill.need; i++) guild.recordKill(kill.target)
    const r = guild.turnInBounty(kill.id)
    expect(r).not.toBeNull()
    expect(guild.guildPoints.value).toBe(kill.points)
    expect(guild.activeBounties.value.length).toBe(0)
  })

  it('only advances the bounty whose target was killed', () => {
    guild.refreshBoard()
    const kill = guild.availableBounties.value.find((b) => b.type === 'kill')!
    guild.acceptBounty(kill.id)
    guild.recordKill('someOtherKind')
    expect(guild.bountyProgress(guild.activeBounties.value[0]!).have).toBe(0)
    guild.recordKill(kill.target)
    expect(guild.bountyProgress(guild.activeBounties.value[0]!).have).toBe(1)
  })

  it('gather bounty consumes the items on turn-in', () => {
    guild.refreshBoard()
    const g = guild.availableBounties.value.find((b) => b.type === 'gather')!
    guild.acceptBounty(g.id)
    expect(guild.turnInBounty(g.id)).toBeNull() // no items yet
    addItem(g.target, g.need)
    expect(guild.turnInBounty(g.id)).not.toBeNull()
    expect(countOf(g.target)).toBe(0) // consumed
  })

  it('board holds 8–15 bounties incl. a gather safety net + a kill', () => {
    guild.refreshBoard()
    const board = guild.availableBounties.value
    expect(board.length).toBeGreaterThanOrEqual(8)
    expect(board.length).toBeLessThanOrEqual(15)
    expect(board.filter((b) => b.type === 'gather').length).toBeGreaterThanOrEqual(2) // always-doable safety net
    expect(board.some((b) => b.type === 'kill')).toBe(true)
  })

  it('roaming refresh swaps non-accepted bounties but keeps accepted ones', () => {
    guild.refreshBoard()
    const first = guild.availableBounties.value[0]!
    guild.acceptBounty(first.id)
    const before = guild.guild.value.board.map((b) => b.id)
    guild.refreshSomeBounties(3)
    const after = guild.guild.value.board
    expect(after.length).toBe(before.length) // board size preserved
    expect(after.some((b) => b.id === first.id)).toBe(true) // the accepted bounty is untouched
    expect(after.filter((b) => !before.includes(b.id)).length).toBeGreaterThan(0) // genuinely new quests appeared
  })

  it('caps active bounties at 3', () => {
    guild.refreshBoard()
    for (const b of guild.availableBounties.value) guild.acceptBounty(b.id)
    expect(guild.activeBounties.value.length).toBe(3)
    expect(guild.canAcceptMore.value).toBe(false)
  })

  it('gates rank-up behind points, then a cleared challenge', () => {
    expect(guild.canRankUp.value).toBe(false)
    earnPoints(guild.RANK_THRESHOLDS[1]!)
    expect(guild.guildPoints.value).toBeGreaterThanOrEqual(guild.RANK_THRESHOLDS[1]!)
    expect(guild.canRankUp.value).toBe(true)
    const ch = guild.startRankup()
    expect(ch).toEqual({ type: 'beast', tier: 1 }) // first rank-up trial — the easiest den (see RANKUP_CHALLENGES)
    expect(guild.completeRankup()).toBe(true)
    expect(guild.guildRank.value).toBe('E')
    expect(guild.rankupInProgress.value).toBe(0)
  })
})

describe('guild rank-up challenge worlds', () => {
  for (const type of ['labyrinth', 'bandit', 'beast'] as const) {
    it(`builds a completable ${type} challenge (monsters, boss, exit)`, () => {
      const w = buildChallenge(type, 2)
      expect(w.monsters.length).toBeGreaterThan(3)
      expect(w.monsters.some((m) => m.id === 'boss')).toBe(true)
      expect(w.exit).toBeTruthy()
      expect(w.entrance).toBeTruthy()
      expect(w.hazards.length).toBe(0)
    })
  }
})
