// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest'
import { __resetEpicState } from '@/use/useEpicState'
import { addItem, countOf, clearInventory, goldCount, addGold } from '@/game/systems/inventory'
import {
  startTrade,
  closeTrade,
  addToBuy,
  addToSell,
  removeFromBuy,
  buyValue,
  sellValue,
  tradeBalance,
  canConfirm,
  confirmTrade,
  sellUnitValue,
  merchantOffer,
  restockMerchant,
  __resetMerchants
} from '@/game/systems/trade'
import { itemDef } from '@/game/data/items'

/** P7 acceptance: two-side value balance, exact gold + item settlement,
 *  stock depletion + restock. */

beforeEach(() => {
  __resetEpicState()
  clearInventory()
  __resetMerchants()
})

const val = (id: string): number => itemDef(id)!.value

describe('trade value balance', () => {
  it('buying accrues value; player must cover it with gold', () => {
    addGold(1000)
    startTrade('edgar', 'Edgar')
    addToBuy('potionHp', 2) // 2 × 25 = 50
    expect(buyValue.value).toBe(2 * val('potionHp'))
    expect(tradeBalance.value).toBe(2 * val('potionHp'))
    expect(canConfirm.value).toBe(true)
  })

  it('rejects an offer the player cannot afford', () => {
    addGold(10)
    startTrade('edgar', 'Edgar')
    addToBuy('swordWar', 1) // 900 gold
    expect(canConfirm.value).toBe(false)
    expect(confirmTrade()).toBe(false)
  })

  it('sells at the 1/5 rate: max(1, floor(value/5)), 1-gold floor', () => {
    // buying is at full face value; selling only pays a fifth back
    expect(sellUnitValue('ringStr')).toBe(Math.floor(val('ringStr') / 5)) // 250 → 50
    expect(sellUnitValue('woodStem')).toBe(2) // value 10 → 2
    expect(sellUnitValue('arrow')).toBe(1) // value 5 → floor 1
    expect(sellUnitValue('woodStick')).toBe(1) // value 1 → the 1-gold floor
    expect(sellUnitValue('crackedArrow')).toBe(0) // value 0 → worthless, unsellable
  })

  it('selling credits the sell-rate value and can offset a purchase', () => {
    addGold(0)
    addItem('ringStr') // value 250 → sells for floor(250/5) = 50
    startTrade('edgar', 'Edgar')
    addToSell('ringStr', 1)
    addToBuy('potionHp', 1) // 25 (bought at full value)
    expect(sellValue.value).toBe(sellUnitValue('ringStr')) // 50, NOT the full 250
    // balance = 25 − 50 = −25 → player receives 25
    expect(tradeBalance.value).toBe(val('potionHp') - sellUnitValue('ringStr'))
    expect(canConfirm.value).toBe(true)
    expect(confirmTrade()).toBe(true)
    expect(countOf('potionHp')).toBe(1)
    expect(countOf('ringStr')).toBe(0)
    expect(goldCount.value).toBe(sellUnitValue('ringStr') - val('potionHp')) // +25
  })

  it('confirm moves items both ways and settles gold exactly', () => {
    addGold(500)
    startTrade('edgar', 'Edgar')
    addToBuy('swordShort', 1) // 250
    expect(confirmTrade()).toBe(true)
    expect(countOf('swordShort')).toBe(1)
    expect(goldCount.value).toBe(500 - val('swordShort'))
  })

  it('purchases deplete merchant stock; restock refills', () => {
    addGold(2000)
    startTrade('edgar', 'Edgar')
    // edgar has 2 short swords
    addToBuy('swordShort', 2)
    confirmTrade()
    startTrade('edgar', 'Edgar')
    expect(merchantOffer.value.find((e) => e.id === 'swordShort')).toBeUndefined()
    closeTrade()
    restockMerchant('edgar')
    startTrade('edgar', 'Edgar')
    expect(merchantOffer.value.find((e) => e.id === 'swordShort')?.count).toBe(2)
  })

  it('a merchant can only pay out up to its own gold pool', async () => {
    const { activeMerchantGold, merchantBroke } = await import('@/game/systems/trade')
    addGold(0)
    // give the player a hoard of high-value items to dump
    addItem('swordWar', 5) // 900 each = 4500
    startTrade('edgar', 'Edgar')
    const pool = activeMerchantGold.value // Edgar's base pool (800)
    expect(pool).toBeGreaterThan(0)
    addToSell('swordWar', 5) // wants 4500 back — far over the pool
    expect(merchantBroke.value).toBe(true)
    expect(canConfirm.value).toBe(false)
    expect(confirmTrade()).toBe(false)
  })

  it('buying feeds the merchant gold; selling drains it', async () => {
    const { activeMerchantGold } = await import('@/game/systems/trade')
    addGold(1000)
    startTrade('edgar', 'Edgar')
    const before = activeMerchantGold.value
    addToBuy('swordShort', 1) // 250 → player pays, merchant gains
    confirmTrade()
    startTrade('edgar', 'Edgar')
    expect(activeMerchantGold.value).toBe(before + val('swordShort'))
  })

  it('chapter advance refills + grows the merchant pool', async () => {
    const { chapter } = await import('@/game/systems/chapter')
    const { advanceChapter } = await import('@/game/systems/chapter')
    const { activeMerchantGold, restockMerchant } = await import('@/game/systems/trade')
    // spend the pool down
    addGold(0)
    addItem('ringStr', 2) // 250 each
    startTrade('edgar', 'Edgar')
    addToSell('ringStr', 2)
    confirmTrade()
    startTrade('edgar', 'Edgar')
    const afterSell = activeMerchantGold.value
    // chapter 2 → pool = base × 2
    void chapter
    advanceChapter(2)
    startTrade('edgar', 'Edgar')
    expect(activeMerchantGold.value).toBe(800 * 2)
    expect(activeMerchantGold.value).toBeGreaterThan(afterSell)
    void restockMerchant
  })

  it('cart edits update the running balance', () => {
    addGold(1000)
    startTrade('edgar', 'Edgar')
    addToBuy('potionHp', 3)
    removeFromBuy('potionHp', 1)
    expect(buyValue.value).toBe(2 * val('potionHp'))
  })
})
