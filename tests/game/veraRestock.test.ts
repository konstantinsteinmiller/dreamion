// @vitest-environment jsdom
/**
 * Alchemist Vera's bespoke daily-brew + rank-gated restock (systems/trade.ts).
 * She tops up on trade-open, once per new in-game DAY: minor herbs to a fresh
 * 5–12, top-tier roots to 2–3, essences +10/day (cap 30), stronger potions on a
 * smaller cap; guild-rank milestones (C/B/A/SS) grant one-time elixir bonuses.
 */
import { describe, it, expect, beforeEach } from 'vitest'
import { __resetEpicState, getState, setState } from '@/use/useEpicState'
import { G2_MERCHANTS_KEY } from '@/keys'
import { veraRestock, __resetMerchants, startTrade, merchantOffer } from '@/game/systems/trade'
import { clockDay } from '@/game/clock'
import { guild, __resetGuild } from '@/game/systems/guild'

const stock = (): Record<string, number> => {
  const all = getState<Record<string, Array<{ id: string; count: number }>>>(G2_MERCHANTS_KEY, {})
  const out: Record<string, number> = {}
  for (const e of all.alchemist ?? []) out[e.id] = e.count
  return out
}
const setDay = (d: number): void => { clockDay.value = d }
const setRank = (idx: number): void => { guild.value = { ...guild.value, rankIdx: idx } }

describe('Vera daily + rank restock', () => {
  beforeEach(() => {
    __resetEpicState()
    __resetMerchants()
    __resetGuild()
    setDay(1)
    setRank(0)
  })

  it('the first open of a day gathers minor herbs to 5–12 and roots to 2–3', () => {
    veraRestock()
    const s = stock()
    for (const id of ['itfo_healPlant', 'itfo_healHerb', 'itfo_manaNettle', 'itfo_manaHerb', 'itfo_swiftLeaf', 'itfo_herb']) {
      expect(s[id], id).toBeGreaterThanOrEqual(5)
      expect(s[id], id).toBeLessThanOrEqual(12)
    }
    for (const id of ['itfo_healRoot', 'itfo_manaRoot']) {
      expect(s[id], id).toBeGreaterThanOrEqual(2)
      expect(s[id], id).toBeLessThanOrEqual(3)
    }
    // legendary King's Sorrel is NOT part of the daily gather (stays at its 1 seed)
    expect(s['itfo_kingsSorrel']).toBe(1)
  })

  it('keeps empty flasks at a daily floor of 20 (never hard-locks alchemy)', () => {
    veraRestock()
    expect(stock()['itmi_flask']).toBe(20) // topped from the base stock to the floor
    // simulate the player buying her down to 3 in one day, then a new day arrives
    const raw = getState<Record<string, Array<{ id: string; count: number }>>>(G2_MERCHANTS_KEY, {})
    raw.alchemist!.find((e) => e.id === 'itmi_flask')!.count = 3
    setState(G2_MERCHANTS_KEY, raw)
    setDay(2); veraRestock()
    expect(stock()['itmi_flask']).toBe(20) // replenished back up to the floor
  })

  it('never REDUCES a flask stock already above the floor', () => {
    const raw = getState<Record<string, Array<{ id: string; count: number }>>>(G2_MERCHANTS_KEY, {})
    // materialize + set a fat stock, then a new day must leave it untouched
    veraRestock()
    const raw2 = getState<Record<string, Array<{ id: string; count: number }>>>(G2_MERCHANTS_KEY, {})
    raw2.alchemist!.find((e) => e.id === 'itmi_flask')!.count = 40
    setState(G2_MERCHANTS_KEY, raw2)
    setDay(3); veraRestock()
    expect(stock()['itmi_flask']).toBe(40)
    void raw
  })

  it('brews +10 essences/day up to a max of 30, and re-opening the SAME day is a no-op', () => {
    veraRestock() // day 1: def has 4 → +10 = 14
    expect(stock()['itpo_potionHp']).toBe(14)
    veraRestock() // same day → unchanged
    expect(stock()['itpo_potionHp']).toBe(14)
    setDay(2); veraRestock() // 24
    setDay(3); veraRestock() // 34 → capped 30
    expect(stock()['itpo_potionHp']).toBe(30)
    expect(stock()['itpo_potionMana']).toBe(30)
  })

  it('stocks stronger potions on smaller caps (extracts 12, big 6)', () => {
    for (let d = 1; d <= 6; d++) { setDay(d); veraRestock() }
    const s = stock()
    expect(s['itpo_extractHp']).toBe(12)
    expect(s['itpo_extractMana']).toBe(12)
    expect(s['itpo_potionHpBig']).toBe(6)
    expect(s['itpo_potionManaBig']).toBe(6)
  })

  it('rank C grants +1 of every permanent elixir, exactly once', () => {
    veraRestock() // rank F, elixirs at their seed (1 each)
    const before = stock()
    setRank(3) // reached C
    veraRestock()
    const s = stock()
    for (const id of ['itpo_elixirStr', 'itpo_elixirDex', 'itpo_elixirHp', 'itpo_elixirMana']) {
      expect(s[id], id).toBe((before[id] ?? 0) + 1)
    }
    // opening again (still rank C) must NOT grant it a second time
    setDay(clockDay.value + 1); veraRestock()
    expect(stock()['itpo_elixirHp']).toBe(s['itpo_elixirHp'])
  })

  it('the rank-B milestone alone adds a King\'s Sorrel + one STR and one DEX elixir', () => {
    // step to C first so its bonus is already applied, isolating B's delta
    setRank(3); veraRestock()
    const before = stock()
    setRank(4); setDay(clockDay.value + 1); veraRestock() // reach B
    const s = stock()
    expect(s['itfo_kingsSorrel']).toBe((before['itfo_kingsSorrel'] ?? 0) + 1)
    expect(s['itpo_elixirStr']).toBe((before['itpo_elixirStr'] ?? 0) + 1)
    expect(s['itpo_elixirDex']).toBe((before['itpo_elixirDex'] ?? 0) + 1)
    // HP/Mana elixirs are untouched by the B milestone (C already gave them their +1)
    expect(s['itpo_elixirHp']).toBe(before['itpo_elixirHp'] ?? 0)
    expect(s['itpo_elixirMana']).toBe(before['itpo_elixirMana'] ?? 0)
  })

  it('reaching A after C/B stacks each milestone once (A and B both apply)', () => {
    veraRestock()
    const base = stock()['itpo_elixirStr'] ?? 0
    setRank(5); veraRestock() // A(5) also covers the missed C(3) and B(4) milestones
    // STR elixir got: +1 (C), +1 (B), +1 (A) = +3
    expect(stock()['itpo_elixirStr']).toBe(base + 3)
    // HP elixir got: +1 (C), +1 (A) = +2 (B doesn't touch HP)
    expect(stock()['itpo_elixirHp']).toBe((base) + 2)
  })

  it('is wired into startTrade for the alchemist', () => {
    startTrade('alchemist', 'Vera')
    const offer = merchantOffer.value.find((e) => e.id === 'itfo_healPlant')
    expect(offer && offer.count).toBeGreaterThanOrEqual(5)
  })
})
