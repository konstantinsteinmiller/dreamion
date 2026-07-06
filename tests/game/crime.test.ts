// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest'
import { __resetEpicState } from '@/use/useEpicState'
import { addGold, goldCount, clearInventory } from '@/game/systems/inventory'
import {
  witnesses,
  reportCrime,
  payFine,
  factionFine,
  isFactionHostile,
  FINE,
  __resetCrime
} from '@/game/systems/crime'
import { setClock } from '@/game/clock'

/** P10 acceptance: witness cone (day/night/sneak), crime tiers + fines,
 *  hostility, fine payment clears it, lockout can't be paid off. */

beforeEach(() => {
  __resetEpicState()
  __resetCrime()
  clearInventory()
  setClock(12) // daytime
})

describe('witness detection', () => {
  it('sees the player within the 15 m daylight cone', () => {
    // witness at origin facing -Z (yaw 0); player 5 m in front
    expect(witnesses(0, 0, 0, 0, -5)).toBe(true)
    // player behind → not in the forward cone
    expect(witnesses(0, 0, 0, 0, 5)).toBe(false)
    // player beyond 15 m → not seen
    expect(witnesses(0, 0, 0, 0, -20)).toBe(false)
  })

  it('night halves the sight range', () => {
    setClock(2) // night
    // 10 m in front: seen by day, not by night (7.5 m)
    expect(witnesses(0, 0, 0, 0, -10)).toBe(false)
    expect(witnesses(0, 0, 0, 0, -6)).toBe(true)
  })

  it('sneaking halves the sight range', () => {
    // 10 m in front, sneaking → beyond 7.5 m
    expect(witnesses(0, 0, 0, 0, -10, { sneaking: true })).toBe(false)
  })

  it('loud actions are heard within 6 m regardless of facing', () => {
    // player behind but loud + close → heard
    expect(witnesses(0, 0, 0, 0, 4, { loud: true })).toBe(true)
  })
})

describe('crime registry + fines', () => {
  it('logs tiers and turns the faction hostile', () => {
    reportCrime('townsfolk', 'theft')
    expect(isFactionHostile('townsfolk')).toBe(true)
    expect(factionFine('townsfolk')).toBe(FINE.theft)
    reportCrime('townsfolk', 'assault')
    expect(factionFine('townsfolk')).toBe(FINE.theft + FINE.assault)
  })

  it('paying the fine clears the registry and calms guards', () => {
    reportCrime('townsfolk', 'murder') // 1000
    addGold(1200)
    const res = payFine('townsfolk')
    expect(res).toEqual({ ok: true, paid: FINE.murder })
    expect(goldCount.value).toBe(200)
    expect(isFactionHostile('townsfolk')).toBe(false)
    expect(factionFine('townsfolk')).toBe(0)
  })

  it('rejects payment without enough gold', () => {
    reportCrime('townsfolk', 'murder')
    addGold(100)
    expect(payFine('townsfolk')).toEqual({ ok: false, reason: 'noGold' })
    expect(isFactionHostile('townsfolk')).toBe(true)
  })

  it('permanent lockouts can never be paid off', () => {
    reportCrime('mages', 'murder', true) // permanent
    addGold(5000)
    expect(payFine('mages')).toEqual({ ok: false, reason: 'lockout' })
    expect(isFactionHostile('mages')).toBe(true)
  })

  it('assault vs murder are logged and priced separately', () => {
    reportCrime('townsfolk', 'assault')
    reportCrime('townsfolk', 'murder')
    expect(factionFine('townsfolk')).toBe(FINE.assault + FINE.murder)
  })
})
